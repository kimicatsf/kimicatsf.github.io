// Snow Bengal heads. All five audience distances and the smaller
// transport figures share one profile. Back is +X, up is +Y and the
// viewer's right is +Z. Model units are metres.
import { readFileSync } from 'node:fs';
import { stripes } from '../../../coast/core/route.mjs';
import { smooth, clamp, TAU } from '../../../coast/core/math.mjs';
import { lerp, sub, normal, cross, dot, mul, step, paint, STUCCO, PAINT } from './kit.mjs';
import { stroke } from './sculpt.mjs';

const { sin, cos, exp, asin, abs, PI } = Math;
const mark = readFileSync(new URL('../../../assets/kimi-primary-color.svg', import.meta.url), 'utf8');
const curves = Array.from(mark.matchAll(/<path [^>]*?d="([^"]+)"/g), (m) => m[1]);
const sides = [-1, 1];
const forward = [-1, 0, 0];
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const sum = (a, b) => a.map((v, i) => v + b[i]);
const mean = (points) => mul(points.reduce(sum), 1 / points.length);

// Lift the drawing contours directly from the identity file. There is
// no mirrored copy of the highlights. He has two glints on each side.
function outline(id, samples) {
  const d = curves[id - 1];
  if (!d || /[^MCZ\d. ,\-]/.test(d)) throw Error('Reregister the Kimi artwork at path ' + id);
  const data = d.match(/-?\d+\.?\d*/g).map(Number);
  const pts = seq(data.length / 2, (i) => [
    (data[i * 2] - 187) * 0.000767,
    0.017 + (78 - data[i * 2 + 1]) * 0.000783,
    0,
  ]);
  const path = [];
  for (let i = 0; i + 3 < pts.length; i += 3) {
    const [a, b, c, e] = pts.slice(i, i + 4);
    for (let j = 0; j < samples; j++) {
      const t = j / samples;
      const u = lerp(a, b, t),
        v = lerp(b, c, t),
        w = lerp(c, e, t);
      path.push(lerp(lerp(u, v, t), lerp(v, w, t), t));
    }
  }
  return path;
}

function panel(p, vertices, mat, reverse) {
  const points = vertices.map((q) => q.p),
    normals = vertices.map((q) => q.n);
  if (p.stamp) {
    p.stamp(
      vertices.map((q) => q.angles),
      mat,
    );
    return;
  }
  let samples = vertices;
  if (reverse ?? dot(cross(sub(points[1], points[0]), sub(points[2], points[0])), mean(normals)) < 0) {
    points.reverse();
    normals.reverse();
    samples = vertices.slice().reverse();
  }
  const slot = mat.surface[5];
  let uv;
  if (slot === 14) {
    const seam = samples.some((q) => q.angles?.[0] > 1.5);
    let edge = 0;
    uv = samples.map((q) => {
      if (!q.angles) return [0.5, q.p[1] > 0 ? 1 : 0];
      const [a, b] = q.angles;
      const u = 0.5 + a / TAU + (seam && a < -1.5 ? 1 : 0);
      edge += u;
      return [u, 0.5 + b / PI];
    });
    // Give the pole a separate longitude on each wedge.
    for (let k = 0; k < uv.length; k++) if (!samples[k].angles) uv[k][0] = edge * 0.5;
  }
  if (mat.surface[4] === 2 && (slot === 1 || slot === 5 || slot === 11)) {
    // The pole sits just above the nose. Unwrap the seam beneath
    // the chin one patch at a time to keep the nap continuous.
    uv = points.map(([x, y, z]) => {
      if (slot === 11) return [y * 5, z * 7];
      return [1.43 * Math.atan2(Math.hypot(y + 0.037, z), -x), (Math.atan2(z, y + 0.037) / TAU) * 7];
    });
    if (Math.max(...uv.map((a) => a[1])) - Math.min(...uv.map((a) => a[1])) > 3.5)
      for (const q of uv) if (q[1] < 0) q[1] += 7;
  }
  p.face(points, mat, { normals, uv });
}
function strip(p, prev, next, material, loop = false, reverse) {
  const n = Math.max(prev.length, next.length);
  const link = (a, i) => a[i % a.length];
  for (let i = 0; i < n - (loop ? 0 : 1); i++) {
    const a = [link(prev, i), link(next, i)];
    if (next.length > 1) a.push(link(next, i + 1));
    if (prev.length > 1) a.push(link(prev, i + 1));
    panel(p, a, typeof material === 'function' ? material(i) : material, reverse);
  }
}
const width = (y) => 0.211 - 0.032 * smooth(-0.012, -0.143, y) - 0.013 * smooth(0.051, 0.15, y);
const tuft = (z, y) => {
  const bump = (x, h, w, s) => exp(-(((abs(z) - x) / w) ** 2) - ((y - h) / s) ** 2);
  return (
    0.026 * bump(0.001, -0.041, 0.031, 0.051) +
    0.039 * bump(0.041, -0.071, 0.056, 0.043) +
    0.031 * bump(0.006, -0.108, 0.058, 0.037) +
    0.008 * bump(0.094, 0.015, 0.054, 0.051)
  );
};
function skull(a, b) {
  const y = 0.163 * sin(b);
  const z = width(y) * cos(b) * sin(a);
  const x = 0.003 - 0.17 * cos(b) * cos(a) - tuft(z, y) * smooth(1.6, 0.207, abs(a));
  return [x, y, z];
}
function plane(z, y, lift = 0) {
  const b = asin(clamp(y / 0.163, -0.999, 0.999));
  const a = asin(clamp(z / (width(y) * cos(b)), -0.999, 0.999));
  return [skull(a, b)[0] - lift, y, z];
}
function point(fn, u, v, lift = 0) {
  const du = sub(fn(u + 0.0001, v), fn(u - 0.0001, v)),
    dv = sub(fn(u, v + 0.0001), fn(u, v - 0.0001));
  const n = normal(cross(du, dv));
  return { p: step(fn(u, v), n, lift), n, angles: [u, v] };
}
function head(p, m, lod) {
  const n = [40, 22, 14, 8, 8][lod];
  const count = [22, 11, 7, 4, 3][lod];
  let prev = [{ p: skull(0, -PI / 2), n: [0, -1, 0] }];
  for (let j = 1; j <= count; j++) {
    const b = PI * (j / count - 0.5);
    const row =
      j === count
        ? [{ p: skull(0, PI * 0.5), n: [0, 1, 0] }]
        : seq(n, (i) => point(skull, (i / n - 0.5) * TAU, b));
    // At fewer than eight pixels, a lower and upper octagon share
    // the equator. Let both rings reach the curve of the cheeks.
    if (lod === 4) for (const q of row) q.p[2] *= 1.149;
    strip(p, prev, row, m.fur, true);
    prev = row;
  }
}
function bead(p, id, m, density, layers, lift, expand = 1) {
  const path = outline(id, density);
  const center = mean(path);
  const lens = id <= 10;
  function surface(z, y) {
    const hill = lens
      ? 0.015 * exp(-((abs(z) - 0.093) ** 2 + (y - 0.016) ** 2) / 0.00192)
      : id === 12 || id === 16
        ? 0.014 * exp(-(z * z + (y + 0.049) ** 2) / 0.000796)
        : 0;
    return plane(z, y, lift + hill);
  }
  let prev = [point(surface, ...center)];
  for (let j = 1; j <= layers; j++) {
    const next = path.map((c) => point(surface, ...lerp(center, c, (expand * j) / layers)));
    strip(p, prev, next, m, true);
    prev = next;
  }
}

function ribbon(p, points, width, m, lift = 0.0023) {
  let prev;
  for (let i = 0; i < points.length; i++) {
    const [a, b] = points[i];
    const before = points[Math.max(0, i - 1)],
      after = points[Math.min(points.length - 1, i + 1)];
    const u = after[0] - before[0],
      v = after[1] - before[1];
    const r = width(i / (points.length - 1), i) / Math.hypot(u, v);
    const edge = sides.map((s) => point(skull, a + s * r * v, b - s * r * u, lift));
    if (prev) strip(p, prev, edge, m);
    prev = edge;
  }
}
function markings(p, m, lod, s) {
  // Use the actual path of the tarmac, omitting just the rounded
  // hairpin fitted inside the point where the two strands meet.
  const profile = stripes.filter((_, i) => i < 20 || i >= 26);
  const angles = profile.map(([x, y]) => [s * (0.778 + x * 0.00387), 0.144 - 0.00324 * y + 0.00068 * x]);
  const edge =
    lod === 0 ? angles : angles.filter((_, i) => i % 2 === 0 || i === 19 || i === angles.length - 1);
  ribbon(
    p,
    edge,
    (t) => (0.051 + 0.005 * lod) * (0.209 + 0.791 * sin(PI * t) ** 0.69),
    m.stripe,
    0.0021 + 0.002 * lod,
  );
  for (const k of [0, 1]) {
    const n = lod ? 6 : 14;
    const points = seq(n, (i) => {
      const t = i / (n - 1);
      const a = 0.148 + 0.232 * k + 0.077 * sin(t * TAU + 0.52 * k) + t * (0.24 + k * 0.28);
      const b = 0.392 + 0.137 * k + t * 0.979;
      return [s * a, b];
    });
    ribbon(
      p,
      points,
      (t) => (0.059 + 0.037 * t) * (0.035 + 0.965 * sin(t * PI) ** 0.551),
      k ? m.honey : m.stripe,
      lod ? 0.0043 : 0.002,
    );
  }
  if (lod) return;
  // A few open Bengal rosettes on the temples and nape.
  for (const [a, b, r, turn] of [
    [0.827, 0.479, 0.076, 3.2],
    [1.022, 0.355, 0.046, 1.94],
    [1.981, 0.464, 0.102, 0.4],
    [2.25, 0.135, 0.106, 0.63],
    [2.47, -0.221, 0.135, 2.292],
    [2.931, 0.094, 0.153, 0.533],
    [2.534, 0.462, 0.117, 4.05],
    [2.072, -0.318, 0.067, 3.292],
  ]) {
    const spot = (u, h) => {
      const ang = u * 5.341 + turn,
        d = h * r * (1 + 0.13 * sin(ang * 3.42));
      return point(skull, s * (a + d * cos(ang)), b + 0.819 * d * sin(ang), 0.0026);
    };
    const inner = seq(11, (i) => spot(i * 0.1, 0.51)),
      outer = seq(11, (i) => spot(i * 0.1, 1));
    strip(p, inner, outer, m.honey);
  }
}

// Project exactly the same ribbons and rosettes to the three distant
// meshes. Longitude and latitude come from the head surface itself.
export function pattern(stamp) {
  for (const side of sides) markings({ stamp }, { stripe: 'chestnut', honey: 'fawn' }, 0, side);
}

function ear(p, m, lod, s) {
  // Cupped pinna, a rounded rim rolled towards the face. Blend normals
  // around the lip but keep the contrasting face of the inner ear.
  const controls = [
    [0.093, 0.103],
    [0.086, 0.159],
    [0.13, 0.205],
    [0.18, 0.237],
    [0.202, 0.228],
    [0.206, 0.191],
    [0.198, 0.142],
    [0.169, 0.092],
    [0.129, 0.073],
  ];
  const outline =
    lod === 4
      ? [
          [0.071, 0.079],
          [0.102, 0.18],
          [0.187, 0.237],
          [0.203, 0.15],
          [0.149, 0.063],
        ]
      : lod === 3
        ? [[0.076, 0.079], [0.091, 0.163], [0.17, 0.236], controls[4], [0.203, 0.154], [0.145, 0.063]]
        : lod === 2
          ? [
              controls[0],
              controls[1],
              controls[2],
              controls[3],
              controls[4],
              controls[6],
              controls[7],
              controls[8],
            ]
          : controls;
  const n = outline.length * (lod ? 1 : 3);
  const at = (i) => outline[(i + outline.length) % outline.length];
  const edge = seq(n, (i) => {
    const u = (i / n) * outline.length,
      j = Math.floor(u),
      t = u - j;
    const [a, b, c, d] = [-1, 0, 1, 2].map((k) => at(j + k));
    const [z, y] = b.map(
      (v, id) =>
        v +
        (c[id] - v) * t * t * (3 - 2 * t) +
        0.5 * t * (1 - t) * ((1 - t) * (c[id] - a[id]) - t * (d[id] - v)),
    );
    return [-0.05 - 0.31 * (y - 0.163) + 0.168 * (z - 0.156), y, s * z];
  });
  const middle = [-0.05, 0.161, s * 0.156];
  const rings =
    lod === 0
      ? [
          [0, 0.096],
          [0.61, 0.078],
          [0.926, 0.057],
          [1.072, 0.028],
          [1.081, 0.001],
          [0.96, -0.014],
          [0.829, -0.018],
          [0.685, -0.014],
          [0.619, -0.006],
          [0.494, 0.003],
          [0, 0.014],
        ]
      : lod === 1
        ? [
            [0, 0.09],
            [0.915, 0.049],
            [1.064, 0.008],
            [0.955, -0.016],
            [0.703, -0.013],
            [0, 0.011],
          ]
        : lod === 2
          ? [
              [0, 0.096],
              [1.06, 0.006],
              [0.932, -0.018],
              [0.702, -0.012],
              [0, 0.005],
            ]
          : lod === 3
            ? [
                [0, 0.088],
                [1.075, 0.003],
                [0.714, -0.016],
                [0, 0.004],
              ]
            : [
                [0, 0.087],
                [1.072, -0.009],
                [0, -0.01],
              ];
  const pos = (i, j) => {
    const [r, h] = rings[j];
    const q = lerp(middle, edge[(i + n) % n], r);
    return [q[0] + h, q[1], q[2]];
  };
  let prev;
  for (let j = 0; j < rings.length; j++) {
    const [r, h] = rings[j];
    const row = seq(r ? n : 1, (i) => {
      const a = sub(pos(i + 1, j), pos(i - 1, j)),
        b = sub(pos(i, Math.min(j + 1, rings.length - 1)), pos(i, Math.max(j - 1, 0)));
      return { p: pos(i, j), n: r ? normal(mul(cross(a, b), -s)) : [j ? -1 : 1, 0, 0] };
    });
    if (prev)
      strip(
        p,
        prev,
        row,
        j === 1 ? m.honey : r === 0 || (r <= 0.62 && h < 0.012) ? m.pink : m.fur,
        true,
        s < 0,
      );
    prev = row;
  }
}

function face(p, m, lod, close) {
  const fine = lod === 0;
  const extra = close && lod === 1 ? 2 : 0;
  for (const s of [0, 5]) {
    bead(p, s + 1, m.rim, fine ? 7 : 4 + extra, fine ? 4 : 2, fine ? 0.001 : 0.002, 1.016);
    bead(p, s + 2, m.iris, fine ? 6 : 3 + extra, fine ? 4 : 2, fine ? 0.002 : 0.004);
    bead(p, s + 3, m.eye, fine ? 6 : 3 + extra, fine ? 4 : 2, fine ? 0.0036 : 0.0069);
    bead(p, s + 4, m.glint, fine ? 4 : 2 + extra / 2, 1, fine ? 0.0056 : 0.009);
    bead(p, s + 5, m.glint, fine ? 3 : 1 + extra / 2, 1, fine ? 0.0056 : 0.009);
  }
  for (let id = 17; id <= 22; id++)
    bead(p, id, m.dot, fine ? 3 : 1 + extra / 2, 1, 0.0026 + 0.001 * lod, 1.49);
  bead(p, 12, m.lip, fine ? 4 : 2, fine ? 4 : 2, 0.0016 + 0.002 * lod, 1.11);
  bead(p, 12, m.pink, fine ? 4 : 2, fine ? 4 : 2, fine ? 0.004 : 0.007);
  if (fine) bead(p, 16, m.snow, 3, 1, 0.006);
  function line(z, y, control, lift = 0.0012) {
    return plane(z, y, lift + (control ? 0.014 * exp(-(z * z + (y + 0.049) ** 2) / 0.000796) : 0));
  }
  const pen = { steps: fine ? 3 : 1, segments: fine ? 6 : 3 };
  stroke(
    p,
    [line(0, -0.071, true, 0.002), line(0, -0.079, false), line(0, -0.082, false)],
    0.0028,
    m.lip,
    pen,
  );
  for (const s of sides) {
    if (fine)
      stroke(
        p,
        [
          [29, -49],
          [26, -49.51],
          [23, -50.81],
          [21, -53],
        ].map(([z, y]) => line(z * 0.001 * s, y * 0.001, true, 0.0048)),
        0.0013,
        m.lip,
        pen,
      );
    const path = [
      [0, -82],
      [0.008, -88],
      [0.018, -89.5],
      [0.025, -88.8],
      [0.031, -85],
    ];
    stroke(
      p,
      path.map(([z, y]) => line(z * s, y * 0.001, false, 0.002)),
      (t) => 0.0035 * (1 - 0.53 * t * t),
      m.lip,
      pen,
    );
    // Pale roots, exactly two long filaments on either side. The marks
    // above the nose are the only chestnut dots on his muzzle.
    if (fine)
      for (const k of [0, 1]) {
        // Continued out of the whisker pad. Let each tip describe a
        // long shallow arc. Nothing disappears back into the muzzle.
        const root = line(0.052 * s, -0.062 - 0.017 * k, false, 0.0041);
        const hairs = seq(7, (j) => {
          const t = j / 6;
          const dz = t * (0.217 - 0.023 * k);
          return [
            root[0] - 0.032 * t + 0.019 * t * t,
            root[1] + (0.046 - 0.053 * k) * t - 0.058 * t * t,
            root[2] + s * dz,
          ];
        });
        stroke(p, hairs, (t) => 0.00206 * (1 - 0.854 * t), m.whisker, { steps: 2, segments: 5 });
      }
  }
}
export function snowHead(p, lod = 0, ink, palette) {
  const color = (rgb, slot = 0) =>
    ink
      ? ink(2, rgb, slot)
      : paint(rgb, slot === 6 || slot === 7 || slot === 8 ? PAINT : STUCCO, slot > 5 ? 0.26 : 0.78, 0.026);
  const m = {
    fur: ink ? color(0xfffcf4, 1) : color(0xefd4ae),
    snow: color(0xfff6e5, 4),
    stripe: color(0x785337, 5),
    honey: color(0xc59a6f, 5),
    lip: color(0x32241b),
    dot: color(0x785337),
    iris: color(0xa5cfbd, 7),
    eye: color(0x2c2019, 6),
    rim: color(0x32241b, 9),
    glint: color(0xfff6e5, 8),
    pink: color(0xefa2af),
    whisker: color(0x9d7352),
    ...palette,
  };
  const screen = lod >= 2;
  if (screen && !ink) throw Error('Distant faces require the animated crowd material');
  head(p, screen ? { fur: color(0xfffcf4, 14) } : m, lod);
  for (const s of sides) {
    if (!screen) markings(p, m, lod, s);
    ear(
      p,
      ink ? { fur: color(0xfff6e5, 11), pink: color(0xefa2af, 12), honey: color(0xc59a6f, 13) } : m,
      lod,
      s,
    );
  }
  if (!screen) face(p, m, lod, !ink);
}
