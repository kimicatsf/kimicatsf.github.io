// Small pen drawings for the pocket guide. Origins sit on the baseline.
// The tower's clock and the cat on the roof match the buildings on the circuit.
const pen = '#442f23',
  red = '#bc502d',
  ivory = '#fff8df',
  teal = '#23625d',
  pink = '#da857e',
  blue = '#2e4d52',
  gold = '#efb44d';
const translate = (x, y, art, scale = 1) => `<g transform="translate(${x} ${y}) scale(${scale})">${art}</g>`;
const p = (d, fill = 'none', stroke = pen, w = 1) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
const circle = (x, y, r, fill, stroke = pen, w = 0.8) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
const n = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('');
const sea = `<g stroke-width=".85" fill="none" stroke="${teal}">
 <path d="M-36 1h14m-6 3h15M-8 4H3m5 0h9M14 1h16m-7 3h3m-39 3H1m7 0h6m-47-3h2"/>
 </g>`;
function tower(x) {
  return translate(
    x,
    0,
    p(
      'M-4 0v-7h.6v-10h.45v-11h1.85v2h2.2v-2h1.85v11h.45v10H4v7ZM-1.45-2h2.9v-7.8h-2.9Zm.23-10.8h2.44v-6h-2.44Zm.24-8.6h1.96V-24H-.98Z',
      red,
      '#80361d',
      0.6,
    ) + p('M-3.7-6h7.4m-6.7-10h6M-5 0H5', 'none', '#6b351f', 0.92),
  );
}
function gate() {
  const wire = p('M-42-7Q-30-10-21-25Q-.25-.2 21-25Q32-10 42-7', 'none', red, 1.28);
  return (
    sea +
    wire +
    n(13, (i) => {
      const x = (i - 6) * 3.06;
      return p('M' + x + ' -7.4V' + (-12.6 - 12.4 * (x / 21) ** 2), 'none', red, 0.62);
    }) +
    p('M-41-8h82v2h-82Z', red, '#80361d', 0.6) +
    tower(-21) +
    tower(21)
  );
}
function block() {
  const home = (c) =>
    p('M-7 0v-20l7-7 7 7V0Z', c, pen, 0.86) +
    p('M-8-19l8-8 8 8M-7-16H7M-7-9H7M-7-3H7', 'none', pen, 1.32) +
    p('M-5.5-15h8l1.5 1v12L2 0h-5l-2.5-2Z', ivory, pen, 0.72) +
    n(2, (k) =>
      translate(0, -12 + 6.5 * k, p('M-4.5-1h1.6V2h-1.6ZM-1.6-1H0V2h-1.6Zm3.25 0h1.5V2h-1.5Z', blue, 'none')),
    ) +
    p('M-2-19v-2q2-3 4 0v2Z', ivory, pen, 0.83) +
    p('M-5.5-8H4', 'none', teal);
  return (
    translate(-15, -4, home(teal)) +
    translate(0, -2, home(pink)) +
    translate(15, 0, home(gold)) +
    p('M-29 -5L24 1l8 .03M-18-1 8 2m-24 0 7 1', 'none', pen, 1.35) +
    p('M-3-28q-5-2-3-6l-.1-2 1.8 1.4 1.7-1.4v2q.2 2 2 2l1.3 3.2Q4-28.5 5-31q1.8 4-4 4Z', pen, pen, 0.7)
  );
}
function watch() {
  return (
    p('M-25 0h50M-32 3h26m5 0h15m5 0h7M-8 6H3', 'none', teal, 0.87) +
    p('M-21-4v-6h42v6l3 4h-48Z', ivory) +
    p('M-23-10l5-6h36l5 6Z', teal) +
    n(9, (i) => translate(i * 4.6 - 18.4, 0, p('M-1.1-2v-4a1.3 1.3 0 0 1 2.2 0v4Z', blue, 'none'))) +
    p('M-4-1v-33h8v33Z', ivory) +
    p('M-5-34l3-3v-3l2-4 2 4v3l3 3Z', teal) +
    p('M0-44v-3M-5-23H5M-4-31H4M-2-34v-1m2 1v-1m2 1v-1M-2-20v14m2-14v14m2-14v14') +
    circle(0, -27, 3, ivory) +
    p('M-1.2-25.2 0-27l1.15-1.16', 'none', pen, 0.85)
  );
}
function house() {
  return (
    p('M-24 1l6-5 5 1 3-2 7 .4 4-5L8-4l3-1 4 3 4 .6 4 2.4Z', teal) +
    p('M-11-4v-12H9V-4ZM-15-17l6-6H5l8 6Z', ivory) +
    p('M-15-17l6-6H6l7 6Z', red, pen) +
    p('M-8-5l2-23h8l1.5 23ZM-6-29v-7H2v7Z', ivory) +
    p('M-8-36l6-6 6 6ZM-8-28v-2H4v2Z', pen) +
    p('M-2-42v-2M-3.5-36v6m3-6v6M-8-30v-2h12v2', 'none', pen, 0.72) +
    p('M-4-4v-7a2 2 0 0 1 4 0v7Zm1-13h2v-4h-2Zm8 6h2v-3H5Zm-15 0h1v-3h-1Z', blue, 'none') +
    translate(0, 1, sea, 0.7)
  );
}
function arch() {
  return (
    p('M-19 0l4-9 5-2 2-9 7 6 6-4 3 2 9 1 3 15Z', teal) +
    p('M-13 0v-14l3-3H9l4 3V0Z', ivory) +
    p('M-14-14v-2h28v2ZM-7.6 0v-2.8a7.6 7.6 0 0 1 15.2 0V0Z', blue) +
    p('M-20 0h40m-33-4h3m20 0h3M-13-8h4m18 0h4m-17-2.5-1.5-2m9.5 2 1.5-2M0-11v-1.9')
  );
}
function trees() {
  const pine = (x, y, s) =>
    translate(
      x,
      y,
      p('M-7 0l5-9h-3l4-8h-2l3-7 3 7H1l4 8H2l5 9Z', teal, pen, 0.68) + p('M0 -11V2', ivory, pen, 0.84),
      s,
    );
  return pine(-9, 1, 0.68) + pine(2, 1, 1.12) + pine(10, 2, 0.7) + p('M-17 2h34m-25 2h14', 'none', pen, 0.76);
}
const bird = p('M-6-1.4Q-1.5-2 0 1q1.6-3.4 6-4', 'none', blue, 1.31);
function cutter() {
  return (
    p('M-13-4H13L7 1H-8Z', teal, pen, 0.86) +
    p('M2-6V-25L11-6ZM0-7H-11Q-8-16 0-20Z', ivory, pen, 0.71) +
    p('M2-24l6 1-6 2Z', red, red) +
    translate(0, 1, sea, 0.6)
  );
}
export const towns = [
  translate(241, 17, gate(), 0.96),
  translate(54, 15, block(), 0.92),
  translate(236, 194, watch(), 0.98),
  translate(-15, 151, house(), 0.95),
  translate(149, 121, arch(), 1),
  translate(-13, 74, cutter(), 0.81),
  translate(101, 92, trees(), 0.48),
  translate(170, 76, trees(), 0.5),
  translate(72, 149, trees(), 0.56),
  translate(209, 104, trees(), 0.56),
  translate(278, 182, bird, 0.88),
  translate(289, 177, bird, 0.55),
  translate(-48, 120, bird, 0.83),
  translate(-37, 113, bird, 0.6),
  translate(318, 198, cutter(), 1.25),
  translate(93, 219, cutter(), 0.69),
].join('');

// In local design units from the nose-graphics group in assets/kimi-single-seater.svg.
export const ink =
  '<path d="M14 32C33 25 55 40 76 40C90 40 106 31 120 27C137 22 154 17 165 22C177 27 174 44 187 48C196 51 207 49 223 53C241 57 252 60 268 53C291 43 305 23 333 8C336 6 339 7 336 11C322 24 317 43 300 52C282 62 269 72 248 72C233 72 223 68 208 68C183 68 167 65 155 48C148 37 137 38 118 45C100 52 89 58 72 56C53 54 48 41 16 36Q8 35 14 32Z"/><path d="M11 189C22 193 34 199 48 188C55 183 62 164 76 155C98 140 115 129 131 127C158 124 172 139 194 139C217 139 225 134 238 130C255 126 269 127 278 108C284 96 287 80 287 69C287 60 281 62 273 61L310 39C305 58 308 105 270 140C259 150 236 154 220 158C199 163 182 160 158 155C134 149 122 150 102 161C88 169 76 177 67 190C56 206 38 214 23 206C17 203 8 196 7 192Q6 187 11 189Z"/>';
