import { clamp, sat, smooth } from '../core/math.mjs';
import { FINAL } from '../core/power.mjs';
import { RESERVE } from '../core/rubber.mjs';
import { RATE } from '../core/step.mjs';

export const WORDS = 32 + 28 * 7 + 12 * 4;
export const vehicleAt = (i) => 32 + i * 28;
export const wheelAt = (i) => 32 + 7 * 28 + i * 12;
const { abs, max } = Math;

// Keep the peak contact across physics ticks when rendering at e.g.
// 30 Hz, and preserve the rev limiter's duty cycle during a launch.
export class Snapshot {
  constructor() {
    this.frame = new Float32Array(WORDS);
    this.hit = new Float32Array(7);
    this.wall = new Float32Array(7);
    this.drag = new Float32Array(7);
    this.load = new Float32Array(7);
    this.cut = new Float32Array(7);
    this.dq = new Float32Array(4);
    this.clear();
  }
  clear() {
    this.hit.fill(0);
    this.drag.fill(0);
    this.wall.fill(0);
    this.load.fill(0);
    this.cut.fill(0);
    this.dq.fill(0);
    this.count = 0;
  }
  tick(race) {
    this.count++;
    for (let i = 0; i < race.pack.length; i++) {
      const c = race.pack[i],
        e = c.engine;
      if (c.hit > this.hit[i]) {
        this.hit[i] = c.hit;
        this.wall[i] = c.wallHit;
      }
      this.drag[i] = max(c.scrape, this.drag[i]);
      this.load[i] += e.load;
      this.cut[i] += +e.revCut;
      if (!i) for (let j = 0; j < 4; j++) this.dq[j] = max(this.dq[j], abs(c.wheels[j].dq));
    }
  }
  take(race, view = {}) {
    const a = this.frame;
    a.fill(0);
    a[0] = view.volume ?? 1;
    a[1] = view.ambient ?? 1;
    a[2] = view.effects ?? 1;
    a[3] = +(view.seat === 'driver' && !view.back);
    a[4] = race.ticks / RATE;
    a[5] = race.lights;
    a[6] = +race.finished;
    a[7] = race.pack.length;
    a[8] =
      view.front ?? (view.back ? 0.78 : view.seat === 'hood' || view.seat === 'bumper' ? 1 : a[3] * 0.63);
    a[9] = clamp(view.look ?? 0, -1, 1);
    a[10] = view.external ? 0 : 1;
    for (let i = 0; i < race.pack.length; i++) {
      const c = race.pack[i],
        e = c.engine;
      let slide = 0,
        stones = 0,
        shaft = 0;
      for (let j = 0; j < 4; j++) {
        const w = c.wheels[j],
          g = w.ground;
        const loose = sat(g.shoulder + g.gravel);
        shaft += w.spin;
        slide = max(
          slide,
          smooth(0.92, 3.8, w.scrub) *
            smooth(0.6, 0.98, w.utilization) *
            smooth(71, 2840, w.load) *
            (1 - loose),
        );
        stones += 0.25 * loose * smooth(74, 1650, w.load);
        if (!i) {
          let k = wheelAt(j);
          a[k++] = w.spin;
          a[k++] = w.scrub;
          a[k++] = w.utilization;
          a[k++] = w.load;
          a[k++] = g.gravel * (1 - 0.53 * (w.swept || 0));
          a[k++] = g.shoulder;
          a[k++] = g.kerb;
          a[k++] = this.dq[j];
          a[k++] = w.temp.wear / RESERVE;
          a[k++] = w.rotation;
          a[k++] = w.temp.pressure;
          a[k++] = w.temp.patch;
        }
      }
      let k = vehicleAt(i);
      a[k++] = e.rpm;
      a[k++] = this.count ? this.load[i] / this.count : e.load;
      a[k++] = e.boost;
      a[k++] = c.throttle;
      a[k++] = e.gear;
      a[k++] = e.shiftNumber;
      a[k++] = e.shiftDirection;
      a[k++] = e.charge;
      a[k++] = this.count ? this.cut[i] / this.count : +e.revCut;
      a[k++] = e.clutch;
      a[k++] = shaft * FINAL * 0.25;
      a[k++] = c.brake;
      a[k++] = c.speed;
      a[k++] = c.wake;
      a[k++] = e.absActive;
      a[k++] = slide;
      a[k++] = i ? 0 : 1;
      a[k++] = 0;
      a[k++] = 0;
      a[k++] = a[8];
      a[k++] = 0;
      a[k++] = this.hit[i];
      a[k++] = this.drag[i];
      a[k++] = stones;
      a[k++] = this.wall[i];
      a[k++] = 0;
      a[k++] = e.shifting;
      a[k++] = c.pane?.phase ?? 1;
    }
    this.clear();
    return a;
  }
}
