<?php
/** @var string $sadrzaj @var string $title @var string $description */
$current = $current ?? '';
$path = $path ?? '/';
$preload = $preload ?? null;
$schema = $schema ?? false;
$extraHead = $extraHead ?? '';
$canonical = SAJT_URL . $path;
$ogImage = SAJT_URL . '/og-image.jpg';
$kontakt = kontakt();
$lokacije = lokacije();
$ig = instagram_url();

$ld = null;
if ($schema) {
    $grana = [[
        '@type' => 'Organization',
        '@id' => SAJT_URL . '/#organizacija',
        'name' => 'Kafeterija Mlin',
        'alternateName' => 'Кафетерија Млин',
        'url' => SAJT_URL . '/',
        'logo' => SAJT_URL . '/assets/mlin-wordmark-grafit.svg',
        'image' => $ogImage,
        'foundingDate' => '2017',
        'email' => $kontakt['mejl'] ?? '',
        'telephone' => $kontakt['telefonLink'] ?? '',
        'slogan' => 'Freshly Roasted. Always Mlin.',
        'description' => 'Kafeterija i pržionica kafe iz Beograda, osnovana 2017. Posluje isključivo na tri adrese: Kostolačka 79 (Voždovac), Španskih boraca 3 (Novi Beograd) i Terazije 23 (Terazije 2GO).',
    ] + ($ig ? ['sameAs' => [$ig]] : []) + [
        'subOrganization' => array_map(fn ($l) => ['@id' => SAJT_URL . '/#' . $l['id']], $lokacije),
    ]];
    foreach ($lokacije as $l) {
        $slikaLok = prva('lokacija', $l['id'])['id'] ?? $l['slika'];
        $g = [
            '@type' => 'CafeOrCoffeeShop',
            '@id' => SAJT_URL . '/#' . $l['id'],
            'name' => 'Kafeterija Mlin · ' . $l['naziv'],
            'parentOrganization' => ['@id' => SAJT_URL . '/#organizacija'],
            'url' => SAJT_URL . '/#lokacije',
            'image' => SAJT_URL . "/img/$slikaLok-960.jpg",
            'telephone' => $kontakt['telefonLink'] ?? '',
            'email' => $kontakt['mejl'] ?? '',
            'servesCuisine' => 'Kafa',
            'hasMap' => maps_url($l),
            'hasMenu' => SAJT_URL . '/meni/#' . $l['id'],
            'address' => [
                '@type' => 'PostalAddress',
                'streetAddress' => $l['adresa'],
                'addressLocality' => $l['grad'],
                'postalCode' => $l['postanskiBroj'],
                'addressCountry' => 'RS',
            ],
        ];
        if (is_array($l['geo'] ?? null)) $g['geo'] = ['@type' => 'GeoCoordinates', 'latitude' => $l['geo']['lat'], 'longitude' => $l['geo']['lng']];
        if (has($l['openingHoursSchema'] ?? null)) $g['openingHours'] = $l['openingHoursSchema'];
        $grana[] = $g;
    }
    $ld = ['@context' => 'https://schema.org', '@graph' => $grana];
}

$linkovi = [
    ['href' => u('/#lokacije'), 'label' => 'Lokacije', 'key' => 'lokacije'],
    ['href' => u('/#przionica'), 'label' => 'Pržionica', 'key' => 'przionica'],
    ['href' => u('/meni/'), 'label' => 'Meni', 'key' => 'meni'],
    ['href' => u('/shop/'), 'label' => 'Shop', 'key' => 'shop'],
    ['href' => u('/#espresso-bike'), 'label' => 'Espresso Bike', 'key' => 'bike'],
    ['href' => u('/#novosti'), 'label' => 'Novosti', 'key' => 'novosti'],
];
$js = @filemtime(__DIR__ . '/../../js/site.js') ?: 1;
?><!doctype html>
<html lang="sr-Latn">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= e($title) ?></title>
<meta name="description" content="<?= e($description) ?>">
<link rel="canonical" href="<?= e($canonical) ?>">
<meta name="theme-color" content="#1F1B17">
<link rel="icon" href="<?= u('/favicon.svg') ?>" type="image/svg+xml">
<link rel="icon" href="<?= u('/favicon-32.png') ?>" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="<?= u('/apple-touch-icon.png') ?>">
<link rel="preload" href="<?= u('/fonts/archivo-latin.woff2') ?>" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="<?= u('/fonts/source-sans-3-latin.woff2') ?>" as="font" type="font/woff2" crossorigin>
<?php if ($preload): ?>
<link rel="preload" as="image" type="<?= e($preload['type']) ?>" imagesrcset="<?= e($preload['srcset']) ?>" imagesizes="<?= e($preload['sizes']) ?>" fetchpriority="high">
<?php endif ?>
<meta property="og:type" content="website">
<meta property="og:locale" content="sr_RS">
<meta property="og:site_name" content="Kafeterija Mlin">
<meta property="og:title" content="<?= e($title) ?>">
<meta property="og:description" content="<?= e($description) ?>">
<meta property="og:url" content="<?= e($canonical) ?>">
<meta property="og:image" content="<?= e($ogImage) ?>">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Logo МЛИН кафетерија i barista koji sipa latte art">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="<?= e($title) ?>">
<meta name="twitter:description" content="<?= e($description) ?>">
<meta name="twitter:image" content="<?= e($ogImage) ?>">
<link rel="sitemap" href="<?= u('/sitemap.xml') ?>">
<?php if ($ld): ?>
<script type="application/ld+json"><?= json_encode($ld, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) ?></script>
<?php endif ?>
<?= $extraHead ?>
<script>document.documentElement.classList.add('js');</script>
<style><?php readfile(__DIR__ . '/../site.css') ?></style>
</head>
<body>
<a class="skip-link" href="#sadrzaj">Preskoči na sadržaj</a>
<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
  <filter id="kreda" x="-5%" y="-5%" width="110%" height="110%">
    <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="n" />
    <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" />
  </filter>
</svg>

<header class="site-header">
  <div class="wrap site-header__in">
    <a class="brand" href="<?= u('/') ?>" aria-label="Kafeterija Mlin, početna"><?= logo('zaglavlje') ?></a>
    <nav class="nav" aria-label="Glavna navigacija">
      <ul role="list">
        <?php foreach ($linkovi as $l): ?>
        <li><a href="<?= e($l['href']) ?>"<?= $current === $l['key'] ? ' aria-current="page"' : '' ?>><?= e($l['label']) ?></a></li>
        <?php endforeach ?>
      </ul>
    </nav>
    <span class="est" aria-hidden="true">EST. 2017</span>
    <button class="menu-btn" type="button" aria-haspopup="dialog" aria-controls="mob" data-menu-open>
      Meni sajta <span class="menu-btn__bars" aria-hidden="true"><span></span><span></span></span>
    </button>
  </div>
</header>

<dialog class="mob dark" id="mob" aria-label="Navigacija">
  <div class="wrap mob__top">
    <a class="brand" href="<?= u('/') ?>" aria-label="Kafeterija Mlin, početna"><?= logo('znak') ?></a>
    <button class="mob__close" type="button" data-menu-close>Zatvori</button>
  </div>
  <nav class="wrap mob__links" aria-label="Glavna navigacija">
    <ul role="list">
      <?php foreach ($linkovi as $l): ?>
      <li><a href="<?= e($l['href']) ?>" data-menu-link><?= e($l['label']) ?></a></li>
      <?php endforeach ?>
    </ul>
  </nav>
  <div class="wrap mob__locs">
    <?php foreach ($lokacije as $l): ?>
    <a href="<?= e(maps_url($l)) ?>" target="_blank" rel="noopener"><?= e($l['naziv']) ?> · <?= e($l['adresa']) ?><span class="sr-only"> (otvara Google mape)</span></a>
    <?php endforeach ?>
  </div>
</dialog>

<main id="sadrzaj" tabindex="-1">
<?= $sadrzaj ?>
</main>

<?= sablon('traka', ['light' => true, 'label' => 'Tri zvanične lokacije (dno strane)']) ?>
<footer class="site-footer dark">
  <div class="wrap">
    <div class="foot__grid">
      <div>
        <h2 class="foot__h mono">Zvanične lokacije</h2>
        <div class="foot__locs">
          <?php foreach ($lokacije as $l): ?>
          <div class="foot__loc">
            <h3><?= e($l['naziv']) ?></h3>
            <p><?= e($l['adresa']) ?>, <?= e($l['grad']) ?></p>
            <?php if ($rv = radno_vreme($l)): ?><p><?= $rv ?></p><?php endif ?>
            <a class="link ext" href="<?= e(maps_url($l)) ?>" target="_blank" rel="noopener">Mapa<span class="sr-only"> za lokaciju <?= e($l['naziv']) ?> (otvara Google mape)</span></a>
          </div>
          <?php endforeach ?>
        </div>
        <p class="foot__note" style="margin-top:2rem">Kafeterija Mlin posluje isključivo na ove tri adrese u Beogradu. Drugi lokali sa imenom Mlin u Srbiji nisu povezani sa nama.</p>
      </div>
      <div class="foot__contact">
        <h2 class="foot__h mono">Kontakt</h2>
        <a href="mailto:<?= e($kontakt['mejl'] ?? '') ?>"><?= e($kontakt['mejl'] ?? '') ?></a>
        <a href="tel:<?= e($kontakt['telefonLink'] ?? '') ?>"><?= e($kontakt['telefon'] ?? '') ?></a>
        <?php if ($ig): ?>
        <a href="<?= e($ig) ?>" target="_blank" rel="noopener">Instagram</a>
        <?php endif ?>
        <a href="<?= u('/upit/') ?>">Pošaljite upit</a>
        <p class="muted" style="margin-top:1rem">Espresso Bike za vaš događaj: <a href="<?= u('/upit/?tema=bike') ?>">pošaljite upit</a>.</p>
      </div>
    </div>
    <div class="foot__mark"><?= logo('ceo') ?></div>
    <div class="foot__bottom">
      <span>© 2017 · <?= date('Y') ?> Kafeterija Mlin</span>
      <!-- ss-credit v1 -->
      <a class="ss-credit" href="https://stefanstevic.rs/" target="_blank" rel="noopener">
        <svg class="ss-credit__mark" viewBox="1 0 100 120" aria-hidden="true" focusable="false"><path d="M80 12 22 36 51 60"/><path class="ss-credit__accent" d="M51 60 80 84 22 108"/></svg>
        <span>Izrada sajta: <span class="ss-credit__name">Stefan Stević</span></span>
      </a>
    </div>
  </div>
</footer>
<script type="module" src="<?= u('/js/site.js') ?>?v=<?= $js ?>"></script>
</body>
</html>
