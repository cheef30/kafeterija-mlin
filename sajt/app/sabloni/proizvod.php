<?php
/** @var array $p */
$imgs = slike_proizvoda($p);
$c = cene($p);
$dost = dostupnost_naziv($p['dostupnost'] ?? '');
$pasusi = array_values(array_filter(array_map('trim', preg_split('~\n\s*\n~', (string) ($p['opisDugi'] ?? '')))));
$velicine = $p['velicine'] ?? [];
$boje = $p['boje'] ?? [];
$detalji = array_values(array_filter($p['detalji'] ?? [], fn ($d) => ($d['naziv'] ?? '') !== '' && ($d['vrednost'] ?? '') !== ''));
$dm = instagram_dm();
$n = count($imgs);
?>
  <nav class="wrap crumbs mono" aria-label="Putanja">
    <a href="<?= u('/shop/') ?>">Mlin Shop</a> <span aria-hidden="true">/</span> <span><?= e(kategorija_naziv($p['kategorija'] ?? '')) ?></span>
  </nav>
  <article class="wrap pdp">
    <div class="pdp__gallery">
      <?php if ($n): ?>
      <ul class="pdp__slides" role="list">
        <?php foreach ($imgs as $i => $id): ?><li id="slika-<?= $i + 1 ?>"><?= pic($id, '(min-width: 1024px) 55vw, 100vw', ['priority' => $i === 0]) ?></li><?php endforeach ?>
      </ul>
      <?php if ($n > 1): ?>
      <ul class="pdp__thumbs" role="list" aria-label="Sve fotografije">
        <?php foreach ($imgs as $i => $id): ?><li><a href="#slika-<?= $i + 1 ?>" aria-label="Fotografija <?= $i + 1 ?> od <?= $n ?>"><?= pic($id, '96px', ['alt' => '']) ?></a></li><?php endforeach ?>
      </ul>
      <?php endif ?>
      <?php else: ?>
      <div class="product__none pdp__none"><?= logo('ceo') ?></div>
      <?php endif ?>
    </div>

    <div class="pdp__info">
      <?php if (!empty($p['limitirano'])): ?><span class="stamp pdp__stamp"><?= e(($p['sezona'] ?? '') ?: 'Limitirano') ?></span><?php endif ?>
      <h1><?= e($p['naziv']) ?></h1>
      <?php if ($c['sada']): ?>
      <p class="pdp__price">
        <?php if ($c['staro']): ?><s class="muted"><?= e($c['staro']) ?></s><?php endif ?> <span><?= e($c['sada']) ?></span><?= cena_za($p) ?>
      </p>
      <?php endif ?>
      <?php if ($dost): ?><p class="product__dost" data-dost="<?= e($p['dostupnost']) ?>"><?= e($dost) ?></p><?php endif ?>
      <?php if (!empty($p['opis'])): ?><p class="lead"><?= e($p['opis']) ?></p><?php endif ?>
      <?php if ($pasusi): ?><div class="prose"><?php foreach ($pasusi as $t): ?><p><?= e($t) ?></p><?php endforeach ?></div><?php endif ?>

      <?php if ($velicine || $boje || $detalji || !empty($p['sku'])): ?>
      <dl class="pdp__specs">
        <?php if ($velicine): ?><dt>Veličine</dt><dd><ul role="list" class="pdp__opts"><?php foreach ($velicine as $v): ?><li><?= e($v) ?></li><?php endforeach ?></ul></dd><?php endif ?>
        <?php if ($boje): ?><dt>Boje</dt><dd><ul role="list" class="pdp__opts"><?php foreach ($boje as $v): ?><li><?= e($v) ?></li><?php endforeach ?></ul></dd><?php endif ?>
        <?php foreach ($detalji as $d): ?><dt><?= e($d['naziv']) ?></dt><dd><?= e($d['vrednost']) ?></dd><?php endforeach ?>
        <?php if (!empty($p['sku'])): ?><dt>Šifra</dt><dd class="mono"><?= e($p['sku']) ?></dd><?php endif ?>
      </dl>
      <?php endif ?>

      <div class="pdp__actions">
        <a class="btn" href="#upit">Pošalji upit</a>
        <a class="btn btn--ghost" href="<?= e(tel_link()) ?>">Pozovite <?= e(telefon()) ?></a>
        <?php if ($wa = whatsapp_url("Zdravo, zanima me: {$p['naziv']}")): ?><a class="btn btn--ghost" href="<?= e($wa) ?>" target="_blank" rel="noopener">WhatsApp</a><?php endif ?>
        <?php if ($vb = viber_url()): ?><a class="btn btn--ghost" href="<?= e($vb) ?>">Viber</a><?php endif ?>
        <?php if ($dm): ?><a class="btn btn--ghost" href="<?= e($dm) ?>" target="_blank" rel="noopener">Instagram DM</a><?php endif ?>
      </div>
      <p class="muted pdp__note">Pošaljite upit preko forme ispod ili nas pozovite, odgovaramo brzo. Preuzimanje je na jednoj od tri lokacije.</p>
      <p><a class="link" href="<?= u('/shop/') ?>">Nazad na Shop</a></p>
    </div>
  </article>

  <section class="wrap pdp-upit" id="upit" aria-labelledby="upit-naslov">
    <div class="pdp-upit__in">
      <div>
        <h2 id="upit-naslov">Upit za ovaj proizvod</h2>
        <p class="muted" style="margin-top:1rem;max-width:40ch">Javljamo se sa dostupnošću i dogovorom oko preuzimanja na jednoj od tri lokacije.</p>
      </div>
      <?= sablon('forma-upita', ['tema' => 'shop', 'p' => $p]) ?>
    </div>
  </section>
