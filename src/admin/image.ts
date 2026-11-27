// Obrada fotografija u browseru, pre slanja na sajt:
// ispravna rotacija (EXIF), smanjivanje na 480 do 2400 px, WebP + JPG (+ AVIF ako browser ume),
// uklanjanje svih metapodataka (GPS, uređaj) jer se slika ponovo crta na canvas.

const SIRINE = [480, 720, 960, 1600, 2400];

export interface ObradjenaSlika {
  w: number;
  h: number;
  sirine: number[];
  formati: ('avif' | 'webp' | 'jpg')[];
  bg: string;
  fajlovi: { ime: string; blob: Blob }[];
  pregled: Blob;
}

let avifPodrzan: boolean | null = null;
async function podrzavaAvif(): Promise<boolean> {
  if (avifPodrzan !== null) return avifPodrzan;
  const c = document.createElement('canvas');
  c.width = c.height = 8;
  const b = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/avif', 0.5));
  avifPodrzan = !!b && b.type === 'image/avif';
  return avifPodrzan;
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return { c, ctx };
}

/** Kvalitetno smanjivanje: postepeno, po pola, da slika ne bude zrnasta. */
function smanji(src: CanvasImageSource, sw: number, sh: number, tw: number): HTMLCanvasElement {
  let cur: CanvasImageSource = src;
  let cw = sw, ch = sh;
  while (cw / 2 >= tw) {
    const nw = Math.round(cw / 2), nh = Math.round(ch / 2);
    const { c, ctx } = canvas(nw, nh);
    ctx.drawImage(cur, 0, 0, nw, nh);
    cur = c; cw = nw; ch = nh;
  }
  const th = Math.round((sh / sw) * tw);
  const { c, ctx } = canvas(tw, th);
  ctx.drawImage(cur, 0, 0, tw, th);
  return c;
}

const toBlob = (c: HTMLCanvasElement, type: string, q: number) =>
  new Promise<Blob>((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('Kodiranje nije uspelo'))), type, q));

export async function obradi(file: File, id: string, onProgress?: (p: number) => void): Promise<ObradjenaSlika> {
  if (!file.type.startsWith('image/')) throw new Error('Fajl nije slika.');
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
  } catch {
    throw new Error('Ovaj format slike browser ne može da otvori. Pošaljite JPG, PNG ili WebP.');
  }
  const w0 = bmp.width, h0 = bmp.height;
  if (w0 < 400) throw new Error(`Slika je premala (${w0} px). Potrebno je bar 800 px širine.`);

  const max = Math.min(w0, 2400);
  const sirine = SIRINE.filter((s) => s < max);
  sirine.push(max);
  const avif = await podrzavaAvif();
  const formati: ObradjenaSlika['formati'] = avif ? ['avif', 'webp', 'jpg'] : ['webp', 'jpg'];

  // dominantna boja za pozadinu dok se slika učitava
  const mali = smanji(bmp, w0, h0, 16);
  const d = mali.getContext('2d')!.getImageData(0, 0, mali.width, mali.height).data;
  let r = 0, g = 0, b = 0;
  for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
  const n = d.length / 4;
  const bg = `rgb(${Math.round(r / n)} ${Math.round(g / n)} ${Math.round(b / n)})`;

  const fajlovi: ObradjenaSlika['fajlovi'] = [];
  let pregled: Blob | null = null;
  const ukupno = sirine.length * formati.length;
  let gotovo = 0;
  for (const sw of sirine) {
    const c = smanji(bmp, w0, h0, sw);
    for (const f of formati) {
      const blob = await toBlob(c, f === 'jpg' ? 'image/jpeg' : `image/${f}`, f === 'avif' ? 0.55 : f === 'webp' ? 0.78 : 0.8);
      fajlovi.push({ ime: `${id}-${sw}.${f}`, blob });
      if (f === 'jpg' && (sw === 480 || !pregled)) pregled = blob;
      gotovo++;
      onProgress?.(gotovo / ukupno);
    }
  }
  bmp.close();
  const h = Math.round((h0 / w0) * max);
  return { w: max, h, sirine, formati, bg, fajlovi, pregled: pregled! };
}
