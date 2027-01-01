import { clamp, mix, randomStream, sat, smooth } from '../core/math.mjs';
import { RATE } from '../core/step.mjs';
import { ROLL_RADIUS as R } from '../core/tire.mjs';

// This is downstream from the tire model. Generate on the simulation clock
// even between video frames. The event itself is enough to recreate all of
// its motion, including after an unrelated replay seek.
const { max, min, exp, sqrt } = Math;
export const life = 2.64;
const frequency = RATE / 4;
const capacity = Math.ceil(7 * 4 * frequency * life) + 28;

export function soil(w) {
  const g = w.ground;
  return min(1.12, g.gravel * (1 - 0.57 * (w.swept || 0)) + 0.94 * g.shoulder);
}

export function rubber(w) {
  return (
    (1 - max(w.ground.gravel, w.ground.shoulder)) * smooth(5.35, 12.7, w.scrub) * smooth(11700, 35600, w.heat)
  );
}

export function origin(out, c, w) {
  out.x = w.hub.x - R * c.U.x;
  out.y = w.ground.h;
  out.z = w.hub.z - R * c.U.z;
}

export class Eddies {
  constructor() {
    this.list = [];
    this.active = [];
    this.field = [];
    this.reset();
  }
  reset() {
    this.start = this.length = 0;
    this.active.length = this.field.length = 0;
  }
  step(race) {
    const t = race.ticks / RATE;
    let i = this.start,
      n = this.length;
    while (n && t - this.list[i].start > life) {
      i = (i + 1) % capacity;
      n--;
    }
    this.start = i;
    for (let id = 0; id < race.pack.length; id++) {
      const c = race.pack[id];
      if (c.staged || c.ghost) continue;
      const j = (race.ticks + id) & 3;
      const w = c.wheels[j];
      if (w.load < 70) continue;
      const loose = soil(w);
      const hot = rubber(w);
      const speed = max(c.speed, min(27, w.scrub));
      const weight = sqrt(min(1.65, w.load / 3130));
      const grit =
        loose *
        smooth(1.4, 9.1, speed) *
        (0.48 + 0.61 * smooth(4.4, 40, speed) + 0.62 * smooth(1.3, 9, w.scrub));
      const burn = hot * 1.35;
      if ((burn + grit) * weight < 0.013) continue;

      const rng = randomStream(Math.imul(0x66b5, race.ticks) + 5191 * id + 191);
      const k = (i + n++) % capacity;
      const e = (this.list[k] ??= {});
      origin(e, c, w);
      e.id = id;
      e.start = t;
      e.layer = 16 * Math.floor(rng() * 4);
      e.smoke = burn / (grit + burn);
      e.angle = (rng() - 0.5) * 2.82;
      e.roll = (rng() - 0.5) * 1.53 - 0.44 * w.side;
      const spray = sat(0.025 * speed + 0.035 * w.scrub);
      const out = w.side * (rng() * 0.175 + 0.042);
      e.x += w.right.x * out;
      e.z += w.right.z * out;
      e.y += 0.078 + rng() * 0.047;
      const pulse = Math.sin(t * 12.7 + id * 3.059) + 0.69 * Math.sin(t * 6.7 - id + w.side * 1.682);
      const climb = (w.front ? 0.61 : 1) * (0.39 + rng() * 0.91) * (1 + 0.344 * pulse);
      e.duration = life * (0.64 + 0.36 * rng());
      e.scale = (0.52 + spray * 0.57) * (0.73 + 0.45 * rng());
      e.density =
        weight * (grit + burn) * (w.front ? 0.47 : 1.08) * (0.54 + 0.96 * rng()) * (1 + 0.27 * pulse);
      // Fraction of the tread velocity retained by the thrown sediment.
      // Wake entrainment initially pulls the cloud along with the car.
      const slip = clamp(R * w.spin - w.u, -14, 19);
      const drag = 0.27 + 0.33 * rng();
      const u = w.u * drag - slip * 0.43;
      const v = w.v * 0.74 + w.side * spray * (1.14 + 4.4 * rng());
      e.vx = w.forward.x * u + w.right.x * v;
      e.vy = w.forward.y * u + w.right.y * v + spray * (0.67 + 1.31 * rng());
      e.vz = w.forward.z * u + w.right.z * v;
      e.travel = 0.13 + rng() * 0.15;
      e.lift = (0.23 + 0.92 * spray) * climb + e.smoke * 0.75;
      // The fine dust feels the same sheltered wind as its axle, slower
      // near the ground. Unresolved turbulence spreads each plume.
      const air = w.front ? c.air.front : c.air.rear;
      e.wx = air.x * 0.446 + (rng() - 0.5) * 1.4;
      e.wz = air.z * 0.446 + (rng() - 0.5) * 1.23;
    }
    this.length = n;
  }
  // Eddies expand, roll, then disperse in the ambient flow. Projected
  // density goes down as the diameter grows. Keep particles in world space.
  develop(t) {
    const field = this.field;
    field.length = 0;
    for (let j = 0; j < this.length; j++) {
      const p = this.list[(this.start + j) % capacity];
      const age = t - p.start;
      if (age < 0 || age >= p.duration) continue;
      const f = age / p.duration;
      const coast = p.travel * (1 - exp(-age / p.travel));
      const blow = age - coast;
      const size = 0.69 + p.scale * (3.42 * (1 - exp(-age * 4.8)) + age * 2.69);
      const fade = smooth(0.0, 0.034, age) * smooth(1, 0.56, f);
      const concentration = 1.18 / (1 + 0.317 * size + 0.067 * size * size);
      const density = p.density * fade * concentration;
      if (density < 0.0012) continue;
      p.cx = p.x + p.vx * coast + p.wx * blow;
      p.cy = p.y + p.vy * coast + p.lift * age;
      p.cz = p.z + p.vz * coast + p.wz * blow;
      p.radius = size;
      p.turn = p.angle + p.roll * (coast + age * 0.29);
      p.mass = density;
      p.cell = p.layer + 14.999 * sqrt(f);
      field.push(p);
    }
    return field;
  }
  project(view, following, detail = 1) {
    const active = this.active;
    active.length = 0;
    const m = view.camera.matrixWorldInverse.elements;
    const range = 221 * detail;
    for (const p of this.field) {
      const { cx: x, cy: y, cz: z, radius: size } = p;
      const depth = -(m[2] * x + m[6] * y + m[10] * z + m[14]);
      if (depth > range || depth < 0.025 || !view.sees(x, y, z, size * 0.49)) continue;
      const near = smooth(0.08, 0.55 + size * 0.31, depth);
      const attenuation = following
        ? p.id
          ? 0.293 + 0.341 * smooth(9, 46, depth)
          : mix(0.67, 1, smooth(3, 10, depth))
        : 1;
      p.depth = depth;
      p.strength = p.mass * near * attenuation * smooth(range, 0.68 * range, depth);
      if (p.strength > 0.0012) active.push(p);
    }
    active.sort(backToFront);
    return active;
  }
}
function backToFront(a, b) {
  return b.depth - a.depth;
}
