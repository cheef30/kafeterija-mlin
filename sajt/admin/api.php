<?php
// API admin panela: prijava, učitavanje i čuvanje sadržaja, slike, istorija verzija, backup.
// Sve radi nad fajlovima u podaci/ i img/; baza nije potrebna.
//
// Bezbednost:
//  - lozinke su šifrovane (password_hash, bcrypt/argon2), nikad se ne čuvaju kao tekst;
//  - posle 5 pogrešnih pokušaja sa iste adrese prijava je blokirana 15 minuta
//    (i 20 pogrešnih za isto korisničko ime, bez obzira na adresu);
//  - sesija: HttpOnly + Secure + SameSite=Strict kolačić, nova sesija posle prijave, odjava posle 8 h neaktivnosti;
//    promena lozinke odjavljuje sve ostale uređaje tog korisnika;
//  - svaki zahtev koji menja podatke mora da pošalje CSRF token i da dolazi sa istog domena;
//  - ime fajla slike i njen sadržaj (JPEG/WebP/AVIF potpis) se proveravaju pre upisa;
//  - upisuju se samo poznati fajlovi (spisak FAJLOVI), uvek kao ispravan JSON.
declare(strict_types=1);

if (PHP_VERSION_ID < 80000) {
    http_response_code(503);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['greska' => 'Admin zahteva PHP 8. U panelu hostinga izaberite PHP verziju 8.x (preporuka 8.3). Trenutno: PHP ' . PHP_VERSION . '.']);
    exit;
}

// Greške se beleže u log hostinga, nikad ne idu u odgovor (ne otkrivaju putanje i ne kvare JSON).
ini_set('display_errors', '0');
ini_set('log_errors', '1');

require __DIR__ . '/../app/config.php';
require __DIR__ . '/../app/mejl.php';

const KOREN = __DIR__ . '/..';
const PODACI = KOREN . '/podaci';
const IMG = KOREN . '/img';
const KANTA = PODACI . '/kanta'; // obrisane slike, čuvaju se 60 dana (vraćanje verzije ih vraća)
const KANTA_DANA = 60;
const KORISNICI = PODACI . '/korisnici.php';
const SETUP = PODACI . '/setup.php';
const UPITI = PODACI . '/upiti';
const ID_UPITA = '~^\d{8}-\d{6}-[0-9a-f]{6}$~';
const FAJLOVI = ['slike', 'shop', 'lokacije', 'novosti', 'izdvajamo', 'kontakt', 'recenzije', 'meni-vozdovac', 'meni-novi-beograd', 'meni-terazije'];
const MAX_JSON = 3_000_000;
const MAX_SLIKA = 12_000_000;
const ZADRZI_VERZIJA = 30;
const NEAKTIVNOST = 8 * 3600;
const ZAPAMCEN = 30 * 86400; // „Ostani prijavljen 30 dana”
const BLOK_MINUTA = 15;
const IME_SLIKE = '~^[a-z0-9]+(?:-[a-z0-9]+)*-\d{2,4}\.(webp|jpg|avif)$~';
const IME_KORISNIKA = '~^[a-z0-9._-]{3,32}$~';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: same-origin');

/* ---------- Pomoćne ---------- */
function odgovor($data, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function greska(string $poruka, int $status = 400): void
{
    odgovor(['greska' => $poruka], $status);
}

/** Atomski upis: privremeni fajl pa preimenovanje, da sajt nikad ne vidi pola fajla. */
function upisi(string $f, string $sadrzaj): void
{
    $dir = dirname($f);
    if (!is_dir($dir) && !@mkdir($dir, 0755, true)) greska('Folder za podatke ne može da se napravi. Proverite dozvole na hostingu.', 500);
    $tmp = $f . '.' . bin2hex(random_bytes(4)) . '.tmp';
    if (@file_put_contents($tmp, $sadrzaj, LOCK_EX) === false || !@rename($tmp, $f)) {
        @unlink($tmp);
        greska('Upis nije uspeo. Proverite dozvole foldera podaci/ na hostingu.', 500);
    }
    if (function_exists('opcache_invalidate')) @opcache_invalidate($f, true);
}

function ip_adresa(): string
{
    return (string) ($_SERVER['REMOTE_ADDR'] ?? '');
}

/* ---------- Korisnici ---------- */
function korisnici(): array
{
    if (!is_file(KORISNICI)) return [];
    if (function_exists('opcache_invalidate')) @opcache_invalidate(KORISNICI, true);
    $k = include KORISNICI;
    return is_array($k) ? $k : [];
}

function sacuvaj_korisnike(array $k): void
{
    upisi(KORISNICI, "<?php\n// Korisnici admin panela. Lozinke su šifrovane (password_hash), ne mogu da se pročitaju.\nreturn " . var_export($k, true) . ";\n");
}

function proveri_novu_lozinku(string $l): void
{
    if (strlen($l) < 10) greska('Lozinka mora da ima bar 10 znakova.');
    if (strlen($l) > 200) greska('Lozinka je predugačka.');
}

/* ---------- Zaštita od pogađanja lozinke ---------- */
function prijave(callable $fn)
{
    $f = PODACI . '/prijave.json';
    $h = @fopen($f, 'c+');
    if (!$h) {
        $prazno = [];
        return $fn($prazno);
    }
    flock($h, LOCK_EX);
    $d = json_decode((string) stream_get_contents($h), true);
    if (!is_array($d)) $d = [];
    $granica = time() - BLOK_MINUTA * 60;
    foreach ($d as $k => $v) {
        $d[$k] = array_values(array_filter((array) $v, fn ($t) => $t > $granica));
        if (!$d[$k]) unset($d[$k]);
    }
    $r = $fn($d);
    ftruncate($h, 0);
    rewind($h);
    fwrite($h, json_encode($d));
    fflush($h);
    flock($h, LOCK_UN);
    fclose($h);
    return $r;
}

/** Broj minuta do isteka blokade ili 0. */
function blokada(string $korisnik): int
{
    return prijave(function (array &$d) use ($korisnik) {
        $ip = 'ip:' . hash('sha256', ip_adresa());
        $ko = 'k:' . $korisnik;
        foreach ([[$ip, 5], [$ko, 20]] as [$kljuc, $max]) {
            $t = $d[$kljuc] ?? [];
            if (count($t) >= $max) return max(1, (int) ceil((min($t) + BLOK_MINUTA * 60 - time()) / 60));
        }
        return 0;
    });
}

function zabelezi_neuspeh(string $korisnik): void
{
    prijave(function (array &$d) use ($korisnik) {
        $d['ip:' . hash('sha256', ip_adresa())][] = time();
        $d['k:' . $korisnik][] = time();
    });
}

function ocisti_neuspehe(string $korisnik): void
{
    prijave(function (array &$d) use ($korisnik) {
        unset($d['ip:' . hash('sha256', ip_adresa())], $d['k:' . $korisnik]);
    });
}

/* ---------- Sesija ---------- */
// Iza nginx-a (hosting) PHP često vidi zahtev kao http, iako je posetilac na https:
// zato važi i adresa sajta iz podešavanja (SAJT_URL počinje sa https://).
$https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https')
    || str_starts_with(SAJT_URL, 'https://');
$sesije = PODACI . '/sesije';
if (!is_dir($sesije)) @mkdir($sesije, 0700, true);
if (is_dir($sesije) && is_writable($sesije)) session_save_path($sesije); // odvojeno od drugih sajtova na serveru
ini_set('session.use_strict_mode', '1');
ini_set('session.use_only_cookies', '1');
ini_set('session.gc_maxlifetime', (string) ZAPAMCEN); // folder sesija je samo naš; kraće sesije ističu po pravilu ispod
session_name('mlin_admin');
session_set_cookie_params(['lifetime' => 0, 'path' => BASE . '/admin/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Strict']);
session_start();

if (isset($_SESSION['korisnik'])) {
    $istekla = time() - (int) ($_SESSION['aktivno'] ?? 0) > (int) ($_SESSION['trajanje'] ?? NEAKTIVNOST);
    $nalog = korisnici()[$_SESSION['korisnik']] ?? null;
    // posle promene lozinke važe samo prijave napravljene posle te promene (ostali uređaji se odjavljuju)
    $staraLozinka = $nalog && (int) ($nalog['promena'] ?? 0) > (int) ($_SESSION['od'] ?? 0);
    if ($istekla || !$nalog || $staraLozinka) {
        $_SESSION = [];
        session_regenerate_id(true);
    } else {
        $_SESSION['aktivno'] = time();
    }
}
if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(32));

function prijavljen(): ?string
{
    return $_SESSION['korisnik'] ?? null;
}

function stanje(): array
{
    $k = prijavljen();
    $sve = korisnici();
    return [
        'setup' => !$sve,
        'korisnik' => $k ? ['korisnik' => $k, 'ime' => $sve[$k]['ime'] ?? $k] : null,
        'csrf' => $_SESSION['csrf'],
        'backup' => class_exists('ZipArchive'),
    ];
}

function prijavi(string $korisnik, bool $zapamti = false): void
{
    session_regenerate_id(true);
    $_SESSION['korisnik'] = $korisnik;
    $_SESSION['aktivno'] = time();
    $_SESSION['od'] = time();
    $_SESSION['trajanje'] = $zapamti ? ZAPAMCEN : NEAKTIVNOST;
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
    if ($zapamti) {
        // kolačić preživljava zatvaranje browsera (samo na uređaju gde je izabrano)
        $p = session_get_cookie_params();
        setcookie(session_name(), session_id(), ['expires' => time() + ZAPAMCEN, 'path' => $p['path'], 'secure' => $p['secure'], 'httponly' => true, 'samesite' => 'Strict']);
    }
}

/* ---------- Istorija ---------- */
function sacuvaj_verziju(string $f, string $korisnik): void
{
    $src = PODACI . "/$f.json";
    if (!is_file($src)) return;
    $dir = PODACI . "/verzije/$f";
    if (!is_dir($dir)) @mkdir($dir, 0755, true);
    @copy($src, "$dir/" . date('Ymd-His') . '-' . bin2hex(random_bytes(2)) . "-$korisnik.json");
    $sve = glob("$dir/*.json") ?: [];
    rsort($sve);
    foreach (array_slice($sve, ZADRZI_VERZIJA) as $stara) @unlink($stara);
}

function dnevnik(?array $novo = null, int $koliko = 20): array
{
    $f = PODACI . '/dnevnik.json';
    $d = is_file($f) ? json_decode((string) file_get_contents($f), true) : [];
    if (!is_array($d)) $d = [];
    if ($novo) {
        array_unshift($d, $novo);
        $d = array_slice($d, 0, 200);
        upisi($f, json_encode($d, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT) . "\n");
    }
    return array_slice($d, 0, $koliko);
}

/** Osnovna provera oblika fajla, da neispravan sadržaj ne obori sajt. */
function proveri_oblik(string $f, $d): bool
{
    if (!is_array($d)) return false;
    switch ($f) {
        case 'slike': return isset($d['slike']) && is_array($d['slike']);
        case 'shop': return isset($d['proizvodi'], $d['kategorije']) && is_array($d['proizvodi']) && is_array($d['kategorije']);
        case 'kontakt': return isset($d['mejl']);
        case 'lokacije': case 'novosti': case 'izdvajamo': case 'recenzije': return array_is_list($d);
        default: return isset($d['kategorije']) && is_array($d['kategorije']); // meniji
    }
}

if (!function_exists('array_is_list')) {
    function array_is_list(array $a): bool { return $a === [] || array_keys($a) === range(0, count($a) - 1); }
}

/* ---------- Zahtev ---------- */
$akcija = (string) ($_GET['a'] ?? '');
$post = ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST';
$ulaz = [];
if ($post && str_starts_with((string) ($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json')) {
    $ulaz = json_decode((string) file_get_contents('php://input', false, null, 0, MAX_JSON * 12), true);
    if (!is_array($ulaz)) greska('Neispravan zahtev.');
}

if ($post) {
    // Zahtev mora da dolazi sa istog domena
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin !== '' && parse_url($origin, PHP_URL_HOST) !== parse_url('//' . ($_SERVER['HTTP_HOST'] ?? ''), PHP_URL_HOST)) greska('Zahtev nije dozvoljen.', 403);
    if (!in_array($akcija, ['prijava', 'setup'], true) && !hash_equals($_SESSION['csrf'], (string) ($_SERVER['HTTP_X_CSRF'] ?? ''))) {
        greska('Sesija je istekla. Osvežite stranu i prijavite se ponovo.', 403);
    }
}

$javne = ['stanje', 'prijava', 'setup'];
if (!in_array($akcija, $javne, true) && !prijavljen()) greska('Niste prijavljeni.', 401);
$ja = prijavljen() ?? '';

switch ($akcija) {
    case 'stanje':
        odgovor(stanje());

    case 'setup':
        if (!$post) greska('Neispravan zahtev.', 405);
        if (korisnici()) greska('Admin je već podešen. Prijavite se.', 403);
        if ($m = blokada('setup')) greska("Previše pogrešnih pokušaja. Pokušajte ponovo za $m min.", 429);
        $kljuc = is_file(SETUP) ? include SETUP : null;
        if (!is_string($kljuc) || $kljuc === '' || !hash_equals($kljuc, trim((string) ($ulaz['kljuc'] ?? '')))) {
            zabelezi_neuspeh('setup');
            usleep(400000);
            greska('Ključ za podešavanje nije ispravan.', 403);
        }
        $kor = strtolower(trim((string) ($ulaz['korisnik'] ?? '')));
        $ime = trim((string) ($ulaz['ime'] ?? ''));
        $loz = (string) ($ulaz['lozinka'] ?? '');
        if (!preg_match(IME_KORISNIKA, $kor)) greska('Korisničko ime: 3 do 32 znaka, mala slova, brojevi, tačka, crtica.');
        if ($ime === '' || strlen($ime) > 60) greska('Upišite ime (do 60 znakova).');
        proveri_novu_lozinku($loz);
        sacuvaj_korisnike([$kor => ['ime' => $ime, 'hash' => password_hash($loz, PASSWORD_DEFAULT), 'dodat' => date('c')]]);
        @unlink(SETUP);
        ocisti_neuspehe('setup');
        prijavi($kor);
        dnevnik(['datum' => date('c'), 'korisnik' => $kor, 'opis' => 'Admin podešen, napravljen prvi nalog']);
        odgovor(stanje());

    case 'prijava':
        if (!$post) greska('Neispravan zahtev.', 405);
        $kor = strtolower(trim((string) ($ulaz['korisnik'] ?? '')));
        $loz = (string) ($ulaz['lozinka'] ?? '');
        if (strlen($kor) > 64 || strlen($loz) > 200) greska('Pogrešno korisničko ime ili lozinka.', 401);
        if ($m = blokada($kor)) greska("Previše pogrešnih pokušaja. Pokušajte ponovo za $m min.", 429);
        $k = korisnici()[$kor] ?? null;
        $ok = $k ? password_verify($loz, (string) $k['hash']) : password_verify($loz, password_hash('nepostojeci-korisnik', PASSWORD_DEFAULT)) && false;
        if (!$ok) {
            zabelezi_neuspeh($kor);
            usleep(400000);
            greska('Pogrešno korisničko ime ili lozinka.', 401);
        }
        ocisti_neuspehe($kor);
        if (password_needs_rehash((string) $k['hash'], PASSWORD_DEFAULT)) {
            $sve = korisnici();
            $sve[$kor]['hash'] = password_hash($loz, PASSWORD_DEFAULT);
            sacuvaj_korisnike($sve);
        }
        prijavi($kor, !empty($ulaz['zapamti']));
        // stare sesije: hosting ne čisti ovaj folder sam (gc), pa ga čistimo pri prijavi
        foreach (glob("$sesije/sess_*") ?: [] as $s) if (@filemtime($s) < time() - ZAPAMCEN) @unlink($s);
        odgovor(stanje());

    case 'odjava':
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $p = session_get_cookie_params();
            setcookie(session_name(), '', ['expires' => time() - 3600, 'path' => $p['path'], 'secure' => $p['secure'], 'httponly' => true, 'samesite' => 'Strict']);
        }
        session_destroy();
        odgovor(['ok' => true]);

    case 'sadrzaj':
        $out = [];
        foreach (FAJLOVI as $f) {
            $p = PODACI . "/$f.json";
            if (!is_file($p)) continue;
            $t = (string) file_get_contents($p);
            $out[$f] = ['tekst' => $t, 'verzija' => md5($t)];
        }
        odgovor(['fajlovi' => $out, 'dnevnik' => dnevnik(null, 5)]);

    case 'otpremi':
        // Jedna slika po zahtevu (manji zahtevi, bez problema sa ograničenjima hostinga)
        if (!$post) greska('Neispravan zahtev.', 405);
        $ime = (string) ($_POST['ime'] ?? '');
        if (!preg_match(IME_SLIKE, $ime, $m)) greska('Neispravno ime fajla slike.');
        $f = $_FILES['slika'] ?? null;
        if (!$f || ($f['error'] ?? 1) !== UPLOAD_ERR_OK) {
            $kod = $f['error'] ?? -1;
            greska(in_array($kod, [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true) ? 'Slika je prevelika za podešavanja hostinga.' : 'Slika nije stigla na server. Pokušajte ponovo.');
        }
        if ($f['size'] > MAX_SLIKA) greska('Slika je prevelika.');
        $h = @fopen($f['tmp_name'], 'rb');
        $g = $h ? (string) fread($h, 16) : '';
        if ($h) fclose($h);
        $ispravna = [
            'jpg' => str_starts_with($g, "\xFF\xD8\xFF"),
            'webp' => substr($g, 0, 4) === 'RIFF' && substr($g, 8, 4) === 'WEBP',
            'avif' => substr($g, 4, 4) === 'ftyp' && in_array(substr($g, 8, 4), ['avif', 'avis', 'mif1'], true),
        ][$m[1]];
        if (!$ispravna) greska('Fajl nije ispravna slika.');
        if (!is_dir(IMG)) @mkdir(IMG, 0755, true);
        if (!@move_uploaded_file($f['tmp_name'], IMG . "/$ime")) greska('Slika nije sačuvana. Proverite dozvole foldera img/ na hostingu.', 500);
        @chmod(IMG . "/$ime", 0644);
        odgovor(['ok' => true]);

    case 'sacuvaj':
        if (!$post) greska('Neispravan zahtev.', 405);
        $fajlovi = is_array($ulaz['fajlovi'] ?? null) ? $ulaz['fajlovi'] : [];
        $brisanja = is_array($ulaz['brisanja'] ?? null) ? $ulaz['brisanja'] : [];
        $opis = trim(substr((string) ($ulaz['opis'] ?? ''), 0, 200));
        // 1) provera svega pre bilo kakvog upisa
        $zaUpis = [];
        foreach ($fajlovi as $f => $v) {
            if (!in_array($f, FAJLOVI, true)) greska("Nepoznat fajl: $f");
            $tekst = (string) ($v['tekst'] ?? '');
            if (strlen($tekst) > MAX_JSON) greska("Fajl $f je prevelik.");
            $d = json_decode($tekst, true);
            if (!proveri_oblik($f, $d)) greska("Sadržaj fajla $f nije ispravan.");
            $p = PODACI . "/$f.json";
            $trenutna = is_file($p) ? md5((string) file_get_contents($p)) : '';
            if ($trenutna !== '' && $trenutna !== (string) ($v['verzija'] ?? '')) {
                greska('Neko je u međuvremenu menjao isti sadržaj. Kopirajte svoje izmene, osvežite stranu i ponovite.', 409);
            }
            $zaUpis[$f] = $tekst;
        }
        foreach ($brisanja as $ime) {
            if (!is_string($ime) || !preg_match(IME_SLIKE, $ime)) greska('Neispravno ime slike za brisanje.');
        }
        // 2) upis (prethodna verzija ide u istoriju)
        $verzije = [];
        foreach ($zaUpis as $f => $tekst) {
            sacuvaj_verziju($f, $ja);
            upisi(PODACI . "/$f.json", $tekst);
            $verzije[$f] = md5($tekst);
        }
        // obrisane slike idu u kantu, ne nestaju odmah
        if ($brisanja && !is_dir(KANTA)) @mkdir(KANTA, 0755, true);
        foreach ($brisanja as $ime) if (is_file(IMG . "/$ime")) @rename(IMG . "/$ime", KANTA . "/$ime") || @unlink(IMG . "/$ime");
        foreach (glob(KANTA . '/*') ?: [] as $stara) if (filemtime($stara) < time() - KANTA_DANA * 86400) @unlink($stara);
        dnevnik([
            'datum' => date('c'),
            'korisnik' => $ja,
            'opis' => $opis !== '' ? $opis : 'Izmene sadržaja',
            'fajlovi' => array_keys($zaUpis),
            'noveSlike' => (int) ($ulaz['noveSlike'] ?? 0),
            'obrisaneSlike' => (int) ($ulaz['obrisaneSlike'] ?? 0),
        ]);
        odgovor(['ok' => true, 'verzije' => $verzije]);

    case 'istorija':
        $f = (string) ($_GET['f'] ?? '');
        $out = ['dnevnik' => dnevnik(null, 30), 'verzije' => []];
        if (in_array($f, FAJLOVI, true)) {
            $sve = glob(PODACI . "/verzije/$f/*.json") ?: [];
            rsort($sve);
            foreach ($sve as $p) {
                $b = basename($p);
                if (!preg_match('~^(\d{8})-(\d{6})-[0-9a-f]{4}-(.+)\.json$~', $b, $m)) continue;
                $dt = DateTime::createFromFormat('Ymd His', "$m[1] $m[2]");
                $out['verzije'][] = ['id' => $b, 'datum' => $dt ? $dt->format('c') : '', 'korisnik' => $m[3]];
            }
        }
        odgovor($out);

    case 'vrati':
        if (!$post) greska('Neispravan zahtev.', 405);
        $f = (string) ($ulaz['f'] ?? '');
        $id = (string) ($ulaz['id'] ?? '');
        if (!in_array($f, FAJLOVI, true) || !preg_match('~^\d{8}-\d{6}-[0-9a-f]{4}-[a-z0-9._-]+\.json$~', $id)) greska('Neispravan zahtev.');
        $p = PODACI . "/verzije/$f/$id";
        if (!is_file($p)) greska('Ta verzija više ne postoji.', 404);
        $tekst = (string) file_get_contents($p);
        if (!proveri_oblik($f, json_decode($tekst, true))) greska('Ta verzija nije ispravna.');
        sacuvaj_verziju($f, $ja);
        upisi(PODACI . "/$f.json", $tekst);
        // slike koje vraćena verzija koristi, a obrisane su u međuvremenu: vrati ih iz kante
        $vraceno = 0;
        if ($f === 'slike') {
            foreach ((json_decode($tekst, true)['slike'] ?? []) as $sl) {
                foreach (($sl['sirine'] ?? []) as $w) foreach (($sl['formati'] ?? []) as $fmt) {
                    $ime = "{$sl['id']}-$w.$fmt";
                    if (preg_match(IME_SLIKE, $ime) && !is_file(IMG . "/$ime") && is_file(KANTA . "/$ime") && @rename(KANTA . "/$ime", IMG . "/$ime")) $vraceno++;
                }
            }
        }
        dnevnik(['datum' => date('c'), 'korisnik' => $ja, 'opis' => "Vraćena ranija verzija: $f" . ($vraceno ? " (vraćeno fajlova slika: $vraceno)" : ''), 'fajlovi' => [$f]]);
        odgovor(['ok' => true]);

    case 'backup':
        if (!class_exists('ZipArchive')) greska('Hosting nema ZIP podršku. Backup preuzmite iz panela hostinga.', 500);
        @set_time_limit(300);
        $tmp = tempnam(sys_get_temp_dir(), 'mlin');
        $zip = new ZipArchive();
        if ($zip->open($tmp, ZipArchive::OVERWRITE) !== true) greska('Backup ne može da se napravi.', 500);
        foreach (glob(PODACI . '/*.json') ?: [] as $p) $zip->addFile($p, 'podaci/' . basename($p));
        foreach (glob(IMG . '/*') ?: [] as $p) {
            if (!is_file($p)) continue;
            $zip->addFile($p, 'img/' . basename($p));
            if (method_exists($zip, 'setCompressionName')) $zip->setCompressionName('img/' . basename($p), ZipArchive::CM_STORE);
        }
        $zip->close();
        header_remove('Content-Type');
        header('Content-Type: application/zip');
        header('Content-Disposition: attachment; filename="mlin-backup-' . date('Y-m-d') . '.zip"');
        header('Content-Length: ' . filesize($tmp));
        readfile($tmp);
        @unlink($tmp);
        exit;

    case 'lozinka':
        if (!$post) greska('Neispravan zahtev.', 405);
        $sve = korisnici();
        if (!password_verify((string) ($ulaz['stara'] ?? ''), (string) $sve[$ja]['hash'])) greska('Trenutna lozinka nije tačna.', 403);
        $nova = (string) ($ulaz['nova'] ?? '');
        proveri_novu_lozinku($nova);
        $sve[$ja]['hash'] = password_hash($nova, PASSWORD_DEFAULT);
        $sve[$ja]['promena'] = time();
        sacuvaj_korisnike($sve);
        session_regenerate_id(true);
        $_SESSION['od'] = time(); // ovaj uređaj ostaje prijavljen, ostali se odjavljuju
        odgovor(['ok' => true]);

    case 'korisnici':
        $out = [];
        foreach (korisnici() as $k => $v) $out[] = ['korisnik' => $k, 'ime' => $v['ime'] ?? $k, 'dodat' => $v['dodat'] ?? ''];
        odgovor(['korisnici' => $out]);

    case 'dodaj-korisnika':
        if (!$post) greska('Neispravan zahtev.', 405);
        $kor = strtolower(trim((string) ($ulaz['korisnik'] ?? '')));
        $ime = trim((string) ($ulaz['ime'] ?? ''));
        $loz = (string) ($ulaz['lozinka'] ?? '');
        if (!preg_match(IME_KORISNIKA, $kor)) greska('Korisničko ime: 3 do 32 znaka, mala slova, brojevi, tačka, crtica.');
        if ($ime === '' || strlen($ime) > 60) greska('Upišite ime (do 60 znakova).');
        proveri_novu_lozinku($loz);
        $sve = korisnici();
        if (isset($sve[$kor])) greska('To korisničko ime već postoji.');
        $sve[$kor] = ['ime' => $ime, 'hash' => password_hash($loz, PASSWORD_DEFAULT), 'dodat' => date('c')];
        sacuvaj_korisnike($sve);
        dnevnik(['datum' => date('c'), 'korisnik' => $ja, 'opis' => "Dodat korisnik: $kor"]);
        odgovor(['ok' => true]);

    case 'obrisi-korisnika':
        if (!$post) greska('Neispravan zahtev.', 405);
        $kor = (string) ($ulaz['korisnik'] ?? '');
        if ($kor === $ja) greska('Ne možete obrisati sopstveni nalog.');
        $sve = korisnici();
        if (!isset($sve[$kor])) greska('Taj korisnik ne postoji.', 404);
        unset($sve[$kor]);
        sacuvaj_korisnike($sve);
        dnevnik(['datum' => date('c'), 'korisnik' => $ja, 'opis' => "Obrisan korisnik: $kor"]);
        odgovor(['ok' => true]);

    /* ---------- Upiti sa sajta (forma /upit/) ---------- */
    case 'upiti':
        $sve = glob(UPITI . '/*.json') ?: [];
        rsort($sve);
        $out = [];
        foreach (array_slice($sve, 0, 300) as $f) {
            $u = json_decode((string) @file_get_contents($f), true);
            if (is_array($u)) $out[] = $u;
        }
        odgovor(['upiti' => $out, 'ukupno' => count($sve)]);

    case 'upit-status':
        if (!$post) greska('Neispravan zahtev.', 405);
        $id = (string) ($ulaz['id'] ?? '');
        if (!preg_match(ID_UPITA, $id) || !is_file(UPITI . "/$id.json")) greska('Taj upit ne postoji.', 404);
        $u = json_decode((string) file_get_contents(UPITI . "/$id.json"), true);
        if (!is_array($u)) greska('Upit nije ispravan.', 500);
        $u['obradjen'] = !empty($ulaz['obradjen']);
        $u['obradio'] = $u['obradjen'] ? $ja : null;
        upisi(UPITI . "/$id.json", json_encode($u, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
        odgovor(['ok' => true]);

    case 'upit-obrisi':
        if (!$post) greska('Neispravan zahtev.', 405);
        $id = (string) ($ulaz['id'] ?? '');
        if (!preg_match(ID_UPITA, $id)) greska('Neispravan zahtev.');
        @unlink(UPITI . "/$id.json");
        dnevnik(['datum' => date('c'), 'korisnik' => $ja, 'opis' => 'Obrisan upit sa sajta']);
        odgovor(['ok' => true]);

    /* ---------- Mejl za upite ---------- */
    case 'mejl':
        $m = mejl_podesavanja();
        $k = json_decode((string) @file_get_contents(PODACI . '/kontakt.json'), true);
        odgovor([
            'za' => $m['za'], 'od' => $m['od'],
            'podrazumevaniZa' => (string) ($k['mejl'] ?? ''),
            'podrazumevaniOd' => 'sajt@' . mejl_domen(),
            'smtp' => ['host' => $m['smtp']['host'], 'port' => (int) $m['smtp']['port'], 'sifrovanje' => $m['smtp']['sifrovanje'], 'korisnik' => $m['smtp']['korisnik']],
            'lozinkaPostavljena' => (string) $m['smtp']['lozinka'] !== '',
            'mailFunkcija' => function_exists('mail'),
        ]);

    case 'mejl-sacuvaj':
        if (!$post) greska('Neispravan zahtev.', 405);
        $staro = mejl_podesavanja();
        $za = trim((string) ($ulaz['za'] ?? ''));
        $od = trim((string) ($ulaz['od'] ?? ''));
        if ($za !== '' && !mejl_cista($za)) greska('Adresa za prijem upita nije ispravna.');
        if ($od !== '' && !mejl_cista($od)) greska('Adresa pošiljaoca nije ispravna.');
        if ($od !== '' && !str_ends_with(strtolower($od), '@' . strtolower(mejl_domen()))) greska('Adresa pošiljaoca mora biti na domenu sajta (@' . mejl_domen() . '), inače mejlovi završavaju u spamu.');
        $s = is_array($ulaz['smtp'] ?? null) ? $ulaz['smtp'] : [];
        $host = trim((string) ($s['host'] ?? ''));
        if ($host !== '' && !preg_match('~^[a-z0-9.-]{3,253}$~i', $host)) greska('SMTP server nije ispravan (npr. mail.' . mejl_domen() . ').');
        $port = (int) ($s['port'] ?? 465);
        if ($port < 1 || $port > 65535) greska('Port nije ispravan.');
        $lozinka = (string) ($s['lozinka'] ?? '');
        $novo = [
            'za' => $za, 'od' => $od,
            'smtp' => [
                'host' => $host, 'port' => $port,
                'sifrovanje' => ($s['sifrovanje'] ?? 'ssl') === 'tls' ? 'tls' : 'ssl',
                'korisnik' => trim((string) ($s['korisnik'] ?? '')),
                'lozinka' => !empty($s['obrisiLozinku']) ? '' : ($lozinka !== '' ? $lozinka : (string) $staro['smtp']['lozinka']),
            ],
        ];
        upisi(MEJL_PODESAVANJA, "<?php\n// Podešavanja mejla za upite (admin → Podešavanja). Nije dostupno preko weba.\nreturn " . var_export($novo, true) . ";\n");
        @chmod(MEJL_PODESAVANJA, 0600);
        dnevnik(['datum' => date('c'), 'korisnik' => $ja, 'opis' => 'Izmenjena podešavanja mejla za upite']);
        odgovor(['ok' => true]);

    case 'mejl-proba':
        if (!$post) greska('Neispravan zahtev.', 405);
        $m = mejl_podesavanja();
        $k = json_decode((string) @file_get_contents(PODACI . '/kontakt.json'), true);
        $za = mejl_cista((string) $m['za']) ?: (string) ($k['mejl'] ?? '');
        $nacin = trim((string) $m['smtp']['host']) !== '' ? "SMTP ({$m['smtp']['host']}:{$m['smtp']['port']})" : 'PHP mail() hostinga';
        $g = posalji_mejl($za, 'Probni mejl sa sajta ' . mejl_domen(), "Ovo je probni mejl iz admina sajta.\n\nAko ga vidite, upiti sa sajta stižu na ovu adresu.\nNačin slanja: $nacin\nPoslao: $ja, " . date('d.m.Y. H:i') . "\n\nAko je ovaj mejl u spamu, označite ga sa „Nije spam” i proverite SPF/DKIM za domen (uputstvo za sajt).");
        if ($g) greska("Mejl nije poslat ($nacin): $g", 502);
        odgovor(['ok' => true, 'za' => $za, 'nacin' => $nacin]);

    default:
        greska('Nepoznata akcija.', 404);
}
