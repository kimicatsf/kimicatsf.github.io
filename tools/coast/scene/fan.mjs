// The crowd uses eight independent rigid elements with soft cuffs over
// the joint lines. The vertex stream carries a joint number in the first
// byte of surface, followed by a palette slot. Geometry is in metres.
import { paint, normal } from './kit.mjs';
import { egg } from './crew.mjs';
import { Clay, stroke } from './sculpt.mjs';

const sides = [-1, 1];
const ink = (which, value, channel = 0, variant = 0) =>
  paint(value, which, channel / 255, 0.031, variant / 255);
const fur = (id) => ink(id, 0xfffaf4, 1);
const shirt = (id) => ink(id, 0xf7f8ff, 2);
const accent = (id) => ink(id, 0xe7efeb, 3);
const chalk = (id) => ink(id, 0xf8ebd8, 4);
const stripe = (id) => ink(id, 0xaf906f, 5);
const denim = ink(0, 0x28282f);
const sole = ink(0, 0xc7bbab);
const jersey = shirt(1);
const collar = accent(1);
const lining = ink(1, 0x352a24);
const snow = chalk(2);
const rose = ink(2, 0xb56667);
const cocoa = ink(2, 0x361d16);
const eye = ink(2, 0x0e0d0c, 6);
const iris = ink(2, 0x99cca7, 7);
const glint = ink(2, 0xfffff1, 8);
const tabby = stripe(2);
const coat = fur(2);
const seam = ink(1, 0xf3e6cf);
const silver = ink(1, 0xbcb4a6);
const candy = ink(2, 0xb26858);
const fond = ink(2, 0xcfcac0, 1);

function faceSculpt(p, near) {
  const shape = new Clay([-0.271, -0.216, -0.269], [0.212, 0.317, 0.269], 0.0052);
  shape
    .bulb([0.018, 0.012, 0], [0.167, 0.17, 0.2])
    .bulb([-0.037, -0.036, 0], [0.154, 0.123, 0.193], 0.048)
    .bulb([-0.149, -0.048, 0], [0.066, 0.079, 0.081], 0.021)
    .bulb([-0.133, -0.103, 0], [0.061, 0.054, 0.086], 0.026);
  for (const s of sides) {
    shape
      .bulb([-0.127, -0.065, 0.065 * s], [0.071, 0.059, 0.084], 0.023)
      .bulb([-0.07, -0.049, 0.121 * s], [0.084, 0.073, 0.079], 0.033)
      .cable(
        [
          [0.009, 0.101, 0.119 * s, 0.071],
          [0.006, 0.211, 0.177 * s, 0.039],
          [-0.003, 0.252, 0.191 * s, 0.023],
        ],
        0.026,
      )
      .bulb([-0.026, 0.146, 0.131 * s], [0.029, 0.055, 0.052], 0.019)
      .cable(
        [
          [-0.069, 0.114, 0.13 * s, 0.067],
          [-0.042, 0.183, 0.16 * s, 0.045],
          [-0.029, 0.224, 0.181 * s, 0.02],
        ],
        0.012,
        true,
      )
      .bulb([-0.157, 0.01, 0.092 * s], [0.058, 0.062, 0.064], 0.011, { cut: true });
  }
  shape.render(
    p,
    (x, y, z) => {
      const a = Math.abs(z);
      if (y < -0.127 || (x < -0.154 && y < -0.045 && a < 0.148)) return snow;
      if (x < 0.005 && y > 0.154 && a > 0.113) return candy;
      if (y > 0.19) return tabby;
      if (y < -0.08 && x > -0.02) return fond;
      return coat;
    },
    near ? 1298 : 223,
    0.074,
    0.018,
  );
  for (const s of sides) {
    const q = p.pivot(-0.14, 0.011, 0.089 * s, -0.302 * s, 0.025);
    const n = near ? 12 : 7;
    egg(q, 0, 0, 0, 0.055, 0.063, 0.061, ink(2, 0x2e211a, 9), n, near ? 7 : 4);
    egg(q, -0.009, 0.0, 0, 0.049, 0.055, 0.056, iris, n, near ? 7 : 4);
    egg(q, -0.028, 0.003, 0, 0.041, 0.052, 0.041, eye, n, near ? 6 : 4);
    egg(q, -0.066, 0.021, -0.014, 0.007, 0.01, 0.009, glint, near ? 6 : 4, near ? 4 : 2);
    if (near) {
      egg(q, -0.069, 0.011, -0.003, 0.003, 0.004, 0.004, glint, 5, 3);
      for (let k = 0; k < 3; k++) {
        const y = -0.048 - 0.023 * k;
        stroke(
          p,
          [
            [-0.185, y, 0.09 * s],
            [-0.214 + 0.014 * k, y + 0.014, 0.156 * s],
            [-0.236 + 0.025 * k, y - 0.006 * k, 0.253 * s],
          ],
          (t) => 0.0017 - 0.00134 * t,
          ink(2, 0xb2a188),
          { steps: 3, segments: 3 },
        );
        const z = (0.039 + k * 0.029) * s,
          v = -0.028 + 0.004 * k;
        egg(p, shape.front(v, z) - 0.001, v, z, 0.005, 0.005, 0.005, cocoa, 5, 3);
      }
      stroke(
        p,
        [
          [-0.137, 0.044, 0.055 * s],
          [-0.114, 0.072, 0.118 * s],
          [-0.087, 0.044, 0.144 * s],
        ],
        0.0063,
        cocoa,
        { steps: 3, segments: 5 },
      );
    }
    const tool = near ? { steps: 3, segments: 5 } : { steps: 1, segments: 3 };
    for (const [y, k] of [
      [0.003, 0],
      [-0.047, 0.035],
    ]) {
      const path = [
        [-0.162 + k, y - 0.022, 0.132 * s],
        [-0.103 + k, y - 0.008, 0.184 * s],
        [-0.024 + k, y + 0.013, 0.203 * s],
        [0.067 + k, y + 0.027, 0.193 * s],
        [0.113 + k, y + 0.036, 0.159 * s],
      ];
      stroke(p, path, (t) => 0.0139 * Math.sin(t * 2.41 + 0.178), tabby, tool);
    }
    for (const z of [0.036, 0.089]) {
      const hair = [];
      for (const v of [0.064, 0.1, 0.14, 0.168]) {
        const w = z * s * (1 + v);
        const x = shape.front(v, w);
        hair.push([x - 0.002, v, w]);
      }
      stroke(p, hair, (t) => 0.0131 * Math.sin(t * 2.6 + 0.39), tabby, tool);
    }
    stroke(
      p,
      [
        [-0.218, -0.056, 0],
        [-0.209, -0.084, 0.034 * s],
        [-0.191, -0.079, 0.07 * s],
      ],
      0.0038,
      cocoa,
      tool,
    );
  }
  egg(p, -0.213, -0.04, 0, 0.015, 0.018, 0.028, cocoa, near ? 10 : 6, near ? 6 : 3);
  egg(p, -0.221, -0.039, 0, 0.014, 0.015, 0.023, rose, near ? 10 : 6, near ? 6 : 3);
}

function silhouette(p, medium) {
  egg(p, 0, -0.003, 0, 0.185, 0.171, 0.206, coat, medium ? 7 : 5, medium ? 4 : 3);
  for (const s of sides) {
    const a = [-0.126, 0.069, s * 0.095],
      b = [-0.002, 0.271, s * 0.2],
      c = [-0.029, 0.048, s * 0.191],
      d = [0.111, 0.07, s * 0.124];
    const face = (points, colour) => p.face(s === 1 ? points : points.reverse(), colour);
    face([a, c, b], coat);
    face([a, b, d], coat);
    face([d, b, c], tabby);
    if (medium) {
      face(
        [
          [-0.115, 0.121, s * 0.115],
          [-0.056, 0.103, s * 0.179],
          [-0.015, 0.24, s * 0.188],
        ],
        rose,
      );
      egg(p, -0.154, 0.006, s * 0.088, 0.042, 0.051, 0.051, eye, 5, 3);
      egg(p, -0.158, -0.068, s * 0.051, 0.057, 0.054, 0.066, snow, 5, 3);
    }
  }
  if (medium) egg(p, -0.204, -0.05, 0, 0.022, 0.023, 0.029, cocoa, 4, 2);
}

// Sew along the actual taper. A floating wordmark on a flat quad
// would lift clear of the rounded jersey near either edge.
function stitch(p, a, b, u, v, width, thread) {
  const pt = (t, d) => {
    const y = a + (b - a) * t,
      z = u + (v - u) * t + d;
    const r =
      y <= 0.563
        ? 0.204
        : y < 0.685
          ? 0.197 - (0.028 * (y - 0.558)) / 0.127
          : 0.169 + (0.034 * (y - 0.685)) / 0.183;
    return [-Math.sqrt(Math.max(0.0001, r * r - z * z)) - 0.0021, y, z];
  };
  const m = 1 + Math.floor(Math.abs(b - a) / 0.02),
    n = 1 + Math.floor(width / 0.009);
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++) {
      const w = width * ((2 * i) / n - 1),
        h = width * ((2 * (i + 1)) / n - 1);
      const q = j / m,
        r = (j + 1) / m;
      const points = [pt(q, w), pt(q, h), pt(r, h), pt(r, w)];
      p.face(points, thread, { normals: points.map(([x, , z]) => normal([x, 0.019, z])) });
    }
}

function torso(p, lod) {
  const n = lod === 0 ? 19 : lod === 1 ? 10 : lod === 2 ? 7 : 5;
  const t = (a, r, b, q, finish, cap = false) => p.tube([0, a, 0], [0, b, 0], r, finish, n, q, cap);
  if (lod >= 2) {
    t(0.438, 0.19, 0.86, 0.215, jersey, true);
    if (lod === 2) t(0.843, 0.21, 0.986, 0.124, collar, true);
    return;
  }
  t(0.43, 0.181, 0.506, 0.189, lining, true);
  t(0.465, 0.198, 0.561, 0.197, jersey);
  t(0.558, 0.197, 0.685, 0.169, jersey);
  t(0.685, 0.169, 0.868, 0.203, jersey);
  t(0.86, 0.202, 0.923, 0.151, jersey);
  t(0.92, 0.159, 0.958, 0.124, lining, true);
  t(0.537, 0.201, 0.563, 0.201, collar);
  t(0.897, 0.174, 0.97, 0.145, collar, true);
  t(0.937, 0.169, 0.957, 0.157, seam);
  if (lod === 0) {
    // Folded collar and the two stitched sevens.
    for (const s of sides) {
      p.beam([-0.142, 0.959, 0.067 * s], [-0.208, 0.849, 0.038 * s], 0.028, 0.059, collar);
      if (s < 0) stitch(p, 0.524, 0.862, 0, 0, 0.009, lining);
      stitch(p, 0.525, 0.86, 0.009 * s, 0.009 * s, 0.003, silver);
      const z = 0.073 * s;
      const silk = ink(1, 0xfbf6df, 3, 4);
      stitch(p, 0.795, 0.819, z, z, 0.046, silk);
      stitch(p, 0.692, 0.796, z - 0.021, z + 0.029, 0.014, silk);
      for (let i = 0; i < 3; i++) {
        stitch(p, 0.576 + i * 0.023, 0.592 + i * 0.023, 0.127 * s, 0.139 * s, 0.021, collar);
      }
    }
    p.tube([-0.199, 0.855, 0], [-0.214, 0.854, 0], 0.014, silver, 8);
    p.tube([-0.206, 0.846, 0], [-0.221, 0.817, 0], 0.006, silver, 7);
  }
}

function shoes(p, quality) {
  // Local foot points toward the race. Soles meet the row and the
  // trousers continue up under the lap of the jersey.
  const n = quality === 0 ? 10 : 6;
  for (const d of sides) {
    const q = p.pivot(0, 0, 0.096 * d);
    q.tube([-0.267, 0.12, 0], [-0.261, 0.46, 0], 0.071, denim, n, 0.081);
    q.tube([-0.263, 0.464, 0], [0.031, 0.504, 0], 0.089, denim, n, 0.102);
    egg(q, -0.319, 0.076, 0, 0.133, 0.068, 0.074, sole, n, n / 2);
    if (quality === 0) {
      egg(q, -0.314, 0.044, 0, 0.145, 0.042, 0.082, sole, 12, 5);
      egg(q, -0.331, 0.083, 0, 0.124, 0.069, 0.082, ink(0, 0x805043), 12, 5);
      q.tube([-0.261, 0.119, 0], [-0.261, 0.188, 0], 0.086, ink(0, 0x424049), n, 0.085);
      for (let i = 0; i < 3; i++) q.box(-0.363 + 0.023 * i, 0.142 + i * 0.005, 0, 0.01, 0.011, 0.09, sole);
    }
  }
}

function sleeves(f, lod, s) {
  const upper = s < 0 ? 3 : 5,
    lower = upper + 1;
  const cloth = shirt(upper),
    fore = shirt(lower);
  const edge = accent(lower),
    hand = chalk(lower),
    tip = fur(lower);
  const q = f.pivot(0, 0.881, 0.197 * s);
  if (lod === 3) {
    // A low-poly sleeve stays articulated even at the last distance.
    q.tube([-0.037, 0, 0], [-0.276, 0, 0], 0.089, cloth, 3, 0.072, false);
    q.tube([-0.256, 0, 0], [-0.508, 0, 0], 0.074, hand, 3, 0.064, false);
    return;
  }
  const n = lod === 0 ? 11 : lod === 1 ? 6 : 4;
  q.tube([-0.023, 0, 0], [-0.267, 0, 0], 0.094, cloth, n, 0.063, lod < 2);
  q.tube([-0.238, 0, 0], [-0.448, 0, 0], 0.064, fore, n, 0.047, false);
  if (lod < 2) {
    egg(q, -0.027, 0, -s * 0.014, 0.113, 0.091, 0.096, cloth, n, Math.floor(n * 0.6));
    q.tube([-0.125, 0, 0], [-0.154, 0, 0], 0.09, accent(upper), n, 0.083, false);
    egg(q, -0.255, 0, 0, 0.075, 0.071, 0.067, fore, n, Math.floor(n * 0.6));
    q.tube([-0.413, 0, 0], [-0.451, 0, 0], 0.057, edge, n, 0.052, false);
  }
  egg(q, -0.478, 0, 0, 0.088, 0.067, 0.064, tip, n, Math.max(2, Math.floor(n * 0.6)));
  if (lod === 0) {
    q.tube([-0.414, 0, 0], [-0.423, 0, 0], 0.058, ink(lower, 0xfff0d7), n, 0.056, false);
    egg(q, -0.492, 0.041, -s * 0.021, 0.057, 0.042, 0.041, hand, n, 6);
    egg(q, -0.501, -0.008, -s * 0.051, 0.042, 0.039, 0.014, ink(lower, 0xbd7f79), 7, 4);
    for (let i = -1; i <= 1; i++) {
      const x = -0.548 + 0.011 * i * i;
      egg(q, x, i * 0.031, 0, 0.036, 0.028, 0.049, hand, 7, 4);
      egg(q, x - 0.009, i * 0.031, -s * 0.044, 0.016, 0.014, 0.008, ink(lower, 0xda8a87), 6, 3);
    }
  }
}

export function spectator(p, lod) {
  const neck = p.pivot(-0.041, 1.124, 0);
  if (lod < 2) faceSculpt(neck, lod === 0);
  else silhouette(neck, lod === 2);
  if (lod <= 1) accessories(neck, lod);
  torso(p, lod);
  if (lod <= 1) shoes(p, lod);
  if (lod === 2) p.tube([-0.269, 0.452, 0], [0, 0.482, 0], 0.14, denim, 5, 0.129, true);
  for (const d of sides) sleeves(p, lod, d);
}

function accessories(p, lod) {
  const near = lod === 0;
  const cap = ink(2, 0xf8f6fb, 2, 1),
    edge = ink(2, 0xede2cf, 3, 1);
  const n = near ? 14 : 7;
  // Soft brim and an embroidered twin stripe motif.
  p.tube([0.009, 0.101, 0], [0.014, 0.158, 0], 0.189, cap, n, 0.176, false);
  p.tube([0.014, 0.158, 0], [0.023, 0.21, 0], 0.176, cap, n, 0.092, false);
  p.tube([0.023, 0.21, 0], [0.027, 0.219, 0], 0.092, cap, n, 0.031);
  p.tube([0.009, 0.092, 0], [0.009, 0.107, 0], 0.191, edge, n, 0.19, false);
  p.tube([0.027, 0.213, 0], [0.027, 0.228, 0], 0.022, edge, 6);
  const visor = p.pivot(-0.139, 0.106, 0, 0, 0.077);
  egg(visor, 0, 0, 0, 0.154, 0.013, 0.198, cap, n, near ? 5 : 3);
  if (near) {
    const band = p.pivot(-0.181, 0.144, 0, -0.029, -0.33, 0.113);
    for (const z of [-0.014, 0.014])
      band.beam([-0.003, 0.022, z + 0.011], [0.004, -0.022, z - 0.009], 0.01, 0.014, edge);
  }
  const cushion = ink(2, 0x1d1b1a, 0, 2),
    muff = ink(2, 0xfffcf8, 2, 2);
  const headset = ink(2, 0xeee2d7, 3, 2);
  const rim = ink(2, 0x18191c, 0, 3),
    smoke = ink(2, 0x282e34, 10, 3);
  for (const s of sides) {
    const pivot = p.pivot(0.04, 0.013, 0.194 * s, -0.107 * s);
    pivot.tube([0, 0, -0.017 * s], [0, 0, 0.026 * s], 0.094, cushion, n, 0.092);
    pivot.tube([0, 0, 0.019 * s], [0, 0, 0.059 * s], 0.084, muff, n, 0.069);
    pivot.tube([0, 0, 0.056 * s], [0, 0, 0.065 * s], 0.054, cushion, n, 0.05);
    pivot.tube([0, 0, 0.061 * s], [0, 0, 0.072 * s], 0.024, headset, near ? 9 : 5);
    p.beam([0.041, 0.013, 0.259 * s], [0.091, 0.128, 0.206 * s], 0.022, 0.023, cushion);
    p.beam([0.091, 0.128, 0.206 * s], [0.097, 0.162, 0.106 * s], 0.02, 0.024, cushion);
    const frame = p.pivot(-0.218, 0.011, 0.09 * s, -s * 0.262);
    frame.tube([0.016, 0, 0], [-0.012, 0, 0], 0.076, rim, n);
    frame.tube([-0.013, 0, 0], [-0.018, 0, 0], 0.067, smoke, n);
    frame.beam([0.016, 0.027, s * 0.065], [0.162, 0.021, s * 0.077], 0.021, 0.018, rim);
  }
  p.tube([-0.222, 0.021, -0.032], [-0.222, 0.021, 0.032], 0.012, rim, 6);
  p.beam([0.097, 0.162, -0.106], [0.097, 0.162, 0.106], 0.028, 0.046, cushion);
}
