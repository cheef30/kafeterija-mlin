<?php
$heroSizes = '(min-width: 1024px) 58vw, 100vw';
$hero = prva('hero');
$przionica = prva('przionica');
$bike = prva('bike');
$lokacije = lokacije();
$izdvajamo = podatak('izdvajamo');
$recenzije = podatak('recenzije');

// Galerija „Iz našeg menija”: prvih 8 slika iz kategorije, raspored polja ide redom
$SLOTS = [
    ['mg-a', '(min-width: 900px) 56vw, 100vw'], ['mg-b', '(min-width: 900px) 40vw, 50vw'],
    ['mg-c', '(min-width: 900px) 16vw, 50vw'], ['mg-d', '(min-width: 900px) 24vw, 50vw'],
    ['mg-e', '(min-width: 900px) 24vw, 50vw'], ['mg-f', '(min-width: 900px) 32vw, 50vw'],
    ['mg-g', '(min-width: 900px) 16vw, 50vw'], ['mg-h', '(min-width: 900px) 40vw, 100vw'],
];
$galerija = array_slice(iz_kategorije('meni-galerija'), 0, 8);
$punGrid = count($galerija) === 8;

$proizvodi = objavljeni();
$teaser = array_slice(array_values(array_filter($proizvodi, fn ($p) => !empty($p['istaknuto']))), 0, 4);
// Coffee shop: kafe iz Shop-a (kategorija „kafa”), uređuju se u adminu
$kafe = array_values(array_filter($proizvodi, fn ($p) => ($p['kategorija'] ?? '') === 'kafa'));
$SKRIVENO = ['Ukusne note', 'Pakovanje 1 kg', 'Farma', 'Proizvođač', 'Podregion', 'Region', 'Karakter'];
$glavna = fn (array $ids) => array_values(array_filter($ids, fn ($id) => slika($id) !== null))[0] ?? null;
$vesti = podatak('novosti');
usort($vesti, fn ($a, $b) => strcmp($b['datum'], $a['datum']));
$vesti = array_slice($vesti, 0, 3);

$zvezde = function ($n): string {
    $n = max(0, min(5, (int) round((float) $n)));
    return str_repeat('★', $n) . str_repeat('☆', 5 - $n);
};
// Link iz admina: „#sekcija”, spoljni URL ili strana sajta („shop#proizvodi” → /shop/#proizvodi, bez 301 preusmerenja)
$link = function (string $l): string {
    if (str_starts_with($l, '#') || spoljni($l)) return $l;
    $l = '/' . ltrim($l, '/');
    $l = (string) preg_replace('~^/(meni|shop(?:/[a-z0-9-]+)?)(?=#|\?|$)~', '/$1/', $l);
    return u($l);
};
?>
  <!-- HERO -->
  <section class="hero dark" aria-labelledby="hero-naslov">
    <div class="hero__grid">
      <div class="hero__text">
        <p class="hero__eyebrow mono">Pržionica i kafeterija · Beograd</p>
        <h1 id="hero-naslov">
          <span class="line"><span>Freshly Roasted.</span></span>
          <span class="line"><span>Always Mlin.</span></span>
        </h1>
        <p class="hero__sub">Od pažljivo odabranog zrna do savršene šoljice. Tri adrese u Beogradu.</p>
        <div class="hero__cta">
          <a class="btn" href="#lokacije">Pronađite nas</a>
          <a class="link hero__link" href="<?= u('/meni/') ?>">Pogledajte meni<span aria-hidden="true">&nbsp;→</span></a>
        </div>
      </div>
      <?php if ($hero): ?>
      <div class="hero__photo"><?= pic($hero['id'], $heroSizes, ['priority' => true]) ?></div>
      <?php endif ?>
      <!-- Etiketa: tri lokacije i da li su sada otvorene (iz radnog vremena u adminu) -->
      <ul class="hero__locs" role="list" aria-label="Lokacije i radno vreme danas">
        <?php foreach ($lokacije as $l): $st = status_lokacije($l); ?>
        <li>
          <a href="<?= e(maps_url($l)) ?>" target="_blank" rel="noopener">
            <span class="hero__loc-n mono"><?= e($l['naziv']) ?></span>
            <span class="hero__loc-a"><?= e($l['adresa']) ?><span class="sr-only"> (otvara Google mape)</span></span>
            <?php if ($st): ?><span class="hero__loc-s<?= $st['otvoreno'] ? ' is-open' : '' ?>"><?= e($st['tekst']) ?></span><?php endif ?>
          </a>
        </li>
        <?php endforeach ?>
      </ul>
    </div>
  </section>

  <!-- LOKACIJE -->
  <section class="section" id="lokacije" aria-labelledby="lok-naslov">
    <div class="wrap">
      <div class="sec-head sec-head--split">
        <h2 id="lok-naslov">Tri adrese, jedan Mlin</h2>
        <p class="lead muted">Svaka lokacija ima svoj karakter. Kafa je ista.</p>
      </div>
      <ul class="locs" role="list">
        <?php foreach ($lokacije as $l): ?>
        <li class="loc" id="lok-<?= e($l['id']) ?>">
          <div class="loc__img">
            <?= pic(prva('lokacija', $l['id'])['id'] ?? $l['slika'], '(min-width: 768px) 32vw, 84vw') ?>
            <span class="stamp loc__tag"><?= e($l['oznaka']) ?></span>
          </div>
          <div class="loc__meta mono muted">
            <span><?= e($l['lot']) ?></span>
            <span><?= has($l['koordinate'] ?? null) ? e($l['koordinate']) : 'Beograd' ?></span>
          </div>
          <h3><?= e($l['naziv']) ?></h3>
          <p class="loc__addr"><?= e($l['adresa']) ?>, <?= e($l['grad']) ?></p>
          <p class="loc__desc"><?= e($l['opis']) ?></p>
          <?php if ($rv = radno_vreme($l)): ?><p class="loc__hours mono muted"><?= $rv ?></p><?php endif ?>
          <div class="loc__actions">
            <a class="btn btn--sm" href="<?= e(maps_url($l)) ?>" target="_blank" rel="noopener">Otvori u Google mapama<span class="sr-only"> (nova kartica)</span></a>
            <a class="link" href="<?= u('/meni/#' . $l['id']) ?>">Meni ove lokacije<span class="sr-only">: <?= e($l['naziv']) ?></span></a>
          </div>
        </li>
        <?php endforeach ?>
      </ul>
      <p class="locs-note">Kafeterija Mlin posluje isključivo na ove tri adrese u Beogradu.</p>
    </div>
  </section>

  <!-- PRŽIONICA -->
  <section class="section dark" id="przionica" aria-labelledby="pr-naslov">
    <div class="wrap">
      <div class="roast__grid">
        <?php if ($przionica): ?>
        <div class="roast__photo"><?= pic($przionica['id'], '(min-width: 1024px) 50vw, 100vw') ?></div>
        <?php endif ?>
        <div class="roast__text">
          <h2 id="pr-naslov">Pržionica</h2>
          <p class="roast__lead">Od pažljivo odabranog zrna do savršene šoljice.</p>
          <p class="prose muted">Sveže pržena kafa, sa posebnom pažnjom posvećenom očuvanju njenog karaktera, bogatstva aroma i jedinstvenog ukusa.</p>
          <?= kreda('mlin', 'roast__chalk') ?>
        </div>
      </div>
      <?= sablon('krivulja') ?>
    </div>
  </section>

  <!-- IZDVAJAMO -->
  <?php if ($izdvajamo): ?>
  <section class="section" id="izdvajamo" aria-labelledby="iz-naslov">
    <div class="wrap">
      <div class="sec-head"><h2 id="iz-naslov">Izdvajamo</h2></div>
      <div class="feat">
        <?php foreach ($izdvajamo as $i => $f): ?>
        <article class="feat__item">
          <?php if (slika($f['slika'] ?? null)): ?>
          <div class="feat__img"><?= pic($f['slika'], $i === 0 ? '(min-width: 900px) 60vw, 100vw' : '(min-width: 900px) 34vw, 100vw') ?></div>
          <?php endif ?>
          <p class="mono muted"><?= e($f['podnaslov']) ?></p>
          <h3><?= e($f['naslov']) ?></h3>
          <p><?= e($f['tekst']) ?></p>
          <?php if (!empty($f['link'])): ?><a class="link" href="<?= e($link($f['link'])) ?>"><?= e($f['linkTekst']) ?></a><?php endif ?>
        </article>
        <?php endforeach ?>
      </div>
    </div>
  </section>
  <?php endif ?>

  <!-- KAFE -->
  <section class="section kraft" id="kafe" aria-labelledby="kafe-naslov">
    <div class="wrap">
      <div class="sec-head sec-head--split">
        <h2 id="kafe-naslov">Coffee shop</h2>
        <p class="lead muted">Single origin kafe i naši blendovi, za kuću. Preuzimanje na jednoj od tri lokacije.</p>
      </div>
      <?php if ($kafe): ?>
      <ul class="beans" role="list">
        <?php foreach ($kafe as $k):
            $img = $glavna($k['slike'] ?? []);
            $note = detalj($k, 'Ukusne note') ?: detalj($k, 'Karakter');
            $c = cena($k['cena'] ?? null);
            $url = u("/shop/{$k['id']}/"); ?>
        <li class="label">
          <?php if ($img): ?><a class="label__img" href="<?= e($url) ?>" tabindex="-1" aria-hidden="true"><?= pic($img, '(min-width: 1200px) 22vw, (min-width: 700px) 40vw, 90vw', ['alt' => '']) ?></a><?php endif ?>
          <div class="label__top mono"><span><?= str_contains($k['naziv'], 'Blend') ? 'Blend' : 'Single origin' ?></span><span><?= $c ? e($c . (!empty($k['cenaZa']) ? " / {$k['cenaZa']}" : '')) : '' ?></span></div>
          <h3><a class="label__name" href="<?= e($url) ?>"><?= e($k['naziv']) ?></a></h3>
          <dl class="mono">
            <?php foreach (array_slice(array_values(array_filter($k['detalji'] ?? [], fn ($d) => !in_array($d['naziv'], $SKRIVENO, true))), 0, 4) as $d): ?>
            <dt><?= e($d['naziv']) ?></dt><dd><?= e($d['vrednost']) ?></dd>
            <?php endforeach ?>
          </dl>
          <?php if ($note): ?><p class="label__notes"><?= e($note) ?></p><?php endif ?>
          <a class="link" href="<?= e($url) ?>">Detalji i upit<span class="sr-only"> za <?= e($k['naziv']) ?></span></a>
        </li>
        <?php endforeach ?>
      </ul>
      <?php else: ?>
      <div class="slate">
        <?= kreda('solja', 'slate__chalk') ?>
        <div>
          <p>Nove kafe stižu uskoro.</p>
          <p>Pitajte baristu šta se danas melje.</p>
        </div>
      </div>
      <?php endif ?>
    </div>
  </section>

  <!-- MENI -->
  <?php if ($galerija): ?>
  <section class="section" id="meni" aria-labelledby="meni-naslov">
    <div class="wrap">
      <div class="sec-head sec-head--split">
        <h2 id="meni-naslov">Iz našeg menija</h2>
        <p class="lead muted">Latte art, kroasani, kaše i ledene kafe. Na svakoj lokaciji ponešto drugačije.</p>
      </div>
      <div class="menu-grid<?= $punGrid ? '' : ' menu-grid--prost' ?>">
        <?php foreach ($galerija as $i => $s): ?>
        <figure class="<?= $punGrid ? $SLOTS[$i][0] : '' ?>">
          <?= pic($s['id'], $punGrid ? $SLOTS[$i][1] : '(min-width: 900px) 33vw, 50vw') ?>
          <figcaption><?= e($s['naslov']) ?></figcaption>
        </figure>
        <?php endforeach ?>
      </div>
      <div class="menu-cta">
        <p class="muted">Meni se razlikuje po lokaciji.</p>
        <a class="btn" href="<?= u('/meni/') ?>">Kompletan meni po lokaciji</a>
      </div>
    </div>
  </section>
  <?php endif ?>

  <!-- SHOP -->
  <section class="section kraft" id="shop" aria-labelledby="shop-naslov">
    <div class="wrap">
      <div class="sec-head sec-head--split">
        <h2 id="shop-naslov">Mlin Shop</h2>
        <p class="lead muted">Kafa, šolje, majice i cegeri. Upit šaljete sa strane proizvoda.</p>
      </div>
      <ul class="shop-teaser" role="list">
        <?php foreach ($teaser as $i => $p):
            $img = $glavna($p['slike'] ?? []);
            $url = u("/shop/{$p['id']}/");
            $cn = cena($p['akcijskaCena'] ?? $p['cena'] ?? null); ?>
        <li class="product">
          <a class="product__img" href="<?= e($url) ?>" tabindex="-1" aria-hidden="true">
            <?= $img ? pic($img, $i === 0 ? '(min-width: 900px) 38vw, 100vw' : '(min-width: 900px) 19vw, 50vw', ['alt' => '']) : '<div class="product__none">' . logo('ceo') . '</div>' ?>
            <?php if (!empty($p['limitirano'])): ?><span class="stamp"><?= e(($p['sezona'] ?? '') ?: 'Limitirano') ?></span><?php endif ?>
          </a>
          <h3><a class="product__name" href="<?= e($url) ?>"><?= e($p['naziv']) ?></a></h3>
          <?php if ($cn): ?><p class="product__price"><?= e($cn) . cena_za($p) ?></p><?php endif ?>
          <a class="link" href="<?= e($url) ?>#upit">Pošalji upit<span class="sr-only"> za <?= e($p['naziv']) ?></span></a>
        </li>
        <?php endforeach ?>
      </ul>
      <div class="menu-cta">
        <span></span>
        <a class="btn" href="<?= u('/shop/') ?>">Pogledajte ceo Shop</a>
      </div>
    </div>
  </section>

  <!-- ESPRESSO BIKE -->
  <section class="bike dark" id="espresso-bike" aria-labelledby="bike-naslov">
    <?php if ($bike): ?><div class="bike__photo"><?= pic($bike['id'], '100vw') ?></div><?php endif ?>
    <div class="wrap bike__wrap">
      <div class="bike__panel">
        <?= kreda('para', 'bike__chalk') ?>
        <h2 id="bike-naslov">Mlin Espresso Bike <small>Coffee for Your Event</small></h2>
        <p class="lead">Ulepšajte posebne trenutke uz miris sveže pripremljene kafe!</p>
        <p class="muted prose">Bilo da organizujete venčanje, rođendan, privatnu proslavu, korporativni događaj ili promociju, Mlin Espresso Bike donosi autentično iskustvo kafeterije direktno na vašu lokaciju.</p>
        <ul class="bike__tags" role="list" aria-label="Za koje događaje">
          <li>Venčanja</li><li>Rođendani</li><li>Proslave</li><li>Korporativni događaji</li><li>Promocije</li>
        </ul>
        <div class="bike__cta">
          <a class="btn" href="<?= u('/upit/?tema=bike') ?>">Pošaljite upit</a>
          <a class="btn btn--ghost" href="<?= e(tel_link()) ?>">Pozovite <?= e(telefon()) ?></a>
          <?php if ($wa = whatsapp_url('Zdravo, zanima nas Mlin Espresso Bike za naš događaj.')): ?><a class="btn btn--ghost" href="<?= e($wa) ?>" target="_blank" rel="noopener">WhatsApp</a><?php endif ?>
        </div>
      </div>
    </div>
  </section>

  <!-- NOVOSTI -->
  <?php if ($vesti): ?>
  <section class="section" id="novosti" aria-labelledby="nov-naslov">
    <div class="wrap">
      <div class="sec-head"><h2 id="nov-naslov">What's New</h2></div>
      <ul class="news" role="list" style="--n:<?= count($vesti) ?>">
        <?php foreach ($vesti as $n):
            $unutra = (slika($n['slika'] ?? null) ? '<div class="news__img">' . pic($n['slika'], '(min-width: 768px) 50vw, 100vw') . '</div>' : '')
                . '<p class="mono muted"><time datetime="' . e($n['datum']) . '">' . e(datum($n['datum'])) . '</time></p>'
                . '<h3>' . e($n['naslov']) . '</h3>'; ?>
        <li class="news__item">
          <?= !empty($n['link']) ? '<a href="' . e($link($n['link'])) . '">' . $unutra . '</a>' : $unutra ?>
          <p><?= e($n['tekst']) ?></p>
        </li>
        <?php endforeach ?>
      </ul>
    </div>
  </section>
  <?php endif ?>

  <!-- RECENZIJE: prikazuju se samo ako postoje u podaci/recenzije.json -->
  <?php if ($recenzije): ?>
  <section class="section kraft" id="recenzije" aria-labelledby="rec-naslov">
    <div class="wrap">
      <div class="sec-head"><h2 id="rec-naslov">Rekli su o nama</h2></div>
      <div class="quotes">
        <?php foreach ($recenzije as $r): ?>
        <figure class="quote">
          <blockquote><p><?= e($r['tekst']) ?></p></blockquote>
          <figcaption class="mono">
            <span class="stars" aria-label="Ocena <?= e($r['ocena']) ?> od 5"><?= $zvezde($r['ocena']) ?></span> · <?= e($r['ime']) ?> · <?= e($r['lokacija']) ?> · <?= e($r['izvor']) ?>
          </figcaption>
        </figure>
        <?php endforeach ?>
      </div>
      <p style="margin-top:2.5rem;display:flex;flex-wrap:wrap;gap:1rem 2rem">
        <?php foreach ($lokacije as $l): $url = spoljni($l['googleRecenzijeUrl'] ?? null) ?? maps_url($l); ?>
        <a class="link ext" href="<?= e($url) ?>" target="_blank" rel="noopener">Sve recenzije na Google-u: <?= e($l['naziv']) ?></a>
        <?php endforeach ?>
      </p>
    </div>
  </section>
  <?php endif ?>
