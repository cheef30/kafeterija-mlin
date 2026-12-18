# Uputstvo · Kafeterija Mlin

Sajt je PHP sajt bez baze, na hostingu klijenta (webhostingsrbija.rs, paket **Standard** ili jači, PHP 8). Ceo sadržaj (tekstovi, cene, proizvodi, meni) je u JSON fajlovima u folderu `podaci/` na hostingu, a fotografije u `img/`. Klijent sve menja kroz **admin panel**: `https://mlinkafeterija.rs/admin/`. Izmena je na sajtu odmah po kliku na „Objavi na sajt”.

Pravilo za sav sadržaj: vrednost koju još nemamo piše se kao `"TODO"` (u adminu: prazno polje). Sajt tada prikazuje „uskoro” i nikad ne izmišlja podatak.

---

## 1. Postavljanje (Stefan, jednom): domen na Loopia, hosting na Web Hosting Srbija

Redosled: **1.1 → 1.6**. Ceo postupak traje oko sat vremena rada, plus čekanje da se DNS rasprostre (do 24–48 h).

### 1.1 Pre kupovine: pitanja za podršku Web Hosting Srbija
Pitajte podršku (ili proverite u opisu paketa):
- „Da li paket ima PHP 8.1 ili noviji, `.htaccess` (Apache/LiteSpeed) i upis fajlova iz PHP-a?”
- „Da li su uključene PHP ekstenzije **openssl** i **zip**?” (openssl: slanje upita preko SMTP-a; zip: backup iz admina)
- „Da li PHP sajt može da šalje mejl preko SMTP-a sa mejl naloga na domenu (port 465)?”

### 1.2 Domen: Loopia → Web Hosting Srbija (DNS)
Preporuka: **domen ostaje registrovan kod Loopia, a nameserveri se prebacuju na Web Hosting Srbija.** Tada hosting sam vodi sve DNS zapise (sajt, mejl, SPF, DKIM) i ništa ne mora ručno da se prepisuje.

1. **Pre promene** u Loopia Customer Zone otvorite DNS zapise domena i zapišite sve što postoji (npr. TXT za Google verifikaciju, MX ako domen već ima mejl). Posle promene te zapise treba ponovo uneti u cPanel → Zone Editor. Ako nema ničeg posebnog, preskočite.
2. U klijent panelu Web Hosting Srbija (`cp.webhostingsrbija.rs`) ili u mejlu dobrodošlice pronađite **nameservere za vaš paket** (obično dva, oblika `ns1.…` i `ns2.…`). Prepišite ih tačno odatle.
3. Loopia Customer Zone → domen `mlinkafeterija.rs` → **Name servers / DNS serveri** → upišite oba nameservera → sačuvajte.
4. Čekajte da se promena rasprostre (najčešće nekoliko sati, najviše 24–48 h). Provera: `nslookup mlinkafeterija.rs` treba da vrati IP adresu servera Web Hosting Srbija.

Druga mogućnost (samo ako DNS mora da ostane kod Loopia): u Loopia DNS-u postavite A zapise `@` i `www` na IP adresu servera iz cPanela, a za mejl prepišite MX, SPF (TXT) i DKIM (TXT) iz cPanel → Email Deliverability. To je više ručnog rada i lakše se pogreši.

### 1.3 Hosting (cPanel)
1. **PHP verzija:** cPanel → Select PHP Version (ili MultiPHP Manager) → **8.2 ili 8.3**. Uključite ekstenzije `openssl`, `zip` i `mbstring`.
2. **SSL:** kad DNS proradi, cPanel → SSL/TLS Status → AutoSSL (Let's Encrypt) za `mlinkafeterija.rs`, `www.mlinkafeterija.rs` i `mail.mlinkafeterija.rs`. Sajt bez važećeg SSL-a ne treba puštati.

### 1.4 Mejl za upite (forma na sajtu)
Forma na sajtu (`/upit/` i na strani svakog proizvoda) svaki upit **prvo sačuva na serveru** (admin → Upiti), pa ga pošalje mejlom. Gostu se ne šalje automatski mejl. Kad klijent klikne „Odgovori” u Gmail-u, odgovor ide direktno gostu.

1. cPanel → **Email Accounts** → napravite nalog `upit@mlinkafeterija.rs` sa jakom lozinkom. Taj nalog samo šalje; upiti stižu na Gmail klijenta.
2. cPanel → **Email Deliverability**: SPF i DKIM moraju biti „Valid”. Ako nisu, kliknite „Repair” (sa nameserverima iz 1.2 to je automatski). Bez SPF/DKIM upiti završavaju u spamu.
3. Opciono, ali preporučeno: Zone Editor → TXT zapis `_dmarc.mlinkafeterija.rs` sa vrednošću `v=DMARC1; p=none`.
4. Posle instalacije (1.5): admin → **Podešavanja → Mejl za upite**:
   - Upiti stižu na: `mlinkafeterija@gmail.com`
   - Šalje se sa adrese: `upit@mlinkafeterija.rs`
   - SMTP server: `mail.mlinkafeterija.rs`, SSL (port 465), korisnik `upit@mlinkafeterija.rs`, lozinka tog naloga
   - **Sačuvaj**, pa **Pošalji probni mejl**. Proverite Gmail, i folder Spam. Ako je mejl u spamu: „Nije spam” i dodajte `upit@mlinkafeterija.rs` u kontakte.
   - Ako probni mejl javi grešku sa sertifikatom (SSL za `mail.` još nije izdat), kao SMTP server upišite ime servera iz cPanela (Email Accounts → Connect Devices → „Outgoing Server”).
5. Bez SMTP podešavanja sajt šalje preko PHP `mail()` hostinga. To obično radi, ali češće završava u spamu. Upit se u oba slučaja vidi u adminu.

### 1.5 Instalacija sajta
1. Na računaru: `npm run paket`. Nastaju:
   - `paket/mlin-prva-instalacija.zip`: ceo sajt sa sadržajem;
   - `paket/KLJUC-ZA-PODESAVANJE.txt`: jednokratni ključ za prvo podešavanje admina.
   Ako domen nije `mlinkafeterija.rs`: `SAJT_URL=https://drugi-domen.rs npm run paket`.
2. cPanel → File Manager → `public_html`: otpremite `mlin-prva-instalacija.zip` i raspakujte ga **u** `public_html` (tako da su `index.php`, `.htaccess`, `admin/`, `app/`, `podaci/`, `img/` direktno u `public_html`). Obrišite ZIP posle raspakivanja. Uključite „Show Hidden Files”, da se vidi `.htaccess`.
3. Otvorite `https://mlinkafeterija.rs/admin/`. Pojaviće se „Prvo podešavanje”: upišite ključ iz `KLJUC-ZA-PODESAVANJE.txt`, ime, korisničko ime i lozinku (ili neka klijent to uradi sam). Ključ posle toga više ne važi i sam se briše sa servera.
4. Admin → Podešavanja → Mejl za upite (korak 1.4.4).

Probna instalacija pre prebacivanja DNS-a (opciono): u fajl `C:\Windows\System32\drivers\etc\hosts` (kao administrator) dodajte red `IP-ADRESA-SERVERA mlinkafeterija.rs` i otvorite sajt. Browser će upozoriti na sertifikat dok AutoSSL ne proradi. Posle provere obrišite taj red.

### 1.6 Provera i posle puštanja
1. Na računaru: `npm run provera-hostinga`. Proverava sve strane i proizvode, formu za upit, da `podaci/` i `app/` nisu dostupni spolja (403), preusmerenja na `https://` i bez `www`, bezbednosna zaglavlja (HSTS i ostala) i keš za slike i fontove. Svaki red mora da ima ✓. Ako `/podaci/...` ne vrati 403, sajt **ne sme** da ostane tako: hosting ne čita `.htaccess`, javite podršci.
2. **Pravi upit:** sa telefona pošaljite jedan upit preko `https://mlinkafeterija.rs/upit/?tema=bike`. Mora da stigne na Gmail i da se vidi u admin → Upiti. Posle toga ga obrišite u adminu.
3. Google Search Console: dodajte domen i prijavite `https://mlinkafeterija.rs/sitemap.xml`.
4. Obrišite `.github/workflows/privremena-objava.yml` i u GitHub-u isključite Pages (Settings → Pages → Unpublish). Inače stara kopija na `cheef30.github.io/kafeterija-mlin/` ostaje javna (dupli sadržaj za Google), a njen admin menja sadržaj koji se na pravom sajtu više ne vidi.
5. Google profil firme (Google Maps) za sve tri lokacije: kao „Website” upišite `https://mlinkafeterija.rs/`.

## 2. Admin panel (klijent)

| Odeljak | Šta se menja |
|---|---|
| Slike | otpremanje fotografija, kategorija (gde se pojavljuje), lokacija, opis (alt), tačka fokusa, redosled, brisanje |
| Proizvodi | dodavanje, izmena, dupliranje, brisanje, redosled; naziv, opisi, cena, „cena važi za” (npr. 250 g), akcijska cena, veličine, boje, detalji, dostupnost, zaliha, šifra, fotografije, vidljivost, istaknuto, limitirano |
| Meni i cene | stavke i cene po lokaciji, kategorije menija, pretraga stavki („Pronađi stavku”) |
| Lokacije i radno vreme | radno vreme (i za Google), opis, oznaka, adresa, link ka recenzijama |
| Novosti i izdvajamo | What's New i kartice „Izdvajamo” |
| Upiti | upiti iz forme na sajtu (Espresso Bike, Shop, pitanja): telefon, mejl, detalji; „Odgovori mejlom”, „Označi kao rešeno”. Broj novih se vidi u meniju admina |
| Recenzije | prave recenzije gostiju (Google), sekcija „Rekli su o nama” na početnoj; prikazuje se kad postoji bar jedna |
| Podešavanja | **mejl za upite (SMTP, probni mejl)**, mejl, telefon, Instagram, prekidači „broj ima WhatsApp / Viber” (tada se pojave dugmad za upit), kategorije proizvoda, **nalog i lozinka, korisnici, istorija izmena sa vraćanjem, backup** |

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
- Promena lozinke odjavljuje sve ostale uređaje tog korisnika (npr. izgubljen telefon sa „Ostani prijavljen”).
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
| `sajt/admin/api.php` | API admina (prijava, čuvanje, slike, istorija, backup, korisnici, upiti, mejl) |
| `sajt/app/upit.php`, `sajt/app/mejl.php` | forma za upit (provera, zaštita od spama, čuvanje) i slanje mejla (SMTP ili PHP mail) |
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
