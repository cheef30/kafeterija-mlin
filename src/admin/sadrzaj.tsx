import { useState } from 'preact/hooks';
import { LOKACIJE, slug, type ShopFajl, type SlikeFajl } from '../lib/model';
import { izmeni, podaci, toast, useStore } from './store';
import { BiracSlika } from './slike';
import { Btn, Card, Confirm, Empty, Field, Input, PageHead, Select, TextArea, Thumb, Toggle, pomeri } from './ui';
import { navigate } from './router';
import { NalogKartice } from './nalog';

/* ================= MENI ================= */
interface Stavka { naziv: string; opis: string; cena: number | string | null; }
interface Kategorija { naziv: string; napomena?: string; stavke: Stavka[]; }
interface MeniFajl { lokacija: string; _napomena?: string; kategorije: Kategorija[]; }

export function MeniStrana({ lok }: { lok: string }) {
  useStore();
  const l = LOKACIJE.find((x) => x.id === lok) ?? LOKACIJE[0];
  const kljuc = `meni-${l.id}`;
  const meni = podaci<MeniFajl>(kljuc);
  const [brisiKat, setBrisiKat] = useState<number | null>(null);
  const [q, setQ] = useState('');
  if (!meni) return null;
  const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'dj');
  const trazi = norm(q.trim());
  const pogodak = (s: Stavka) => !trazi || norm(`${s.naziv} ${s.opis}`).includes(trazi);
  const pogodaka = trazi ? meni.kategorije.reduce((a, k) => a + k.stavke.filter(pogodak).length, 0) : 0;
  const set = (fn: (d: MeniFajl) => void) => izmeni<MeniFajl>(kljuc, fn);
  const broj = (v: string) => (v.trim() === '' ? null : Number(v.replace(/\./g, '').replace(',', '.')));
  const stavki = meni.kategorije.reduce((a, k) => a + k.stavke.length, 0);
  const saCenom = meni.kategorije.reduce((a, k) => a + k.stavke.filter((s) => typeof s.cena === 'number').length, 0);
  const jelovnik = (podaci<SlikeFajl>('slike')?.slike ?? []).filter((s) => s.kategorija === 'meni-jelovnik' && s.lokacija === l.id).length;

  return (
    <>
      <PageHead title={`Meni: ${l.naziv}`} desc={<>Stavki: {stavki} · sa cenom: {saCenom}. Stavka bez cene se na sajtu prikazuje bez cene.</>}
        actions={<a class="a-btn a-btn--ghost" href={`../meni/#${l.id}`} target="_blank" rel="noopener">Pogledaj na sajtu</a>} />
      <nav class="a-subtabs" aria-label="Lokacija">
        {LOKACIJE.map((x) => <a href={`#/meni/${x.id}`} aria-current={x.id === l.id ? 'page' : undefined}>{x.naziv}</a>)}
      </nav>
      <p class="a-hint">Fotografije jelovnika za ovu lokaciju: {jelovnik}. <a href="#/slike">Dodajte ih u Slike</a>, kategorija „Meni: jelovnik”, lokacija {l.naziv}.</p>
      <div class="a-search-sticky">
        <label class="a-sr" for="meni-q">Pronađi stavku</label>
        <Input id="meni-q" type="search" placeholder="Pronađi stavku, npr. cappuccino" value={q} onValue={setQ} />
        {trazi && <p class="a-hint" role="status">{pogodaka ? `Pronađeno: ${pogodaka}` : 'Nema stavke sa tim nazivom.'}</p>}
      </div>

      {meni.kategorije.map((k, ki) => (trazi && !k.stavke.some(pogodak)) ? null : (
        <Card id={`kat-${ki}`} actions={
          <div class="a-btn-row">
            <button type="button" class="a-icon-btn" aria-label="Kategoriju gore" disabled={ki === 0} onClick={() => set((d) => { d.kategorije = pomeri(d.kategorije, ki, -1); })}>↑</button>
            <button type="button" class="a-icon-btn" aria-label="Kategoriju dole" disabled={ki === meni.kategorije.length - 1} onClick={() => set((d) => { d.kategorije = pomeri(d.kategorije, ki, 1); })}>↓</button>
            <Btn size="sm" variant="ghost" onClick={() => setBrisiKat(ki)}>Obriši kategoriju</Btn>
          </div>
        }>
          <div class="a-row-2">
            <Field label="Naziv kategorije">{(fid) => <Input id={fid} value={k.naziv} onValue={(v) => set((d) => { d.kategorije[ki].naziv = v; })} />}</Field>
            <Field label="Napomena" hint="Opciono, npr. „Subotom do 15h”.">{(fid) => <Input id={fid} value={k.napomena ?? ''} onValue={(v) => set((d) => { d.kategorije[ki].napomena = v || undefined; })} />}</Field>
          </div>
          {k.stavke.length === 0 ? <p class="a-muted">Nema stavki. Kategorija bez stavki se ne prikazuje na sajtu.</p> : (
            <div class="a-table-wrap">
              <table class="a-table a-table--edit">
                <thead><tr><th scope="col">Naziv</th><th scope="col">Opis</th><th scope="col">Cena (RSD)</th><th scope="col"><span class="a-sr">Akcije</span></th></tr></thead>
                <tbody>
                  {k.stavke.map((s, si) => !pogodak(s) ? null : (
                    <tr>
                      <td><Input aria-label="Naziv stavke" value={s.naziv} onValue={(v) => set((d) => { d.kategorije[ki].stavke[si].naziv = v; })} /></td>
                      <td><Input aria-label="Opis stavke" value={s.opis} onValue={(v) => set((d) => { d.kategorije[ki].stavke[si].opis = v; })} /></td>
                      <td class="a-col-price"><Input aria-label="Cena" inputMode="numeric" value={typeof s.cena === 'number' ? s.cena : ''} placeholder="bez cene" onValue={(v) => set((d) => { d.kategorije[ki].stavke[si].cena = broj(v); })} /></td>
                      <td class="a-nowrap">
                        <button type="button" class="a-icon-btn" aria-label="Gore" disabled={si === 0} onClick={() => set((d) => { d.kategorije[ki].stavke = pomeri(d.kategorije[ki].stavke, si, -1); })}>↑</button>
                        <button type="button" class="a-icon-btn" aria-label="Dole" disabled={si === k.stavke.length - 1} onClick={() => set((d) => { d.kategorije[ki].stavke = pomeri(d.kategorije[ki].stavke, si, 1); })}>↓</button>
                        <button type="button" class="a-icon-btn" aria-label={`Obriši ${s.naziv}`} onClick={() => set((d) => { d.kategorije[ki].stavke.splice(si, 1); })}>×</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Btn size="sm" onClick={() => set((d) => { d.kategorije[ki].stavke.push({ naziv: '', opis: '', cena: null }); })}>+ Dodaj stavku</Btn>
        </Card>
      ))}
      <Btn onClick={() => set((d) => { d.kategorije.push({ naziv: 'Nova kategorija', stavke: [] }); })}>+ Dodaj kategoriju</Btn>
      {brisiKat !== null && (
        <Confirm title="Obrisati kategoriju?" text={<p>„{meni.kategorije[brisiKat]?.naziv}” i sve njene stavke ({meni.kategorije[brisiKat]?.stavke.length}) biće uklonjeni.</p>}
          confirmLabel="Obriši kategoriju" onCancel={() => setBrisiKat(null)}
          onConfirm={() => { set((d) => { d.kategorije.splice(brisiKat, 1); }); setBrisiKat(null); }} />
      )}
    </>
  );
}

/* ================= LOKACIJE ================= */
export function LokacijeStrana() {
  useStore();
  const lok = podaci<any[]>('lokacije');
  const slike = podaci<SlikeFajl>('slike')?.slike ?? [];
  if (!lok) return null;
  const set = (i: number, patch: Record<string, unknown>) => izmeni<any[]>('lokacije', (d) => { Object.assign(d[i], patch); });
  const tekst = (v: unknown) => (typeof v === 'string' && v.startsWith('TODO') ? '' : (v as string) ?? '');
  return (
    <>
      <PageHead title="Lokacije" desc="Radno vreme, opis i oznaka za svaku od tri lokacije. Adrese su na sajtu i u Google podacima." />
      {lok.map((l, i) => {
        const foto = slike.find((s) => s.kategorija === 'lokacija' && s.lokacija === l.id);
        return (
          <Card title={l.naziv}>
            <div class="a-loc">
              <div class="a-loc__img">
                {foto ? <Thumb id={foto.id} fokus={foto.fokus} /> : <span class="a-noimg">Nema fotografije</span>}
                <a class="a-hint" href="#/slike">Promeni u Slikama (kategorija „Fotografija lokacije”)</a>
              </div>
              <div class="a-loc__fields">
                <Field label="Radno vreme" hint="Kako piše na sajtu; svaki dan ili grupu dana u novi red, npr. „Ponedeljak-petak: 08:00-22:00”. Prazno = ne prikazuje se.">
                  {(fid) => <TextArea id={fid} rows={3} value={tekst(l.radnoVreme)} onValue={(v) => set(i, { radnoVreme: v.trim() ? v : 'TODO' })} />}
                </Field>
                <Field label="Radno vreme za Google (opciono)" hint="Format: Mo-Fr 07:30-22:00, Sa-Su 09:00-22:00. Odvojite zarezom.">
                  {(fid) => <Input id={fid} value={Array.isArray(l.openingHoursSchema) ? l.openingHoursSchema.join(', ') : tekst(l.openingHoursSchema)}
                    onValue={(v) => set(i, { openingHoursSchema: v.trim() ? v.split(',').map((x) => x.trim()).filter(Boolean) : 'TODO' })} />}
                </Field>
                <div class="a-row-2">
                  <Field label="Adresa">{(fid) => <Input id={fid} value={l.adresa} onValue={(v) => set(i, { adresa: v })} />}</Field>
                  <Field label="Oznaka na kartici" hint="npr. TO GO, Subotom brunch">{(fid) => <Input id={fid} value={l.oznaka} onValue={(v) => set(i, { oznaka: v })} maxLength={24} />}</Field>
                </div>
                <Field label="Opis" hint="Jedna do dve rečenice o karakteru lokacije.">
                  {(fid) => <TextArea id={fid} rows={2} value={l.opis} onValue={(v) => set(i, { opis: v })} maxLength={180} />}
                </Field>
                <Field label="Link ka Google recenzijama (opciono)">
                  {(fid) => <Input id={fid} type="url" value={tekst(l.googleRecenzijeUrl)} onValue={(v) => set(i, { googleRecenzijeUrl: v || 'TODO' })} placeholder="https://g.page/..." />}
                </Field>
              </div>
            </div>
          </Card>
        );
      })}
    </>
  );
}

/* ================= NOVOSTI I IZDVAJAMO ================= */
interface Novost { datum: string; naslov: string; tekst: string; slika: string | null; link?: string; }

function linkOpcije() {
  const shop = podaci<ShopFajl>('shop');
  return [
    { value: '', label: 'Bez linka' },
    ...LOKACIJE.map((l) => ({ value: `meni#${l.id}`, label: `Meni: ${l.naziv}` })),
    { value: 'shop/', label: 'Mlin Shop' },
    ...(shop?.proizvodi ?? []).filter((p) => p.objavljeno).map((p) => ({ value: `shop/${p.id}/`, label: `Proizvod: ${p.naziv}` })),
    { value: '#espresso-bike', label: 'Espresso Bike (početna)' },
  ];
}

const saTrenutnim = (opts: { value: string; label: string }[], v?: string) =>
  v && !opts.some((o) => o.value === v) ? [...opts, { value: v, label: `Postojeći link: ${v}` }] : opts;

export function NovostiStrana() {
  useStore();
  const novosti = podaci<Novost[]>('novosti');
  const izdv = podaci<any[]>('izdvajamo');
  const [birac, setBirac] = useState<{ tip: 'n' | 'i'; i: number } | null>(null);
  const [brisi, setBrisi] = useState<number | null>(null);
  if (!novosti || !izdv) return null;
  const setN = (i: number, patch: Partial<Novost>) => izmeni<Novost[]>('novosti', (d) => { Object.assign(d[i], patch); });
  const setI = (i: number, patch: Record<string, unknown>) => izmeni<any[]>('izdvajamo', (d) => { Object.assign(d[i], patch); });
  const opcije = linkOpcije();

  return (
    <>
      <PageHead title="Novosti i izdvajamo" desc="What's New prikazuje 3 najnovije novosti. Izdvajamo su dve velike kartice na početnoj."
        actions={<Btn variant="primary" onClick={() => izmeni<Novost[]>('novosti', (d) => { d.unshift({ datum: new Date().toLocaleDateString('sv-SE'), naslov: '', tekst: '', slika: null }); })}>Dodaj novost</Btn>} />

      <h2 class="a-section-title">Novosti</h2>
      {novosti.length === 0 && <Empty title="Nema novosti. Sekcija se ne prikazuje na sajtu." />}
      {novosti.map((n, i) => (
        <Card actions={<Btn size="sm" variant="ghost" onClick={() => setBrisi(i)}>Obriši</Btn>}>
          <div class="a-loc">
            <div class="a-loc__img">
              {n.slika ? <Thumb id={n.slika} /> : <span class="a-noimg">Bez slike</span>}
              <div class="a-btn-row">
                <Btn size="sm" onClick={() => setBirac({ tip: 'n', i })}>{n.slika ? 'Promeni sliku' : 'Izaberi sliku'}</Btn>
                {n.slika && <Btn size="sm" variant="ghost" onClick={() => setN(i, { slika: null })}>Ukloni</Btn>}
              </div>
            </div>
            <div class="a-loc__fields">
              <div class="a-row-2">
                <Field label="Naslov" required error={!n.naslov.trim() ? 'Unesite naslov.' : undefined}>{(fid) => <Input id={fid} value={n.naslov} onValue={(v) => setN(i, { naslov: v })} maxLength={70} />}</Field>
                <Field label="Datum">{(fid) => <Input id={fid} type="date" value={n.datum} onValue={(v) => setN(i, { datum: v })} />}</Field>
              </div>
              <Field label="Tekst" hint="Jedna do dve rečenice.">{(fid) => <TextArea id={fid} rows={2} value={n.tekst} onValue={(v) => setN(i, { tekst: v })} maxLength={220} />}</Field>
              <Field label="Vodi na">{(fid) => <Select id={fid} value={n.link ?? ''} onValue={(v) => setN(i, { link: v || undefined })} options={saTrenutnim(opcije, n.link)} />}</Field>
            </div>
          </div>
        </Card>
      ))}

      <h2 class="a-section-title">Izdvajamo</h2>
      {izdv.map((f, i) => (
        <Card title={`Kartica ${i + 1}${i === 0 ? ' (velika)' : ''}`}>
          <div class="a-loc">
            <div class="a-loc__img">
              {f.slika ? <Thumb id={f.slika} /> : <span class="a-noimg">Bez slike</span>}
              <Btn size="sm" onClick={() => setBirac({ tip: 'i', i })}>Promeni sliku</Btn>
            </div>
            <div class="a-loc__fields">
              <div class="a-row-2">
                <Field label="Naslov">{(fid) => <Input id={fid} value={f.naslov} onValue={(v) => setI(i, { naslov: v })} />}</Field>
                <Field label="Nadnaslov" hint="Mala oznaka iznad naslova.">{(fid) => <Input id={fid} value={f.podnaslov} onValue={(v) => setI(i, { podnaslov: v })} />}</Field>
              </div>
              <Field label="Tekst">{(fid) => <TextArea id={fid} rows={2} value={f.tekst} onValue={(v) => setI(i, { tekst: v })} />}</Field>
              <div class="a-row-2">
                <Field label="Vodi na">{(fid) => <Select id={fid} value={f.link} onValue={(v) => setI(i, { link: v })} options={saTrenutnim([...opcije.filter((o) => o.value), { value: '#kafe', label: 'Coffee shop (početna)' }], f.link)} />}</Field>
                <Field label="Tekst linka">{(fid) => <Input id={fid} value={f.linkTekst} onValue={(v) => setI(i, { linkTekst: v })} />}</Field>
              </div>
            </div>
          </div>
        </Card>
      ))}

      {birac && (
        <BiracSlika
          naslov={birac.tip === 'n' ? 'Slika novosti' : 'Slika za Izdvajamo'}
          kategorija={birac.tip === 'n' ? 'novost' : 'izdvajamo'}
          izabrane={[birac.tip === 'n' ? novosti[birac.i].slika : izdv[birac.i].slika].filter(Boolean) as string[]}
          vise={false}
          onIzaberi={(ids) => ids[0] && (birac.tip === 'n' ? setN(birac.i, { slika: ids[0] }) : setI(birac.i, { slika: ids[0] }))}
          onClose={() => setBirac(null)}
        />
      )}
      {brisi !== null && (
        <Confirm title="Obrisati novost?" text={<p>„{novosti[brisi]?.naslov || 'Bez naslova'}” biće uklonjena.</p>} confirmLabel="Obriši novost"
          onCancel={() => setBrisi(null)} onConfirm={() => { izmeni<Novost[]>('novosti', (d) => { d.splice(brisi, 1); }); setBrisi(null); }} />
      )}
    </>
  );
}

/* ================= PODEŠAVANJA ================= */
export function PodesavanjaStrana({ onOdjava, korisnik }: { onOdjava: () => void; korisnik: string }) {
  useStore();
  const k = podaci<any>('kontakt');
  const shop = podaci<ShopFajl>('shop');
  const [nova, setNova] = useState('');
  if (!k || !shop) return null;
  const set = (patch: Record<string, unknown>) => izmeni<any>('kontakt', (d) => { Object.assign(d, patch); });
  const tekst = (v: unknown) => (typeof v === 'string' && v.startsWith('TODO') ? '' : (v as string) ?? '');
  const koristi = (id: string) => shop.proizvodi.filter((p) => p.kategorija === id).length;
  return (
    <>
      <PageHead title="Podešavanja" />
      <Card title="Kontakt">
        <div class="a-row-2">
          <Field label="Mejl">{(fid) => <Input id={fid} type="email" value={k.mejl} onValue={(v) => set({ mejl: v })} />}</Field>
          <Field label="Telefon" hint="Kako se prikazuje, npr. 063 11 111 64.">{(fid) => <Input id={fid} type="tel" value={k.telefon}
            onValue={(v) => set({ telefon: v, telefonLink: `+381${v.replace(/\D/g, '').replace(/^0/, '')}` })} />}</Field>
        </div>
        <Field label="Instagram" hint="Samo naziv naloga, bez @ (npr. mlinkafeterija). Tada se pojavljuju link u futeru i dugme „Piši nam na Instagramu”.">
          {(fid) => <Input id={fid} value={tekst(k.instagram)} onValue={(v) => set({ instagram: v.replace(/^@/, '').trim() || 'TODO' })} placeholder="mlinkafeterija" />}
        </Field>
        <Toggle checked={!!k.whatsapp} onChange={(v) => set({ whatsapp: v })} label="Ovaj broj ima WhatsApp"
          hint="Uključite samo ako se na ovaj broj odgovara na WhatsApp-u. Tada se u Shop-u i kod Espresso Bike pojavi dugme WhatsApp sa već upisanom porukom." />
        <Toggle checked={!!k.viber} onChange={(v) => set({ viber: v })} label="Ovaj broj ima Viber"
          hint="Uključite samo ako se na ovaj broj odgovara na Viber-u. Tada se na strani proizvoda pojavi dugme Viber." />
      </Card>
      <Card title="Kategorije proizvoda">
        <ul class="a-list a-list--rows">
          {shop.kategorije.map((kat, i) => (
            <li>
              <Input aria-label="Naziv kategorije" value={kat.naziv} onValue={(v) => izmeni<ShopFajl>('shop', (d) => { d.kategorije[i].naziv = v; })} />
              <span class="a-muted a-nowrap">{koristi(kat.id)} proizvoda</span>
              <Btn size="sm" variant="ghost" disabled={koristi(kat.id) > 0} title={koristi(kat.id) ? 'Prvo premestite proizvode u drugu kategoriju' : undefined}
                onClick={() => izmeni<ShopFajl>('shop', (d) => { d.kategorije.splice(i, 1); })}>Obriši</Btn>
            </li>
          ))}
        </ul>
        <div class="a-inline-add">
          <label class="a-sr" for="nk">Nova kategorija</label>
          <Input id="nk" placeholder="Nova kategorija, npr. Kafa u zrnu" value={nova} onValue={setNova} />
          <Btn size="sm" disabled={!nova.trim()} onClick={() => {
            const id = slug(nova);
            if (shop.kategorije.some((x) => x.id === id)) { toast('Ta kategorija već postoji.', 'greska'); return; }
            izmeni<ShopFajl>('shop', (d) => { d.kategorije.push({ id, naziv: nova.trim() }); });
            setNova('');
          }}>Dodaj kategoriju</Btn>
        </div>
      </Card>
      <NalogKartice onOdjava={onOdjava} />
    </>
  );
}
