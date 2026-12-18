import { useEffect, useState } from 'preact/hooks';
import { wordmarkSVG } from '../lib/wordmark.mjs';
import { LOKACIJE, type ShopFajl, type SlikeFajl } from '../lib/model';
import {
  useStore, prijava, podesi, odjava, proveriSesiju, ucitaj, podaci, brojIzmena, izmenjeniFajlovi, NAZIV_FAJLA,
  odbaci, objavi, proveraPreObjave, zatvoriObjavu, brojNovihSlika, brojObrisanihSlika,
} from './store';
import { SAJT } from './server';
import { useRoute, navigate } from './router';
import { Btn, Card, Confirm, Field, Input, Modal, PageHead, TextArea } from './ui';
import { SlikeStrana } from './slike';
import { ProizvodiStrana, ProizvodForma } from './proizvodi';
import { MeniStrana, LokacijeStrana, NovostiStrana, PodesavanjaStrana } from './sadrzaj';
import { RecenzijeStrana } from './recenzije';
import { UpitiStrana, useBrojNovihUpita } from './upiti';

const LOGO = wordmarkSVG({ tagline: false, title: 'Kafeterija Mlin' });

export default function App() {
  const st = useStore();
  const [proveren, setProveren] = useState(false);
  useEffect(() => { proveriSesiju().finally(() => setProveren(true)); }, []);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (brojIzmena() > 0) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  if (!proveren) return <div class="a-boot" aria-busy="true">Učitavanje…</div>;
  if (!st.korisnik) return st.setup ? <Setup /> : <Login />;
  return <Shell />;
}

/* ---------- Prijava ---------- */
function Login() {
  const st = useStore();
  const [korisnik, setKorisnik] = useState('');
  const [lozinka, setLozinka] = useState('');
  const [vidi, setVidi] = useState(false);
  const [zapamti, setZapamti] = useState(true);
  const [pomoc, setPomoc] = useState(false);
  return (
    <main class="a-login">
      <div class="a-login__card">
        <div class="a-login__logo" dangerouslySetInnerHTML={{ __html: LOGO }} />
        <h1>Administracija sajta</h1>
        <p class="a-muted">Slike, proizvodi, meni i radno vreme Kafeterije Mlin.</p>
        <form onSubmit={(e) => { e.preventDefault(); if (korisnik.trim() && lozinka) prijava(korisnik, lozinka, zapamti); }}>
          <Field label="Korisničko ime">
            {(id) => <Input id={id} autocomplete="username" autocapitalize="none" spellcheck={false} value={korisnik} onValue={setKorisnik} required />}
          </Field>
          <Field label="Lozinka" error={st.greska ?? undefined}>
            {(id) => (
              <div class="a-pass">
                <Input id={id} type={vidi ? 'text' : 'password'} autocomplete="current-password" value={lozinka} onValue={setLozinka} required />
                <button type="button" class="a-pass__btn" aria-pressed={vidi} onClick={() => setVidi(!vidi)}>{vidi ? 'Sakrij' : 'Prikaži'}</button>
              </div>
            )}
          </Field>
          <label class="a-check"><input type="checkbox" checked={zapamti} onChange={() => setZapamti(!zapamti)} /> Ostani prijavljen 30 dana na ovom uređaju</label>
          <button class="a-btn a-btn--primary a-btn--block" type="submit" disabled={st.ucitavanje || !korisnik.trim() || !lozinka}>
            {st.ucitavanje ? 'Proveravam…' : 'Prijavi se'}
          </button>
        </form>
        <button type="button" class="a-link-btn" onClick={() => setPomoc(!pomoc)} aria-expanded={pomoc}>Zaboravljena lozinka</button>
        {pomoc && (
          <p class="a-hint">Drugi korisnik admina može da vam napravi nov nalog u Podešavanjima. Ako ste jedini korisnik, javite se Stefanu: on pravi nov ključ za podešavanje, a sadržaj sajta ostaje.</p>
        )}
      </div>
      <p class="a-login__foot"><a href={SAJT}>Nazad na sajt</a></p>
    </main>
  );
}

/* ---------- Prvo podešavanje (samo dok admin nema nijedan nalog) ---------- */
function Setup() {
  const st = useStore();
  const [f, setF] = useState({ kljuc: '', ime: '', korisnik: '', lozinka: '', ponovo: '' });
  const set = (patch: Partial<typeof f>) => setF({ ...f, ...patch });
  const losa = f.lozinka.length > 0 && f.lozinka.length < 10;
  const razlika = f.ponovo.length > 0 && f.ponovo !== f.lozinka;
  const spremno = f.kljuc.trim() && f.ime.trim() && /^[a-z0-9._-]{3,32}$/.test(f.korisnik.trim().toLowerCase()) && f.lozinka.length >= 10 && f.lozinka === f.ponovo;
  return (
    <main class="a-login">
      <div class="a-login__card">
        <div class="a-login__logo" dangerouslySetInnerHTML={{ __html: LOGO }} />
        <h1>Prvo podešavanje</h1>
        <p class="a-muted">Napravite nalog za administraciju sajta. Ovo se radi samo jednom.</p>
        <form onSubmit={(e) => { e.preventDefault(); if (spremno) podesi({ kljuc: f.kljuc.trim(), korisnik: f.korisnik.trim().toLowerCase(), ime: f.ime.trim(), lozinka: f.lozinka }); }}>
          <Field label="Ključ za podešavanje" hint="Dobili ste ga uz paket sajta (fajl KLJUC-ZA-PODESAVANJE.txt).">
            {(id) => <Input id={id} autocomplete="off" spellcheck={false} value={f.kljuc} onValue={(v) => set({ kljuc: v })} required />}
          </Field>
          <Field label="Vaše ime" hint="Prikazuje se u adminu, npr. Bora.">
            {(id) => <Input id={id} autocomplete="name" value={f.ime} onValue={(v) => set({ ime: v })} required maxLength={60} />}
          </Field>
          <Field label="Korisničko ime" hint="Mala slova i brojevi, npr. bora.">
            {(id) => <Input id={id} autocomplete="username" autocapitalize="none" spellcheck={false} value={f.korisnik} onValue={(v) => set({ korisnik: v })} required maxLength={32} />}
          </Field>
          <Field label="Lozinka" hint="Bar 10 znakova. Najbolje nekoliko reči, npr. kafa-mlin-terazije-2017." error={losa ? 'Lozinka mora da ima bar 10 znakova.' : undefined}>
            {(id) => <Input id={id} type="password" autocomplete="new-password" value={f.lozinka} onValue={(v) => set({ lozinka: v })} required />}
          </Field>
          <Field label="Lozinka još jednom" error={razlika ? 'Lozinke se ne poklapaju.' : st.greska ?? undefined}>
            {(id) => <Input id={id} type="password" autocomplete="new-password" value={f.ponovo} onValue={(v) => set({ ponovo: v })} required />}
          </Field>
          <button class="a-btn a-btn--primary a-btn--block" type="submit" disabled={st.ucitavanje || !spremno}>
            {st.ucitavanje ? 'Čuvam…' : 'Napravi nalog i uđi'}
          </button>
        </form>
      </div>
      <p class="a-login__foot"><a href={SAJT}>Nazad na sajt</a></p>
    </main>
  );
}

/* ---------- Okvir ---------- */
const NAV = [
  { href: '/', label: 'Pregled' },
  { href: '/upiti', label: 'Upiti' },
  { href: '/slike', label: 'Slike' },
  { href: '/proizvodi', label: 'Proizvodi' },
  { href: '/meni/vozdovac', label: 'Meni i cene', match: '/meni' },
  { href: '/lokacije', label: 'Lokacije i radno vreme' },
  { href: '/novosti', label: 'Novosti i izdvajamo' },
  { href: '/recenzije', label: 'Recenzije' },
  { href: '/podesavanja', label: 'Podešavanja' },
];

function Shell() {
  const st = useStore();
  const route = useRoute();
  const [navOpen, setNavOpen] = useState(false);
  const [odjavaPitanje, setOdjavaPitanje] = useState(false);
  const noviUpiti = useBrojNovihUpita();
  useEffect(() => setNavOpen(false), [route]);

  const ucitano = Object.keys(st.fajlovi).length > 0;
  let strana;
  if (!ucitano) strana = st.greska ? <Card title="Greška"><p>{st.greska}</p><Btn onClick={ucitaj}>Pokušaj ponovo</Btn></Card> : <p class="a-muted" aria-busy="true">Učitavam sadržaj sajta…</p>;
  else if (route === '/' || route === '') strana = <Pregled />;
  else if (route === '/slike') strana = <SlikeStrana />;
  else if (route === '/proizvodi') strana = <ProizvodiStrana />;
  else if (route === '/proizvodi/novi') strana = <ProizvodForma key="novi" id={null} />;
  else if (route.startsWith('/proizvodi/')) strana = <ProizvodForma key={route} id={decodeURIComponent(route.split('/')[2])} />;
  else if (route.startsWith('/meni')) strana = <MeniStrana lok={route.split('/')[2] || 'vozdovac'} />;
  else if (route === '/lokacije') strana = <LokacijeStrana />;
  else if (route === '/novosti') strana = <NovostiStrana />;
  else if (route === '/recenzije') strana = <RecenzijeStrana />;
  else if (route === '/upiti') strana = <UpitiStrana />;
  else if (route === '/podesavanja') strana = <PodesavanjaStrana korisnik={st.korisnik!.name} onOdjava={() => setOdjavaPitanje(true)} />;
  else strana = <PageHead title="Strana ne postoji" actions={<Btn onClick={() => navigate('/')}>Na pregled</Btn>} />;

  const aktivno = (n: (typeof NAV)[number]) => (n.match ? route.startsWith(n.match) : n.href === '/' ? route === '/' : route.startsWith(n.href));

  return (
    <div class="adm">
      <a class="a-skip" href="#a-main">Preskoči na sadržaj</a>
      <aside class={`a-side ${navOpen ? 'is-open' : ''}`}>
        <div class="a-side__top">
          <a class="a-side__logo" href="#/" aria-label="Pregled" dangerouslySetInnerHTML={{ __html: LOGO }} />
          <span class="a-side__tag">Admin</span>
          <button type="button" class="a-side__toggle" aria-expanded={navOpen} aria-controls="a-nav" onClick={() => setNavOpen(!navOpen)}>
            {navOpen ? 'Zatvori' : 'Meni'}
          </button>
        </div>
        <nav id="a-nav" class="a-nav" aria-label="Administracija">
          <ul role="list">
            {NAV.map((n) => <li><a href={`#${n.href}`} aria-current={aktivno(n) ? 'page' : undefined}>{n.label}{n.href === '/upiti' && noviUpiti > 0 && <span class="a-nav__count" aria-label={`, novih: ${noviUpiti}`}>{noviUpiti}</span>}</a></li>)}
          </ul>
          <div class="a-nav__foot">
            <a href={SAJT} target="_blank" rel="noopener">Otvori sajt ↗</a>
            <span class="a-nav__user">{st.korisnik!.avatar && <img src={st.korisnik!.avatar} alt="" width="24" height="24" />}{st.korisnik!.name}</span>
          </div>
        </nav>
      </aside>
      <div class="a-main-wrap">
        <PublishBar />
        <main id="a-main" class="a-main" tabindex={-1}>{strana}</main>
      </div>
      {st.toast && <div class={`a-toast a-toast--${st.toast.tip}`} role="status">{st.toast.tekst}</div>}
      {st.objava && <ObjavaStatus />}
      {odjavaPitanje && (
        <Confirm title="Odjaviti se?" danger={brojIzmena() > 0}
          text={brojIzmena() > 0 ? <p>Imate neobjavljene izmene ({brojIzmena()}). Biće izgubljene.</p> : <p>Za sledeći ulazak biće potrebni korisničko ime i lozinka.</p>}
          confirmLabel="Odjavi se" onCancel={() => setOdjavaPitanje(false)} onConfirm={() => { setOdjavaPitanje(false); odjava(); }} />
      )}
    </div>
  );
}

/* ---------- Traka za objavu ---------- */
function PublishBar() {
  const st = useStore();
  const n = brojIzmena();
  const [pregled, setPregled] = useState(false);
  const [odbaciPitanje, setOdbaciPitanje] = useState(false);
  if (n === 0) return (
    <div class="a-publish a-publish--clean" aria-live="polite">
      <span>Sve izmene su objavljene.</span>
    </div>
  );
  const noveSlike = brojNovihSlika();
  const obrisaneSlike = brojObrisanihSlika();
  const fajlovi = izmenjeniFajlovi().map((p) => NAZIV_FAJLA[p] ?? p);
  return (
    <div class="a-publish" aria-live="polite">
      <span class="a-publish__count"><strong>{n}</strong> {n === 1 ? 'neobjavljena izmena' : n < 5 ? 'neobjavljene izmene' : 'neobjavljenih izmena'}</span>
      <span class="a-publish__what">
        {[...fajlovi, noveSlike ? `nove slike: ${noveSlike}` : '', obrisaneSlike ? `obrisane slike: ${obrisaneSlike}` : ''].filter(Boolean).join(' · ')}
      </span>
      <span class="a-spacer" />
      <Btn variant="ghost" size="sm" onClick={() => setOdbaciPitanje(true)}>Odbaci</Btn>
      <Btn variant="publish" onClick={() => setPregled(true)}>Objavi na sajt</Btn>
      {pregled && <ObjaviModal onClose={() => setPregled(false)} opis={[...fajlovi, noveSlike ? `Nove slike: ${noveSlike}` : '', obrisaneSlike ? `Obrisane slike: ${obrisaneSlike}` : ''].filter(Boolean)} />}
      {odbaciPitanje && (
        <Confirm title="Odbaciti sve izmene?" text={<p>Sve neobjavljene izmene ({n}) biće vraćene na stanje sa sajta. Ovo ne može da se poništi.</p>}
          confirmLabel="Odbaci izmene" onCancel={() => setOdbaciPitanje(false)} onConfirm={() => { odbaci(); setOdbaciPitanje(false); }} />
      )}
    </div>
  );
}

function ObjaviModal({ onClose, opis }: { onClose: () => void; opis: string[] }) {
  const problemi = proveraPreObjave();
  const [poruka, setPoruka] = useState('');
  return (
    <Modal title="Objava na sajt" onClose={onClose} footer={<>
      <Btn onClick={onClose}>Odustani</Btn>
      <Btn variant="publish" disabled={problemi.length > 0} onClick={() => { onClose(); objavi(poruka.trim() || opis.join(', ')); }}>Objavi</Btn>
    </>}>
      <p>Šta ide na sajt:</p>
      <ul class="a-list">{opis.map((o) => <li>{o}</li>)}</ul>
      {problemi.length > 0 ? (
        <div class="a-alert a-alert--error" role="alert">
          <p><strong>Pre objave dopunite:</strong></p>
          <ul class="a-list">{problemi.map((p) => <li>{p}</li>)}</ul>
        </div>
      ) : (
        <Field label="Kratka beleška (opciono)" hint="Za istoriju izmena u Podešavanjima, npr. „Nove cene na Terazijama”.">
          {(id) => <TextArea id={id} rows={2} value={poruka} onValue={setPoruka} maxLength={120} />}
        </Field>
      )}
    </Modal>
  );
}

function ObjavaStatus() {
  const { objava } = useStore();
  if (!objava) return null;
  const radi = objava.faza === 'cuvanje';
  return (
    <div class={`a-deploy a-deploy--${objava.faza}`} role="status" aria-live="polite">
      {radi && <span class="a-spinner" aria-hidden="true" />}
      <div class="a-deploy__text">
        <strong>{objava.faza === 'cuvanje' ? 'Objavljujem' : objava.faza === 'gotovo' ? 'Objavljeno' : 'Greška'}</strong>
        <span>{objava.poruka}</span>
      </div>
      {objava.faza === 'gotovo' && <a class="a-btn a-btn--sm a-btn--secondary" href={SAJT} target="_blank" rel="noopener">Otvori sajt</a>}
      {!radi && <button type="button" class="a-icon-btn" aria-label="Zatvori obaveštenje" onClick={zatvoriObjavu}>×</button>}
    </div>
  );
}

/* ---------- Pregled ---------- */
function Pregled() {
  const st = useStore();
  const poslednja = st.dnevnik[0];

  const lok = podaci<any[]>('lokacije') ?? [];
  const shop = podaci<ShopFajl>('shop');
  const slike = podaci<SlikeFajl>('slike')?.slike ?? [];
  const kontakt = podaci<any>('kontakt');
  const todo = (v: unknown) => v == null || v === '' || (typeof v === 'string' && v.startsWith('TODO'));
  const meniji = LOKACIJE.map((l) => ({ l, m: podaci<any>(`meni-${l.id}`) }));
  const stavke = meniji.flatMap(({ m }) => m?.kategorije.flatMap((k: any) => k.stavke) ?? []);
  const saCenom = stavke.filter((s: any) => typeof s.cena === 'number').length;

  const lista = [
    { ok: lok.every((l) => !todo(l.radnoVreme)), tekst: `Radno vreme: ${lok.filter((l) => !todo(l.radnoVreme)).length} od ${lok.length} lokacije`, href: '#/lokacije' },
    { ok: meniji.every(({ m }) => m?.kategorije.some((k: any) => k.stavke.length)), tekst: `Meniji sa stavkama: ${meniji.filter(({ m }) => m?.kategorije.some((k: any) => k.stavke.length)).length} od 3`, href: '#/meni/novi-beograd' },
    { ok: !todo(kontakt?.instagram), tekst: 'Instagram nalog', href: '#/podesavanja' },
    { ok: (podaci<any[]>('recenzije') ?? []).length >= 3, tekst: `Recenzije gostiju: ${(podaci<any[]>('recenzije') ?? []).length} (preporuka: 3 do 6)`, href: '#/recenzije' },
    { ok: !!shop && shop.proizvodi.every((p) => typeof p.cena === 'number'), tekst: `Proizvodi sa cenom: ${shop?.proizvodi.filter((p) => typeof p.cena === 'number').length ?? 0} od ${shop?.proizvodi.length ?? 0}`, href: '#/proizvodi' },
    { ok: !!shop && shop.proizvodi.every((p) => p.slike.length > 0), tekst: `Proizvodi sa fotografijom: ${shop?.proizvodi.filter((p) => p.slike.length).length ?? 0} od ${shop?.proizvodi.length ?? 0}`, href: '#/proizvodi' },
    { ok: slike.every((s) => s.alt.trim()), tekst: `Slike sa opisom: ${slike.filter((s) => s.alt.trim()).length} od ${slike.length}`, href: '#/slike' },
  ];
  const gotovo = lista.filter((x) => x.ok).length;
  const ime = st.korisnik?.name.split(' ')[0];

  return (
    <>
      <PageHead title={`Zdravo${ime ? `, ${ime}` : ''}`} desc="Ovde menjate sadržaj sajta. Izmene se čuvaju kao nacrt dok ne kliknete „Objavi na sajt”, a onda su odmah na sajtu." />
      <div class="a-dash">
        <Card title="Brze akcije">
          <div class="a-quick">
            <a class="a-quick__item" href="#/upiti"><strong>Upiti sa sajta</strong><span>Espresso Bike, Shop, pitanja</span></a>
            <a class="a-quick__item" href="#/slike"><strong>Dodaj fotografije</strong><span>Lokacije, meni, hrana, proizvodi</span></a>
            <a class="a-quick__item" href="#/proizvodi/novi"><strong>Novi proizvod</strong><span>Šolje, majice, cegeri…</span></a>
            <a class="a-quick__item" href="#/meni/vozdovac"><strong>Izmeni cene</strong><span>Meni po lokaciji</span></a>
            <a class="a-quick__item" href="#/novosti"><strong>Dodaj novost</strong><span>What’s New na početnoj</span></a>
          </div>
        </Card>
        <Card title="Poslednja objava">
          {poslednja ? (
            <div class="a-stack">
              <p class="a-big">{new Date(poslednja.datum).toLocaleString('sr-Latn-RS', { dateStyle: 'medium', timeStyle: 'short' })}</p>
              <p class="a-muted">{poslednja.opis}</p>
              <p class="a-muted">Korisnik: {poslednja.korisnik}</p>
              <a class="a-link" href="#/podesavanja">Istorija izmena</a>
            </div>
          ) : <p class="a-muted">Još nema objava iz admina.</p>}
          <a class="a-link" href={SAJT} target="_blank" rel="noopener">Otvori sajt ↗</a>
        </Card>
        <Card title={`Šta još nedostaje (${gotovo}/${lista.length})`}>
          <ul class="a-checklist" role="list">
            {lista.map((x) => (
              <li class={x.ok ? 'is-ok' : ''}>
                <span class="a-checklist__mark" aria-hidden="true">{x.ok ? '✓' : '○'}</span>
                <a href={x.href}>{x.tekst}</a>
                <span class="a-sr">{x.ok ? ' (gotovo)' : ' (nedostaje)'}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
