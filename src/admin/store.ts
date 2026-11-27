// Stanje admin panela: sadržaj sa GitHub-a, nacrt izmena i slike koje čekaju objavu.
// Ništa ne ide na sajt dok korisnik ne klikne „Objavi”: tada sve izmene idu u jednom commitu.
import { useEffect, useReducer } from 'preact/hooks';
import { GitHub, GitHubError, type FileChange } from './github';
import type { Slika, ShopFajl, SlikeFajl } from '../lib/model';
import { LOKACIJE } from '../lib/model';

export const FAJLOVI = {
  slike: 'data/slike.json',
  shop: 'data/shop.json',
  lokacije: 'data/lokacije.json',
  novosti: 'data/novosti.json',
  izdvajamo: 'data/izdvajamo.json',
  kontakt: 'data/kontakt.json',
  ...Object.fromEntries(LOKACIJE.map((l) => [`meni-${l.id}`, `data/meni-${l.id}.json`])),
} as Record<string, string>;

export const NAZIV_FAJLA: Record<string, string> = {
  'data/slike.json': 'Slike',
  'data/shop.json': 'Proizvodi',
  'data/lokacije.json': 'Lokacije',
  'data/novosti.json': 'Novosti',
  'data/izdvajamo.json': 'Izdvajamo',
  'data/kontakt.json': 'Kontakt',
  ...Object.fromEntries(LOKACIJE.map((l) => [`data/meni-${l.id}.json`, `Meni: ${l.naziv}`])),
};

interface Fajl { sha: string; original: string; data: any; }

export interface Korisnik { login: string; name: string; avatar: string; }

export interface Objava {
  faza: 'cuvanje' | 'gradjenje' | 'gotovo' | 'greska' | 'bez-automatike';
  poruka: string;
  sha?: string;
  url?: string;
}

interface State {
  korisnik: Korisnik | null;
  ucitavanje: boolean;
  greska: string | null;
  fajlovi: Record<string, Fajl>;
  /** nove slike: putanja u repou → sadržaj */
  uploadi: Map<string, Blob>;
  /** putanje koje se brišu pri objavi */
  brisanja: Set<string>;
  /** pregled nove (neobjavljene) slike: id → object URL */
  pregledi: Map<string, string>;
  objava: Objava | null;
  toast: { tekst: string; tip: 'ok' | 'greska' } | null;
}

let gh: GitHub | null = null;
export let state: State = {
  korisnik: null,
  ucitavanje: false,
  greska: null,
  fajlovi: {},
  uploadi: new Map(),
  brisanja: new Set(),
  pregledi: new Map(),
  objava: null,
  toast: null,
};

const slusaoci = new Set<() => void>();
function emit(patch: Partial<State> = {}) {
  state = { ...state, ...patch };
  slusaoci.forEach((f) => f());
}

export function useStore(): State {
  const [, force] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    slusaoci.add(force);
    return () => { slusaoci.delete(force); };
  }, []);
  return state;
}

/* ---------- Prijava ---------- */
const KLJUC = 'mlin-admin-kljuc';

export function sacuvaniKljuc(): string | null {
  try { return localStorage.getItem(KLJUC) || sessionStorage.getItem(KLJUC); } catch { return null; }
}

export async function prijava(token: string, zapamti: boolean): Promise<void> {
  emit({ ucitavanje: true, greska: null });
  try {
    const g = new GitHub(token.trim());
    const info = await g.proveri();
    if (!info.mozePisati) throw new Error('Ovaj ključ može samo da čita sajt. Potreban je ključ sa dozvolom za izmene (Contents: Read and write).');
    gh = g;
    try {
      (zapamti ? localStorage : sessionStorage).setItem(KLJUC, token.trim());
    } catch { /* privatni režim */ }
    emit({ korisnik: { login: info.login, name: info.name, avatar: info.avatar } });
    await ucitaj();
  } catch (e: any) {
    const poruka = e instanceof GitHubError && e.status === 401 ? 'Ključ nije ispravan ili je istekao.'
      : e instanceof GitHubError && e.status === 404 ? 'Ključ nema pristup repou kafeterija-mlin.'
      : e?.message || 'Prijava nije uspela.';
    emit({ ucitavanje: false, greska: poruka, korisnik: null });
    gh = null;
  }
}

export function odjava() {
  try { localStorage.removeItem(KLJUC); sessionStorage.removeItem(KLJUC); } catch { /* */ }
  gh = null;
  state.pregledi.forEach((u) => URL.revokeObjectURL(u));
  emit({ korisnik: null, fajlovi: {}, uploadi: new Map(), brisanja: new Set(), pregledi: new Map(), objava: null });
}

/* ---------- Učitavanje ---------- */
export async function ucitaj() {
  if (!gh) return;
  emit({ ucitavanje: true, greska: null });
  try {
    const parovi = await Promise.all(
      Object.values(FAJLOVI).map(async (p) => {
        const { text, sha } = await gh!.procitaj(p);
        return [p, { sha, original: normalizuj(JSON.parse(text)), data: JSON.parse(text) }] as const;
      })
    );
    emit({ fajlovi: Object.fromEntries(parovi), ucitavanje: false });
  } catch (e: any) {
    emit({ ucitavanje: false, greska: `Sadržaj nije učitan: ${e?.message || e}` });
  }
}

const normalizuj = (d: any) => `${JSON.stringify(d, null, 2)}\n`;

/* ---------- Čitanje i izmena podataka ---------- */
export function podaci<T = any>(kljuc: keyof typeof FAJLOVI | string): T {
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

export function brojIzmena(): number {
  const noveSlike = new Set([...state.uploadi.keys()].map((p) => p.replace(/^public\/img\//, '').replace(/-\d+\.\w+$/, ''))).size;
  const obrisane = new Set([...state.brisanja].map((p) => p.replace(/^public\/img\//, '').replace(/-\d+\.\w+$/, ''))).size;
  return izmenjeniFajlovi().length + noveSlike + obrisane;
}

/* ---------- Slike ---------- */
export function dodajSliku(s: Slika, fajlovi: { ime: string; blob: Blob }[], pregled: Blob) {
  const uploadi = new Map(state.uploadi);
  for (const f of fajlovi) uploadi.set(`public/img/${f.ime}`, f.blob);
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
  const putanje = s.sirine.flatMap((w) => s.formati.map((f) => `public/img/${id}-${w}.${f}`));
  const uploadi = new Map(state.uploadi);
  const brisanja = new Set(state.brisanja);
  for (const p of putanje) {
    if (uploadi.has(p)) uploadi.delete(p); // nova slika: samo je izbaci iz nacrta
    else brisanja.add(p);
  }
  const pregledi = new Map(state.pregledi);
  const u = pregledi.get(id);
  if (u) { URL.revokeObjectURL(u); pregledi.delete(id); }
  izmeni<SlikeFajl>('slike', (d) => { d.slike = d.slike.filter((x) => x.id !== id); });
  izmeni<ShopFajl>('shop', (d) => d.proizvodi.forEach((p) => { p.slike = p.slike.filter((x) => x !== id); }));
  izmeni<any[]>('novosti', (d) => d.forEach((n) => { if (n.slika === id) n.slika = null; }));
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
  return problemi;
}

export async function objavi(poruka: string) {
  if (!gh) return;
  const izmene: FileChange[] = [];
  const json = izmenjeniFajlovi();
  emit({ objava: { faza: 'cuvanje', poruka: 'Proveravam da li je neko u međuvremenu menjao sadržaj' } });
  try {
    // konflikt: neko drugi je menjao isti fajl posle učitavanja
    for (const p of json) {
      const sha = await gh.shaFajla(p);
      if (sha && sha !== state.fajlovi[p].sha) {
        throw new Error(`Neko je u međuvremenu menjao „${NAZIV_FAJLA[p] ?? p}”. Kopirajte svoje izmene, osvežite stranu i ponovite.`);
      }
    }
    for (const p of json) izmene.push({ path: p, content: normalizuj(state.fajlovi[p].data) });
    for (const [p, b] of state.uploadi) izmene.push({ path: p, content: b });
    for (const p of state.brisanja) izmene.push({ path: p, delete: true });
    if (!izmene.length) { emit({ objava: null }); return; }

    const sha = await gh.commit(izmene, poruka, (k) => emit({ objava: { faza: 'cuvanje', poruka: k } }));
    // nacrt je sada objavljen: novi originali
    const fajlovi = { ...state.fajlovi };
    for (const p of json) fajlovi[p] = { ...fajlovi[p], original: normalizuj(fajlovi[p].data) };
    emit({ fajlovi, uploadi: new Map(), brisanja: new Set(), objava: { faza: 'gradjenje', poruka: 'Izmene su sačuvane. Sajt se gradi, obično oko 1 minut.', sha } });
    // osveži SHA-ove za sledeću objavu
    for (const p of json) {
      const s = await gh.shaFajla(p);
      if (s) state.fajlovi[p].sha = s;
    }
    pratiObjavu(sha);
  } catch (e: any) {
    emit({ objava: { faza: 'greska', poruka: e?.message || String(e) } });
  }
}

async function pratiObjavu(sha: string) {
  const start = Date.now();
  while (Date.now() - start < 6 * 60_000) {
    await new Promise((r) => setTimeout(r, 6000));
    const run = await gh?.objava(sha);
    if (!run) {
      if (Date.now() - start > 45_000) {
        emit({ objava: { faza: 'bez-automatike', poruka: 'Izmene su sačuvane, ali automatska objava nije uključena. Sajt će se osvežiti kad Stefan pokrene objavu.', sha } });
        return;
      }
      continue;
    }
    if (run.status === 'completed') {
      emit({
        objava: run.zakljucak === 'success'
          ? { faza: 'gotovo', poruka: 'Objavljeno. Izmene su na sajtu (osvežite stranu sajta).', sha, url: run.url }
          : { faza: 'greska', poruka: 'Objava nije uspela. Izmene su sačuvane; javite Stefanu.', sha, url: run.url },
      });
      return;
    }
  }
}

export function zatvoriObjavu() { emit({ objava: null }); }

export async function poslednjiCommit() {
  return gh?.poslednjiCommit();
}
