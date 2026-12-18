<?php
// Forma za upit (Espresso Bike, Shop, opšte pitanje).
//
// Svaki upit se PRVO sačuva u podaci/upiti/ (vidi se u adminu → Upiti), pa se tek onda šalje mejlom.
// Tako se upit nikad ne gubi, čak i kad mejl ne prođe.
//
// Zaštita od spama, bez kolačića i bez spoljnih servisa (reCAPTCHA i sl.):
//  - skriveno polje koje ljudi ne vide (botovi ga popune);
//  - potpisano vreme otvaranja forme: slanje brže od 3 sekunde ili sa starom/lažnom formom se odbija;
//  - najviše 5 upita na sat sa iste adrese i 60 na sat ukupno;
//  - gostu se NE šalje automatski mejl (forma ne može da se zloupotrebi za slanje mejlova drugima).
declare(strict_types=1);

require_once __DIR__ . '/mejl.php';

const UPITI = PODACI . '/upiti';
const UPIT_TEME = ['bike' => 'Mlin Espresso Bike', 'shop' => 'Mlin Shop', 'opste' => 'Pitanje'];
const UPIT_VRSTE = ['Venčanje', 'Rođendan', 'Privatna proslava', 'Korporativni događaj', 'Promocija', 'Drugo'];
const UPIT_CUVAJ_DANA = 365;

function upit_tajna(): string
{
    static $t = null;
    if ($t !== null) return $t;
    $f = PODACI . '/tajna.php';
    $t = is_file($f) ? include $f : null;
    if (!is_string($t) || strlen($t) < 32) {
        $t = bin2hex(random_bytes(32));
        @file_put_contents($f, "<?php\n// Tajni ključ sajta (potpis forme za upit). Pravi se sam; ne deliti.\nreturn '$t';\n", LOCK_EX);
    }
    return $t;
}

/** Potpisano vreme otvaranja forme. $pomeraj < 0: forma se tretira kao ranije otvorena (posle greške gost ne čeka ponovo). */
function upit_token(int $pomeraj = 0): string
{
    $t = (string) (time() + $pomeraj);
    return $t . '.' . hash_hmac('sha256', "upit|$t", upit_tajna());
}

function upit_token_ok(string $tok): bool
{
    if (!preg_match('~^(\d{10})\.([0-9a-f]{64})$~', $tok, $m)) return false;
    if (!hash_equals(hash_hmac('sha256', "upit|$m[1]", upit_tajna()), $m[2])) return false;
    $star = time() - (int) $m[1];
    return $star >= 3 && $star <= 2 * 86400;
}

/** Broji događaje u prozoru od $sekundi; vraća false kad je prekoračeno $max. */
function upit_limit(array $kljucevi, int $sekundi): bool
{
    $h = @fopen(PODACI . '/upiti-limit.json', 'c+');
    if (!$h) return true;
    flock($h, LOCK_EX);
    $d = json_decode((string) stream_get_contents($h), true);
    $d = is_array($d) ? $d : [];
    $granica = time() - $sekundi;
    foreach ($d as $k => $v) {
        $d[$k] = array_values(array_filter((array) $v, fn ($t) => $t > $granica));
        if (!$d[$k]) unset($d[$k]);
    }
    $ok = true;
    foreach ($kljucevi as $k => $max) if (count($d[$k] ?? []) >= $max) $ok = false;
    if ($ok) foreach ($kljucevi as $k => $max) $d[$k][] = time();
    ftruncate($h, 0);
    rewind($h);
    fwrite($h, json_encode($d));
    fflush($h);
    flock($h, LOCK_UN);
    fclose($h);
    return $ok;
}

function upit_proizvod(string $id): ?array
{
    foreach (objavljeni() as $p) if ($p['id'] === $id) return $p;
    return null;
}

/** Tekst polja: bez kontrolnih znakova, skraćen. */
function upit_tekst($v, int $max, bool $redovi = false): string
{
    $v = is_string($v) ? $v : '';
    if (!preg_match('//u', $v)) {
        // neispravan UTF-8 (npr. stari browser): zadrži ASCII umesto da se tekst izgubi
        $v = function_exists('mb_convert_encoding') ? (string) mb_convert_encoding($v, 'UTF-8', 'UTF-8') : (string) preg_replace('~[\x80-\xFF]~', '?', $v);
    }
    $v = str_replace("\r\n", "\n", $v);
    $v = (string) preg_replace($redovi ? '~[^\P{C}\n]~u' : '~\p{C}~u', '', $v);
    if (!$redovi) $v = (string) preg_replace('~\s+~u', ' ', $v);
    return kratko(trim($v), $max);
}

/**
 * Obrada poslate forme.
 * Vraća ['ok' => true] ili ['ok' => false, 'greske' => [polje => poruka], 'opsta' => ?string, 'v' => vrednosti].
 */
function obradi_upit(array $in): array
{
    $in = array_map(fn ($x) => is_scalar($x) ? (string) $x : '', $in);
    $tema = isset(UPIT_TEME[$in['tema'] ?? '']) ? $in['tema'] : 'opste';
    $v = [
        'tema' => $tema,
        'ime' => upit_tekst($in['ime'] ?? '', 80),
        'telefon' => upit_tekst($in['telefon'] ?? '', 40),
        'mejl' => upit_tekst($in['mejl'] ?? '', 120),
        'poruka' => upit_tekst($in['poruka'] ?? '', 3000, true),
    ];
    $g = [];
    $p = null;
    if ($tema === 'bike') {
        $v['datumDogadjaja'] = upit_tekst($in['datumDogadjaja'] ?? '', 10);
        $v['mesto'] = upit_tekst($in['mesto'] ?? '', 120);
        $v['gosti'] = upit_tekst($in['gosti'] ?? '', 10);
        $v['vrsta'] = in_array($in['vrsta'] ?? '', UPIT_VRSTE, true) ? $in['vrsta'] : '';
        if ($v['datumDogadjaja'] !== '' && (!preg_match('~^\d{4}-\d{2}-\d{2}$~', $v['datumDogadjaja']) || $v['datumDogadjaja'] < date('Y-m-d'))) $g['datumDogadjaja'] = 'Izaberite datum koji još nije prošao.';
        if ($v['gosti'] !== '' && (!ctype_digit($v['gosti']) || (int) $v['gosti'] < 1 || (int) $v['gosti'] > 5000)) $g['gosti'] = 'Upišite broj gostiju (npr. 80).';
    }
    if ($tema === 'shop') {
        $p = upit_proizvod((string) ($in['proizvod'] ?? ''));
        $v['proizvod'] = $p['id'] ?? '';
        $v['velicina'] = $p && in_array($in['velicina'] ?? '', $p['velicine'] ?? [], true) ? $in['velicina'] : '';
        $v['boja'] = $p && in_array($in['boja'] ?? '', $p['boje'] ?? [], true) ? $in['boja'] : '';
        $v['kolicina'] = upit_tekst($in['kolicina'] ?? '1', 4);
        $lok = array_column(lokacije(), 'naziv', 'id');
        $v['preuzimanje'] = isset($lok[$in['preuzimanje'] ?? '']) ? $in['preuzimanje'] : '';
        if (!ctype_digit($v['kolicina']) || (int) $v['kolicina'] < 1 || (int) $v['kolicina'] > 999) $g['kolicina'] = 'Upišite količinu (1 ili više).';
        if (!$p && $v['poruka'] === '') $g['proizvod'] = 'Izaberite proizvod ili napišite šta vas zanima.';
    }

    // Bot: popunio skriveno polje. Odgovaramo kao da je uspelo, ništa se ne čuva i ne šalje.
    if (trim((string) ($in['sajt'] ?? '')) !== '') return ['ok' => true];

    if ($v['ime'] === '') $g['ime'] = 'Upišite ime.';
    if ($v['mejl'] !== '' && !mejl_cista($v['mejl'])) $g['mejl'] = 'Mejl adresa nije ispravna (npr. ime@gmail.com).';
    $cifre = preg_replace('~\D~', '', $v['telefon']);
    if ($v['telefon'] !== '' && (strlen($cifre) < 6 || strlen($cifre) > 15 || preg_match('~[^0-9+()/ .-]~', $v['telefon']))) $g['telefon'] = 'Broj telefona nije ispravan (npr. 063 123 4567).';
    if ($v['mejl'] === '' && $v['telefon'] === '') $g['telefon'] = 'Upišite telefon ili mejl, da bismo mogli da vam odgovorimo.';
    if ($tema === 'opste' && $v['poruka'] === '') $g['poruka'] = 'Napišite poruku.';
    if (preg_match_all('~https?://~i', $v['poruka']) > 2) $g['poruka'] = 'Poruka ima previše linkova.';

    if ($g) return ['ok' => false, 'greske' => $g, 'opsta' => null, 'v' => $v];
    if (!upit_token_ok((string) ($in['token'] ?? ''))) {
        return ['ok' => false, 'greske' => [], 'opsta' => 'Forma je istekla ili je poslata prebrzo. Pošaljite je ponovo.', 'v' => $v];
    }
    $ip = 'ip:' . hash('sha256', (string) ($_SERVER['REMOTE_ADDR'] ?? '') . upit_tajna());
    if (!upit_limit([$ip => 5, 'sve' => 60], 3600)) {
        return ['ok' => false, 'greske' => [], 'opsta' => 'Poslali ste više upita za kratko vreme. Pozovite nas ili pokušajte ponovo za sat vremena.', 'v' => $v];
    }

    // 1) čuvanje (upit se nikad ne gubi)
    if (!is_dir(UPITI)) @mkdir(UPITI, 0755, true);
    $id = date('Ymd-His') . '-' . bin2hex(random_bytes(3));
    $zapis = ['id' => $id, 'datum' => date('c'), 'obradjen' => false] + $v + ['proizvodNaziv' => $p['naziv'] ?? ''];
    $f = UPITI . "/$id.json";
    $sacuvan = @file_put_contents($f, json_encode($zapis, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), LOCK_EX) !== false;

    // 2) mejl
    $k = kontakt();
    $za = mejl_cista((string) (mejl_podesavanja()['za'] ?? '')) ?: (string) ($k['mejl'] ?? '');
    $greska = posalji_mejl($za, upit_naslov($zapis), upit_tekst_mejla($zapis), $v['mejl'], $v['ime']);
    if ($greska) error_log("Mlin upit $id: mejl nije poslat: $greska");
    $zapis['mejl_poslat'] = $greska === null;
    $zapis['mejl_greska'] = $greska;
    if ($sacuvan) @file_put_contents($f, json_encode($zapis, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), LOCK_EX);

    // stari upiti se brišu posle godinu dana (lični podaci se ne čuvaju bez potrebe)
    foreach (glob(UPITI . '/*.json') ?: [] as $star) if (@filemtime($star) < time() - UPIT_CUVAJ_DANA * 86400) @unlink($star);

    if (!$sacuvan && $greska) {
        return ['ok' => false, 'greske' => [], 'opsta' => 'Upit trenutno ne može da se pošalje. Pozovite nas na ' . telefon() . '.', 'v' => $v];
    }
    return ['ok' => true];
}

function upit_naslov(array $z): string
{
    $sta = $z['tema'] === 'shop' && $z['proizvodNaziv'] !== '' ? $z['proizvodNaziv'] : UPIT_TEME[$z['tema']];
    return "Upit sa sajta: $sta · {$z['ime']}";
}

function upit_tekst_mejla(array $z): string
{
    $lok = array_column(lokacije(), 'naziv', 'id');
    $redovi = [
        'Tema' => UPIT_TEME[$z['tema']],
        'Ime' => $z['ime'],
        'Telefon' => $z['telefon'],
        'Mejl' => $z['mejl'],
    ];
    if ($z['tema'] === 'bike') {
        $redovi += [
            'Datum događaja' => $z['datumDogadjaja'] !== '' ? datum($z['datumDogadjaja']) : '',
            'Mesto' => $z['mesto'],
            'Broj gostiju' => $z['gosti'],
            'Vrsta događaja' => $z['vrsta'],
        ];
    }
    if ($z['tema'] === 'shop') {
        $redovi += [
            'Proizvod' => $z['proizvodNaziv'] !== '' ? $z['proizvodNaziv'] . ' (' . SAJT_URL . "/shop/{$z['proizvod']}/)" : '',
            'Veličina' => $z['velicina'],
            'Boja' => $z['boja'],
            'Količina' => $z['kolicina'],
            'Preuzimanje' => $lok[$z['preuzimanje']] ?? '',
        ];
    }
    $t = "Novi upit sa sajta " . mejl_domen() . "\n\n";
    foreach ($redovi as $k => $v) if ($v !== '') $t .= "$k: $v\n";
    if ($z['poruka'] !== '') $t .= "\nPoruka:\n{$z['poruka']}\n";
    $t .= "\n---\n";
    $t .= $z['mejl'] !== '' ? "Odgovorite direktno na ovaj mejl: odgovor ide gostu ({$z['mejl']}).\n" : "Gost nije ostavio mejl: odgovorite pozivom ili porukom na {$z['telefon']}.\n";
    $t .= 'Svi upiti su i u adminu: ' . SAJT_URL . "/admin/#/upiti\n";
    return $t;
}
