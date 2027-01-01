// Western gull. Metres, +x from the shoulder to the bill. The upper
// wing is slate, with white mirrors on the dark outer primaries.
import * as T from '../vendor/engine.mjs';
import { TAU, mix, smooth } from '../core/math.mjs';
const snow = 0xfffcf5,
  grey = 0xdcdad5,
  slate = 0x505967,
  sable = 0x202530,
  coal = 0x151518;
const yellow = 0xeeb63b,
  red = 0xd54730,
  feet = 0xdb978d;
const trunk = 0,
  neck = 1,
  head = 2,
  leg = 3,
  tail = 4,
  wing = 5;
class Skin {
  points = [];
  folded = [];
  colour = [];
  faces = [];
  vertex(x, y, z, ink, part, f = null) {
    this.points.push(x, y, z);
    this.folded.push(...(f ?? [x, y, z]));
    this.colour.push((ink >> 16) / 255, ((ink >> 8) & 255) / 255, (ink & 255) / 255, part);
    return this.points.length / 3 - 1;
  }
  quad(a, b, c, d) {
    this.faces.push(a, b, c, a, c, d);
  }
  // Successive stations of an elliptic section. The long axis runs
  // along x for the body and bill, or up y for the legs.
  loft(rings, n, part, vertical = false) {
    let prior = -1;
    const first = this.points.length / 3;
    for (const [u, y, r, w, ink, z = 0] of rings) {
      const now = this.points.length / 3;
      for (let j = 0; j < n; j++) {
        const a = (TAU * j) / n,
          p = y + r * Math.cos(a),
          d = z + w * Math.sin(a);
        this.vertex(vertical ? p : u, vertical ? u : p, d, ink, part);
      }
      if (prior !== -1)
        for (let j = 0; j < n; j++) {
          const k = (j + 1) % n;
          if (vertical) this.quad(prior + j, now + j, now + k, prior + k);
          else this.quad(prior + j, prior + k, now + k, now + j);
        }
      prior = now;
    }
    for (let i = 1; i < n - 1; i++) {
      if (vertical) this.faces.push(first, first + i, first + i + 1, prior, prior + i + 1, prior + i);
      else this.faces.push(first, first + i + 1, first + i, prior, prior + i, prior + i + 1);
    }
  }
  eye(x, y, z, r, w, ink) {
    const hoops = [-0.994, -0.593, 0, 0.593, 0.994].map((q) => {
      const j = Math.sqrt(1 - q * q);
      return [x + r * q, y, r * j, w * j, ink, z];
    });
    this.loft(hoops, 9, head);
  }
  finish() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.points, 3));
    g.setAttribute('folded', new T.Float32BufferAttribute(this.folded, 3));
    g.setAttribute('plume', new T.Float32BufferAttribute(this.colour, 4));
    g.setIndex(this.faces);
    g.computeVertexNormals();
    return g;
  }
}
function core(p, level) {
  const n = [14, 8, 5][level];
  p.loft(
    [
      [-0.238, 0.016, 0.004, 0.008, grey],
      [-0.175, 0.011, 0.03, 0.037, grey],
      [-0.117, 0.003, 0.054, 0.062, snow],
      [-0.031, 0.002, 0.075, 0.077, snow],
      [0.048, 0.001, 0.073, 0.069, snow],
      [0.089, 0.004, 0.064, 0.06, snow],
      [0.121, 0.013, 0.046, 0.046, snow],
      [0.139, 0.02, 0.025, 0.027, snow],
      [0.144, 0.018, 0.007, 0.011, snow],
    ],
    n,
    trunk,
  );
  p.loft(
    [
      [0.041, 0.016, 0.04, 0.041, grey],
      [0.085, 0.021, 0.053, 0.053, snow],
      [0.108, 0.029, 0.055, 0.055, snow],
      [0.138, 0.043, 0.05, 0.052, snow],
      [0.161, 0.057, 0.043, 0.046, snow],
      [0.185, 0.068, 0.036, 0.037, snow],
      [0.197, 0.071, 0.026, 0.028, snow],
    ],
    n,
    neck,
  );
  p.loft(
    [
      [0.144, 0.074, 0.013, 0.017, snow],
      [0.169, 0.081, 0.042, 0.042, snow],
      [0.202, 0.078, 0.049, 0.045, snow],
      [0.227, 0.074, 0.043, 0.04, snow],
      [0.246, 0.069, 0.029, 0.024, snow],
      [0.258, 0.061, 0.014, 0.011, grey],
    ],
    n,
    head,
  );
  if (level === 2) return;
  p.loft(
    [
      [0.218, 0.061, 0.008, 0.014, 0x947541],
      [0.24, 0.066, 0.015, 0.014, yellow],
      [0.282, 0.059, 0.012, 0.011, yellow],
      [0.298, 0.057, 0.013, 0.009, yellow],
      [0.307, 0.052, 0.009, 0.006, yellow],
      [0.311, 0.047, 0.0008, 0.0008, 0xcd8926],
    ],
    Math.max(5, n - 4),
    head,
  );
  if (level === 0) {
    p.loft(
      [
        [0.275, 0.051, 0.003, 0.008, red],
        [0.292, 0.048, 0.006, 0.01, red],
        [0.3, 0.047, 0.003, 0.005, red],
      ],
      8,
      head,
    );
    for (const s of [-1, 1]) {
      p.eye(0.218, 0.083, 0.042 * s, 0.0089, 0.0023, 0xae6e44);
      p.eye(0.218, 0.083, 0.043 * s, 0.0067, 0.0031, 0xe6cc84);
      p.eye(0.219, 0.083, 0.045 * s, 0.0048, 0.002, coal);
      p.eye(0.22, 0.085, 0.047 * s, 0.0012, 0.0009, snow);
      p.eye(0.265, 0.069, 0.011 * s, 0.0022, 0.0012, 0x724529);
      p.loft(
        [
          [0.23, 0.06, 0.0009, 0.0008, 0x674231, 0.011 * s],
          [0.251, 0.06, 0.001, 0.001, 0x674231, 0.0145 * s],
          [0.284, 0.055, 0.0009, 0.0007, 0x674231, 0.0109 * s],
          [0.304, 0.051, 0.0006, 0.0005, 0x674231, 0.006 * s],
        ],
        5,
        head,
      );
    }
  }
}
function landing(p, s, n) {
  const z = s * 0.033;
  p.loft(
    [
      [-0.204, 0.002, 0.004, 0.005, feet, z],
      [-0.197, 0.002, 0.008, 0.007, feet, z],
      [-0.131, -0.038, 0.008, 0.008, feet, z],
      [-0.124, -0.038, 0.011, 0.01, feet, z],
      [-0.081, -0.022, 0.012, 0.013, feet, z],
      [-0.058, -0.013, 0.022, 0.018, grey, z],
      [-0.018, -0.009, 0.021, 0.019, snow, z],
    ],
    n,
    leg,
    true,
  );
  for (let j = -1; j < 2; j++) {
    const y = -0.202;
    p.loft(
      [
        [-0.014, y, 0.004, 0.008, feet, z],
        [0.023, y, 0.003, 0.011, feet, z + 0.01 * j],
        [0.046 - 0.008 * Math.abs(j), y - 0.002, 0.003, 0.004, feet, z + 0.016 * j],
        [0.049 - 0.008 * Math.abs(j), y - 0.004, 0.001, 0.001, 0x7e5a4b, z + 0.018 * j],
      ],
      n,
      leg,
    );
  }
}
function fan(p, n) {
  for (let i = 0; i < n; i++) {
    const u = (2 * i + 1) / n - 1;
    const a = -0.297 + 0.021 * u * u,
      z = 0.084 * u;
    const w = 0.111 / n;
    const l = p.vertex(-0.114, 0.014, 0.034 * u - w, grey, tail);
    p.vertex(a + 0.004, 0.032, z - w, snow, tail);
    p.vertex(a, 0.032, z, snow, tail);
    p.vertex(a + 0.004, 0.032, z + w, snow, tail);
    p.vertex(-0.114, 0.014, 0.034 * u + w, grey, tail);
    p.quad(l, l + 1, l + 2, l + 4);
    p.faces.push(l + 2, l + 3, l + 4);
  }
}

// Normalised span, leading edge, trailing edge. Each secondary has
// a white margin. The primaries sweep aft and separate at their tips.
const plan = [
  [0, 0.086, -0.119],
  [0.12, 0.078, -0.128],
  [0.29, 0.094, -0.112],
  [0.43, 0.135, -0.091],
  [0.515, 0.149, -0.071],
  [0.63, 0.115, -0.062],
  [0.765, 0.042, -0.064],
  [0.87, -0.026, -0.083],
  [0.94, -0.085, -0.113],
  [1, -0.15, -0.151],
];
function chord(u) {
  let i = 1;
  while (i < plan.length - 1 && plan[i][0] < u) i++;
  const [a, front, back] = plan[i - 1],
    [b, next, after] = plan[i],
    t = (u - a) / (b - a);
  return [mix(front, next, t), mix(back, after, t)];
}
function airfoil(p, s, level) {
  const parts = [23, 13, 7][level];
  const rows =
    level === 0
      ? [0, 0.093, 0.315, 0.512, 0.73, 0.86, 0.921, 1]
      : level === 1
        ? [0, 0.34, 0.704, 0.89, 1]
        : [0, 0.41, 1];
  const cols = level === 0 ? 4 : level === 1 ? 2 : 1;
  let prior;
  for (let j = 0; j < parts; j++) {
    const station = (j + 0.5) / parts;
    const primaries = smooth(0.58, 0.93, station);
    prior = null;
    for (const v of rows) {
      const row = [];
      const fringe = smooth(0.56, 1, v);
      for (let i = 0; i <= cols; i++) {
        const c = i / cols;
        const u = (j + c) / parts;
        const [lead, back] = chord(u);
        const crown = Math.sin(Math.PI * c);
        const scallop = (crown - 0.12) * fringe * (0.0027 + 0.008 * primaries);
        const x = mix(lead, back, v) - scallop;
        const z =
          (0.043 + 0.677 * u + fringe * primaries * (0.025 + 0.014 * crown) * Math.min(1, (1 - u) * 13)) * s;
        const y =
          0.036 +
          0.005 * (1 - u) +
          0.027 * Math.sin(Math.PI * v) * Math.sqrt(1 - u) -
          0.019 * v -
          0.009 * u +
          0.0018 * crown * fringe;
        let dye = slate;
        if (u > 0.745 - 0.134 * v) dye = sable;
        if (v <= 0.05 && u < 0.66) dye = grey;
        if (v > 0.918 && u < 0.646) dye = snow;
        if ((u > 0.943 && u < 0.978 && v > 0.6 && crown > 0.14) || (u > 0.981 && v > 0.84)) dye = snow;
        if (v > 0.5 && i === 0 && level === 0 && dye !== snow) dye = dye === slate ? 0x383e4a : coal;
        const fold = 1 - u;
        const folded = [
          0.107 - 0.398 * u - 0.151 * v * fold,
          0.048 + 0.021 * Math.sin(3.14159 * (u + 0.04)) - 0.032 * u - 0.087 * v * fold,
          s *
            (0.006 +
              0.082 * fold +
              0.033 * Math.sin(Math.PI * u) +
              0.016 * Math.sin(v * Math.PI) -
              0.032 * (1 - v) ** 3 * fold),
        ];
        const q = p.vertex(x, y, z, dye, wing, folded);
        row.push(q);
        if (i && prior) {
          if (s > 0) p.quad(prior[i - 1], row[i - 1], q, prior[i]);
          else p.quad(prior[i - 1], prior[i], q, row[i - 1]);
        }
      }
      prior = row;
    }
  }
}

export function plumage(level) {
  const p = new Skin();
  core(p, level);
  fan(p, [10, 5, 2][level]);
  for (const side of [-1, 1]) {
    if (level < 2) landing(p, side, level === 0 ? 7 : 4);
    airfoil(p, side, level);
  }
  return p.finish();
}
