# Uputstvo · Kafeterija Mlin

Sajt je PHP sajt bez baze, na hostingu klijenta (webhostingsrbija.rs, paket **Standard** ili jači, PHP 8). Ceo sadržaj (tekstovi, cene, proizvodi, meni) je u JSON fajlovima u folderu `podaci/` na hostingu, a fotografije u `img/`. Klijent sve menja kroz **admin panel**: `https://mlinkafeterija.rs/admin/`. Izmena je na sajtu odmah po kliku na „Objavi na sajt”.

Pravilo za sav sadržaj: vrednost koju još nemamo piše se kao `"TODO"` (u adminu: prazno polje). Sajt tada prikazuje „uskoro” i nikad ne izmišlja podatak.

---

## 1. Postavljanje na hosting (Stefan, jednom)

1. Klijent kupi hosting (Standard ili jači, sa PHP-om) i domen `mlinkafeterija.rs` i da pristup panelu.
2. Na računaru: `npm run paket`. Nastaju:
   - `paket/mlin-prva-instalacija.zip`: ceo sajt sa sadržajem;
   - `paket/KLJUC-ZA-PODESAVANJE.txt`: jednokratni ključ za prvo podešavanje admina.
   Ako domen nije `mlinkafeterija.rs`: `SAJT_URL=https://drugi-domen.rs npm run paket`.
3. U panelu hostinga, File Manager → `public_html`: otpremite `mlin-prva-instalacija.zip` i raspakujte ga **u** `public_html` (tako da su `index.php`, `.htaccess`, `admin/`, `app/`, `podaci/`, `img/` direktno u `public_html`). Obrišite ZIP posle raspakivanja.
4. Proverite da je uključen besplatan SSL (Let's Encrypt). `.htaccess` sam prebacuje na `https://` i bez `www`.
5. Otvorite `https://mlinkafeterija.rs/admin/`. Pojaviće se „Prvo podešavanje”: upišite ključ iz `KLJUC-ZA-PODESAVANJE.txt`, ime, korisničko ime i lozinku za klijenta (ili neka klijent to uradi sam). Ključ posle toga više ne važi i sam se briše sa servera.
6. Proverite: početna, `/meni/`, `/shop/`, jedan proizvod, `/sitemap.xml`. Adrese `/podaci/shop.json` i `/app/config.php` moraju da vrate „403 Forbidden”.
7. Google Search Console: dodajte domen i prijavite `https://mlinkafeterija.rs/sitemap.xml`.

Pre kupovine je dobro da klijent pita podršku: „Da li Standard paket podržava PHP 8 sa upisom fajlova iz PHP-a i .htaccess?” (LiteSpeed/Apache: da).

## 2. Admin panel (klijent)

| Odeljak | Šta se menja |
|---|---|
| Slike | otpremanje fotografija, kategorija (gde se pojavljuje), lokacija, opis (alt), tačka fokusa, redosled, brisanje |
| Proizvodi | dodavanje, izmena, dupliranje, brisanje, redosled; naziv, opisi, cena, „cena važi za” (npr. 250 g), akcijska cena, veličine, boje, detalji, dostupnost, zaliha, šifra, fotografije, vidljivost, istaknuto, limitirano |
| Meni i cene | stavke i cene po lokaciji, kategorije menija, pretraga stavki („Pronađi stavku”) |
| Lokacije i radno vreme | radno vreme (i za Google), opis, oznaka, adresa, link ka recenzijama |
| Novosti i izdvajamo | What's New i kartice „Izdvajamo” |
| Recenzije | prave recenzije gostiju (Google), sekcija „Rekli su o nama” na početnoj; prikazuje se kad postoji bar jedna |
| Podešavanja | mejl, telefon, Instagram, prekidači „broj ima WhatsApp / Viber” (tada se pojave dugmad za upit), kategorije proizvoda, **nalog i lozinka, korisnici, istorija izmena sa vraćanjem, backup** |

Kako radi:
- Sve izmene su prvo **nacrt** (traka na vrhu pokazuje koliko ih ima). **Objavi na sajt** šalje slike i sve izmene odjednom i one su odmah na sajtu. **Odbaci** vraća nacrt na stanje sa sajta.
- Pre objave admin traži opis (alt) za svaku sliku i lokaciju gde je obavezna.
- Fotografije se obrađuju u browseru: ispravna rotacija, više širina, WebP + JPG, bez GPS i drugih podataka iz telefona.
- Ako su dve osobe istovremeno menjale isti deo, admin to javi umesto da prepiše tuđu izmenu.
- **Istorija:** za svaki deo sajta čuva se poslednjih 30 verzija (Podešavanja → Istorija izmena → izaberite deo → „Vrati ovu”).
- **Backup:** Podešavanja → „Preuzmi backup” daje ZIP sa svim sadržajem i fotografijama. Preporuka: jednom mesečno.
- **Obrisane fotografije** idu u kantu na serveru (`podaci/kanta/`) i čuvaju se 60 dana. Kad se vrati ranija verzija biblioteke slika, fotografije se vraćaju same.
- **Bez „uskoro”:** podatak koji nije unet (cena, radno vreme) se na sajtu jednostavno ne prikazuje.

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

## 3. Bezbednost admina
- Prijava korisničkim imenom i lozinkom (bar 10 znakova). Lozinke se čuvaju šifrovano (`password_hash`) u `podaci/korisnici.php`, ne mogu da se pročitaju.
- Posle 5 pogrešnih pokušaja sa iste adrese (ili 20 za isto korisničko ime) prijava je blokirana 15 minuta.
- Sesija: HttpOnly + Secure + SameSite=Strict kolačić, odjava posle 8 sati neaktivnosti. Uz „Ostani prijavljen 30 dana” (podrazumevano uključeno, samo za sopstveni telefon ili računar) prijava traje 30 dana na tom uređaju; „Odjavi se” je prekida odmah.
- Svaki upis traži CSRF token i mora da dolazi sa istog domena. Upisuju se samo poznati fajlovi i samo ispravan JSON; otpremljena slika mora da bude prava JPEG/WebP/AVIF slika sa ispravnim imenom.
- `app/` i `podaci/` nisu dostupni preko weba (`.htaccess`).

**Zaboravljena lozinka:** drugi korisnik admina pravi nov nalog u Podešavanjima. Ako je klijent jedini korisnik: `npm run kljuc`, pa na hostingu obrišite `podaci/korisnici.php`, otpremite `paket/setup.php` u `podaci/` i otvorite `/admin/` (prvo podešavanje sa novim ključem). Sadržaj sajta se ne menja.

## 4. Dorade koda (Stefan)
1. Izmene u kodu (`sajt/`, `src/`), pa lokalna provera: `npm run dev` → http://127.0.0.1:4391/ (treba PHP 8 na računaru: `winget install PHP.PHP.8.3`).
2. `npm run paket` → `paket/mlin-azuriranje.zip`.
3. Na hostingu raspakujte `mlin-azuriranje.zip` u `public_html` i potvrdite zamenu fajlova. Ovaj ZIP **nema** `podaci/`, pa sadržaj koji je klijent menjao ostaje netaknut.
4. Za lokalni rad sa pravim sadržajem: u adminu „Preuzmi backup” i sadržaj `podaci/` iz ZIP-a kopirajte u `data/`.

### Gde je šta
| Putanja | Šta je |
|---|---|
| `sajt/index.php` | rute (/, /meni/, /shop/, /shop/proizvod/, /sitemap.xml, 404) |
| `sajt/app/lib.php` | podaci, slike, cene, linkovi |
| `sajt/app/sabloni/` | šabloni strana (okvir, početna, meni, shop, proizvod, 404) |
| `sajt/admin/api.php` | API admina (prijava, čuvanje, slike, istorija, backup, korisnici) |
| `src/admin/` | admin panel (Preact, gradi se u `admin/app.js`) |
| `src/styles/global.css`, `src/scripts/site.ts` | stilovi i JS sajta |
| `src/lib/wordmark.mjs` | logo МЛИН (SVG) |
| `data/` | početni sadržaj, ide samo u prvu instalaciju |
| `public/` | fotografije, fontovi, favicon, og-image |

### Nove fotografije sa računara (pre instalacije)
1. Original u `slike/<folder>/` (folder nije u repou).
2. Unos u `scripts/images.config.mjs` (id, src, opciono crop, alt).
3. `npm run images`: uklanja EXIF/GPS, pravi AVIF, WebP i JPG i upisuje sliku u `data/slike.json` (kategorija „Biblioteka”).
Posle instalacije fotografije dodaje klijent kroz admin.
