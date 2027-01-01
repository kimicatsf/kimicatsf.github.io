// Offline construction kit. Dimensions are in metres. A frame has three
// right-handed axes in the order forward, up, right used by the road.
import { TAU, sat } from '../../../coast/core/math.mjs';

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, t) => [a[0] * t, a[1] * t, a[2] * t];
export const step = (a, b, t) => [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t];
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const length = (p) => Math.hypot(...p);
export const distance = (a, b) => length(sub(a, b));
export const normal = (a) => mul(a, 1 / length(a));
export const lerp = (a, b, t) => step(a, sub(b, a), t);
export const X = [1, 0, 0],
  Y = [0, 1, 0],
  Z = [0, 0, 1],
  ZERO = [0, 0, 0];
const byte = (n) => Math.round(sat(n) * 255);
const metres = [1, 2.84, 3.78, 2.51, 1.67, 2.7, 3.27, 3.18, 3.95];

// Surface IDs match the tile order in ../textures.mjs. Untextured paint,
// reflective glass and small lamps share the same draw call as masonry.
export const PAINT = 0,
  CONCRETE = 1,
  STEEL = 2,
  BRICK = 3,
  SIDING = 4,
  TIN = 5,
  TILE = 6,
  STUCCO = 7,
  RUST = 8,
  GLASS = 9;
export function paint(
  rgb,
  kind = PAINT,
  rough = 0.7,
  wear = 0.64,
  metal = 0,
  emission = 0,
  repeat = metres[kind] || 1,
) {
  const value = typeof rgb === 'number' ? rgb : parseInt(rgb.replace('#', ''), 16);
  if (!Number.isFinite(value)) throw Error('Invalid colour ' + rgb);
  const r = (value >> 16) & 255,
    g = (value >> 8) & 255,
    b = value & 255;
  const surface = [r, g, b, byte(wear), kind, byte(rough), byte(metal), byte(Math.log2(1 + emission) / 6)];
  return { surface, repeat };
}
export const glow = (rgb, lux = 3) => paint(rgb, 0, 0.41, 0, 0, lux);
export function tint(color, k) {
  const { surface, repeat } = color;
  const out = surface.slice();
  for (let i = 0; i < 3; i++) out[i] = byte((surface[i] / 255) * k);
  return { surface: out, repeat };
}
const faces = [
  [0, 4, 6, 2],
  [5, 1, 3, 7],
  [0, 1, 5, 4],
  [6, 7, 3, 2],
  [1, 0, 2, 3],
  [4, 5, 7, 6],
];
const surfaceOrFace = (c, i) => (Array.isArray(c) ? c[i] : c);

export class Frame {
  constructor(batch, origin = ZERO, F = X, U = Y, R = Z) {
    this.data = batch;
    this.o = origin;
    this.F = F;
    this.U = U;
    this.R = R;
  }
  inBatch(target) {
    return new Frame(target.data, this.o, this.F, this.U, this.R);
  }
  vec(a, b, c) {
    const { F, U, R } = this;
    return [F[0] * a + U[0] * b + R[0] * c, F[1] * a + U[1] * b + R[1] * c, F[2] * a + U[2] * b + R[2] * c];
  }
  pos(x, y, z) {
    return add(this.o, this.vec(x, y, z));
  }
  pivot(x = 0, y = 0, z = 0, yaw = 0, grade = 0, bank = 0) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    const f = normal(this.vec(c, grade, s));
    const u = normal(cross(this.vec(-s, bank, c), f));
    return new Frame(this.data, this.pos(x, y, z), f, u, cross(f, u));
  }
  line(a, b, roll = 0) {
    const F = normal(this.vec(...sub(b, a)));
    const hint = Math.abs(dot(F, this.U)) > 0.9999 ? this.F : this.U;
    let R = normal(cross(F, hint)),
      U = cross(R, F);
    if (roll) {
      U = add(mul(U, Math.cos(roll)), mul(R, Math.sin(roll)));
      R = cross(F, U);
    }
    return new Frame(this.data, this.pos(...a), F, U, R);
  }
  // Colour with either an automatic continuous projection or supplied
  // UVs. Each face may have its own corners' ambient multiplier.
  face(points, finish, { uv, normals, ao = 1 } = {}) {
    if (!finish) return;
    const ps = points.map((p) => this.pos(...p));
    const na = cross(sub(ps[1], ps[0]), sub(ps[2], ps[0]));
    if (length(na) < 1e-9) return;
    const n = normal(na);
    if (!Number.isFinite(n[0])) throw Error(this.data.name + ' has a non-finite face');
    const { surface, repeat } = finish;
    if (!surface) throw Error('Bad finish in ' + this.data.name);
    if (!uv) {
      // Project across planks or masonry in local dimensions. Offsetting
      // by a whole tile leaves neighbouring quads precisely aligned.
      const side = Math.abs(dot(n, this.U)) < 0.72;
      const u = side ? normal(cross(this.U, n)) : this.F;
      const v = cross(n, u);
      const u0 = Math.floor(dot(ps[0], u) / repeat),
        v0 = Math.floor(dot(ps[0], v) / repeat);
      uv = ps.map((p) => [dot(p, u) / repeat - u0, dot(p, v) / repeat - v0]);
    }
    const batch = this.data;
    const first = batch.p.length / 3;
    for (let j = 0; j < ps.length; j++) {
      const axis = normals ? normal(this.vec(...normals[j])) : n;
      batch.p.push(...ps[j]);
      batch.n.push(...axis);
      batch.uv.push(...uv[j]);
      batch.ink.push(...surface, byte(Array.isArray(ao) ? ao[j] : ao));
    }
    for (let j = 1; j < ps.length - 1; j++) batch.indices.push(first, first + j, first + j + 1);
  }
  // Eight corners, ordered by x, y and z as the low to high bits.
  // Finish arrays mean [-x,+x,-y,+y,-z,+z]. A null face is omitted.
  block(p, finish, options) {
    for (let j = 0; j < 6; j++) {
      const color = surfaceOrFace(finish, j);
      if (color)
        this.face(
          faces[j].map((i) => p[i]),
          color,
          options,
        );
    }
  }
  box(x, y, z, l, h, w, finish, options) {
    if (!(l > 0 && h > 0 && w > 0)) throw Error(this.data.name + ' invalid shape ' + [l, h, w]);
    const p = [];
    for (let i = 0; i < 8; i++)
      p.push([x + (i & 1 ? 0.5 : -0.5) * l, y + (i & 2 ? 0.5 : -0.5) * h, z + (i & 4 ? 0.5 : -0.5) * w]);
    this.block(p, finish, options);
  }
  beam(a, b, h, w, finish, roll = 0) {
    const l = distance(a, b);
    if (l < 0.00001) return;
    this.line(a, b, roll).box(l * 0.5, 0, 0, l, h, w, finish);
  }
  // Circular or tapered shaft with true radial lighting normals.
  tube(a, b, r, finish, n = 8, end = r, caps = true, phase = 0) {
    const l = distance(a, b);
    if (l < 0.0001) return;
    const frame = this.line(a, b);
    const lo = [],
      hi = [],
      ns = [];
    for (let i = 0; i < n; i++) {
      const angle = (i / n) * TAU + phase,
        v = Math.cos(angle),
        w = Math.sin(angle);
      ns.push(normal([(r - end) / l, v, w]));
      lo.push([0, r * v, r * w]);
      hi.push([l, end * v, end * w]);
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n,
        u = ((i / n) * r * TAU) / finish.repeat,
        v = (((i + 1) / n) * r * TAU) / finish.repeat,
        t = l / finish.repeat;
      const uv = [
        [u, 0],
        [v, 0],
        [v, t],
        [u, t],
      ];
      frame.face([lo[i], lo[j], hi[j], hi[i]], finish, { uv, normals: [ns[i], ns[j], ns[j], ns[i]] });
    }
    if (caps) {
      frame.face(lo.reverse(), finish);
      frame.face(hi, finish);
    }
  }
  // Closed loop in the transverse plane, counter-clockwise in (y,z).
  extrusion(x0, x1, ring, finish, cap = finish) {
    const a = ring.map(([y, z]) => [x0, y, z]),
      b = ring.map(([y, z]) => [x1, y, z]);
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      this.face([a[i], a[j], b[j], b[i]], surfaceOrFace(finish, i));
    }
    if (cap) {
      this.face(a.reverse(), surfaceOrFace(cap, 0));
      this.face(b, surfaceOrFace(cap, 1));
    }
  }
}
export class Town {
  constructor(road, land) {
    this.road = road;
    this.land = land;
    this.batches = [];
  }
  batch(name, flags = {}) {
    const b = { name, flags, p: [], n: [], uv: [], ink: [], indices: [] };
    this.batches.push(b);
    return new Frame(b);
  }
  // Bake the repeated prop in isolation. Its axes stay local, so the
  // same buffers can be used in both the colour and shadow passes.
  repeat(name, sites, flags = {}) {
    if (!sites.length) throw Error('No locations for ' + name);
    const origin = [-320, 0, -800 - this.batches.length * 120];
    const poses = sites.map(({ F, U, R, o }) => {
      const matrix = [...F, ...U, ...R, ...o];
      if (!matrix.every(Number.isFinite)) throw Error('Invalid placement in ' + name);
      return matrix.map((v) => Math.round(v * 1e6) / 1e6);
    });
    return this.batch(name, { ...flags, repeat: { origin, poses } }).pivot(...origin);
  }
  // Put an object where the road is, with optional vertical construction.
  station(frame, s, d, h = 0, upright = true) {
    const a = this.road.at(s, d);
    const y = Math.atan2(a.fz, a.fx);
    return frame.pivot(a.px, a.h + h, a.pz, y, upright ? 0 : a.dy, upright ? 0 : a.bank);
  }
}
