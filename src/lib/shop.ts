import fajl from '../../data/shop.json';
import type { ShopFajl, Proizvod } from './model';
import { DOSTUPNOST } from './model';
import { slika } from './media';
import { mailto, cena } from './site';

export const shop = fajl as unknown as ShopFajl;
export const objavljeni: Proizvod[] = shop.proizvodi.filter((p) => p.objavljeno);
export const kategorijaNaziv = (id: string) => shop.kategorije.find((k) => k.id === id)?.naziv ?? id;

/** Slike proizvoda koje stvarno postoje u biblioteci, prva je glavna. */
export const slikeProizvoda = (p: Proizvod) => p.slike.filter((id) => slika(id));

export const dostupnostNaziv = (d: string) => (d ? DOSTUPNOST.find((x) => x.id === d)?.naziv ?? '' : '');

export function cene(p: Proizvod): { sada: string | null; staro: string | null } {
  const redovna = cena(p.cena);
  const akcija = p.akcijskaCena != null ? cena(p.akcijskaCena) : null;
  return akcija && redovna ? { sada: akcija, staro: redovna } : { sada: redovna, staro: null };
}

export const upit = (p: Proizvod) =>
  mailto(
    `Upit: ${p.naziv}`,
    `Zdravo,\n\nZanima me: ${p.naziv}${p.sku ? ` (${p.sku})` : ''}\nVeličina:${p.velicine.length ? ` (${p.velicine.join(', ')})` : ''}\nBoja:${p.boje.length ? ` (${p.boje.join(', ')})` : ''}\nKoličina:\nPreuzimanje na lokaciji:\n\nHvala!`
  );
