<?php
/**
 * Forma za upit. Radi i bez JavaScript-a (običan POST na /upit/); sa JS-om šalje se bez osvežavanja strane.
 * @var string $tema  bike | shop | opste
 * @var ?array $p     proizvod (tema shop, strana proizvoda) ili null
 * @var array $v      prethodno upisane vrednosti (posle greške)
 * @var array $g      greške po polju
 * @var ?string $opsta opšta greška
 */
$p = $p ?? null;
$v = $v ?? [];
$g = $g ?? [];
$opsta = $opsta ?? null;
$fid = 'u-' . $tema;
$val = fn (string $k, string $def = '') => e($v[$k] ?? $def);
$err = function (string $k) use ($g, $fid): string {
    return '<p class="form__err" id="' . $fid . '-' . $k . '-err" data-err="' . $k . '"' . (isset($g[$k]) ? '' : ' hidden') . '>' . e($g[$k] ?? '') . '</p>';
};
$inv = fn (string $k) => isset($g[$k]) ? ' aria-invalid="true"' : '';
$desc = fn (string $k, string $hint = '') => ' aria-describedby="' . trim(($hint ? "$fid-$k-hint " : '') . "$fid-$k-err") . '"';
$opcije = function (array $lista, string $izabrano, string $prazno = 'Izaberite') {
    $h = '<option value="">' . e($prazno) . '</option>';
    foreach ($lista as $vr => $naziv) $h .= '<option value="' . e($vr) . '"' . ((string) $vr === $izabrano ? ' selected' : '') . '>' . e($naziv) . '</option>';
    return $h;
};
$lokacije = array_column(lokacije(), 'naziv', 'id');
$proizvodi = array_column(objavljeni(), 'naziv', 'id');
$wa = whatsapp_url($tema === 'bike' ? 'Zdravo, zanima nas Mlin Espresso Bike za naš događaj.' : ($p ? "Zdravo, zanima me: {$p['naziv']}" : ''));
?>
<form class="form" action="<?= u('/upit/') ?>" method="post" accept-charset="UTF-8" novalidate data-upit>
  <input type="hidden" name="tema" value="<?= e($tema) ?>">
  <input type="hidden" name="token" value="<?= e(upit_token($g || $opsta ? -5 : 0)) ?>">
  <div class="form__hp" aria-hidden="true">
    <label for="<?= $fid ?>-sajt">Ne popunjavajte ovo polje</label>
    <input id="<?= $fid ?>-sajt" name="sajt" type="text" tabindex="-1" autocomplete="off">
  </div>

  <p class="form__opsta" role="alert" data-err="opsta"<?= $opsta ? '' : ' hidden' ?>><?= e($opsta ?? '') ?></p>

  <?php if ($tema === 'shop'): ?>
    <?php if ($p): ?>
    <input type="hidden" name="proizvod" value="<?= e($p['id']) ?>">
    <?php else: ?>
    <div class="form__f form__f--full">
      <label for="<?= $fid ?>-proizvod">Proizvod</label>
      <select id="<?= $fid ?>-proizvod" name="proizvod"<?= $inv('proizvod') . $desc('proizvod') ?>><?= $opcije($proizvodi, (string) ($v['proizvod'] ?? ''), 'Izaberite proizvod') ?></select>
      <?= $err('proizvod') ?>
    </div>
    <?php endif ?>
    <?php if ($p && !empty($p['velicine'])): ?>
    <div class="form__f">
      <label for="<?= $fid ?>-velicina">Veličina</label>
      <select id="<?= $fid ?>-velicina" name="velicina"><?= $opcije(array_combine($p['velicine'], $p['velicine']), (string) ($v['velicina'] ?? '')) ?></select>
    </div>
    <?php endif ?>
    <?php if ($p && !empty($p['boje'])): ?>
    <div class="form__f">
      <label for="<?= $fid ?>-boja">Boja</label>
      <select id="<?= $fid ?>-boja" name="boja"><?= $opcije(array_combine($p['boje'], $p['boje']), (string) ($v['boja'] ?? '')) ?></select>
    </div>
    <?php endif ?>
    <div class="form__f">
      <label for="<?= $fid ?>-kolicina">Količina</label>
      <input id="<?= $fid ?>-kolicina" name="kolicina" type="number" inputmode="numeric" min="1" max="999" value="<?= $val('kolicina', '1') ?>"<?= $inv('kolicina') . $desc('kolicina') ?>>
      <?= $err('kolicina') ?>
    </div>
    <div class="form__f">
      <label for="<?= $fid ?>-preuzimanje">Preuzimanje na lokaciji</label>
      <select id="<?= $fid ?>-preuzimanje" name="preuzimanje"><?= $opcije($lokacije, (string) ($v['preuzimanje'] ?? ''), 'Svejedno') ?></select>
    </div>
  <?php endif ?>

  <?php if ($tema === 'bike'): ?>
  <div class="form__f">
    <label for="<?= $fid ?>-datumDogadjaja">Datum događaja</label>
    <input id="<?= $fid ?>-datumDogadjaja" name="datumDogadjaja" type="date" min="<?= date('Y-m-d') ?>" value="<?= $val('datumDogadjaja') ?>"<?= $inv('datumDogadjaja') . $desc('datumDogadjaja') ?>>
    <?= $err('datumDogadjaja') ?>
  </div>
  <div class="form__f">
    <label for="<?= $fid ?>-vrsta">Vrsta događaja</label>
    <select id="<?= $fid ?>-vrsta" name="vrsta"><?= $opcije(array_combine(UPIT_VRSTE, UPIT_VRSTE), (string) ($v['vrsta'] ?? '')) ?></select>
  </div>
  <div class="form__f">
    <label for="<?= $fid ?>-mesto">Mesto događaja</label>
    <input id="<?= $fid ?>-mesto" name="mesto" type="text" maxlength="120" placeholder="npr. Beograd, restoran…" value="<?= $val('mesto') ?>">
  </div>
  <div class="form__f">
    <label for="<?= $fid ?>-gosti">Broj gostiju (otprilike)</label>
    <input id="<?= $fid ?>-gosti" name="gosti" type="number" inputmode="numeric" min="1" max="5000" value="<?= $val('gosti') ?>"<?= $inv('gosti') . $desc('gosti') ?>>
    <?= $err('gosti') ?>
  </div>
  <?php endif ?>

  <div class="form__f form__f--full">
    <label for="<?= $fid ?>-ime">Ime i prezime <span aria-hidden="true">*</span></label>
    <input id="<?= $fid ?>-ime" name="ime" type="text" autocomplete="name" maxlength="80" required value="<?= $val('ime') ?>"<?= $inv('ime') . $desc('ime') ?>>
    <?= $err('ime') ?>
  </div>
  <div class="form__f">
    <label for="<?= $fid ?>-telefon">Telefon</label>
    <input id="<?= $fid ?>-telefon" name="telefon" type="tel" autocomplete="tel" inputmode="tel" maxlength="40" value="<?= $val('telefon') ?>"<?= $inv('telefon') . $desc('telefon', 'h') ?>>
    <p class="form__hint" id="<?= $fid ?>-telefon-hint">Telefon ili mejl, da bismo mogli da odgovorimo.</p>
    <?= $err('telefon') ?>
  </div>
  <div class="form__f">
    <label for="<?= $fid ?>-mejl">Mejl</label>
    <input id="<?= $fid ?>-mejl" name="mejl" type="email" autocomplete="email" inputmode="email" maxlength="120" value="<?= $val('mejl') ?>"<?= $inv('mejl') . $desc('mejl') ?>>
    <?= $err('mejl') ?>
  </div>
  <div class="form__f form__f--full">
    <label for="<?= $fid ?>-poruka">Poruka<?= $tema === 'opste' ? ' <span aria-hidden="true">*</span>' : '' ?></label>
    <textarea id="<?= $fid ?>-poruka" name="poruka" rows="5" maxlength="3000" placeholder="<?= e($tema === 'bike' ? 'Koliko dugo traje događaj, da li je napolju, posebne želje…' : ($tema === 'shop' ? 'Pitanje o artiklu, poklon pakovanje…' : '')) ?>"<?= $inv('poruka') . $desc('poruka') ?>><?= $val('poruka') ?></textarea>
    <?= $err('poruka') ?>
  </div>

  <div class="form__foot form__f--full">
    <button class="btn" type="submit" data-label="Pošalji upit">Pošalji upit</button>
    <p class="form__note muted">Podatke iz forme koristimo samo da vam odgovorimo na upit. Polja sa * su obavezna.</p>
  </div>
  <p class="form__alt muted form__f--full">
    Radije razgovarate? <a class="link" href="<?= e(tel_link()) ?>">Pozovite <?= e(telefon()) ?></a>
    <?php if ($wa): ?> · <a class="link" href="<?= e($wa) ?>" target="_blank" rel="noopener">WhatsApp</a><?php endif ?>
    <?php if ($vb = viber_url()): ?> · <a class="link" href="<?= e($vb) ?>">Viber</a><?php endif ?>
    <?php if ($dm = instagram_dm()): ?> · <a class="link" href="<?= e($dm) ?>" target="_blank" rel="noopener">Instagram</a><?php endif ?>
  </p>
</form>
<div class="form-ok" role="status" tabindex="-1" data-upit-ok hidden>
  <p class="form-ok__h">Hvala, upit je poslat.</p>
  <p>Javljamo vam se uskoro, najčešće istog dana. Za hitno: <a class="link" href="<?= e(tel_link()) ?>"><?= e(telefon()) ?></a>.</p>
</div>
