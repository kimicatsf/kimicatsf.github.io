import { paint, glow, tint } from './kit.mjs';
import { skyline, lights } from './financial.mjs';
import {
  BAY_X,
  BAY_Z,
  BAY_ANGLE,
  SECTION,
  SIDE_SPAN,
  HALF_DECK,
  profile,
} from '../../../coast/world/western.mjs';
import { noise, ridge } from '../../../coast/world/noise.mjs';
import { smooth, TAU, randomStream } from '../../../coast/core/math.mjs';

const steel = paint('828992'),
  under = paint('424c5a'),
  white = paint('b6b7b4');
const cap = paint('a8a49b'),
  dark = paint('48474a'),
  cradle = paint('858285'),
  road = paint('504d48');
const yellow = glow('ffdeb4', 0.61);
const plus = [-1, 1];

function pier(p, y) {
  p.tube([0, -12, 0], [0, 5, 0], 32, dark, 14);
  p.box(0, 5.3, 0, 23, 5, 56, cradle);
  const legs = [
    [7.4, 23, 8.6],
    [y - 14, 18.8, 6.4],
    [y + 4, 18.1, 6.4],
    [113, 16.9, 4.9],
    [155.2, HALF_DECK, 4.6],
  ];
  for (const side of plus) {
    for (let k = 1; k < legs.length; k++) {
      const [a, v, w] = legs[k - 1],
        [b, t, u] = legs[k];
      const tone = [under, steel, under, steel, steel, steel];
      const points = [];
      for (const i of [0, 1, 2, 3, 4, 5, 6, 7]) {
        const width = i & 2 ? u : w;
        const z = i & 2 ? t : v;
        points.push([width * (i & 1 ? 0.6 : -0.6), i & 2 ? b : a, side * z + width * (i & 4 ? 0.5 : -0.5)]);
      }
      p.block(points, tone);
    }
    const z = side * HALF_DECK;
    p.box(0, 154.67, z, 7.9, 4.2, 5.76, steel);
    p.box(0, 157.3, z, 4.6, 2.1, 3.79, white);
    p.box(0, 159.1, z, 2.3, 1.4, 2.3, lights);
    p.box(0, 11.3, side * 22, 12, 9, 13, cap);
  }
  const low = y - 12.21,
    top = y + 2.4;
  const crosses = [
    [15, low, (low - 15) * 0.5 + 15, 20],
    [top, 151, (top + 151) * 0.5, 15.9],
  ];
  for (const [from, to, m, w] of crosses) {
    for (const [a, b] of [
      [from, m],
      [m, to],
    ]) {
      for (const sign of plus) p.beam([0, a, sign * w], [0, b, -sign * w], 3.26, 2.92, steel);
    }
  }
  for (const [h, width] of [
    [low, 39],
    [13, 43],
    [top, 34],
    [153, 31],
    [109, 9],
  ]) {
    p.box(0, h, 0, 5.12, 4.28, width, steel);
  }
  for (let j = -3; j <= 3; j++) p.box(0, 155, j * 3.6, 0.99, 4.4, 1.47, white);
}

function anchorage(p, mid, y) {
  p.box(0, 0, 0, 59, 9, 54, dark);
  p.box(0, 4, 0, 54, 4.2, 53, cap);
  p.box(0, 0.5 * y, 0, 43, y, 43, cradle);
  p.box(0, y - 7, 0, 52, 14, 45, steel);
  for (const sign of plus) {
    p.box(0, 0.5 * y, sign * 20, 42, y + 8, 6.2, cap);
    p.box(0, y + 0.85, sign * 19.7, 47, 10, 10, cradle);
    if (mid) p.box(0, y + 7.3, sign * 19.7, 44, 3.4, 8.8, white);
  }
}

function deck(p) {
  const top = new Array(201);
  for (let k = 0; k <= 200; k++) {
    const x = (k / 200) * 2 * SECTION;
    top[k] = [x, profile(x)];
  }
  const z = HALF_DECK;
  for (let k = 0; k < 200; k++) {
    const [x, y] = top[k],
      [b, h] = top[k + 1];
    for (const side of plus) {
      const f = side * z;
      const a = [x, y + 1.12, f],
        c = [b, h + 1.12, f],
        v = [x, y - 10.8, f],
        u = [b, h - 10.8, f];
      const to = (pt, d) => [pt[0], pt[1] + d, pt[2]];
      const strip = (q, r, d) =>
        p.face(side < 0 ? [q, r, to(r, d), to(q, d)] : [r, q, to(q, d), to(r, d)], steel);
      strip(a, c, -3.37);
      strip(u, v, 2.03);
      p.beam(k % 2 ? a : v, k % 2 ? u : c, 1.28, 1.4, under);
      if (k % 4 === 0) {
        p.box(x, y + 3.5, f, 1.1, 7, 1.04, steel);
        p.box(x, y + 7.38, f, 1.73, 1.46, 1.52, yellow);
      }
    }
    p.face(
      [
        [x, y, z],
        [b, h, z],
        [b, h, -z],
        [x, y, -z],
      ],
      road,
    );
    p.face(
      [
        [x, y - 10.7, -z],
        [b, h - 10.7, -z],
        [b, h - 10.7, z],
        [x, y - 10.7, z],
      ],
      under,
    );
  }
  p.beam([-311, 18, 0], [2, profile(0) - 4, 0], 10, 30, steel);
  for (let i = 0; i < 4; i++) {
    const x = -276 + i * 77,
      h = 18 + (i * 0.25 + 0.07) * 27;
    p.box(x, h * 0.5, 0, 16, h, 19, cap);
  }
}

function buenaIsland(town) {
  const p = skyline(town, 'Yerba Buena Island', { probe: false, shade: false }).pivot(
    BAY_X,
    0,
    BAY_Z,
    BAY_ANGLE,
  );
  const tree = paint('4e624f'),
    earth = paint('786551'),
    hill = paint('46513c');
  const r = randomStream(27717);
  const y = (x, z) => {
    const d = Math.hypot((x - 3178) / 473, z / 728);
    const variation = noise(x / 124, z / 83) * 29 + ridge(x / 73, z / 79) * 12;
    return -29 + smooth(1.1, 0.24, d) * (155 + variation);
  };
  const location = (x, z) => [x, y(x, z), z];
  for (let x = 2630; x < 3750; x += 51)
    for (let z = -791; z < 820; z += 46) {
      const a = location(x, z),
        b = location(x, z + 46),
        c = location(x + 51, z + 46),
        d = location(x + 51, z);
      if (Math.max(a[1], b[1], c[1], d[1]) < -2) continue;
      p.face([a, b, c], b[1] > 22 ? hill : earth);
      p.face([a, c, d], a[1] > 23 ? hill : earth);
      if (a[1] > 15 && r() > 0.52) {
        const h = 12 + 16 * r();
        p.tube(
          [a[0], a[1] - 13, a[2]],
          [a[0], a[1] + h, a[2]],
          h,
          tint(tree, 0.67 + 0.45 * r()),
          5,
          h * 0.5,
          false,
          TAU * r(),
        );
      }
    }
}

export function crossing(town) {
  const p = skyline(town, 'Bay Bridge', { shade: false }).pivot(BAY_X, 0, BAY_Z, BAY_ANGLE);
  deck(p);
  for (let i = 0; i < 2; i++)
    for (const t of [SIDE_SPAN, SECTION - SIDE_SPAN]) {
      const x = i * SECTION + t;
      pier(p.pivot(x, 0, 0), profile(x));
    }
  for (const x of [0, SECTION, 2 * SECTION]) anchorage(p.pivot(x, 0, 0), x === SECTION, profile(x));
  buenaIsland(town);
}
