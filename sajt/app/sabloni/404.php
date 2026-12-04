  <section class="dark">
    <div class="wrap nf">
      <?= kreda('zrno', 'nf__chalk') ?>
      <h1>Ovo zrno nismo pronašli.</h1>
      <p class="lead muted">Stranica ne postoji ili je premeštena. Kafa je i dalje na istim adresama.</p>
      <ul role="list" style="display:grid;gap:.25rem">
        <?php foreach (lokacije() as $l): ?>
        <li><a class="link ext" href="<?= e(maps_url($l)) ?>" target="_blank" rel="noopener"><?= e($l['naziv']) ?> · <?= e($l['adresa']) ?></a></li>
        <?php endforeach ?>
      </ul>
      <div><a class="btn" href="<?= u('/') ?>">Nazad na početnu</a></div>
    </div>
  </section>
