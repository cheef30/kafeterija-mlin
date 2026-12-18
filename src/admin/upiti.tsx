// Upiti sa sajta (forma /upit/ i forma na strani proizvoda) i podešavanje mejla na koji stižu.
// Upiti se čuvaju na serveru odmah po slanju (podaci/upiti/), nezavisno od nacrta i objave.
import { useEffect, useState } from 'preact/hooks';
import { api, type MejlPodesavanja, type Upit } from './server';
import { LOKACIJE } from '../lib/model';
import { toast } from './store';
import { Btn, Card, Confirm, Empty, Field, Input, PageHead, Select } from './ui';

const TEME: Record<Upit['tema'], string> = { bike: 'Espresso Bike', shop: 'Shop', opste: 'Pitanje' };
const vreme = (iso: string) => (iso ? new Date(iso).toLocaleString('sr-Latn-RS', { dateStyle: 'medium', timeStyle: 'short' }) : '');
const dan = (d: string) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString('sr-Latn-RS', { dateStyle: 'long' }) : '');
const greska = (e: unknown) => (e instanceof Error ? e.message : 'Došlo je do greške.');

/** Broj neobrađenih upita (za meni admina). */
let brojNovih = 0;
const slusaoci = new Set<(n: number) => void>();
const postaviBroj = (n: number) => { brojNovih = n; slusaoci.forEach((f) => f(n)); };
export function useBrojNovihUpita(): number {
  const [n, setN] = useState(brojNovih);
  useEffect(() => {
    slusaoci.add(setN);
    api.upiti().then((r) => postaviBroj(r.upiti.filter((u) => !u.obradjen).length)).catch(() => {});
    return () => { slusaoci.delete(setN); };
  }, []);
  return n;
}

export function UpitiStrana() {
  const [upiti, setUpiti] = useState<Upit[] | null>(null);
  const [svi, setSvi] = useState(false);
  const [brisanje, setBrisanje] = useState<Upit | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const osvezi = () => api.upiti().then((r) => { setUpiti(r.upiti); postaviBroj(r.upiti.filter((u) => !u.obradjen).length); setErr(null); }).catch((e) => setErr(greska(e)));
  useEffect(() => { osvezi(); }, []);

  const lista = (upiti ?? []).filter((u) => svi || !u.obradjen);
  const novih = (upiti ?? []).filter((u) => !u.obradjen).length;
  const status = async (u: Upit, obradjen: boolean) => {
    try { await api.upitStatus(u.id, obradjen); toast(obradjen ? 'Označeno kao rešeno.' : 'Vraćeno među nove.'); osvezi(); } catch (e) { toast(greska(e), 'greska'); }
  };

  return (
    <>
      <PageHead title="Upiti sa sajta"
        desc="Upiti iz forme na sajtu (Espresso Bike, Shop, pitanja). Svaki upit stiže i na mejl, a ovde ostaje i kad mejl ne prođe. Odgovorite gostu mejlom ili pozivom, pa ga označite kao rešen."
        actions={<Btn onClick={osvezi}>Osveži</Btn>} />
      {err && <div class="a-alert a-alert--error" role="alert"><p>{err}</p></div>}
      <div class="a-btn-row" role="group" aria-label="Prikaz">
        <Btn size="sm" variant={svi ? 'ghost' : 'primary'} aria-pressed={!svi} onClick={() => setSvi(false)}>Novi ({novih})</Btn>
        <Btn size="sm" variant={svi ? 'primary' : 'ghost'} aria-pressed={svi} onClick={() => setSvi(true)}>Svi ({upiti?.length ?? 0})</Btn>
      </div>
      {upiti === null && !err && <p class="a-muted" aria-busy="true">Učitavam upite…</p>}
      {upiti && lista.length === 0 && (
        <Empty title={svi ? 'Još nema upita' : 'Nema novih upita'}>
          <p>Kad neko pošalje formu na sajtu, upit se pojavi ovde i stigne na mejl.</p>
        </Empty>
      )}
      {lista.map((u) => <UpitKartica key={u.id} u={u} onStatus={(o) => status(u, o)} onObrisi={() => setBrisanje(u)} />)}
      {brisanje && (
        <Confirm title="Obrisati upit?" text={<p>Upit od <strong>{brisanje.ime}</strong> ({vreme(brisanje.datum)}) biće trajno obrisan.</p>} confirmLabel="Obriši"
          onCancel={() => setBrisanje(null)}
          onConfirm={async () => {
            const u = brisanje;
            setBrisanje(null);
            try { await api.upitObrisi(u.id); toast('Upit je obrisan.'); osvezi(); } catch (e) { toast(greska(e), 'greska'); }
          }} />
      )}
    </>
  );
}

function UpitKartica({ u, onStatus, onObrisi }: { u: Upit; onStatus: (obradjen: boolean) => void; onObrisi: () => void }) {
  const lok = LOKACIJE.find((l) => l.id === u.preuzimanje)?.naziv;
  const redovi: [string, string | undefined][] = u.tema === 'bike'
    ? [['Datum događaja', dan(u.datumDogadjaja ?? '')], ['Vrsta', u.vrsta], ['Mesto', u.mesto], ['Broj gostiju', u.gosti]]
    : u.tema === 'shop'
      ? [['Proizvod', u.proizvodNaziv], ['Veličina', u.velicina], ['Boja', u.boja], ['Količina', u.kolicina], ['Preuzimanje', lok]]
      : [];
  const odgovor = u.mejl
    ? `mailto:${u.mejl}?subject=${encodeURIComponent(`Re: upit${u.proizvodNaziv ? `: ${u.proizvodNaziv}` : u.tema === 'bike' ? ': Mlin Espresso Bike' : ''}`)}`
    : null;
  return (
    <Card title={`${TEME[u.tema]} · ${u.ime}`}
      actions={<span class="a-muted a-nowrap">{vreme(u.datum)}{u.obradjen ? ` · rešeno${u.obradio ? ` (${u.obradio})` : ''}` : ''}</span>}>
      <dl class="a-upit">
        {u.telefon && <><dt>Telefon</dt><dd><a href={`tel:${u.telefon.replace(/[^0-9+]/g, '')}`}>{u.telefon}</a></dd></>}
        {u.mejl && <><dt>Mejl</dt><dd><a href={`mailto:${u.mejl}`}>{u.mejl}</a></dd></>}
        {redovi.filter(([, v]) => v).map(([k, v]) => <><dt>{k}</dt><dd>{v}</dd></>)}
      </dl>
      {u.poruka && <p class="a-upit__poruka">{u.poruka}</p>}
      {u.mejl_poslat === false && (
        <div class="a-alert a-alert--error"><p><strong>Mejl o ovom upitu nije stigao.</strong> {u.mejl_greska} Proverite Podešavanja → Mejl za upite.</p></div>
      )}
      <div class="a-btn-row">
        {odgovor && <a class="a-btn a-btn--sm a-btn--primary" href={odgovor}>Odgovori mejlom</a>}
        {u.telefon && <a class="a-btn a-btn--sm a-btn--secondary" href={`tel:${u.telefon.replace(/[^0-9+]/g, '')}`}>Pozovi</a>}
        <Btn size="sm" onClick={() => onStatus(!u.obradjen)}>{u.obradjen ? 'Vrati među nove' : 'Označi kao rešeno'}</Btn>
        <Btn size="sm" variant="ghost" onClick={onObrisi}>Obriši</Btn>
      </div>
    </Card>
  );
}

/* ---------- Podešavanja → Mejl za upite ---------- */
export function MejlKartica() {
  const [m, setM] = useState<MejlPodesavanja | null>(null);
  const [f, setF] = useState({ za: '', od: '', host: '', port: '465', sifrovanje: 'ssl' as 'ssl' | 'tls', korisnik: '', lozinka: '' });
  const [radi, setRadi] = useState<'' | 'cuvam' | 'saljem'>('');
  const [rezultat, setRezultat] = useState<{ ok: boolean; tekst: string } | null>(null);
  const ucitajM = () => api.mejl().then((r) => {
    setM(r);
    setF({ za: r.za, od: r.od, host: r.smtp.host, port: String(r.smtp.port || 465), sifrovanje: r.smtp.sifrovanje, korisnik: r.smtp.korisnik, lozinka: '' });
  }).catch((e) => setRezultat({ ok: false, tekst: greska(e) }));
  useEffect(() => { ucitajM(); }, []);
  if (!m) return <Card title="Mejl za upite"><p class="a-muted">{rezultat?.tekst ?? 'Učitavam…'}</p></Card>;

  const sacuvaj = async (obrisiLozinku = false) => {
    setRadi('cuvam');
    setRezultat(null);
    try {
      await api.mejlSacuvaj({ za: f.za.trim(), od: f.od.trim(), smtp: { host: f.host.trim(), port: Number(f.port) || 465, sifrovanje: f.sifrovanje, korisnik: f.korisnik.trim(), lozinka: f.lozinka, obrisiLozinku } });
      toast('Podešavanja mejla su sačuvana.');
      await ucitajM();
    } catch (e) { setRezultat({ ok: false, tekst: greska(e) }); }
    setRadi('');
  };
  const proba = async () => {
    setRadi('saljem');
    setRezultat(null);
    try {
      const r = await api.mejlProba();
      setRezultat({ ok: true, tekst: `Probni mejl je poslat na ${r.za} (${r.nacin}). Proverite prijemno sanduče i folder Spam.` });
    } catch (e) { setRezultat({ ok: false, tekst: greska(e) }); }
    setRadi('');
  };

  return (
    <Card title="Mejl za upite" id="mejl">
      <p class="a-muted">Upiti iz forme na sajtu stižu na ovu adresu. Odgovor na takav mejl ide direktno gostu.</p>
      <div class="a-row-2">
        <Field label="Upiti stižu na" hint={`Prazno: mejl iz Kontakta (${m.podrazumevaniZa}).`}>
          {(id) => <Input id={id} type="email" value={f.za} onValue={(v) => setF({ ...f, za: v })} placeholder={m.podrazumevaniZa} />}
        </Field>
        <Field label="Šalje se sa adrese" hint={`Mora biti na domenu sajta. Prazno: ${m.podrazumevaniOd}.`}>
          {(id) => <Input id={id} type="email" value={f.od} onValue={(v) => setF({ ...f, od: v })} placeholder={m.podrazumevaniOd} />}
        </Field>
      </div>
      <p><strong>SMTP</strong> <span class="a-muted">(preporuka: mejl nalog na hostingu, npr. upit@{m.podrazumevaniOd.split('@')[1]}; tada mejlovi ne idu u spam)</span></p>
      <div class="a-row-2">
        <Field label="SMTP server" hint={`npr. mail.${m.podrazumevaniOd.split('@')[1]}. Prazno: šalje PHP mail() hostinga${m.mailFunkcija ? '' : ' (na ovom serveru NIJE dostupan)'}.`}>
          {(id) => <Input id={id} value={f.host} onValue={(v) => setF({ ...f, host: v })} autocapitalize="none" spellcheck={false} />}
        </Field>
        <div class="a-row-2">
          <Field label="Port">{(id) => <Input id={id} inputMode="numeric" value={f.port} onValue={(v) => setF({ ...f, port: v.replace(/\D/g, '') })} />}</Field>
          <Field label="Šifrovanje">
            {(id) => <Select id={id} value={f.sifrovanje} onValue={(v) => setF({ ...f, sifrovanje: v, port: v === 'tls' ? '587' : '465' })}
              options={[{ value: 'ssl', label: 'SSL (port 465)' }, { value: 'tls', label: 'STARTTLS (port 587)' }]} />}
          </Field>
        </div>
      </div>
      <div class="a-row-2">
        <Field label="Korisnik (cela mejl adresa)">{(id) => <Input id={id} type="email" autocomplete="off" value={f.korisnik} onValue={(v) => setF({ ...f, korisnik: v })} />}</Field>
        <Field label="Lozinka mejl naloga" hint={m.lozinkaPostavljena ? 'Lozinka je sačuvana. Prazno: ostaje ista.' : 'Lozinka mejl naloga sa hostinga.'}>
          {(id) => <Input id={id} type="password" autocomplete="new-password" value={f.lozinka} onValue={(v) => setF({ ...f, lozinka: v })} />}
        </Field>
      </div>
      {rezultat && <div class={`a-alert ${rezultat.ok ? 'a-alert--ok' : 'a-alert--error'}`} role="status"><p>{rezultat.tekst}</p></div>}
      <div class="a-btn-row">
        <Btn variant="primary" disabled={!!radi} onClick={() => sacuvaj()}>{radi === 'cuvam' ? 'Čuvam…' : 'Sačuvaj'}</Btn>
        <Btn disabled={!!radi} onClick={proba}>{radi === 'saljem' ? 'Šaljem…' : 'Pošalji probni mejl'}</Btn>
        {m.lozinkaPostavljena && <Btn variant="ghost" size="sm" disabled={!!radi} onClick={() => sacuvaj(true)}>Obriši sačuvanu lozinku</Btn>}
      </div>
    </Card>
  );
}
