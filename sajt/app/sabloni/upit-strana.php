<?php
/**
 * Strana /upit/: izbor teme (linkovi, rade bez JS-a) i forma.
 * @var string $tema @var ?array $p @var array $v @var array $g @var ?string $opsta @var bool $poslato
 */
$naslovi = [
    'bike' => ['Mlin Espresso Bike', 'Venčanje, rođendan, proslava, korporativni događaj ili promocija. Recite nam kada i gde, a mi šaljemo ponudu.'],
    'shop' => ['Upit za Mlin Shop', 'Kafa, šolje, majice i cegeri. Preuzimanje je na jednoj od tri lokacije.'],
    'opste' => ['Pišite nam', 'Pitanje, pohvala ili predlog. Odgovaramo brzo.'],
];
[$h, $opis] = $naslovi[$tema];
if ($tema === 'shop' && $p) $h = $p['naziv'];
?>
  <header class="wrap page-head page-head--upit">
    <p class="mono muted">Upit</p>
    <h1><?= e($h) ?></h1>
    <p class="lead muted"><?= e($opis) ?></p>
  </header>

  <section class="wrap upit" aria-label="Forma za upit">
    <?php if (!$poslato): ?>
    <nav class="chips" aria-label="O čemu pišete">
      <?php foreach (UPIT_TEME as $id => $naziv): ?>
      <a class="chip" href="<?= u('/upit/?tema=' . $id) ?>"<?= $id === $tema && !($id === 'shop' && $p) ? ' aria-current="page"' : '' ?>><?= e($id === 'opste' ? 'Drugo pitanje' : $naziv) ?></a>
      <?php endforeach ?>
    </nav>
    <?php if ($tema === 'shop' && $p): ?>
    <p class="upit__za">Proizvod: <a class="link" href="<?= u("/shop/{$p['id']}/") ?>"><?= e($p['naziv']) ?></a></p>
    <?php endif ?>
    <?= sablon('forma-upita', ['tema' => $tema, 'p' => $p, 'v' => $v, 'g' => $g, 'opsta' => $opsta]) ?>
    <?php else: ?>
    <div class="form-ok" role="status">
      <p class="form-ok__h">Hvala, upit je poslat.</p>
      <p>Javljamo vam se uskoro, najčešće istog dana. Za hitno: <a class="link" href="<?= e(tel_link()) ?>"><?= e(telefon()) ?></a>.</p>
      <p><a class="btn btn--sm" href="<?= u('/') ?>">Nazad na početnu</a></p>
    </div>
    <?php endif ?>
  </section>
