import { FIELD } from '../../coast/core/field.mjs';
import { render, word, rect, group, title, cheek, face, seven } from './vector.mjs';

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
function door({ no, name }) {
  const numerals = no
    .split('')
    .map((d, i) => group(i * 100, 0, `<path fill-rule="evenodd" fill="${sable}" d="${digits[d]}"/>`))
    .join('');
  const sign = rect(0, 0, 311, 162, milk) + group(14, 11, numerals, 'scale(1.423 1.402)');
  const tag = title(80, 28, name.length > 6 ? 28 : 34, milk, name.toUpperCase());
  return sign + group(350, 299, tag);
}
let artwork = FIELD.map((entry, i) =>
  group(512 * (i % 4), 352 * (i >> 2), door(entry) + group(2, 170, plate(entry, i))),
).join('');
// Registered artwork. White shapes with transparent backing are printed over
// the actual paint surface. The graphics coordinates live in studio/graphics.py.
artwork += group(5, 710, word(518, 176, milk));
artwork += group(538, 710, title(259, 112, 55, milk, 'SAN FRANCISCO', 'letter-spacing="5.1"'));
artwork += group(
  324,
  11,
  group(12, 82, title(77, 0, 51, milk, 'FETCH', 'letter-spacing="2"'), 'skewX(-14)') +
    title(91, 114, 19, mint, 'MOTORSPORT', 'letter-spacing="4"'),
);
artwork += group(1071, 710, cheek(264, 169, milk));
artwork += group(1344, 710, cheek(264, 169, sable));
artwork += group(1620, 710, face(310, 174));
artwork += group(
  8,
  899,
  rect(0, 0, 1020, 116, sable, 6) +
    rect(0, 109, 1020, 7, mint) +
    group(24, 11, word(243, 82, milk)) +
    title(650, 79, 63, milk, 'SAN FRANCISCO', 'letter-spacing="9.6"'),
);
artwork += group(1042, 906, title(323, 86, 91, milk, 'COAST CUP', 'letter-spacing="11"'));
artwork += group(1716, 906, title(158, 72, 61, milk, 'R • 18', 'letter-spacing="7"'));
render(2048, 1024, artwork, 'pit');
