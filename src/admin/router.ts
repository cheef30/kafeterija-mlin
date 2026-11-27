import { useEffect, useState } from 'preact/hooks';

const trenutna = () => (location.hash.replace(/^#/, '') || '/');

export function navigate(path: string) {
  location.hash = path;
}

export function useRoute(): string {
  const [r, setR] = useState(trenutna());
  useEffect(() => {
    const on = () => { setR(trenutna()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return r;
}
