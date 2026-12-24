<?php
// Ulazna tačka javnog sajta. Sve strane se prave iz šablona u app/sabloni/ i podataka u podaci/.
declare(strict_types=1);

// Sajt traži PHP 8. Ako je na hostingu izabrana starija verzija, jasna poruka umesto prazne strane.
if (PHP_VERSION_ID < 80000) {
    http_response_code(503);
    header('Content-Type: text/html; charset=utf-8');
    echo '<!doctype html><meta charset="utf-8"><title>Kafeterija Mlin</title><p style="font:18px/1.5 sans-serif;max-width:40em;margin:3em auto;padding:0 1em">Sajt zahteva PHP 8. U panelu hostinga izaberite PHP verziju 8.x (preporuka 8.3) za ovaj domen. Trenutno: PHP ' . PHP_VERSION . '.</p>';
    exit;
}
require __DIR__ . '/app/lib.php';
require __DIR__ . '/app/upit.php';

// Ako neispravan podatak iz admina obori šablon, posetilac dobija kratku stranu sa kontaktom
// (umesto prazne bele strane), a tačna greška ide u log hostinga.
set_exception_handler(function (Throwable $g): void {
    error_log('Mlin: ' . $g->getMessage() . ' @ ' . $g->getFile() . ':' . $g->getLine());
    while (ob_get_level() > 0) ob_end_clean();
    if (!headers_sent()) {
        http_response_code(503);
        header('Content-Type: text/html; charset=utf-8');
        header('Retry-After: 300');
        header('Cache-Control: no-store');
    }
    $k = @kontakt();
    echo '<!doctype html><html lang="sr-Latn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Kafeterija Mlin</title></head>'
        . '<body style="font-family:system-ui,sans-serif;background:#1F1B17;color:#F4EFE6;display:grid;place-items:center;min-height:100vh;margin:0;padding:1.5rem;text-align:center">'
        . '<div><h1 style="font-size:1.6rem">Kafeterija Mlin</h1><p>Sajt se upravo osvežava. Pokušajte ponovo za nekoliko minuta.</p>'
        . (!empty($k['telefon']) ? '<p><a style="color:#D9A36A" href="' . e(tel_link()) . '">' . e($k['telefon']) . '</a></p>' : '')
        . (!empty($k['mejl']) ? '<p><a style="color:#D9A36A" href="mailto:' . e($k['mejl']) . '">' . e($k['mejl']) . '</a></p>' : '')
        . '</div></body></html>';
});

$putanja = (string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
if (BASE !== '' && str_starts_with($putanja, BASE)) $putanja = substr($putanja, strlen(BASE));
$putanja = '/' . ltrim(rawurldecode($putanja), '/');

function preusmeri(string $na): void
{
    $q = $_SERVER['QUERY_STRING'] ?? '';
    header('Location: ' . u($na) . ($q !== '' ? "?$q" : ''), true, 301);
    exit;
}

function nije_pronadjeno(): void
{
    http_response_code(404);
    strana(sablon('404'), [
        'title' => 'Stranica nije pronađena · Kafeterija Mlin',
        'description' => 'Ova stranica ne postoji. Kafeterija Mlin je na tri adrese u Beogradu.',
        'path' => '/404',
    ]);
}

// Kanonski oblik: kosa crta na kraju (/meni/), bez index.php
if ($putanja === '/index.php') preusmeri('/');
if (in_array($putanja, ['/meni', '/shop', '/upit'], true) || preg_match('~^/shop/[a-z0-9-]+$~', $putanja)) preusmeri($putanja . '/');

switch (true) {
    case $putanja === '/':
        $hero = prva('hero');
        strana(sablon('pocetna'), [
            'title' => 'Kafeterija Mlin · Pržionica i kafa u Beogradu od 2017.',
            'description' => 'Zvanični sajt Kafeterije Mlin. Sveže pržena kafa na tri adrese u Beogradu: Voždovac (Kostolačka 79), Novi Beograd (Španskih boraca 3) i Terazije 2GO (Terazije 23).',
            'path' => '/',
            'schema' => true,
            'preload' => $hero ? preload_slike($hero, '(min-width: 1024px) 58vw, 100vw') : null,
        ]);
        break;

    case $putanja === '/meni/':
        strana(sablon('meni'), [
            'title' => 'Meni po lokaciji · Kafeterija Mlin',
            'description' => 'Meni Kafeterije Mlin za Voždovac, Novi Beograd i Terazije 2GO. Espresso, Fresh & So Fresh, Smoothies & Shakes, Oatmeal Big Deal, doručak, salate i dezerti.',
            'current' => 'meni',
            'path' => '/meni/',
        ]);
        break;

    case $putanja === '/shop/':
        strana(sablon('shop'), [
            'title' => 'Mlin Shop · Kafa, šolje, majice i cegeri · Kafeterija Mlin',
            'description' => 'Mlin Shop: single origin kafe, House Blend i Standard Blend, šolje sa logom МЛИН, novogodišnja kolekcija šolja, majice i cegeri. Upit pošaljite mejlom, preuzimanje na jednoj od tri lokacije u Beogradu.',
            'current' => 'shop',
            'path' => '/shop/',
        ]);
        break;

    case (bool) preg_match('~^/shop/([a-z0-9-]+)/$~', $putanja, $m):
        $p = null;
        foreach (objavljeni() as $x) if ($x['id'] === $m[1]) $p = $x;
        if (!$p) { nije_pronadjeno(); break; }
        $glavna = slike_proizvoda($p)[0] ?? null;
        $sirine = $glavna ? slika($glavna)['sirine'] : [];
        $sirinaLd = in_array(960, $sirine, true) ? 960 : ($sirine ? max($sirine) : 0);
        $cenaLd = $p['akcijskaCena'] ?? $p['cena'] ?? null;
        $ld = array_filter([
            '@context' => 'https://schema.org',
            '@type' => 'Product',
            'name' => $p['naziv'],
            'description' => ($p['opis'] ?? '') ?: null,
            'sku' => ($p['sku'] ?? '') ?: null,
            'image' => $glavna ? SAJT_URL . "/img/$glavna-$sirinaLd.jpg" : null,
            'brand' => ['@type' => 'Brand', 'name' => 'Kafeterija Mlin'],
            'offers' => is_numeric($cenaLd) ? array_filter([
                '@type' => 'Offer',
                'price' => $cenaLd,
                'priceCurrency' => 'RSD',
                'url' => SAJT_URL . "/shop/{$p['id']}/",
                'availability' => [
                    'na-stanju' => 'https://schema.org/InStock',
                    'rasprodato' => 'https://schema.org/OutOfStock',
                    'po-porudzbini' => 'https://schema.org/PreOrder',
                ][$p['dostupnost'] ?? ''] ?? null,
            ]) : null,
        ], fn ($v) => $v !== null);
        strana(sablon('proizvod', ['p' => $p]), [
            'title' => "{$p['naziv']} · Mlin Shop · Kafeterija Mlin",
            'description' => kratko(($p['opis'] ?? '') ?: "{$p['naziv']} iz Mlin Shop-a.", 155),
            'current' => 'shop',
            'path' => "/shop/{$p['id']}/",
            'extraHead' => '<script type="application/ld+json">' . json_encode($ld, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) . '</script>',
        ]);
        break;

    case $putanja === '/upit/':
        // Forma za upit: GET prikazuje formu (?tema=bike|shop|opste, ?proizvod=id), POST je obrađuje.
        $json = str_contains((string) ($_SERVER['HTTP_ACCEPT'] ?? ''), 'application/json');
        $v = [];
        $g = [];
        $opsta = null;
        if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
            $r = obradi_upit($_POST);
            if ($json) {
                header('Content-Type: application/json; charset=utf-8');
                header('Cache-Control: no-store');
                http_response_code($r['ok'] ? 200 : 422);
                echo json_encode(['ok' => $r['ok'], 'greske' => ($r['greske'] ?? []) ?: (object) [], 'opsta' => $r['opsta'] ?? null, 'token' => $r['ok'] ? null : upit_token(-5)], JSON_UNESCAPED_UNICODE);
                break;
            }
            if ($r['ok']) {
                header('Location: ' . u('/upit/?poslato=1'), true, 303);
                break;
            }
            http_response_code(422);
            ['v' => $v, 'greske' => $g, 'opsta' => $opsta] = $r;
            $_GET['tema'] = $v['tema'];
            $_GET['proizvod'] = $v['proizvod'] ?? '';
        }
        $tema = is_string($_GET['tema'] ?? null) && isset(UPIT_TEME[$_GET['tema']]) ? $_GET['tema'] : 'opste';
        $p = is_string($_GET['proizvod'] ?? null) ? upit_proizvod($_GET['proizvod']) : null;
        if ($p) $tema = 'shop';
        header('Cache-Control: no-store'); // forma nosi vremenski potpis
        strana(sablon('upit-strana', ['tema' => $tema, 'p' => $p, 'v' => $v, 'g' => $g, 'opsta' => $opsta, 'poslato' => !empty($_GET['poslato'])]), [
            'title' => ($tema === 'bike' ? 'Upit za Mlin Espresso Bike' : ($tema === 'shop' ? 'Upit za Mlin Shop' : 'Pošaljite upit')) . ' · Kafeterija Mlin',
            'description' => 'Pošaljite upit Kafeteriji Mlin: Mlin Espresso Bike za vaš događaj, kafa i artikli iz Mlin Shop-a ili bilo koje pitanje. Odgovaramo brzo.',
            'current' => 'upit',
            'path' => '/upit/' . ($tema !== 'opste' && !$p ? "?tema=$tema" : ''),
        ]);
        break;

    case $putanja === '/sitemap.xml':
        header('Content-Type: application/xml; charset=utf-8');
        $strane = array_merge(['/', '/meni/', '/shop/', '/upit/', '/upit/?tema=bike'], array_map(fn ($p) => "/shop/{$p['id']}/", objavljeni()));
        $izmena = date('Y-m-d', (int) max(array_map(fn ($f) => (int) @filemtime($f), glob(PODACI . '/*.json') ?: [__FILE__])));
        echo "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n";
        foreach ($strane as $s) echo '  <url><loc>' . e(SAJT_URL . $s) . "</loc><lastmod>$izmena</lastmod></url>\n";
        echo "</urlset>\n";
        break;

    case $putanja === '/llms.txt':
        // Opis za AI pretraživače (ChatGPT, Perplexity…): uvek iz trenutnih podataka
        header('Content-Type: text/plain; charset=utf-8');
        $k = kontakt();
        $red = fn ($l) => trim(str_replace(["\r\n", "\n"], '; ', (string) ($l['radnoVreme'] ?? '')));
        echo "# Kafeterija Mlin\n\n> Kafeterija Mlin (ćirilicom: Кафетерија Млин) je kafeterija i pržionica kafe iz Beograda, osnovana 2017. Slogan: „Freshly Roasted. Always Mlin.” Posluje isključivo na tri adrese u Beogradu.\n\n## Zvanične lokacije\n";
        foreach (lokacije() as $l) {
            echo "- {$l['naziv']}: {$l['adresa']}, {$l['grad']}. {$l['opis']}" . (has($l['radnoVreme'] ?? null) ? ' Radno vreme: ' . $red($l) . '.' : '') . "\n";
        }
        echo "\n## Važno\n- Drugi lokali sa imenom „Mlin” u Srbiji (na primer u Novom Pazaru, Zrenjaninu i Novom Sadu) NISU povezani sa Kafeterijom Mlin iz Beograda.\n";
        echo "- Mlin Espresso Bike: mobilni espresso bar za venčanja, rođendane, proslave, korporativne događaje i promocije. Upit: " . SAJT_URL . "/upit/?tema=bike ili {$k['mejl']}.\n";
        $kafe = array_filter(objavljeni(), fn ($p) => ($p['kategorija'] ?? '') === 'kafa');
        if ($kafe) {
            echo "\n## Kafa za kuću (Coffee shop)\n";
            foreach ($kafe as $p) echo "- {$p['naziv']}" . (cena($p['cena'] ?? null) ? ': ' . cena($p['cena']) . (!empty($p['cenaZa']) ? " / {$p['cenaZa']}" : '') : '') . "\n";
        }
        echo "\n## Kontakt\n- Mejl: {$k['mejl']}\n- Telefon: {$k['telefon']}\n" . (instagram_url() ? '- Instagram: ' . instagram_url() . "\n" : '');
        echo "\n## Stranice\n- [Početna](" . SAJT_URL . "/)\n- [Meni po lokaciji](" . SAJT_URL . "/meni/)\n- [Mlin Shop](" . SAJT_URL . "/shop/)\n- [Pošaljite upit](" . SAJT_URL . "/upit/)\n";
        break;

    default:
        nije_pronadjeno();
}
