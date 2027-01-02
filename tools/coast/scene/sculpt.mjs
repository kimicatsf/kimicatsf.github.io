// Studio-only modelling tool. Blend analytic volumes, extract a single
// shared surface per cell, then simplify with the gradient as an attribute.
// Input coordinates are in the same local forward/up/right frame as the kit.
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { normal, sub, length, dot, add, mul, lerp } from './kit.mjs';
import { clamp } from '../../../coast/core/math.mjs';

await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);

function blend(a, b, r) {
  if (r <= 0) return Math.min(a, b);
  const h = Math.max(0, r - Math.abs(a - b));
  return Math.min(a, b) - (h * h * 0.25) / r;
}
const axes = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
export class Clay {
  constructor(lo, hi, resolution) {
    this.low = lo;
    this.span = resolution;
    this.size = lo.map((v, i) => Math.ceil((hi[i] - v) / resolution) + 1);
    this.field = new Float32Array(this.size[0] * this.size[1] * this.size[2]).fill(1.711);
    this.ops = 0;
  }
  apply(lo, hi, distance, r, subtract = false) {
    const { size, span, low, field } = this;
    const a = lo.map((v, j) => Math.max(0, Math.floor((v - low[j] - r) / span) - 3));
    const b = hi.map((v, j) => Math.min(size[j], Math.ceil((v - low[j] + r) / span) + 4));
    for (let k = a[2]; k < b[2]; k++) {
      const z = low[2] + span * k;
      for (let j = a[1]; j < b[1]; j++) {
        const y = low[1] + span * j,
          t = (j + k * size[1]) * size[0];
        for (let i = a[0]; i < b[0]; i++) {
          const x = low[0] + span * i;
          const value = distance(x, y, z),
            p = i + t;
          field[p] = subtract ? -blend(-field[p], value, r) : blend(field[p], value, r);
        }
      }
    }
    this.ops++;
    return this;
  }
  bulb(centre, radii, smooth = 0, { cut = false, basis = axes } = {}) {
    const [a, b, c] = radii;
    const [u, v, w] = basis;
    const [x, y, z] = centre;
    const extent = axes.map((_, i) => Math.hypot(a * u[i], b * v[i], c * w[i]));
    const f = (i, j, k) => {
      i -= x;
      j -= y;
      k -= z;
      const s = (u[0] * i + u[1] * j + u[2] * k) / a,
        t = (v[0] * i + v[1] * j + v[2] * k) / b,
        r = (w[0] * i + w[1] * j + w[2] * k) / c;
      const value = s * s + t * t + r * r;
      const den = (s * s) / (a * a) + (t * t) / (b * b) + (r * r) / (c * c);
      return value < 1e-12 ? -Math.min(a, b, c) : (value - Math.sqrt(value)) / Math.sqrt(den);
    };
    const extra = mul(extent, 1.03);
    return this.apply(sub(centre, extra), add(centre, extra), f, smooth, cut);
  }
  cable(path, r = 0.01, cut = false) {
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i],
        u = sub(b, a),
        l = length(u);
      const r0 = a[3],
        r1 = b[3],
        delta = (r1 - r0) / l;
      const axis = mul(u, 1 / l);
      const v = Math.sqrt(Math.max(0.001, 1 - delta * delta));
      if (l < 1e-6) throw Error('Coincident curve controls');
      const f = (x, y, z) => {
        x -= a[0];
        y -= a[1];
        z -= a[2];
        const h = axis[0] * x + axis[1] * y + axis[2] * z;
        const radial = Math.sqrt(Math.max(0, x * x + y * y + z * z - h * h));
        const along = h + (radial * delta) / v;
        if (along < 0) return Math.sqrt(radial * radial + h * h) - r0;
        if (along > l) return Math.sqrt(radial * radial + (h - l) * (h - l)) - r1;
        return radial * v - r0 - h * delta;
      };
      this.apply(
        axes.map((_, j) => Math.min(a[j] - r0, b[j] - r1)),
        axes.map((_, j) => Math.max(a[j] + r0, b[j] + r1)),
        f,
        r,
        cut,
      );
    }
    return this;
  }
  // Interpolate the first zero in the viewing direction to seat
  // enamel and metal details right on the surface.
  front(y, z) {
    const { size, span, low, field } = this;
    const u = (y - low[1]) / span,
      v = (z - low[2]) / span,
      j = Math.floor(u),
      k = Math.floor(v);
    if (j < 0 || j >= size[1] - 1 || k < 0 || k >= size[2] - 1) throw Error('Point outside volume');
    const a = u - j,
      b = v - k;
    const row = size[0],
      plane = row * size[1],
      start = j * row + k * plane;
    let last = 0;
    for (let i = 0; i < row; i++) {
      const r = start + i;
      const t =
        (1 - b) * ((1 - a) * field[r] + a * field[r + row]) +
        b * ((1 - a) * field[r + plane] + a * field[r + plane + row]);
      if (t < 0) return low[0] + (i - 1 + last / (last - t)) * span;
      last = t;
    }
    throw Error('Point missed surface');
  }
  // Each crossing owns one quad in the dual mesh. This avoids a separate
  // vertex for every intersection of the trilinear field with a cell edge.
  extract() {
    const { size, span, low, field } = this;
    const [nx, ny, nz] = size;
    const strides = [1, nx, nx * ny];
    const corners = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * (ny + 1), nx * (ny + 1) + 1];
    const edges = [];
    for (let d = 0; d < 3; d++)
      for (let q = 0; q < 8; q++) if (!(q & (1 << d))) edges.push([d, q, q + (1 << d)]);
    const positions = [],
      normals = [],
      indices = [];
    const cell = new Int32Array(field.length).fill(-1);
    const vals = new Float64Array(8),
      v = [0, 0, 0],
      g = [0, 0, 0];
    for (let z = 0; z < nz - 1; z++)
      for (let y = 0; y < ny - 1; y++)
        for (let x = 0; x < nx - 1; x++) {
          const i = x + y * nx + z * nx * ny;
          let mask = 0;
          for (let q = 0; q < 8; q++) {
            const a = field[i + corners[q]];
            vals[q] = a;
            if (a < 0) mask |= 1 << q;
          }
          if (!mask || mask === 255) continue;
          if (!x || !y || !z || x === nx - 2 || y === ny - 2 || z === nz - 2)
            throw Error(
              'Sculpt outside clay volume near ' + [low[0] + span * x, low[1] + span * y, low[2] + span * z],
            );
          v.fill(0);
          g.fill(0);
          let count = 0;
          for (const [d, a, b] of edges) {
            g[d] += vals[b] - vals[a];
            if (vals[a] < 0 === vals[b] < 0) continue;
            v[0] += a & 1;
            v[1] += (a >> 1) & 1;
            v[2] += (a >> 2) & 1;
            v[d] += vals[a] / (vals[a] - vals[b]);
            count++;
          }
          const q = (cell[i] = positions.length / 3);
          positions.push(
            low[0] + span * (x + v[0] / count),
            low[1] + span * (y + v[1] / count),
            low[2] + span * (z + v[2] / count),
          );
          if (dot(g, g) < 1e-24) throw Error('No surface gradient');
          normals.push(...normal(g));
          for (let d = 0; d < 3; d++) {
            if (vals[0] < 0 === vals[1 << d] < 0) continue;
            const a = strides[(d + 1) % 3],
              b = strides[(d + 2) % 3];
            const w = cell[i - a],
              r = cell[i - a - b],
              t = cell[i - b];
            if (w < 0 || r < 0 || t < 0) throw Error('Invalid contour');
            if (vals[0] < 0) indices.push(q, w, r, q, r, t);
            else indices.push(q, t, r, q, r, w);
          }
        }
    return {
      positions: Float32Array.from(positions),
      normals: Float32Array.from(normals),
      indices: Uint32Array.from(indices),
    };
  }
  render(p, finish, target, error = 0.006, w = 0.013) {
    const { positions, normals, indices } = this.extract();
    const [tris] = MeshoptSimplifier.simplifyWithAttributes(
      indices,
      positions,
      3,
      normals,
      3,
      [w, w, w],
      null,
      3 * target,
      error,
      ['RegularizeLight'],
    );
    const [remap, n] = MeshoptEncoder.reorderMesh(tris, true, true);
    const source = new Uint32Array(n);
    for (let i = 0; i < remap.length; i++) if (remap[i] < n) source[remap[i]] = i;
    const batch = p.data,
      start = batch.p.length / 3;
    for (const j of source) {
      const i = 3 * j;
      const x = positions[i],
        y = positions[i + 1],
        z = positions[i + 2];
      const axis = [normals[i], normals[i + 1], normals[i + 2]];
      const surface = typeof finish === 'function' ? finish(x, y, z, axis) : finish;
      batch.p.push(...p.pos(x, y, z));
      batch.n.push(...normal(p.vec(...axis)));
      batch.uv.push((x + 0.47 * z) / surface.repeat, (y + 0.18 * x - 0.27 * z) / surface.repeat);
      batch.ink.push(...surface.surface, 255);
    }
    for (const i of tris) batch.indices.push(start + i);
    return tris.length / 3;
  }
}

export function stroke(p, anchors, r, finish, { segments = 8, closed = false, steps = 4 } = {}) {
  // Catmull-Rom centre line with a parallel-transport ring. A welded
  // seam between the spans keeps small bits of jewellery round.
  const a = anchors;
  const get = (i) => a[closed ? (i + a.length) % a.length : clamp(i, 0, a.length - 1)];
  const knots = [];
  for (let i = 0; i < a.length - (closed ? 0 : 1); i++) {
    const [u, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const l = lerp(b, c, t * t * (3 - 2 * t));
      const j = mul(sub(c, u), 0.5 * t * (1 - t) * (1 - t)),
        q = mul(sub(d, b), 0.5 * t * t * (t - 1));
      knots.push(add(l, add(j, q)));
    }
  }
  if (!closed) knots.push(a.at(-1));
  const at = (i) => knots[closed ? (i + knots.length) % knots.length : clamp(i, 0, knots.length - 1)];
  const rings = [];
  let a0;
  for (let i = 0; i < knots.length; i++) {
    const centre = knots[i],
      tangent = normal(sub(at(i + 1), at(i - 1)));
    const start =
      a0 || axes.reduce((q, v) => (Math.abs(dot(v, tangent)) < Math.abs(dot(q, tangent)) ? v : q));
    const x = normal(sub(start, mul(tangent, dot(start, tangent))));
    a0 = x;
    const y = [
      tangent[1] * x[2] - tangent[2] * x[1],
      tangent[2] * x[0] - tangent[0] * x[2],
      tangent[0] * x[1] - tangent[1] * x[0],
    ];
    const rad = typeof r === 'function' ? r(i / (knots.length - 1)) : r;
    const ring = [];
    for (let j = 0; j < segments; j++) {
      const t = (2 * Math.PI * j) / segments;
      const n = add(mul(x, Math.cos(t)), mul(y, Math.sin(t)));
      ring.push([add(centre, mul(n, rad)), n]);
    }
    rings.push(ring);
  }
  for (let k = 0; k < rings.length - (closed ? 0 : 1); k++) {
    const a = rings[k],
      b = rings[(k + 1) % rings.length];
    for (let j = 0; j < segments; j++) {
      const m = (j + 1) % segments;
      const patch = [a[j], a[m], b[m], b[j]];
      p.face(
        patch.map((e) => e[0]),
        typeof finish === 'function' ? finish((k + 0.5) / (rings.length - (closed ? 0 : 1))) : finish,
        { normals: patch.map((e) => e[1]) },
      );
    }
  }
}
