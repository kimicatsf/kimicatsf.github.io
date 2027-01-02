// A fictional composite of the old masonry piers along the bay and
// the dining rooms, sheds and fish businesses at Fisherman's Wharf.
import { paint, glow, STEEL, STUCCO, CONCRETE, BRICK, RUST } from './kit.mjs';
import {
  canopy,
  cabinet,
  charcoal,
  copper,
  coral,
  cream,
  eaves,
  gabled,
  granite,
  leaf,
  oak,
  sash,
  shop,
  vents,
  white,
  ochre,
  vermilion,
} from './storefront.mjs';
import { arch, grid, frames, interior } from './masonry.mjs';
import { starBase, STAR } from './observation.mjs';
import { site, floor } from './promenade.mjs';
import { printed } from './press.mjs';
import { cast } from './letters.mjs';
import { TAU } from '../../../coast/core/math.mjs';

const sandstone = paint('cbbca5', CONCRETE, 0.751, 0.431);
const lintel = paint('dccab2', STUCCO, 0.751, 0.433);
const bronze = paint('9b7335', STEEL, 0.324, 0.2, 0.679);
const smoke = paint('736962', RUST, 0.739, 0.471, 0.224);
const lamp = glow('ffe8af', 2.22);
const swallow = paint('486159', STEEL, 0.458, 0.326, 0.41);
const marquee = paint('254651', STEEL, 0.478, 0.232, 0.24);

function slab(p, y, w, l, paint) {
  p.box(l * 0.5, y - 0.617, 0, l, 1.223, w, paint);
  p.box(l * 0.5, y - 1.327, 0, l - 0.323, 0.274, w - 0.583, granite);
  for (let j = 0; j <= w / 4; j++) {
    const off = 4 * j - w * 0.5 + 0.411;
    p.box(l - 2.481, y - 4.489, off, 1.733, 7.221, 0.767, granite);
  }
}

function arcade(p, q) {
  const outline = 22.89;
  slab(p.pivot(-2.531, 0, 0), -0.165, 48.092, 32.112, granite);
  p.box(13.346, 3.82, 0, 26.83, 10.126, 2 * outline, sandstone);
  p.box(13.349, 8.879, 0, 27.349, 0.379, 2 * outline + 0.384, lintel);
  p.box(13.349, 9.223, 0, 27.094, 0.417, 2 * outline + 0.224, cream);
  p.box(13.349, 9.474, 0, 27.489, 0.145, 2 * outline + 0.548, granite);
  // Set a corrugated shed with a high central monitor behind the
  // heavier Beaux Arts front. Sea side and street side both have glass.
  gabled(p, 2.797, 9.562, 0, 22.98, 19.644, 2.114, copper, sandstone);
  p.box(14.38, 11.698, 0, 20.66, 0.916, 4.182, frames);
  p.box(14.38, 12.209, 0, 20.978, 0.238, 4.682, copper);
  for (const side of [-1, 1]) {
    const r = p.pivot(13.339, 0, side * outline, -side * Math.PI * 0.5);
    const s = q.pivot(13.339, 0, side * outline, -side * Math.PI * 0.5);
    for (let j = -3; j <= 3; j++) {
      sash(r, s, j * 3.577, 5.395, 2.493, 2.884, lintel, { x: -0.087, columns: 4, rows: 3 });
      sash(r, s, j * 3.577, 1.277, 2.431, 3.063, granite, { x: -0.104, columns: 3 });
      r.box(-0.186, 4.221, (j - 0.5) * 3.577, 0.309, 8.419, 0.412, cream);
    }
    r.box(-0.209, 4.881, 0, 0.471, 0.327, 26.722, cream);
  }
  for (const sign of [-1, 1]) {
    const shelf = sign * 14.782;
    p.box(-0.097, 4.778, shelf, 0.519, 0.183, 16.111, cream);
    p.box(-0.023, 5.176, shelf, 0.202, 0.561, 15.953, granite);
    p.box(-0.196, 8.418, shelf, 0.477, 0.183, 16.224, cream);
    p.box(-0.136, 0.113, shelf, 0.413, 0.889, 16.092, granite);
    for (let i = 0; i < 4; i++) {
      const off = sign * (8.813 + i * 3.944);
      sash(p, q, off, 5.843, 2.426, 2.093, granite, { x: -0.111, columns: 3 });
      shop(p, q, off, 0.331, 3.355, 3.812, [5, 1, 3, 6][sign > 0 ? 3 - i : i], swallow, {
        x: -0.122,
        bays: 3,
        kick: 0.467,
      });
      p.box(-0.281, 2.171, off - 1.971 * sign, 0.646, 4.376, 0.472, lintel);
      q.box(-0.347, 4.193, off - 1.971 * sign, 0.769, 0.273, 0.639, cream);
    }
    for (const j of [-1, 1])
      canopy(q, shelf + 3.944 * j, 4.417, 7.527, leaf, { x: -0.402, depth: 1.901, stripes: 14 });
    p.box(-0.214, 4.412, 22.466 * sign, 0.819, 8.836, 0.881, lintel);
    p.box(-0.283, 8.771, 22.466 * sign, 0.935, 0.307, 1.123, cream);
  }

  const gate = p.pivot(-0.966, 0, 0),
    deco = q.pivot(-0.966, 0, 0);
  gate.box(0.895, 4.664, 0, 0.397, 12.048, 14.76, lintel);
  gate.box(0.93, 10.673, 0, 1.415, 0.578, 14.817, cream);
  gate.box(0.83, 11.069, 0, 1.899, 0.253, 15.118, lintel);
  arch(gate, 0, -0.163, 4.34, 4.977, lintel, {
    back: 0.664,
    t: 0.654,
    lip: cream,
    glazing: interior(7),
    steps: 19,
    cap: true,
  });
  grid(deco, 0, 0, 4.341, 4.977, 7, frames, {
    x: 0.531,
    rows: 2,
    over: false,
    rays: 11,
    beam: 0.112,
    ring: 2.488,
  });
  gate.box(0.133, 4.267, 0, 0.416, 0.588, 10.013, marquee);
  cast(deco, -0.099, 4.266, 0, 'FISHERMAN’S WHARF', 0.327, white, {
    spacing: 0.16,
    depth: 0.032,
    resolution: 2,
    width: 8.882,
  });
  for (const side of [-1, 1]) {
    gate.box(0.139, 4.687, side * 6.519, 1.663, 11.909, 1.691, sandstone);
    gate.box(-0.497, 0.899, side * 6.521, 0.67, 2.082, 1.95, granite);
    gate.box(-0.509, 2.067, side * 6.521, 0.814, 0.271, 2.024, cream);
    gate.box(-0.464, 10.886, side * 6.519, 1.013, 0.347, 1.931, cream);
    deco.box(-0.74, 5.612, side * 6.521, 0.238, 1.063, 0.436, frames);
    deco.box(-0.881, 5.671, side * 6.521, 0.209, 0.634, 0.327, lamp);
    gate.beam([-0.616, 11.102, side * 6.757], [-0.616, 12.594, 0], 0.359, 0.822, cream);
    deco.beam([-1.007, 11.136, side * 6.803], [-1.007, 12.642, 0], 0.131, 0.257, sandstone);
    for (let j = 0; j < 14; j++)
      deco.box(-0.639, 12.257 - j * 0.102, side * (0.27 + 0.459 * j), 0.63, 0.273, 0.241, sandstone);
  }
  gate.extrusion(
    -0.46,
    1.142,
    [
      [10.629, -6.927],
      [12.664, 0],
      [10.629, 6.927],
    ],
    lintel,
  );
  gate.box(0.036, 10.932, 0, 0.919, 0.472, 9.763, lintel);
  cast(gate, -0.523, 10.815, 0, 'PIER 39', 0.73, charcoal, { width: 5.131, depth: 0.078, spacing: 0.25 });
}

function waterTower(p, q) {
  const iron = paint('554339', RUST, 0.63, 0.62, 0.45);
  const barrel = paint('805a3d', BRICK, 0.603, 0.281, 0, 0, 2.711);
  for (let j = 0; j < 6; j++) {
    const r = p.pivot(0, 0, 0, (TAU * j) / 6);
    r.beam([2.139, -0.36, 1.234], [1.541, 4.487, 0.889], 0.25, 0.263, iron);
    r.beam([1.89, 1.751, -1.211], [1.89, 1.751, 1.211], 0.145, 0.146, iron);
    const s = q.pivot(0, 0, 0, (TAU * j) / 6);
    s.beam([2.127, 0.18, -1.192], [1.553, 4.358, 0.892], 0.099, 0.11, iron);
    s.beam([2.127, 0.18, 1.192], [1.553, 4.358, -0.892], 0.099, 0.11, iron);
  }
  p.tube([0, 4.133, 0], [0, 4.473, 0], 3.711, iron, 18);
  p.tube([0, 4.226, 0], [0, 9.436, 0], 3.128, barrel, 24, 3.367);
  p.tube([0, 9.436, 0], [0, 10.769, 0], 3.911, smoke, 20, 0.127);
  p.tube([0, 9.216, 0], [0, 9.473, 0], 3.755, iron, 20);
  for (let j = 0; j <= 4; j++) {
    const r = 3.217 + j * 0.053;
    p.tube([0, 4.701 + 1.039 * j, 0], [0, 4.805 + 1.039 * j, 0], r, charcoal, 24, r, false);
  }
  for (const side of [-1, 1]) q.box(-3.519, 4.51, 0.366 * side, 0.11, 9.449, 0.098, iron);
  for (let j = 0; j < 22; j++) q.box(-3.523, 0.346 + j * 0.411, 0, 0.087, 0.071, 0.806, iron);
  q.tube([0, 10.677, 0], [0, 11.208, 0], 0.141, iron, 8);
  p.tube([0, 11.14, 0], [0, 11.457, 0], 0.148, paint('ff4b22', 10, 0.461, 0, 0, 4.71), 7);
}

function cannery(p, q) {
  const len = 18.419;
  slab(p.pivot(-2.83, 0, 0), -0.163, 38.477, 28.693, granite);
  p.box(10.69, 4.695, 0, 21.313, 12.031, len * 2, vermilion);
  p.box(10.694, 10.744, 0, 21.741, 0.307, len * 2 + 0.519, granite);
  p.box(10.694, 10.928, 0, 22.133, 0.094, len * 2 + 0.771, cream);
  p.box(10.694, 11.413, 0, 21.21, 0.877, len * 2, vermilion);
  p.box(10.694, 11.976, 0, 21.802, 0.267, len * 2 + 0.54, copper);
  for (const side of [-1, 1]) {
    const wing = p.pivot(10.716, 0, side * len, -side * Math.PI * 0.5);
    const edge = q.pivot(10.716, 0, side * len, -side * Math.PI * 0.5);
    wing.box(-0.168, 4.618, 0, 0.444, 0.253, 21.448, granite);
    for (let i = -2; i <= 2; i++) {
      const z = i * 4.109;
      sash(wing, edge, z, 1.176, 2.289, 2.878, granite, { columns: 3 });
      if (side > 0) sash(wing, edge, z, 6.075, 2.736, 3.753, cream, { columns: 4, rows: 3 });
    }
    if (side < 0) printed(wing, -0.044, 7.819, 0, 11.067, 'sardines', { wear: 0.787, colour: 'd5c1ac' });
    const z = side * 15.835;
    p.box(12.993, 13.284, z, 4.025, 2.866, 1.863, smoke);
    q.box(12.993, 14.759, z, 4.33, 0.266, 2.031, eaves);
    vents(q, 10.914, 13.323, z, 1.337, 1.593);
  }
  for (let i = -3; i <= 3; i++) {
    const z = i * 5.185;
    const shade = signColour(i);
    shop(p, q, z, 0.211, 4.671, 3.926, [3, 1, 5, 2, 3, 5, 2][i + 3], marquee, { bays: 4 });
    canopy(q, z, 4.214, 4.921, shade, { depth: 1.952, stripes: 11, alternate: shade, drop: 0.8 });
    if (Math.abs(i) > 1) sash(p, q, z, 6.126, 3.917, 3.479, granite, { columns: 5, rows: 4, wood: swallow });
    p.box(-0.119, 2.617, z - 2.591, 0.507, 5.236, 0.471, vermilion);
    q.box(-0.241, 4.351, z - 2.591, 0.621, 0.439, 0.619, granite);
  }
  p.box(-0.124, 5.042, 0, 0.533, 0.347, 2 * len + 0.194, granite);
  p.box(-0.149, 0.121, 0, 0.451, 0.497, 2 * len + 0.138, granite);
  cabinet(p, -0.054, 7.992, 0, 10.087, 'sardines', { back: oak, rim: 0.126, lit: true, glow: 0.035 });
  waterTower(p.pivot(7.012, 11.945, -8.834), q.pivot(7.012, 11.945, -8.834));
  for (const x of [7, 9.376]) {
    p.tube([x, 11.639, 7.112], [x, 15.038, 7.112], 0.475, smoke, 11);
    p.tube([x, 14.899, 7.112], [x, 15.148, 7.112], 0.65, eaves, 11);
  }
}
const signColour = (i) => (i % 2 === 0 ? coral : ochre);

function freight(p, q) {
  const shell = paint('c09f7f', STUCCO, 0.788, 0.59);
  slab(p.pivot(-3.08, 0, 0), -0.187, 37.121, 26.409, granite);
  p.box(10.339, 3.197, 0, 20.445, 8.312, 35.607, shell);
  p.box(10.339, 7.326, 0, 21.124, 0.469, 35.883, granite);
  p.box(10.339, 7.597, 0, 21.435, 0.156, 36.062, cream);
  gabled(p, 0.021, 7.603, 0, 20.621, 35.087, 3.207, eaves, shell);
  p.box(0.064, 9.131, 0, 0.342, 1.777, 5.456, shell);
  vents(q, -0.148, 9.076, 0, 3.676, 1.523, frames);
  p.box(-0.569, 0.202, 0, 3.722, 1.132, 35.961, wallGray);
  for (const off of [-10.783, -3.594, 3.594, 10.783]) {
    p.box(-0.112, 3.316, off, 0.308, 5.063, 6.287, granite);
    p.box(-0.286, 3.287, off, 0.154, 4.803, 5.732, eaves);
    q.box(-0.424, 3.191, off, 0.184, 4.946, 0.096, charcoal);
    for (let i = 0; i < 12; i++) q.box(-0.348, 1.12 + i * 0.356, off, 0.083, 0.055, 5.796, swallow);
    q.box(-0.403, 3.267, off - 0.458, 0.16, 0.185, 0.114, white);
    q.box(-0.391, 3.32, off + 0.326, 0.137, 0.323, 0.064, bronze);
    p.box(-0.243, 5.86, off, 0.599, 0.206, 6.457, cream);
    const z = off - 3.594;
    p.box(-0.161, 3.698, z, 0.622, 6.134, 0.593, sandstone);
  }
  p.box(-0.157, 3.674, 14.38, 0.631, 6.133, 0.598, sandstone);
  for (const side of [-1, 1]) {
    const r = p.pivot(10.34, 0, side * 17.84, -side * Math.PI * 0.5);
    const d = q.pivot(10.34, 0, side * 17.84, -side * Math.PI * 0.5);
    printed(r, -0.069, 2.822, 0, 8.671, 'freight', { wear: 0.524, colour: 'cfc6ba' });
    for (let i = -2; i <= 2; i++) sash(r, d, i * 3.797, 4.944, 3.156, 1.743, cream, { columns: 4 });
    for (let k = 1; k <= 6; k++) {
      p.box(-2.523 - k * 0.266, 0.073 - 0.073 * k, side * 11.295, 0.293, 0.834, 2.537, granite);
      p.box(-2.672 - k * 0.266, 0.489 - 0.073 * k, side * 11.295, 0.07, 0.089, 2.554, ochre);
    }
  }
  const canopy = paint('476057', STEEL, 0.38, 0.55, 0.42);
  p.box(-1.532, 5.769, 0, 3.701, 0.241, 34.608, canopy);
  q.box(-3.363, 5.584, 0, 0.241, 0.192, 34.86, charcoal);
  q.box(-3.418, 5.51, 0, 0.085, 0.052, 34.857, lamp);
  for (let j = -3; j <= 3; j++)
    q.beam([0.012, 7.283, 5.276 * j], [-3.356, 5.833, 5.276 * j], 0.087, 0.088, charcoal);
  cabinet(p, -0.27, 7.678, 0, 9.415, 'freight', { rim: 0.083, wear: 0.419 });
}
const wallGray = paint('757269', CONCRETE, 0.83, 0.42);

function footway(town) {
  // Ease the boardwalk into the open side of the ticket deck. Each
  // corner has its own height where the ramp turns onto the pavement.
  const { road } = town;
  const ramp = town.batch('Boarding ramp', { to: 466 }).pivot(...starBase(road));
  const x0 = -26.667,
    x1 = -15.931,
    half = 4.217;
  const grade = (side) => {
    const [x, , z] = ramp.pos(x0, 0, side * half);
    const f = road.project(x, z, STAR.s);
    return floor(road, f.s, f.d) - STAR.y - 0.008;
  };
  const low = [grade(-1), grade(1)];
  const at = (u, j, h = 0) => [x0 + u * (x1 - x0), h + 0.002 + (1 - u) * low[j], j ? half : -half];
  for (let i = 0; i < 9; i++) {
    const vertices = [];
    for (let n = 0; n < 8; n++) vertices.push(at((i + (n & 1)) / 9, n >> 2, n & 2 ? 0 : -1.68));
    ramp.block(vertices, i % 3 === 1 ? granite : sandstone);
  }
  for (const j of [0, 1]) {
    for (let i = 0; i <= 6; i++) ramp.box(...at(i / 6, j, 0.522), 0.117, 1.124, 0.114, swallow);
    for (const y of [0.473, 1.095]) ramp.beam(at(0, j, y), at(1, j, y), 0.085, 0.112, charcoal);
  }
  // Place the wharf medallion square to approaching traffic.
  const l = site(road, 2172, -16.418);
  const p = l.inBatch(town.batch('Wharf sign', { to: 433 }));
  p.tube([0, -0.456, 0], [0, 7.284, 0], 0.219, enamel, 10, 0.133);
  p.tube([0, -0.899, 0], [0, 1.545, 0], 0.336, granite, 10);
  p.tube([0, 1.446, 0], [0, 1.701, 0], 0.386, bronze, 10);
  for (const a of [0, Math.PI]) {
    const q = p.pivot(0.041, 0, 0, a - 0.218);
    cabinet(q, -0.153, 5.625, 0, 3.627, 'wharf', { rim: 0.089, back: bronze, rough: 0.557, glow: 0.058 });
    q.box(-0.124, 3.479, 0, 0.376, 0.166, 4.119, cream);
    q.box(-0.126, 7.743, 0, 0.383, 0.179, 4.154, cream);
    q.box(-0.078, 5.624, 0, 0.172, 4.092, 3.851, charcoal);
  }
}
const enamel = paint('293f43', STEEL, 0.442, 0.26, 0.23);

export function pier(town) {
  const plan = [
    ['Wharf arcade', 2241, -24.56, 9.486, arcade],
    ['The cannery', 2289, -23.647, 9.22, cannery],
    ['Freight shed', 2331, -26.845, 9.871, freight],
  ];
  for (const [name, s, d, y, build] of plan) {
    const a = site(town.road, s, d, true);
    a.o[1] = y;
    const p = a.inBatch(town.batch(name, { water: true, to: 817, smooth: true }));
    const q = a.inBatch(town.batch(name + ' • detail', { to: 225, cast: false, probe: false }));
    build(p, q);
  }
  footway(town);
}
