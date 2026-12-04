// Novi ključ za prvo podešavanje admina (npr. kad jedini korisnik zaboravi lozinku).
// Pokretanje: npm run kljuc  → paket/setup.php i paket/KLJUC-ZA-PODESAVANJE.txt
//
// Na hostingu (File Manager):
//   1. obrišite podaci/korisnici.php  (svi nalozi admina se brišu; sadržaj sajta ostaje)
//   2. otpremite paket/setup.php u folder podaci/
//   3. otvorite /admin/, upišite ključ i napravite nov nalog
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAKET = path.join(ROOT, 'paket');
await fs.mkdir(PAKET, { recursive: true });
const kljuc = crypto.randomBytes(18).toString('base64url');
await fs.writeFile(path.join(PAKET, 'setup.php'), `<?php\n// Jednokratni ključ za prvo podešavanje admina. Briše se sam posle podešavanja.\nreturn '${kljuc}';\n`);
await fs.writeFile(path.join(PAKET, 'KLJUC-ZA-PODESAVANJE.txt'),
  `Ključ za podešavanje admina (${new Date().toISOString().slice(0, 10)}):\n\n${kljuc}\n\n` +
  `1. Na hostingu obrišite podaci/korisnici.php\n2. Otpremite paket/setup.php u podaci/\n3. Otvorite /admin/, upišite ključ i napravite nalog\n`);
console.log('✓ paket/setup.php i paket/KLJUC-ZA-PODESAVANJE.txt');
