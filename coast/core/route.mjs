import { tanh } from './scalar.mjs';
import { band, clamp, hermite, hypot, mix, smooth, spline, wrap } from './math.mjs';

// Stations are horizontal metres from the first drop of ink, independent of
// the timing line. These knots correspond to the two cheek stripes in the
// 344 × 220 brand drawing. The uninked return uses the profile photograph.
export const SCALE = 4.25;
export const START = 885;
export const stripes = [
  [13, 34],
  [26, 33.8],
  [43, 39],
  [60, 45.5],
  [76, 48],
  [94, 45],
  [113, 38.4],
  [134, 31],
  [148, 29.4],
  [158, 32.5],
  [167, 44.5],
  [177, 53.8],
  [191, 57.6],
  [213, 59.2],
  [237, 62.9],
  [252, 63.1],
  [266, 59.1],
  [281, 50.6],
  [295, 39],
  [308.629, 26.879],
  [316.288, 19.766],
  [318.571, 19.33],
  [321.305, 20.269],
  [322.892, 22.548],
  [323.079, 24.555],
  [317.371, 32.158],
  [307, 44.4],
  [300, 55.8],
  [296, 72],
  [294.2, 93],
  [286.4, 112],
  [273.9, 128.5],
  [256, 137.5],
  [229, 144.5],
  [205, 149.1],
  [184, 148.7],
  [162, 143.4],
  [140, 138.7],
  [122, 140],
  [101, 149.2],
  [81.5, 162],
  [67, 176.6],
  [54, 191.7],
  [39.6, 198.4],
  [26, 198.5],
  [8.6, 190.8],
];
// The faint streak hooks back *inside* the cheek. In the 538 × 334
// side-mark study these drawing coordinates have origin (150, 67).
// Match the lower strand, pale gap and fleck under the first dip. Round
// the tips to keep both ink strokes rideable without folding a shoulder.
export const connector = [
  [5.4053, 188.62583],
  [3.8412, 182.0114],
  [8.2395, 177.3587],
  [16.0438, 176.1317],
  [35.7146, 156.4812],
  [51.3713, 133.2705],
  [55.3774, 117.4884],
  [52.4138, 110.7856],
  [44.93242, 101.9971],
  [45.7634, 90.6532],
  [54.2068, 77.47],
  [63.7469, 72.2127],
  [67.123, 65.3556],
  [64.8228, 60.8604],
  [56.9633, 58.6374],
  [39.3622, 52.3118],
  [23.2643, 49.2665],
  [10.1494, 49.6384],
  [3.8713, 43.7511],
  [6.2044, 36.30271],
];

// Authored contours, metres above the bay. The approach to the tightest bend
// has a long sight line and the fast crests are gentler than those on gravel.
const contours = [
  [0, 34],
  [100, 33],
  [195, 38],
  [300, 48],
  [376, 51],
  [453, 49],
  [545, 42],
  [693, 30],
  [793, 24],
  [922, 21.5],
  [1030, 20.5],
  [1138, 16],
  [1260, 10.5],
  [1355, 10],
  [1420, 11],
  [1480, 12],
  [1575, 17.5],
  [1684, 27.5],
  [1785, 34.5],
  [1880, 33],
  [1990, 24],
  [2132, 13],
  [2240, 9],
  [2340, 9.5],
  [2480, 13],
  [2595, 22.5],
  [2720, 33],
  [2825, 36],
  [2940, 34],
  [3020, 35],
  [3115, 39.5],
  [3220, 47],
  [3310, 55.5],
  [3360, 58],
  [3450, 55],
  [3530, 51],
  [3580, 50.5],
  [3655, 44],
  [3730, 40],
  [3810, 41],
  [3890, 44.5],
  [3950, 44],
  [4020, 41],
  [4102, 39.5],
  [4180, 38.25],
  [4233, 35.75],
];

function buildCentre() {
  const knots = stripes.concat(connector).map(([x, z]) => [(x - 13) * SCALE, (z - 34) * SCALE]);
  const nodes = [];
  let T = 0;
  for (let i = 0; i < knots.length; i++) {
    nodes.push(T);
    const [x, z] = knots[i],
      [u, v] = knots[(i + 1) % knots.length];
    T += hypot(u - x, v - z);
  }
  const sx = spline(
    nodes,
    knots.map((p) => p[0]),
    T,
  );
  const sz = spline(
    nodes,
    knots.map((p) => p[1]),
    T,
  );
  // Invert arc length once, including exact samples at the source knots.
  const distance = [0],
    parameter = [0],
    marks = [];
  let length = 0,
    x = knots[0][0],
    z = knots[0][1];
  const ax = {},
    az = {},
    ay = {};
  nodes.forEach((a, i) => {
    marks.push(length);
    const b = nodes[i + 1] ?? T,
      n = Math.ceil((b - a) / 0.125);
    for (let j = 1; j <= n; j++) {
      const t = mix(a, b, j / n);
      sx(t, ax);
      sz(t, az);
      length += hypot(ax.p - x, az.p - z);
      x = ax.p;
      z = az.p;
      distance.push(length);
      parameter.push(t);
    }
  });
  const gravel = marks[stripes.length - 1];
  const sy = spline(
    contours.map((p) => p[0]),
    contours.map((p) => p[1]),
    length,
  );
  const n = Math.ceil(length / 0.65),
    gap = length / n;
  const frames = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const s = i * gap;
    while (distance[j + 1] < s) j++;
    const t = mix(parameter[j], parameter[j + 1], (s - distance[j]) / (distance[j + 1] - distance[j]));
    sx(t, ax);
    sz(t, az);
    sy(s, ay);
    const r = 1 / hypot(ax.v, az.v);
    frames.push({
      s,
      x: ax.p,
      z: az.p,
      y: ay.p,
      dy: ay.v,
      fx: ax.v * r,
      fz: az.v * r,
      k: (ax.v * az.a - az.v * ax.a) * r * r * r,
    });
  }

  // A superelevation transition is longer than a car. Clamp it *after*
  // smoothing signed curvature to avoid sharp roll inputs at switchbacks.
  const steps = Math.ceil(32 / gap);
  for (let i = 0; i < n; i++) {
    const f = frames[i];
    let curve = 0,
      weight = 0;
    for (let j = -steps; j <= steps; j++) {
      const w = (1 - (j / steps) ** 2) ** 2;
      curve += w * frames[wrap(i + j, n)].k;
      weight += w;
    }
    const s = f.s;
    const dust =
      smooth(gravel - 52, gravel + 28, s) * (1 - smooth(length - 40, length + 38, s)) +
      (1 - smooth(-40, 38, s));
    const bankLimit = mix(0.087, 0.047, dust);
    f.bank = -bankLimit * tanh((5.25 * curve) / (weight * bankLimit));
    f.half =
      6.55 + 1.05 * band(s, 665, 805, 989, 1100) + 0.55 * band(s, 1305, 1370, 1460, 1520) - 0.97 * dust;
    // From centre to the physical barrier face. More space on the outside
    // of the hairpin, generous recovery zones on both loose shoulders.
    const apron =
      2.65 + 0.85 * dust + band(s, 110, 160, 320, 385) * 0.75 + band(s, 2430, 2570, 2760, 2880) * 1.2;
    f.left = f.half + apron + band(s, 1270, 1376, 1442, 1555) * 6;
    f.right = f.half + apron + band(s, 707, 786, 970, 1080) * 3.25 - band(s, 1295, 1348, 1470, 1530) * 0.9;
  }
  for (let i = 0; i < n; i++) {
    const pre = frames[(i + n - 1) % n],
      post = frames[(i + 1) % n];
    for (const key of ['bank', 'half', 'left', 'right']) {
      frames[i]['d' + key] = (post[key] - pre[key]) / (2 * gap);
    }
  }
  frames.push(frames[0]);
  return { length, marks, gravel, gap, n, frames };
}

export class Route {
  constructor() {
    Object.assign(this, buildCentre());
    this.start = START;
  }

  frame(m, o = {}) {
    const { length, gap, frames } = this;
    const s = wrap(m, length),
      u = s / gap,
      i = Math.min(this.n - 1, Math.floor(u)),
      t = u - i;
    const a = frames[i],
      b = frames[i + 1];
    o.s = s;
    o.x = hermite(a.x, b.x, a.fx, b.fx, t, gap);
    o.z = hermite(a.z, b.z, a.fz, b.fz, t, gap);
    const fx = mix(a.fx, b.fx, t),
      fz = mix(a.fz, b.fz, t),
      r = 1 / hypot(fx, fz);
    o.fx = fx * r;
    o.fz = fz * r;
    o.y = hermite(a.y, b.y, a.dy, b.dy, t, gap);
    o.dy = mix(a.dy, b.dy, t);
    o.k = mix(a.k, b.k, t);
    o.bank = hermite(a.bank, b.bank, a.dbank, b.dbank, t, gap);
    o.dbank = mix(a.dbank, b.dbank, t);
    o.half = mix(a.half, b.half, t);
    o.dhalf = mix(a.dhalf, b.dhalf, t);
    o.left = mix(a.left, b.left, t);
    o.dleft = mix(a.dleft, b.dleft, t);
    o.right = mix(a.right, b.right, t);
    o.dright = mix(a.dright, b.dright, t);
    return o;
  }

  // Inverse mapping from a free world position to a small patch of road.
  // The hint is the previous sample (or a nearby axle). No longitudinal
  // motion or steering constraints are applied by this map.
  project(x, z, hint, o = {}) {
    let s = hint;
    if (!Number.isFinite(s)) {
      let best = Infinity;
      for (let i = 0; i < this.n; i += 5) {
        const f = this.frames[i],
          r = (f.x - x) ** 2 + (f.z - z) ** 2;
        if (r < best) {
          s = f.s;
          best = r;
        }
      }
    }
    for (let j = 0; j < 5; j++) {
      this.frame(s, o);
      const dx = x - o.x,
        dz = z - o.z;
      o.d = dz * o.fx - dx * o.fz;
      const step = (dx * o.fx + dz * o.fz) / Math.max(0.14, 1 - o.k * o.d);
      if (Math.abs(step) < 0.00002) break;
      s += clamp(step, -28, 28);
    }
    return o;
  }
}
