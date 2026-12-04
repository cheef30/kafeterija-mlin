<?php
$lokacije = lokacije();
$slug = function (string $s): string {
    $s = strtr($s, ['đ' => 'dj', 'č' => 'c', 'ć' => 'c', 'š' => 's', 'ž' => 'z', 'Đ' => 'dj', 'Č' => 'c', 'Ć' => 'c', 'Š' => 's', 'Ž' => 'z']);
    $s = strtolower($s);
    $s = (string) preg_replace('~[^a-z0-9]+~', '-', $s);
    return trim($s, '-');
};
?>
  <header class="wrap page-head">
    <h1>Meni</h1>
    <p class="lead muted">Izaberite lokaciju. Svaka ima svoj meni.</p>
  </header>

  <div class="tabs">
    <div class="wrap">
      <div class="tabs__list" role="tablist" aria-label="Lokacije">
        <?php foreach ($lokacije as $i => $l): ?>
        <a class="tab" role="tab" href="#<?= e($l['id']) ?>" id="tab-<?= e($l['id']) ?>" data-id="<?= e($l['id']) ?>" aria-controls="panel-<?= e($l['id']) ?>" aria-selected="<?= $i === 0 ? 'true' : 'false' ?>"><?= e($l['naziv']) ?></a>
        <?php endforeach ?>
      </div>
    </div>
  </div>

  <?php foreach ($lokacije as $li => $l):
      $m = podatak('meni-' . $l['id']);
      $kategorije = $m['kategorije'] ?? [];
      $bezCena = true;
      foreach ($kategorije as $k) foreach ($k['stavke'] as $s) if (has($s['cena'] ?? null)) $bezCena = false;
      $naslovna = prva('meni-naslovna', $l['id']);
      $jelovnik = iz_kategorije('meni-jelovnik', $l['id']);
      $id = e($l['id']); ?>
  <section class="menu-panel" id="panel-<?= $id ?>" role="tabpanel" aria-labelledby="tab-<?= $id ?>" tabindex="0">
    <nav class="cat-nav" aria-label="Kategorije: <?= e($l['naziv']) ?>">
      <ul role="list" class="wrap">
        <?php foreach ($kategorije as $k): ?><li><a href="#<?= $id ?>-<?= e($slug($k['naziv'])) ?>"><?= e($k['naziv']) ?></a></li><?php endforeach ?>
      </ul>
    </nav>
    <div class="wrap" style="padding-top:2.5rem">
      <div class="menu-loc">
        <div>
          <p class="mono muted"><?= e($l['lot']) ?> · <?= e($l['oznaka']) ?></p>
          <h2 style="margin-top:.75rem"><?= e($l['naziv']) ?></h2>
          <p style="margin-top:1rem"><?= e($l['adresa']) ?>, <?= e($l['grad']) ?> · <a class="link ext" href="<?= e(maps_url($l)) ?>" target="_blank" rel="noopener">Mapa<span class="sr-only"> (otvara Google mape)</span></a></p>
          <p class="mono muted" style="margin-top:.5rem"><?= has($l['radnoVreme'] ?? null) ? e($l['radnoVreme']) : 'Radno vreme uskoro' ?></p>
        </div>
        <?php if ($naslovna): ?><div class="menu-loc__img"><?= pic($naslovna['id'], '(min-width: 900px) 46vw, 100vw', ['priority' => $li === 0]) ?></div><?php endif ?>
      </div>
      <?php if ($bezCena): ?><p class="notice" role="note">Cene uskoro. Do tada vas barista rado informiše na licu mesta.</p><?php endif ?>
      <div class="cats">
        <?php foreach ($kategorije as $k): $ks = $id . '-' . e($slug($k['naziv'])); ?>
        <section class="cat" id="<?= $ks ?>" aria-labelledby="h-<?= $ks ?>">
          <h3 id="h-<?= $ks ?>"><?= e($k['naziv']) ?><?php if (!empty($k['napomena'])): ?><span class="mono"><?= e($k['napomena']) ?></span><?php endif ?></h3>
          <?php if ($k['stavke']): ?>
          <ul class="items" role="list">
            <?php foreach ($k['stavke'] as $s): $c = cena($s['cena'] ?? null); ?>
            <li>
              <div>
                <p class="name"><?= e($s['naziv']) ?></p>
                <?php if (has($s['opis'] ?? null)): ?><p class="desc"><?= e($s['opis']) ?></p><?php endif ?>
              </div>
              <?php if ($c): ?><p class="price"><?= e($c) ?></p><?php endif ?>
            </li>
            <?php endforeach ?>
          </ul>
          <?php else: ?>
          <p class="cat__empty">Stavke uskoro. Pitajte za ponudu na lokaciji.</p>
          <?php endif ?>
        </section>
        <?php endforeach ?>
      </div>
      <?php if ($jelovnik): ?>
      <section class="jelovnik" aria-labelledby="jel-<?= $id ?>">
        <h3 id="jel-<?= $id ?>">Jelovnik</h3>
        <ul role="list" class="jelovnik__list">
          <?php foreach ($jelovnik as $j): ?>
          <li>
            <a href="<?= e(u("/img/{$j['id']}-" . end($j['sirine']) . '.jpg')) ?>" target="_blank" rel="noopener">
              <?= pic($j['id'], '(min-width: 900px) 30vw, 90vw') ?>
              <span class="mono"><?= e($j['naslov']) ?><span class="sr-only"> (otvara veću sliku)</span></span>
            </a>
          </li>
          <?php endforeach ?>
        </ul>
      </section>
      <?php endif ?>
    </div>
  </section>
  <?php endforeach ?>
