// Fine print for the yoke, gauntlets and road book.
import { printGloves } from './gauntlets.mjs';
import { Circuit } from '../../coast/core/ground.mjs';
import { dashboardPoint } from '../../coast/view/instruments.mjs';
import { group, render, rect, title, seven, word, cheek } from './vector.mjs';

const milk = '#fff6e5',
  mint = '#a5cfbd',
  cerise = '#efa2af',
  honey = '#f0b650';
const route = new Circuit();
function path(begin, end, color, width, dash = '') {
  const points = [];
  for (let s = begin; s < end + 3; s += 3) {
    const { x, z } = route.frame(Math.min(end, s));
    const q = dashboardPoint(x, z);
    points.push(q.x.toFixed(2) + ',' + q.y.toFixed(2));
  }
  return `<path d="M${points.join(' L')}" fill="none" stroke="${color}" stroke-linecap="round" stroke-linejoin="round" stroke-width="${width}" stroke-dasharray="${dash || 'none'}"/>`;
}
function tag() {
  const start = route.frame(route.start),
    point = dashboardPoint(start.x, start.z);
  const stamp = group(
    36,
    45,
    `<path d="${seven}" fill="${milk}"/>` + group(80, 0, `<path d="${seven}" fill="${milk}"/>`),
    'scale(1.17)',
  );
  const grid = Array.from({ length: 36 }, (_, i) =>
    rect(
      70 + (i % 12) * 10,
      198 + 10 * Math.floor(i / 12),
      10,
      10,
      (i + Math.floor(i / 12)) % 2 ? '#302d2d' : '#ddddda',
    ),
  ).join('');
  return (
    rect(0, 0, 736, 304, '#161a1b', 13) +
    rect(14, 14, 708, 276, '#252d2b', 6) +
    rect(23, 23, 690, 258, '#10181a', 3) +
    stamp +
    grid +
    path(0, route.length, '#07100e', 25) +
    path(0, route.gravel, milk, 11) +
    path(route.gravel, route.length, honey, 9, '14 13') +
    group(
      point.x,
      point.y,
      rect(-2, -16, 5, 32, cerise),
      'rotate(' + (Math.atan2(start.fz, start.fx) * 180) / Math.PI + ')',
    ) +
    title(482, 266, 20, mint, 'C O A S T   /   S A N   F R A N C I S C O')
  );
}

const lower = [
  'M20 22L16 10L30 17L46 10L44 25C57 53 9 52 20 22M9 25L18 28M48 28L56 25M30 33L32 34L34 33',
  'M14 9L50 31L14 53Z',
  'M40 12H31A16 16 0 1 0 31 44H45M39 37L48 44L39 51 M31 12L38 5 M31 12L38 19',
  'M7 17L23 10L40 17L55 10V47L40 54L23 47L7 54Z M23 10V47 M40 17V54',
  'M12 20H37V44H12Z M37 25L50 16V48L37 39Z',
  'M18 25V33A14 14 0 0 0 46 33V25 M32 47V55 M23 55H41 M26 15A6 6 0 0 1 38 15V32A6 6 0 0 1 26 32Z',
  'M8 32Q32 3 56 32Q32 61 8 32Z M41 32A9 9 0 1 1 23 32A9 9 0 1 1 41 32',
  'M8 43H56 M12 38Q14 10 32 10Q50 10 52 38 M32 36L43 21',
  'M11 32H53',
  'M11 32H53 M32 11V53',
];
let artwork = group(0, 0, tag());
for (const [i, d] of lower.entries()) {
  artwork += group(
    4 + 80 * i,
    320,
    `<path d="${d}" stroke="${i < 8 ? '#191d20' : milk}" stroke-linecap="round" stroke-width="${i < 8 ? 6 : 8}" stroke-linejoin="round" fill="none"/>`,
  );
}
artwork += group(741, 7, word(274, 91, milk));
artwork += group(754, 106, cheek(255, 170, mint));
artwork += group(
  815,
  301,
  `<path d="${seven}" fill="${milk}"/>` + group(82, 0, `<path d="${seven}" fill="${milk}"/>`),
);
artwork += group(0, 402, title(241, 52, 51, milk, 'KIMI SPORT', 'letter-spacing="4.7"'));
for (const [i, label] of ['TC', 'MAP', 'BIAS'].entries())
  artwork += group(48 + 156 * i, 463, title(69, 39, 42, milk, label, 'letter-spacing="1.9"'));
artwork += group(518, 405, title(120, 73, 70, honey, 'REAR', 'letter-spacing="6.7"'));
artwork += group(769, 405, title(119, 73, 76, milk, 'RWD', 'letter-spacing="7.3"'));
render(1024, 1024, artwork + printGloves(), 'controls');
