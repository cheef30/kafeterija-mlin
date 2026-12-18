<?php
// Slanje mejla za formu upita. Koriste ga javni sajt (index.php) i admin (api.php).
//
// Podešavanja su u podaci/mejl.php (pravi ih admin: Podešavanja → Mejl za upite):
//   za       adresa na koju stižu upiti (prazno: mejl iz Kontakta)
//   od       adresa pošiljaoca, mora biti na domenu sajta (npr. upit@mlinkafeterija.rs)
//   smtp     host, port, sifrovanje (ssl|tls), korisnik, lozinka; prazan host = PHP mail() hostinga
// Odgovor na upit ide direktno gostu (Reply-To), pošiljalac je uvek adresa na našem domenu,
// pa mejl prolazi SPF/DKIM proveru i ne završava u spamu.
declare(strict_types=1);

const MEJL_PODESAVANJA = __DIR__ . '/../podaci/mejl.php';

function mejl_podesavanja(): array
{
    $p = [];
    if (is_file(MEJL_PODESAVANJA)) {
        if (function_exists('opcache_invalidate')) @opcache_invalidate(MEJL_PODESAVANJA, true);
        $p = include MEJL_PODESAVANJA;
    }
    $p = is_array($p) ? $p : [];
    $p['smtp'] = (is_array($p['smtp'] ?? null) ? $p['smtp'] : []) + ['host' => '', 'port' => 465, 'sifrovanje' => 'ssl', 'korisnik' => '', 'lozinka' => ''];
    return $p + ['za' => '', 'od' => ''];
}

/** Domen sajta iz SAJT_URL (bez www), npr. mlinkafeterija.rs. */
function mejl_domen(): string
{
    $h = (string) parse_url(defined('SAJT_URL') ? SAJT_URL : '', PHP_URL_HOST);
    return preg_replace('~^www\.~', '', $h) ?: 'localhost';
}

/** Adresa bez razmaka i novih redova (zaštita od ubacivanja zaglavlja). */
function mejl_cista(string $a): string
{
    $a = trim(str_replace(["\r", "\n", "\0"], '', $a));
    return filter_var($a, FILTER_VALIDATE_EMAIL) ? $a : '';
}

function mejl_zaglavlje_tekst(string $s): string
{
    $s = trim(str_replace(["\r", "\n", "\0"], ' ', $s));
    return preg_match('~[^\x20-\x7E]~', $s) ? '=?UTF-8?B?' . base64_encode($s) . '?=' : $s;
}

/**
 * Šalje mejl. Vraća null ako je poslat, inače kratak opis greške (za admin i log).
 * $replyTo: adresa gosta (može prazno), $replyIme: ime gosta.
 */
function posalji_mejl(string $za, string $naslov, string $tekst, string $replyTo = '', string $replyIme = ''): ?string
{
    $p = mejl_podesavanja();
    $za = mejl_cista($za);
    if ($za === '') return 'Adresa primaoca nije ispravna.';
    $od = mejl_cista((string) $p['od']) ?: ('sajt@' . mejl_domen());
    $replyTo = mejl_cista($replyTo);

    $zaglavlja = [
        'Date' => date('r'),
        'From' => mejl_zaglavlje_tekst('Sajt Kafeterija Mlin') . " <$od>",
        'To' => $za,
        'Subject' => mejl_zaglavlje_tekst($naslov),
        'Message-ID' => '<' . bin2hex(random_bytes(12)) . '@' . mejl_domen() . '>',
        'MIME-Version' => '1.0',
        'Content-Type' => 'text/plain; charset=UTF-8',
        'Content-Transfer-Encoding' => 'base64',
        'X-Mailer' => 'mlin-sajt',
    ];
    if ($replyTo !== '') $zaglavlja['Reply-To'] = ($replyIme !== '' ? mejl_zaglavlje_tekst($replyIme) . ' ' : '') . "<$replyTo>";
    $telo = rtrim(chunk_split(base64_encode(str_replace(["\r\n", "\r"], "\n", $tekst)), 76, "\r\n"));

    $s = $p['smtp'];
    if (trim((string) $s['host']) !== '') return smtp_posalji($s, $od, $za, $zaglavlja, $telo);

    if (!function_exists('mail')) return 'Hosting ne dozvoljava PHP mail(). Upišite SMTP podešavanja.';
    $hdr = [];
    foreach ($zaglavlja as $k => $v) if (!in_array($k, ['To', 'Subject'], true)) $hdr[] = "$k: $v";
    $ok = @mail($za, $zaglavlja['Subject'], $telo, implode("\r\n", $hdr), '-f' . $od)
        || @mail($za, $zaglavlja['Subject'], $telo, implode("\r\n", $hdr)); // neki hostinzi ne dozvoljavaju -f
    return $ok ? null : 'PHP mail() nije uspeo (hosting nije prihvatio poruku).';
}

/** Minimalni SMTP klijent: SSL (465) ili STARTTLS (587), AUTH LOGIN. */
function smtp_posalji(array $s, string $od, string $za, array $zaglavlja, string $telo): ?string
{
    $host = trim((string) $s['host']);
    $port = (int) ($s['port'] ?: 465);
    $ssl = ($s['sifrovanje'] ?? 'ssl') === 'ssl';
    $ctx = stream_context_create(['ssl' => ['verify_peer' => true, 'verify_peer_name' => true, 'SNI_enabled' => true]]);
    $c = @stream_socket_client(($ssl ? 'ssl://' : 'tcp://') . "$host:$port", $errno, $errstr, 15, STREAM_CLIENT_CONNECT, $ctx);
    if (!$c) return "Nema veze sa SMTP serverom $host:$port ($errstr).";
    stream_set_timeout($c, 20);

    $citaj = function () use ($c): array {
        $sve = '';
        while (($red = fgets($c, 1024)) !== false) {
            $sve .= $red;
            if (strlen($red) < 4 || $red[3] === ' ') break;
        }
        return [(int) substr($sve, 0, 3), trim($sve)];
    };
    $komanda = function (string $cmd, array $ocekuj) use ($c, $citaj): ?string {
        fwrite($c, $cmd . "\r\n");
        [$kod, $odg] = $citaj();
        return in_array($kod, $ocekuj, true) ? null : "SMTP odbio ($kod): " . substr($odg, 0, 160);
    };
    $kraj = function (?string $g) use ($c): ?string { @fwrite($c, "QUIT\r\n"); @fclose($c); return $g; };

    [$kod] = $citaj();
    if ($kod !== 220) return $kraj("SMTP server se nije javio ispravno ($kod).");
    $ehlo = 'EHLO ' . mejl_domen();
    if ($g = $komanda($ehlo, [250])) return $kraj($g);
    if (!$ssl) {
        if ($g = $komanda('STARTTLS', [220])) return $kraj($g);
        if (!@stream_socket_enable_crypto($c, true, STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT)) return $kraj('STARTTLS nije uspeo.');
        if ($g = $komanda($ehlo, [250])) return $kraj($g);
    }
    if ((string) $s['korisnik'] !== '') {
        if ($g = $komanda('AUTH LOGIN', [334])) return $kraj($g);
        if ($g = $komanda(base64_encode((string) $s['korisnik']), [334])) return $kraj($g);
        if ($komanda(base64_encode((string) $s['lozinka']), [235])) return $kraj('SMTP prijava nije uspela: proverite korisnika i lozinku mejl naloga.');
    }
    if ($g = $komanda("MAIL FROM:<$od>", [250])) return $kraj($g);
    if ($g = $komanda("RCPT TO:<$za>", [250, 251])) return $kraj($g);
    if ($g = $komanda('DATA', [354])) return $kraj($g);
    $poruka = '';
    foreach ($zaglavlja as $k => $v) $poruka .= "$k: $v\r\n";
    $poruka .= "\r\n" . preg_replace('~^\.~m', '..', $telo) . "\r\n.";
    if ($g = $komanda($poruka, [250])) return $kraj($g);
    return $kraj(null);
}
