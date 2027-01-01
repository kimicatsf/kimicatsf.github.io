import { G, clamp, randomStream, smooth, TAU } from '../core/math.mjs';
import { DT } from '../core/step.mjs';
import { ROLL_RADIUS as R } from '../core/tire.mjs';
import { boundary } from '../world/kerbside.mjs';
import { origin, soil } from './emission.mjs';

const { max, min, sqrt, exp, abs, floor } = Math;
const capacity = 4096;
const segments = 3;
const maxAge = 1.41;
const point = {};
// Free flight with linear drag c. The analytic trajectory keeps the path
// independent of both physics and display resolution, even during a seek.
export function flight(out, a, t) {
  const v = exp(-a.c * t);
  const d = (1 - v) / a.c;
  out.x = a.x + a.vx * d;
  out.y = a.y + a.vy * d - (G * (t - d)) / a.c;
  out.z = a.z + a.vz * d;
  out.vx = a.vx * v;
  out.vy = a.vy * v - G * d;
  out.vz = a.vz * v;
  return out;
}

function intercept(road, a, q, end) {
  const pad = a.radius * 0.78;
  let n = (q.nx * a.vx + q.ny * a.vy + q.nz * a.vz) / q.ny;
  const height = max(0, a.y - q.h - pad);
  let t = (n + sqrt(n * n + 2 * G * height)) / G;
  // Correct a tangent-plane estimate against the actual rutted ground.
  for (let i = 0; i < 6; i++) {
    t = clamp(t, 0.005, end);
    const r = flight(point, a, t);
    road.contact(r.x, r.z, a.s, q);
    const h = r.y - q.h - pad;
    if (abs(h) < 0.00165 || (h >= 0 && t >= end)) break;
    n = (q.nx * r.vx + q.ny * r.vy + q.nz * r.vz) / q.ny;
    if (i < 5) t += h / max(0.52, -n);
  }
  return t;
}

export function launch(p, road, contact, rest) {
  let a = p.arcs[0];
  const q = p.foot;
  q.h = contact.h;
  q.nx = contact.nx;
  q.ny = contact.ny;
  q.nz = contact.nz;
  a.s = contact.s;
  a.start = 0;
  p.count = 0;
  for (let j = 0; j < segments; j++) {
    a.radius = p.radius;
    a.c = p.drag;
    const duration = intercept(road, a, q, p.limit - a.start);
    a.end = a.start + duration;
    p.duration = a.end;
    p.count++;
    const n = point.vx * q.nx + point.vy * q.ny + point.vz * q.nz;
    const speed = -n * rest;
    if (j >= segments - 1 || speed < 0.279 || a.end > p.limit - 0.022 || q.d > q.right || q.d < -q.left)
      break;
    const b = p.arcs[j + 1];
    b.x = point.x;
    b.y = q.h + 0.78 * p.radius;
    b.z = point.z;
    const slide = p.hot ? 0.79 : 0.62;
    b.vx = (point.vx - n * q.nx) * slide + q.nx * speed;
    b.vy = (point.vy - n * q.ny) * slide + q.ny * speed;
    b.vz = (point.vz - n * q.nz) * slide + q.nz * speed;
    b.s = q.s;
    b.start = a.end;
    a = b;
  }
}

export function shingle() {
  return { arcs: [{}, {}, {}], foot: {} };
}

export class GravelSpray {
  constructor(road) {
    this.road = road;
    this.particles = [];
    this.patch = {};
    this.reset();
  }
  reset() {
    this.start = this.length = 0;
  }
  newGrain(t) {
    if (this.length >= capacity) {
      this.start = (this.start + 1) % capacity;
      this.length--;
    }
    const k = (this.start + this.length++) % capacity;
    const p = (this.particles[k] ??= shingle());
    p.start = t;
    return p;
  }
  impact(c, r, t) {
    const wall = c.wallHit;
    const edge = boundary(c.frame.s, wall);
    const abrade = edge.blocks ? 0 : wall ? c.scrape : 0;
    const energy = Math.max(0, c.hit - 2.74);
    if (!energy && abrade < 5) return;
    const amount = min(22, energy * 0.93 + max(0, abrade - 5.6) * 0.174);
    const x = c.hitX,
      z = c.hitZ;
    const surface = this.road.contact(x, z, c.frame.s, this.patch);
    const up = clamp(c.y - surface.h, 0.155, 0.706);
    const side = Math.sign(wall);
    const nx = c.hitNX ?? side * surface.fz,
      nz = c.hitNZ ?? -side * surface.fx;
    const count = floor(1.16 * amount + r());
    for (let i = 0; i < count; i++) {
      const hot = (!wall || (!edge.blocks && !edge.timber)) && r() < (edge.rails ? 0.88 : 0.489);
      const p = this.newGrain(t),
        a = p.arcs[0];
      p.hot = hot;
      // One or two thin painted chips break away on a large impulse.
      // The reel reuses each slot, so tread stones must clear this tag.
      p.flake = !hot && energy > 3.16 && r() < 0.36 ? 1 + (c.entry ?? 0) : 0;
      p.spin = (r() - 0.5) * 53;
      p.seed = r();
      p.limit = hot ? 0.126 + r() * 0.295 : 0.35 + r() * 0.6;
      p.radius = hot ? 0.0038 + r() * 0.0033 : 0.013 + r() * 0.019;
      if (p.flake) p.radius *= 1.46;
      p.drag = hot ? 2.87 : p.flake ? 1.84 : 0.629;
      const speed = 1.18 + min(19, energy) * 0.31;
      const carry = r() * 0.59 + 0.063;
      const reflect = (0.33 + r() * 0.94) * speed;
      a.x = x + nx * 0.063;
      a.y = surface.h + up * (0.65 + 0.48 * r());
      a.z = z + nz * 0.063;
      a.vx = c.vx * carry + (r() - 0.5) * speed + nx * reflect;
      a.vy = c.vy * carry + (r() - 0.36) * speed + 0.53;
      a.vz = c.vz * carry + (r() - 0.5) * speed + nz * reflect;
      launch(p, this.road, surface, 0.461);
    }
  }
  tread(c, w, r, t) {
    const loose = soil(w);
    const speed = max(c.speed, min(26, w.scrub));
    if (w.load < 160 || loose < 0.04 || speed < 1.61) return;
    const spray = loose * min(1.4, sqrt(w.load / 3137)) * smooth(1.6, 13, speed);
    const force = min(1, abs(R * w.spin) / 32);
    const measure =
      (w.front ? 0.72 : 1.65) * spray * (0.243 + force * 0.59 + 0.87 * smooth(1.83, 9.7, w.scrub));
    const count = floor(measure + r());
    const q = w.ground;
    for (let i = 0; i < count; i++) {
      const p = this.newGrain(t),
        a = p.arcs[0];
      origin(a, c, w);
      p.hot = false;
      p.flake = 0;
      p.limit = maxAge;
      p.radius = 0.008 + 0.017 * r() ** 2 + 0.008 * min(1, q.shoulder);
      p.seed = r();
      p.spin = (r() - 0.5) * 86;
      p.drag = 0.157 + 0.0033 / p.radius;
      const side = (r() - 0.5) * 0.219;
      const length = (0.057 + r() * 0.055) * Math.sign(w.u);
      a.x += w.right.x * side - w.forward.x * length;
      a.z += w.right.z * side - w.forward.z * length;
      a.y += w.right.y * side - w.forward.y * length + p.radius + 0.008;
      // The stone leaves the receding tread in world space. More wheel
      // speed at the same road speed makes a stronger rearward spray.
      const slip = clamp(w.u - R * w.spin, -22, 18);
      const along = slip * (0.32 + r() * 0.59) + w.u * (0.024 + 0.171 * r());
      const cross = w.v * 0.75 + (0.43 + r() * 2.95) * w.side * (0.42 + force) + 1.62 * (r() - 0.5);
      const up = 0.42 + min(4.8, (force + 0.042 * w.scrub) * (0.55 + 3.11 * r() ** 1.48));
      a.vx = along * w.forward.x + cross * w.right.x + up * q.nx;
      a.vy = along * w.forward.y + cross * w.right.y + up * q.ny;
      a.vz = along * w.forward.z + cross * w.right.z + up * q.nz;
      launch(p, this.road, q, 0.28 + r() * 0.24);
    }
  }
  step(race) {
    const t = race.ticks * DT;
    while (this.length && t - this.particles[this.start].start > maxAge) {
      this.start = (this.start + 1) % capacity;
      this.length--;
    }
    for (let i = 0; i < race.pack.length; i++) {
      const c = race.pack[i];
      if (c.ghost || c.staged) continue;
      const struck = c.hit > 2.74 || c.scrape > 5;
      const w = c.wheels[(race.ticks + i) & 3];
      const other = c.wheels[(race.ticks + i + 2) & 3];
      if (!struck && w.ground.gravel + w.ground.shoulder + other.ground.gravel + other.ground.shoulder < 0.01)
        continue;
      const r = randomStream(Math.imul(0x41451, race.ticks) + i * 971 + 387);
      if (struck) this.impact(c, r, t);
      // Two tires per tick, stagger across the vehicle.
      this.tread(c, w, r, t);
      this.tread(c, other, r, t);
    }
  }
  sample(t, draw) {
    for (let j = 0; j < this.length; j++) {
      const p = this.particles[(this.start + j) % capacity],
        age = t - p.start;
      if (age < 0 || age >= p.duration) continue;
      const a = p.arcs[age < p.arcs[0].end ? 0 : age < p.arcs[1].end ? 1 : 2];
      const size = p.radius * smooth(p.duration, max(0, p.duration - 0.096), age);
      draw(flight(point, a, age - a.start), p, age, size, TAU * p.seed + age * p.spin);
    }
  }
}
