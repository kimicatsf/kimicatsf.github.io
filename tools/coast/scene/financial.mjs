// Build the Financial District in independent layers so the promenade,
// façades, towers and hillside separate in parallax on the descent.
import { paint, glow, normal } from './kit.mjs';
import { randomStream, smooth, TAU } from '../../../coast/core/math.mjs';

export const lights = glow('ff964d', 1.1);
const stone = paint('c2b9a8'),
  metal = paint('748186'),
  dark = paint('4f5256'),
  white = paint('dddcd0');
const roofs = [paint('70777b'), paint('7b7975'), paint('615f5e'), paint('686f70')];
export const skyline = (town, area, flags = {}) =>
  town.batch(area, { horizon: true, water: true, cast: false, ambient: 0.62, ...flags });
export const windowed = (hex, id = 14) => paint(hex, id, 0.34, 0, 0, 0, 1);

function wrap(p, profiles, ink, count = 28, power = 0.66) {
  const cp = (a) => Math.sign(a) * Math.abs(a) ** power;
  const corners = Array.from({ length: count }, (_, j) => {
    const a = (j / count) * TAU;
    return [cp(Math.cos(a)), cp(Math.sin(a))];
  });
  const point = ([h, r, w = r], i) => [corners[i][0] * r, h, corners[i][1] * w];
  const rim = profiles.map((row, k) => {
    const [low, small] = profiles[Math.max(0, k - 1)];
    const [high, large] = profiles[Math.min(k + 1, profiles.length - 1)];
    return corners.map(([x, z]) => {
      const dx = Math.sign(x) * Math.pow(Math.abs(x), 2 / power - 1);
      const dz = Math.sign(z) * Math.pow(Math.abs(z), 2 / power - 1);
      return normal([dx, -(large - small) / (high - low), dz]);
    });
  });
  for (let k = 1; k < profiles.length; k++) {
    const low = profiles[k - 1],
      top = profiles[k];
    const ns = rim[k - 1],
      nt = rim[k];
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count,
        a = (i / count) * 216,
        b = ((i + 1) / count) * 216;
      p.face([point(low, i), point(top, i), point(top, j), point(low, j)], ink[k - 1], {
        normals: [ns[i], nt[i], nt[j], ns[j]],
        uv: [
          [a, low[0]],
          [a, top[0]],
          [b, top[0]],
          [b, low[0]],
        ],
      });
    }
  }
  const cap = corners.map((_, j) => point(profiles.at(-1), j));
  p.face(cap.reverse(), metal);
}

function crown(p) {
  // At the top, light behind the open brise-soleil reads as a luminous
  // crown, distinct from the cooler glass and the mechanical belt below.
  const curtain = windowed('879ca0', 18),
    roof = windowed('d1dbd9', 17);
  const shape = [
    [1, 40],
    [71, 40.4],
    [127, 40.3],
    [169, 39.5],
    [214, 37.8],
    [248, 35.1],
    [272, 32.7],
    [275, 32.4],
    [297, 29.88],
    [305, 28.62],
    [322, 25.7],
    [326, 24.93],
  ];
  wrap(
    p,
    shape,
    [curtain, curtain, curtain, curtain, curtain, curtain, metal, curtain, metal, roof, roof],
    48,
    0.69,
  );
}

function pyramid(p) {
  const quartz = windowed('e7e3da', 12),
    cap = paint('d2c8b8', 31);
  const w = (y) => 34.7 - 0.1268 * y;
  const ring = (x, z, d, y) => [x * d, y, z * d];
  const sides = [
    [-1, -1],
    [-1, 1],
    [1, 1],
    [1, -1],
  ];
  const spans = [
    [0, 21, stone],
    [21, 166, quartz],
    [166, 171, stone],
    [171, 196, quartz],
    [196, 199, dark],
    [199, 259, cap],
  ];
  for (const [h, top, col] of spans) {
    for (let i = 0; i < 4; i++) {
      const a = sides[i],
        b = sides[(i + 1) % 4];
      p.face(
        [ring(...a, w(h), h), ring(...b, w(h), h), ring(...b, w(top), top), ring(...a, w(top), top)],
        col,
      );
    }
  }
  // Two service wings emerge from the sides of the upper offices.
  for (const s of [-1, 1]) {
    p.box(s * 14.7, 134, 0, 9, 126, 15.3, quartz);
    p.box(s * 14.7, 197.4, 0, 9.1, 1.8, 15.43, stone);
  }
  p.box(0, 259.5, 0, 3.12, 1.25, 3.12, white);
  p.box(0, 260.4, 0, 1.2, 0.84, 1.2, lights);
}

function california(p) {
  const obsidian = windowed('7f6555', 13);
  // Articulated bronze bays and an inset plant room below the cornice.
  for (let j = -3; j <= 3; j++) {
    const h = 237 - 1.42 * Math.abs(j);
    p.box(j * 10.8, (h + 1) * 0.5, 0, 10.85, h - 1, 50.1, obsidian);
    for (const s of [-1, 1]) {
      const f = p.pivot(j * 10.8, 0, 25.1 * s, 0.7854);
      f.box(0, h * 0.5, 0, 7.46, h, 7.46, obsidian);
      f.box(0, h - 0.8, 0, 7.6, 1.7, 7.6, dark);
    }
  }
  p.box(0, 236, 1, 49, 5, 35, dark);
  for (let i = -3; i <= 3; i++) p.box(i * 7, 239, -9, 4, 5.1, 8.5, metal);
}

function fremont(p) {
  const glass = windowed('739199', 11);
  const truss = paint('dacfc0');
  p.box(0, 114.5, 0, 44, 227, 42, glass);
  p.box(6.4, 227, 0, 29, 12.4, 42, glass);
  for (let i = 0; i < 4; i++) {
    const side = p.pivot(0, 0, 0, (i * Math.PI) / 2);
    const z = i % 2 === 0 ? -22.4 : -23.2;
    for (const x of [-20, 20]) side.box(x, 115, z, 1.94, 226, 2.64, truss);
    for (const [y, h, sign] of [
      [20, 80, 1],
      [80, 149, -1],
      [149, 224, 1],
    ]) {
      side.beam([sign * -20, y, z], [sign * 20, h, z], 2.96, 2.81, truss);
      side.box(0, y, z, 41.5, 2.56, 3.12, truss);
    }
    side.beam([-21, 224, z], [21, 232, z], 2.17, 2.6, truss);
  }
  p.box(19, 239, 16, 1.9, 19, 2.5, white);
  p.box(19, 249.2, 16, 1.7, 1.7, 2.1, lights);
}

function hotel(p) {
  const ivory = windowed('daceb2', 15);
  const darkWall = windowed('706f69', 13);
  const cap = paint('9e917f');
  p.box(0, 55.5, 0, 61, 111, 53, ivory);
  p.box(0, 119, 0, 44, 23, 47, ivory);
  for (let i = -1; i <= 1; i += 2) {
    p.box(i * 21.33, 88, -20, 14, 149, 12, darkWall);
    p.box(i * 21.33, 167, -20, 12.7, 12, 10, cap);
    p.box(i * 21.33, 182, -20, 0.91, 29, 1.2, metal);
  }
  p.box(0, 139, 0, 35, 26, 38, ivory);
  p.box(0, 154, 0, 34, 6, 37, cap);
}

function rincon(p, r, h, w, depth, col, style) {
  const ink = windowed(col, style),
    stone = roofs[Math.floor(r() * 4)];
  const n = r();
  p.box(0, h * 0.5, 0, w, h, depth, ink);
  p.box(0, h, 0, w + 0.4, 2, depth + 0.4, stone);
  if (n > 0.54) {
    p.box(0, h + 4.24, 0, w * 0.748, 7.1, depth * 0.74, ink);
    p.box(0, h + 8, 0, w * 0.751, 1.6, depth * 0.74, stone);
  }
  const top = h + (n > 0.54 ? 8 : 1);
  p.box(0.06 * w, top + 2, -depth * 0.093, w * 0.49, 4, depth * 0.49, stone);
  if (r() < 0.44) {
    p.box(-0.125 * w, top + 6, 0.169 * depth, 3.7, 12, 8, stone);
    p.box(-0.125 * w, top + 14, 0.169 * depth, 1.64, 18, 1.64, metal);
  }
  if (n > 0.36)
    for (let j = 0; j < 3; j++) {
      const length = w * (0.28 + 0.09 * j);
      p.box(
        length * 0.5 - w * 0.468,
        h * (0.41 - 0.065 * j),
        -depth * (0.56 + 0.104 * j),
        length,
        h * (0.82 - 0.13 * j),
        0.193 * depth,
        ink,
      );
    }
}

function embarcadero(p) {
  // Offset concrete blades, deep ends and rooftop hollows.
  const ribbon = windowed('cbc7b8', 14);
  const contrast = windowed('958e81', 13);
  for (let j = 0; j < 4; j++) {
    const q = p.pivot(88 * j, 0, 7 * j);
    const h = [138, 118, 128, 157][j];
    q.box(0, h * 0.5, 0, 52, h, 49, ribbon);
    for (const k of [-1, 1]) {
      q.box(k * 21, h * 0.48, 0, 11, h, 61, contrast);
      q.box(k * 16, h - 1, 0, 6, 6, 59, stone);
    }
    q.box(0, h, 0, 26, 4, 49, ribbon);
    q.box(0, h + 4, 0, 26, 5.7, 24, metal);
    q.box(12, h + 8, -7, 3, 7, 8, dark);
  }
  p.box(130, 14.5, 0, 363, 29, 87, ribbon);
}

export function market(p) {
  const rng = randomStream(70077);
  crown(p.pivot(1043, 0, 1783, 0.264));
  fremont(p.pivot(1226, 0, 1707, -0.329));
  pyramid(p.pivot(626, 0, 1629, 0.316));
  california(p.pivot(363, 0, 1752, -0.201));
  hotel(p.pivot(497, 0, 1698, 0.31));
  embarcadero(p.pivot(656, 0, 1475, 0.097));
  const sites = [
    [1368, 1842, 173, 52, 48, '708895', 11],
    [1475, 1660, 152, 48, 55, 'a2afaf', 18],
    [1153, 1855, 202, 68, 67, '708183', 11],
    [959, 1823, 168, 69, 50, 'aac0c7', 13],
    [798, 1816, 231, 59, 64, '7f8e9a', 11],
    [894, 1693, 148, 83, 63, 'b4bdbc', 15],
    [940, 1915, 187, 62, 79, '968477', 13],
    [724, 1661, 189, 62, 65, '948573', 13],
    [563, 1787, 165, 57, 61, '829196', 11],
    [420, 1602, 127, 59, 63, 'b59c8a', 14],
    [189, 1800, 164, 60, 46, 'a49789', 15],
    [234, 1500, 62, 71, 64, '96744f', 14],
    [144, 1560, 73, 59, 38, '989992', 15],
    [340, 1636, 131, 56, 63, 'c6c4b7', 15],
    [221, 1672, 108, 61, 69, '878984', 14],
    [399, 1856, 191, 68, 54, '9b8872', 13],
    [513, 1552, 82, 56, 46, 'cabda2', 15],
    [543, 1922, 191, 66, 54, 'a9a79e', 14],
    [671, 1882, 159, 59, 61, '666771', 11],
    [778, 1553, 108, 61, 66, 'a1a69b', 13],
    [1380, 1583, 156, 46, 49, '829697', 11],
    [1297, 1538, 89, 43, 61, '9caba8', 13],
    [1279, 1688, 149, 54, 78, 'ad9f94', 15],
    [1022, 1611, 154, 66, 65, 'd0c2af', 14],
    [1137, 1518, 87, 51, 59, '859fbc', 11],
    [1121, 1654, 157, 63, 68, '74818e', 11],
    [1420, 1634, 96, 47, 64, '8d9299', 14],
    [1535, 1834, 125, 52, 60, '9b9b92', 13],
    [1357, 1766, 137, 67, 53, 'a0b4c4', 18],
    [904, 1943, 176, 41, 72, 'a58a79', 14],
    [872, 1840, 174, 72, 73, 'd2c1ad', 15],
    [869, 1640, 137, 55, 33, 'b89981', 14],
    [1122, 2005, 224, 68, 82, '7b8d98', 11],
    [125, 1750, 112, 46, 56, '938473', 14],
  ];
  for (const [x, z, h, w, d, c, kind] of sites) {
    rincon(p.pivot(x, 0, z, (x > 1030 ? -0.253 : 0.138) + 0.09 * rng()), rng, h, w, d, c, kind);
  }
  // A rear line of high rises and the lower buildings around Market.
  const colors = ['b49b7d', '937e70', '7d8584', 'a8a293', 'd1cbbd', '899395', 'cac6b0'];
  for (let i = 0; i < 18; i++) {
    const x = 67 + 86 * i;
    const factor = smooth(20, 632, x) * smooth(1550, 1338, x);
    const h = 64 + 52 * rng() + 68 * factor * rng();
    rincon(
      p.pivot(x, 0, 2110 + rng() * 95, 0.13),
      rng,
      h,
      48 + 19 * rng(),
      54 + 17 * rng(),
      colors[Math.floor(rng() * 7)],
      13 + Math.floor(3 * rng()),
    );
  }
}

function towerCrane(base, h, angle) {
  const ochre = paint('b67f41'),
    chalk = paint('bcb5a5');
  const p = base.pivot(0, 0, 0, angle);
  for (const sign of [-1, 1]) p.box(sign * 1.67, h * 0.5, 0, 1.04, h, 2.65, ochre);
  for (let k = 0; k < h - 8; k += 8)
    p.beam([(k / 8) % 2 ? 1.6 : -1.6, k, 0], [(k / 8) % 2 ? -1.6 : 1.6, k + 8, 0], 1.16, 1, ochre);
  p.box(0, h + 3, 0, 6.16, 6.45, 6, white);
  p.box(26, h + 6.8, 0, 99, 2.7, 4.4, ochre);
  p.box(-18, h + 3.32, 0, 9, 5.6, 4.9, dark);
  p.beam([-7, h + 8.13, 0], [0.1, h + 18, 0], 1.04, 1.23, chalk);
  p.beam([0.1, h + 18, 0], [9, h + 8.13, 0], 1.04, 1.23, chalk);
  p.beam([0.15, h + 18, 0], [68, h + 7, 0], 0.89, 0.81, metal);
  p.beam([0.15, h + 18, 0], [-21, h + 7, 0], 0.89, 0.81, metal);
  p.box(0, h + 18.8, 0, 1.8, 1.66, 1.43, lights);
  p.box(45, h - 11, 0, 0.57, 33, 0.57, dark);
  p.box(45, h - 28, 0, 2, 3, 2.17, ochre);
}

export function works(town) {
  const block = skyline(town, 'Rincon Hill');
  const rng = randomStream(2166);
  for (const [x, z, h, w, b, c] of [
    [1592, 1981, 115, 54, 53, 'ac9c88'],
    [1505, 1951, 94, 69, 49, 'af9685'],
    [1575, 1788, 56, 62, 53, 'c6beb4'],
    [1629, 2045, 84, 49, 51, '859090'],
    [1686, 2100, 47, 73, 44, '9b7962'],
    [1586, 1839, 49, 52, 59, '928474'],
    [1537, 1847, 58, 81, 58, '89847e'],
    [1667, 1965, 42, 46, 56, 'b7afa1'],
    [1485, 1726, 49, 47, 39, '8e9b9f'],
    [115, 1817, 84, 59, 47, 'cab5a4'],
  ]) {
    rincon(block.pivot(x, 0, z, -0.43), rng, h, w, b, c, 14 + Math.floor(rng() * 2));
  }
  towerCrane(block.pivot(1472, 0, 1834), 181, -0.58);
  towerCrane(block.pivot(1606, 0, 1984), 136, 0.09);
  towerCrane(block.pivot(541, 0, 1924), 156, 2.76);
}
