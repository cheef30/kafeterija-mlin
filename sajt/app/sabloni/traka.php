<?php
// Traka sa tri zvanične lokacije (ispod naslovne fotografije i iznad futera).
$light = $light ?? false;
$label = $label ?? 'Tri zvanične lokacije';
?>
<nav class="strip<?= $light ? ' strip--light' : '' ?>" aria-label="<?= e($label) ?>">
  <ul role="list" class="wrap">
    <?php foreach (lokacije() as $l): ?>
    <li>
      <a href="<?= e(maps_url($l)) ?>" target="_blank" rel="noopener">
        <span class="strip__n"><?= e($l['naziv']) ?></span>
        <span><?= e($l['adresa']) ?></span>
        <span class="sr-only">(otvara Google mape)</span>
      </a>
    </li>
    <?php endforeach ?>
  </ul>
</nav>
