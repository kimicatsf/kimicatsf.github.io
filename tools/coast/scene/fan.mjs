// The crowd uses eight independent rigid elements with soft cuffs over
// the joint lines. The vertex stream carries a joint number in the first
// byte of surface, followed by a palette slot. Geometry is in metres.
import { paint, normal, sub, cross } from './kit.mjs';
import { egg } from './crew.mjs';
import { snowHead } from './snow.mjs';
import { stroke } from './sculpt.mjs';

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
const seam = ink(1, 0xf3e6cf);
const silver = ink(1, 0xbcb4a6);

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
  if (lod === 4) {
    t(0.438, 0.193, 1.038, 0.159, jersey, true);
    return;
  }
  if (lod >= 2) {
    t(0.438, 0.185, 0.868, 0.203, jersey, true);
    t(0.867, 0.203, 0.907, 0.173, jersey);
    t(0.907, 0.173, 1.012, 0.124, collar);
    if (lod === 2) t(0.936, 0.162, 0.959, 0.153, seam);
    return;
  }
  t(0.43, 0.181, 0.506, 0.189, lining, true);
  t(0.465, 0.198, 0.561, 0.197, jersey);
  t(0.558, 0.197, 0.685, 0.169, jersey);
  t(0.685, 0.169, 0.868, 0.203, jersey);
  t(0.86, 0.202, 0.923, 0.151, jersey);
  t(0.92, 0.159, 0.958, 0.124, lining, true);
  t(0.951, 0.117, 1.089, 0.105, fur(1));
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
  if (lod >= 3) {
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
  egg(
    q,
    -0.478,
    0,
    0,
    0.077,
    0.068,
    0.059,
    tip,
    lod === 0 ? 14 : n,
    lod === 0 ? 8 : Math.max(2, Math.floor(n * 0.6)),
  );
  if (lod === 0) {
    q.tube([-0.414, 0, 0], [-0.423, 0, 0], 0.058, ink(lower, 0xfff0d7), n, 0.056, false);
    const pad = ink(lower, 0xdf96a0);
    egg(q, -0.473, 0.043, -s * 0.027, 0.033, 0.027, 0.031, hand, 9, 5);
    egg(q, -0.49, 0, -s * 0.052, 0.029, 0.032, 0.0125, pad, 10, 5);
    for (const side of sides) egg(q, -0.476, 0.021 * side, -s * 0.051, 0.021, 0.018, 0.0135, pad, 8, 4);
    for (let i = -1.5; i <= 1.5; i++) {
      const x = -0.55 + 0.008 * i * i,
        y = i * 0.032;
      const toe = q.pivot(x, y, s * 0.001, 0, -0.101 * i);
      egg(toe, 0, 0, 0, 0.036, 0.024, 0.045, hand, 10, 5);
      egg(toe, -0.005, 0, -s * 0.041, 0.015, 0.012, 0.009, pad, 8, 4);
    }
  }
}

export function spectator(p, lod) {
  const neck = p.pivot(-0.041, 1.124, 0);
  snowHead(neck, lod, ink);
  if (lod <= 1) accessories(neck, lod);
  torso(p, lod);
  if (lod <= 1) shoes(p, lod);
  if (lod === 2) p.tube([-0.269, 0.452, 0], [0, 0.482, 0], 0.14, denim, 5, 0.129, true);
  for (const d of sides) sleeves(p, lod, d);
}

// Just the silhouette and the two moving lenses are visible from the
// other grandstand. Crew and guests share one stream per style.
export function headwear(p, style) {
  accessories(p.pivot(-0.041, 1.124, 0), 2, style);
}
function accessories(p, lod, style) {
  const near = lod === 0;
  const cap = ink(2, 0xf8f6fb, 2, 1),
    edge = ink(2, 0xede2cf, 3, 1);
  const n = near ? 14 : 7;
  if (!style || style === 1) capPanels(p, lod, cap, edge);
  if (style === 1) return;
  const cushion = ink(2, 0x1d1b1a, 0, 2),
    muff = ink(2, 0xfffcf8, 2, 2);
  const headset = ink(2, 0xeee2d7, 3, 2);
  const rim = ink(2, 0x18191c, 0, 3),
    smoke = ink(2, 0x282e34, 10, 3);
  for (const s of sides) {
    const pivot = p.pivot(0.04, 0.013, 0.194 * s, -0.107 * s);
    if (lod === 2) {
      if (style === 3) {
        catEye(p, s, lod, rim, smoke);
        continue;
      }
      pivot.tube([0, 0, -0.022 * s], [0, 0, 0.033 * s], 0.092, cushion, 6, 0.089, false);
      pivot.tube([0, 0, 0.031 * s], [0, 0, 0.064 * s], 0.09, muff, 6, 0.061);
      p.tube([0.041, 0.035, 0.237 * s], [0.087, 0.125, 0.19 * s], 0.014, cushion, 4, 0.015, false);
      p.tube([0.087, 0.125, 0.19 * s], [0.088, 0.156, 0.09 * s], 0.015, cushion, 4, 0.016, false);
      continue;
    }
    pivot.tube([0, 0, -0.017 * s], [0, 0, 0.026 * s], 0.094, cushion, n, 0.092);
    pivot.tube([0, 0, 0.019 * s], [0, 0, 0.059 * s], 0.084, muff, n, 0.069);
    pivot.tube([0, 0, 0.056 * s], [0, 0, 0.065 * s], 0.054, cushion, n, 0.05);
    pivot.tube([0, 0, 0.061 * s], [0, 0, 0.072 * s], 0.024, headset, near ? 9 : 5);
    p.beam([0.041, 0.013, 0.259 * s], [0.091, 0.128, 0.206 * s], 0.022, 0.023, cushion);
    p.beam([0.091, 0.128, 0.206 * s], [0.097, 0.162, 0.106 * s], 0.02, 0.024, cushion);
    catEye(p, s, lod, rim, smoke);
  }
  if (style === 2) {
    p.tube([0.088, 0.156, -0.09], [0.088, 0.156, 0.09], 0.016, cushion, 4, 0.016, false);
    return;
  }
  const bridge = [
    [-0.222, 0.025, -0.026],
    [-0.229, 0.032, 0],
    [-0.222, 0.025, 0.026],
  ];
  if (lod === 2) {
    p.tube(bridge[0], bridge[2], 0.009, rim, 3, 0.009, false);
    return;
  }
  stroke(p, bridge, 0.0056, rim, { steps: near ? 4 : 2, segments: near ? 7 : 4 });
  p.beam([0.097, 0.162, -0.106], [0.097, 0.162, 0.106], 0.028, 0.046, cushion);
}

// The standing uniform shares the head and the shoulder rig with the
// grandstand figures. Its feet are 290 mm lower in that same local frame.
// A longer inseam and a separate pelvis keep the soles planted.
function overalls(p, level) {
  const n = [12, 8, 5, 4, 3][level];
  const wool = ink(0, 0x323135);
  const boot = ink(0, 0x191919);
  const webbing = shirt(0);
  for (const side of sides) {
    const q = p.pivot(0.036 * side, 0, 0.125 * side, -0.173 * side);
    const foot = [0, -0.188, 0],
      knee = [-0.024, 0.135, -side * 0.01],
      hip = [-0.015 * side, 0.47, -side * 0.039];
    if (level === 4) {
      q.tube(foot, hip, 0.086, wool, n, 0.107, false);
      continue;
    }
    q.tube(foot, knee, 0.081, wool, n, 0.086, false);
    q.tube(knee, hip, 0.088, wool, n, 0.108, level < 2);
    if (level === 3) continue;
    egg(q, -0.039, -0.223, 0, 0.142, 0.067, 0.085, boot, n, level === 0 ? 5 : 3);
    q.tube([0, -0.221, 0], [-0.008, -0.116, 0], 0.097, boot, n, 0.088);
    if (level > 1) continue;
    egg(q, -0.04, -0.265, 0, 0.152, 0.025, 0.089, lining, n, 4);
    q.tube([-0.008, -0.126, 0], [-0.008, -0.101, 0], 0.091, webbing, n, 0.092);
    egg(q, -0.023, 0.132, -0.008 * side, 0.093, 0.119, 0.094, ink(0, 0x292831), n, 5);
    q.beam([0.001, -0.103, side * 0.084], [-0.019, 0.11, side * 0.087], 0.024, 0.013, webbing);
    q.beam([-0.022, 0.121, 0.086 * side], [-0.013 * side, 0.422, 0.071 * side], 0.024, 0.013, webbing);
    q.box(-0.026, 0.311, 0.063 * side, 0.149, 0.147, 0.054, wool);
    q.box(-0.026, 0.359, 0.073 * side, 0.154, 0.059, 0.058, ink(0, 0x424043));
    q.box(-0.034, 0.342, 0.105 * side, 0.048, 0.01, 0.015, sole);
    if (level === 0)
      for (let i = 0; i < 4; i++)
        q.box(-0.111 + i * 0.017, -0.18 + i * 0.009, 0, 0.008, 0.006, 0.096, webbing);
  }
  p.tube([0, 0.397, 0], [0, 0.521, 0], 0.173, wool, n, 0.203, true);
  if (level > 1) return;
  const uniformStart = p.data.ink.length;
  p.tube([0, 0.471, 0], [0, 0.527, 0], 0.207, boot, n, 0.208);
  p.box(-0.21, 0.5, 0, 0.021, 0.063, 0.129, silver);
  p.box(-0.222, 0.501, 0, 0.013, 0.042, 0.099, lining);
  p.box(0.074, 0.531, 0.208, 0.12, 0.206, 0.058, boot);
  p.tube([0.096, 0.629, 0.203], [0.14, 0.74, 0.199], 0.009, boot, 6);
  // Radio pack, snap clip and a laminated pass.
  const card = p.pivot(-0.181, 0.709, -0.072, -0.374, -0.253);
  card.box(0, 0, 0, 0.019, 0.112, 0.077, lining);
  card.box(-0.011, -0.006, 0, 0.008, 0.083, 0.066, seam);
  card.box(-0.016, 0.007, 0.011, 0.005, 0.047, 0.031, ink(1, 0x435251));
  card.box(-0.016, -0.029, 0, 0.005, 0.012, 0.058, jersey);
  if (level === 0) {
    for (const s of sides) card.beam([0, 0.041, s * 0.011], [0.014, 0.221, s * 0.058], 0.006, 0.013, lining);
    p.tube([0.101, 0.629, 0.212], [0.102, 0.654, 0.211], 0.013, ink(0, 0xd35e2e), 6);
  }
  // Uniforms get their radios and passes. Visiting fans get their
  // own colours, with a scarf, a sling bag or a plain sweatshirt.
  for (let i = uniformStart + 6; i < p.data.ink.length; i += 9) p.data.ink[i] = 8;
  accessoriesForSupporters(p, level, n);
  // A tabby tail clears the rear of the overalls and curls at the tip.
  const points = [
    [0.11, 0.485, 0],
    [0.256, 0.414, 0.019],
    [0.333, 0.281, 0.023],
    [0.37, 0.144, 0.05],
    [0.466, 0.039, 0.078],
    [0.565, 0.029, 0.082],
    [0.628, 0.093, 0.096],
    [0.606, 0.171, 0.111],
  ];
  const dark = stripe(0),
    light = fur(0);
  stroke(
    p,
    points,
    (t) => 0.052 - 0.017 * t,
    (t) => (Math.floor(t * 8.55) % 2 === 0 ? dark : light),
    { steps: level ? 2 : 4, segments: level ? 7 : 10 },
  );
  egg(p, 0.606, 0.171, 0.111, 0.038, 0.036, 0.037, stripe(0), n, 4);
}

function radio(neck, lod) {
  const wire = ink(2, 0x343333, 0, 2),
    tip = ink(2, 0x202125, 0, 2);
  const boom = [
    [0.068, -0.002, 0.248],
    [-0.003, -0.038, 0.248],
    [-0.118, -0.084, 0.226],
    [-0.229, -0.093, 0.155],
    [-0.253, -0.086, 0.085],
  ];
  stroke(neck, boom, 0.0077, wire, { segments: lod === 0 ? 7 : 4, steps: 2 });
  egg(neck, -0.258, -0.082, 0.076, 0.03, 0.021, 0.04, tip, 8, 4);
}

function tablet(p, lod) {
  const bezel = ink(1, 0x232529, 0, 5);
  const screen = ink(1, 0x446566, 6, 5);
  const strip = ink(1, 0xd5cebc, 0, 5);
  const teal = ink(1, 0x80e7ce, 0, 5);
  const q = p.pivot(-0.355, 0.755, 0.0, 0, 0.874);
  q.box(0, 0, 0, 0.024, 0.218, 0.311, bezel);
  if (lod > 1) return;
  q.box(-0.014, 0.056, 0.112, 0.014, 0.071, 0.064, screen);
  q.tube([-0.019, 0.064, 0.122], [-0.025, 0.064, 0.122], 0.016, bezel, 8);
  q.box(0.013, 0.004, 0, 0.004, 0.189, 0.282, screen);
  q.box(-0.014, 0, 0, 0.006, 0.054, 0.02, strip);
  q.box(-0.014, 0, 0.029, 0.006, 0.054, 0.009, strip);
  q.box(0.016, 0.082, 0.0, 0.004, 0.013, 0.276, teal);
  for (let i = 0; i < 4; i++) {
    q.box(0.018, 0.056 - 0.031 * i, 0.088, 0.004, 0.012, 0.081, strip);
    q.box(0.018, 0.056 - 0.031 * i, -0.062, 0.004, 0.012, 0.12 + (i % 3) * 0.02, i === 2 ? teal : strip);
  }
}

function pressCamera(p, lod) {
  const body = ink(2, 0x17171a, 0, 6),
    ring = ink(2, 0x242521, 0, 6),
    glass = ink(2, 0x16212c, 10, 6);
  const white = ink(2, 0xdad8d5, 0, 6),
    red = ink(2, 0x953133, 0, 6);
  const n = [16, 9, 7, 4][lod];
  const q = p.pivot(-0.324, 1.139, 0.055);
  q.box(0, 0, 0, 0.107, 0.145, 0.234, body);
  q.box(0, 0.063, 0.037, 0.089, 0.062, 0.092, ring);
  let x = -0.04;
  const part = (distance, radius, material, cap = false) => {
    q.tube([x, 0, 0], [x - distance, 0, 0], radius, material, n, radius, cap);
    x -= distance;
  };
  if (lod < 2) {
    q.box(0.024, 0.002, 0.092, 0.114, 0.148, 0.053, ring);
    q.box(0.057, 0.02, -0.012, 0.012, 0.091, 0.12, glass);
    q.tube([-0.021, 0.072, -0.069], [-0.021, 0.091, -0.069], 0.025, ring, 8);
    q.tube([-0.017, 0.068, 0.092], [-0.017, 0.081, 0.092], 0.019, white, 8);
    part(0.045, 0.071, ring);
    part(0.034, 0.078, white);
    part(0.052, 0.085, ring);
    part(0.083, 0.084, white);
    part(0.035, 0.09, red);
    part(0.119, 0.097, white);
    part(0.013, 0.096, ring);
  } else part(0.376, 0.091, white, true);
  part(0.098, 0.102, body, true);
  part(0.003, 0.087, glass, true);
  if (lod === 0) {
    q.tube([x, 0.049, -0.023], [x - 0.002, 0.049, -0.023], 0.015, ink(2, 0x488389, 6, 6), 9);
    q.tube([x, 0.021, 0.02], [x - 0.002, 0.021, 0.02], 0.023, ink(2, 0x212941, 6, 6), 10);
  }
}

function accessoriesForSupporters(p, level, n) {
  const knit = ink(1, 0xfaf0dc, 3, 9);
  const stripe = ink(1, 0xd3533c, 0, 9);
  const piping = ink(1, 0xf4dfc1, 0, 9);
  const suede = ink(1, 0x593a29, 0, 10);
  const ochre = ink(1, 0xbb7442, 0, 10);
  const clasp = ink(1, 0xe6bd86, 0, 10);
  const band = ink(1, 0xeee7ce, 0, 11);
  const badge = ink(1, 0x256056, 0, 11);
  p.tube([0, 0.872, 0], [0, 0.932, 0], 0.207, knit, n, 0.197);
  p.tube([0, 0.923, 0], [0, 0.978, 0], 0.201, stripe, n, 0.174);
  for (const s of [-1, 1]) {
    const z = 0.058 * s,
      low = 0.648 + 0.032 * s;
    p.beam([-0.195, 0.919, z], [-0.194, low, z + 0.018 * s], 0.085, 0.029, knit);
    for (const y of [low + 0.029, low + 0.083]) {
      p.box(-0.195, y, z + 0.014 * s, 0.038, 0.029, 0.084, stripe);
      if (!level) p.box(-0.195, y + 0.016, z + 0.014 * s, 0.041, 0.006, 0.086, piping);
    }
    if (!level)
      for (let i = -2; i <= 2; i++)
        p.box(-0.196, low - 0.019, z + 0.018 * s + i * 0.017, 0.021, 0.043, 0.011, knit);
  }
  const pouch = p.pivot(-0.196, 0.626, 0.048, 0.208, 0, -0.176);
  p.beam([-0.072, 0.935, -0.178], [-0.194, 0.761, -0.069], 0.033, 0.044, suede);
  p.beam([-0.194, 0.761, -0.069], [-0.187, 0.598, 0.133], 0.034, 0.043, suede);
  p.beam([-0.191, 0.632, 0.086], [-0.022, 0.63, 0.193], 0.034, 0.04, suede);
  pouch.box(0, 0, 0, 0.099, 0.142, 0.246, suede);
  pouch.box(-0.032, 0.035, 0, 0.057, 0.085, 0.253, ochre);
  pouch.box(-0.062, -0.007, 0, 0.017, 0.024, 0.093, clasp);
  if (!level) for (const s of [-1, 1]) pouch.box(-0.066, -0.008, s * 0.088, 0.008, 0.061, 0.024, suede);
  p.tube([0, 0.655, 0], [0, 0.728, 0], 0.19, band, n, 0.189, false);
  p.tube([0, 0.698, 0], [0, 0.757, 0], 0.195, badge, n, 0.198, false);
  p.tube([0, 0.756, 0], [0, 0.771, 0], 0.196, band, n, 0.2, false);
}

export function paddockCat(p, lod) {
  const neck = p.pivot(-0.041, 1.124, 0);
  snowHead(neck, lod, ink);
  if (lod <= 1) {
    accessories(neck, lod);
    radio(neck, lod);
  }
  torso(p, lod);
  overalls(p, lod);
  for (const sign of sides) sleeves(p, lod, sign);
  if (lod < 3) {
    tablet(p, lod);
    pressCamera(p, lod);
    nutRunner(p, lod);
  }
}

function nutRunner(p, lod) {
  const black = ink(1, 0x242426, 0, 7),
    chrome = ink(1, 0xc9cac3, 6, 7),
    barrel = ink(1, 0xc63f20, 0, 7);
  const gray = ink(1, 0x575656, 0, 7),
    indicator = ink(1, 0xffd796, 0, 7);
  const q = p.pivot(-0.345, 0.759, 0.065, 0, 0, -0.119);
  const n = lod === 0 ? 13 : 7;
  q.tube([0, 0, -0.133], [0, 0, 0.138], 0.081, barrel, n, 0.069);
  q.beam([0, -0.021, 0.038], [0, -0.211, 0.071], 0.072, 0.059, black);
  q.tube([0, 0, -0.133], [0, 0, -0.212], 0.053, gray, n, 0.043);
  q.tube([0, 0, -0.197], [0, 0, -0.299], 0.029, chrome, n, 0.034);
  q.box(0, -0.218, 0.074, 0.123, 0.079, 0.164, black);
  if (lod > 1) return;
  q.tube([0, 0, -0.264], [0, 0, -0.329], 0.044, black, n, 0.045);
  q.tube([0, 0, -0.318], [0, 0, -0.327], 0.047, barrel, n, 0.047);
  q.tube([0, 0, 0.119], [0, 0, 0.161], 0.072, black, n, 0.064);
  for (let j = 0; j < 3; j++)
    q.tube([0, 0, 0.053 + 0.018 * j], [0, 0, 0.061 + 0.018 * j], 0.081, black, n, 0.081);
  q.tube([0, 0, -0.094], [0, 0, -0.131], 0.086, black, n, 0.081);
  q.tube([0, 0, -0.111], [0, 0, -0.119], 0.09, chrome, n, 0.086);
  q.box(-0.009, -0.094, 0.01, 0.039, 0.05, 0.04, gray);
  q.box(-0.066, -0.202, 0.073, 0.015, 0.021, 0.152, barrel);
  q.box(-0.067, -0.229, 0.016, 0.014, 0.017, 0.042, indicator);
  q.box(-0.079, 0.021, -0.005, 0.012, 0.016, 0.048, chrome);
}

// A single pattern for all six panels. Matching columns are important
// here as he turns under the sun. The bound bill curls over both temples.
function capPanels(p, lod, cap, edge) {
  const near = !lod;
  const cuts = [24, 12, 8][lod];
  const rings = [
    [0.088, 0.184, 0.192, 0.009],
    [0.095, 0.194, 0.198, 0.009],
    [0.107, 0.193, 0.197, 0.009],
    [0.136, 0.19, 0.189, 0.014],
    [0.16, 0.18, 0.178, 0.017],
    [0.187, 0.15, 0.146, 0.02],
    [0.206, 0.11, 0.106, 0.022],
    [0.218, 0.054, 0.054, 0.024],
    [0.221, 0.009, 0.009, 0.024],
  ];
  const point = (i, j, delta = 0) => {
    const a = (i * Math.PI * 2) / cuts;
    const [y, l, w, x] = rings[j];
    return [x - (l + delta) * Math.cos(a), y + (delta * Math.max(0, j - 3)) / 6, (w + delta) * Math.sin(a)];
  };
  const vertex = (i, j) => {
    const a = sub(point(i + 1, j), point(i - 1, j));
    const b = sub(point(i, Math.min(rings.length - 1, j + 1)), point(i, Math.max(0, j - 1)));
    return { xyz: point(i, j), n: normal(cross(a, b)) };
  };
  const heights = near ? [0, 1, 2, 3, 4, 5, 6, 7, 8] : lod === 1 ? [0, 2, 4, 5, 7, 8] : [0, 2, 5, 7];
  let last;
  for (const j of heights) {
    const row = Array.from({ length: cuts + 1 }, (_, i) => vertex(i, j));
    if (last)
      for (let i = 0; i < cuts; i++) {
        const patch = [last[i], last[i + 1], row[i + 1], row[i]];
        p.face(
          patch.map((q) => q.xyz),
          j <= 2 ? edge : cap,
          { normals: patch.map((q) => q.n) },
        );
      }
    last = row;
  }
  if (lod === 2)
    p.face(
      last.slice(0, cuts).map((v) => v.xyz),
      cap,
    );
  else p.tube([0.024, 0.216, 0], [0.024, 0.229, 0], 0.022, edge, near ? 12 : 6, 0.017);
  const bill = (t, u, bottom) => {
    const z = t * 0.192;
    const arc = Math.sqrt(1 - 0.997 * t * t);
    return [
      -0.046 - arc * (0.057 + 0.206 * u),
      0.105 - 0.026 * t * t + 0.004 * u - 0.011 * u * u - (bottom ? 0.008 : 0),
      z,
    ];
  };
  const border = [];
  const n = [24, 10, 4][lod];
  let previous;
  for (let i = 0; i <= n; i++) {
    const row = [];
    const t = -Math.cos((Math.PI * i) / n);
    for (const lower of [false, true]) for (const u of [0, 1]) row.push(bill(t, u, lower));
    if (previous) {
      p.face([previous[0], previous[1], row[1], row[0]], cap);
      p.face([previous[2], row[2], row[3], previous[3]], cap);
      p.face([previous[1], previous[3], row[3], row[1]], edge);
    }
    previous = row;
    border.push(row[1]);
  }
  if (near) {
    for (let i = 0; i < cuts; i += cuts / 6) {
      const seam = heights.slice(2, -1).map((j) => point(i, j, 0.0016));
      stroke(p, seam, 0.0013, edge, { steps: 1, segments: 4 });
    }
    stroke(p, border, 0.0029, edge, { steps: 1, segments: 5 });
    // Raised jersey number at the front follows the crown rake.
    for (const side of sides) {
      const z = 0.024 * side;
      p.beam([-0.171, 0.16, z - 0.018], [-0.171, 0.16, z + 0.017], 0.006, 0.01, edge);
      p.beam([-0.172, 0.16, z + 0.013], [-0.191, 0.119, z - 0.008], 0.008, 0.011, edge);
    }
  }
}

function catEye(p, s, lod, rim, smoke) {
  const near = lod === 0;
  const frame = p.pivot(-0.218, 0.016, 0.093 * s, -s * 0.301);
  const n = [26, 12, 8][lod];
  const at = (i, scale, dx = 0) => {
    const a = (Math.PI * 2 * i) / n;
    const w = Math.cos(a);
    const h = Math.sin(a);
    const z = 0.0707 * w * (1 + 0.134 * h) * scale;
    const y = 0.0569 * h * (1 + 0.113 * w) * scale + z * 0.096;
    return [-0.015 + 0.01 * scale * scale + dx, y, z * s];
  };
  const chain = (r, dx = 0) => Array.from({ length: n }, (_, i) => at(i, r, dx));
  if (lod === 2) {
    const points = chain(0.963);
    const outer = chain(1.11);
    if (s < 0) {
      points.reverse();
      outer.reverse();
    }
    frame.face(points, smoke, { normals: points.map(([, y, z]) => normal([-1, y * 5.7, z * 3.94])) });
    frame.face([...outer].reverse(), rim);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      frame.face([points[i], outer[i], outer[j], points[j]], rim);
    }
    frame.tube([0, 0.012, 0.069 * s], [0.176, 0.015, 0.082 * s], 0.009, rim, 3, 0.008, false);
    return;
  }
  let last = chain(0.0001);
  for (const r of near ? [0.32, 0.63, 0.92, 1] : [0.59, 1]) {
    const ring = chain(r);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const points = [last[i], ring[i], ring[j], last[j]];
      if (s < 0) points.reverse();
      frame.face(points, smoke, { normals: points.map(([x, y, z]) => normal([-1, y * 5.7, z * 3.94])) });
    }
    last = ring;
  }
  stroke(frame, chain(1.041), 0.0067, rim, { steps: 1, segments: near ? 8 : 4, closed: true });
  frame.beam([0, 0.012, 0.069 * s], [0.17, 0.015, 0.082 * s], 0.014, 0.014, rim);
  if (near) frame.box(0, 0.017, 0.073 * s, 0.022, 0.011, 0.012, ink(2, 0xf0b650, 0, 3));
}
