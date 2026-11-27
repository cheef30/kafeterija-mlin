# Uputstvo za izmene · Kafeterija Mlin

Sadržaj se menja na dva načina:
1. **Admin panel** (za klijenta i za svakodnevne izmene): https://cheef30.github.io/kafeterija-mlin/admin/
2. **Ručno**, u fajlovima u folderu `data/` (za Stefana).

Oba načina menjaju iste fajlove u repou. Pravilo za sve: vrednost koju još nemamo piše se kao `"TODO"` (ili prazno u adminu). Sajt tada prikazuje „uskoro” i nikad ne izmišlja podatak.

---

## Admin panel

### Šta može
| Odeljak | Šta se menja |
|---|---|
| Slike | otpremanje fotografija, kategorija (gde se pojavljuje), lokacija, opis (alt), tačka fokusa, redosled, brisanje |
| Proizvodi | dodavanje, izmena, dupliranje, brisanje, redosled; naziv, opisi, cena i akcijska cena, veličine, boje, detalji (materijal, zapremina…), dostupnost, zaliha, šifra, fotografije, vidljivost, istaknuto, limitirano |
| Meni i cene | stavke i cene po lokaciji, kategorije menija |
| Lokacije i radno vreme | radno vreme (i za Google), opis, oznaka, adresa, link ka recenzijama |
| Novosti i izdvajamo | What's New i dve kartice „Izdvajamo” |
| Podešavanja | mejl, telefon, Instagram, kategorije proizvoda |

### Kako radi
- Sve izmene su prvo **nacrt** (žuta traka na vrhu pokazuje koliko ih ima).
- **Objavi na sajt** šalje sve izmene odjednom u repo (jedan commit na `main`). GitHub zatim gradi sajt i on je živ za oko 1 minut.
- Pre objave admin traži opis (alt) za svaku sliku i lokaciju gde je obavezna.
- Fotografije se obrađuju u browseru: ispravna rotacija, širine 480 do 2400 px, WebP + JPG, bez GPS i drugih podataka iz telefona.
- Ako je neko u međuvremenu menjao isti deo (npr. Stefan ručno), admin to prijavi umesto da prepiše tuđu izmenu.

### Kategorije slika (gde se slika pojavljuje)
| Kategorija | Gde | Koliko se prikazuje |
|---|---|---|
| Naslovna fotografija | vrh početne strane | prva |
| Fotografija lokacije | kartica lokacije na početnoj (bira se lokacija) | prva za tu lokaciju |
| Meni: naslovna | vrh menija lokacije | prva za tu lokaciju |
| Meni: jelovnik | fotografija/sken jelovnika u meniju lokacije | sve za tu lokaciju |
| Iz našeg menija | galerija hrane i pića na početnoj | prvih 8 |
| Pržionica | sekcija Pržionica | prva |
| Espresso Bike | sekcija Espresso Bike | prva |
| Izdvajamo, Proizvod, Novost | biraju se u kartici, proizvodu ili novosti | po izboru |
| Biblioteka | ne prikazuje se automatski | nijedna |

Redosled menjate u prozoru slike („Postavi kao prvu”, „Napred”, „Nazad”).

### Pristupni ključ (Stefan pravi jednom po osobi)
1. GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token.
2. Ime: „Mlin admin Borislav”. Trajanje: 1 godina (upišite podsetnik za obnovu).
3. Repository access: **Only select repositories** → `cheef30/kafeterija-mlin`.
4. Permissions → Repository permissions: **Contents: Read and write**, **Actions: Read-only** (Metadata se uključi sama).
5. Generate token, kopirajte ga i pošaljite klijentu privatno (ne u grupni chat). Klijent ga unese jednom na svakom uređaju.

Opoziv pristupa: obrišite token na GitHub-u. Kad token istekne, admin javlja „Ključ nije ispravan ili je istekao”, pa napravite novi.

### Važno za Stefana
- Admin piše direktno na `main`. Pre ručnog rada uvek `git pull`.
- Admin zahteva automatsku objavu (GitHub Actions). Dok nije uključena, izmene iz admina se čuvaju u repou, ali sajt se ne osvežava dok ne pokrenete `git pull` i `npm run deploy`. Uključivanje je opisano dole, u odeljku „Objava”.

---

## Ručne izmene u fajlovima (za Stefana)
Sve ispod može i kroz admin panel; ovo je za rad direktno u kodu.

## Radno vreme
Fajl: `data/lokacije.json`, polje `radnoVreme` (tekst koji se prikazuje) i `openingHoursSchema` (za Google, format schema.org).

```json
"radnoVreme": "Pon do pet 07:30 do 22:00 · Sub i ned 09:00 do 22:00",
"openingHoursSchema": ["Mo-Fr 07:30-22:00", "Sa-Su 09:00-22:00"]
```
Napomena: u tekstu za sajt koristite „do”, ne dugu crtu.

## Cena u meniju
Fajlovi: `data/meni-vozdovac.json`, `data/meni-novi-beograd.json`, `data/meni-terazije.json`.
Cena je broj u dinarima (bez „RSD”, sajt ga dodaje sam):
```json
{ "naziv": "Cappuccino", "opis": "", "cena": 260 }
```
Čim bar jedna stavka na lokaciji ima cenu, natpis „Cene uskoro” nestaje za tu lokaciju.

## Nova stavka ili kategorija u meniju
Dodajte objekat u niz `stavke` odgovarajuće kategorije. Nova kategorija:
```json
{ "naziv": "Smoothies & Shakes", "stavke": [ { "naziv": "Banana shake", "opis": "", "cena": "TODO" } ] }
```
Kategorija bez stavki prikazuje „Stavke uskoro”.

## Nova single origin kafa
Fajl: `data/kafe.json`. Dok je prazan (`[]`), sajt prikazuje tablu „Nove kafe stižu uskoro”.
```json
[
  {
    "naziv": "Etiopija Yirgacheffe",
    "zemlja": "Etiopija",
    "region": "Yirgacheffe",
    "obrada": "Washed",
    "note": ["jasmin", "bergamot", "breskva"],
    "dostupnoNa": ["Voždovac", "Novi Beograd"]
  }
]
```
Mlin blend (Costa Rica, Honduras, Guatemala, Colombia, Cameroon, Brasil Cerrado) čeka potvrdu u `data/mlin-blend.json` i ne prikazuje se.

## Novost
Fajl: `data/novosti.json`. Na početnoj se prikazuju 3 najnovije (po datumu).
```json
{
  "datum": "2026-12-01",
  "naslov": "Zimske čarolije",
  "tekst": "Jedna do dve rečenice.",
  "slika": "flatlay",
  "link": "meni#vozdovac"
}
```
`slika` je `id` iz `data/slike.json` (može i `null`). `link` je opcionalan.

## Proizvod u Shop-u
Fajl: `data/shop.json`. Kategorije su u nizu `kategorije`, proizvodi u nizu `proizvodi` (redosled = redosled na sajtu). Svaki objavljen proizvod dobija svoju stranu `/shop/{id}/`.
```json
{
  "id": "ceger-natur",
  "sku": "",
  "naziv": "Ceger МЛИН natur",
  "opis": "Kratak opis za karticu.",
  "opisDugi": "Duži opis za stranu proizvoda.

Prazan red pravi novi pasus.",
  "kategorija": "cegeri",
  "cena": 1500,
  "akcijskaCena": 1200,
  "velicine": ["Jedna veličina"],
  "boje": ["natur"],
  "detalji": [{ "naziv": "Materijal", "vrednost": "Pamuk 100%" }],
  "dostupnost": "na-stanju",
  "zaliha": 20,
  "limitirano": false,
  "sezona": "",
  "istaknuto": true,
  "objavljeno": true,
  "slike": ["id-slike-1", "id-slike-2"]
}
```
- `cena`: broj u dinarima ili `null` (Cena uskoro). `akcijskaCena`: broj ili `null`.
- `dostupnost`: `""` (ne prikazuje se), `na-stanju`, `po-porudzbini`, `rasprodato`.
- `zaliha` se ne prikazuje na sajtu. `objavljeno: false` sakriva proizvod.
- `slike`: ID-jevi iz `data/slike.json`, prva je glavna.

## Instagram
Fajl: `data/kontakt.json`, polje `instagram`, samo handle bez @:
```json
"instagram": "mlinkafeterija"
```
Tada se u futeru pojavljuje link, a u Shop-u dugme „Piši nam na Instagramu” (DM).

## Recenzije
Fajl: `data/recenzije.json`. Dok je prazan, sekcija se ne prikazuje. Unosite samo prave recenzije sa Google-a:
```json
[{ "tekst": "…", "ime": "Ana M.", "lokacija": "Voždovac", "ocena": 5, "izvor": "Google", "datum": "2026-10-02" }]
```
Link „Sve recenzije na Google-u” se pojavljuje kad u `data/lokacije.json` upišete `googleRecenzijeUrl`.

## Nova fotografija
Najlakše kroz admin panel (Slike → Dodaj slike). Ručno, sa računara:
1. Sačuvajte original u `slike/` (taj folder ne ide na GitHub).
2. Dodajte red u `scripts/images.config.mjs` (`id`, `src`, `alt` na srpskom, po želji `crop` i `tone: 'telefon'`).
3. Pokrenite `npm run images`. Skripta uklanja EXIF/GPS, pravi AVIF, WebP i JPG i upisuje sliku u `data/slike.json` (kategorija „Biblioteka”).
4. U adminu ili u `data/slike.json` postavite kategoriju, lokaciju i naslov, pa commit + push.

## Objava
Sada (sajt se objavljuje sa grane `gh-pages`):
```bash
git add -A
git commit -m "Meni: cene za Terazije"
git push
npm run deploy     # gradi sajt i šalje ga na gh-pages, živo za 1 do 2 minuta
```

Kad se uključi automatska objava (jednom, vidi ispod), dovoljno je `git push`.

### Uključivanje automatske objave (commit + push = sajt se sam ažurira)
GitHub token na ovom računaru nema dozvolu za workflow fajlove, pa je workflow spreman u `docs/github-actions-deploy.yml`. Jednom uradite:
```bash
gh auth refresh -h github.com -s workflow
mkdir -p .github/workflows
git mv docs/github-actions-deploy.yml .github/workflows/deploy.yml
git commit -m "Objava preko GitHub Actions"
git push
gh api -X PUT repos/cheef30/kafeterija-mlin/pages -f build_type=workflow
```
Od tada: commit + push na `main` = sajt se sam objavi (napredak: GitHub → Actions).

Sajt: https://cheef30.github.io/kafeterija-mlin/

## Lokalno pokretanje
```bash
npm install
npm run dev      # http://localhost:4321/kafeterija-mlin/
npm run build    # proverava da li sve prolazi pre push-a
```
