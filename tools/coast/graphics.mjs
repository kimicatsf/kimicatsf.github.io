import { ink } from './lettering.mjs';
import { FIELD } from '../../coast/core/field.mjs';
import { render, word, rect, group, title, cheek, face, seven, paw } from './vector.mjs';

const gold = '#FEC357',
  dark = '#231B18',
  milk = '#FFF6E5',
  mint = '#A5CFBD',
  sable = '#32241B';
const digits = {
  1: 'M45 0H85L60 100H31L50 24L24 33L30 10Z',
  2: 'M20 0H84Q103 0 98 18L93 37Q91 45 83 49L35 79H83L78 100H0L5 78Q7 69 16 64L66 33L69 21H16Z',
  3: 'M21 0H86Q103 0 99 17L94 35Q92 44 80 48Q91 52 88 62L83 83Q78 100 59 100H0L5 79H51L56 59H20L25 39H61L66 21H16Z',
  4: 'M53 0H87L43 56H59L65 32H92L86 56H98L93 77H81L75 100H47L53 77H1L6 57Z',
  6: 'M47 0H100L95 21H53Q46 21 44 27L41 39H75Q94 39 90 56L83 83Q79 100 61 100H15Q-2 100 3 82L18 20Q23 0 47 0ZM36 59L31 79H56L61 59Z',
  7: seven,
};
function plate({ plate }, i) {
  const sticker = i ? '26' : '07';
  return (
    rect(1, 1, 340, 164, '#1F1E21', 12) +
    '<rect x="7" y="7" width="328" height="152" rx="9" fill="none" stroke="#95754A" stroke-width="2.5"/>' +
    title(171, 34, 24, gold, 'CALIFORNIA', 'letter-spacing="1.3"') +
    group(
      171,
      125,
      title(0, 0, 93, gold, plate, 'letter-spacing="4"'),
      'scale(' + 0.65 * (6.65 / plate.length) + ',1)',
    ) +
    title(171, 151, 13, milk, 'SAN FRANCISCO', 'letter-spacing="3"') +
    rect(13, 14, 38, 22, milk, 3) +
    title(32, 31, 16, dark, 'JUL') +
    rect(288, 14, 38, 22, i ? mint : '#EFA2AF', 3) +
    title(307, 31, 18, dark, sticker)
  );
}
const shape = (d, c) => `<path d="${d}" fill="${c}"/>`;
const disk = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const spray = (n, f) =>
  Array.from({ length: n }, (_, i) => group(0, 0, f(i), 'rotate(' + (360 / n) * i + ')')).join('');
const streaks = (c) => Array.from({ length: 3 }, (_, i) => rect(0, 6 * i, 23 - 3 * i, 3, c)).join('');
const goldInk = '#ffca51',
  vermilion = '#f54726';
const italic = (x, y, w, h, text, color, slant = -13) =>
  group(
    x,
    y,
    ink(-0.5 * h * Math.tan((-slant * Math.PI) / 180), 0, h, text, color, w, 958, false, -0.034),
    `skewX(${slant})`,
  );
function petal() {
  return group(
    0,
    0,
    spray(7, () => `<ellipse cx="0" cy="-25" rx="12" ry="21" fill="${milk}"/>`) +
      disk(0, 0, 15, '#d45161') +
      disk(0, 0, 9, goldInk),
  );
}
// The same fictional local businesses have signs along the waterfront.
// Preserve their lettering on enamel, vinyl and the garages.
function logos(i) {
  switch (i) {
    case 0:
      return word(320, 104, milk);
    case 1:
      return (
        group(
          46,
          55,
          disk(0, 0, 40, '#f48128') +
            disk(0, 0, 35, goldInk) +
            shape('M-28 3Q-21-26 11-28Q-11-22-28 3', milk) +
            shape('M0-36Q-6-59-32-51Q-22-35 0-36', '#86be72') +
            shape('M-4-37Q12-59 30-44Q19-32-4-37', mint),
        ) + ink(204, 85, 69, 'SUNNY', milk, 222, 927, false, -0.042)
      );
    case 2:
      return (
        group(46, 53, petal(), 'scale(.92)') + ink(199, 79, 54, 'Kiki Dee', milk, 227, 764, true, -0.024)
      );
    case 3:
      return (
        ink(131, 81, 55, 'TAO TAO', milk, 247, 745, true, 0.011) +
        group(
          287,
          51,
          rect(-24, -35, 48, 70, vermilion, 4) +
            shape('M-18 3H18Q17 19 6 20V23H-6V20Q-18 16-18 3', milk) +
            shape('M-9-3Q-18-9-9-18L-8-25Q1-15-7-10ZM4-3Q-4-10 5-18L6-25Q15-17 6-10Z', milk),
        )
      );
    case 4:
      return (
        group(
          2,
          14,
          shape('M30 0L61 37L15 76H0L44 37L14 0Z', goldInk) +
            shape('M57 0L87 37L41 76H26L70 37L40 0Z', '#f85c2b'),
        ) + italic(201, 86, 210, 69, 'BRAVO', milk, -11)
      );
    case 5:
      return (
        ink(75, 85, 66, 'DEE', milk, 134, 932, false, -0.041) +
        ink(247, 85, 66, 'DEE', milk, 134, 932, false, -0.041) +
        shape('M161 19L174 37L161 54L148 37Z M161 56L174 73L161 90L148 73Z', goldInk)
      );
    case 6:
      return (
        group(7, 14, shape('M19 0H60L0 77Z', '#b690ee') + shape('M19 77H53L69 9Z', milk)) +
        italic(187, 89, 223, 73, 'DIESEL', milk, -12)
      );
    case 7:
      return (
        ink(160, 80, 76, 'OSCAR', milk, 304, 971, false, -0.024) +
        rect(10, 89, 59, 6, vermilion) +
        rect(76, 89, 52, 6, goldInk) +
        rect(135, 89, 175, 6, mint)
      );
  }
  throw Error('missing crest');
}
const sponsors = [
  ['FETCH', 'TOY COMPANY'],
  ['SUN TAO', 'CALIFORNIA CITRUS'],
  ['FLOWERS', 'DOUBLE TAKE'],
  ['PACIFIC', 'TEA HOUSE'],
  ['GATE 7', 'GOODS & FREIGHT'],
  ['DOUBLE', 'DOWN'],
  ['26', 'MOTOR WORKS'],
  ['7 • 7', 'MOTOR WORKS'],
];
function minor(i) {
  const [name, label] = sponsors[i];
  return (
    italic(73, 38, name.length < 4 ? 75 : 126, 32, name, milk) +
    ink(73, 58, 13, label, milk, 132, 803, false, 0.077)
  );
}
function door({ no, name }, i) {
  const numerals = no
    .split('')
    .map((d, i) => group(i * 100, 0, `<path fill-rule="evenodd" fill="${sable}" d="${digits[d]}"/>`))
    .join('');
  const sign = rect(0, 0, 311, 162, milk) + group(14, 11, numerals, 'scale(1.423 1.402)');
  const tag = ink(79, 32, 26, name.toUpperCase(), milk, Math.min(name.length * 30, 150), 772, false, 0.021);
  return group(183, 1, sign) + group(345, 282, tag) + group(180, 164, logos(i)) + group(181, 276, minor(i));
}
let artwork = FIELD.map((entry, i) =>
  group(512 * (i % 4), 352 * (i >> 2), door(entry, i) + group(167, 5, plate(entry, i), 'rotate(90)')),
).join('');
// Scrutineering stamp, class sticker and arrow towards the tow loop.
artwork += group(
  9,
  721,
  shape('M1 144L33 4L59 34L118 27L120 63L78 64L88 86Z', milk) +
    shape('M9 133L36 19L55 42L110 35L111 56L58 64L76 83Z', vermilion),
);
artwork += group(
  152,
  824,
  rect(0, 0, 134, 58, milk, 4) + rect(4, 4, 126, 50, '#157361', 3) + italic(67, 45, 99, 31, 'CUP', milk),
);
artwork += group(
  335,
  854,
  disk(0, 0, 33, milk) +
    disk(0, 0, 30, '#338070') +
    disk(0, 0, 24, milk) +
    group(-21, -15, cheek(42, 29, sable)),
);
artwork += group(
  148,
  718,
  group(0, 11, streaks(mint), 'scale(1.74 1.28)') +
    italic(94, 44, 95, 36, 'BAY', milk) +
    ink(76, 74, 17, 'MOTOR SPORT', milk, 136, 941, false, 0.064) +
    rect(166, 9, 2, 70, milk) +
    ink(273, 43, 27, 'Six Freckles', milk, 176, 713, true) +
    ink(273, 75, 18, 'SARDINES', mint, 168, 847, false, 0.222),
);
artwork += group(538, 710, ink(259, 107, 39, 'SAN FRANCISCO', milk, 508, 782, false, 0.108));
artwork += group(1071, 710, cheek(264, 169, milk));
artwork += group(1344, 710, cheek(264, 169, sable));
artwork += group(1620, 710, face(310, 174));
artwork += group(1940, 755, paw(98, 68));
artwork += group(
  8,
  899,
  rect(0, 0, 1020, 116, sable, 6) +
    rect(0, 109, 1020, 7, mint) +
    group(24, 11, word(243, 82, milk)) +
    title(650, 79, 63, milk, 'SAN FRANCISCO', 'letter-spacing="9.6"'),
);
artwork += group(1042, 906, title(323, 86, 91, milk, 'COAST CUP', 'letter-spacing="11"'));
artwork += group(1716, 906, title(158, 72, 61, milk, 'R • 14', 'letter-spacing="7"'));
render(2048, 1024, artwork, 'pit');
