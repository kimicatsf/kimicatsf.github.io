// Original botanical plates for the street gardens. Red is coverage,
// green is the leaf / corolla relief, blue selects the disk florets.
// Keep all three premultiplied when filtering the smallest leaves.
import { render } from './vector.mjs';
import { randomStream, TAU } from '../../coast/core/math.mjs';

const rng = randomStream(303177);
const jitter = (k) => (rng() - 0.5) * k * 2;
const ink = (value, disk = 0) => 'rgb(255,' + Math.round(value) + ',' + disk + ')';
const petal = (path, k, extra = '') =>
  `<path d="${path}" fill="${typeof k === 'number' ? ink(k) : k}" ${extra}/>`;
const vein = (path, k, width, opacity = 0.6) =>
  `<path d="${path}" fill="none" stroke="${ink(k)}" stroke-width="${width}" opacity="${opacity}" stroke-linecap="round"/>`;
const turn = (deg, inside) => `<g transform="rotate(${deg} 128 128)">${inside}</g>`;
function grade(name, tones) {
  return `<linearGradient id="${name}" x1="0" y1="1" x2=".12" y2=".03">${tones.map((v, i) => `<stop offset="${i / (tones.length - 1)}" stop-color="${ink(v)}"/>`).join('')}</linearGradient>`;
}
const defs =
  grade('blade', [88, 134, 174, 203, 226]) +
  grade('bell', [92, 139, 223, 208, 232]) +
  grade('ray', [97, 139, 202, 246]);
function rosette() {
  const one = (x, y, a, scale, w) => {
    let s = petal(
      'M 124 248 C122 144 77 120 80 89 Q85 94 80 80 C62 36 97 10 111 15 Q124 6 127 12 Q155 7 170 39 C187 79 161 90 175 92 C166 112 132 146 132 248Z',
      'url(#blade)',
    );
    s += petal(
      'M128 245 C131 130 109 92 127 12 Q155 7 170 39 C187 79 161 90 175 92 C166 112 132 146 132 245Z',
      77,
      'opacity=".21"',
    );
    for (let i = 0; i < 8; i++)
      for (const z of [-1, 1]) {
        const Y = 143 - i * 14,
          spread = z * (38 - 0.008 * (Y - 103) ** 2);
        s += vein(`M126 ${Y} q${spread * 0.33} -12 ${spread} -31`, 233, 1.3, 0.36);
      }
    s += vein('M128 247 C131 130 109 92 127 14', 252, 2.5);
    return `<g transform="translate(${x} ${y}) rotate(${a}) scale(${w} ${scale}) translate(-128 -248)">${s}</g>`;
  };
  return one(125, 254, -32, 0.746, 0.74) + one(130, 250, 34, 0.71, 0.763) + one(126, 256, 1, 1.009, 1.05);
}
function frond() {
  let s = vein('M128 256 Q145 181 123 18', 178, 6, 1);
  for (let i = 0; i < 6; i++)
    for (const side of [-1, 1]) {
      const y = 212 - i * 29 + jitter(6),
        x = 130 + 4 * Math.sin(i * 0.91);
      const a = side * (59 - i * 5 + jitter(4));
      const len = 0.86 - 0.074 * i + (i === 0 ? -0.103 : 0);
      let body = vein('M0 2 Q-7 -32 0 -97', 170, 5, 1);
      for (let j = 0; j < 5; j++) {
        const d = j === 4 ? 0 : (j % 2 ? 1 : -1) * (32 + jitter(12));
        const t = -(26 + j * 16 + jitter(5));
        body += `<g transform="translate(-3 ${t}) rotate(${d})">${petal('M-1 3Q-8 -25 -18 -42Q-25 -56 -12 -51L-5 -33Q-5 -66 3 -62Q8 -62 4 -33Q21 -56 19 -42Q3 -17 3 2Z', 153 + rng() * 83)}${vein('M0 1L2 -51', 244, 1.6, 0.55)}</g>`;
      }
      s += `<g transform="translate(${x} ${y}) rotate(${a}) scale(${len})">${body}</g>`;
    }
  s += petal('M128 68Q89 19 109 27L121 36Q110 0 124 3Q131 5 127 34Q154 0 142 35Z', 225);
  return s;
}
function daisy() {
  let s = '';
  for (let i = 0; i < 82; i++) {
    const length = 0.777 + 0.221 * rng(),
      w = 0.666 + 0.731 * rng();
    s += turn(
      i * 137.507 + jitter(1.5),
      `<g transform="translate(128 128) scale(${w} ${length})">${petal('M-1 -22 C-2 -67 -11 -102 -8 -116 Q-6 -126 -3 -122 Q1 -130 4 -120 C6 -110 3 -44 2 -23Z', 'url(#ray)')}${vein('M-1 -32Q-2 -56 -5 -118', 102 + jitter(42), 1.7, 0.6)}</g>`,
    );
  }
  s += '<circle cx="128" cy="128" r="44" fill="rgb(255,120,255)"/>';
  for (let i = 0; i < 251; i++) {
    const a = i * 2.399963,
      r = 2.71 * Math.sqrt(i),
      x = 127.5 + r * Math.cos(a),
      y = 128 + r * Math.sin(a);
    s += `<circle cx="${x}" cy="${y}" r="2.73" fill="${ink(182 + jitter(56), 255)}"/><circle cx="${x - 0.9}" cy="${y - 1}" r=".98" fill="${ink(248, 245)}"/>`;
  }
  return s;
}
function bell() {
  const p =
    'M46 253C39 224 8 135 8 80Q8 52 23 35Q43 25 50 24Q56 26 80 13Q112 4 117 11Q126 1 159 11Q177 18 193 15Q213 23 230 48Q253 73 240 125C237 138 222 205 213 254Z';
  let s = `<clipPath id="cup"><path d="${p}"/></clipPath>${petal(p, 'url(#bell)')}<g clip-path="url(#cup)">`;
  for (let i = 0; i < 77; i++) {
    const x = (i * 254) / 77,
      f = x - 128;
    s += vein(
      `M${x} 0 Q${x + jitter(13)} 97 ${128 + f * 0.561} 256`,
      i % 2 ? 244 : 112,
      0.86 + rng() * 3.9,
      rng() * 0.49,
    );
  }
  return s + '</g>';
}
const art = [rosette(), frond(), daisy(), bell()].map(
  (drawing, i) => `<svg x="${i * 192}" width="192" height="192" viewBox="0 0 256 256">${drawing}</svg>`,
);
render(768, 192, `<defs>${defs}</defs><rect width="768" height="192" fill="#000"/>${art.join('')}`, 'petals');
