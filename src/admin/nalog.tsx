// Podešavanja naloga: lozinka, korisnici admina, istorija izmena sa vraćanjem verzije, backup.
import { useEffect, useState } from 'preact/hooks';
import { api, type Unos } from './server';
import { NAZIV_FAJLA, FAJLOVI, brojIzmena, toast, ucitaj, useStore } from './store';
import { Btn, Card, Confirm, Field, Input, Select } from './ui';
import { MejlKartica } from './upiti';

const vreme = (iso: string) => (iso ? new Date(iso).toLocaleString('sr-Latn-RS', { dateStyle: 'medium', timeStyle: 'short' }) : '');
const greska = (e: unknown) => (e instanceof Error ? e.message : 'Došlo je do greške.');

export function NalogKartice({ onOdjava }: { onOdjava: () => void }) {
  return (
    <>
      <MejlKartica />
      <Lozinka />
      <Korisnici />
      <Istorija />
      <Backup />
      <Card title="Odjava">
        <div class="a-btn-row"><Btn onClick={onOdjava}>Odjavi se</Btn></div>
      </Card>
    </>
  );
}

function Lozinka() {
  const st = useStore();
  const [f, setF] = useState({ stara: '', nova: '', ponovo: '' });
  const [radi, setRadi] = useState(false);
  const ok = f.stara && f.nova.length >= 10 && f.nova === f.ponovo;
  return (
    <Card title="Vaš nalog">
      <p>Prijavljeni ste kao <strong>{st.korisnik?.name}</strong> (korisničko ime: {st.korisnik?.login}).</p>
      <form class="a-stack" onSubmit={async (e) => {
        e.preventDefault();
        if (!ok) return;
        setRadi(true);
        try {
          await api.lozinka(f.stara, f.nova);
          setF({ stara: '', nova: '', ponovo: '' });
          toast('Lozinka je promenjena.');
        } catch (er) { toast(greska(er), 'greska'); }
        setRadi(false);
      }}>
        <div class="a-row-2">
          <Field label="Trenutna lozinka">{(id) => <Input id={id} type="password" autocomplete="current-password" value={f.stara} onValue={(v) => setF({ ...f, stara: v })} />}</Field>
          <span />
        </div>
        <div class="a-row-2">
          <Field label="Nova lozinka" hint="Bar 10 znakova." error={f.nova && f.nova.length < 10 ? 'Prekratka lozinka.' : undefined}>
            {(id) => <Input id={id} type="password" autocomplete="new-password" value={f.nova} onValue={(v) => setF({ ...f, nova: v })} />}
          </Field>
          <Field label="Nova lozinka još jednom" error={f.ponovo && f.ponovo !== f.nova ? 'Lozinke se ne poklapaju.' : undefined}>
            {(id) => <Input id={id} type="password" autocomplete="new-password" value={f.ponovo} onValue={(v) => setF({ ...f, ponovo: v })} />}
          </Field>
        </div>
        <div class="a-btn-row"><Btn type="submit" disabled={!ok || radi}>{radi ? 'Čuvam…' : 'Promeni lozinku'}</Btn></div>
      </form>
    </Card>
  );
}

function Korisnici() {
  const st = useStore();
  const [lista, setLista] = useState<{ korisnik: string; ime: string; dodat: string }[]>([]);
  const [novi, setNovi] = useState({ ime: '', korisnik: '', lozinka: '' });
  const [brisanje, setBrisanje] = useState<string | null>(null);
  const osvezi = () => api.korisnici().then((r) => setLista(r.korisnici)).catch(() => {});
  useEffect(() => { osvezi(); }, []);
  const ok = novi.ime.trim() && /^[a-z0-9._-]{3,32}$/.test(novi.korisnik.trim().toLowerCase()) && novi.lozinka.length >= 10;
  return (
    <Card title="Korisnici admina">
      <ul class="a-list a-list--rows">
        {lista.map((k) => (
          <li>
            <span><strong>{k.ime}</strong> <span class="a-muted">({k.korisnik})</span></span>
            <span class="a-muted a-nowrap">{k.dodat ? `od ${vreme(k.dodat)}` : ''}</span>
            {k.korisnik === st.korisnik?.login
              ? <span class="a-muted">vi</span>
              : <Btn size="sm" variant="ghost" onClick={() => setBrisanje(k.korisnik)}>Ukloni</Btn>}
          </li>
        ))}
      </ul>
      <form class="a-stack" onSubmit={async (e) => {
        e.preventDefault();
        if (!ok) return;
        try {
          await api.dodajKorisnika({ ime: novi.ime.trim(), korisnik: novi.korisnik.trim().toLowerCase(), lozinka: novi.lozinka });
          setNovi({ ime: '', korisnik: '', lozinka: '' });
          toast('Korisnik je dodat. Pošaljite mu korisničko ime i lozinku privatno.');
          osvezi();
        } catch (er) { toast(greska(er), 'greska'); }
      }}>
        <p class="a-muted">Novi korisnik (npr. zaposleni koji menja cene). Lozinku može da promeni posle prve prijave.</p>
        <div class="a-row-2">
          <Field label="Ime">{(id) => <Input id={id} value={novi.ime} onValue={(v) => setNovi({ ...novi, ime: v })} maxLength={60} />}</Field>
          <Field label="Korisničko ime" hint="Mala slova i brojevi.">{(id) => <Input id={id} autocapitalize="none" spellcheck={false} value={novi.korisnik} onValue={(v) => setNovi({ ...novi, korisnik: v })} maxLength={32} />}</Field>
        </div>
        <div class="a-row-2">
          <Field label="Početna lozinka" hint="Bar 10 znakova.">{(id) => <Input id={id} type="text" autocomplete="off" value={novi.lozinka} onValue={(v) => setNovi({ ...novi, lozinka: v })} />}</Field>
          <span />
        </div>
        <div class="a-btn-row"><Btn type="submit" disabled={!ok}>Dodaj korisnika</Btn></div>
      </form>
      {brisanje && (
        <Confirm title="Ukloniti korisnika?" text={<p>Korisnik <strong>{brisanje}</strong> više neće moći da se prijavi.</p>} confirmLabel="Ukloni"
          onCancel={() => setBrisanje(null)}
          onConfirm={async () => {
            const k = brisanje;
            setBrisanje(null);
            try { await api.obrisiKorisnika(k); toast('Korisnik je uklonjen.'); osvezi(); } catch (er) { toast(greska(er), 'greska'); }
          }} />
      )}
    </Card>
  );
}

function Istorija() {
  const [dnevnik, setDnevnik] = useState<Unos[]>([]);
  const [fajl, setFajl] = useState('');
  const [verzije, setVerzije] = useState<{ id: string; datum: string; korisnik: string }[]>([]);
  const [vracanje, setVracanje] = useState<{ id: string; datum: string } | null>(null);
  useEffect(() => {
    api.istorija(fajl || undefined).then((r) => { setDnevnik(r.dnevnik); setVerzije(r.verzije); }).catch(() => {});
  }, [fajl]);
  const opcije = [{ value: '', label: 'Izaberite deo sajta' }, ...Object.values(FAJLOVI).map((f) => ({ value: f, label: NAZIV_FAJLA[f] ?? f }))];
  return (
    <Card title="Istorija izmena">
      {dnevnik.length ? (
        <ul class="a-list a-list--rows">
          {dnevnik.slice(0, 10).map((d) => (
            <li>
              <span>{d.opis}{d.noveSlike ? ` · nove slike: ${d.noveSlike}` : ''}{d.obrisaneSlike ? ` · obrisane slike: ${d.obrisaneSlike}` : ''}</span>
              <span class="a-muted a-nowrap">{vreme(d.datum)} · {d.korisnik}</span>
            </li>
          ))}
        </ul>
      ) : <p class="a-muted">Još nema izmena.</p>}
      <h3 class="a-h3">Vrati raniju verziju</h3>
      <p class="a-muted">Za svaki deo sajta čuva se poslednjih 30 verzija. Ako nešto pođe naopako, vratite verziju od pre te izmene.</p>
      <Field label="Deo sajta">{(id) => <Select id={id} value={fajl} onValue={setFajl} options={opcije} />}</Field>
      {fajl && (verzije.length ? (
        <ul class="a-list a-list--rows">
          {verzije.map((v) => (
            <li>
              <span>{vreme(v.datum)}</span>
              <span class="a-muted">pre izmene koju je napravio: {v.korisnik}</span>
              <Btn size="sm" variant="ghost" onClick={() => setVracanje(v)}>Vrati ovu</Btn>
            </li>
          ))}
        </ul>
      ) : <p class="a-muted">Za ovaj deo još nema ranijih verzija.</p>)}
      {vracanje && (
        <Confirm title="Vratiti raniju verziju?" danger={false}
          text={<>
            <p>„{NAZIV_FAJLA[fajl] ?? fajl}” se vraća na stanje od {vreme(vracanje.datum)}. Trenutno stanje se čuva u istoriji, pa i ovo može da se poništi.</p>
            {brojIzmena() > 0 && <p><strong>Pažnja:</strong> neobjavljene izmene u adminu biće odbačene.</p>}
          </>}
          confirmLabel="Vrati verziju" onCancel={() => setVracanje(null)}
          onConfirm={async () => {
            const v = vracanje;
            setVracanje(null);
            try {
              await api.vrati(fajl, v.id);
              toast('Ranija verzija je vraćena i odmah je na sajtu.');
              location.reload();
            } catch (er) { toast(greska(er), 'greska'); ucitaj(); }
          }} />
      )}
    </Card>
  );
}

function Backup() {
  const [moze, setMoze] = useState<boolean | null>(null);
  useEffect(() => { api.stanje().then((s) => setMoze(s.backup !== false)).catch(() => setMoze(true)); }, []);
  return (
    <Card title="Rezervna kopija">
      <p>Preuzmite ceo sadržaj sajta (tekstove, cene, proizvode i sve fotografije) u jednom ZIP fajlu. Preporuka: jednom mesečno, i pre većih izmena.</p>
      {moze === false
        ? <p class="a-alert a-alert--error">Hosting nema uključenu ZIP podršku za PHP, pa backup iz admina ne radi. Backup preuzmite iz panela hostinga ili zamolite podršku da uključi PHP „zip” modul.</p>
        : <div class="a-btn-row"><a class="a-btn a-btn--secondary" href={api.backupUrl()} download>Preuzmi backup</a></div>}
    </Card>
  );
}
