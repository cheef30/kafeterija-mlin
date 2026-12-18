<?php
$shop = shop();
$objavljeni = objavljeni();
$filteri = [['id' => 'sve', 'label' => 'Sve']];
foreach ($shop['kategorije'] as $k) {
    foreach ($objavljeni as $p) if (($p['kategorija'] ?? '') === $k['id']) { $filteri[] = ['id' => $k['id'], 'label' => $k['naziv']]; break; }
}
foreach ($objavljeni as $p) if (!empty($p['limitirano'])) { $filteri[] = ['id' => 'limitirano', 'label' => 'Limitirano']; break; }
$dm = instagram_dm();
?>
  <header class="wrap page-head">
    <h1>Mlin Shop</h1>
    <p class="lead muted">Kafa za kuću, šolje, majice i cegeri sa logom МЛИН.</p>
  </header>

  <section class="wrap" style="padding-bottom:var(--sec-y)" id="proizvodi" aria-label="Proizvodi">
    <p class="intro-note">Za upit o veličini i artiklu otvorite proizvod i pošaljite upit preko forme<?= $dm ? ', pišite nam u Instagram DM' : '' ?> ili nas pozovite na <a href="<?= e(tel_link()) ?>"><?= e(telefon()) ?></a>. Odgovaramo brzo.</p>

    <div class="chips" role="group" aria-label="Filtriraj proizvode">
      <?php foreach ($filteri as $i => $f): ?>
      <button class="chip" type="button" data-filter="<?= e($f['id']) ?>" aria-pressed="<?= $i === 0 ? 'true' : 'false' ?>"><?= e($f['label']) ?></button>
      <?php endforeach ?>
    </div>
    <p class="sr-only" role="status" data-filter-status></p>

    <ul class="products" role="list">
      <?php foreach ($objavljeni as $pi => $p):
          $img = slike_proizvoda($p)[0] ?? null;
          $c = cene($p);
          $dost = dostupnost_naziv($p['dostupnost'] ?? '');
          $url = u("/shop/{$p['id']}/"); ?>
      <li class="product" data-kategorija="<?= e($p['kategorija'] ?? '') ?>" data-limitirano="<?= !empty($p['limitirano']) ? 'true' : 'false' ?>" id="<?= e($p['id']) ?>">
        <a class="product__img" href="<?= e($url) ?>" tabindex="-1" aria-hidden="true">
          <?= $img ? pic($img, '(min-width: 1200px) 24vw, (min-width: 640px) 45vw, 100vw', ['priority' => $pi === 0, 'alt' => '']) : '<div class="product__none">' . logo('ceo') . '</div>' ?>
          <?php if (!empty($p['limitirano'])): ?><span class="stamp"><?= e(($p['sezona'] ?? '') ?: 'Limitirano') ?></span><?php endif ?>
        </a>
        <h2 class="product__title"><a class="product__name" href="<?= e($url) ?>"><?= e($p['naziv']) ?></a></h2>
        <p><?= e($p['opis'] ?? '') ?></p>
        <p class="product__price">
          <?php if ($c['staro']): ?><s class="muted"><?= e($c['staro']) ?></s><?php endif ?> <?= $c['sada'] ? e($c['sada']) . cena_za($p) : '' ?>
          <?php if ($dost): ?><span class="product__dost" data-dost="<?= e($p['dostupnost']) ?>"><?= e($dost) ?></span><?php endif ?>
        </p>
        <div class="product__actions">
          <a class="btn btn--sm" href="<?= e($url) ?>#upit">Pošalji upit<span class="sr-only"> za <?= e($p['naziv']) ?></span></a>
          <a class="link" href="<?= e(tel_link()) ?>">Pozovite<span class="sr-only"> <?= e(telefon()) ?></span></a>
          <a class="link" href="<?= e($url) ?>">Detalji<span class="sr-only"> o proizvodu <?= e($p['naziv']) ?></span></a>
          <?php if ($dm): ?><a class="link ext" href="<?= e($dm) ?>" target="_blank" rel="noopener">Piši nam na Instagramu</a><?php endif ?>
        </div>
      </li>
      <?php endforeach ?>
    </ul>
  </section>
