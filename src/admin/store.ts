// Stanje admin panela: sadržaj sa servera, nacrt izmena i slike koje čekaju objavu.
// Ništa ne ide na sajt dok korisnik ne klikne „Objavi”: tada se šalju slike, pa svi izmenjeni fajlovi odjednom.
import { useEffect, useState } from 'preact/hooks';
import { api, ServerGreska, type Unos } from './server';
import type { Slika, ShopFajl, SlikeFajl } from '../lib/model';
import { LOKACIJE } from '../lib/model';

/** Ključ u adminu → ime fajla na serveru (podaci/<ime>.json). */
export const FAJLOVI = {
  slike: 'slike',
  shop: 'shop',
  lokacije: 'lokacije',
  novosti: 'novosti',
  izdvajamo: 'izdvajamo',
  kontakt: 'kontakt',
  recenzije: 'recenzije',
  ...Object.fromEntries(LOKACIJE.map((l) => [`meni-${l.id}`, `meni-${l.id}`])),
} as Record<string, string>;

export const NAZIV_FAJLA: Record<string, string> = {
  slike: 'Slike',
  shop: 'Proizvodi',
  lokacije: 'Lokacije',
  novosti: 'Novosti',
  izdvajamo: 'Izdvajamo',
  kontakt: 'Kontakt',
  recenzije: 'Recenzije',
  ...Object.fromEntries(LOKACIJE.map((l) => [`meni-${l.id}`, `Meni: ${l.naziv}`])),
};

interface Fajl { verzija: string; original: string; data: any; }

export interface Korisnik { login: string; name: string; avatar: string; }

export interface Objava {
  faza: 'cuvanje' | 'gotovo' | 'greska';
  poruka: string;
}

interface State {
  korisnik: Korisnik | null;
  /** admin još nema nijedan nalog: prikazuje se prvo podešavanje */
  setup: boolean;
  ucitavanje: boolean;
  greska: string | null;
  fajlovi: Record<string, Fajl>;
  /** nove slike: ime fajla u img/ → sadržaj */
  uploadi: Map<string, Blob>;
  /** imena fajlova u img/ koji se brišu pri objavi */
  brisanja: Set<string>;
  /** pregled nove (neobjavljene) slike: id → object URL */
  pregledi: Map<string, string>;
  objava: Objava | null;
  dnevnik: Unos[];
  toast: { tekst: string; tip: 'ok' | 'greska' } | null;
}

export let state: State = {
  korisnik: null,
  setup: false,
  ucitavanje: false,
  greska: null,
  fajlovi: {},
  uploadi: new Map(),
  brisanja: new Set(),
  pregledi: new Map(),
  objava: null,
  dnevnik: [],
  toast: null,
};

const slusaoci = new Set<() => void>();
function emit(patch: Partial<State> = {}) {
  state = { ...state, ...patch };
  slusaoci.forEach((f) => f());
}

export function useStore(): State {
  const [, setN] = useState(0);
  useEffect(() => {
    const osvezi = () => setN((n) => n + 1);
    slusaoci.add(osvezi);
    return () => { slusaoci.delete(osvezi); };
  }, []);
  return state;
}

const korisnikIz = (k: { korisnik: string; ime: string }): Korisnik => ({ login: k.korisnik, name: k.ime, avatar: '' });
const poruka = (e: unknown, rezerva: string) => (e instanceof Error && e.message) || rezerva;

/* ---------- Prijava ---------- */

/** Pri otvaranju admina: da li je sesija još aktivna i da li je admin podešen. */
export async function proveriSesiju(): Promise<void> {
  try {
    const s = await api.stanje();
    emit({ setup: s.setup, korisnik: s.korisnik ? korisnikIz(s.korisnik) : null });
    if (s.korisnik) await ucitaj();
  } catch (e) {
    emit({ greska: poruka(e, 'Server ne odgovara.') });
  }
}

export async function prijava(korisnik: string, lozinka: string, zapamti = false): Promise<void> {
  emit({ ucitavanje: true, greska: null });
  try {
    const s = await api.prijava(korisnik.trim(), lozinka, zapamti);
    emit({ korisnik: s.korisnik ? korisnikIz(s.korisnik) : null, setup: false });
    await ucitaj();
  } catch (e) {
    emit({ ucitavanje: false, greska: poruka(e, 'Prijava nije uspela.'), korisnik: null });
  }
}

export async function podesi(p: { kljuc: string; korisnik: string; ime: string; lozinka: string }): Promise<void> {
  emit({ ucitavanje: true, greska: null });
  try {
    const s = await api.setup(p);
    emit({ korisnik: s.korisnik ? korisnikIz(s.korisnik) : null, setup: false });
    await ucitaj();
  } catch (e) {
    emit({ ucitavanje: false, greska: poruka(e, 'Podešavanje nije uspelo.') });
  }
}

export async function odjava() {
  try { await api.odjava(); } catch { /* sesija je možda već istekla */ }
  state.pregledi.forEach((u) => URL.revokeObjectURL(u));
  emit({ korisnik: null, fajlovi: {}, uploadi: new Map(), brisanja: new Set(), pregledi: new Map(), objava: null, greska: null });
}

/** Server je javio da sesija ne važi: vrati na prijavu, ali sačuvaj nacrt u memoriji dok se korisnik ne prijavi ponovo. */
function obradiGresku(e: unknown): string {
  if (e instanceof ServerGreska && (e.status === 401 || e.status === 403) && /prijav|Sesija/.test(e.message)) {
    emit({ korisnik: null, greska: 'Sesija je istekla. Prijavite se ponovo; neobjavljene izmene ostaju dok ne zatvorite stranu.' });
  }
  return poruka(e, 'Došlo je do greške.');
}

/* ---------- Učitavanje ---------- */
const normalizuj = (d: any) => `${JSON.stringify(d, null, 2)}\n`;

export async function ucitaj() {
  emit({ ucitavanje: true, greska: null });
  try {
    const r = await api.sadrzaj();
    const imaNacrt = brojIzmena() > 0;
    const fajlovi: Record<string, Fajl> = {};
    for (const [ime, f] of Object.entries(r.fajlovi)) {
      const data = JSON.parse(f.tekst);
      // posle ponovne prijave nacrt ostaje; osvežava se samo verzija sa servera
      const stari = state.fajlovi[ime];
      fajlovi[ime] = imaNacrt && stari ? { ...stari, verzija: f.verzija } : { verzija: f.verzija, original: normalizuj(data), data };
    }
    emit({ fajlovi, dnevnik: r.dnevnik, ucitavanje: false });
  } catch (e) {
    emit({ ucitavanje: false, greska: `Sadržaj nije učitan: ${obradiGresku(e)}` });
  }
}

/* ---------- Čitanje i izmena podataka ---------- */
export function podaci<T = any>(kljuc: string): T {
  const p = FAJLOVI[kljuc] ?? kljuc;
  return state.fajlovi[p]?.data as T;
}

export function izmeni<T = any>(kljuc: string, fn: (d: T) => void) {
  const p = FAJLOVI[kljuc] ?? kljuc;
  const f = state.fajlovi[p];
  if (!f) return;
  const kopija = structuredClone(f.data);
  fn(kopija);
  emit({ fajlovi: { ...state.fajlovi, [p]: { ...f, data: kopija } } });
}

export function izmenjeniFajlovi(): string[] {
  return Object.entries(state.fajlovi).filter(([, f]) => normalizuj(f.data) !== f.original).map(([p]) => p);
}

const idSlike = (ime: string) => ime.replace(/-\d+\.\w+$/, '');
export const brojNovihSlika = () => new Set([...state.uploadi.keys()].map(idSlike)).size;
export const brojObrisanihSlika = () => new Set([...state.brisanja].map(idSlike)).size;

export function brojIzmena(): number {
  return izmenjeniFajlovi().length + brojNovihSlika() + brojObrisanihSlika();
}

/* ---------- Slike ---------- */
export function dodajSliku(s: Slika, fajlovi: { ime: string; blob: Blob }[], pregled: Blob) {
  const uploadi = new Map(state.uploadi);
  for (const f of fajlovi) uploadi.set(f.ime, f.blob);
  const pregledi = new Map(state.pregledi);
  pregledi.set(s.id, URL.createObjectURL(pregled));
  izmeni<SlikeFajl>('slike', (d) => { d.slike.unshift(s); });
  emit({ uploadi, pregledi });
}

/** Gde se slika koristi (proizvodi, novosti, izdvajamo, lokacije). */
export function upotrebaSlike(id: string): string[] {
  const out: string[] = [];
  const shop = podaci<ShopFajl>('shop');
  shop?.proizvodi.forEach((p) => p.slike.includes(id) && out.push(`Proizvod: ${p.naziv}`));
  podaci<any[]>('novosti')?.forEach((n) => n.slika === id && out.push(`Novost: ${n.naslov}`));
  podaci<any[]>('izdvajamo')?.forEach((n) => n.slika === id && out.push(`Izdvajamo: ${n.naslov}`));
  podaci<any[]>('lokacije')?.forEach((l) => l.slika === id && out.push(`Lokacija (rezervna slika): ${l.naziv}`));
  return out;
}

export function obrisiSliku(id: string) {
  const s = podaci<SlikeFajl>('slike').slike.find((x) => x.id === id);
  if (!s) return;
  const imena = s.sirine.flatMap((w) => s.formati.map((f) => `${id}-${w}.${f}`));
  const uploadi = new Map(state.uploadi);
  const brisanja = new Set(state.brisanja);
  for (const ime of imena) {
    if (uploadi.has(ime)) uploadi.delete(ime); // nova slika: samo je izbaci iz nacrta
    else brisanja.add(ime);
  }
  const pregledi = new Map(state.pregledi);
  const u = pregledi.get(id);
  if (u) { URL.revokeObjectURL(u); pregledi.delete(id); }
  izmeni<SlikeFajl>('slike', (d) => { d.slike = d.slike.filter((x) => x.id !== id); });
  izmeni<ShopFajl>('shop', (d) => d.proizvodi.forEach((p) => { p.slike = p.slike.filter((x) => x !== id); }));
  izmeni<any[]>('novosti', (d) => d.forEach((n) => { if (n.slika === id) n.slika = null; }));
  izmeni<any[]>('izdvajamo', (d) => d.forEach((n) => { if (n.slika === id) n.slika = null; }));
  emit({ uploadi, brisanja, pregledi });
}

export const jeNova = (id: string) => state.pregledi.has(id);

/* ---------- Odbacivanje i objava ---------- */
export function odbaci() {
  state.pregledi.forEach((u) => URL.revokeObjectURL(u));
  const fajlovi = Object.fromEntries(Object.entries(state.fajlovi).map(([p, f]) => [p, { ...f, data: JSON.parse(f.original) }]));
  emit({ fajlovi, uploadi: new Map(), brisanja: new Set(), pregledi: new Map() });
}

export function toast(tekst: string, tip: 'ok' | 'greska' = 'ok') {
  emit({ toast: { tekst, tip } });
  setTimeout(() => { if (state.toast?.tekst === tekst) emit({ toast: null }); }, 4200);
}

/** Provera pre objave: vraća spisak problema (prazan = sve u redu). */
export function proveraPreObjave(): string[] {
  const problemi: string[] = [];
  const slike = podaci<SlikeFajl>('slike')?.slike ?? [];
  const bezAlt = slike.filter((s) => !s.alt.trim());
  if (bezAlt.length) problemi.push(`Opis slike (alt) nedostaje za: ${bezAlt.map((s) => s.naslov || s.id).join(', ')}.`);
  const bezLok = slike.filter((s) => ['lokacija', 'meni-naslovna', 'meni-jelovnik'].includes(s.kategorija) && !s.lokacija);
  if (bezLok.length) problemi.push(`Izaberite lokaciju za: ${bezLok.map((s) => s.naslov || s.id).join(', ')}.`);
  const shop = podaci<ShopFajl>('shop');
  shop?.proizvodi.forEach((p) => {
    if (!p.naziv.trim()) problemi.push('Jedan proizvod nema naziv.');
  });
  const rec = podaci<{ tekst: string; ime: string }[]>('recenzije') ?? [];
  if (rec.some((r) => !r.tekst.trim() || !r.ime.trim())) problemi.push('Svaka recenzija mora da ima tekst i ime autora.');
  return problemi;
}

export async function objavi(opis: string) {
  const json = izmenjeniFajlovi();
  const uploadi = [...state.uploadi];
  if (!json.length && !uploadi.length && !state.brisanja.size) return;
  emit({ objava: { faza: 'cuvanje', poruka: 'Pripremam izmene' } });
  try {
    // 1) slike, jedna po jedna (ako nešto pukne, sajt se ne menja: slike bez zapisa u biblioteci se ne prikazuju)
    let i = 0;
    for (const [ime, blob] of uploadi) {
      i++;
      emit({ objava: { faza: 'cuvanje', poruka: `Šaljem sliku ${i} od ${uploadi.length}` } });
      await api.otpremi(ime, blob);
    }
    // 2) svi izmenjeni fajlovi odjednom
    emit({ objava: { faza: 'cuvanje', poruka: 'Čuvam izmene' } });
    const fajlovi = Object.fromEntries(json.map((p) => [p, { tekst: normalizuj(state.fajlovi[p].data), verzija: state.fajlovi[p].verzija }]));
    const r = await api.sacuvaj({
      fajlovi,
      brisanja: [...state.brisanja],
      opis,
      noveSlike: brojNovihSlika(),
      obrisaneSlike: brojObrisanihSlika(),
    });
    // nacrt je sada objavljen: novi originali i verzije
    const novi = { ...state.fajlovi };
    for (const p of json) novi[p] = { ...novi[p], original: normalizuj(novi[p].data), verzija: r.verzije[p] ?? novi[p].verzija };
    state.pregledi.forEach((u) => URL.revokeObjectURL(u));
    emit({ fajlovi: novi, uploadi: new Map(), brisanja: new Set(), pregledi: new Map(), objava: { faza: 'gotovo', poruka: 'Izmene su na sajtu. Osvežite stranu sajta da ih vidite.' } });
    api.istorija().then((h) => emit({ dnevnik: h.dnevnik.slice(0, 5) })).catch(() => {});
  } catch (e) {
    emit({ objava: { faza: 'greska', poruka: obradiGresku(e) } });
  }
}

export function zatvoriObjavu() { emit({ objava: null }); }
