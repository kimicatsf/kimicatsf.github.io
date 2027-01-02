// Local x goes into a façade. Coordinates on its front read from left
// to right in z and up in y. Keep the glazing behind a real stone reveal.
import { Frame, paint, tint, GLASS, CONCRETE, STEEL } from './kit.mjs';

export const frames = paint('393733', STEEL, 0.36, 0.38, 0.47);
export const nickel = paint('71685d', STEEL, 0.28, 0.38, 0.56);
export const dusk = paint('293239', GLASS, 0.215, 0.15, 0.084);
export const sandstone = paint('cbc1b0', CONCRETE, 0.72, 0.5);

// The same ray field covers the arch's crown and sill. Set numbers
// 0..7 are public interiors, 8..15 are upstairs rooms.
export function interior(index) {
  if (!Number.isInteger(index) || index < 0 || index > 15) throw Error('Unknown interior ' + index);
  return paint('263637', 24 + index, 0.17, 0.25, 0.12);
}
function pane(p, z, y, width, height, glazing) {
  const through = glazing.surface[4] >= 24;
  const sx = Math.min(0.934 / width, 1.15 / height);
  const sy = Math.min(0.939 / height, 1.2 / width);
  return (corners) =>
    p.face(
      corners,
      glazing,
      through
        ? { uv: corners.map(([, h, t]) => [0.5 + (t - z) * sx, 0.5 + (h - y - height * 0.5) * sy]) }
        : {},
    );
}
export function windowWall(p, x, bottom, z, width, height, glazing) {
  const a = z - width * 0.5,
    b = z + width * 0.5,
    top = bottom + height;
  pane(
    p,
    z,
    bottom,
    width,
    height,
    glazing,
  )([
    [x, bottom, a],
    [x, bottom, b],
    [x, top, b],
    [x, top, a],
  ]);
}

export function rotateDial(f, angle) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  return new Frame(f.data, f.o, f.F, f.vec(0, c, s), f.vec(0, -s, c));
}
export function band(p, x, y, z, w, d, h, ink, trim = null) {
  p.box(x, y, z, d, h, w, ink);
  if (trim) p.box(x - 0.024, y + h * 0.52, z, d + 0.124, 0.085, w + 0.123, trim);
}

export function radialStone(p, y, z, r, t, x, back, arch, options = {}) {
  const { steps = 14, a = 0, b = Math.PI, lip = null, seams = false } = options;
  const ring = (j, radius, depth) => {
    const u = ((b - a) * j) / steps + a;
    return [depth, y + radius * Math.sin(u), z + radius * Math.cos(u)];
  };
  const shadow = tint(arch, 0.81);
  for (let i = 0; i < steps; i++) {
    const c = seams ? tint(arch, 1 - 0.09 * (0.5 + 0.5 * Math.sin(i * 11.1))) : arch;
    const j = i + 1;
    p.face([ring(i, r + t, x), ring(j, r + t, x), ring(j, r, x), ring(i, r, x)], c);
    if (back > x) {
      p.face([ring(i, r, x), ring(j, r, x), ring(j, r, back), ring(i, r, back)], shadow);
      p.face([ring(i, r + t, x), ring(i, r + t, back), ring(j, r + t, back), ring(j, r + t, x)], c);
    }
    if (lip) {
      p.face(
        [
          ring(i, r + t * 0.75, x - 0.057),
          ring(j, r + t * 0.75, x - 0.057),
          ring(j, r + t * 0.42, x - 0.057),
          ring(i, r + t * 0.42, x - 0.057),
        ],
        lip,
      );
    }
  }
}
export function arch(p, z, ground, spring, r, stone, options = {}) {
  const {
    x = 0,
    back = 0.48,
    t = 0.25,
    depth = 0.075,
    steps = 13,
    glazing = dusk,
    lip = null,
    post = true,
    cap = false,
  } = options;
  const a = x - depth;
  const h = spring - ground;
  const length = back - a;
  const side = tint(stone, 0.85);
  // Separate flat backing avoids slivers where an arch meets the jamb.
  const arc = [];
  const glass = pane(p, z, ground, 2 * r, h + r, glazing);
  for (let j = 0; j <= steps; j++) {
    const q = (Math.PI * j) / steps;
    const pos = [back, spring + Math.sin(q) * (r + 0.045), z + Math.cos(q) * (r + 0.045)];
    arc.push(pos);
    if (j) glass([[back, spring, z], arc[j - 1], arc[j]]);
  }
  glass([
    [back, ground, z - r - 0.035],
    [back, ground, z + r + 0.035],
    [back, spring, z + r + 0.035],
    [back, spring, z - r - 0.035],
  ]);
  radialStone(p, spring, z, r, t, a, back + 0.006, stone, { steps, lip, seams: true });
  const end = (j, edge) => [
    x + 0.018,
    spring + (edge ? r + t + 0.05 : Math.sin((Math.PI * j) / steps) * (r + 0.92 * t)),
    z + Math.cos((Math.PI * j) / steps) * (r + 0.92 * t),
  ];
  for (let i = 0; i < steps; i++)
    p.face([end(i, false), end(i, true), end(i + 1, true), end(i + 1, false)], stone);
  for (const sign of [-1, 1]) {
    const off = z + sign * (r + 0.5 * t);
    p.box(a + 0.5 * length, spring - 0.5 * h, off, length, h, t, post ? stone : side);
    if (lip) p.box(a - 0.022, spring - h * 0.5, off, 0.064, h, 0.27 * t, lip);
    if (cap) p.box(a + 0.147, spring, off, 0.459, 0.179, t + 0.118, stone);
  }
  if (cap) {
    p.box(x - 0.103, spring + r + t * 0.412, z, 0.391, t + 0.139, 0.28, stone);
    p.box(x - 0.15, spring + r + t + 0.069, z, 0.415, 0.083, 0.38, stone);
  }
}
export function grid(p, z, b, spring, r, columns, ink = frames, options = {}) {
  const { x = 0.41, over = true, beam = 0.073, rows = 1, rays = 0, ring = 0 } = options;
  const width = 2 * r;
  for (let j = 1; j < columns; j++) {
    const h = ((2 * j) / columns - 1) * r;
    const v = spring + (over ? Math.sqrt(Math.max(0, r * r - h * h)) : 0);
    p.box(x, (v + b) * 0.5, z + h, 0.08, v - b, beam, ink);
  }
  for (let j = 1; j <= rows; j++)
    p.box(x - 0.01, b + (spring - b) * (j / rows), z, 0.1, beam * 1.24, width, ink);
  if (ring) radialStone(p, spring, z, ring, beam, x - 0.03, x + 0.01, ink, { steps: 12 });
  if (rays)
    for (let j = 1; j < rays; j++) {
      const a = (Math.PI * j) / rays;
      const start = ring || 0;
      p.beam(
        [x, spring + start * Math.sin(a), z + start * Math.cos(a)],
        [x, spring + r * Math.sin(a), z + r * Math.cos(a)],
        beam,
        beam,
        ink,
      );
    }
}
export function column(p, x, z, foot, top, r, ink, edge = ink, n = 10) {
  const lo = foot + 0.39,
    hi = top - 0.41;
  p.box(x, foot + 0.136, z, 2.53 * r, 0.272, 2.53 * r, ink);
  const up = (a, b, s, t, mat) => p.tube([x, a, z], [x, b, z], r * s, mat, n, r * t, false);
  up(foot + 0.27, lo, 1.23, 1.07, edge);
  up(lo, hi, 1.069, 0.924, ink);
  up(hi, hi + 0.182, 0.926, 1.381, edge);
  p.box(x, top - 0.119, z, 2.884 * r, 0.243, 2.884 * r, ink);
}
