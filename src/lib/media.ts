// Slike na sajtu se biraju po kategoriji iz data/slike.json (uređuje se u admin panelu).
import fajl from '../../data/slike.json';
import type { Slika, KategorijaSlike, LokacijaId } from './model';

export const slike = (fajl as { slike: Slika[] }).slike;
const byId = new Map(slike.map((s) => [s.id, s]));

export const slika = (id: string | null | undefined): Slika | undefined => (id ? byId.get(id) : undefined);

/** Sve slike iz kategorije, redom iz biblioteke. Ako je zadata lokacija, samo za tu lokaciju. */
export function izKategorije(kat: KategorijaSlike, lokacija?: LokacijaId | string): Slika[] {
  return slike.filter((s) => s.kategorija === kat && (lokacija === undefined || s.lokacija === lokacija));
}

/** Prva slika iz kategorije (za lokaciju, ako je zadata). */
export function prva(kat: KategorijaSlike, lokacija?: LokacijaId | string): Slika | undefined {
  return izKategorije(kat, lokacija)[0];
}
