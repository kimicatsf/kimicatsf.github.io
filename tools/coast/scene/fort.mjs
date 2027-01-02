// A shortened Fort Point courtyard fits between the two roads. The red
// brick casemates, granite quoins and iron lighthouse establish its scale.
import { CONCRETE, BRICK, STEEL, STUCCO, GLASS, paint, glow } from './kit.mjs';
import { TAU, mix } from '../../../coast/core/math.mjs';
import { fort } from './foundations.mjs';

const brick = paint(0xae6244, BRICK, 0.83, 0.84);
const top = paint(0xa5553e, BRICK, 0.75, 0.87);
const old = paint(0x884132, BRICK, 0.81, 0.83);
const deck = paint(0x8a725d, CONCRETE, 0.78, 0.83);
const dark = paint(0x120f12, STEEL, 0.56, 0.36);
const rock = paint(0xb9a68f, CONCRETE, 0.79, 0.73);
const granite = paint(0xd8c9a8, CONCRETE, 0.82, 0.79);
const timber = paint(0x432e23, STEEL, 0.65, 0.62);
const trim = paint(0x292828, STEEL, 0.56, 0.59, 0.23);
const shadow = paint(0x382622, BRICK, 0.88, 0.35);
const gold = glow(0xffb859, 2.17);
const milk = paint(0xefe0c1, STUCCO, 0.75, 0.65);
const glass = paint(0x476067, GLASS, 0.2, 0.16, 0.43);

function wall(f, x0, x1, y0, y1, z, paint, ao = 1) {
  if (x1 - x0 < 0.0001 || y1 - y0 < 0.0001) return;
  f.face(
    [
      [x0, y0, z],
      [x0, y1, z],
      [x1, y1, z],
      [x1, y0, z],
    ],
    paint,
    { ao },
  );
}

function recess(f, x0, x1, y0, y1, col, depth = 0.476) {
  const a = [
    [x0, y0],
    [x0, y1],
    [x1, y1],
    [x1, y0],
  ];
  for (let i = 0; i < 4; i++) {
    const p = a[i],
      q = a[(i + 1) % 4];
    f.face(
      [
        [...p, 0],
        [...q, 0],
        [...q, depth],
        [...p, depth],
      ],
      col,
      { ao: [0.84, 0.84, 0.21, 0.21] },
    );
  }
  wall(f, x0, x1, y0, y1, depth, dark);
}
function sallyPort(f, t) {
  for (const k of [-1, 1]) {
    t.box(k * 2.41, 1.91, -0.298, 0.674, 4.28, 0.724, granite);
    t.box(k * 2.41, 3.99, -0.342, 0.898, 0.42, 0.851, rock);
    t.box(k * 2.41, 0.43, -0.321, 0.93, 0.86, 0.864, rock);
    for (let i = 0; i < 6; i++) {
      t.box(k * 2.41, 0.34 + i * 0.64, -0.31, 0.795, 0.574, 0.748, i % 2 ? rock : granite);
    }
    for (let i = 0; i < 6; i++) t.box(k * (0.168 + i * 0.344), 1.9, 0.761, 0.327, 3.77, 0.18, timber);
    t.box(k * 1.367, 1.07, 0.644, 1.42, 0.089, 0.112, trim);
    t.box(k * 1.367, 2.84, 0.644, 1.42, 0.089, 0.112, trim);
    t.tube([k * 0.23, 1.41, 0.585], [k * 0.23, 1.86, 0.585], 0.051, rock, 6);
    t.box(3.49 * k, 2.69, -0.17, 0.18, 0.15, 0.36, trim);
    t.box(3.49 * k, 2.43, -0.332, 0.26, 0.36, 0.253, gold);
    t.box(3.49 * k, 2.68, -0.332, 0.34, 0.1, 0.336, trim);
    t.box(3.49 * k, 2.209, -0.332, 0.328, 0.073, 0.33, trim);
  }
  recess(f, -2.12, 2.12, -0.32, 4.07, rock, 0.896);
  f.box(0, 4.38, -0.295, 6.02, 0.595, 0.873, granite);
  f.box(0, 4.67, -0.33, 6.33, 0.143, 1.023, rock);
  f.box(0, 4.89, -0.248, 6.42, 0.196, 1.11, granite);
  f.box(0, 4.38, -0.739, 2.14, 0.38, 0.039, trim);
  f.box(0, -0.138, -1.01, 5.61, 0.39, 2.38, granite);
}

// Window openings continue through the brick to a dark return, rather
// than being painted on a wall. Slow replay cameras can pass the lintels.
function outside(f, t, len, which) {
  const front = which === 0;
  const count = front ? 15 : Math.max(2, Math.round(len / 4.48));
  const w = len / count;
  const center = Math.floor(count * 0.5);
  for (let j = 0; j < 3; j++) {
    const y = 0.01 + j * 4.65,
      b = y + 4.65;
    for (let i = 0; i < count; i++) {
      const gate = front && j === 0 && i === center;
      if (gate) {
        sallyPort(f.pivot(w * (i + 0.5)), t.pivot(w * (i + 0.5)));
        continue;
      }
      const centerX = w * (i + 0.5);
      let a = i * w,
        end = (i + 1) * w;
      if (j === 0 && front) {
        if (i === center - 1) end = w * (i + 1.5) - 2.11;
        if (i === center + 1) a = w * (i - 0.5) + 2.11;
      }
      const ww = front ? 0.348 : 0.627;
      const height = front ? 1.97 : 1.01;
      const bottom = y + (front ? 1.23 : 1.62);
      const x0 = centerX - ww,
        x1 = centerX + ww;
      const cap = bottom + height;
      // A narrow band around each opening limits the reach of its
      // shadow and keeps the corners shared with the adjoining bricks.
      const xs = [a, x0 - 0.24, x0, x1, x1 + 0.24, end],
        ys = [y, bottom - 0.31, bottom, cap, cap + 0.32, b];
      for (let l = 0; l < 5; l++)
        for (let k = 0; k < 5; k++) {
          if (l !== 2 || k !== 2) wall(f, xs[k], xs[k + 1], ys[l], ys[l + 1], 0, brick);
        }
      recess(f, x0, x1, bottom, cap, old);
      t.box(centerX, bottom - 0.068, -0.021, ww * 2 + 0.22, 0.141, 0.355, rock);
      t.box(centerX, cap + 0.067, 0.011, ww * 2 + 0.18, 0.145, 0.236, old);
      if (front) {
        t.box(centerX, bottom + height * 0.5, 0.251, 0.044, height, 0.068, timber);
        for (let z = 1; z <= 3; z++)
          t.box(centerX, bottom + height * z * 0.25, 0.251, ww * 2, 0.052, 0.068, timber);
      } else {
        t.box(centerX, bottom + 0.46, 0.4, ww * 1.89, 0.86, 0.1, trim);
        for (const k of [-1, 1])
          t.box(centerX + k * (ww + 0.06), bottom + 0.48, -0.06, 0.138, 1.21, 0.264, rock);
      }
    }
  }
  f.box(len / 2, -1.49, 0.47, len + 0.22, 3.01, 1.11, rock);
  f.box(len / 2, 0.24, 0.24, len + 0.16, 0.54, 0.98, granite);
  f.box(len / 2, 14.09, 0.19, len + 0.26, 0.33, 1.066, granite);
  f.box(len / 2, 14.37, 0.16, len + 0.48, 0.19, 1.17, rock);
  f.box(len / 2, 15.15, 0.35, len + 0.07, 1.49, 0.75, top);
  f.box(len / 2, 15.92, 0.33, len + 0.36, 0.188, 1.04, granite);
  for (const x of [0, len]) {
    f.box(x, 7.15, 0.189, 0.82, 14.37, 0.674, rock);
    for (let j = 0; j < 26; j++) {
      const w = j % 2 ? 0.73 : 1.03;
      const s = 1 - 2 * Number(x === len);
      t.box(x + s * w * 0.39, 0.66 + j * 0.514, -0.018, w, 0.48, 0.396, j % 3 ? granite : rock);
    }
  }
}

function courtyard(f, len) {
  const n = Math.max(2, Math.round(len / 4.65)),
    pitch = len / n;
  const r = pitch * 0.426;
  for (let k = 0; k < 3; k++) {
    const base = k * 4.65,
      roof = base + 4.65;
    for (let j = 0; j < n; j++) {
      const x = (j + 0.5) * pitch,
        h = base + 1.94;
      wall(f, x - pitch / 2, x - r, base, roof, 0, old);
      wall(f, x + r, x + pitch / 2, base, roof, 0, old);
      const arch = (a, z) => [x + r * Math.cos(a), h + r * Math.sin(a), z];
      for (let i = 0; i < 7; i++) {
        const a = arch(Math.PI * (1 - i / 7), 0),
          b = arch(Math.PI * (1 - (i + 1) / 7), 0);
        f.face([a, [a[0], roof, 0], [b[0], roof, 0], b], brick);
        f.face([a, b, [b[0], b[1], 0.58], [a[0], a[1], 0.58]], old, { ao: [0.76, 0.76, 0.39, 0.39] });
      }
      wall(f, x - pitch / 2, x + pitch / 2, base, roof, 0.62, shadow);
      f.box(x, roof - 0.06, 0.063, pitch, 0.16, 0.54, rock);
      if (k > 0) {
        f.box(x, base + 1.1, -0.028, pitch, 0.068, 0.074, trim);
        f.box(x, base + 0.49, -0.028, 0.083, 1.12, 0.084, trim);
      }
    }
  }
  f.box(len / 2, 14.46, 0.07, len, 1.06, 0.37, brick);
  f.box(len / 2, 14.93, 0.09, len, 0.16, 0.49, granite);
}
function lantern(p, t) {
  // The skeleton lighthouse sits on a high corner of the battery.
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6,
      b = ((i + 1) * TAU) / 6;
    const point = (r, h, q = a) => [Math.cos(q) * r, h, Math.sin(q) * r];
    p.tube(point(2.017, 0), point(1.41, 4.47), 0.092, milk, 6, 0.068);
    t.tube(point(1.977, 0.18), point(1.416, 4.47, b), 0.028, trim, 4);
    t.tube(point(1.977, 0.18, b), point(1.416, 4.47), 0.028, trim, 4);
    t.tube(point(2.13, 7.37), point(2.13, 8.55), 0.048, trim, 5);
    t.tube(point(2.13, 8.51), point(2.13, 8.51, b), 0.047, trim, 5);
    t.tube(point(2.13, 7.967), point(2.13, 7.967, b), 0.031, trim, 5);
    p.tube(point(1.14, 8.29), point(1.14, 9.6), 0.076, trim, 5);
  }
  const tier = (a, b, r, c, e = r) => p.tube([0, a, 0], [0, b, 0], r, c, 12, e);
  tier(4.33, 4.69, 1.62, trim);
  tier(4.65, 7.58, 1.53, milk, 1.38);
  tier(7.54, 7.73, 2.16, trim);
  tier(7.68, 8.32, 1.23, trim);
  tier(8.31, 9.51, 1.09, glass);
  tier(9.49, 9.63, 1.28, milk);
  tier(9.6, 10.16, 1.31, trim, 0.17);
  tier(10.15, 10.67, 0.126, rock, 0.065);
  p.box(0, 6.018, -1.46, 0.79, 2.077, 0.18, trim);
}
export function drawFort(town) {
  const { s, d, y, angle, corners } = fort;
  const r = town.road.at(s, d);
  const plot = (name, flags) => town.batch(name, flags).pivot(r.px, y, r.pz, angle);
  const p = plot('Fort Point', { water: true, smooth: true, ambient: 0.75 });
  const t = plot('Granite quoins', { probe: false, to: 257, cast: false });
  const c = plot('Casemate arcade', { probe: false, to: 396, cast: false });
  const inside = corners.map(([x, z]) => [x * 0.732, z * 0.68 + 5.42]);
  const walk = (frame, a, b) => {
    const rad = Math.atan2(b[1] - a[1], b[0] - a[0]);
    return [frame.pivot(a[0], 0, a[1], rad), Math.hypot(b[0] - a[0], b[1] - a[1])];
  };
  for (let i = 0; i < corners.length; i++) {
    const j = (i + 1) % corners.length;
    const a = corners[i],
      b = corners[j];
    const [f, len] = walk(p, a, b),
      [m] = walk(t, a, b);
    outside(f, m, len, i);
    const pt = ([x, z], h) => [x, h, z];
    const u = inside[i],
      v = inside[j];
    const [casement, w] = walk(c, v, u);
    courtyard(casement, w);
    p.face([pt(a, 13.93), pt(u, 13.93), pt(v, 13.93), pt(b, 13.93)], deck);
    p.face([pt(a, 12.61), pt(b, 12.61), pt(v, 12.61), pt(u, 12.61)], shadow);
    // Deep backing prevents light from escaping through the interior.
    f.box(len * 0.5, 6.83, 1.29, len, 13.89, 0.58, shadow);
  }
  p.face(corners.map(([x, z]) => [x, 0, z]).reverse(), deck);
  steps(p, t, corners);
  lantern(p.pivot(-20.37, 13.94, 2.84), t.pivot(-20.37, 13.94, 2.84));
}

// Common mitered corners for every riser prevent gaps and overlapping
// coplanar treads where the main facade turns into the flanking walls.
function steps(p, trim, source) {
  const pts = [source.at(-1), ...source.slice(0, 3)];
  const offsets = [];
  function outward(i) {
    const [x, z] = pts[i],
      [bx, bz] = pts[i + 1];
    const length = Math.hypot(bx - x, bz - z);
    return [(bz - z) / length, (x - bx) / length];
  }
  for (let i = 0; i < 4; i++) {
    const a = outward(Math.max(0, i - 1)),
      b = outward(Math.min(2, i));
    const n = 1 + a[0] * b[0] + a[1] * b[1];
    offsets.push([(a[0] + b[0]) / n, (a[1] + b[1]) / n]);
  }
  const at = (i, dist, y) => [pts[i][0] + offsets[i][0] * dist, y, pts[i][1] + offsets[i][1] * dist];
  const runs = [0, 2.52, 3.31, 3.98, 4.62],
    level = [0.02, -0.148, -0.321, -0.486, -3.75];
  for (let i = 0; i < 3; i++)
    for (let k = 0; k < 4; k++) {
      const v = runs[k],
        w = runs[k + 1],
        h = level[k],
        l = level[k + 1];
      const a = at(i, v, h),
        b = at(i + 1, v, h),
        c = at(i + 1, w, h),
        d = at(i, w, h);
      p.face([a, b, c, d], k === 0 ? rock : granite);
      p.face([d, c, at(i + 1, w, l), at(i, w, l)], k === 3 ? deck : rock);
      if (i === 0) p.face([a, d, at(i, w, -3.75), at(i, v, -3.75)], deck);
      if (i === 2) p.face([c, b, at(i + 1, v, -3.75), at(i + 1, w, -3.75)], deck);
      const n = Math.floor(Math.hypot(c[0] - d[0], c[2] - d[2]) / 2.92);
      for (let j = 1; j < n; j++) {
        const f = j / n;
        const u = a.map((e, m) => mix(e, b[m], f)),
          v = d.map((e, m) => mix(e, c[m], f));
        trim.beam(u, v, 0.023, 0.031, deck);
      }
    }
}
