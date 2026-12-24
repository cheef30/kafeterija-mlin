// Provera sajta posle postavljanja na hosting (ili posle ažuriranja).
//   npm run provera-hostinga                       → https://mlinkafeterija.rs
//   SAJT_URL=https://drugi-domen.rs npm run provera-hostinga
//   SAJT_URL=http://127.0.0.1:4391 npm run provera-hostinga   (lokalno, uz npm run dev; https/HSTS provere se preskaču)
const SAJT = (process.env.SAJT_URL || 'https://mlinkafeterija.rs').replace(/\/$/, '');
const url = new URL(SAJT);
const lokalno = ['localhost', '127.0.0.1'].includes(url.hostname);

let greske = 0;
const ok = (uslov, opis, detalj = '') => {
  console.log(`${uslov ? '✓' : '✗'} ${opis}${!uslov && detalj ? `  (${detalj})` : ''}`);
  if (!uslov) greske++;
};
// Telo odgovora se uvek pročita do kraja: neki serveri (i lokalni php -S) zatvaraju vezu posle svakog
// zahteva, a nepročitan odgovor tada obori Node-ov HTTP klijent.
const get = async (p, o = {}) => {
  const r = await fetch(p.startsWith('http') ? p : SAJT + p, { redirect: 'manual', ...o });
  const telo = await r.arrayBuffer();
  return new Response([101, 204, 205, 304].includes(r.status) ? null : telo, { status: r.status, headers: r.headers });
};

console.log(`Provera: ${SAJT}\n`);

// 1) Javne strane
const pocetna = await get('/');
ok(pocetna.status === 200, 'Početna radi (200)', `status ${pocetna.status}`);
const html = await pocetna.text();
ok(html.includes(`<link rel="canonical" href="${SAJT}/">`) || lokalno, 'Kanonski link pokazuje na ovaj domen', 'proverite SAJT_URL pri npm run paket');
for (const p of ['/meni/', '/shop/', '/upit/', '/upit/?tema=bike', '/sitemap.xml', '/robots.txt', '/llms.txt', '/admin/']) {
  const r = await get(p);
  ok(r.status === 200, `${p} radi (200)`, `status ${r.status}`);
}
const sitemap = await (await get('/sitemap.xml')).text();
const proizvodi = [...sitemap.matchAll(/<loc>([^<]+\/shop\/[^<]+\/)<\/loc>/g)].map((m) => m[1]);
let losi = [];
for (const p of proizvodi) {
  const r = await get(lokalno ? new URL(p).pathname : p);
  if (r.status !== 200) losi.push(`${p} → ${r.status}`);
}
ok(proizvodi.length > 0 && !losi.length, `Sve strane proizvoda iz sitemap-a rade (${proizvodi.length})`, losi.join(', '));
ok((await get('/ova-strana-ne-postoji')).status === 404, 'Nepostojeća strana vraća 404');
ok((await get('/meni')).status === 301, '/meni preusmerava na /meni/ (301)');

// 2) Zaštićeni folderi: ne smeju da se vide spolja
for (const p of ['/podaci/shop.json', '/podaci/korisnici.php', '/podaci/dnevnik.json', '/podaci/prijave.json', '/podaci/sesije/', '/podaci/kanta/', '/podaci/mejl.php', '/podaci/tajna.php', '/podaci/upiti/', '/podaci/upiti-limit.json', '/app/config.php', '/app/lib.php', '/app/site.css', '/admin/.user.ini']) {
  const r = await get(p);
  ok(r.status === 403 || r.status === 404, `${p} nije dostupan spolja`, `status ${r.status}: PROVERITE .htaccess!`);
}
const setup = await (await get('/admin/api.php?a=stanje')).json().catch(() => null);
ok(setup && setup.setup === false, 'Admin je podešen (prvi nalog napravljen)', 'otvorite /admin/ i upišite ključ iz KLJUC-ZA-PODESAVANJE.txt');

// Forma za upit: strana ima formu sa potpisom; prazno slanje vraća greške (ništa se ne čuva i ne šalje)
const forma = await (await get('/upit/?tema=bike')).text();
ok(/name="token" value="\d{10}\.[0-9a-f]{64}"/.test(forma), 'Forma za upit ima potpis (token)');
const prazno = await get('/upit/', { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'tema=bike' });
const pj = await prazno.json().catch(() => null);
ok(prazno.status === 422 && pj && pj.greske && pj.greske.ime, 'Forma odbija prazan upit (provera polja radi)', `status ${prazno.status}`);
console.log('  → Pravo slanje proverite ručno: pošaljite jedan upit sa sajta i proverite mejl i admin → Upiti.');

// 3) HTTPS, www, zaglavlja
if (!lokalno) {
  const http = await get(`http://${url.host}/`);
  ok([301, 302, 308].includes(http.status) && (http.headers.get('location') || '').startsWith('https://'), 'http:// preusmerava na https://', `status ${http.status}`);
  const www = await get(`https://www.${url.host}/`).catch(() => null);
  ok(!www || ([301, 308].includes(www.status) && (www.headers.get('location') || '').startsWith(SAJT)), 'www. preusmerava na adresu bez www', www ? `status ${www.status}` : '');
  ok(!!pocetna.headers.get('strict-transport-security'), 'HSTS zaglavlje postoji');
}
for (const h of ['x-content-type-options', 'x-frame-options', 'referrer-policy']) ok(!!pocetna.headers.get(h), `Zaglavlje ${h}`, 'mod_headers nije uključen na hostingu?');
const slika = (html.match(/src="([^"]*\/img\/[^"]+\.jpg)"/) || [])[1];
if (slika) {
  const r = await get(slika);
  ok(r.status === 200 && /image\//.test(r.headers.get('content-type') || ''), 'Fotografije se učitavaju', `status ${r.status}`);
  ok(!!(r.headers.get('cache-control') || r.headers.get('expires')), 'Fotografije imaju keš zaglavlje', 'mod_expires nije uključen?');
}
const font = await get('/fonts/archivo-latin.woff2');
ok(font.status === 200 && (font.headers.get('content-type') || '').includes('woff2'), 'Fontovi se služe kao font/woff2', font.headers.get('content-type') || '');

console.log(greske ? `\n✗ Problema: ${greske}` : '\n✓ Sve u redu');
process.exitCode = greske ? 1 : 0;
