// Pattern book for the steep streets above the sea. A parcel starts at
// the front wall, with the ground floor cut into the hill. The stair,
// bay, cornice, fretwork and roof share that one local coordinate system.
import { paint, tint, glow, TILE, STUCCO, STEEL, TIN, SIDING, CONCRETE } from './kit.mjs';
import { sash, gabled, charcoal, eaves, granite, copper, algae } from './storefront.mjs';
import { windowWall, dusk, interior, rotateDial } from './masonry.mjs';
import { streetSite } from './street.mjs';
import { TAU } from '../../../coast/core/math.mjs';

export const profiles = [
  // siding, mouldings, door, inset, roof, gable, height of main hall, bay
  ['d2a098', 'fff4e0', '733e3e', '435b67', '453e40', 0, 3.81, 1],
  ['7ba4ac', 'f8ecd4', '23576b', '673e3b', '393f4b', 2, 3.97, 0],
  ['eebb65', 'fff1d0', '883d30', '94644d', '523e30', 1, 3.72, 0],
  ['b5c9aa', 'f8e8ca', '3e5952', '582a3a', '52535a', 2, 3.86, 1],
  ['b37e70', 'eeddba', 'f0b650', '4d242b', '44433f', 1, 3.55, 0],
  ['a196b9', 'fcf1df', '633451', '5b435a', '4e4954', 0, 3.79, 0],
  ['639e8e', 'faecd8', '6e373f', '263d3b', '4f4a46', 2, 3.68, 1],
  ['f1d4ac', 'f8f2dd', '376275', '4d656c', '695145', 1, 3.72, 0],
];
const accents = paint('c18a47', STEEL, 0.276, 0.237, 0.611);
const zinc = paint('a29985', TIN, 0.54, 0.37, 0.335);
const light = glow('ffd089', 1.7);
const steps = paint('c3b6a1', CONCRETE, 0.778, 0.38);
const square = (p, x, y, z, r, finish) =>
  rotateDial(p.pivot(x, y, z), TAU / 8).box(0, 0, 0, 0.073, r, r, finish);
const opposite = [-1, 1];

function cap(p, x, y, z, h, t, accent) {
  p.tube([x, y, z], [x, y + 0.143 * h, z], 0.112, t, 8, 0.131, false);
  p.tube([x, y + 0.143 * h, z], [x, y + 0.584 * h, z], 0.12, t, 8, 0.043, false);
  p.tube([x, y + 0.58 * h, z], [x, y + 0.736 * h, z], 0.034, accent, 8, 0.083, false);
  p.tube([x, y + 0.733 * h, z], [x, y + h, z], 0.084, accent, 8, 0.005, false);
}

// Slanted returns on both sides get their own glass ray and sill.
function carvedBay(p, detail, f, base, top, lower, hall, up, style) {
  const w = f.square ? 1.825 : 1.21,
    total = 2.363,
    x = f.square ? -1.177 : -1.475;
  const path = [
    [0.07, -total],
    [x, -w],
    [x, w],
    [0.07, total],
  ];
  const ring = (y) => path.map(([a, b]) => [a, y, b]);
  p.face(ring(base).reverse(), f.wood);
  p.face(ring(top), f.wood);
  for (let k = 0; k < 3; k++) {
    const [a, b] = path[k],
      [u, v] = path[k + 1];
    const mid = k === 1;
    const length = Math.hypot(u - a, v - b),
      angle = -Math.atan2(u - a, v - b);
    const q = p.pivot((a + u) / 2, 0, (b + v) / 2, angle),
      r = q.inBatch(detail);
    q.box(0.033, (base + top) * 0.5, 0, 0.066, top - base, length + 0.008, f.wall);
    for (const [j, level] of [lower, lower + hall].entries()) {
      const opening = j ? up : hall,
        wide = length - 0.222,
        h = opening - 1.113;
      const set = 8 + ((style + j * 5 + k * 3) % 8);
      sash(q, r, 0, level + 0.679, wide, h, f.trim, {
        glass: interior(set),
        columns: mid ? (f.square ? 3 : 2) : 1,
        apron: 0.102,
        wood: f.wood,
      });
      r.box(-0.139, level + opening - 0.923, 0, 0.09, 0.087, wide - 0.164, f.trim);
      r.box(-0.142, level + opening - 0.657, 0, 0.074, 0.357, wide - 0.174, f.ink);
      const n = mid ? (f.square ? 9 : 7) : 3;
      for (let i = 0; i < n; i++)
        square(
          r,
          -0.196,
          level + opening - 0.67,
          (wide - 0.19) * ((i + 0.5) / n - 0.5),
          0.158,
          i % 2 ? f.trim : accents,
        );
      if (!j) {
        q.box(-0.064, level + 0.292, 0, 0.211, 0.503, length + 0.063, f.trim);
        r.box(-0.178, level + 0.285, 0, 0.081, 0.328, length - 0.143, f.wall);
        r.box(-0.223, level + 0.293, 0, 0.026, 0.208, length - 0.252, f.wood);
        r.box(-0.243, level + 0.298, 0, 0.026, 0.137, length - 0.341, f.wall);
      } else {
        q.box(-0.083, level + 0.237, 0, 0.205, 0.475, length + 0.036, f.trim);
        r.box(-0.2, level + 0.224, 0, 0.082, 0.273, length - 0.157, f.wall);
        for (let i = 0; i < n; i++)
          r.box(-0.223, level + 0.226, (length - 0.163) * ((i + 0.5) / n - 0.5), 0.063, 0.292, 0.046, f.trim);
      }
      q.box(-0.061, level - 0.057, 0, 0.259, 0.133, length + 0.108, f.wood);
      q.box(-0.082, level + 0.052, 0, 0.314, 0.109, length + 0.144, f.trim);
    }
    q.box(-0.062, top - 0.101, 0, 0.294, 0.193, length + 0.186, f.trim);
    q.box(-0.112, top + 0.033, 0, 0.331, 0.08, length + 0.194, f.ink);
    for (const s of opposite) {
      const z = (length - 0.084) * 0.5 * s;
      q.box(-0.101, (lower + top) * 0.5, z, 0.211, top - lower, 0.139, f.trim);
      for (const v0 of [lower, lower + hall]) {
        r.box(-0.116, v0 + 0.691, z, 0.272, 0.417, 0.184, f.trim);
        r.box(-0.133, v0 + 0.886, z, 0.293, 0.067, 0.215, f.wood);
        r.box(-0.154, v0 + 0.964, z, 0.301, 0.076, 0.226, accents);
      }
    }
  }
  // Below the eave and above the garage header.
  p.box(x * 0.48, base + 0.066, 0, -x + 0.068, 0.149, 2 * w + 0.268, f.ink);
  p.box(x * 0.48, top + 0.08, 0, -x + 0.117, 0.161, 2 * w + 0.214, f.wood);
}

function crown(p, detail, f, y, h, w) {
  const b = detail;
  gabled(p, -1.423, y, 0, 14.851, w, h, f.roof, f.wall, f.trim);
  const x = -1.493;
  const half = w / 2;
  p.box(x + 0.143, y - 0.141, 0, 0.853, 0.268, w + 0.559, f.trim);
  p.box(x - 0.048, y + 0.013, 0, 1.007, 0.116, w + 0.771, f.wood);
  b.box(x - 0.064, y + 0.115, 0, 1.033, 0.094, w + 0.814, f.trim);
  for (let i = -10; i <= 10; i++) {
    const z = (i * (w + 0.391)) / 21;
    b.box(x - 0.328, y - 0.246, z, 0.271, 0.238, 0.126, f.trim);
    if ((i + 10) % 5 === 0) b.box(x - 0.354, y - 0.374, z, 0.393, 0.169, 0.153, f.wood);
  }
  for (const side of opposite) {
    const point = (t, offset, d) => [x + offset, y + 0.062 + h * (1 - t) + d, side * t * (half + 0.272)];
    p.beam(point(0, -0.431, 0), point(1, -0.431, 0), 0.321, 0.183, f.trim);
    b.beam(point(0.012, -0.529, 0.033), point(0.991, -0.529, 0.033), 0.187, 0.06, f.wood);
    p.beam(point(0.018, -0.117, -0.339), point(0.918, -0.117, -0.339), 0.101, 0.102, f.ink);
    for (let i = 0; i < 14; i++) {
      const [a, v, z] = point((i + 0.58) / 14, -0.57, 0.03);
      b.box(a, v, z, 0.044, 0.094, 0.096, i % 3 === 0 ? accents : f.trim);
    }
    if (f.kind === 0) {
      for (let j = 0; j < 6; j++) {
        const z = 1.016 + 0.236 * j;
        const top = h * (1 - z / half) - 0.508;
        if (top > 0.202) b.box(x - 0.033, y + 0.095 + top * 0.5, side * z, 0.123, top, 0.073, f.trim);
      }
      for (let j = 1; j <= 6; j++) {
        const rail = half * (1 - (0.202 + 0.251 * j + 0.487) / h) - 0.917;
        if (rail > 0.069)
          b.box(x - 0.041, y + 0.202 + 0.251 * j, side * (0.917 + 0.5 * rail), 0.1, 0.074, rail, f.trim);
      }
    } else if (f.kind === 1) {
      const panel = [
        [x - 0.021, y + 0.265, side * 0.947],
        [x - 0.021, y + 0.265, side * 2.224],
        [x - 0.021, y + 1.693, side * 0.947],
      ];
      b.face(side > 0 ? panel : panel.reverse(), f.ink);
      b.beam([x - 0.07, y + 0.329, side * 1.021], [x - 0.07, y + 1.53, side * 1.021], 0.106, 0.087, f.trim);
      square(b, x - 0.071, y + 0.654, side * 1.351, 0.338, f.trim);
    } else {
      b.box(x - 0.045, y + 0.262, side * 1.793, 0.114, 0.102, 1.764, f.ink);
      for (let j = 0; j < 5; j++) square(b, x - 0.042, y + 0.518, side * (1.077 + j * 0.248), 0.083, f.trim);
    }
  }
  sash(p, b, 0, y + 0.448, 1.683, 1.976, f.trim, {
    x,
    glass: interior(14),
    columns: 2,
    apron: 0.138,
    wood: f.ink,
  });
  p.box(x - 0.136, y + 2.483, 0, 0.423, 0.161, 1.872, f.trim);
  b.box(x - 0.155, y + 2.61, 0, 0.462, 0.085, 1.926, f.ink);
  if (f.kind !== 0) square(b, x - 0.039, y + 2.979, 0, 0.322, f.trim);
  cap(p, x - 0.284, y + h + 0.118, 0, 0.91, f.trim, accents);
}

function turned(p, y0, y1, f) {
  const h = y1 - y0;
  p.box(0, y0 + h * 0.153, 0, 0.261, h * 0.32, 0.267, f.trim);
  p.box(0, y0 + h * 0.309, 0, 0.31, 0.081, 0.31, f.ink);
  p.tube([0, y0 + h * 0.31, 0], [0, y0 + h * 0.873, 0], 0.123, f.trim, 10, 0.083, false);
  p.tube([0, y0 + h * 0.87, 0], [0, y0 + h * 0.902, 0], 0.135, accents, 10, 0.142, false);
  p.box(0, y0 + h * 0.94, 0, 0.304, h * 0.116, 0.303, f.trim);
  p.box(0, y0 + h * 0.978, 0, 0.448, 0.127, 0.416, f.wood);
}
function entrance(p, b, f, floor, eave, storey, index) {
  // A light above the door casts into the recessed entry. The glass in
  // the two leaves looks into the same hallway.
  const x = 0.823,
    pz = 2.881,
    w = 1.854,
    top = floor + 3.061;
  const left = 1.728,
    right = 4.068;
  p.box(x + 0.178, floor + 1.331, pz, 0.432, 2.691, w, f.ink);
  for (const side of opposite) {
    const z = pz + side * 0.432;
    p.box(x - 0.076, floor + 1.329, z, 0.092, 2.593, 0.801, f.wood);
    windowWall(p, x - 0.131, floor + 1.173, z, 0.581, 1.276, interior(7));
    for (let j = 0; j < 3; j++) {
      b.box(x - 0.132, floor + 0.404 + j * 0.25, z, 0.058, 0.213, 0.594, f.ink);
      b.box(x - 0.175, floor + 0.413 + j * 0.25, z, 0.049, 0.147, 0.506, f.wood);
    }
    for (const d of opposite) b.box(x - 0.159, floor + 1.817, z + d * 0.292, 0.085, 1.318, 0.044, accents);
    b.box(x - 0.22, floor + 1.142, z - side * 0.297, 0.098, 0.19, 0.058, accents);
  }
  for (const z of [pz - 1.052, pz + 1.052]) {
    p.box(x - 0.017, floor + 1.54, z, 0.462, 3.155, 0.221, f.trim);
    b.box(x - 0.268, floor + 1.54, z, 0.051, 3.155, 0.057, f.wood);
  }
  p.box(x - 0.101, floor + 2.627, pz, 0.388, 0.11, 2.041, f.trim);
  windowWall(p, x - 0.05, floor + 2.675, pz, w, 0.442, dusk);
  p.box(x - 0.113, top + 0.071, pz, 0.572, 0.187, 2.394, f.trim);
  const n = 15,
    h = floor / (n - 2.17),
    t = 0.302;
  const landing = -0.929;
  p.box(0.199, (floor - 2.551) * 0.5, pz, 2.301, floor + 2.551, 2.741, steps);
  for (let j = 0; j < n; j++) {
    const max = floor - h * (n - j),
      a = landing - (n - j) * t;
    p.box(a + t * 0.5, (max - 1.531) * 0.5, pz, t + 0.015, max + 1.531, 2.254, steps);
    b.box(a, max - 0.046, pz, 0.142, 0.094, 2.263, tint(steps, 1.13));
  }
  for (const z of [left, right]) {
    const x0 = landing - n * t + 0.11,
      x1 = landing - 0.052;
    const rail0 = [x0, 0.674 + floor - h * (n - 0.2), z],
      rail1 = [x1, floor + 0.769, z];
    p.beam(rail0, rail1, 0.486, 0.217, f.wall);
    p.beam([x0, rail0[1] + 0.277, z], [x1, rail1[1] + 0.277, z], 0.109, 0.291, f.trim);
    p.beam([x0, rail0[1] - 0.572, z], [x1, rail1[1] - 0.572, z], 0.851, 0.241, f.wall);
    for (const x2 of [x0, x0 + t * 7.4, x1]) {
      const y = rail0[1] + ((rail1[1] - rail0[1]) * (x2 - x0)) / (x1 - x0) + 0.42;
      p.box(x2, (y - 1.731) * 0.5, z, 0.372, y + 1.731, 0.362, f.trim);
      p.box(x2, y - 0.083, z, 0.404, 0.078, 0.419, f.wood);
      p.box(x2, y + 0.02, z, 0.493, 0.13, 0.478, f.trim);
      if (x2 === x0) {
        cap(b, x2, y + 0.081, z, 0.448, f.ink, accents);
        b.box(x2 - 0.21, y - 0.346, z, 0.111, 0.299, 0.119, f.ink);
      }
    }
    p.box(0.027, floor + 0.473, z, 2.081, 0.938, 0.106, f.wall);
    p.box(0.031, floor + 0.986, z, 2.21, 0.125, 0.171, f.trim);
    turned(b.pivot(-0.893, 0, z), floor + 0.84, storey - 0.217, f);
    p.box(-0.891, floor + 2, z, 0.131, 2.121, 0.136, f.trim);
    b.beam([-0.874, storey - 0.864, z], [-0.291, storey - 0.243, z], 0.124, 0.102, f.trim);
  }
  // Porch transom and canopy.
  p.box(0.039, storey - 0.153, pz, 2.697, 0.249, 2.971, f.trim);
  p.box(-0.116, storey + 0.024, pz, 2.649, 0.161, 3.115, f.wood);
  for (let j = 0; j <= 10; j++) {
    b.box(-1.263, storey - 0.378, pz + (j - 5) * 0.266, 0.143, 0.203, 0.121, f.trim);
    if (j % 2 === 0) b.box(-1.278, storey - 0.533, pz + (j - 5) * 0.266, 0.135, 0.143, 0.078, f.wood);
  }
  b.tube([-0.455, storey - 0.232, pz], [-0.455, storey - 0.681, pz], 0.034, charcoal);
  b.tube([-0.455, storey - 0.633, pz], [-0.455, storey - 0.786, pz], 0.062, algae, 6, 0.182);
  b.tube([-0.455, storey - 0.769, pz], [-0.455, storey - 1.06, pz], 0.142, light, 6, 0.083);
  if (index % 2 === 1) {
    // An enclosed projecting upper room.
    p.box(0.02, (eave + storey) * 0.5, pz, 2.272, eave - storey, 2.86, f.wall);
    sash(p, b, pz, storey + 0.717, 2.165, eave - storey - 1.06, f.trim, {
      x: -1.123,
      glass: interior(8 + index),
      wood: f.ink,
    });
    for (const side of opposite)
      p.box(-1.114, (storey + eave) * 0.5, pz + side * 1.343, 0.134, eave - storey, 0.153, f.trim);
    p.box(-1.119, storey + 0.321, pz, 0.168, 0.093, 2.811, f.wood);
  } else {
    sash(p, b, pz, storey + 0.236, 2.224, eave - storey - 0.645, f.trim, {
      x: 0.842,
      glass: interior(8 + index),
      wood: f.ink,
    });
    for (const z of [left, right]) {
      p.box(-1.057, (eave + storey) * 0.5, z, 0.158, eave - storey, 0.163, f.trim);
      b.box(-1.056, storey + 0.53, z, 0.226, 1.049, 0.226, f.trim);
      b.box(-1.061, storey + 1.105, z, 0.265, 0.084, 0.259, f.wood);
      b.beam(
        [-1.063, eave - 0.806, z],
        [-1.063, eave - 0.194, z === left ? z + 0.631 : z - 0.631],
        0.12,
        0.129,
        f.trim,
      );
      p.box(-0.13, storey + 1.064, z, 2.116, 0.13, 0.154, f.trim);
      for (let j = 0; j < 9; j++) b.box(-0.83 + j * 0.192, storey + 0.559, z, 0.058, 0.958, 0.054, f.trim);
    }
    for (const y of [storey + 0.211, storey + 1.074]) p.box(-1.084, y, pz, 0.203, 0.12, 2.526, f.trim);
    p.box(-1.084, storey + 0.967, pz, 0.152, 0.049, 2.361, f.wood);
    for (let j = 0; j < 13; j++)
      b.box(-1.087, storey + 0.568, pz + (j - 6) * 0.173, 0.055, 0.853, j % 2 ? 0.055 : 0.081, f.trim);
  }
  p.box(-0.189, eave - 0.159, pz, 2.721, 0.23, 3.172, f.trim);
  p.box(-0.112, eave - 0.023, pz, 3.077, 0.088, 3.216, f.wood);
}

export function bayDimensions(style) {
  const [, , , , , kind, hall, box] = profiles[style];
  return { floor: 2.431 + kind * 0.104, hall, box: !!box };
}
function victorian(p, b, style) {
  const [body, trim, wood, ink, tile, kind, hall, box] = profiles[style];
  const f = {
    wall: paint(body, SIDING, 0.779, 0.516, 0, 0, 2.719),
    trim: paint(trim, STUCCO, 0.67, 0.277),
    wood: paint(wood, STUCCO, 0.59, 0.291),
    ink: paint(ink, STUCCO, 0.608, 0.321),
    roof: paint(tile, TILE, 0.713, 0.741, 0, 0, 2.78),
    kind,
    square: !!box,
  };
  const base = bayDimensions(style).floor,
    mid = base + hall,
    up = 3.528 + 0.097 * (style % 2),
    top = mid + up;
  const centre = -1.547,
    w = 5.794,
    span = 13.4;
  // The deeper wing steps back, leaving the doorway in shade.
  p.box(span * 0.5, (top - 3.01) * 0.5, centre, span, top + 3.01, w, f.wall);
  p.box((span + 0.837) * 0.5, (top - 3.03) * 0.5, 2.893, span - 0.837, top + 3.03, 3.086, f.wall);
  p.box(
    span * 0.5 - 0.119,
    base * 0.5 - 1.017,
    centre,
    span + 0.175,
    base + 2.049,
    w + 0.107,
    tint(f.wall, 0.891),
  );
  p.box(0.496, top - 0.119, centre, 2.659, 0.251, w + 0.125, f.trim);
  for (const z of [-4.341, 1.25, 4.346]) {
    const x = z < 2 ? -0.012 : 0.827;
    p.box(x, top * 0.5, z, 0.202, top, 0.19, f.trim);
    b.box(x - 0.119, top * 0.5, z, 0.052, top, 0.079, f.wood);
  }
  for (const y of [base - 0.142, mid - 0.086, top - 0.113]) {
    p.box(0.164, y, centre, 1.102, 0.263, w + 0.147, f.trim);
    p.box(0.232, y + 0.155, centre, 1.061, 0.082, w + 0.181, f.ink);
    for (const side of opposite)
      p.box(span * 0.5 + 0.32, y, side * 4.473, span - 0.536, 0.127, 0.131, f.trim);
  }
  // Garage doors sit behind the projecting bay. Fixed vents at each side.
  const door = style % 3 === 0 ? f.wood : f.trim;
  p.box(-0.222, 1.026, centre, 0.127, 2.131, 4.008, f.ink);
  for (let j = 0; j < 5; j++) {
    const y = 0.134 + j * 0.428;
    p.box(-0.303, y, centre, 0.062, 0.392, 3.814, door);
    for (let i = -2; i <= 2; i++)
      b.box(-0.347, y, centre + i * 0.721, 0.04, 0.238, 0.61, j === 4 ? dusk : tint(door, 0.81));
  }
  for (const side of opposite) {
    p.box(-0.311, 1.06, centre + side * 2.03, 0.261, 2.321, 0.217, f.trim);
    b.beam([-0.211, 1.731, centre + side * 2.19], [-0.67, base, centre + side * 2.19], 0.131, 0.163, f.trim);
  }
  p.box(-0.371, base - 0.284, centre, 0.318, 0.263, 4.516, f.wood);
  carvedBay(p.pivot(0, 0, centre), b, f, base - 0.152, top - 0.212, base, hall, up, style);
  entrance(p, b, f, base, top, mid, style);
  crown(p.pivot(0, 0, centre), b.pivot(0, 0, centre), f, top, 3.88 + kind * 0.223, w);
  // Lower side roof and a brick party-wall chimney.
  p.beam([5.857, top + 2.331, 0.143], [5.857, top + 0.034, 4.731], 0.276, 15.144, f.roof);
  p.beam([-1.614, top + 2.297, 0.149], [-1.614, top + 0.006, 4.826], 0.279, 0.193, f.trim);
  p.beam([-1.715, top + 2.29, 0.152], [-1.715, top + 0.019, 4.804], 0.095, 0.078, f.ink);
  p.extrusion(
    -1.456,
    span,
    [
      [top, 0.454],
      [top + 2.121, 0.454],
      [top, 4.513],
    ],
    f.wall,
  );
  if (kind === 2) {
    p.box(-1.521, top + 0.389, 2.382, 0.158, 0.651, 1.773, f.trim);
    b.box(-1.606, top + 0.403, 2.382, 0.157, 0.391, 1.547, f.ink);
    for (let j = -3; j <= 3; j++) b.box(-1.7, top + 0.399, 2.382 + j * 0.213, 0.062, 0.392, 0.048, f.trim);
  }
  p.box(5.82, top - 0.044, 4.617, 15.102, 0.137, 0.157, style % 2 ? copper : eaves);
  cap(p, -1.609, top + 0.082, 4.526, 0.854, f.trim, accents);
  p.box(8.351, top + 0.716, -3.674, 1.224, 4.886, 0.79, granite);
  p.box(8.355, top + 3.09, -3.677, 1.481, 0.244, 1.017, steps);
  for (const offset of [-0.305, 0.301]) {
    p.tube(
      [8.35 + offset, top + 3.186, -3.672],
      [8.35 + offset, top + 3.689, -3.672],
      0.197,
      f.wood,
      8,
      0.157,
    );
  }
  // Tall side walls are lit between the houses. Modest trim here keeps
  // their silhouettes quiet behind the painted fronts.
  for (const s of opposite) {
    const q = p.pivot(7.015, 0, s * 4.446, -s * TAU * 0.25);
    for (const level of [base, mid])
      for (const z of [-4.472, -1.391, 1.521, 4.18]) {
        q.box(-0.05, level + 1.703, z, 0.161, 1.951, 1.434, f.trim);
        windowWall(q, -0.139, level + 0.84, z, 1.157, 1.672, dusk);
        q.box(-0.159, level + 1.627, z, 0.121, 0.107, 1.277, f.ink);
      }
    const pipe = q.pivot(-0.176, 0, s * -5.944);
    pipe.tube([0, -1.137, 0], [0, top, 0.012], 0.071, zinc, 6);
  }
}
export const rows = [
  // Each group is a walkable stretch of street. The breaks stay open.
  [-1, 10.8, [15, 10, 14, 0, 2, 6, 11, 12]],
  [-1, 113.3, [13, 9, 8, 4, 5, 3, 15]],
  [-1, 284.6, [14, 11, 8, 13, 9]],
  [1, 60.6, [12, 8, 15]],
  [1, 114.6, [11, 14, 10, 7, 0, 8, 13]],
  [1, 211.8, [15, 1, 4, 7, 0, 3, 2, 5]],
  [1, 312.5, [12, 10, 6]],
];

export const parcelDepth = (side) => (side === 1 ? 25.632 : 19.441);
export const datum = (road, s, side) => {
  const f = road.frame(s);
  return f.y + side * f.bank * 9.95 - 0.115;
};
export const stoop = (road, s, side) => datum(road, s, side) + (side === 1 ? 0.616 : 1.344);
export function parcels(road) {
  const houses = [];
  for (const [side, start, types] of rows) {
    let s = start;
    const d = side * parcelDepth(side);
    for (const style of types) {
      const p = streetSite(road, s, d, stoop(road, s, side), true);
      houses.push({ p, s, side, style });
      const f = road.frame(s + 5.3);
      s += 10.838 / (1 - f.k * (d + side * 6.18));
    }
  }
  return houses;
}
export function drawSteiner(town) {
  const houses = parcels(town.road);
  for (let i = 0; i < profiles.length; i++) {
    const spots = houses.filter((x) => x.style === i).map((x) => x.p);
    const p = town.repeat('Steiner ' + i, spots, { to: 664, scale: false, facade: true });
    const b = town
      .batch('Turned work ' + i, { to: 127, probe: false, cast: false, repeat: p.data.flags.repeat })
      .pivot(...p.o);
    victorian(p, b, i);
  }
}
