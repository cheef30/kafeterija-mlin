import { useMemo, useRef, useState } from 'preact/hooks';
import { KATEGORIJE, LOKACIJE, kategorija, slug, type KategorijaSlike, type LokacijaId, type Slika, type SlikeFajl } from '../lib/model';
import { obradi } from './image';
import { dodajSliku, izmeni, jeNova, obrisiSliku, podaci, toast, upotrebaSlike, useStore } from './store';
import { Btn, Confirm, Empty, Field, Input, Modal, PageHead, Select, TextArea, Thumb } from './ui';

const lokNaziv = (id: string) => LOKACIJE.find((l) => l.id === id)?.naziv ?? '';
const danas = () => new Date().toLocaleDateString('sv-SE'); // YYYY-MM-DD po lokalnom vremenu (ne UTC)

/* ---------- Otpremanje ---------- */
export interface Napredak { ime: string; p: number; greska?: string; }

export async function otpremi(
  files: File[],
  opts: { kategorija: KategorijaSlike; lokacija: LokacijaId | '' },
  onNapredak: (n: Napredak[]) => void
): Promise<string[]> {
  const stanje: Napredak[] = files.map((f) => ({ ime: f.name, p: 0 }));
  onNapredak([...stanje]);
  const ids: string[] = [];
  const postojeci = new Set(podaci<SlikeFajl>('slike').slike.map((s) => s.id));
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    const osnova = slug(f.name.replace(/\.[^.]+$/, '')) || 'slika';
    let id = `${osnova}-${Math.random().toString(36).slice(2, 6)}`;
    while (postojeci.has(id)) id = `${osnova}-${Math.random().toString(36).slice(2, 6)}`;
    postojeci.add(id);
    try {
      const r = await obradi(f, id, (p) => { stanje[i].p = p; onNapredak([...stanje]); });
      const naslov = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\b(IMG|DSC|PXL|\d{6,})\b/gi, '').trim();
      const s: Slika = {
        id,
        naslov: naslov.length > 2 ? naslov[0].toUpperCase() + naslov.slice(1) : 'Nova fotografija',
        alt: '',
        kategorija: opts.kategorija,
        lokacija: opts.lokacija,
        fokus: '50% 50%',
        w: r.w, h: r.h, sirine: r.sirine, formati: r.formati, bg: r.bg,
        dodato: danas(),
      };
      dodajSliku(s, r.fajlovi, r.pregled);
      ids.push(id);
      stanje[i].p = 1;
    } catch (e: any) {
      stanje[i].greska = e?.message || 'Greška pri obradi.';
    }
    onNapredak([...stanje]);
  }
  return ids;
}

function UploadZone({ kategorija: kat, lokacija, onGotovo, compact }: { kategorija: KategorijaSlike; lokacija: LokacijaId | ''; onGotovo: (ids: string[]) => void; compact?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [nap, setNap] = useState<Napredak[]>([]);
  const [drag, setDrag] = useState(false);
  const radi = nap.some((n) => n.p < 1 && !n.greska);
  const kreni = async (list: FileList | null) => {
    const files = [...(list ?? [])].filter((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name));
    if (!files.length) return;
    const ids = await otpremi(files, { kategorija: kat, lokacija }, setNap);
    const greske = files.length - ids.length;
    if (ids.length) toast(ids.length === 1 ? 'Slika je dodata. Dopunite opis i objavite.' : `Dodato slika: ${ids.length}. Dopunite opise i objavite.`);
    if (greske) toast('Neke slike nisu dodate. Pogledajte poruku ispod.', 'greska');
    onGotovo(ids);
    setTimeout(() => setNap((n) => n.filter((x) => x.greska)), 1500);
  };
  return (
    <div
      class={`a-drop ${drag ? 'is-drag' : ''} ${compact ? 'a-drop--compact' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); kreni(e.dataTransfer?.files ?? null); }}
    >
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { kreni((e.target as HTMLInputElement).files); (e.target as HTMLInputElement).value = ''; }} />
      <div class="a-drop__text">
        <strong>Prevucite fotografije ovde</strong>
        <span>ili</span>
        <Btn variant="primary" onClick={() => input.current?.click()} disabled={radi}>Izaberite sa uređaja</Btn>
      </div>
      <p class="a-hint">
        Ide u: <strong>{kategorija(kat).naziv}</strong>{lokacija ? <> · <strong>{lokNaziv(lokacija)}</strong></> : null}. JPG, PNG ili WebP, najbolje širine 1600 px ili više. Slika se automatski smanjuje i čisti od GPS podataka.
      </p>
      {nap.length > 0 && (
        <ul class="a-progress-list" aria-live="polite">
          {nap.map((n) => (
            <li class={n.greska ? 'is-error' : ''}>
              <span class="a-progress-list__name">{n.ime}</span>
              {n.greska ? <span class="a-error">{n.greska}</span> : <progress max={1} value={n.p} aria-label={`Obrada ${n.ime}`} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------- Status slike na sajtu ---------- */
export function statusSlike(s: Slika, sve: Slika[]): { naSajtu: boolean; tekst: string; mesto: number; od: number } {
  const k = kategorija(s.kategorija);
  const grupa = sve.filter((x) => x.kategorija === s.kategorija && (k.lokacija === 'obavezna' ? x.lokacija === s.lokacija : true));
  const mesto = grupa.findIndex((x) => x.id === s.id) + 1;
  if (k.prikazuje === 0) {
    const u = upotrebaSlike(s.id);
    return { naSajtu: u.length > 0, tekst: u.length ? 'U upotrebi' : 'Nije dodeljena', mesto, od: grupa.length };
  }
  const na = k.prikazuje === null || mesto <= k.prikazuje;
  return { naSajtu: na, tekst: na ? 'Na sajtu' : 'Ne prikazuje se', mesto, od: grupa.length };
}

/* ---------- Biblioteka ---------- */
export function SlikeStrana() {
  const st = useStore();
  const sve = podaci<SlikeFajl>('slike')?.slike ?? [];
  const [kat, setKat] = useState<'sve' | KategorijaSlike>('sve');
  const [lok, setLok] = useState<'' | LokacijaId>('');
  const [q, setQ] = useState('');
  const [otvorena, setOtvorena] = useState<string | null>(null);
  const [upload, setUpload] = useState(false);

  const filtrirane = useMemo(() => sve.filter((s) =>
    (kat === 'sve' || s.kategorija === kat) && (!lok || s.lokacija === lok) &&
    (!q || `${s.naslov} ${s.alt}`.toLowerCase().includes(q.toLowerCase()))
  ), [sve, kat, lok, q]);

  const brojPo = (k: string) => sve.filter((s) => s.kategorija === k).length;
  const katInfo = kat !== 'sve' ? kategorija(kat) : null;
  const uploadKat: KategorijaSlike = kat === 'sve' ? 'ostalo' : kat;
  const bezOpisa = sve.filter((s) => !s.alt.trim()).length;

  return (
    <>
      <PageHead
        title="Slike"
        desc="Svaka slika ima kategoriju koja određuje gde se pojavljuje na sajtu. Prva u redu ima prednost."
        actions={<Btn variant="primary" onClick={() => setUpload(!upload)} aria-expanded={upload}>{upload ? 'Zatvori otpremanje' : 'Dodaj slike'}</Btn>}
      />
      {upload && (
        <UploadZone kategorija={uploadKat} lokacija={lok} onGotovo={(ids) => { if (ids[0]) setOtvorena(ids[0]); setUpload(false); }} />
      )}
      {bezOpisa > 0 && (
        <p class="a-alert a-alert--warn">Slikama bez opisa: <strong>{bezOpisa}</strong>. Opis (alt) je obavezan pre objave: čitaju ga slabovidi posetioci i Google.</p>
      )}

      <div class="a-filters" role="tablist" aria-label="Kategorije slika">
        <button role="tab" aria-selected={kat === 'sve'} class="a-tab" onClick={() => setKat('sve')}>Sve <span class="a-count">{sve.length}</span></button>
        {KATEGORIJE.map((k) => (
          <button role="tab" aria-selected={kat === k.id} class="a-tab" onClick={() => setKat(k.id)}>
            {k.naziv} <span class="a-count">{brojPo(k.id)}</span>
          </button>
        ))}
      </div>
      <div class="a-toolbar">
        <div class="a-toolbar__group">
          <label class="a-sr" for="f-lok">Lokacija</label>
          <Select id="f-lok" value={lok} onValue={setLok} options={[{ value: '' as const, label: 'Sve lokacije' }, ...LOKACIJE.map((l) => ({ value: l.id, label: l.naziv }))]} />
          <label class="a-sr" for="f-q">Pretraga</label>
          <Input id="f-q" type="search" placeholder="Pretraži slike" value={q} onValue={setQ} />
        </div>
        {katInfo && <p class="a-hint a-toolbar__info"><strong>Gde se pojavljuje:</strong> {katInfo.gde}</p>}
      </div>

      {filtrirane.length === 0 ? (
        <Empty title="Nema slika u ovom prikazu.">
          <p>Dodajte prvu klikom na „Dodaj slike”{katInfo ? <> i ona će ići u <strong>{katInfo.naziv}</strong></> : null}.</p>
        </Empty>
      ) : (
        <ul class="a-grid" role="list">
          {filtrirane.map((s) => {
            const status = statusSlike(s, sve);
            return (
              <li>
                <button type="button" class="a-media" onClick={() => setOtvorena(s.id)} aria-label={`Uredi: ${s.naslov}`}>
                  <span class="a-media__img"><Thumb id={s.id} fokus={s.fokus} /></span>
                  <span class="a-media__body">
                    <span class="a-media__title">{s.naslov || 'Bez naslova'}</span>
                    <span class="a-media__meta">{kategorija(s.kategorija).naziv}{s.lokacija ? ` · ${lokNaziv(s.lokacija)}` : ''}</span>
                    <span class="a-badges">
                      {jeNova(s.id) && <span class="a-badge a-badge--new">Neobjavljeno</span>}
                      <span class={`a-badge ${status.naSajtu ? 'a-badge--ok' : ''}`}>{status.tekst}{status.od > 1 && kategorija(s.kategorija).prikazuje !== 0 ? ` · ${status.mesto}/${status.od}` : ''}</span>
                      {!s.alt.trim() && <span class="a-badge a-badge--warn">Bez opisa</span>}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {otvorena && <SlikaEditor id={otvorena} onClose={() => setOtvorena(null)} />}
      {st.ucitavanje && null}
    </>
  );
}

/* ---------- Uređivanje jedne slike ---------- */
function SlikaEditor({ id, onClose }: { id: string; onClose: () => void }) {
  useStore();
  const sve = podaci<SlikeFajl>('slike').slike;
  const s = sve.find((x) => x.id === id);
  const [brisanje, setBrisanje] = useState(false);
  if (!s) return null;
  const k = kategorija(s.kategorija);
  const status = statusSlike(s, sve);
  const upotreba = upotrebaSlike(s.id);
  const set = (patch: Partial<Slika>) => izmeni<SlikeFajl>('slike', (d) => { Object.assign(d.slike.find((x) => x.id === id)!, patch); });

  const grupaIdx = () => sve.map((x, i) => [x, i] as const).filter(([x]) => x.kategorija === s.kategorija && (k.lokacija !== 'obavezna' || x.lokacija === s.lokacija)).map(([, i]) => i);
  const premesti = (smer: -1 | 1 | 'prva') => izmeni<SlikeFajl>('slike', (d) => {
    const idx = grupaIdx();
    const moj = d.slike.findIndex((x) => x.id === id);
    const pos = idx.indexOf(moj);
    const cilj = smer === 'prva' ? idx[0] : idx[pos + smer];
    if (cilj === undefined || cilj === moj) return;
    const [el] = d.slike.splice(moj, 1);
    const novi = smer === 'prva' ? cilj : cilj;
    d.slike.splice(novi, 0, el);
  });

  const [fx, fy] = (s.fokus || '50% 50%').split(' ').map((v) => parseFloat(v));
  const postaviFokus = (e: MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = Math.round(((e.clientX - r.left) / r.width) * 100);
    const y = Math.round(((e.clientY - r.top) / r.height) * 100);
    set({ fokus: `${Math.min(100, Math.max(0, x))}% ${Math.min(100, Math.max(0, y))}%` });
  };

  return (
    <Modal title="Uređivanje slike" onClose={onClose} wide footer={<>
      <Btn variant="danger" onClick={() => setBrisanje(true)}>Obriši sliku</Btn>
      <span class="a-spacer" />
      <Btn variant="primary" onClick={onClose}>Gotovo</Btn>
    </>}>
      <div class="a-editor">
        <div class="a-editor__media">
          <div class="a-focus-wrap">
            <div class="a-focus" onClick={postaviFokus as any} role="presentation">
              <Thumb id={s.id} w={960} />
              <span class="a-focus__dot" style={{ left: `${fx}%`, top: `${fy}%` }} aria-hidden="true" />
            </div>
          </div>
          <p class="a-hint">Kliknite na najvažniji deo fotografije. Kad sajt mora da iseče sliku, taj deo ostaje u kadru.</p>
          <div class="a-crops" aria-label="Kako izgleda isečena">
            {[['1 / 1', 'Kvadrat'], ['16 / 9', 'Široko'], ['4 / 5', 'Uspravno']].map(([ar, n]) => (
              <figure><span style={{ aspectRatio: ar }}><Thumb id={s.id} fokus={s.fokus} /></span><figcaption>{n}</figcaption></figure>
            ))}
          </div>
          <p class="a-hint">{s.w} × {s.h} px · dodato {s.dodato}{jeNova(s.id) ? ' · još nije objavljena' : ''}</p>
        </div>
        <div class="a-editor__fields">
          <Field label="Naslov" hint="Za vas u biblioteci. U galeriji „Iz našeg menija” prikazuje se kao natpis na slici.">
            {(fid) => <Input id={fid} value={s.naslov} onValue={(v) => set({ naslov: v })} maxLength={60} />}
          </Field>
          <Field label="Opis slike (alt)" required error={!s.alt.trim() ? 'Opišite šta je na fotografiji, jednom rečenicom.' : undefined}
            hint="Npr. „Cappuccino sa latte artom u obliku medveda, pored kroasan”.">
            {(fid) => <TextArea id={fid} rows={3} value={s.alt} onValue={(v) => set({ alt: v })} maxLength={200} />}
          </Field>
          <Field label="Kategorija" hint={<><strong>Gde se pojavljuje:</strong> {k.gde}</>}>
            {(fid) => <Select id={fid} value={s.kategorija} onValue={(v) => set({ kategorija: v, ...(kategorija(v).lokacija === 'ne' ? { lokacija: '' } : {}) })}
              options={KATEGORIJE.map((x) => ({ value: x.id, label: x.naziv }))} />}
          </Field>
          {k.lokacija !== 'ne' && (
            <Field label="Lokacija" required={k.lokacija === 'obavezna'} error={k.lokacija === 'obavezna' && !s.lokacija ? 'Izaberite lokaciju za ovu kategoriju.' : undefined}>
              {(fid) => <Select id={fid} value={s.lokacija} onValue={(v) => set({ lokacija: v })}
                options={[{ value: '' as const, label: k.lokacija === 'obavezna' ? 'Izaberite lokaciju' : 'Sve lokacije' }, ...LOKACIJE.map((l) => ({ value: l.id, label: l.naziv }))]} />}
            </Field>
          )}
          <div class="a-order">
            <p class="a-label">Redosled</p>
            <p class={`a-status ${status.naSajtu ? 'is-ok' : ''}`}>
              {k.prikazuje === 0
                ? (upotreba.length ? 'Koristi se na sajtu.' : 'Još nije dodeljena nijednom proizvodu ili novosti.')
                : <>Mesto {status.mesto} od {status.od}. {status.naSajtu ? 'Prikazuje se na sajtu.' : `Sajt prikazuje ${k.prikazuje === 1 ? 'samo prvu' : `prvih ${k.prikazuje}`}, ova se ne vidi.`}</>}
            </p>
            {k.prikazuje !== 0 && status.od > 1 && (
              <div class="a-btn-row">
                <Btn size="sm" onClick={() => premesti('prva')} disabled={status.mesto === 1}>Postavi kao prvu</Btn>
                <Btn size="sm" onClick={() => premesti(-1)} disabled={status.mesto === 1} aria-label="Pomeri napred">↑ Napred</Btn>
                <Btn size="sm" onClick={() => premesti(1)} disabled={status.mesto === status.od} aria-label="Pomeri nazad">↓ Nazad</Btn>
              </div>
            )}
          </div>
          {upotreba.length > 0 && (
            <div>
              <p class="a-label">Koristi se u</p>
              <ul class="a-list">{upotreba.map((u) => <li>{u}</li>)}</ul>
            </div>
          )}
        </div>
      </div>
      {brisanje && (
        <Confirm
          title="Obrisati sliku?"
          text={<>
            <p>„{s.naslov}” biće uklonjena sa sajta posle objave.</p>
            {upotreba.length > 0 && <p class="a-alert a-alert--warn">Slika se koristi u: {upotreba.join('; ')}. Tamo će biti uklonjena.</p>}
          </>}
          confirmLabel="Obriši sliku"
          onCancel={() => setBrisanje(false)}
          onConfirm={() => { obrisiSliku(id); setBrisanje(false); onClose(); toast('Slika je obrisana iz nacrta.'); }}
        />
      )}
    </Modal>
  );
}

/* ---------- Birač slika (za proizvode, novosti, izdvajamo) ---------- */
export function BiracSlika({ naslov, kategorija: kat, izabrane, vise, onIzaberi, onClose }: {
  naslov: string; kategorija: KategorijaSlike; izabrane: string[]; vise: boolean; onIzaberi: (ids: string[]) => void; onClose: () => void;
}) {
  useStore();
  const sve = podaci<SlikeFajl>('slike').slike;
  const [samoKat, setSamoKat] = useState(true);
  const [sel, setSel] = useState<string[]>(izabrane);
  const lista = sve.filter((s) => !samoKat || s.kategorija === kat);
  const toggle = (id: string) => setSel(vise ? (sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]) : [id]);
  return (
    <Modal title={naslov} onClose={onClose} wide footer={<>
      <span class="a-hint">{vise ? `Izabrano: ${sel.length}` : sel[0] ? 'Izabrana je 1 slika' : 'Izaberite sliku'}</span>
      <span class="a-spacer" />
      <Btn onClick={onClose}>Odustani</Btn>
      <Btn variant="primary" onClick={() => { onIzaberi(sel); onClose(); }}>Potvrdi izbor</Btn>
    </>}>
      <UploadZone compact kategorija={kat} lokacija="" onGotovo={(ids) => setSel(vise ? [...sel, ...ids] : ids.slice(0, 1))} />
      <div class="a-toolbar">
        <label class="a-check"><input type="checkbox" checked={samoKat} onChange={() => setSamoKat(!samoKat)} /> Samo kategorija „{kategorija(kat).naziv}”</label>
      </div>
      {lista.length === 0 ? <Empty title="Nema slika. Dodajte ih iznad." /> : (
        <ul class="a-grid a-grid--pick" role="list">
          {lista.map((s) => (
            <li>
              <button type="button" class={`a-pick ${sel.includes(s.id) ? 'is-selected' : ''}`} aria-pressed={sel.includes(s.id)} onClick={() => toggle(s.id)}>
                <Thumb id={s.id} fokus={s.fokus} />
                <span class="a-pick__name">{s.naslov}</span>
                {sel.includes(s.id) && <span class="a-pick__n" aria-hidden="true">{vise ? sel.indexOf(s.id) + 1 : '✓'}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
