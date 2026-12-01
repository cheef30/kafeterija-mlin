// Logo МЛИН, iscrtan po originalu sa šolja i kesa kafe (štampa klijenta).
// Okvir je kutija ručnog mlina sa zaobljenim uglovima. Ručica izlazi iz sredine gornje ivice,
// ide udesno pa gore i završava se kratkom drškom. Ispod okvira stoji „КАФЕТЕРИЈА” masnim verzalom.
// Koordinate: visina slova 100 jedinica, slova počinju na x = 0.

const LETTERS = [
  // М: spoljne noge uspravne, srednji „V” se spušta do oko 3/4 visine
  'M0 100V0h22l25 50 25-50h22v100H75V36L54 78H40L19 36v64z',
  // Л: leva noga koso, desna uspravno
  'M118 100L151 0h49v100h-19V18h-16l-27 82z',
  // И
  'M224 0h19v62L294 0h20v100h-19V38L244 100h-20z',
  // Н
  'M338 0h19v41h42V0h19v100h-19V58h-42v42h-19z',
];
const LETTERS_W = 418;

// Okvir (kutija mlina): odnos širine i visine kao na originalu
const STROKE = 10;
const FRAME = { x: -45, y: -43, w: 508, h: 186, r: 14 };
// Ručica: osovina na sredini okvira, krak do 83 % širine, drška na vrhu
const PIVOT_X = FRAME.x + FRAME.w * 0.5;
const ARM_Y = FRAME.y - 46;
const ARM_END = FRAME.x + FRAME.w * 0.83;
const KNOB_Y = ARM_Y - 30;

// „КАФЕТЕРИЈА”: verzal, visina 22 (pre skaliranja), debela linija
const TAG_GLYPHS = {
  К: { w: 15, d: 'M2 0V22M2 12L14 0M6 8.5L15 22' },
  А: { w: 17, d: 'M0.5 22L8.5 0L16.5 22M3.8 13.5H13.2' },
  Ф: { w: 20, d: 'M10 0V22M10 4.5C-1.5 4.5 -1.5 17.5 10 17.5C21.5 17.5 21.5 4.5 10 4.5' },
  Е: { w: 13, d: 'M13 0H2V22H13M2 11H11.5' },
  Т: { w: 15, d: 'M0 0H15M7.5 0V22' },
  Р: { w: 14, d: 'M2 22V0H8C15.5 0 15.5 12.5 8 12.5H2' },
  И: { w: 15, d: 'M2 0V22L13 0V22' },
  Ј: { w: 12, d: 'M10 0V15C10 23 1 23 0.5 16.5' },
};
const TAG = 'КАФЕТЕРИЈА';
const TAG_SCALE = 1.2;
const TAG_W = FRAME.w * 0.72;
const TAG_Y = FRAME.y + FRAME.h + STROKE / 2 + 22;
const TAG_H = 22 * TAG_SCALE;

function tagline() {
  const glyphs = [...TAG].map((c) => TAG_GLYPHS[c]);
  const total = glyphs.reduce((s, g) => s + g.w * TAG_SCALE, 0);
  const gap = (TAG_W - total) / (glyphs.length - 1);
  let x = LETTERS_W / 2 - TAG_W / 2;
  return glyphs
    .map((g) => {
      const p = `<path transform="translate(${x.toFixed(2)} ${TAG_Y}) scale(${TAG_SCALE})" d="${g.d}"/>`;
      x += g.w * TAG_SCALE + gap;
      return p;
    })
    .join('');
}

const letters = (color) =>
  `<g fill="${color}" stroke="${color}" stroke-width="1.2" stroke-linejoin="round">${LETTERS.map((d) => `<path d="${d}"/>`).join('')}</g>`;
const tag = (color) =>
  `<g fill="none" stroke="${color}" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round">${tagline()}</g>`;

/**
 * @param {object} o
 * @param {string} [o.color] boja (podrazumevano currentColor)
 * @param {boolean} [o.tagline] da li ide „КАФЕТЕРИЈА” ispod
 * @param {string} [o.title] pristupačni naziv
 * @param {string} [o.className]
 * @param {boolean} [o.crank] da li ručica dobija klase za animaciju
 * @param {boolean} [o.frame] false = samo slova (bez okvira i ručice)
 */
export function wordmarkSVG({ color = 'currentColor', tagline: withTag = true, title = 'Kafeterija Mlin', className = '', crank = false, frame = true } = {}) {
  const aria = title ? `role="img" aria-label="${title}"` : 'aria-hidden="true" focusable="false"';
  const head = (vb) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" class="${className}" ${aria} fill="none">` + (title ? `<title>${title}</title>` : '');
  const pad = 12;

  if (!frame) {
    const maxY = withTag ? TAG_Y + TAG_H + pad : 100 + pad;
    return head(`${-pad} ${-pad} ${LETTERS_W + 2 * pad} ${maxY + pad}`) + letters(color) + (withTag ? tag(color) : '') + `</svg>`;
  }

  const minX = FRAME.x - STROKE / 2 - pad;
  const minY = KNOB_Y - 8 - pad;
  const maxX = FRAME.x + FRAME.w + STROKE / 2 + pad;
  const maxY = withTag ? TAG_Y + TAG_H + 3 + pad : FRAME.y + FRAME.h + STROKE / 2 + pad;
  const arm =
    `<g class="${crank ? 'mlin-crank' : ''}" data-pivot="${PIVOT_X}">` +
    `<path d="M${PIVOT_X} ${ARM_Y}H${ARM_END}V${KNOB_Y}"/>` +
    `<path class="${crank ? 'mlin-knob' : ''}" d="M${ARM_END - 19} ${KNOB_Y}H${ARM_END + 19}" stroke-width="15"/>` +
    `</g>`;
  return (
    head(`${minX} ${minY} ${maxX - minX} ${maxY - minY}`) +
    letters(color) +
    `<g stroke="${color}" stroke-width="${STROKE}" stroke-linecap="round" stroke-linejoin="round">` +
    `<rect x="${FRAME.x}" y="${FRAME.y}" width="${FRAME.w}" height="${FRAME.h}" rx="${FRAME.r}"/>` +
    `<path d="M${PIVOT_X} ${FRAME.y}V${ARM_Y}"/>` +
    arm +
    `</g>` +
    (withTag ? tag(color) : '') +
    `</svg>`
  );
}
