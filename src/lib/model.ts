// Zajednički model sadržaja: koristi ga i sajt (build) i admin panel (browser).
// Kategorija slike određuje GDE se slika pojavljuje na sajtu.

export type LokacijaId = 'vozdovac' | 'novi-beograd' | 'terazije';

export const LOKACIJE: { id: LokacijaId; naziv: string }[] = [
  { id: 'vozdovac', naziv: 'Voždovac' },
  { id: 'novi-beograd', naziv: 'Novi Beograd' },
  { id: 'terazije', naziv: 'Terazije 2GO' },
];

export type KategorijaSlike =
  | 'hero'
  | 'lokacija'
  | 'meni-naslovna'
  | 'meni-jelovnik'
  | 'meni-galerija'
  | 'przionica'
  | 'bike'
  | 'izdvajamo'
  | 'proizvod'
  | 'novost'
  | 'ostalo';

export interface KategorijaInfo {
  id: KategorijaSlike;
  naziv: string;
  /** Gde se slika pojavljuje, rečenica za admin panel. */
  gde: string;
  /** Da li slika mora da bude vezana za lokaciju. */
  lokacija: 'obavezna' | 'opciona' | 'ne';
  /** Koliko slika iz kategorije sajt prikazuje (redom). null = sve. 0 = ne prikazuje automatski. */
  prikazuje: number | null;
}

export const KATEGORIJE: KategorijaInfo[] = [
  { id: 'hero', naziv: 'Naslovna fotografija', gde: 'Velika fotografija na vrhu početne strane.', lokacija: 'ne', prikazuje: 1 },
  { id: 'lokacija', naziv: 'Fotografija lokacije', gde: 'Kartica lokacije na početnoj strani.', lokacija: 'obavezna', prikazuje: 1 },
  { id: 'meni-naslovna', naziv: 'Meni: naslovna', gde: 'Fotografija na vrhu menija te lokacije (strana Meni).', lokacija: 'obavezna', prikazuje: 1 },
  { id: 'meni-jelovnik', naziv: 'Meni: jelovnik', gde: 'Fotografija ili sken jelovnika, u meniju te lokacije (strana Meni).', lokacija: 'obavezna', prikazuje: null },
  { id: 'meni-galerija', naziv: 'Iz našeg menija', gde: 'Galerija hrane i pića na početnoj strani (prvih 8).', lokacija: 'opciona', prikazuje: 8 },
  { id: 'przionica', naziv: 'Pržionica', gde: 'Sekcija Pržionica na početnoj strani.', lokacija: 'ne', prikazuje: 1 },
  { id: 'bike', naziv: 'Espresso Bike', gde: 'Sekcija Mlin Espresso Bike na početnoj strani.', lokacija: 'ne', prikazuje: 1 },
  { id: 'izdvajamo', naziv: 'Izdvajamo', gde: 'Bira se u kartici „Izdvajamo” na početnoj strani.', lokacija: 'opciona', prikazuje: 0 },
  { id: 'proizvod', naziv: 'Proizvod', gde: 'Dodeljuje se proizvodu u Shop-u.', lokacija: 'ne', prikazuje: 0 },
  { id: 'novost', naziv: 'Novost', gde: 'Dodeljuje se novosti (What’s New).', lokacija: 'ne', prikazuje: 0 },
  { id: 'ostalo', naziv: 'Biblioteka', gde: 'Ne prikazuje se automatski. Čuva se za kasnije.', lokacija: 'opciona', prikazuje: 0 },
];

export const kategorija = (id: string) => KATEGORIJE.find((k) => k.id === id) ?? KATEGORIJE[KATEGORIJE.length - 1];

export interface Slika {
  id: string;
  naslov: string;
  alt: string;
  kategorija: KategorijaSlike;
  lokacija: LokacijaId | '';
  /** CSS object-position, npr. "50% 40%" */
  fokus: string;
  w: number;
  h: number;
  sirine: number[];
  formati: ('avif' | 'webp' | 'jpg')[];
  bg: string;
  dodato: string;
}

export interface SlikeFajl {
  _napomena?: string;
  slike: Slika[];
}

export type Dostupnost = '' | 'na-stanju' | 'po-porudzbini' | 'rasprodato';
export const DOSTUPNOST: { id: Dostupnost; naziv: string }[] = [
  { id: '', naziv: 'Ne prikazuj' },
  { id: 'na-stanju', naziv: 'Na stanju' },
  { id: 'po-porudzbini', naziv: 'Po porudžbini' },
  { id: 'rasprodato', naziv: 'Rasprodato' },
];

export interface Detalj { naziv: string; vrednost: string; }

export interface Proizvod {
  id: string;
  sku: string;
  naziv: string;
  /** Kratak opis za karticu */
  opis: string;
  /** Duži opis za stranu proizvoda; pasusi odvojeni praznim redom */
  opisDugi: string;
  kategorija: string;
  /** broj u dinarima ili "TODO"/null = Cena uskoro */
  cena: number | string | null;
  /** Na šta se cena odnosi, npr. "250 g" ili "šolja sa tacnom". Prazno = ne prikazuje se. */
  cenaZa: string;
  akcijskaCena: number | null;
  velicine: string[];
  boje: string[];
  detalji: Detalj[];
  dostupnost: Dostupnost;
  zaliha: number | string | null;
  limitirano: boolean;
  sezona: string;
  istaknuto: boolean;
  objavljeno: boolean;
  slike: string[];
}

export interface ShopFajl {
  _napomena?: string;
  kategorije: { id: string; naziv: string }[];
  proizvodi: Proizvod[];
}

/** Slug za ID-jeve i URL-ove (srpska latinica). */
export function slug(s: string): string {
  return s
    .toLowerCase()
    .replace(/đ/g, 'dj')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[Ѐ-ӿ]/g, (c) => CIR[c] ?? '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60);
}
const CIR: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', ђ: 'dj', е: 'e', ж: 'z', з: 'z', и: 'i', ј: 'j', к: 'k', л: 'l', љ: 'lj', м: 'm',
  н: 'n', њ: 'nj', о: 'o', п: 'p', р: 'r', с: 's', т: 't', ћ: 'c', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'c', џ: 'dz', ш: 's',
};
