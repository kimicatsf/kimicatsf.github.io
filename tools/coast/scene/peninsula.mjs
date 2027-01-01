// A compressed peninsula seen across the bay. Its shore follows the
// wharves, then bends south around the two hills behind North Beach.
import { randomStream, smooth, TAU } from '../../../coast/core/math.mjs';
import { noise, ridge } from '../../../coast/world/noise.mjs';
import { paint, tint } from './kit.mjs';
import { skyline, windowed, lights } from './financial.mjs';

const concrete = paint('bbb4a8');
const roofs = ['494546', '686666', '564e48', '79756e', '858583', '9e9585', '6c594e'].map((c) => paint(c));
const walls = [
  'fff2df',
  'acb6bb',
  'ebe1cc',
  'c09d8e',
  'd5cec5',
  '878883',
  'eee9e0',
  'ba9d79',
  'f3dcc2',
  'ccced6',
  'dfc898',
  'a36952',
  'ae998e',
  'd0ada1',
  'cab18e',
];
const hazel = paint('343d30'),
  canopy = paint('1f3329');
const solid = paint('564e46');
const chalk = paint('eee6d9');
const choose = (r, list) => list[Math.floor(r() * list.length)];

export const coastZ = (x) => {
  const u = Math.max(-1350, x);
  return (
    1415 -
    0.115 * u +
    0.000171 * u * u +
    0.00184 * Math.max(0, u - 1240) ** 2 +
    0.00035 * Math.max(0, -u - 873) ** 2 +
    Math.max(0, -1350 - x) * 0.19
  );
};
const bump = (x, z, w, d) => Math.exp(-0.5 * ((x / w) ** 2 + (z / d) ** 2));
export function elevation(x, z) {
  const from = z - coastZ(x);
  if (from < 0) return 3.35;
  const foot = 58 * bump(x - 62, z - 1703, 134, 127);
  const telegraph = 34 * bump(x - 54, z - 1685, 61, 61);
  const russian = 76 * bump(x + 384, z - 1970, 141, 205);
  const nob = 70 * bump(x - 50, z - 2226, 268, 154);
  const valley = 93 * bump(x + 930, z - 2380, 245, 148);
  const peaks = 189 * bump(x + 1210, z - 3010, 379, 342) + 61 * bump(x + 1193, z - 3026, 102, 138);
  const ridges =
    116 * bump(x + 100, z - 3260, 584, 291) +
    132 * bump(x + 1852, z - 3060, 368, 471) +
    114 * bump(x + 2654, z - 2951, 518, 440);
  const fog = 27 * ridge(x / 297, z / 370) + 19 * noise(x / 198, z / 136) + 6 * noise(x / 76, z / 45);
  const rise = 3.35 + smooth(56, 189, from) * (foot + telegraph + russian + nob + valley + peaks + ridges);
  return (
    Math.max(3.35, rise + fog * smooth(410, -83, x) * smooth(60, 278, from)) * smooth(-3992, -3150, x) -
    13 * smooth(-3150, -3990, x)
  );
}

function terrain(town) {
  const plate = skyline(town, 'Peninsula', { probe: false, shade: false });
  const color = paint('716156');
  const green = paint('5d674d');
  const roof = paint('716b62');
  const strata = paint('473f3b');
  const land = (x, j) => {
    const start = coastZ(x);
    const z = start + Math.max(3900 - start, 1821) * (0.023 * j + 0.000638 * j * j);
    return [x, elevation(x, z), z];
  };
  const delta = 41;
  for (let i = -46; i < 96; i++) {
    const a = -2130 + delta * i,
      b = a + delta;
    const left = land(a, 0),
      right = land(b, 0);
    plate.face([left, right, [b, -17, right[2]], [a, -17, left[2]]], strata);
    let back = left,
      far = right;
    for (let j = 1; j <= 27; j++) {
      const l = land(a, j),
        r = land(b, j);
      const p = back[1] > 0.087 * (2020 - a) && back[1] > 95 ? color : back[1] > 58 ? green : roof;
      plate.face([back, l, r], p);
      plate.face([back, r, far], p);
      if (i === -46) plate.face([back, [a, -51, back[2]], [a, -51, l[2]], l], green);
      if (i === 95) plate.face([far, r, [b, -51, r[2]], [b, -51, far[2]]], strata);
      back = l;
      far = r;
    }
  }
}

function coit(p) {
  p.box(0, 1, 0, 32, 16, 24, concrete);
  const lamp = paint('dacfbc');
  p.tube([0, 4, 0], [0, 11, 0], 11, lamp, 16, 10.1);
  p.tube([0, 9.8, 0], [0, 56, 0], 9.3, lamp, 24, 7.95);
  p.tube([0, 55.96, 0], [0, 58.5, 0], 8.18, lamp, 18, 9.2);
  p.tube([0, 58.42, 0], [0, 63.6, 0], 9.02, paint('5e5346'), 18);
  p.tube([0, 63.5, 0], [0, 66.8, 0], 9.25, lamp, 18);
  for (let j = 0; j < 12; j++) {
    const a = (TAU * j) / 12;
    const q = p.pivot(0, 0, 0, a);
    q.box(9, 61, 0, 1.3, 6, 1.72, chalk);
    q.beam([9.3, 9, 0], [8.04, 56, 0], 0.89, 1.5, chalk);
  }
}

function sutro(p) {
  // Three steel legs taper to a waist, then flare toward the aerials.
  const orange = paint('9c412c'),
    aluminium = paint('a6a5a2');
  const decks = [
    [0, 39],
    [42, 35],
    [90, 28],
    [136, 22],
    [168, 21],
    [198, 24],
    [225, 29],
  ];
  const pos = (j, [y, r]) => [r * Math.cos((TAU * j) / 3), y, r * Math.sin((TAU * j) / 3)];
  for (let j = 0; j < 3; j++) {
    const foot = pos(j, decks[0]);
    p.box(foot[0], 0, foot[2], 10, 43, 11, concrete);
    for (let k = 1; k < decks.length; k++) {
      const a = pos(j, decks[k - 1]),
        b = pos(j, decks[k]);
      const next = pos(j + 1, decks[k]);
      p.beam(a, b, 3.81, 4.4, k % 2 ? orange : aluminium);
      if (k === 6 || k === 5 || k === 3 || k === 2) {
        p.beam(b, next, 5.28, 5.81, k === 5 ? aluminium : orange);
        p.beam(a, next, 1.1, 1.1, aluminium);
      }
      if (k === 6) {
        const [x, y, z] = b;
        for (let m = 0; m < 5; m++)
          p.box(
            x,
            y + 7.1 + m * 14.14,
            z,
            2.86 - m * 0.188,
            14.18,
            2.86 - m * 0.188,
            m % 2 ? aluminium : orange,
          );
        p.box(x, 296, z, 2.2, 1.8, 2.1, lights);
      }
    }
  }
}

// Keep height variation correlated within a row. Varied materials, roof
// profiles, tree belts and side streets break up the residential blocks.
function block(p, r, h, w, d, wall, bottom) {
  const cap = choose(r, roofs);
  const g = h - bottom;
  p.box(0, bottom + 0.5 * g, 0, w, g, d, [wall, wall, null, cap, wall, null], { ao: [0.54, 0.63, 1, 1] });
  if (w > 22 && r() < 0.47) {
    p.box(-0.117 * w, h + 1.94, 0, w * 0.53, 4.08, d * 0.65, [wall, wall, null, cap, wall, null]);
    if (r() < 0.39) p.box(0.241 * w, h + 3, 0, w * 0.17, 7.3, d * 0.41, concrete);
  }
}
function treeLine(f, r, x, z, y, h) {
  const w = h * (0.5 + r() * 0.5);
  const m = tint(r() > 0.51 ? hazel : canopy, 0.7 + r() * 0.4);
  const q = f.pivot(x, y, z, r() * 0.81);
  q.tube([0, -14, 0], [0, h * 0.45, 0], w * 0.73, m, 5, w);
  q.tube([0, h * 0.45, 0], [0, h * 0.94, 0], w, m, 5, w * 0.311);
}

function homes(town) {
  const r = randomStream(95077);
  const scatter = skyline(town, 'Telegraph Hill and Russian Hill', { probe: false });
  const towers = skyline(town, 'Coit Tower and Sutro Tower');
  coit(towers.pivot(54, elevation(54, 1685), 1685, 0.782));
  sutro(towers.pivot(-1193, elevation(-1193, 3026), 3026, 0.23));
  const homes = walls.map((c) => windowed(c, 16));
  const hotels = walls.map((c) => windowed(c, 15));
  const west = skyline(town, 'Western slopes', { probe: false, shade: false });
  for (let row = 0; row < 18; row++) {
    const z = 1543 + row * 51.24;
    const group = row < 7 ? scatter : west;
    for (let i = -47; i < 12; i++) {
      const x = i * 29.25 + 12 * Math.floor(row / 3);
      const gap = z - coastZ(x);
      if (gap < 89 || (x > 100 && row > 3) || (x > 188 && row > 0)) continue;
      const distance = Math.hypot(x - 54, z - 1685);
      const level = elevation(x, z);
      const plants =
        distance < 90 || (row > 13 && r() < 0.59) || noise(x / 82, z / 81) < -0.348 || r() < 0.086;
      if (plants) {
        if (distance > 32) treeLine(group, r, x, z, level, 10 + r() * 18);
        continue;
      }
      if (r() < 0.087) continue;
      const mansion = r() < 0.16;
      const yaw = 0.035 + (x < -82 ? -0.21 : 0.24);
      const field = group.pivot(x, level, z, yaw);
      const cap = mansion ? 19 + 21 * r() : 8.5 + 9 * r();
      const width = mansion ? 28 : 22.6;
      block(field, r, cap, width + 3 * r(), 25 + 13 * r(), choose(r, mansion ? hotels : homes), -16);
      if (!mansion && r() < 0.684)
        block(field.pivot(-5 + 12 * r(), 0, -15), r, cap * 0.83, 15, 13, choose(r, homes), -12);
    }
  }
  for (let i = 0; i < 107; i++) {
    const x = -1378 + 1590 * r(),
      z = 1830 + 1134 * r();
    if (z < coastZ(x) + 173) continue;
    const y = elevation(x, z);
    if (y < 55) continue;
    if (z > 2240 || r() < 0.567) treeLine(scatter, r, x, z, y, 14 + 24 * r());
  }
  const midRise = skyline(town, 'North Beach');
  for (let i = 0; i < 77; i++) {
    const a = r(),
      x = -575 + 684 * a,
      z = 1765 + 641 * r();
    if (z < coastZ(x) + 192 || Math.hypot(x - 56, z - 1686) < 122) continue;
    const y = elevation(x, z);
    const h = 16 + 49 * r() + 32 * smooth(1, 0.3, a) * r();
    const unit = midRise.pivot(x, y, z, 0.016 + r() * 0.61);
    block(unit, r, h, 26 + 14 * r(), 24 + 25 * r(), choose(r, hotels), -11.8);
  }
}

function warehouses(town) {
  const f = skyline(town, 'Piers and sheds', { probe: false });
  const wharf = skyline(town, 'Port of San Francisco');
  const r = randomStream(2431977);
  const siding = paint('c1ba9d');
  const plaster = windowed('ccbfae', 14);
  const red = windowed('985c4e', 16);
  for (let i = 0; i < 29; i++) {
    const x = -837 + 84 * i,
      z = coastZ(x);
    const q = f.pivot(x, 0, z, -0.115 + x * 0.000342);
    const w = 36 + r() * 25;
    const length = 68 + 97 * r();
    if (i !== 7 && i !== 18 && i !== 24) {
      q.box(0, 1, -length * 0.5, w, 5, length + 13, solid);
      const l = q.pivot(0, 3, -length * 0.5, -Math.PI * 0.5);
      const h = 5 + 6 * r(),
        type = r();
      const m = type < 0.35 ? siding : type < 0.77 ? plaster : red;
      const a = length * 0.5 - 5.5;
      l.box(0, h * 0.5, 0, length - 11, h, w - 6, m);
      const cap = choose(r, roofs);
      if (i % 5 !== 1)
        l.extrusion(
          -a - 0.99,
          a + 0.99,
          [
            [h, -w * 0.5 + 2],
            [h + 4, 0],
            [h, w * 0.5 - 2],
          ],
          cap,
          m,
        );
      else l.box(0, h + 0.4, 0, length - 10, 1.1, w - 5, cap);
      for (const side of [-1, 1]) l.box(a + 0.97, h * 0.36, side * (w * 0.16), 2, h * 0.72, w * 0.178, solid);
      l.box(a + 1.1, h - 1, 0, 1.8, 0.98, w - 8, concrete);
      if (i % 3 !== 2) l.box(-a * 0.16, h + 2.9, 0, length * 0.62, 4.4, w * 0.31, windowed('918882', 13));
      for (let j = -3; j <= 3; j++) l.box(a + 5, 1, j * w * 0.147, 1.4, 4, 1.4, solid);
    }
    if (i % 3 !== 0) q.box(0, 5, 11, 72, 7, 22, r() < 0.49 ? red : plaster);
  }
  const stores = walls.map((c) => windowed(c, 15));
  const business = walls.map((c) => windowed(c, 14));
  for (let i = 0; i < 48; i++) {
    const x = -786 + 47 * i;
    const z = coastZ(x);
    const q = wharf.pivot(x, 3.22, z, -0.11 + x * 0.000324 + 0.197 * Math.sin(i / 7.1));
    const h = 12 + 11 * r();
    block(q.pivot(0, 0, 48), r, h, 39, 32, choose(r, stores), -4);
    for (let k = 0; k < 3; k++) {
      const u = 102 + 58 * k;
      if ((x < 171 && k !== 0) || (x > 575 && x < 990 && k > 1)) continue;
      const base = elevation(x, z + u) - 3.24;
      block(
        q.pivot(0, base, u),
        r,
        15 + 12 * k + 34 * r() * (0.57 + 0.18 * k),
        31 + 13 * r(),
        31 + 9 * r(),
        choose(r, business),
        -12,
      );
    }
    if (i % 7 < 2 && x > 224) {
      const y = 148 + 112 * r();
      block(q.pivot(0, elevation(x, z + y) - 3, y), r, 53 + r() * 41, 52, 42, choose(r, stores), -12);
    }
    if (i % 4 !== 0) treeLine(f, r, x - 17, z + 9, 4, 9 + r() * 10);
  }
  for (let i = 0; i < 36; i++) {
    const x = 337 + 1030 * r(),
      z = coastZ(x);
    if (r() < 0.32) f.box(x, 7, z - 9, 2.8, 2.4, 1.7, lights);
  }
}

export function peninsula(town) {
  terrain(town);
  homes(town);
  warehouses(town);
}
