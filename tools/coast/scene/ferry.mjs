// Ferry concourse, paired shafts, clock and belfry. The clock reads
// 7:07 in all four directions, for Kimi's July 7 birthday.
import { paint, glow, tint, CONCRETE, STEEL, GLASS, STUCCO, TIN, TILE } from './kit.mjs';
import {
  rotateDial,
  arch,
  grid,
  column,
  radialStone,
  frames,
  nickel,
  dusk,
  interior,
  windowWall,
} from './masonry.mjs';
import { cast, relief } from './letters.mjs';
import { randomStream, TAU } from '../../../coast/core/math.mjs';

const wash = paint('c0b5a2', STUCCO, 0.79, 0.5),
  grey = paint('b6b7ac', CONCRETE, 0.73, 0.39);
const stone = paint('cecabe', CONCRETE, 0.78, 0.44),
  marble = paint('ece6d9', STUCCO, 0.59, 0.31);
const ledge = paint('bdbbb6', CONCRETE, 0.74, 0.44),
  edge = paint('e4ded0', CONCRETE, 0.61, 0.31);
const bronze = paint('896539', STEEL, 0.32, 0.34, 0.69),
  black = paint('171313', STUCCO, 0.893, 0.081, 0.04);
const deep = paint('242526', GLASS, 0.242, 0.18, 0.19),
  green = paint('26443d', STEEL, 0.46, 0.235, 0.33);
const top = paint('6d8781', TIN, 0.46, 0.52, 0.25),
  shadow = paint('484342', CONCRETE, 0.6, 0.5);
const milk = paint('f3e6ce', STUCCO, 0.58, 0.24, 0, 0.087);
const paper = glow('ffdfae', 1.48);
const clockH = 31.52,
  dialR = 2.68;
const darkRoof = paint('696767', TIN, 0.66, 0.38, 0.61);
const meter = paint('948879', TILE, 0.81, 0.52);

export const HALL = { s: 2243, d: 31, y: 11.28, wing: 5.52, bay: 6.67 };
const centre = 2.5 * HALL.bay,
  total = centre + 10 * HALL.wing;

export function ferryBasis(road) {
  const f = road.at(HALL.s, HALL.d);
  return [f.px, HALL.y, f.pz, Math.atan2(f.fz, f.fx) + 0.5 * Math.PI];
}

function clock(p, fine) {
  const f = p.pivot(0, clockH, 0),
    q = fine.pivot(0, clockH, 0);
  const radius = dialR;
  f.tube([0.02, 0, 0], [-0.289, 0, 0], radius + 0.156, bronze, 48);
  f.tube([-0.292, 0, 0], [-0.354, 0, 0], radius, milk, 52);
  radialStone(f, 0, 0, 1.709, 0.115, -0.435, -0.342, black, { b: TAU, steps: 42 });
  radialStone(f, 0, 0, radius - 0.08, 0.134, -0.451, -0.295, black, { b: TAU, steps: 52 });
  const numbers = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  for (let i = 0; i < 12; i++) {
    const d = rotateDial(q, (i * TAU) / 12);
    cast(d, -0.415, 2.213, 0, numbers[i], 0.445, black, {
      depth: 0,
      spacing: 0.038,
      resolution: 1,
      weight: 800,
      width: 0.228 * numbers[i].length,
    });
    d.box(-0.43, 2.498, 0, 0.104, 0.13, 0.074, black);
  }
  for (const [a, length, w] of [
    [((7 + 7 / 60) * TAU) / 12, 1.329, 0.238],
    [(7 * TAU) / 60, 2.147, 0.176],
  ]) {
    const needle = rotateDial(f, a);
    needle.box(-0.522, length * 0.42, 0, 0.111, length * 1.16, w, black);
    needle.box(-0.584, length * 0.83, 0, 0.02, 0.322, w * 0.92, bronze);
  }
  f.tube([-0.581, 0, 0], [-0.647, 0, 0], 0.175, bronze, 12);
  for (let i = -2; i <= 2; i++) {
    const len = Math.sqrt(1.745 ** 2 - (i * 0.51) ** 2) * 2;
    q.box(-0.389, i * 0.51, 0, 0.022, 0.024, len, bronze);
    q.box(-0.389, 0, i * 0.51, 0.022, len, 0.024, bronze);
  }
}

function course(p, y, w, h, ink) {
  p.box(0, y, 0, w, h, w, ink);
}
function belfry(p, fine) {
  const t = p.pivot(7.1, 0, 0);
  const detail = fine.pivot(7.1, 0, 0);
  t.box(0, 23.72, 0, 9.08, 25.04, 9.08, stone);
  // Recesses, cornice returns, and vertical corner piers.
  for (let i = 0; i < 4; i++) {
    const a = i * TAU * 0.25;
    const q = t.pivot(0, 0, 0, a).pivot(-4.55, 0, 0);
    const d = detail.pivot(0, 0, 0, a).pivot(-4.55, 0, 0);
    for (const sign of [-1, 1]) {
      q.box(-0.069, 25.71, 4.04 * sign, 0.29, 21.65, 0.841, marble);
      q.box(-0.068, 22.35, 1.57 * sign, 0.153, 11.35, 0.2, ledge);
      q.box(-0.091, 23.39, 2.71 * sign, 0.105, 1.994, 0.43, deep);
    }
    for (const y of [16.7, 20.91, 25.9]) q.box(-0.087, y, 0, 0.195, 2.81, 0.571, shadow);
    for (const y of [27.956, 34.984]) q.box(-0.08, y, 0, 0.22, 0.179, 7.72, marble);
    for (let k = -3; k <= 3; k++) {
      q.box(-0.021, 35.74, k * 1.072, 0.102, 0.866, 0.759, k === 0 ? bronze : dusk);
      d.box(-0.113, 35.276, k * 1.072, 0.309, 0.091, 0.882, edge);
    }
    clock(q, d);
  }
  for (const row of [
    [12.5, 9.92, 0.58, edge],
    [13.98, 9.65, 0.38, ledge],
    [36.47, 9.65, 0.41, ledge],
    [36.93, 10.31, 0.43, marble],
    [37.249, 10.63, 0.232, edge],
    [37.64, 10.04, 0.71, stone],
    [38.1, 10.09, 0.284, ledge],
    [41.92, 9.94, 0.52, stone],
    [42.28, 10.42, 0.269, edge],
    [42.86, 9.55, 0.889, marble],
    [43.513, 9.94, 0.45, ledge],
    [44.104, 8.63, 0.91, stone],
    [44.85, 7.68, 0.65, edge],
    [45.442, 6.63, 0.555, marble],
    [46, 5.78, 0.676, ledge],
    [48.55, 5.13, 0.46, stone],
    [48.93, 5.619, 0.286, marble],
  ])
    course(t, ...row);
  // A dark bronze bell within the open-sided upper storey.
  t.tube([0, 38.4, 0], [0, 39.7, 0], 1.29, bronze, 16, 0.63);
  t.box(0, 40.62, 0, 1.18, 2.63, 1.08, black);
  for (let i = 0; i < 4; i++) {
    const side = t.pivot(0, 0, 0, (TAU * i) / 4);
    const q = side.pivot(-4.19, 0, 0);
    q.box(0, 40.01, -4.18, 1.063, 3.99, 1.04, stone);
    const d = detail.pivot(0, 0, 0, (TAU * i) / 4).pivot(-4.18, 0, 0);
    for (let j = -2; j <= 2; j++) {
      column(q, 0, j * 1.398, 38.125, 41.85, 0.252, marble, ledge, 8);
      d.box(-0.184, 37.48, j * 1.514, 0.38, 0.316, 0.26, marble);
    }
    for (let j = -1; j <= 1; j++) q.box(2.12, 47.41, j * 1.856, 0.502, 2.67, 0.421, stone);
  }
  t.box(0, 47.36, 0, 3.047, 2.67, 3.18, shadow);
  t.tube([0, 49.02, 0], [0, 49.47, 0], 2.56, marble, 18, 2.26);
  for (let j = 0; j < 10; j++) {
    const a = (j * TAU) / 10,
      x = 1.946 * Math.cos(a),
      z = 1.946 * Math.sin(a);
    t.tube([x, 49.35, z], [x, 51.54, z], 0.147, stone, 7);
  }
  for (const [y, r, h, k, c] of [
    [51.47, 2.34, 0.32, 2.34, edge],
    [51.79, 2.12, 0.76, 1.91, top],
    [52.55, 1.91, 0.76, 1.24, top],
    [53.31, 1.24, 0.39, 0.38, top],
    [53.68, 0.4, 1.04, 0.083, bronze],
    [54.7, 0.084, 3.67, 0.057, nickel],
  ])
    t.tube([0, y, 0], [0, y + h, 0], r, c, 16, k);
}

function portals(front, d, z, kind) {
  const big = kind === 2;
  const r = big ? 2.615 : kind === 1 ? 1.944 : 1.82;
  const kick = big ? 4.45 : 4.12;
  const top = big ? 8.296 : 7.968;
  const moulding = kind ? r * 0.113 : 0.201;
  const ink = kind ? stone : ledge;
  const bay = Math.round((z + 72) / HALL.wing);
  const shop = [1, 3, 2, 5, 0, 6, 1, 0, 2, 3, 1, 5, 0, 1, 7, 1, 2, 3, 2, 1, 6, 5, 0, 6, 1, 0, 5][bay];
  const upstairs = [7, 1, 5, 7, 6, 0, 5][bay % 7];
  if (big || kind === 0) {
    arch(front, z, kick, top, r, marble, {
      t: moulding,
      steps: big ? 20 : 12,
      back: 0.405,
      lip: edge,
      glazing: interior(big ? 7 : upstairs),
      cap: true,
    });
    grid(d, z, kick, top, r, big ? 7 : 4, frames, {
      x: 0.35,
      rows: big ? 3 : 1,
      over: !big,
      rays: big ? 10 : 0,
      ring: big ? 1.18 : 0,
    });
    if (big) {
      const service = paint('7e9088', STEEL, 0.41, 0.31, 0.31);
      d.box(0.279, 5.595, z, 0.151, 1.81, 5.186, service);
      for (let i = -3; i <= 3; i++) d.box(0.142, 5.621, z + i * 0.704, 0.16, 1.93, 0.051, frames);
    }
  } else {
    for (let i = -1; i <= 1; i++) {
      front.box(0.101, 8.816, z + 1.31 * i, 0.31, 2.518, 1.012, dusk);
      d.box(-0.128, 8.336, z + 1.31 * i, 0.15, 0.078, 1.139, stone);
    }
    front.box(0, 7.49, z, 0.738, 0.17, 4.44, edge);
    arch(front, z, 0, 3.78, 2.26, stone, { steps: 15, t: 0.329, cap: true, glazing: interior(6) });
    grid(d, z, 0.03, 3.78, 2.26, 4, frames, { x: 0.34, rows: 2, rays: 5, ring: 0.891 });
    return;
  }

  if (big) {
    windowWall(front, 0.109, 0, z, 2 * r, 3.84, interior(7));
    front.box(-0.132, 3.93, z, 0.586, 0.483, 5.721, grey);
    d.box(-0.302, 3.361, z, 0.285, 0.244, 5.297, shadow);
    d.box(-0.467, 3.294, z, 0.091, 0.052, 5.16, paper);
    for (let j = -2; j <= 2; j++) d.box(-0.051, 1.73, z + 1.261 * j, 0.235, 3.491, 0.088, frames);
    d.box(-0.082, 2.637, z, 0.282, 0.117, 5.263, frames);
  } else {
    arch(front, z, 0, 1.92, 1.61, ink, {
      steps: 10,
      t: 0.236,
      back: 0.534,
      glazing: interior(shop),
      cap: true,
    });
    grid(d, z, 0, 1.916, 1.61, 4, frames, { x: 0.426, rows: 1, over: false, rays: 6, ring: 0.628 });
  }
  for (const sign of [-1, 1]) {
    front.box(0.2, 0.5 * kick, z + sign * (r + 0.256), 0.937, kick, 0.46, grey);
    front.box(-0.24, 0.311, z + sign * (r + 0.242), 0.273, 0.55, 0.561, ledge);
  }
  front.box(-0.147, kick - 0.06, z, 0.52, 0.197, 2 * r + 0.724, marble);
}

function pavilion(base, detail) {
  const front = base.pivot(-1.607, 0, 0),
    d = detail.pivot(-1.607, 0, 0);
  front.box(1.76, 4.94, 0, 2.354, 15.21, centre * 2 + 0.309, stone);
  for (const i of [-2, -1, 0, 1, 2]) portals(front, d, HALL.bay * i, Math.abs(i) === 2 ? 1 : 2);
  for (let i = 0; i <= 5; i++) {
    const z = (i - 2.5) * HALL.bay;
    front.box(-0.087, 6.015, z, 0.936, 12.026, 1.067, stone);
    for (const sign of [-1, 1]) {
      const off = z + sign * 0.405;
      front.box(-0.491, 1.3, off, 0.703, 2.6, 0.753, ledge);
      column(front, -0.659, off, 2.39, 11.92, 0.307, marble, edge, 11);
      d.box(-0.491, 2.09, off, 0.846, 0.168, 0.83, stone);
    }
    front.box(-0.496, 11.941, z, 1.38, 0.593, 1.891, marble);
    front.box(-0.47, 12.67, z, 1.73, 0.463, 2.077, stone);
    front.box(-0.311, 13.341, z, 1.071, 1.13, 1.542, grey);
    front.box(-0.398, 13.928, z, 1.261, 0.225, 1.872, edge);
  }
  const rows = [
    [12.17, 1.16, 0.41, grey],
    [12.511, 1.426, 0.189, marble],
    [12.74, 1.68, 0.137, ledge],
    [13.298, 1.11, 0.969, stone],
    [13.928, 1.392, 0.204, marble],
    [14.148, 1.41, 0.181, green],
  ];
  for (const [y, l, h, c] of rows) front.box(0.073, y, 0, l, h, centre * 2 + 1.16, c);
  for (const k of [-1, 1]) {
    d.box(-0.62, 13.38, k * HALL.bay, 0.227, 0.704, 5.284, grey);
    const label = k < 0 ? 'SAN FRANCISCO' : 'FERRY BUILDING';
    cast(d, -0.763, 13.406, k * HALL.bay, label, 0.34, black, {
      weight: 520,
      width: 4.96,
      depth: 0,
      resolution: 2,
    });
  }
  d.box(-0.699, 13.414, 0, 0.333, 0.793, 4.488, green);
  relief(d, -0.884, 13.395, 0, 1.23, bronze, 0.033);
}

function wings(town, base, origin) {
  const rng = randomStream(77606);
  for (const sign of [-1, 1]) {
    const name = sign > 0 ? 'East' : 'West';
    const gridwork = town.batch(name + ' portico', { to: 251, cast: false, probe: false }).pivot(...origin);
    for (let j = 0; j < 10; j++) {
      const z = sign * (centre + (j + 0.5) * HALL.wing);
      portals(base, gridwork, z, 0);
      const pier = z + sign * HALL.wing * 0.5;
      const shell = tint(stone, 0.941 + 0.07 * rng());
      base.box(0.083, 5.262, pier, 0.98, 10.52, 0.706, shell);
      base.box(-0.209, 2.033, pier, 0.852, 4.1, 0.991, ledge);
      base.box(-0.31, 4.118, pier, 0.94, 0.332, 1.066, marble);
      for (let j = 0; j < 4; j++) gridwork.box(-0.66, 0.831 + j * 0.79, pier, 0.12, 0.056, 1.032, grey);
      base.box(-0.19, 10.314, pier, 0.78, 0.372, 0.911, stone);
      if (j % 2 === 1) {
        const q = gridwork.pivot(-0.66, 2.953, pier);
        q.box(-0.021, 0, 0, 0.129, 0.63, 0.214, metalDark);
        q.box(-0.252, -0.21, 0, 0.46, 0.095, 0.117, bronze);
        q.tube([-0.406, -0.22, 0], [-0.406, 0.21, 0], 0.099, paper, 6, 0.155);
        q.tube([-0.406, 0.21, 0], [-0.406, 0.387, 0], 0.181, black, 6, 0.044);
      }
    }
    // The high clerestory and the lower eaves are visible end-on first.
    const side = base.pivot(11.68, 0, sign * (total + 0.962), (-sign * Math.PI) / 2);
    const small = gridwork.pivot(11.68, 0, sign * (total + 0.962), (-sign * Math.PI) / 2);
    side.box(1.262, 4.78, 0, 1.303, 12.78, 22.044, stone);
    for (const k of [-1, 0, 1]) portals(side, small, 6.47 * k, 2);
    for (const k of [-1.5, -0.5, 0.5, 1.5]) column(side, -0.16, 6.47 * k, 0, 11.417, 0.389, marble);
    side.box(-0.08, 11.324, 0, 1.509, 0.817, 23.21, grey);
    side.box(-0.131, 11.923, 0, 1.951, 0.307, 23.42, edge);
    side.box(-0.183, 12.266, 0, 2.091, 0.367, 23.53, green);
    side.box(-0.331, 13.813, 0, 0.37, 2.503, 20.601, green);
    side.box(-0.579, 12.687, 0, 0.229, 0.116, 21.33, bronze);
    side.box(-0.579, 14.926, 0, 0.229, 0.116, 21.33, bronze);
    cast(side, -0.759, 13.81, 0, 'PORT OF SAN FRANCISCO', 1.104, marble, {
      width: 19.61,
      spacing: 0.121,
      depth: 0.172,
      resolution: 2,
    });
    for (let i = -2; i <= 2; i++) side.box(0.72, 12.801, i * 4, 1.7, 2.47, 0.126, black);
  }
}
const metalDark = paint('242424', STEEL, 0.381, 0.226, 0.51);

function shell(f) {
  const w = (total + 0.165) * 2;
  f.box(11.491, 4.287, 0, 21.71, 13.324, w, wash);
  f.box(10.3, 11.31, 0, 21.97, 0.86, w + 0.451, stone);
  f.box(10.2, 11.804, 0, 22.037, 0.311, w + 0.546, marble);
  for (const [y, d, h, c] of [
    [4.156, 0.767, 0.215, marble],
    [10.54, 1.02, 0.231, edge],
    [10.87, 1.216, 0.141, ledge],
    [11.448, 1.348, 0.211, edge],
  ]) {
    f.box(0.092, y, 0, d, h, w + 0.43, c);
  }
  // A continuous standing seam roof.
  f.box(11.23, 11.903, 0, 22.91, 0.179, w + 0.42, top);
  f.box(11.23, 12.48, 0, 8.947, 1.261, w - 0.631, darkRoof);
  f.box(11.23, 13.224, 0, 9.248, 0.255, w - 0.361, green);
  f.box(11.23, 13.735, 0, 6.559, 0.915, w - 0.774, dusk);
  f.box(11.23, 14.207, 0, 7, 0.29, w - 0.701, top);
  for (let z = -61; z < 71; z += 17) {
    if (Math.abs(z) < 9) continue;
    f.box(16.98, 12.63, z, 1.61, 2.421, 2.73, ledge);
    f.box(16.98, 13.974, z, 1.872, 0.264, 2.953, marble);
  }
}

function steps(f) {
  f.box(11, -1.93, 0, 23.84, 3.85, 2 * total + 2.06, shadow);
  f.box(-1.376, -1.801, 0, 4.76, 3.64, 2 * total + 0.21, meter);
  const start = -3.731;
  for (let j = 0; j < 17; j++) {
    const depth = 0.321;
    const y = -j * 0.177;
    f.box(start - depth * (j + 0.5), y - 0.264, 0, depth + 0.011, 0.541, 2 * total + 0.32, ledge);
    f.box(start - depth * (j + 0.93), y - 0.023, 0, 0.077, 0.084, 2 * total + 0.31, stone);
  }
  // Granite cheeks and paired bronze handrails.
  for (const z of [-67, -48, -21, -12, 12, 21, 48, 67]) {
    const a = [start, -0.039, z],
      b = [start - 5.294, -2.973, z];
    f.beam(a, b, 0.85, 0.31, grey);
    f.beam([start, 0.968, z], [start - 5.294, -1.998, z], 0.072, 0.072, bronze);
    for (let i = 0; i <= 3; i++) f.box(start - i * 1.764, 0.53 - i * 0.989, z, 0.069, 0.884, 0.069, bronze);
  }
}

export function hall(town) {
  const origin = ferryBasis(town.road);
  const main = town.batch('Ferry Building', { water: true, smooth: true }).pivot(...origin);
  const detail = town.batch('Ferry arcade fittings', { to: 311, cast: false, probe: false }).pivot(...origin);
  const tower = town.batch('July 7', { water: true }).pivot(...origin);
  const dial = town.batch('Numerals', { cast: false, probe: false, to: 438 }).pivot(...origin);
  shell(main);
  wings(town, main, origin);
  pavilion(main, detail);
  belfry(tower, dial);
  const entry = town.batch('Plaza steps', { to: 524, probe: false }).pivot(...origin);
  steps(entry);
}
