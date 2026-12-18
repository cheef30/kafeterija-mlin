# Kafeterija Mlin · zvanični sajt

Kafeterija i pržionica kafe iz Beograda, EST. 2017. Tri zvanične lokacije: Voždovac (Kostolačka 79), Novi Beograd (Španskih boraca 3) i Terazije 2GO (Terazije 23).

**Sajt:** https://mlinkafeterija.rs/ (hosting klijenta). Admin: https://mlinkafeterija.rs/admin/

| Računar (1440 px) | Telefon (390 px) |
|---|---|
| ![Početna strana na računaru](docs/screenshots/desktop.jpg) | ![Početna strana na telefonu](docs/screenshots/telefon.jpg) |

## Tehnologije
- PHP 8 bez baze i bez frameworka: strane iz šablona (`sajt/app/sabloni/`), sadržaj u JSON fajlovima (`podaci/` na hostingu, početni sadržaj u `data/`)
- Admin panel: Preact (`src/admin/`), gradi se esbuild-om; API u `sajt/admin/api.php` (prijava lozinkom, CSRF, istorija verzija, backup)
- Forma za upit (`/upit/` i na strani proizvoda): Espresso Bike, Shop, pitanja; čuva se u adminu (Upiti) i šalje mejlom preko SMTP-a ili PHP `mail()`; zaštita od spama bez kolačića i spoljnih servisa
- Na javnim stranama oko 3 KB sopstvenog JS-a, CSS ugrađen u stranu
- Fotografije: `scripts/build-images.mjs` ([sharp](https://sharp.pixelplumbing.com)) ili admin u browseru; EXIF/GPS uklonjen, AVIF/WebP/JPG u više širina
- Fontovi self-hosted i subsetovani (`scripts/fonts.py`): Archivo, Source Sans 3, IBM Plex Mono
- Logo МЛИН kao SVG (`src/lib/wordmark.mjs`), po originalu sa šolja i kesa
- SEO: schema.org (Organization, 3 × CafeOrCoffeeShop, Product), `sitemap.xml`, `robots.txt`, `llms.txt`, Open Graph
- Bez kolačića za posetioce i bez trackera

## Rad
```bash
npm install
npm run dev        # paket + lokalni PHP server: http://127.0.0.1:4391/ (potreban PHP 8)
npm run paket      # paket/mlin-prva-instalacija.zip i paket/mlin-azuriranje.zip
npm run kljuc      # nov ključ za podešavanje admina (zaboravljena lozinka)
npm run provera-hostinga  # provera sajta na hostingu posle postavljanja/ažuriranja
npm run proveri    # TypeScript provera admin koda
npm run images     # nove fotografije iz slike/ → public/img/ (originali nisu u repou)
```

Postavljanje na hosting, ažuriranje i admin: [UPUTSTVO-ZA-IZMENE.md](UPUTSTVO-ZA-IZMENE.md).

## Dokumenti
- [DESIGN.md](DESIGN.md): pojam, paleta, tipografija, raspored
- [slike/INVENTAR.md](slike/INVENTAR.md): pregled svih 74 fotografija od klijenta

Izrada sajta: [Stefan Stević](https://stefanstevic.rs/)
