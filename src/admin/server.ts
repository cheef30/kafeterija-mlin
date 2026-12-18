// Klijent za admin API na hostingu (admin/api.php). Sesija je u HttpOnly kolačiću,
// a svaki zahtev koji menja podatke šalje i CSRF token.

const API = new URL('api.php', location.href).pathname;

/** Koren sajta (npr. „/”), izveden iz adrese admina (…/admin/). */
export const SAJT = new URL('../', location.href).pathname;

export class ServerGreska extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

let csrf = '';

export interface Stanje {
  setup: boolean;
  korisnik: { korisnik: string; ime: string } | null;
  csrf: string;
  /** hosting ume da napravi ZIP (backup) */
  backup?: boolean;
}

async function zahtev<T = any>(akcija: string, opcije: { telo?: unknown; forma?: FormData; upit?: Record<string, string> } = {}): Promise<T> {
  const q = new URLSearchParams({ a: akcija, ...(opcije.upit ?? {}) });
  const post = opcije.telo !== undefined || opcije.forma !== undefined;
  let res: Response;
  try {
    res = await fetch(`${API}?${q}`, {
      method: post ? 'POST' : 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: {
        ...(post ? { 'X-CSRF': csrf } : {}),
        ...(opcije.telo !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: opcije.forma ?? (opcije.telo !== undefined ? JSON.stringify(opcije.telo) : undefined),
    });
  } catch {
    throw new ServerGreska(0, 'Nema veze sa serverom. Proverite internet i pokušajte ponovo.');
  }
  let data: any = null;
  try { data = await res.json(); } catch { /* nije JSON */ }
  if (!res.ok) throw new ServerGreska(res.status, data?.greska || `Greška na serveru (${res.status}).`);
  if (data && typeof data.csrf === 'string') csrf = data.csrf;
  return data as T;
}

export const api = {
  stanje: () => zahtev<Stanje>('stanje'),
  prijava: (korisnik: string, lozinka: string, zapamti = false) => zahtev<Stanje>('prijava', { telo: { korisnik, lozinka, zapamti } }),
  setup: (p: { kljuc: string; korisnik: string; ime: string; lozinka: string }) => zahtev<Stanje>('setup', { telo: p }),
  odjava: () => zahtev('odjava', { telo: {} }),
  sadrzaj: () => zahtev<{ fajlovi: Record<string, { tekst: string; verzija: string }>; dnevnik: Unos[] }>('sadrzaj'),
  otpremi: (ime: string, blob: Blob) => {
    const f = new FormData();
    f.append('ime', ime);
    f.append('slika', blob, ime);
    return zahtev('otpremi', { forma: f });
  },
  sacuvaj: (p: { fajlovi: Record<string, { tekst: string; verzija: string }>; brisanja: string[]; opis: string; noveSlike: number; obrisaneSlike: number }) =>
    zahtev<{ verzije: Record<string, string> }>('sacuvaj', { telo: p }),
  istorija: (f?: string) => zahtev<{ dnevnik: Unos[]; verzije: { id: string; datum: string; korisnik: string }[] }>('istorija', { upit: f ? { f } : {} }),
  vrati: (f: string, id: string) => zahtev('vrati', { telo: { f, id } }),
  lozinka: (stara: string, nova: string) => zahtev('lozinka', { telo: { stara, nova } }),
  korisnici: () => zahtev<{ korisnici: { korisnik: string; ime: string; dodat: string }[] }>('korisnici'),
  dodajKorisnika: (p: { korisnik: string; ime: string; lozinka: string }) => zahtev('dodaj-korisnika', { telo: p }),
  obrisiKorisnika: (korisnik: string) => zahtev('obrisi-korisnika', { telo: { korisnik } }),
  backupUrl: () => `${API}?a=backup`,
  upiti: () => zahtev<{ upiti: Upit[]; ukupno: number }>('upiti'),
  upitStatus: (id: string, obradjen: boolean) => zahtev('upit-status', { telo: { id, obradjen } }),
  upitObrisi: (id: string) => zahtev('upit-obrisi', { telo: { id } }),
  mejl: () => zahtev<MejlPodesavanja>('mejl'),
  mejlSacuvaj: (p: { za: string; od: string; smtp: { host: string; port: number; sifrovanje: 'ssl' | 'tls'; korisnik: string; lozinka: string; obrisiLozinku?: boolean } }) =>
    zahtev('mejl-sacuvaj', { telo: p }),
  mejlProba: () => zahtev<{ za: string; nacin: string }>('mejl-proba', { telo: {} }),
};

/** Upit poslat preko forme na sajtu (podaci/upiti/). */
export interface Upit {
  id: string;
  datum: string;
  obradjen: boolean;
  obradio?: string | null;
  tema: 'bike' | 'shop' | 'opste';
  ime: string;
  telefon: string;
  mejl: string;
  poruka: string;
  datumDogadjaja?: string;
  mesto?: string;
  gosti?: string;
  vrsta?: string;
  proizvod?: string;
  proizvodNaziv?: string;
  velicina?: string;
  boja?: string;
  kolicina?: string;
  preuzimanje?: string;
  mejl_poslat?: boolean;
  mejl_greska?: string | null;
}

export interface MejlPodesavanja {
  za: string;
  od: string;
  podrazumevaniZa: string;
  podrazumevaniOd: string;
  smtp: { host: string; port: number; sifrovanje: 'ssl' | 'tls'; korisnik: string };
  lozinkaPostavljena: boolean;
  mailFunkcija: boolean;
}

export interface Unos {
  datum: string;
  korisnik: string;
  opis: string;
  fajlovi?: string[];
  noveSlike?: number;
  obrisaneSlike?: number;
}
