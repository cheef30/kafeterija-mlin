// Recenzije gostiju (sekcija „Rekli su o nama” na početnoj). Samo prave recenzije, prepisane od reči do reči.
import { useState } from 'preact/hooks';
import { LOKACIJE } from '../lib/model';
import { izmeni, podaci, useStore } from './store';
import { Btn, Card, Confirm, Empty, Field, Input, PageHead, Select, TextArea, pomeri } from './ui';

interface Recenzija { tekst: string; ime: string; lokacija: string; ocena: number; izvor: string; }

const IZVORI = ['Google', 'TripAdvisor', 'Instagram', 'Facebook'];

export function RecenzijeStrana() {
  useStore();
  const lista = podaci<Recenzija[]>('recenzije');
  const [brisi, setBrisi] = useState<number | null>(null);
  if (!lista) return null;
  const set = (i: number, patch: Partial<Recenzija>) => izmeni<Recenzija[]>('recenzije', (d) => { Object.assign(d[i], patch); });
  return (
    <>
      <PageHead title="Recenzije" desc="Sekcija „Rekli su o nama” na početnoj. Kopirajte prave recenzije sa Google mapa od reči do reči; sekcija se ne prikazuje dok ne postoji nijedna. Preporuka: 3 do 6, sa sve tri lokacije."
        actions={<Btn variant="primary" onClick={() => izmeni<Recenzija[]>('recenzije', (d) => { d.unshift({ tekst: '', ime: '', lokacija: LOKACIJE[0].naziv, ocena: 5, izvor: 'Google' }); })}>Dodaj recenziju</Btn>} />
      {lista.length === 0 && (
        <Empty title="Još nema recenzija.">
          <p class="a-muted">Na Google mapama otvorite lokaciju → Recenzije, izaberite lepu i autentičnu recenziju, pa je ovde nalepite zajedno sa imenom autora (dovoljno ime i prvo slovo prezimena) i brojem zvezdica.</p>
        </Empty>
      )}
      {lista.map((r, i) => (
        <Card actions={<>
          <Btn size="sm" onClick={() => izmeni<Recenzija[]>('recenzije', (d) => { d.splice(0, d.length, ...pomeri(d, i, -1)); })} disabled={i === 0} aria-label="Pomeri gore">↑</Btn>
          <Btn size="sm" onClick={() => izmeni<Recenzija[]>('recenzije', (d) => { d.splice(0, d.length, ...pomeri(d, i, 1)); })} disabled={i === lista.length - 1} aria-label="Pomeri dole">↓</Btn>
          <Btn size="sm" variant="ghost" onClick={() => setBrisi(i)}>Obriši</Btn>
        </>}>
          <Field label="Tekst recenzije" required error={!r.tekst.trim() ? 'Nalepite tekst recenzije.' : undefined} hint="Od reči do reči, bez skraćivanja koje menja smisao.">
            {(fid) => <TextArea id={fid} rows={4} value={r.tekst} onValue={(v) => set(i, { tekst: v })} maxLength={600} />}
          </Field>
          <div class="a-row-2">
            <Field label="Autor" required hint="npr. Marija P." error={!r.ime.trim() ? 'Unesite ime autora.' : undefined}>
              {(fid) => <Input id={fid} value={r.ime} onValue={(v) => set(i, { ime: v })} maxLength={40} />}
            </Field>
            <Field label="Lokacija">
              {(fid) => <Select id={fid} value={r.lokacija} onValue={(v) => set(i, { lokacija: v })} options={LOKACIJE.map((l) => ({ value: l.naziv, label: l.naziv }))} />}
            </Field>
          </div>
          <div class="a-row-2">
            <Field label="Ocena">
              {(fid) => <Select id={fid} value={String(r.ocena)} onValue={(v) => set(i, { ocena: Number(v) })} options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: '★'.repeat(n) + ` (${n})` }))} />}
            </Field>
            <Field label="Izvor">
              {(fid) => <Select id={fid} value={r.izvor} onValue={(v) => set(i, { izvor: v })} options={IZVORI.map((x) => ({ value: x, label: x }))} />}
            </Field>
          </div>
        </Card>
      ))}
      {brisi !== null && (
        <Confirm title="Obrisati recenziju?" text={<p>Recenzija nestaje sa sajta kad objavite izmene.</p>} confirmLabel="Obriši"
          onCancel={() => setBrisi(null)} onConfirm={() => { izmeni<Recenzija[]>('recenzije', (d) => { d.splice(brisi, 1); }); setBrisi(null); }} />
      )}
    </>
  );
}
