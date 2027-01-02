// Pattern pieces for Fetch. Coordinates on the nose and rolled cheeks
// are in arc length. The printed ink can bend without changing colour.
import { readFileSync } from 'node:fs';
import { group, cheek, rect, render } from '../vector.mjs';
import { randomStream, TAU } from '../../../coast/core/math.mjs';
const art = (name) => readFileSync(new URL('../../../assets/kimi-' + name + '.svg', import.meta.url), 'utf8');
const head = art('primary-color')
  .match(/<path [^>]+\/>/g)
  .slice(0, 24)
  .join('');
const paws = art('icon-paws');
const milk = '#fff6e5',
  sable = '#32241b',
  chestnut = '#785337',
  fawn = '#c59a6f',
  ear = '#efa2af',
  mint = '#a5cfbd',
  honey = '#f0b650';
const stitch = '#e7c495';
const fur = '#f4d3a4';
const dark = '#4e3528';
const path = (c, d) => `<path d="${d}" fill="${c}"/>`;
const pill = (x, y, a, b, c, t = 0) =>
  group(x, y, `<ellipse rx="${a}" ry="${b}" fill="${c}"/>`, `rotate(${t})`);
const pair = (fn) => [-1, 1].map(fn).join('');

function crown() {
  const spire =
    path(
      chestnut,
      'M3 4Q47 11 33 75 Q29 105 54 122 C72 144 43 158 34 184 Q29 190 23 198 C29 159 47 144 31 125 Q2 99 14 54 C18 39 15 24 3 4Z',
    ) +
    path(
      dark,
      'M53 8 C132 60 92 84 102 99 C124 123 102 158 71 183 C80 150 94 138 83 120 C54 76 88 92 53 8Z',
    ) +
    path(
      chestnut,
      'M128 22 C213 77 155 106 177 113 L230 132 Q175 193 123 190 Q159 168 162 140 Q136 146 116 160 C162 104 109 87 128 22Z',
    ) +
    path(dark, 'M272 47 Q313 82 209 103 Q283 130 344 95 Q354 65 272 47Z');
  return (
    pair((s) => group(0, 0, spire, 'scale(' + s + ' 1)')) +
    path(dark, 'M-14 113 Q16 61 22 117 Q21 152 1 180 Q-2 151-14 113Z')
  );
}

function cheeks() {
  const motif = cheek(312, 197, sable);
  const halo = group(189, 297, motif, 'rotate(-17) scale(1 .845)');
  const flick = path(chestnut, 'M193 287 Q245 198 354 165 Q335 232 261 242 Q221 263 193 287Z');
  return group(39, -23, flick, 'scale(.89 .95)') + halo;
}

function face() {
  const headstock =
    rect(-768, 0, 1536, 560, milk) +
    path(
      fur,
      'M-768 0 H768 V453 C666 478 357 552 195 390 Q183 364 204 307 Q190 163 45 216 L3 270 L-45 216 C-190 163-204 284-193 321 C-190 370-208 551-768 455Z',
    ) +
    pair((s) => group(0, 0, cheeks(), 'scale(' + s + ' 1)')) +
    crown();
  const ink = group(-187, 201.2, head, 'scale(1 .895)');
  return group(768, 0, headstock + ink);
}

// Variable-width rosettes. The dark side faces the spine on either
// flank. Leave pale room at the seams that run underneath the belly.
const random = randomStream(70703);
function rosette(x, y, a, b, tilt, plain = false) {
  const phase = random() * TAU;
  const lobe = 3 + Math.floor(random() * 3);
  function ring(w, h, off = 0) {
    let p = [];
    for (let i = 0; i < 34; i++) {
      const t = (i / 34) * TAU;
      const r = 1 - 0.24 * Math.cos(3 * t + phase) * Math.cos(t) + 0.118 * Math.sin(t * lobe + 0.517 * phase);
      p.push([w * Math.cos(t) * r, h * r * Math.sin(t) + off]);
    }
    return 'M' + p.map(([a, b]) => a.toFixed(2) + ' ' + b.toFixed(2)).join('L') + 'Z';
  }
  return group(
    x,
    y,
    path(chestnut, ring(a, b)) +
      (plain ? '' : path(fawn, ring(a * 0.681, b * 0.562, -b * 0.397))) +
      pill(a * 0.48, b * 0.591, a * 0.372, b * 0.474, dark, -25),
    'rotate(' + tilt + ')',
  );
}

function mantle() {
  let cape = rect(-12, -3, 856, 445, milk) + rect(-12, 51, 856, 337, fur, 65);
  for (let s of [-1, 1]) {
    const q = [];
    for (let i = 0; i < 8; i++) {
      let x = 184 + i * 77;
      if (i % 3 === 1) x += 6;
      q.push(rosette(x, 31 + random() * 22, 34 + random() * 8, 12 + random() * 11, 2 + random() * 24));
      q.push(rosette(x + 26, 87 + random() * 23, 17 + random() * 14, 10 + random() * 6, random() * 66 - 33));
      if (i < 6) q.push(rosette(x + 50, 141 + random() * 14, 9 + random() * 12, 8 + random() * 3, -16, true));
    }
    cape += group(0, 220, q.join(''), 'scale(1 ' + s + ')');
  }
  for (let i = 0; i < 4; i++) cape += rosette(195 + 131 * i, 220, 70, 10, 4 * random() - 2, false);
  // Bib colours go all the way around the shoulders.
  let k = 105;
  for (let [c, w] of [
    [dark, 33],
    [mint, 16],
    [honey, 6],
    [ear, 9],
    [milk, 6],
    [sable, 5],
  ]) {
    cape += rect(k - 1, -1, w + 1, 442, c);
    k += w;
  }
  return group(8, 574, cape);
}

function leg(id, x, reverse) {
  const marks = paws.split('id="pic-' + id + '-markings">')[1].split('</g>')[0];
  const ink =
    path(fur, 'M-74 -9H72V68 Q58 98 58 131 Q-30 185-74 152Z') +
    group(id === 'short' ? -360 : -132, 6, marks, id === 'short' ? 'scale(.93 1)' : '');
  const name = 'paw-' + id;
  const piece = rect(-76, 0, 153, 296, milk) + group(0, 6, ink, 'scale(' + (reverse ? -1 : 1) + ' 1)');
  return group(
    x,
    573,
    `<defs><clipPath id="${name}"><rect x="-76" width="153" height="296"/></clipPath></defs><g clip-path="url(#${name})">${piece}</g>`,
  );
}

function pads() {
  // The four toe pads tilt towards the centre. The heel is one lobed cushion.
  const shape = path(
    ear,
    'M0 -3 C31 -3 25 11 49 20 C90 31 87 82 50 79 C27 82 25 66 0 72 C-33 66 -55 96 -74 65 C-93 29-44 19-36 9 Q-21-4 0-3Z',
  );
  const toes = pair((s) => pill(s * 27, -52, 19, 30, ear, s * -12) + pill(s * 72, -24, 17, 24, ear, s * 16));
  return group(1380, 725, shape + toes);
}
function pinna() {
  return group(
    1272,
    843,
    path(fawn, 'M-9 -11H275V181H-9Z') +
      path(milk, 'M0 -6H238Q263 63 231 165 Q177 105 13 161 Q-11 109 0-6Z') +
      path(ear, 'M107 138 Q2 129 57 12 Q92 -12 173 14 Q208 71 182 140 Q154 120 107 138Z') +
      path('#da8386', 'M169 126Q103 87 95 110 Q139 56 169 108 Q168 39 140 6L170 10 Q197 80 169 126Z'),
  );
}
function hem() {
  // Six bands of fleece, from the twisted-paper tabs to the loose end.
  const rainbow = ['#3159ab', '#8e59af', '#e13d64', '#f18229', '#ffcf41', '#67b87d'];
  let s = rainbow.map((c, i) => rect(880, 884 + 22 * i, 146, 23, c)).join('');
  const colors = [
    milk,
    sable,
    fur,
    dark,
    honey,
    mint,
    ear,
    chestnut,
    fawn,
    stitch,
    '#944132',
    '#726596',
    '#366c71',
    '#bc5056',
    '#f79e3a',
    '#247f6b',
    '#405f94',
    '#764280',
    '#c74c74',
    '#35282e',
    '#f6d153',
    '#6d9680',
    '#ede2d5',
    '#3c4758',
  ];
  colors.forEach((c, i) => (s += rect(1040 + (i % 6) * 32, 888 + Math.floor(i / 6) * 32, 32, 32, c)));
  return s;
}
const cloth =
  rect(0, 0, 1536, 1024, milk) +
  face() +
  mantle() +
  leg('long', 951, false) +
  leg('short', 1143, true) +
  pads() +
  pinna() +
  hem();
render(1536, 1024, cloth, 'kite', 89);
