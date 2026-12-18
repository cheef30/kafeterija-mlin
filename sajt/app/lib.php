<?php
// Zajedničke funkcije javnog sajta: podaci, slike, cene, linkovi.
// Sadržaj je u JSON fajlovima u folderu podaci/ i menja se kroz admin panel (/admin/).
declare(strict_types=1);

// Posetilac nikad ne vidi PHP upozorenja; idu u log hostinga.
ini_set('display_errors', '0');
ini_set('log_errors', '1');

require_once __DIR__ . '/config.php';

const PODACI = __DIR__ . '/../podaci';

/** Učitava JSON iz podaci/ (jednom po zahtevu). */
function podatak(string $ime): array
{
    static $kes = [];
    if (!isset($kes[$ime])) {
        $f = PODACI . '/' . $ime . '.json';
        $d = is_file($f) ? json_decode((string) file_get_contents($f), true) : null;
        $kes[$ime] = is_array($d) ? $d : [];
    }
    return $kes[$ime];
}

/** HTML escape. */
function e($v): string
{
    return htmlspecialchars((string) $v, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/** Putanja unutar sajta (sa BASE prefiksom ako sajt nije u korenu domena). */
function u(string $p = '/'): string
{
    if (preg_match('~^(https?:|mailto:|tel:|#)~', $p)) return $p;
    return BASE . ($p !== '' && $p[0] === '/' ? $p : '/' . $p);
}

/** Bezbedan spoljni link: samo http(s), inače null. */
function spoljni($url): ?string
{
    return is_string($url) && preg_match('~^https?://~i', $url) ? $url : null;
}

/** Prvih $n znakova (UTF-8), bez zavisnosti od mbstring. */
function kratko(string $s, int $n): string
{
    return preg_match('/^.{0,' . $n . '}/us', $s, $m) ? $m[0] : $s;
}

function is_todo($v): bool
{
    return $v === null || $v === '' || (is_string($v) && str_starts_with(strtoupper(trim($v)), 'TODO'));
}

function has($v): bool
{
    return !is_todo($v);
}

/** 1900 → „1.900 RSD”. */
function cena($v): ?string
{
    if (is_todo($v)) return null;
    if (is_numeric($v)) return number_format((float) $v, 0, ',', '.') . ' RSD';
    return (string) $v;
}

const MESECI = ['januar', 'februar', 'mart', 'april', 'maj', 'jun', 'jul', 'avgust', 'septembar', 'oktobar', 'novembar', 'decembar'];

/** „2026-11-18” → „18. novembar 2026.” */
function datum(string $iso): string
{
    $t = strtotime($iso . ' 12:00:00');
    if ($t === false) return $iso;
    return date('j', $t) . '. ' . MESECI[(int) date('n', $t) - 1] . ' ' . date('Y', $t) . '.';
}

/* ---------- Lokacije i kontakt ---------- */
function lokacije(): array
{
    return podatak('lokacije');
}

function kontakt(): array
{
    return podatak('kontakt');
}

/** Radno vreme kao HTML (svaki red posebno) ili prazno ako nije uneto. */
function radno_vreme(array $l): string
{
    $v = $l['radnoVreme'] ?? null;
    if (!has($v)) return '';
    $redovi = array_filter(array_map('trim', preg_split('~\R~u', (string) $v)));
    return implode('<br>', array_map('e', $redovi));
}

/**
 * Da li je lokacija sada otvorena, iz radnog vremena za Google (openingHoursSchema, npr. „Mo-Fr 08:00-22:00”).
 * Vraća ['otvoreno' => bool, 'tekst' => „Otvoreno do 22:00” | „Otvara u 09:00” | „Otvara sutra u 08:00” | „Otvara u ponedeljak u 08:00”]
 * ili null ako radno vreme nije uneto. Vreme je beogradsko (config.php).
 */
function status_lokacije(array $l, ?int $sada = null): ?array
{
    $unosi = $l['openingHoursSchema'] ?? null;
    if (!is_array($unosi) || !$unosi) return null;
    $DANI = ['Mo' => 1, 'Tu' => 2, 'We' => 3, 'Th' => 4, 'Fr' => 5, 'Sa' => 6, 'Su' => 7];
    $raspored = []; // dan (1-7) => [[od, do] u minutima]
    foreach ($unosi as $u) {
        if (!is_string($u) || !preg_match('~^([A-Za-z,\-]+)\s+(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$~', trim($u), $m)) continue;
        $od = (int) $m[2] * 60 + (int) $m[3];
        $do = (int) $m[4] * 60 + (int) $m[5];
        if ($do <= $od) $do += 24 * 60; // radi posle ponoći
        foreach (explode(',', $m[1]) as $deo) {
            $g = explode('-', $deo);
            $a = $DANI[$g[0]] ?? null;
            $b = $DANI[$g[1] ?? $g[0]] ?? null;
            if (!$a || !$b) continue;
            for ($d = $a, $i = 0; $i < 7; $d = $d % 7 + 1, $i++) {
                $raspored[$d][] = [$od, $do];
                if ($d === $b) break;
            }
        }
    }
    if (!$raspored) return null;
    $sada ??= time();
    $dan = (int) date('N', $sada);
    $min = (int) date('G', $sada) * 60 + (int) date('i', $sada);
    $hm = fn (int $x) => sprintf('%02d:%02d', intdiv($x % 1440, 60), $x % 60);
    // juče posle ponoći (npr. do 02:00)
    foreach ($raspored[($dan + 5) % 7 + 1] ?? [] as [$od, $do]) if ($do > 1440 && $min < $do - 1440) return ['otvoreno' => true, 'tekst' => 'Otvoreno do ' . $hm($do)];
    foreach ($raspored[$dan] ?? [] as [$od, $do]) {
        if ($min >= $od && $min < $do) return ['otvoreno' => true, 'tekst' => 'Otvoreno do ' . $hm($do)];
    }
    foreach ($raspored[$dan] ?? [] as [$od]) if ($min < $od) return ['otvoreno' => false, 'tekst' => 'Otvara u ' . $hm($od)];
    // sledeći dan kad radi: „Otvara sutra u 08:00” ili „Otvara u ponedeljak u 08:00”
    $NAZIVI = [1 => 'ponedeljak', 'utorak', 'sredu', 'četvrtak', 'petak', 'subotu', 'nedelju'];
    for ($i = 1, $d = $dan % 7 + 1; $i <= 7; $i++, $d = $d % 7 + 1) {
        if (empty($raspored[$d])) continue;
        $u = $hm(min(array_column($raspored[$d], 0)));
        return ['otvoreno' => false, 'tekst' => $i === 1 ? "Otvara sutra u $u" : "Otvara u {$NAZIVI[$d]} u $u"];
    }
    return null;
}

function maps_url(array $l): string
{
    return 'https://www.google.com/maps/search/?api=1&query=' . rawurlencode("Kafeterija Mlin, {$l['adresa']}, {$l['grad']}");
}

function instagram_nalog(): ?string
{
    $h = kontakt()['instagram'] ?? null;
    if (!has($h)) return null;
    $h = preg_replace('~[^A-Za-z0-9._]~', '', (string) $h);
    return $h !== '' ? $h : null;
}

/** Poziv: „tel:” link i broj kako se prikazuje. */
function tel_link(): string
{
    return 'tel:' . preg_replace('~[^0-9+]~', '', (string) (kontakt()['telefonLink'] ?? ''));
}

function telefon(): string
{
    return (string) (kontakt()['telefon'] ?? '');
}

/** WhatsApp (samo ako je u adminu uključeno da broj ima WhatsApp), sa već upisanom porukom. */
function whatsapp_url(string $poruka = ''): ?string
{
    if (empty(kontakt()['whatsapp'])) return null;
    $broj = preg_replace('~\D~', '', (string) (kontakt()['telefonLink'] ?? ''));
    return $broj ? "https://wa.me/$broj" . ($poruka !== '' ? '?text=' . rawurlencode($poruka) : '') : null;
}

/** Viber (samo ako je u adminu uključeno da broj ima Viber). */
function viber_url(): ?string
{
    if (empty(kontakt()['viber'])) return null;
    $broj = preg_replace('~[^0-9+]~', '', (string) (kontakt()['telefonLink'] ?? ''));
    return $broj ? 'viber://chat?number=' . rawurlencode($broj) : null;
}

function instagram_url(): ?string
{
    $h = instagram_nalog();
    return $h ? "https://www.instagram.com/$h/" : null;
}

function instagram_dm(): ?string
{
    $h = instagram_nalog();
    return $h ? "https://ig.me/m/$h" : null;
}

/* ---------- Slike (podaci/slike.json) ---------- */
function slike(): array
{
    return podatak('slike')['slike'] ?? [];
}

function slika(?string $id): ?array
{
    static $po_id = null;
    if ($po_id === null) {
        $po_id = [];
        foreach (slike() as $s) $po_id[$s['id']] = $s;
    }
    return $id !== null && isset($po_id[$id]) ? $po_id[$id] : null;
}

/** Sve slike iz kategorije, redom iz biblioteke; ako je zadata lokacija, samo za nju. */
function iz_kategorije(string $kat, ?string $lokacija = null): array
{
    return array_values(array_filter(slike(), fn ($s) => $s['kategorija'] === $kat && ($lokacija === null || ($s['lokacija'] ?? '') === $lokacija)));
}

function prva(string $kat, ?string $lokacija = null): ?array
{
    return iz_kategorije($kat, $lokacija)[0] ?? null;
}

/** Responsivna slika sa eksplicitnim dimenzijama (AVIF/WebP/JPG po onome što slika ima). */
function pic(string $id, string $sizes, array $o = []): string
{
    $img = slika($id);
    if (!$img) return '';
    $set = fn (string $ext) => implode(', ', array_map(fn ($w) => u("/img/$id-$w.$ext") . " {$w}w", $img['sirine']));
    $sirine = $img['sirine'];
    $fallback = in_array(960, $sirine, true) ? 960 : end($sirine);
    $pos = $o['position'] ?? (($img['fokus'] ?? '') && $img['fokus'] !== '50% 50%' ? $img['fokus'] : '');
    $style = 'background-color:' . ($img['bg'] ?? 'transparent') . ';' . ($pos ? "object-position:$pos;" : '');
    $prio = !empty($o['priority']);
    $alt = array_key_exists('alt', $o) ? $o['alt'] : ($img['alt'] ?? '');
    $f = $img['formati'] ?? ['webp', 'jpg'];
    $h = '<picture>';
    if (in_array('avif', $f, true)) $h .= '<source type="image/avif" srcset="' . e($set('avif')) . '" sizes="' . e($sizes) . '">';
    if (in_array('webp', $f, true)) $h .= '<source type="image/webp" srcset="' . e($set('webp')) . '" sizes="' . e($sizes) . '">';
    $h .= '<img src="' . e(u("/img/$id-$fallback.jpg")) . '" srcset="' . e($set('jpg')) . '" sizes="' . e($sizes) . '"'
        . ' width="' . (int) $img['w'] . '" height="' . (int) $img['h'] . '" alt="' . e($alt) . '"'
        . (!empty($o['class']) ? ' class="' . e($o['class']) . '"' : '')
        . ' style="' . e($style) . '"'
        . ' loading="' . ($prio ? 'eager' : 'lazy') . '" decoding="' . ($prio ? 'sync' : 'async') . '" fetchpriority="' . ($prio ? 'high' : 'auto') . '">';
    return $h . '</picture>';
}

/** Srcset za preload naslovne slike. */
function preload_slike(array $img, string $sizes): array
{
    $fmt = in_array('avif', $img['formati'] ?? [], true) ? 'avif' : 'webp';
    return [
        'srcset' => implode(', ', array_map(fn ($w) => u("/img/{$img['id']}-$w.$fmt") . " {$w}w", $img['sirine'])),
        'sizes' => $sizes,
        'type' => "image/$fmt",
    ];
}

/* ---------- Logo i kredne ilustracije ---------- */

/** Logo МЛИН; varijante se prave u paketu (scripts/paket.mjs) iz src/lib/wordmark.mjs. */
function logo(string $varijanta): string
{
    static $kes = [];
    return $kes[$varijanta] ??= (string) @file_get_contents(__DIR__ . "/logo/$varijanta.svg");
}

function kreda(string $vrsta, string $klasa = ''): string
{
    $art = [
        'mlin' => ['0 0 200 250', [
            'M40 128 L160 128 L160 226 L40 226 Z', 'M48 128 C48 104 152 104 152 128', 'M60 180 L140 180 L140 210 L60 210 Z',
            'M96 195 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0', 'M92 106 L92 92 L108 92 L108 106', 'M100 92 L100 66', 'M100 66 L162 66 L162 50',
            'M152 47 C156 44 168 44 172 47', 'M46 226 L46 236 M154 226 L154 236', 'M54 150 L146 150',
            'M28 52 C28 40 46 40 46 52 C46 64 28 64 28 52 Z M33 46 C40 50 34 56 41 59',
            'M58 24 C58 14 74 14 74 24 C74 34 58 34 58 24 Z M62 19 C68 22 63 27 69 30', 'M22 92 C22 84 34 84 34 92 C34 100 22 100 22 92 Z',
        ]],
        'solja' => ['0 0 200 200', [
            'M48 92 L142 92 L142 120 C142 150 122 166 95 166 C68 166 48 150 48 120 Z', 'M142 104 C166 102 168 136 142 138',
            'M28 174 C60 186 130 186 162 174', 'M78 143 L78 117 L95 134 L112 117 L112 143',
            'M76 80 C68 68 86 60 78 46 C72 36 82 28 80 18', 'M97 80 C89 66 107 58 97 42 C91 32 101 24 99 12', 'M118 80 C110 68 128 60 118 46',
        ]],
        'zrno' => ['0 0 200 200', [
            'M100 26 C150 26 172 88 152 140 C134 184 70 188 50 140 C30 92 50 26 100 26 Z', 'M106 36 C78 80 128 110 96 178',
            'M170 40 L180 30 M176 58 L190 56 M160 22 L162 8', 'M24 160 L14 170 M30 178 L22 190',
        ]],
        'para' => ['0 0 120 160', [
            'M18 112 L102 112 L102 128 C102 146 86 154 60 154 C34 154 18 146 18 128 Z', 'M102 118 C118 118 118 136 102 138',
            'M42 98 C34 86 50 78 42 64 C36 54 46 46 44 36', 'M62 98 C54 82 72 74 62 56 C56 46 66 36 64 22', 'M82 98 C74 86 90 78 82 64',
        ]],
    ];
    [$vb, $putanje] = $art[$vrsta];
    $h = '<svg class="chalk ' . e($klasa) . '" viewBox="' . $vb . '" aria-hidden="true" focusable="false" data-chalk><g class="chalk__lines">';
    foreach ($putanje as $i => $d) $h .= '<path d="' . $d . '" pathLength="1" style="--i:' . $i . '"/>';
    return $h . '</g></svg>';
}

/* ---------- Shop ---------- */
const DOSTUPNOST = ['na-stanju' => 'Na stanju', 'po-porudzbini' => 'Po porudžbini', 'rasprodato' => 'Rasprodato'];

function shop(): array
{
    return podatak('shop') + ['kategorije' => [], 'proizvodi' => []];
}

function objavljeni(): array
{
    return array_values(array_filter(shop()['proizvodi'], fn ($p) => !empty($p['objavljeno'])));
}

function kategorija_naziv(string $id): string
{
    foreach (shop()['kategorije'] as $k) if ($k['id'] === $id) return $k['naziv'];
    return $id;
}

/** Slike proizvoda koje postoje u biblioteci; prva je glavna. */
function slike_proizvoda(array $p): array
{
    return array_values(array_filter($p['slike'] ?? [], fn ($id) => slika($id) !== null));
}

function dostupnost_naziv(?string $d): string
{
    return $d ? (DOSTUPNOST[$d] ?? '') : '';
}

/** ['sada' => „1.200 RSD”, 'staro' => „1.500 RSD” | null] */
function cene(array $p): array
{
    $redovna = cena($p['cena'] ?? null);
    $akcija = isset($p['akcijskaCena']) && $p['akcijskaCena'] !== null ? cena($p['akcijskaCena']) : null;
    return $akcija && $redovna ? ['sada' => $akcija, 'staro' => $redovna] : ['sada' => $redovna, 'staro' => null];
}

/** „ / 250 g” posle cene, ako je zadato na šta se cena odnosi. */
function cena_za(array $p): string
{
    return !empty($p['cenaZa']) ? '<span class="product__za"> / ' . e($p['cenaZa']) . '</span>' : '';
}

function detalj(array $p, string $naziv): string
{
    foreach ($p['detalji'] ?? [] as $d) if (($d['naziv'] ?? '') === $naziv) return (string) ($d['vrednost'] ?? '');
    return '';
}

/* ---------- Šabloni ---------- */

/** Iscrtava šablon iz app/sabloni/ sa zadatim promenljivama i vraća HTML. */
function sablon(string $ime, array $vars = []): string
{
    extract($vars, EXTR_SKIP);
    ob_start();
    require __DIR__ . "/sabloni/$ime.php";
    return (string) ob_get_clean();
}

/** Cela strana: zaglavlje, sadržaj, futer. */
function strana(string $sadrzaj, array $meta): void
{
    header('Content-Type: text/html; charset=utf-8');
    echo sablon('okvir', ['sadrzaj' => $sadrzaj] + $meta);
}
