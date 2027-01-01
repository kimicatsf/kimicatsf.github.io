// A compressed peninsula seen across the bay. Its shore follows the
// wharves, then bends south around the two hills behind North Beach.
import { randomStream, smooth, TAU } from '../../../coast/core/math.mjs';
import { noise, ridge } from '../../../coast/world/noise.mjs';
import { paint } from './kit.mjs';
import { apartments, panel } from './cladding.mjs';
import { workboats } from './workboats.mjs';
import { wood, sapling } from './parks.mjs';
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
const solid = paint('564e46');
const chalk = paint('eee6d9', 30);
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
  const color = paint('77604a', 10);
  const green = paint('4b5330', 10);
  const roof = paint('494437', 10);
  const strata = paint('473f3b');
  const land = (x, j) => {
    const start = coastZ(x);
    const z = start + Math.max(3900 - start, 1821) * (0.023 * j + 0.000638 * j * j);
    return [x, elevation(x, z), z];
  };
  const cuts = [
    0, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19,
    21, 23, 25, 27,
  ];
  for (let a = -4016; a < 1806;) {
    const b = a + (a > -215 && a < 243 ? 13 : 41);
    const left = land(a, 0),
      right = land(b, 0);
    plate.face([left, right, [b, -17, right[2]], [a, -17, left[2]]], strata);
    let back = left,
      far = right;
    for (const j of cuts.slice(1)) {
      const l = land(a, j),
        r = land(b, j);
      const p = back[1] > 0.087 * (2020 - a) && back[1] > 95 ? color : back[1] > 58 ? green : roof;
      plate.face([back, l, r], p);
      plate.face([back, r, far], p);
      if (a === -4016) plate.face([back, [a, -51, back[2]], [a, -51, l[2]], l], green);
      if (b >= 1806) plate.face([far, r, [b, -51, r[2]], [b, -51, far[2]]], strata);
      back = l;
      far = r;
    }
    a = b;
  }
}

function coit(p) {
  p.box(0, 1, 0, 32, 16, 24, concrete);
  const lamp = paint('dacfbc', 30);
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
  apartments(p, h, w, d, wall, cap, bottom);
  if (w > 22 && r() < 0.47) {
    panel(p.pivot(-0.117 * w, 0, 0), w * 0.53, h + 3.7, d * 0.65, h - 0.14, wall, cap, 5, 0.6, h);
    if (r() < 0.39) p.box(0.241 * w, h + 3, 0, w * 0.17, 7.3, d * 0.41, concrete);
  }
}
function treeLine(f, r, x, z, h, wharf = false) {
  const width = h * (0.5 + r() * 0.5);
  const narrow = r() < 0.4;
  const seed = 1 + Math.floor(r() * 1e8);
  const height = h * (0.84 + r() * 0.28);
  if (wharf) {
    wood(f, x, z, height * 0.76, 9, seed, 4);
    return;
  }
  wood(f, x, z, height, Math.min(18, width), seed, narrow ? 6 : 10);
}

function hillside(f) {
  const r = randomStream(48195167);
  for (let i = 0; i < 91; i++) {
    const phi = TAU * (i / 91);
    const distance = 33 + r() * 82;
    const x = 54 + Math.cos(phi) * distance;
    const z = 1685 + Math.sin(phi) * distance;
    if (Math.abs(x - 54) < 15 && z < 1648) continue;
    wood(f, x, z, 12 + r() * 19, 10, Math.floor(r() * 1e7), 6);
  }
  for (let i = 0; i < 66; i++) {
    const x = -890 + r() * 995,
      z = 1880 + r() * 354;
    if (elevation(x, z) < 54) continue;
    wood(f, x, z, 17 + r() * 14, 21, Math.floor(r() * 1e7), 8);
  }
}

function steps(f) {
  // Two narrow streets step down either side of the rock cut. Roof
  // terraces, a climbing line of bay fronts and a few especially tall
  // gums make this slope read quite differently from the wharf.
  const homes = [
    'fff1db',
    'dad8cc',
    'ced6da',
    '6c8a9b',
    'efc091',
    'f3daaf',
    'e9e3dd',
    'eee2bf',
    'baa9a3',
    '8f755f',
    'e2e1d2',
  ].map((c) => paint(c));
  const r = randomStream(1367156);
  for (let tier = 0; tier < 6; tier++) {
    const z = 1547 + tier * 20;
    for (let j = 0; j < 14; j++) {
      const x = -40 + j * 14.5 + 5 * Math.sin(0.63 * tier);
      if (Math.hypot(x - 54, z - 1685) < 57 || r() < 0.31 || Math.abs(x - 57 + tier * 4) < 14) {
        wood(f, x, z, 8 + 18 * r(), 12, Math.floor(r() * 1e6), 6);
        continue;
      }
      const p = f.pivot(x, elevation(x, z), z, 0.161 * r() - 0.071);
      const chalk = choose(r, homes);
      const cap = choose(r, roofs);
      const h = 6.65 + 8.8 * r(),
        w = 9 + r() * 4,
        d = 14 + r() * 3;
      const family = choose(r, [0, 1, 6]);
      panel(p, w, h, d, -9, chalk, cap, family, r());
      if (r() < 0.69) {
        const width = w * (0.42 + 0.31 * r());
        panel(p.pivot(1, 0, -d * 0.5), width, h - 0.68, 2.9, -6, chalk, cap, 1, r());
      }
      if (r() < 0.44) p.box(1, h + 0.916, -0.5, 5, 2, 8, cap);
      if (r() < 0.57) p.box(-w * 0.374, h + 1.2, 1, 1.2, 2.83, 1.2, cap);
    }
  }
}

function homes(town) {
  const r = randomStream(95077);
  const scatter = skyline(town, 'Telegraph Hill and Russian Hill', { probe: false });
  hillside(scatter);
  steps(scatter);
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
        if (distance > 32) treeLine(group, r, x, z, 10 + r() * 18);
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
    if (z > 2240 || r() < 0.567) treeLine(scatter, r, x, z, 14 + 24 * r());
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
  const apron = paint('736351', 26);
  const sheds = ['b7ad96', '958f80', '8e5039', 'ebe4d2', 'afa291', '978775', 'e2d6c2', '958577'].map((c) =>
    paint(c, 27),
  );
  const seaDoors = ['4a5659', '6c695c', '373c3c', '5c675d', '324546'].map((c) => paint(c, 28));
  const tops = ['755d51', '665950', '7b7771', '454241'].map((c) => paint(c, 29));
  const lamps = paint('f2d5a4', 0, 0.82, 0, 0, 1.7);
  const plaster = windowed('ccbfae', 14);
  const red = windowed('985c4e', 16);
  for (let i = 0; i < 29; i++) {
    const x = -837 + 84 * i,
      z = coastZ(x);
    const q = f.pivot(x, 0, z, -0.115 + x * 0.000342);
    const w = 36 + r() * 25;
    const length = 68 + 97 * r();
    const gap = i === 7 || i === 18 || i === 24;
    workboats(q, i, length, w, gap);
    if (!gap) {
      q.box(0, 0.57, -length * 0.5, w, 4.96, length + 13, apron);
      const l = q.pivot(0, 3, -length * 0.5, -Math.PI * 0.5);
      const h = 5 + 6 * r(),
        type = r();
      const m = sheds[Math.floor(type * 8)];
      const door = seaDoors[(i + 1) % 5];
      const a = length * 0.5 - 5.5;
      l.box(0, h * 0.5, 0, length - 11, h, w - 6, m);
      const cap = choose(r, tops);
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
      const count = [3, 2, 4, 1, 2, 3, 1][i % 7];
      const width = (w - 10) / count;
      for (let j = 0; j < count; j++) {
        const z = (j - (count - 1) / 2) * width;
        const doorWidth = Math.min(13, 0.653 * width);
        l.box(a + 0.84, h * 0.361, z, 1.96, h * 0.722, doorWidth, door);
        l.box(a + 2, h * 0.745, z, 3.5, 0.428, doorWidth + 1.3, i % 2 ? cap : concrete);
      }
      if (i % 4 === 2) {
        const posts = windowed('aaa593', 13);
        l.box(a + 1.5, h - 1.13, 0, 3.15, 2.39, w - 8, posts);
        l.box(a + 1.48, h + 0.24, 0, 3.36, 0.51, w - 7, concrete);
      }
      if (i % 3 !== 2) l.box(-a * 0.16, h + 2.9, 0, length * 0.62, 4.4, w * 0.31, windowed('918882', 13));
      for (let j = -3; j <= 3; j++) l.box(a + 11.5, 1.37, j * w * 0.147, 1.14, 6.75, 1.14, solid);
      for (const j of [-1, 1]) {
        const z = j * (w * 0.5 - 1);
        l.box(a + 7, 6.13, z, 0.35, 7.18, 0.35, solid);
        l.box(a + 7, 9.81, z, 0.847, 0.42, 1.06, lamps);
      }
    }
    if (i % 3 !== 0) q.box(0, 5, 11, 72, 7, 22, r() < 0.49 ? red : plaster);
  }
  const palms = randomStream(655451);
  for (let j = 0; j < 138; j++) {
    const x = -543 + j * 13.6;
    if (j % 9 < 2 || palms() < 0.11) continue;
    sapling(f, x, coastZ(x) + 18, 11 + 10 * palms(), palms() > 0.41 ? 5 : 6, palms);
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
    if (i % 4 !== 0) treeLine(f, r, x - 17, z + 9, 9 + r() * 10, true);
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
