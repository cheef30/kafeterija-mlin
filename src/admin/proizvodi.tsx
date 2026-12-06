import { useMemo, useState } from 'preact/hooks';
import { DOSTUPNOST, slug, type Proizvod, type ShopFajl } from '../lib/model';
import { izmeni, podaci, toast, useStore } from './store';
import { BiracSlika } from './slike';
import { Btn, Card, Chips, Confirm, Empty, Field, Input, PageHead, Select, TextArea, Thumb, Toggle, dinari, pomeri } from './ui';
import { navigate } from './router';

const NOVI: Proizvod = {
  id: '', sku: '', naziv: '', opis: '', opisDugi: '', kategorija: '', cena: null, cenaZa: '', akcijskaCena: null,
  velicine: [], boje: [], detalji: [], dostupnost: '', zaliha: null,
  limitirano: false, sezona: '', istaknuto: false, objavljeno: true, slike: [],
};

const PRESET_VELICINE = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Jedna veličina'];
const PRESET_BOJE = ['bela', 'crna', 'tirkizna', 'žuta', 'plava', 'roze', 'narandžasta', 'siva', 'natur'];
const PRESET_DETALJI = ['Materijal', 'Zapremina', 'Dimenzije', 'Održavanje', 'Poreklo'];

/* ---------- Lista ---------- */
export function ProizvodiStrana() {
  useStore();
  const shop = podaci<ShopFajl>('shop');
  const [q, setQ] = useState('');
  const [kat, setKat] = useState('');
  const [brisanje, setBrisanje] = useState<Proizvod | null>(null);
  if (!shop) return null;
  const katNaziv = (id: string) => shop.kategorije.find((k) => k.id === id)?.naziv ?? id;
  const lista = shop.proizvodi
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => (!kat || p.kategorija === kat) && (!q || `${p.naziv} ${p.sku} ${p.opis}`.toLowerCase().includes(q.toLowerCase())));
  const istaknutih = shop.proizvodi.filter((p) => p.objavljeno && p.istaknuto).length;

  const dupliraj = (p: Proizvod) => {
    const id = jedinstvenId(`${p.id}-kopija`, shop);
    izmeni<ShopFajl>('shop', (d) => {
      const i = d.proizvodi.findIndex((x) => x.id === p.id);
      d.proizvodi.splice(i + 1, 0, { ...structuredClone(p), id, naziv: `${p.naziv} (kopija)`, objavljeno: false, sku: '' });
    });
    toast('Napravljena je kopija. Sakrivena je dok je ne objavite.');
    navigate(`/proizvodi/${id}`);
  };

  return (
    <>
      <PageHead
        title="Proizvodi"
        desc="Šta se prodaje u Mlin Shop-u. Redosled ovde je redosled na sajtu."
        actions={<Btn variant="primary" onClick={() => navigate('/proizvodi/novi')}>Dodaj proizvod</Btn>}
      />
      {istaknutih > 4 && <p class="a-alert a-alert--warn">Istaknuto je {istaknutih} proizvoda, a početna strana prikazuje prva 4.</p>}
      <div class="a-toolbar">
        <div class="a-toolbar__group">
          <label class="a-sr" for="p-q">Pretraga</label>
          <Input id="p-q" type="search" placeholder="Pretraži proizvode" value={q} onValue={setQ} />
          <label class="a-sr" for="p-k">Kategorija</label>
          <Select id="p-k" value={kat} onValue={setKat} options={[{ value: '', label: 'Sve kategorije' }, ...shop.kategorije.map((k) => ({ value: k.id, label: k.naziv }))]} />
        </div>
      </div>
      {lista.length === 0 ? <Empty title="Nema proizvoda za ovaj prikaz." /> : (
        <div class="a-table-wrap">
          <table class="a-table">
            <thead>
              <tr><th scope="col"><span class="a-sr">Slika</span></th><th scope="col">Proizvod</th><th scope="col">Cena</th><th scope="col">Status</th><th scope="col"><span class="a-sr">Redosled</span></th><th scope="col"><span class="a-sr">Akcije</span></th></tr>
            </thead>
            <tbody>
              {lista.map(({ p, i }) => (
                <tr>
                  <td class="a-table__img">{p.slike[0] ? <Thumb id={p.slike[0]} w={480} /> : <span class="a-noimg">Bez slike</span>}</td>
                  <td>
                    <a class="a-table__title" href={`#/proizvodi/${p.id}`}>{p.naziv || 'Bez naziva'}</a>
                    <span class="a-table__sub">{katNaziv(p.kategorija)}{p.sku ? ` · ${p.sku}` : ''}{p.velicine.length ? ` · ${p.velicine.join(', ')}` : ''}</span>
                  </td>
                  <td class="a-nowrap">
                    {p.akcijskaCena != null && typeof p.cena === 'number' ? <><s class="a-muted">{dinari(p.cena)}</s><br />{dinari(p.akcijskaCena)}</> : dinari(p.cena) || <span class="a-muted">bez cene</span>}
                  </td>
                  <td>
                    <span class="a-badges">
                      <span class={`a-badge ${p.objavljeno ? 'a-badge--ok' : ''}`}>{p.objavljeno ? 'Na sajtu' : 'Sakriveno'}</span>
                      {p.istaknuto && <span class="a-badge">Istaknuto</span>}
                      {p.limitirano && <span class="a-badge a-badge--new">{p.sezona || 'Limitirano'}</span>}
                      {p.dostupnost === 'rasprodato' && <span class="a-badge a-badge--warn">Rasprodato</span>}
                    </span>
                  </td>
                  <td class="a-nowrap">
                    <button type="button" class="a-icon-btn" aria-label={`Pomeri ${p.naziv} gore`} disabled={i === 0} onClick={() => izmeni<ShopFajl>('shop', (d) => { d.proizvodi = pomeri(d.proizvodi, i, -1); })}>↑</button>
                    <button type="button" class="a-icon-btn" aria-label={`Pomeri ${p.naziv} dole`} disabled={i === shop.proizvodi.length - 1} onClick={() => izmeni<ShopFajl>('shop', (d) => { d.proizvodi = pomeri(d.proizvodi, i, 1); })}>↓</button>
                  </td>
                  <td class="a-nowrap a-table__actions">
                    <Btn size="sm" onClick={() => navigate(`/proizvodi/${p.id}`)}>Uredi</Btn>
                    <Btn size="sm" variant="ghost" onClick={() => dupliraj(p)}>Dupliraj</Btn>
                    <Btn size="sm" variant="ghost" onClick={() => setBrisanje(p)}>Obriši</Btn>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {brisanje && (
        <Confirm title="Obrisati proizvod?" text={<p>„{brisanje.naziv}” biće uklonjen iz Shop-a posle objave. Fotografije ostaju u biblioteci.</p>}
          confirmLabel="Obriši proizvod" onCancel={() => setBrisanje(null)}
          onConfirm={() => { izmeni<ShopFajl>('shop', (d) => { d.proizvodi = d.proizvodi.filter((x) => x.id !== brisanje.id); }); setBrisanje(null); toast('Proizvod je obrisan iz nacrta.'); }} />
      )}
    </>
  );
}

function jedinstvenId(osnova: string, shop: ShopFajl, osim?: string): string {
  const base = slug(osnova) || 'proizvod';
  let id = base, n = 2;
  while (shop.proizvodi.some((p) => p.id === id && p.id !== osim)) id = `${base}-${n++}`;
  return id;
}

/* ---------- Forma ---------- */
export function ProizvodForma({ id }: { id: string | null }) {
  useStore();
  const shop = podaci<ShopFajl>('shop');
  const postojeci = id ? shop?.proizvodi.find((p) => p.id === id) : null;
  const [p, setP] = useState<Proizvod>(() => structuredClone(postojeci ?? { ...NOVI, kategorija: shop?.kategorije[0]?.id ?? '' }));
  const [greske, setGreske] = useState<Record<string, string>>({});
  const [birac, setBirac] = useState(false);
  const [novaKat, setNovaKat] = useState('');
  const set = (patch: Partial<Proizvod>) => setP({ ...p, ...patch });
  const promenjeno = useMemo(() => JSON.stringify(p) !== JSON.stringify(postojeci ?? null), [p, postojeci]);

  if (!shop) return null;
  if (id && !postojeci) return <Empty title="Proizvod nije pronađen."><Btn onClick={() => navigate('/proizvodi')}>Nazad na proizvode</Btn></Empty>;

  const sacuvaj = () => {
    const g: Record<string, string> = {};
    if (!p.naziv.trim()) g.naziv = 'Unesite naziv proizvoda.';
    if (p.cena !== null && (typeof p.cena !== 'number' || p.cena < 0)) g.cena = 'Cena mora biti broj (dinari), ili ostavite prazno (cena se ne prikazuje).';
    if (p.akcijskaCena !== null && typeof p.cena === 'number' && p.akcijskaCena >= p.cena) g.akcijskaCena = 'Akcijska cena treba da bude manja od redovne.';
    if (p.akcijskaCena !== null && typeof p.cena !== 'number') g.akcijskaCena = 'Prvo unesite redovnu cenu.';
    if (!p.kategorija) g.kategorija = 'Izaberite kategoriju.';
    setGreske(g);
    if (Object.keys(g).length) { toast('Proverite označena polja.', 'greska'); return; }
    const gotov: Proizvod = { ...p, id: postojeci ? p.id : jedinstvenId(p.naziv, shop), detalji: p.detalji.filter((d) => d.naziv.trim() || d.vrednost.trim()) };
    izmeni<ShopFajl>('shop', (d) => {
      const i = d.proizvodi.findIndex((x) => x.id === postojeci?.id);
      if (i >= 0) d.proizvodi[i] = gotov; else d.proizvodi.unshift(gotov);
    });
    toast(postojeci ? 'Izmene su sačuvane u nacrtu. Kliknite „Objavi” da idu na sajt.' : 'Proizvod je dodat u nacrt. Kliknite „Objavi” da ide na sajt.');
    navigate('/proizvodi');
  };

  const broj = (v: string) => (v.trim() === '' ? null : Number(v.replace(/\./g, '').replace(',', '.')));

  return (
    <>
      <PageHead
        title={postojeci ? p.naziv || 'Proizvod' : 'Novi proizvod'}
        desc={postojeci ? <>Adresa na sajtu: <code>/shop/{p.id}/</code></> : 'Popunite polja i kliknite „Sačuvaj”. Proizvod ide na sajt kad objavite izmene.'}
        actions={<>
          <Btn onClick={() => navigate('/proizvodi')}>Otkaži</Btn>
          <Btn variant="primary" onClick={sacuvaj} disabled={!promenjeno && !!postojeci}>Sačuvaj</Btn>
        </>}
      />
      <div class="a-form-grid">
        <div class="a-form-main">
          <Card title="Osnovno">
            <Field label="Naziv" required error={greske.naziv}>
              {(fid) => <Input id={fid} value={p.naziv} onValue={(v) => set({ naziv: v })} maxLength={80} placeholder="npr. Šolja МЛИН, tirkizna" />}
            </Field>
            <Field label="Kratak opis" hint={`Na kartici u Shop-u. ${p.opis.length}/160`}>
              {(fid) => <TextArea id={fid} rows={2} value={p.opis} onValue={(v) => set({ opis: v })} maxLength={160} />}
            </Field>
            <Field label="Detaljan opis" hint="Na strani proizvoda. Prazan red pravi novi pasus.">
              {(fid) => <TextArea id={fid} rows={6} value={p.opisDugi} onValue={(v) => set({ opisDugi: v })} />}
            </Field>
          </Card>

          <Card title="Fotografije" actions={<Btn size="sm" onClick={() => setBirac(true)}>Dodaj ili izaberi</Btn>}>
            {p.slike.length === 0 ? (
              <Empty title="Nema fotografija."><p>Prva fotografija je glavna i prikazuje se na kartici.</p></Empty>
            ) : (
              <ul class="a-photo-list" role="list">
                {p.slike.map((sid, i) => (
                  <li>
                    <Thumb id={sid} />
                    {i === 0 && <span class="a-badge a-badge--ok a-photo-list__main">Glavna</span>}
                    <div class="a-photo-list__actions">
                      <button type="button" class="a-icon-btn" aria-label="Pomeri levo" disabled={i === 0} onClick={() => set({ slike: pomeri(p.slike, i, -1) })}>←</button>
                      <button type="button" class="a-icon-btn" aria-label="Pomeri desno" disabled={i === p.slike.length - 1} onClick={() => set({ slike: pomeri(p.slike, i, 1) })}>→</button>
                      <button type="button" class="a-icon-btn" aria-label="Ukloni sa proizvoda" onClick={() => set({ slike: p.slike.filter((x) => x !== sid) })}>×</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Veličine, boje i detalji">
            <Field label="Veličine" hint="Enter ili zarez dodaje. Ostavite prazno ako nema veličina.">
              {(fid) => <Chips id={fid} values={p.velicine} onChange={(v) => set({ velicine: v })} presets={PRESET_VELICINE} placeholder="npr. M" />}
            </Field>
            <Field label="Boje">
              {(fid) => <Chips id={fid} values={p.boje} onChange={(v) => set({ boje: v })} presets={PRESET_BOJE} placeholder="npr. tirkizna" />}
            </Field>
            <div class="a-field">
              <p class="a-label">Detalji</p>
              {p.detalji.map((d, i) => (
                <div class="a-kv">
                  <Input aria-label="Naziv detalja" placeholder="npr. Materijal" value={d.naziv} onValue={(v) => set({ detalji: p.detalji.map((x, j) => (j === i ? { ...x, naziv: v } : x)) })} />
                  <Input aria-label="Vrednost" placeholder="npr. Keramika" value={d.vrednost} onValue={(v) => set({ detalji: p.detalji.map((x, j) => (j === i ? { ...x, vrednost: v } : x)) })} />
                  <button type="button" class="a-icon-btn" aria-label="Ukloni detalj" onClick={() => set({ detalji: p.detalji.filter((_, j) => j !== i) })}>×</button>
                </div>
              ))}
              <div class="a-chips__presets">
                <Btn size="sm" onClick={() => set({ detalji: [...p.detalji, { naziv: '', vrednost: '' }] })}>+ Dodaj detalj</Btn>
                {PRESET_DETALJI.filter((n) => !p.detalji.some((d) => d.naziv === n)).map((n) => (
                  <button type="button" class="a-preset" onClick={() => set({ detalji: [...p.detalji, { naziv: n, vrednost: '' }] })}>+ {n}</button>
                ))}
              </div>
            </div>
          </Card>
        </div>

        <aside class="a-form-side">
          <Card title="Prikaz">
            <Toggle checked={p.objavljeno} onChange={(v) => set({ objavljeno: v })} label="Vidljiv na sajtu" hint="Isključite da sakrijete proizvod bez brisanja." />
            <Toggle checked={p.istaknuto} onChange={(v) => set({ istaknuto: v })} label="Istaknut na početnoj" hint="Početna prikazuje prva 4 istaknuta." />
            <Toggle checked={p.limitirano} onChange={(v) => set({ limitirano: v })} label="Limitirano / sezonsko" hint="Dobija tirkizni pečat i filter „Limitirano”." />
            {p.limitirano && (
              <Field label="Natpis na pečatu">
                {(fid) => <Input id={fid} value={p.sezona} onValue={(v) => set({ sezona: v })} placeholder="npr. Novogodišnja kolekcija" maxLength={30} />}
              </Field>
            )}
          </Card>

          <Card title="Cena">
            <Field label="Cena (RSD)" error={greske.cena} hint="Prazno = cena se na sajtu ne prikazuje.">
              {(fid) => <Input id={fid} inputMode="numeric" value={p.cena ?? ''} onValue={(v) => set({ cena: broj(v) })} placeholder="npr. 1200" />}
            </Field>
            <Field label="Cena važi za" hint="Opciono, npr. 250 g, 100 g ili šolja sa tacnom. Na sajtu: 1.900 RSD / 250 g.">
              {(fid) => <Input id={fid} value={p.cenaZa ?? ''} onValue={(v) => set({ cenaZa: v })} placeholder="npr. 250 g" maxLength={30} />}
            </Field>
            <Field label="Akcijska cena (RSD)" error={greske.akcijskaCena} hint="Opciono. Stara cena se prikazuje precrtana.">
              {(fid) => <Input id={fid} inputMode="numeric" value={p.akcijskaCena ?? ''} onValue={(v) => set({ akcijskaCena: broj(v) })} />}
            </Field>
            <p class="a-preview-price">
              Na sajtu: {p.akcijskaCena != null && typeof p.cena === 'number' ? <><s>{dinari(p.cena)}</s> <strong>{dinari(p.akcijskaCena)}</strong></> : <strong>{dinari(p.cena) || 'bez cene'}</strong>}
              {p.cenaZa && typeof p.cena === 'number' && <> / {p.cenaZa}</>}
            </p>
          </Card>

          <Card title="Kategorija i zalihe">
            <Field label="Kategorija" required error={greske.kategorija}>
              {(fid) => <Select id={fid} value={p.kategorija} onValue={(v) => set({ kategorija: v })} options={[{ value: '', label: 'Izaberite' }, ...shop.kategorije.map((k) => ({ value: k.id, label: k.naziv }))]} />}
            </Field>
            <div class="a-inline-add">
              <label class="a-sr" for="nova-kat">Nova kategorija</label>
              <Input id="nova-kat" placeholder="Nova kategorija" value={novaKat} onValue={setNovaKat} />
              <Btn size="sm" disabled={!novaKat.trim()} onClick={() => {
                const kid = slug(novaKat);
                if (!shop.kategorije.some((k) => k.id === kid)) izmeni<ShopFajl>('shop', (d) => { d.kategorije.push({ id: kid, naziv: novaKat.trim() }); });
                set({ kategorija: kid });
                setNovaKat('');
              }}>Dodaj</Btn>
            </div>
            <Field label="Dostupnost" hint="Prikazuje se kao oznaka na kartici i strani proizvoda.">
              {(fid) => <Select id={fid} value={p.dostupnost} onValue={(v) => set({ dostupnost: v })} options={DOSTUPNOST.map((d) => ({ value: d.id, label: d.naziv }))} />}
            </Field>
            <Field label="Zaliha (komada)" hint="Samo za vas, ne prikazuje se na sajtu.">
              {(fid) => <Input id={fid} inputMode="numeric" value={p.zaliha ?? ''} onValue={(v) => set({ zaliha: broj(v) })} />}
            </Field>
            <Field label="Šifra (SKU)" hint="Opciono, za vašu evidenciju.">
              {(fid) => <Input id={fid} value={p.sku} onValue={(v) => set({ sku: v })} />}
            </Field>
          </Card>
        </aside>
      </div>
      <div class="a-sticky-actions">
        <Btn onClick={() => navigate('/proizvodi')}>Otkaži</Btn>
        <Btn variant="primary" onClick={sacuvaj} disabled={!promenjeno && !!postojeci}>Sačuvaj</Btn>
      </div>
      {birac && (
        <BiracSlika naslov="Fotografije proizvoda" kategorija="proizvod" izabrane={p.slike} vise
          onIzaberi={(ids) => set({ slike: ids })} onClose={() => setBirac(false)} />
      )}
    </>
  );
}
