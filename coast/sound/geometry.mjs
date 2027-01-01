import { PORTALS, RADIUS, SPRING, RISE } from '../core/bore.mjs';
import { clamp, mix, smooth, sat } from '../core/math.mjs';
import { RATE } from '../core/step.mjs';
const { sqrt, max, min, round } = Math;
export const SOUND_SPEED = 343;
const slots = 128,
  mask = slots - 1,
  width = 9;
const inBore = (s) => s >= PORTALS[0] && s <= PORTALS[1];
export const distance = (a, b) => sqrt((b.x - a.x) ** 2 + (b.y - a.y) ** 2 + (b.z - a.z) ** 2);
export function panFor(m, x, y, z, d) {
  return clamp(((x - m.x) * m.rx + (y - m.y) * m.ry + (z - m.z) * m.rz) / max(0.31, d), -1, 1);
}

// Store actual motion, including deceleration, rather than extrapolating
// today's velocity backwards through a collision. One second is longer
// than the direct delay of the most distant audible vehicle.
class Trail {
  constructor() {
    this.states = new Float64Array(width * slots);
    this.clear();
  }
  clear() {
    this.steps = 0;
    this.head = 0;
    this.tick = -Infinity;
  }
  add(c, tick) {
    if (tick === this.tick) return;
    if (tick !== this.tick + 1 || c.ghost !== this.ghost) this.steps = 0;
    this.ghost = c.ghost;
    this.tick = tick;
    this.steps = min(slots, this.steps + 1);
    this.head = (this.head + 1) & mask;
    let i = this.head * width;
    const h = this.states;
    h[i++] = c.x;
    h[i++] = c.y;
    h[i++] = c.z;
    h[i++] = c.vx;
    h[i++] = c.vy;
    h[i++] = c.vz;
    h[i++] = c.F.x;
    h[i++] = c.F.z;
    h[i++] = c.frame.s;
  }
  at(t) {
    const i = min(t * RATE, this.steps - 1);
    // On a flying start only, extend the oldest available state.
    // Holding its position would contradict its measured velocity and
    // bend the pitch for the first few tenths after a camera cut.
    const lead = t - i / RATE;
    const j = i | 0;
    const x = (this.head - j) & mask,
      y = (x - 1) & mask;
    const a = x * width,
      b = y * width,
      frac = i - j,
      h = this.states;
    this.x = mix(h[a], h[b], frac);
    this.y = mix(h[a + 1], h[b + 1], frac);
    this.z = mix(h[a + 2], h[b + 2], frac);
    this.vx = mix(h[a + 3], h[b + 3], frac);
    this.vy = mix(h[a + 4], h[b + 4], frac);
    this.vz = mix(h[a + 5], h[b + 5], frac);
    this.x -= lead * this.vx;
    this.y -= lead * this.vy;
    this.z -= lead * this.vz;
    this.fx = mix(h[a + 6], h[b + 6], frac);
    this.fz = mix(h[a + 7], h[b + 7], frac);
    this.s = h[frac < 0.5 ? a + 8 : b + 8];
    return this;
  }
}
export class Microphone {
  constructor() {
    this.x = this.y = this.z = this.vx = this.vy = this.vz = 0;
    this.foot = {};
    this.slice = {};
    this.rx = 1;
    this.ry = this.rz = 0;
    this.serial = 0;
  }
  set(race, view) {
    const c = race.player,
      cam = view.camera;
    const external = !!view.external && !!cam;
    // Hear the other drivers from the cockpit even in chase. A change
    // between chase and bonnet must not pitch bend the whole field.
    const p = external ? cam.position : c;
    const tick = view.tick ?? race.ticks;
    const seconds = (tick - this.tick) / RATE;
    const velocity = view.cameraVelocity;
    const jump =
      external !== this.external ||
      view.cut !== this.angle ||
      !(seconds >= 0 && seconds < 0.19) ||
      (external && distance(this, p) > max(3.1, 116 * seconds));
    if (jump) this.serial++;
    if (!external) {
      this.vx = c.vx;
      this.vy = c.vy;
      this.vz = c.vz;
    } else if (velocity) {
      this.vx = velocity.x;
      this.vy = velocity.y;
      this.vz = velocity.z;
    } else if (jump) {
      this.vx = this.vy = this.vz = 0;
    } else if (seconds > 0) {
      this.vx = (p.x - this.x) / seconds;
      this.vy = (p.y - this.y) / seconds;
      this.vz = (p.z - this.z) / seconds;
    }
    this.tick = tick;
    this.external = external;
    this.road = race.road;
    this.angle = view.cut;
    this.x = p.x;
    this.y = p.y + (external ? 0 : 0.52);
    this.z = p.z;
    const m = cam?.matrixWorld?.elements,
      axis = cam?.right ?? c.R;
    this.rx = m?.[0] ?? axis.x;
    this.ry = m?.[1] ?? axis.y;
    this.rz = m?.[2] ?? axis.z;
    if (external) {
      const hint = jump ? undefined : this.foot.s;
      race.road.project(this.x, this.z, hint, this.foot);
      this.frame = this.foot;
      const inside =
        inBore(this.foot.s) && Math.abs(this.foot.d) < RADIUS && this.y < this.foot.y + SPRING + RISE;
      this.inTunnel = view.tunnel ?? inside;
    } else {
      this.frame = c.frame;
      this.inTunnel = inBore(c.frame.s);
    }
    return this;
  }
}

function shade(m, s, d, terrain) {
  const bore = m.inTunnel || inBore(s.s);
  if ((!terrain && !bore) || d < 19) return 0;
  const count = min(22, round(d / 5));
  let occlusion = 0;
  // Sample a vertical slice of the relief along the path. A rise above
  // the ray first removes high frequencies and attenuates the direct wave.
  for (let i = 1; i < count; i++) {
    const t = i / count;
    const x = mix(m.x, s.x, t),
      z = mix(m.z, s.z, t),
      y = mix(m.y, s.y, t);
    if (bore) {
      // A listener can see out through the open end. A turn in the
      // gallery can also hide a competitor in the very same tunnel.
      const f = m.road.project(x, z, mix(m.frame.s, s.s, t), m.slice);
      if (inBore(f.s)) {
        const crown = SPRING + RISE * sqrt(sat(1 - (f.d / RADIUS) ** 2));
        const depth = max(Math.abs(f.d) - RADIUS, y - f.y - crown, f.y - 0.44 - y);
        const margin = min(f.s - PORTALS[0], PORTALS[1] - f.s);
        occlusion = max(occlusion, min(margin, depth));
        if (occlusion >= 3.1) return 1;
        continue;
      }
    }
    if (!terrain) continue;
    occlusion = max(occlusion, terrain.at(x, z) - y);
    if (occlusion >= 3.1) return 1;
  }
  return sat(occlusion * 0.34);
}

export class Positions {
  constructor() {
    this.trails = Array.from({ length: 7 }, () => new Trail());
    this.mic = new Microphone();
  }
  reset() {
    for (const t of this.trails) t.clear();
    this.mic.tick = undefined;
  }
  tick(race) {
    for (let i = 0; i < race.pack.length; i++) this.trails[i].add(race.pack[i], race.ticks);
  }
  position(i, c, m, a, k, terrain) {
    const s = this.trails[i];
    let d = distance(m, c);
    if (c.ghost || d > 311) {
      a[k + 16] = 0;
      a[k + 18] = 228;
      return;
    }
    // Retarded time. The source acoustic centre was at p(t - d/c).
    // For a highway-speed car the contraction is roughly 0.16 per step.
    for (let n = 0; n < 5; n++) d = distance(m, s.at(d / SOUND_SPEED));
    const r = 1 / max(0.31, d),
      x = (s.x - m.x) * r,
      y = (s.y - m.y) * r,
      z = (s.z - m.z) * r;
    const v = x * s.vx + y * s.vy + z * s.vz;
    const radial = (v - x * m.vx - y * m.vy - z * m.vz) / (1 + v / SOUND_SPEED);
    const nose = sat(0.5 - 0.5 * (s.fx * x + s.fz * z));
    const pan = panFor(m, s.x, s.y, s.z, d);
    const blocked = d < 228 ? shade(m, s, d, terrain) : 1;
    // In replay, ride the microphone gain with distance to protect
    // headroom on the body mount and the note at the back of a straight.
    // Preserve delay, panning and the cockpit's inverse-distance rolloff.
    const falloff = m.external ? (11.03 / (d + 5.6)) ** 0.69 : 4.52 / (d + 2.52);
    const gain = min(m.external ? 1.29 : 0.76, falloff) * smooth(223, 151, d);
    a[k + 14] = clamp(radial, -138, 138);
    a[k + 16] = gain;
    a[k + 17] = pan;
    a[k + 18] = d;
    a[k + 19] = nose;
    a[k + 20] = blocked;
    // Passing wind depends on the full relative velocity at emission.
    // The radial component alone vanishes at the closest approach.
    const dx = s.vx - m.vx,
      dy = s.vy - m.vy,
      dz = s.vz - m.vz;
    a[k + 28] = sqrt(dx * dx + dy * dy + dz * dz);
  }
}
