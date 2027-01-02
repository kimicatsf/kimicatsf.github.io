import { clamp, delta, wrap } from './math.mjs';
import { observe } from './flags.mjs';
import { DT, RATE } from './step.mjs';

// Intermediate loops are set into the pavement. In particular the third
// split measures the entire connector, independently of the asphalt.
export function timingLoops(road) {
  return [
    { s: 2080, name: 'Golden Gate', code: 'GATE' },
    { s: road.gravel, name: 'Bay Run', code: 'BAY' },
    { s: 0, name: 'Headlands', code: 'DIRT' },
    { s: road.start, name: 'City', code: 'CITY' },
  ].map((point) => ({ ...point, at: wrap(point.s - road.start, road.length) || road.length }));
}

export class Transponder {
  constructor(road, loops, position, id, car, laps) {
    this.road = road;
    this.loops = loops;
    this.grid = this.rank = position;
    this.entry = id;
    this.laps = laps;
    this.station = car.frame.s;
    this.distance = delta(road.start, this.station, road.length);
    this.lastGate = 0;
    this.lastLap = 0;
    this.finish = 0;
    this.lap = 1;
    this.start = this.distance;
    this.sector = 0;
    this.next = loops[0].at;
    this.splits = [];
    this.times = [];
    this.best = Infinity;
    this.peak = 0;
    this.penalty = false;
    this.recovered = 0;
    this.impacts = 0;
    this.wall = 0;
    this.passes = 0;
    this.overtaken = 0;
    this.toNext = 0;
    this.toPrev = 0;
    this.wrong = 0;
    this.reverse = 0;
    this.totalTow = 0;
    this.extreme = 0;
    this.air = 0;
    this.gravel = 0;
    this.trap = 0;
    this.path = 0;
    this.stalled = 0;
    this.damage = 0;
    this.cautionAt = 0;
    this.cautionUntil = 0;
  }
  // A reset is placed upstream. It can never grant time, distance or a
  // loop crossing, even when the car was backwards over the start line.
  replace(s) {
    this.distance += Math.min(0, delta(this.station, s, this.road.length));
    this.station = s;
    this.wrong = this.stalled = 0;
    this.penalty = true;
    this.recovered++;
  }
  sample(car, tick) {
    if (this.finish) return null;
    const f = car.frame,
      ds = delta(this.station, f.s, this.road.length);
    this.station = f.s;
    if (!Number.isFinite(ds) || Math.abs(ds) > 2.2) throw Error('Missed a position sample');
    this.distance += ds;
    if (tick <= 0) return null;
    this.path += car.speed * DT;
    this.peak = Math.max(this.peak, car.speed);
    if (f.s > 2445 && f.s < 2453) this.trap = Math.max(this.trap, car.speed);
    if (f.s >= this.road.gravel) this.gravel += DT;
    if (ds < -0.012) this.reverse -= ds;
    if (ds < -0.036 || car.F.x * f.fx + car.F.z * f.fz < -0.45) this.wrong++;
    else this.wrong = Math.max(0, this.wrong - 2);
    this.stalled = ds < 0.003 ? this.stalled + 1 : 0;
    if (car.wake > 0.17) this.totalTow += DT;
    this.extreme = Math.max(this.extreme, Math.abs(car.rightG));
    if (car.wheels.every((w) => w.load < 10)) this.air += DT;
    if (car.hit > 0.85 && tick > this.damage) {
      this.damage = tick + RATE * 0.3;
      this.impacts++;
      if (car.wallHit) this.wall++;
    }
    observe(this, car, tick);
    if (this.distance < this.next || ds <= 0) return null;
    // Linear interpolation through the detector beam is sub-tick. Do not
    // infer a lap from a wrapped world position or from a rendered frame.
    const crossing = (tick - clamp((this.distance - this.next) / ds, 0, 1)) * DT;
    const split = {
      lap: this.lap,
      sector: this.sector,
      rank: this.rank,
      at: crossing,
      time: crossing - this.lastGate,
      lapTime: crossing - this.lastLap,
    };
    this.splits.push(split);
    this.lastGate = crossing;
    this.sector++;
    if (this.sector === this.loops.length) {
      this.times.push(split.lapTime);
      this.best = Math.min(this.best, split.lapTime);
      this.lastLap = crossing;
      if (this.lap === this.laps) {
        this.finish = crossing;
        this.next = Infinity;
        return split;
      }
      this.lap++;
      this.sector = 0;
    }
    this.next = (this.lap - 1) * this.road.length + this.loops[this.sector].at;
    return split;
  }
}

// Finish order is permanent. On the road, sort by signed distance first,
// allowing correct positions when someone loops the car or gets lapped.
export function order(a, b) {
  if (a.finish && b.finish) return a.finish - b.finish || a.grid - b.grid;
  if (a.finish || b.finish) return a.finish ? -1 : 1;
  return b.distance - a.distance || a.grid - b.grid;
}
export function rank(field) {
  field.sort(order);
  for (let i = 0; i < field.length; i++) {
    const r = field[i],
      move = r.rank - i - 1;
    if (move > 0) r.passes += move;
    if (move < 0) r.overtaken -= move;
    r.rank = i + 1;
    r.toNext = field[i - 1] ? field[i - 1].distance - r.distance : Infinity;
    r.toPrev = field[i + 1] ? r.distance - field[i + 1].distance : Infinity;
  }
}

export function clock(seconds, places = 3) {
  if (!Number.isFinite(seconds)) return '–:––.–––';
  const scale = 10 ** places;
  const ticks = Math.round(Math.abs(seconds) * scale);
  const whole = Math.floor(ticks / scale);
  return (
    (seconds < 0 ? '−' : '') +
    Math.floor(whole / 60) +
    ':' +
    String(whole % 60).padStart(2, '0') +
    (places ? '.' + String(ticks % scale).padStart(places, '0') : '')
  );
}
