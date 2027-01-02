import { Vector3, CatmullRomCurve3 } from 'three';
import { clamp, mix, randomStream, sat, TAU } from '../../../coast/core/math.mjs';

export const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
export const up = V(0, 1, 0);
export const at = (o, a, d, y = 0) => V(o.x + d * Math.cos(a), o.y + y, o.z + d * Math.sin(a));
export const dir = (a, pitch = 0) =>
  V(Math.cos(a) * Math.cos(pitch), Math.sin(pitch), Math.sin(a) * Math.cos(pitch));
export const lerp = (a, b, t) => a.clone().lerp(b, t);
export const yaw = (a, b) => Math.atan2(b.z - a.z, b.x - a.x);
const rgb = (color, shade) =>
  [color >> 16, (color >> 8) & 255, color & 255].map((c) => Math.round(clamp(c * shade, 0, 255)));
const byte = (x) => Math.round(sat(x) * 255);

class Canopy {
  constructor(name, lod) {
    this.name = name;
    this.flags = { lod, blocks: [] };
    this.p = [];
    this.uv = [];
    this.n = [];
    this.ink = [];
    this.indices = [];
  }
  v(q, n, x, y, layer, tint, shade, w, anchor = 0.5) {
    const i = this.p.length / 3;
    this.p.push(q.x, q.y, q.z);
    this.n.push(n.x, n.y, n.z);
    this.uv.push(x, y);
    this.ink.push(...rgb(tint, shade), layer, byte(w), byte(anchor), 0, 0, 255);
    return i;
  }
  face(a, b, c, d) {
    this.indices.push(a, b, c, b, d, c);
  }
}

// A specimen carries a single network of limbs. Both mesh densities and
// the eight long-range views are made from the same joint positions.
export class Tree {
  constructor(name, seed, { bark = 0, wood = 0x715d50, leaves = 0x526135, letter = 0, scale = 1 } = {}) {
    this.name = name;
    this.bark = bark;
    this.scale = scale;
    this.letter = letter;
    this.wood = wood;
    this.leaves = leaves;
    this.rng = randomStream(seed);
    this.stems = [];
    this.cards = [];
    this.range = (a, b) => mix(a, b, this.rng());
  }
  limb(
    path,
    {
      tint = this.wood,
      layer = this.bark,
      sides = 7,
      skip = 0,
      flare = 0.122,
      twist = 0.148,
      rough = 0.05,
      scale = 1,
      shade = 1,
    } = {},
  ) {
    const line = path.map((c) => (Array.isArray(c) && c.length === 4 ? V(...c) : c[0]));
    const width = path.map((c) => c[c.length - 1]);
    const phase = this.rng() * TAU;
    this.stems.push({ line, width, tint, layer, sides, skip, flare, twist, rough, phase, scale, shade });
    return line;
  }
  // Form a crooked, tapered branch to a chosen scaffold point.
  reach(a, b, r0, r1, joints, warp, options = {}) {
    const angle = yaw(a, b),
      p = [[a, r0]];
    for (let j = 1; j < joints; j++) {
      const t = j / joints,
        w = warp * Math.pow(Math.sin(Math.PI * t), 0.68);
      const q = lerp(a, b, t);
      q.x += this.range(-w, w) - Math.cos(angle) * 0.24 * w;
      q.z += this.range(-w, w) - Math.sin(angle) * 0.24 * w;
      q.y += this.range(-0.87, 0.8) * w;
      p.push([q, mix(r0, r1, t) * this.range(0.883, 1.133)]);
    }
    p.push([b, r1]);
    return this.limb(p, options);
  }
  fork(o, a, pitch, length, radius, level = 1, tint = 0x927f6d) {
    const R = this.range;
    const end = o.clone().addScaledVector(dir(a, pitch), length);
    const p = this.reach(o, end, radius, radius * 0.23, level ? 5 : 3, length * 0.136, {
      tint,
      sides: level ? 5 : 3,
      skip: level ? 1 : 2,
      shade: R(0.86, 1.23),
    });
    if (level) {
      for (let i = 1; i <= 3; i++) {
        const s = i % 2 ? 1 : -1;
        this.fork(
          p[i + 1],
          a + R(0.44, 1.46) * s,
          pitch + R(-0.47, 0.71),
          length * R(0.22, 0.64),
          radius * 0.48,
          level - 1,
          tint,
        );
      }
    } else {
      for (let j = 1; j <= 2; j++)
        this.spray(p[j], a + R(-1.51, 1.51), R(-0.1, 1.16), R(0.55, 1.54), {
          tile: 2,
          tint,
          roll: R(-1.57, 1.57),
          skip: 2,
          bend: 0.077,
          shade: R(0.77, 1.18),
        });
    }
  }
  roots(width, n, dist = 2.31) {
    const R = this.range;
    for (let i = 0; i < n; i++) {
      const a = (TAU * (i + R(-0.31, 0.31))) / n;
      const r = R(0.32, 0.71) * width;
      const o = V();
      const p = [
        [at(o, a, width * 0.43, R(0.59, 1.41) * width), r * 1.16],
        [at(o, a, width * 0.881, 0.21 * width), r * 0.85],
        [at(o, a + R(-0.17, 0.17), width * R(1.5, 1.8), -0.078), r * 0.618],
        [at(o, a + R(-0.18, 0.18), dist * R(0.87, 1.33), -0.354), r * 0.39],
        [at(o, a, dist * R(1.41, 1.83), -0.98), 0.018],
      ];
      this.limb(p, { sides: 7, skip: 2, shade: R(0.82, 1.12) });
    }
  }
  // Ribbon control. The central axis grows from o, rolls around its axis,
  // and curves down under load. Envelope normals replace flat card lighting.
  spray(
    o,
    a,
    pitch,
    length,
    {
      tile = this.letter,
      tint = this.leaves,
      shade = 1,
      aspect = 1,
      roll = 0,
      bend = 0,
      skip = 0,
      bias = 0.28,
      steps = 1,
      twist = 0,
      vertical = 0.85,
      flex = 1,
    } = {},
  ) {
    this.cards.push({
      o,
      a,
      pitch,
      length,
      tile,
      tint,
      shade,
      aspect,
      roll,
      bend,
      skip,
      bias,
      steps,
      twist,
      vertical,
      flex,
    });
  }
  mesh(lod = 0) {
    const m = new Canopy(this.name, lod);
    for (const limb of this.stems) {
      const { tint, layer, sides, skip, flare, twist, rough, phase, scale, shade } = limb;
      let { line, width } = limb;
      if (lod && skip > 1) continue;
      // Smooth the main stem and the large boughs. A centripetal spline
      // keeps tight forks from looping through the parent's bark.
      const refine = !lod && width[0] > 0.091 && sides >= 5 && layer !== 2;
      if (refine) {
        line = new CatmullRomCurve3(line).getPoints((line.length - 1) * 2);
        width = width.flatMap((r, i) => (i === width.length - 1 ? [r] : [r, 0.5 * (r + width[i + 1])]));
      }
      const sidesHere = lod ? Math.max(3, Math.floor(sides * 0.48)) : sides;
      const n = line.length;
      let j0 = 0,
        v = phase,
        ref = null;
      const ratio = Math.max(1, Math.round((Math.PI * 2 * width[0]) / (2.73 * scale)));
      const freq = TAU / sidesHere;
      const scaleY = this.scale * scale * (width[0] < 0.175 ? 0.57 : 1);
      let previous = 0;
      const startRow = m.p.length / 3;
      for (let j = 0; j < n; j++) {
        if (lod && j > 0 && j < n - 1 && j % 2 !== 0) continue;
        const pt = line[j],
          dj = lod ? 2 : 1;
        const first = Math.max(0, j - dj),
          last = Math.min(n - 1, j + dj);
        const vector = line[last].clone().sub(line[first]);
        const slope = (width[first] - width[last]) / Math.max(0.01, vector.length());
        const axis = vector.normalize();
        if (!ref) ref = Math.abs(axis.y) > 0.86 ? V(1) : up.clone();
        const basis = ref.clone().addScaledVector(axis, -axis.dot(ref)).normalize();
        const next = V().crossVectors(axis, basis);
        ref = basis;
        const start = m.p.length / 3;
        const radius = j === n - 1 && width[j] < 0.089 && layer !== 2 ? 0.008 : width[j];
        if (j) v += pt.distanceTo(line[previous]) / scaleY;
        for (let i = 0; i <= sidesHere; i++) {
          const fraction = i / sidesHere;
          const t = phase + freq * i + twist * j * (refine ? 0.48 : 1);
          const ripples = Math.sin(3 * t + 0.38 * j) * 0.64 + Math.cos(7 * t - 0.39 * j) * 0.389;
          const variation = 1 + flare * ripples + rough * Math.cos(5 * t - phase);
          const radial = V().addScaledVector(basis, Math.cos(t)).addScaledVector(next, Math.sin(t));
          const q = pt.clone().addScaledVector(radial, radius * variation);
          const normal = radial.addScaledVector(axis, slope).normalize();
          const s = shade * (0.94 + 0.052 * ripples + 0.041 * Math.cos(t + phase));
          const k = m.v(q, normal, ratio * fraction, v, layer, tint, s, 0.039 * clamp(1 - radius * 2, 0, 1));
          if (i && j) m.face(j0 + i - 1, j0 + i, k - 1, k);
        }
        j0 = start;
        previous = j;
      }
      const rows = (m.p.length / 3 - startRow) / (sidesHere + 1);
      m.flags.blocks.push((skip > 1 ? -1 : 1) * (rows * 32 + sidesHere + 1));
    }
    for (const leaf of this.cards) {
      const {
        o,
        a,
        pitch,
        length,
        tile,
        tint,
        shade,
        aspect,
        roll,
        bend,
        skip,
        bias,
        steps,
        twist,
        vertical,
        flex,
      } = leaf;
      if (lod && skip > 1) continue;
      const rows = lod ? Math.max(1, Math.ceil(steps * 0.37)) : steps;
      const factor = lod ? (skip ? 1.18 : 1.028) : 1;
      const width = length * aspect * factor;
      const len = length * (lod ? Math.sqrt(factor) : 1);
      m.flags.blocks.push((skip > 1 ? -1 : 1) * ((rows + 1) * 32 + 2));
      let center = o.clone();
      for (let j = 0; j <= rows; j++) {
        const t = j / rows;
        const ang = pitch - bend * t;
        const forward = dir(a, ang);
        const side = dir(a + Math.PI / 2).applyAxisAngle(forward, roll + twist * t);
        if (j) center.addScaledVector(dir(a, pitch - bend * (t - 0.5 / rows)), len / rows);
        for (let k = 0; k < 2; k++) {
          const sign = 2 * k - 1;
          const q = center.clone().addScaledVector(side, sign * 0.5 * width);
          if (tile < 2) q.y = o.y + (q.y - o.y) * 0.706;
          const n = dir(a, 0)
            .multiplyScalar(0.23 + t * 0.59)
            .addScaledVector(up, bias + (t - 0.38) * vertical)
            .addScaledVector(side, 0.61 * sign)
            .normalize();
          const light = shade * (0.81 + 0.21 * t);
          const i = m.v(q, n, k, t, 4 + tile, tint, light, flex * (0.047 + 0.65 * t * t), t);
          if (k && j) m.face(i - 3, i - 2, i - 1, i);
        }
      }
    }
    return m;
  }
}
