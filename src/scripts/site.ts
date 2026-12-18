// Sav JavaScript sajta: kreda, krivulja prženja, mobilni meni, tabovi menija, filter Shop-a.
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* 1. Kredne ilustracije se iscrtavaju jednom, kad uđu u ekran. */
const chalks = document.querySelectorAll<SVGElement>('[data-chalk]');
if (reduce || !('IntersectionObserver' in window)) {
  chalks.forEach((c) => c.classList.add('is-drawn'));
} else {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) { e.target.classList.add('is-drawn'); io.unobserve(e.target); }
    }
  }, { threshold: 0.35 });
  chalks.forEach((c) => io.observe(c));
}

/* 2. Krivulja prženja prati skrol. Meri se tek kad je blizu ekrana (bez preračuna cele strane pri učitavanju). */
const curve = document.querySelector<HTMLElement>('[data-curve]');
if (curve && !reduce) {
  let ticking = false;
  let max = 0; // crta se samo napred: kad je jednom nacrtana, ostaje
  const draw = () => {
    ticking = false;
    const r = curve.getBoundingClientRect();
    const vh = window.innerHeight;
    max = Math.max(max, Math.min(1, Math.max(0, (vh * 0.95 - r.top) / (vh * 0.6))));
    curve.style.setProperty('--draw', String(1 - max));
    curve.style.setProperty('--dot', max > 0.97 ? '1' : '0');
    if (max >= 1) window.removeEventListener('scroll', onScroll);
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(draw); } };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect();
        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll();
      }
    }, { rootMargin: '0px 0px 25% 0px' });
    io.observe(curve);
  } else {
    curve.style.setProperty('--draw', '0');
    curve.style.setProperty('--dot', '1');
  }
}

/* 3. Mobilni meni (dialog). */
const dlg = document.getElementById('mob') as HTMLDialogElement | null;
const openBtn = document.querySelector<HTMLButtonElement>('[data-menu-open]');
if (dlg && openBtn) {
  openBtn.addEventListener('click', () => { dlg.showModal(); openBtn.setAttribute('aria-expanded', 'true'); });
  dlg.addEventListener('close', () => { openBtn.setAttribute('aria-expanded', 'false'); openBtn.focus(); });
  dlg.querySelector('[data-menu-close]')?.addEventListener('click', () => dlg.close());
  dlg.querySelectorAll('[data-menu-link]').forEach((a) => a.addEventListener('click', () => dlg.close()));
  openBtn.setAttribute('aria-expanded', 'false');
}

/* 4. Tabovi menija po lokaciji (stanje u URL-u: /meni#terazije). */
const tablist = document.querySelector<HTMLElement>('[role="tablist"]');
if (tablist) {
  const tabs = Array.from(tablist.querySelectorAll<HTMLAnchorElement>('[role="tab"]'));
  const ids = tabs.map((t) => t.dataset.id!);
  const select = (id: string, focus = false, push = true) => {
    if (!ids.includes(id)) id = ids[0];
    for (const t of tabs) {
      const on = t.dataset.id === id;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(`panel-${t.dataset.id}`);
      if (panel) panel.hidden = !on;
      if (on && focus) t.focus();
    }
    if (push && location.hash.slice(1) !== id) history.replaceState(null, '', `#${id}`);
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', (e) => { e.preventDefault(); select(t.dataset.id!); });
    t.addEventListener('keydown', (e) => {
      const k = e.key;
      let n = -1;
      if (k === 'ArrowRight') n = (i + 1) % tabs.length;
      if (k === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
      if (k === 'Home') n = 0;
      if (k === 'End') n = tabs.length - 1;
      if (n >= 0) { e.preventDefault(); select(tabs[n].dataset.id!, true); }
    });
  });
  const fromHash = () => {
    const h = decodeURIComponent(location.hash.slice(1));
    const id = ids.find((x) => h === x || h.startsWith(`${x}-`)) ?? ids[0];
    select(id, false, false);
    if (h.startsWith(`${id}-`)) document.getElementById(h)?.scrollIntoView();
  };
  window.addEventListener('hashchange', fromHash);
  fromHash();
}

/* 5. Filter proizvoda u Shop-u. */
const chips = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-filter]'));
if (chips.length) {
  const items = Array.from(document.querySelectorAll<HTMLElement>('[data-kategorija]'));
  const status = document.querySelector<HTMLElement>('[data-filter-status]');
  chips.forEach((chip) => chip.addEventListener('click', () => {
    const f = chip.dataset.filter!;
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
    let n = 0;
    for (const it of items) {
      const show = f === 'sve' || (f === 'limitirano' ? it.dataset.limitirano === 'true' : it.dataset.kategorija === f);
      it.hidden = !show;
      if (show) n++;
    }
    if (status) status.textContent = `Prikazano proizvoda: ${n}`;
  }));
}

/* 6. Forma za upit: šalje se bez osvežavanja strane (bez JS-a radi kao običan POST na /upit/). */
document.querySelectorAll<HTMLFormElement>('form[data-upit]').forEach((form) => {
  const ok = form.nextElementSibling as HTMLElement | null;
  const btn = form.querySelector<HTMLButtonElement>('button[type="submit"]');
  const prikazi = (greske: Record<string, string>, opsta: string | null) => {
    form.querySelectorAll<HTMLElement>('[data-err]').forEach((el) => {
      const k = el.dataset.err!;
      const msg = k === 'opsta' ? opsta : greske[k];
      el.textContent = msg ?? '';
      el.hidden = !msg;
      const polje = form.elements.namedItem(k);
      if (polje instanceof HTMLElement && k !== 'opsta') {
        if (msg) polje.setAttribute('aria-invalid', 'true'); else polje.removeAttribute('aria-invalid');
      }
    });
    const prva = Object.keys(greske)[0];
    const el = prva ? form.elements.namedItem(prva) : null;
    if (el instanceof HTMLElement) el.focus();
    else if (opsta) form.querySelector<HTMLElement>('[data-err="opsta"]')?.scrollIntoView({ block: 'center' });
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!btn || btn.disabled) return;
    btn.disabled = true;
    btn.textContent = 'Šaljem…';
    try {
      const res = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
      const data = await res.json();
      if (data.ok) {
        form.hidden = true;
        if (ok) { ok.hidden = false; ok.focus(); }
        return;
      }
      const tok = form.elements.namedItem('token');
      if (tok instanceof HTMLInputElement && data.token) tok.value = data.token; // nov potpis za ponovno slanje
      prikazi(data.greske ?? {}, data.opsta ?? null);
    } catch {
      prikazi({}, 'Upit nije poslat: nema veze sa serverom. Proverite internet i pokušajte ponovo, ili nas pozovite.');
    } finally {
      btn.disabled = false;
      btn.textContent = btn.dataset.label ?? 'Pošalji upit';
    }
  });
});
