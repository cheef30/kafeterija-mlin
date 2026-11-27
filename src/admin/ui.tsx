import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { state } from './store';
import { REPO, branch } from './github';

let uid = 0;
const useId = (p = 'f') => useRef(`${p}-${++uid}`).current;

export function Field(props: { label: string; hint?: ComponentChildren; error?: string; children: (id: string) => ComponentChildren; required?: boolean }) {
  const id = useId();
  return (
    <div class={`a-field ${props.error ? 'is-error' : ''}`}>
      <label class="a-label" for={id}>{props.label}{props.required && <span class="a-req" aria-hidden="true"> *</span>}</label>
      {props.children(id)}
      {props.error ? <p class="a-error" role="alert">{props.error}</p> : props.hint ? <p class="a-hint">{props.hint}</p> : null}
    </div>
  );
}

type InputProps = Omit<JSX.HTMLAttributes<HTMLInputElement>, 'onInput' | 'value'> & { value: string | number | null | undefined; onValue: (v: string) => void };
export function Input({ value, onValue, ...rest }: InputProps) {
  return <input class="a-input" value={value ?? ''} onInput={(e) => onValue((e.target as HTMLInputElement).value)} {...(rest as any)} />;
}

export function TextArea({ value, onValue, rows = 4, ...rest }: { value: string; onValue: (v: string) => void; rows?: number; id?: string; maxLength?: number; placeholder?: string }) {
  return <textarea class="a-input a-textarea" rows={rows} value={value ?? ''} onInput={(e) => onValue((e.target as HTMLTextAreaElement).value)} {...rest} />;
}

export function Select<T extends string>({ value, onValue, options, id }: { value: T; onValue: (v: T) => void; options: { value: T; label: string }[]; id?: string }) {
  return (
    <select id={id} class="a-input a-select" value={value} onChange={(e) => onValue((e.target as HTMLSelectElement).value as T)}>
      {options.map((o) => <option value={o.value}>{o.label}</option>)}
    </select>
  );
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  const id = useId('t');
  return (
    <div class="a-toggle">
      <button id={id} type="button" role="switch" aria-checked={checked} class="a-switch" onClick={() => onChange(!checked)}>
        <span class="a-switch__knob" />
      </button>
      <label for={id}>
        <span class="a-toggle__label">{label}</span>
        {hint && <span class="a-hint">{hint}</span>}
      </label>
    </div>
  );
}

/** Unos više vrednosti (veličine, boje): Enter ili zarez dodaje. */
export function Chips({ values, onChange, presets = [], placeholder, id }: { values: string[]; onChange: (v: string[]) => void; presets?: string[]; placeholder?: string; id?: string }) {
  const [txt, setTxt] = useState('');
  const add = (v: string) => {
    const t = v.trim();
    if (t && !values.includes(t)) onChange([...values, t]);
    setTxt('');
  };
  return (
    <div class="a-chips">
      <div class="a-chips__box">
        {values.map((v, i) => (
          <span class="a-chip">
            {v}
            <button type="button" aria-label={`Ukloni ${v}`} onClick={() => onChange(values.filter((_, j) => j !== i))}>×</button>
          </span>
        ))}
        <input
          id={id}
          class="a-chips__input"
          value={txt}
          placeholder={values.length ? '' : placeholder}
          onInput={(e) => {
            const v = (e.target as HTMLInputElement).value;
            if (v.endsWith(',')) add(v.slice(0, -1)); else setTxt(v);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); add(txt); }
            if (e.key === 'Backspace' && !txt && values.length) onChange(values.slice(0, -1));
          }}
          onBlur={() => txt && add(txt)}
        />
      </div>
      {presets.length > 0 && (
        <div class="a-chips__presets">
          <span class="a-hint">Brzo dodaj:</span>
          {presets.filter((p) => !values.includes(p)).map((p) => (
            <button type="button" class="a-preset" onClick={() => onChange([...values, p])}>+ {p}</button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Btn({ children, variant = 'secondary', size, ...rest }: JSX.HTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'publish'; size?: 'sm' }) {
  return <button type="button" class={`a-btn a-btn--${variant} ${size === 'sm' ? 'a-btn--sm' : ''}`} {...(rest as any)}>{children}</button>;
}

export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ComponentChildren; footer?: ComponentChildren; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    const onCancel = (e: Event) => { e.preventDefault(); onClose(); };
    d.addEventListener('cancel', onCancel);
    return () => d.removeEventListener('cancel', onCancel);
  }, []);
  return (
    <dialog ref={ref} class={`a-modal ${wide ? 'a-modal--wide' : ''}`} aria-labelledby="a-modal-title">
      <header class="a-modal__head">
        <h2 id="a-modal-title">{title}</h2>
        <button type="button" class="a-icon-btn" aria-label="Zatvori" onClick={onClose}>×</button>
      </header>
      <div class="a-modal__body">{children}</div>
      {footer && <footer class="a-modal__foot">{footer}</footer>}
    </dialog>
  );
}

export function Confirm({ title, text, confirmLabel, onConfirm, onCancel, danger = true }: { title: string; text: ComponentChildren; confirmLabel: string; onConfirm: () => void; onCancel: () => void; danger?: boolean }) {
  return (
    <Modal title={title} onClose={onCancel} footer={<>
      <Btn onClick={onCancel}>Odustani</Btn>
      <Btn variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>{confirmLabel}</Btn>
    </>}>
      <div class="a-confirm">{text}</div>
    </Modal>
  );
}

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Sličica slike: nova (neobjavljena) iz memorije, objavljena sa sajta, a ako sajt još nije osvežen, sa GitHub-a. */
export function Thumb({ id, alt = '', w = 480, class: cls = '', fokus }: { id: string; alt?: string; w?: number; class?: string; fokus?: string }) {
  const local = state.pregledi.get(id);
  const [src, setSrc] = useState(local ?? `${BASE}/img/${id}-${w}.jpg`);
  useEffect(() => { setSrc(state.pregledi.get(id) ?? `${BASE}/img/${id}-${w}.jpg`); }, [id, local]);
  return (
    <img
      class={`a-thumb ${cls}`}
      src={src}
      alt={alt}
      loading="lazy"
      style={fokus ? { objectPosition: fokus } : undefined}
      onError={() => {
        const raw = `https://raw.githubusercontent.com/${REPO.owner}/${REPO.name}/${branch()}/public/img/${id}-480.jpg`;
        if (src !== raw) setSrc(raw);
      }}
    />
  );
}

export function Empty({ title, children }: { title: string; children?: ComponentChildren }) {
  return (
    <div class="a-empty">
      <p class="a-empty__title">{title}</p>
      {children}
    </div>
  );
}

export function PageHead({ title, desc, actions }: { title: string; desc?: ComponentChildren; actions?: ComponentChildren }) {
  return (
    <header class="a-page-head">
      <div>
        <h1>{title}</h1>
        {desc && <p class="a-page-head__desc">{desc}</p>}
      </div>
      {actions && <div class="a-page-head__actions">{actions}</div>}
    </header>
  );
}

export function Card({ title, children, actions, id }: { title?: string; children: ComponentChildren; actions?: ComponentChildren; id?: string }) {
  return (
    <section class="a-card" id={id}>
      {(title || actions) && (
        <header class="a-card__head">
          {title && <h2>{title}</h2>}
          {actions}
        </header>
      )}
      {children}
    </section>
  );
}

/** Pomeranje stavke u nizu (redosled). */
export function pomeri<T>(arr: T[], i: number, d: number): T[] {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const a = [...arr];
  [a[i], a[j]] = [a[j], a[i]];
  return a;
}

export const dinari = (n: unknown) =>
  typeof n === 'number' && Number.isFinite(n) ? `${n.toLocaleString('sr-Latn-RS')} RSD` : '';
