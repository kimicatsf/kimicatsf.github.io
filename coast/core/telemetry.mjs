// GPS station rather than wheel revolutions is the independent variable.
// Each passage is sampled on the physics tick before the next command.
// Reversing costs time but cannot replace the first crossing of a marker.
import { clamp, mix, wrap } from './math.mjs';
import { DT } from './step.mjs';
import { DRAG_RELIEF } from './aero.mjs';

export const channels = [
  'speed',
  'line',
  'throttle',
  'brake',
  'hand',
  'steer',
  'lateral',
  'forward',
  'rpm',
  'gear',
  'slip',
  'usage',
  'abs',
  'tc',
  'esc',
  'dirt',
  'frontTread',
  'rearTread',
  'frontPressure',
  'rearPressure',
  'frontDisc',
  'rearDisc',
  'frontLoad',
  'rearLoad',
  'frontGrip',
  'rearGrip',
  'frontUse',
  'rearUse',
  'frontScrub',
  'rearScrub',
  'frontGrit',
  'rearGrit',
  'gritFL',
  'gritFR',
  'gritRL',
  'gritRR',
  'tailwind',
  'crosswind',
  'relief',
  'aeroDrag',
  'downforce',
  'aeroSide',
  'aeroYaw',
  'frontFilm',
  'rearFilm',
  'frontDamp',
  'rearDamp',
  'frontLift',
  'rearLift',
  'frontLoss',
  'rearLoss',
  'waterFL',
  'waterFR',
  'waterRL',
  'waterRR',
];
const stride = channels.length;
const { min, max, abs } = Math;
function resize(array, n) {
  const bigger = new array.constructor(n);
  bigger.set(array);
  return bigger;
}
function lower(x, n, v) {
  let l = 0,
    h = n - 1;
  while (h > l + 1) {
    const mid = (l + h) >> 1;
    if (x[mid] <= v) l = mid;
    else h = mid;
  }
  return l;
}
// Maximum instantaneous lateral force per unit normal force with zero
// longitudinal demand. Use vertical load weights so that a lifted inside
// wheel contributes no grip to the reported value.
function coefficient(l, r) {
  const load = l.load + r.load;
  return load < 3 ? 0 : (l.load * l.adhesionY + r.load * r.adhesionY) / load;
}
const weight = (x, a, b) => (b > a ? clamp((x - a) / (b - a), 0, 1) : 0);

export class Lap {
  constructor(r, lap = 1, start = 0) {
    const c = r.player;
    this.id = lap;
    this.wet = !!r.wet;
    this.length = r.leg?.length ?? r.road.length;
    this.road = r.road;
    this.from = r.leg?.from ?? r.road.start;
    this.start = start;
    this.offset = this.length * (lap - 1);
    this.bounds = new Float64Array(4096);
    this.time = new Float64Array(4096);
    this.values = new Float32Array(4096 * stride);
    this.count = 0;
    this.duration = 0;
    this.top = 0;
    this.topAt = 0;
    this.maxBrake = this.maxCorner = 0;
    this.inAir = this.absTime = this.tcTime = this.skidTime = 0;
    this.coastTime = this.onBrake = this.flat = 0;
    this.dirtTime = 0;
    this.fresh = r.you.recovered;
    this.issue = '';
    this.incidentAt = 0;
    this.outside = 0;
    this.mark(lap === 1 ? r.you.distance : 0, 0, c);
  }
  get clean() {
    return !this.issue;
  }
  get distance() {
    return this.bounds[this.count - 1];
  }
  get interval() {
    return this.time[this.count - 1];
  }
  station(m) {
    return wrap(this.from + m, this.road.length);
  }
  mark(d, t, c) {
    const j = this.count++;
    if (j === this.time.length) {
      this.bounds = resize(this.bounds, j * 2);
      this.time = resize(this.time, j * 2);
      this.values = resize(this.values, j * 2 * stride);
    }
    this.bounds[j] = d;
    this.time[j] = t;
    const v = this.values,
      e = c.engine;
    let i = j * stride;
    v[i++] = c.speed;
    v[i++] = c.frame.d;
    v[i++] = c.throttle;
    v[i++] = c.brake;
    v[i++] = c.hand;
    v[i++] = c.steer;
    v[i++] = c.rightG;
    v[i++] = c.forwardG;
    v[i++] = e.rpm;
    v[i++] = e.gear;
    v[i++] = Math.atan2(c.v, max(1, abs(c.u)));
    let grip = 0,
      dirt = 0;
    for (const w of c.wheels) {
      grip = max(grip, w.utilization);
      dirt += 0.25 * w.ground.gravel;
    }
    v[i++] = grip;
    v[i++] = Number(e.absActive > 0);
    v[i++] = e.tcCut;
    v[i++] = e.esc;
    v[i++] = dirt;
    // Axle means for temperature and pressure. The normal load is
    // the sum of the contact forces on the two tires, in newtons.
    const [fl, fr, rl, rr] = c.wheels;
    v[i++] = (fl.temp.tread + fr.temp.tread) * 0.5;
    v[i++] = (rl.temp.tread + rr.temp.tread) * 0.5;
    v[i++] = (fl.temp.pressure + fr.temp.pressure) * 0.5;
    v[i++] = (rl.temp.pressure + rr.temp.pressure) * 0.5;
    v[i++] = (fl.temp.disc + fr.temp.disc) * 0.5;
    v[i++] = (rl.temp.disc + rr.temp.disc) * 0.5;
    v[i++] = fl.load + fr.load;
    v[i++] = rl.load + rr.load;
    v[i++] = coefficient(fl, fr);
    v[i++] = coefficient(rl, rr);
    v[i++] = max(fl.utilization, fr.utilization);
    v[i++] = max(rl.utilization, rr.utilization);
    v[i++] = max(fl.scrub, fr.scrub);
    v[i++] = max(rl.scrub, rr.scrub);
    v[i++] = (fl.temp.coverage + fr.temp.coverage) * 0.5;
    v[i++] = (rl.temp.coverage + rr.temp.coverage) * 0.5;
    v[i++] = fl.temp.coverage;
    v[i++] = fr.temp.coverage;
    v[i++] = rl.temp.coverage;
    v[i++] = rr.temp.coverage;
    // Ambient air in driver coordinates. Positive yaw here is to the
    // driver's right, the same convention as the steering readout.
    const { air, F, R } = c;
    v[i++] = air.x * F.x + air.z * F.z;
    v[i++] = air.x * R.x + air.z * R.z;
    v[i++] = c.wake * DRAG_RELIEF;
    v[i++] = -air.drag;
    v[i++] = -air.lift;
    v[i++] = air.side;
    v[i++] = -air.yaw;
    // Film is the water encountered by the contact patch before that
    // tire sweeps it. A front tire can clear a path for the rear.
    v[i++] = (fl.water + fr.water) * 0.5;
    v[i++] = (rl.water + rr.water) * 0.5;
    v[i++] = (fl.damp + fr.damp) * 0.5;
    v[i++] = (rl.damp + rr.damp) * 0.5;
    v[i++] = max(fl.lift, fr.lift);
    v[i++] = max(rl.lift, rr.lift);
    v[i++] = (fl.wetLoss + fr.wetLoss) * 0.5;
    v[i++] = (rl.wetLoss + rr.wetLoss) * 0.5;
    v[i++] = fl.water;
    v[i++] = fr.water;
    v[i++] = rl.water;
    v[i++] = rr.water;
  }
  invalidate(what, d) {
    if (!this.issue) {
      this.issue = what;
      this.incidentAt = d;
    }
  }
  sample(r) {
    const { player: c, you } = r;
    const d = you.distance - this.offset;
    const t = r.time - this.start;
    if (this.clean) {
      if (you.recovered !== this.fresh) this.invalidate('Recovery', d);
      else if ((c.wallHit && c.hit > 0.16) || c.scrape > 0.185) this.invalidate('Barrier', d);
      else if (c.hit > 0.85) this.invalidate('Contact', d);
      else {
        let inside = false;
        for (const w of c.wheels) {
          const g = w.ground;
          if (abs(g.d) <= g.half + 0.121 || g.kerb > 0.05) {
            inside = true;
            break;
          }
        }
        this.outside = inside ? 0 : this.outside + 1;
        if (this.outside >= 12) this.invalidate('Track limits', d);
      }
    }
    if (c.speed > this.top) {
      this.top = c.speed;
      this.topAt = d;
    }
    this.maxBrake = max(this.maxBrake, -c.forwardG);
    this.maxCorner = max(this.maxCorner, abs(c.rightG));
    if (c.engine.absActive > 0) this.absTime += DT;
    if (c.engine.tcCut > 0.03) this.tcTime += DT;
    if (c.brake > 0.1) this.onBrake += DT;
    else if (c.throttle > 0.96) this.flat += DT;
    else if (c.throttle < 0.06) this.coastTime += DT;
    if (c.speed > 6 && abs(c.v) > 0.16 * abs(c.u)) this.skidTime += DT;
    if (c.frame.s >= r.road.gravel) this.dirtTime += DT;
    if (c.wheels.every((w) => w.load < 10)) this.inAir += DT;
    const done = you.times[this.id - 1];
    if (done) {
      this.duration = done;
      this.mark(this.length, done, c);
      return true;
    }
    // Sample distance is bounded below on very slow or stalled runs. Once
    // rolling above walking pace this admits every 120 Hz physics sample.
    if (d >= this.distance + 0.04) this.mark(d, t, c);
    return false;
  }
  timeAt(d) {
    if (d <= this.bounds[0]) return 0;
    const n = this.count;
    if (d >= this.distance) return this.time[n - 1];
    const i = lower(this.bounds, n, d);
    return mix(this.time[i], this.time[i + 1], weight(d, this.bounds[i], this.bounds[i + 1]));
  }
  distanceAt(t) {
    if (t <= 0) return this.bounds[0];
    if (t >= this.interval) return this.distance;
    const i = lower(this.time, this.count, t);
    return mix(this.bounds[i], this.bounds[i + 1], weight(t, this.time[i], this.time[i + 1]));
  }
  at(d, o = {}) {
    const i = lower(this.bounds, this.count, d),
      j = min(i + 1, this.count - 1);
    const h = weight(d, this.bounds[i], this.bounds[j]);
    o.time = mix(this.time[i], this.time[j], h);
    o.distance = mix(this.bounds[i], this.bounds[j], h);
    o.s = this.station(o.distance);
    for (let k = 0; k < stride; k++) {
      const a = this.values[i * stride + k],
        b = this.values[j * stride + k];
      o[channels[k]] = k === 9 || k === 12 ? (h < 0.5 ? a : b) : mix(a, b, h);
    }
    return o;
  }
}

export class Recorder {
  constructor(r) {
    this.laps = [];
    this.best = null;
    this.now = new Lap(r);
    this.laps.push(this.now);
    this.complete = false;
  }
  // Only the last lap can still be changing. Capture its scalar counters,
  // not the sample arrays. The prefix through count is immutable. A new
  // branch writes over abandoned samples after that prefix.
  checkpoint() {
    const fields = {};
    for (const [k, v] of Object.entries(this.now)) if (typeof v !== 'object') fields[k] = v;
    return { fields, laps: this.laps.slice(), best: this.best, complete: this.complete };
  }
  restore({ fields, laps, best, complete }) {
    this.laps = laps.slice();
    this.now = Object.assign(this.laps.at(-1), fields);
    this.best = best;
    this.complete = complete;
  }
  tick(r) {
    if (this.complete || r.ticks < 0) return;
    const current = this.now;
    if (!r.ticks) {
      current.count = 0;
      current.mark(r.you.distance, 0, r.player);
      return;
    }
    if (!current.sample(r)) return;
    if (current.clean && (!this.best || current.duration < this.best.duration)) this.best = current;
    if (r.finished) {
      this.complete = true;
      return;
    }
    this.now = new Lap(r, r.you.lap, r.you.lastLap);
    this.laps.push(this.now);
    if (this.laps.length > 4) this.laps.shift();
  }
}

export function segment(source, leg, offset) {
  const start = source.distanceAt(offset);
  const duration = source.timeAt(leg.goal) - offset;
  return {
    duration,
    start: offset,
    from: leg.from,
    length: leg.length,
    road: source.road,
    timeAt(d) {
      if (leg.start + d <= start) return 0;
      return d >= leg.length ? duration : source.timeAt(leg.start + d) - offset;
    },
    at(d, out = {}) {
      const p = source.at(clamp(d + leg.start, start, leg.goal), out);
      p.time -= offset;
      p.distance -= leg.start;
      return p;
    },
    distanceAt(t) {
      return source.distanceAt(offset + clamp(t, 0, duration)) - leg.start;
    },
  };
}
