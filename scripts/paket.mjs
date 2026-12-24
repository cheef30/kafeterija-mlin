// Pravi paket sajta za hosting (PHP, bez baze): paket/sajt/ je sadržaj foldera public_html.
//
//   npm run paket              → paket/sajt/ + paket/mlin-prva-instalacija.zip + paket/mlin-azuriranje.zip
//   npm run paket -- --bez-zipa  (samo folder, za lokalni rad: npm run dev)
//
// Prva instalacija nosi i sadržaj (podaci/) i ključ za prvo podešavanje admina.
// Ažuriranje nosi samo kod i slike iz repoa: sadržaj koji je klijent menjao u adminu (podaci/) se ne dira.
import esbuild from 'esbuild';
import fs from 'node:fs/promises';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { wordmarkSVG } from '../src/lib/wordmark.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAKET = path.join(ROOT, 'paket');
const OUT = path.join(PAKET, 'sajt');
const SAJT_URL = (process.env.SAJT_URL || 'https://mlinkafeterija.rs').replace(/\/$/, '');
const bezZipa = process.argv.includes('--bez-zipa');
const rel = (p) => path.relative(ROOT, p).replaceAll('\\', '/');

const PODACI = ['slike', 'shop', 'lokacije', 'novosti', 'izdvajamo', 'kontakt', 'meni-vozdovac', 'meni-novi-beograd', 'meni-terazije', 'recenzije'];

await fs.rm(OUT, { recursive: true, force: true });
await fs.mkdir(OUT, { recursive: true });

// 1) PHP sajt i statički fajlovi
await fs.cp(path.join(ROOT, 'sajt'), OUT, { recursive: true });
await fs.cp(path.join(ROOT, 'public'), OUT, { recursive: true });

await fs.writeFile(path.join(OUT, 'app', 'config.php'), `<?php
// Podešavanja sajta (pravi ih scripts/paket.mjs).
// SAJT_URL: adresa sajta bez kose crte na kraju (za kanonske linkove, sitemap i deljenje na mrežama).
// BASE: prazno ako je sajt u korenu domena; npr. '/mlin' ako je u podfolderu.
const SAJT_URL = '${SAJT_URL}';
const BASE = '';
// Datumi u istoriji izmena, sitemap-u i futeru po beogradskom vremenu (hosting je često na UTC).
date_default_timezone_set('Europe/Belgrade');
`);

// 2) Logo u varijantama koje šabloni koriste
const logo = path.join(OUT, 'app', 'logo');
await fs.mkdir(logo, { recursive: true });
const varijante = {
  zaglavlje: { tagline: false, crank: true, title: 'Kafeterija Mlin' },
  znak: { tagline: false, title: 'Kafeterija Mlin' },
  ceo: { title: '' },
  'ceo-uskoro': { title: 'Fotografija uskoro' },
};
for (const [ime, o] of Object.entries(varijante)) {
  await fs.writeFile(path.join(logo, `${ime}.svg`), wordmarkSVG({ className: 'wordmark', ...o }));
}

// 3) CSS (ugrađuje se u stranu), JS sajta, admin panel
const css = await fs.readFile(path.join(ROOT, 'src', 'styles', 'global.css'), 'utf8');
await fs.writeFile(path.join(OUT, 'app', 'site.css'), (await esbuild.transform(css, { loader: 'css', minify: true })).code);

await esbuild.build({
  entryPoints: [path.join(ROOT, 'src', 'scripts', 'site.ts')],
  outfile: path.join(OUT, 'js', 'site.js'),
  bundle: true, minify: true, format: 'esm', target: 'es2020', logLevel: 'warning',
});

await esbuild.build({
  entryPoints: [path.join(ROOT, 'src', 'admin', 'main.tsx')],
  outfile: path.join(OUT, 'admin', 'app.js'),
  bundle: true, minify: true, format: 'esm', target: 'es2020', logLevel: 'warning',
  jsx: 'automatic', jsxImportSource: 'preact',
  external: ['*.woff2'], // fontovi su već na sajtu (/fonts/)
});
const verzija = async (f) => crypto.createHash('sha1').update(await fs.readFile(f)).digest('hex').slice(0, 10);
const vJs = await verzija(path.join(OUT, 'admin', 'app.js'));
const vCss = await verzija(path.join(OUT, 'admin', 'app.css'));
await fs.writeFile(path.join(OUT, 'admin', 'index.html'), `<!doctype html>
<html lang="sr-Latn">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#1F1B17">
<title>Admin · Kafeterija Mlin</title>
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="../apple-touch-icon.png">
<link rel="stylesheet" href="app.css?v=${vCss}">
</head>
<body class="adm-body">
<div id="app"></div>
<noscript>Admin panel zahteva JavaScript.</noscript>
<script type="module" src="app.js?v=${vJs}"></script>
</body>
</html>
`);
await fs.writeFile(path.join(OUT, 'admin', 'manifest.webmanifest'), JSON.stringify({
  name: 'Mlin Admin', short_name: 'Mlin Admin', start_url: './', scope: './', display: 'standalone',
  background_color: '#F4EFE6', theme_color: '#1F1B17',
  icons: [
    { src: '../apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    { src: '../favicon.svg', sizes: 'any', type: 'image/svg+xml' },
  ],
}, null, 2));

// 4) robots.txt za pravi domen (llms.txt pravi PHP)
await fs.writeFile(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /admin/\n\nSitemap: ${SAJT_URL}/sitemap.xml\n`);
await fs.rm(path.join(OUT, 'llms.txt'), { force: true }); // na hostingu ga pravi index.php iz trenutnih podataka

// 5) Sadržaj (samo za prvu instalaciju) i ključ za prvo podešavanje admina
const podaci = path.join(OUT, 'podaci');
for (const ime of PODACI) {
  const src = path.join(ROOT, 'data', `${ime}.json`);
  if (existsSync(src)) await fs.copyFile(src, path.join(podaci, `${ime}.json`));
}
const kljuc = crypto.randomBytes(18).toString('base64url');
await fs.writeFile(path.join(podaci, 'setup.php'), `<?php\n// Jednokratni ključ za prvo podešavanje admina. Briše se sam posle podešavanja.\nreturn '${kljuc}';\n`);
await fs.writeFile(path.join(PAKET, 'KLJUC-ZA-PODESAVANJE.txt'),
  `Ključ za prvo podešavanje admina (${new Date().toISOString().slice(0, 10)}):\n\n${kljuc}\n\n` +
  `Važi samo za paket mlin-prva-instalacija.zip napravljen tada. Posle prvog podešavanja više ne radi.\n` +
  `Otvorite ${SAJT_URL}/admin/, upišite ključ i napravite nalog.\n`);

// 6) ZIP arhive (Windows tar.exe ume da pravi .zip; ako ga nema, otpremite folder paket/sajt)
const zipuj = (ime, bez = []) => {
  const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'zip';
  const cilj = path.join(PAKET, ime);
  if (existsSync(cilj)) execFileSync(process.platform === 'win32' ? 'cmd' : 'rm', process.platform === 'win32' ? ['/c', 'del', '/q', cilj] : ['-f', cilj]);
  if (process.platform === 'win32') {
    // Stavke korena se navode po imenu (ne „.”), da arhiva ne počinje folderom „./”
    // koji Windows Explorer i neki paneli prikazuju kao prazan folder bez imena.
    const stavke = readdirSync(OUT).filter((ime) => !bez.some((b) => b.replace(/^\.\//, '') === ime));
    execFileSync(tar, ['-a', '-c', '-f', cilj, '-C', OUT, ...stavke]);
  } else {
    execFileSync('zip', ['-qr', cilj, '.', ...bez.flatMap((b) => ['-x', `${b}/*`])], { cwd: OUT });
  }
  return rel(cilj);
};
if (!bezZipa) {
  const prva = zipuj('mlin-prva-instalacija.zip');
  const azur = zipuj('mlin-azuriranje.zip', ['./podaci']);
  console.log(`✓ ${prva}  (prva instalacija: kod + sadržaj + ključ za podešavanje)`);
  console.log(`✓ ${azur}  (ažuriranje koda: bez podaci/, sadržaj klijenta ostaje)`);
}
console.log(`✓ ${rel(OUT)}  (sadržaj za public_html, sajt: ${SAJT_URL})`);
console.log(`✓ ${rel(path.join(PAKET, 'KLJUC-ZA-PODESAVANJE.txt'))}`);
