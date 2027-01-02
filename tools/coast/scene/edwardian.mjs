// Edwardian infill. A few continuous cornices and a curved corner
// break up the rhythm of the steep gables on Steiner Street.
import { paint, tint, STEEL, CONCRETE, STUCCO, BRICK, GLASS, TILE } from './kit.mjs';
import {
  cream,
  copper,
  granite,
  algae,
  eaves,
  charcoal,
  blue,
  sash,
  shop,
  canopy,
  vents,
} from './storefront.mjs';
import { interior, dusk, windowWall, radialStone } from './masonry.mjs';
import { TAU } from '../../../coast/core/math.mjs';
import { printed } from './press.mjs';
import { parcels } from './steiner.mjs';

export const colours = [
  ['b6ad90', 'eee5cf', '5e5644', 3, 'octagon'],
  ['829599', 'efeacc', '5c403c', 2, 'twin'],
  ['e4c696', 'f7ecd4', '7e4942', 4, 'square'],
  ['ccbcb5', 'eeeeeb', '2c5450', 3, 'dome'],
  ['a1573c', 'e9ceac', '34231b', 3, 'store'],
  ['f9f0dc', 'fbf8ea', '405261', 3, 'spire'],
  ['d4c3ad', 'ede0c1', '526c6d', 2, 'square'],
  ['94b69e', 'f9e8d1', '286256', 3, 'round'],
];
const roof = paint('67574f', TILE, 0.814, 0.774);
const ledge = paint('ac9c88', CONCRETE, 0.677, 0.377);
const brass = paint('b08a4d', STEEL, 0.338, 0.312, 0.582);
const iron = paint('403c37', STEEL, 0.476, 0.36, 0.31);
const railing = paint('80766a', STEEL, 0.703, 0.35, 0.268);
const smoked = paint('3b4a53', GLASS, 0.228, 0.187, 0.12);
const both = [-1, 1];
const micro = (p, z0, y, b, c) => {
  p.box(-0.057, y, z0, 0.143, 1.73, 1.576, b);
  windowWall(p, -0.137, y - 0.719, z0, 1.31, 1.434, c);
  p.box(-0.156, y - 0.821, z0, 0.251, 0.138, 1.748, b);
  p.box(-0.154, y + 0.116, z0, 0.119, 0.059, 1.337, b);
};

function turret(q, f, b, base, n, r, storey) {
  // A twelve-facet drum, set into a square body, with one hinged window
  // per face. Rotate the seam away from the principal viewing axis.
  const top = base + storey * n,
    h = f.kind === 'spire' ? 4.576 : 2.515;
  const depth = r * Math.cos(TAU / 24);
  const width = 2 * r * Math.sin(TAU / 24);
  const ring = (u, v, w, t, c) => q.tube([0, u, 0], [0, v, 0], w, c, 12, t, true, TAU / 24);
  ring(-1.79, base, r - 0.159, r - 0.159, f.base);
  ring(base - 0.412, base - 0.103, r - 0.157, r + 0.176, f.panel);
  ring(base - 0.107, base + 0.081, r + 0.182, r + 0.182, f.trim);
  ring(base + 0.076, top, r, r, f.wall);
  for (let z = -3; z <= 3; z++) {
    const a = q.pivot(0, 0, 0, (z * TAU) / 12).pivot(-depth, 0, 0);
    const c = a.inBatch(b);
    a.box(-0.043, (top + base) * 0.5, width * 0.5, 0.124, top - base, 0.122, f.trim);
    if (Math.abs(z) < 2) micro(a, -0.019, base - 1.377, f.trim, smoked);
    for (let j = 0; j < n; j++) {
      const y = base + storey * j;
      sash(a, c, 0, y + 0.617, width - 0.166, storey - 0.968, f.trim, {
        columns: 1,
        apron: 0.097,
        glass: interior(8 + ((z + 3 + j * 5 + f.i) % 8)),
        wood: f.panel,
      });
      c.box(-0.083, y + 0.274, 0, 0.175, 0.287, width - 0.128, f.trim);
      c.box(-0.182, y + 0.274, 0, 0.065, 0.16, width - 0.209, f.wall);
      c.box(-0.041, y + storey - 0.217, 0, 0.202, 0.177, width + 0.039, f.panel);
    }
  }
  for (let j = 1; j < n; j++) {
    const y = base + j * storey;
    ring(y - 0.053, y + 0.049, r + 0.129, r + 0.129, f.trim);
  }
  ring(top - 0.136, top + 0.093, r, r + 0.317, f.trim);
  ring(top + 0.09, top + 0.173, r + 0.308, r + 0.361, f.panel);
  ring(top + 0.166, top + 0.26, r + 0.349, r + 0.348, f.trim);
  const points =
    f.kind === 'spire'
      ? [
          [0.266, r + 0.481],
          [0.818, r + 0.061],
          [1.447, r - 0.393],
          [h, 0.116],
        ]
      : [
          [0.266, r + 0.419],
          [0.521, r + 0.169],
          [1.041, r - 0.08],
          [1.535, r - 0.294],
          [1.946, r - 0.58],
          [2.248, r - 1.017],
          [h, 0.217],
        ];
  for (let i = 1; i < points.length; i++) {
    const [v, t] = points[i - 1],
      [y, u] = points[i];
    ring(top + v, top + y, t, u, f.kind === 'spire' ? roof : copper);
    for (let j = 0; j < 12; j++) {
      const m = q.pivot(0, 0, 0, ((j + 0.5) * TAU) / 12).inBatch(b);
      m.beam([-t, top + v, 0], [-u, top + y, 0], 0.062, 0.061, f.kind === 'spire' ? eaves : algae);
    }
  }
  ring(top + h - 0.073, top + h + 0.39, 0.151, 0.055, f.panel);
  ring(top + h + 0.368, top + h + 0.514, 0.047, 0.126, brass);
  ring(top + h + 0.51, top + h + 0.78, 0.127, 0.012, brass);
}

function bow(p, b, f, width, base, n, storey, square) {
  const mid = square ? width * 0.489 : width * 0.24;
  const x = square ? -1.051 : -1.346;
  const top = base + n * storey;
  const shape = [
    [0.061, -width * 0.5],
    [x, -mid],
    [x, mid],
    [0.061, width * 0.5],
  ];
  const row = (y) => shape.map(([u, v]) => [u, y, v]);
  p.face(row(base).reverse(), f.panel);
  p.face(row(top), f.wall);
  for (let i = 0; i < 3; i++) {
    const [u, v] = shape[i],
      [a, c] = shape[i + 1];
    const w = Math.hypot(a - u, c - v);
    const q = p.pivot((u + a) * 0.5, 0, (v + c) * 0.5, -Math.atan2(a - u, c - v)),
      fine = q.inBatch(b);
    q.box(0.029, (top + base) * 0.5, 0, 0.058, top - base, w + 0.011, f.wall);
    for (let j = 0; j < n; j++) {
      const y = base + j * storey;
      if (i === 1 || !square) {
        const glass = interior(8 + ((i * 7 + j * 3 + f.i) % 8));
        sash(q, fine, 0, y + 0.717, w - 0.111, storey - 1.047, f.trim, {
          columns: i === 1 ? (square ? 3 : 2) : 1,
          rows: 2,
          apron: 0.111,
          glass,
          wood: f.panel,
        });
        fine.box(-0.11, y + storey - 0.347, 0, 0.212, 0.12, w + 0.052, f.trim);
        fine.box(-0.097, y + 0.341, 0, 0.11, 0.348, w - 0.14, f.trim);
        fine.box(-0.163, y + 0.341, 0, 0.083, 0.201, w - 0.286, f.wall);
      } else micro(q, 0, y + 1.666, f.trim, dusk);
      q.box(-0.113, y + 0.039, 0, 0.26, 0.144, w + 0.143, f.trim);
      q.box(-0.072, y - 0.068, 0, 0.218, 0.093, w + 0.118, f.panel);
    }
    q.box(-0.113, top - 0.248, 0, 0.287, 0.138, w + 0.144, f.panel);
    q.box(-0.144, top - 0.084, 0, 0.412, 0.202, w + 0.311, f.trim);
    q.box(-0.188, top + 0.052, 0, 0.529, 0.096, w + 0.399, f.trim);
    for (let j = 0; j < Math.round(w / 0.33); j++)
      fine.box(
        -0.238,
        top - 0.25,
        (j - (Math.round(w / 0.33) - 1) * 0.5) * 0.33,
        0.173,
        0.181,
        0.121,
        f.trim,
      );
  }
}

function fireEscape(p, base, n, storey) {
  // Stagger the ladders to open the exit on alternate floors.
  for (let j = 0; j < n; j++) {
    const y = base + j * storey + 0.277,
      s = j % 2 ? 1 : -1;
    p.box(-1.045, y, 0, 1.518, 0.109, 3.253, iron);
    for (const z of both) {
      p.beam([-0.219, y - 0.622, z * 1.498], [-1.609, y, z * 1.498], 0.079, 0.062, iron);
      p.box(-1.037, y + 1.007, z * 1.564, 1.54, 0.095, 0.073, iron);
      for (let m = 0; m < 5; m++) p.box(-1.798 + m * 0.314, y + 0.507, z * 1.564, 0.034, 1.023, 0.037, iron);
    }
    for (const h of [0.18, 1.012]) p.box(-1.764, y + h, 0, 0.087, 0.081, 3.201, iron);
    for (let m = -7; m <= 7; m++) p.box(-1.747, y + 0.537, m * 0.196, 0.036, 1, 0.033, iron);
    if (j === n - 1) continue;
    for (const t of both)
      p.beam(
        [-1.001 + t * 0.311, y, s * 1.342],
        [-1.001 + t * 0.311, y + storey, -s * 1.204],
        0.064,
        0.052,
        iron,
      );
    for (let i = 0; i < 12; i++)
      p.box(
        -1.001,
        y + ((i + 0.5) * storey) / 12,
        s * (1.342 - (2.546 * (i + 0.5)) / 12),
        0.677,
        0.043,
        0.109,
        iron,
      );
  }
}

function block(p, b, i) {
  const [body, edge, door, n, kind] = colours[i];
  const store = kind === 'round' || kind === 'store';
  const base = store ? 4.21 : 2.942;
  const drum = kind === 'dome' || kind === 'spire';
  const storey = i % 2 === 0 ? 3.37 : 3.07;
  const roofline = base + n * storey;
  const f = {
    i,
    kind,
    wall: paint(body, kind === 'store' ? BRICK : STUCCO, 0.703, 0.482),
    trim: paint(edge, STUCCO, 0.726, 0.364),
    panel: paint(door, STUCCO, 0.671, 0.312),
    base: paint(edge, CONCRETE, 0.794, 0.511),
  };
  p.box(6.932, (roofline - 3.104) * 0.5, 0, 13.864, roofline + 3.104, 9.232, f.wall);
  p.box(6.916, (base - 2.244) * 0.5, 0, 13.936, base + 2.244, 9.298, tint(f.base, 0.869));
  p.box(6.881, base - 0.091, 0, 14.297, 0.272, 9.562, f.trim);
  p.box(6.83, base + 0.068, 0, 14.334, 0.093, 9.571, f.panel);
  if (store) {
    shop(p, b, 0, 0.292, 8.562, 3.134, kind === 'store' ? 1 : 3, kind === 'store' ? charcoal : algae, {
      bays: 7,
      door: -1,
    });
    canopy(p, 0, 3.713, 8.837, kind === 'store' ? blue : algae, { depth: 1.781, drop: 0.611, stripes: 26 });
    p.box(-0.538, -0.45, 0, 1.247, 1.488, 8.959, ledge);
    p.box(-1.348, -0.579, 0, 0.561, 1.398, 9.066, granite);
    p.box(-1.906, -0.71, 0, 0.604, 1.373, 9.188, f.base);
  } else {
    const z = drum ? -2.161 : 2.167;
    p.box(-0.13, 1.148, z, 0.22, 2.461, 3.875, f.panel);
    for (let j = 0; j < 5; j++) {
      const y = j * 0.492 + 0.127;
      p.box(-0.23, y, z, 0.146, 0.451, 3.536, f.trim);
      for (let k = -1; k <= 1; k++)
        b.box(-0.318, y, z + k * 1.144, 0.079, 0.283, 0.98, j === 4 ? smoked : tint(f.trim, 0.86));
    }
    const entry = drum ? 0.94 : -1.731;
    p.box(-0.142, 1.221, entry, 0.212, 2.441, 1.667, f.panel);
    radialStone(p, 2.11, entry, 0.622, 0.209, -0.326, 0.414, f.trim, { steps: 12 });
    windowWall(p, -0.273, 1.098, entry, 0.943, 0.971, interior(7));
    for (const d of both) {
      p.box(-0.222, 1.119, entry + d * 0.747, 0.239, 2.101, 0.191, f.trim);
      b.box(-0.322, 1.125, entry + d * 0.412, 0.085, 0.291, 0.061, brass);
    }
    p.box(-0.71, -0.441, entry, 1.509, 1.231, 1.953, granite);
    p.box(-1.619, -0.624, entry, 0.501, 1.271, 2.164, f.base);
    if (!drum) vents(b, -0.173, 1.593, -3.674, 0.975, 0.979, f.panel);
  }
  if (drum) {
    turret(p.pivot(-0.106, 0, 2.531), f, b, base, n, 2.073, storey);
    bow(p.pivot(0, 0, -2.304), b, f, 3.797, base, n, storey, false);
  } else if (kind === 'store' || kind === 'round') {
    for (let j = 0; j < n; j++) {
      const y = base + j * storey + 0.652;
      for (const side of both) {
        const z = side * 2.699;
        sash(p, b, z, y, 2.639, 2.003, f.trim, {
          glass: interior(8 + ((j + i + side + 1) % 8)),
          wood: f.panel,
          columns: 2,
        });
        if (kind === 'store') p.box(-0.152, y + 2.141, z, 0.276, 0.188, 3.055, f.base);
      }
      sash(p, b, 0, y - 0.116, 1.784, 2.128, f.trim, { glass: smoked, wood: f.panel });
    }
    if (kind === 'store') fireEscape(b, base, n, storey);
    else {
      const q = p.pivot(0, 0, 0);
      for (let j = 0; j < n; j++) {
        const level = base + j * storey + 0.227;
        q.box(-0.617, level, 0, 1.323, 0.182, 6.712, cream);
        for (let k = -3; k <= 3; k++) b.box(-1.216, level + 0.567, k * 1.069, 0.098, 1.143, 0.096, f.trim);
        for (let k = 0; k < 4; k++) b.box(-1.211, level + 0.108 + 0.313 * k, 0, 0.103, 0.057, 6.496, f.panel);
        b.box(-1.224, level + 1.128, 0, 0.197, 0.113, 6.565, f.trim);
      }
    }
  } else {
    for (const s of both) bow(p.pivot(0, 0, s * 2.393), b, f, 4.239, base, n, storey, kind === 'square');
  }
  for (const side of both) {
    const q = p.pivot(6.893, 0, side * 4.628, (-side * TAU) / 4);
    if (kind !== 'store' || side < 0)
      for (let j = 0; j < n; j++)
        for (const z of [-5.001, -2.377, 1.59, 4.23])
          micro(q, z, base + j * storey + 1.509, f.trim, (z + j) % 2 < 1 ? smoked : dusk);
    for (const z of [-4.263, -0.926, 3.882]) micro(q.pivot(-0.045, 0, 0), z, 1.527, f.trim, dusk);
    q.box(-0.142, roofline - 0.341, 0, 0.373, 0.158, 13.849, f.trim);
    q.box(-0.132, roofline - 0.173, 0, 0.367, 0.171, 13.913, f.panel);
    q.tube([-0.129, -0.339, -side * 5.806], [-0.129, roofline, -side * 5.806], 0.088, railing, 6);
    p.box(-0.162, roofline * 0.5, side * 4.502, 0.267, roofline, 0.193, f.trim);
  }
  p.box(6.832, roofline - 0.057, 0, 14.581, 0.247, 9.766, f.trim);
  p.box(6.756, roofline + 0.136, 0, 14.766, 0.172, 9.831, ledge);
  p.box(6.831, roofline + 0.289, 0, 14.472, 0.186, 9.735, kind === 'square' ? roof : f.trim);
  p.box(6.925, roofline + 0.363, 0, 13.559, 0.156, 8.834, iron);
  p.box(0.052, roofline + 0.536, 0, 0.394, 0.456, 9.127, f.wall);
  p.box(0.036, roofline + 0.803, 0, 0.51, 0.128, 9.251, f.trim);
  p.box(8.396, roofline + 0.941, 0.54, 5.063, 1.373, 5.571, f.wall);
  p.box(8.411, roofline + 1.684, 0.54, 5.385, 0.207, 5.863, granite);
  if (i % 3 === 0) {
    p.box(4.253, roofline + 1.291, 3.002, 0.998, 2.174, 1.091, ledge);
    p.box(4.221, roofline + 2.39, 3.012, 1.261, 0.221, 1.31, f.trim);
  }
  if (kind === 'round') {
    // A shallow curved parapet.
    for (let j = -7; j <= 7; j++) {
      const h = 0.522 + 0.756 * Math.cos(j * 0.207);
      p.box(-0.073, roofline + 0.479 + h / 2, j * 0.398, 0.318, h, 0.402, f.wall);
      p.box(-0.139, roofline + 0.512 + h, j * 0.398, 0.406, 0.114, 0.411, f.trim);
    }
  }
}

export function flats(town) {
  const all = parcels(town.road);
  for (let i = 0; i < colours.length; i++) {
    const locations = all.filter((h) => h.style === 8 + i).map((h) => h.p);
    const p = town.repeat('Pacific Heights ' + i, locations, { to: 644, scale: false, facade: true });
    const detail = town
      .batch('Ironwork ' + i, { to: 137, probe: false, cast: false, repeat: p.data.flags.repeat })
      .pivot(...p.o);
    block(p, detail, i);
  }
}

export function murals(town) {
  const b = town.batch('Painted walls', { to: 422, cast: false });
  for (const { p, s, side, style } of parcels(town.road)) {
    if (style !== 12) continue;
    const q = p.pivot(6.893, 0, 4.628, -TAU / 4).inBatch(b);
    const [name, width] = side < 0 ? ['july', 5.862] : s < 300 ? ['sill', 11.173] : ['race', 10.752];
    printed(q, -0.041, 8.973, 0.253, width, name, {
      rough: 0.829,
      glow: 0.009,
      wear: 0.831,
      colour: 'efdeca',
    });
  }
}
