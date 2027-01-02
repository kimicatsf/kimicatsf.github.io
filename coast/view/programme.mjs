import { Session } from '../session.mjs';
import { place } from '../core/rig.mjs';
import { RATE } from '../core/step.mjs';
import { clamp } from '../core/math.mjs';
import { beauty } from './framing.mjs';

// Parked cars for the programme photographs. Use the driver's paint,
// the same four contact planes as the grid, and the active sky.
const plates = {
  sprint: {
    s: 894,
    d: -1.74,
    head: 0.086,
    angle: -0.667,
    high: 0.912,
    reach: 7.575,
    ratio: 0.476,
    stop: 3.17,
    x: 0.629,
    y: 0.463,
    count: 6,
    gap: -6,
    roll: -0.022,
  },
  prix: {
    s: 1096,
    d: 1.8,
    head: -0.06,
    angle: 2.805,
    high: 0.303,
    reach: 9.1,
    ratio: 0.372,
    stop: 9.2,
    x: 0.64,
    y: 0.496,
    count: 7,
    gap: 9,
    roll: 0.012,
  },
  trial: {
    s: 2049,
    d: 1.68,
    head: 0,
    angle: -2.704,
    high: 0.02,
    reach: 8.92,
    ratio: 0.429,
    stop: 4.67,
    x: 0.695,
    y: 0.488,
    roll: 0.007,
  },
  nine: {
    s: 3435,
    d: -1.84,
    head: -0.21,
    angle: 2.538,
    high: 0.205,
    reach: 7.9,
    ratio: 0.483,
    stop: 6.4,
    x: 0.677,
    y: 0.453,
  },
  free: {
    s: 246,
    d: 1,
    head: 0.12,
    angle: -0.61,
    high: 0.15,
    reach: 7.32,
    ratio: 0.49,
    stop: 4.62,
    x: 0.672,
    y: 0.472,
    roll: -0.026,
  },
};
export class Programme {
  constructor(road) {
    this.session = new Session(road, { mode: 'prix' });
    this.seconds = 0;
    this.mode = null;
  }
  set(mode, scheme) {
    const { session } = this;
    session.options.scheme = scheme;
    if (this.mode === mode) return;
    this.mode = mode;
    this.seconds = 0;
    const p = (this.plate = plates[mode]);
    const { race: r, road } = session;
    for (let i = 0; i < r.pack.length; i++) {
      const car = r.pack[i];
      car.hidden = i >= (p.count ?? 1);
      if (car.hidden) continue;
      place(car, road, p.s + i * (p.gap || 0), i % 2 ? -p.d : p.d, 0, i ? 0 : p.head);
      car.steer = car.wheels[0].steer = car.wheels[1].steer = -0.041;
      r.reports[i].station = car.frame.s;
      car.staged = true;
    }
    session.cut = true;
  }
  tick(dt, reduced) {
    if (!reduced) this.seconds += clamp(dt, 0, 0.09);
    this.session.race.ticks = Math.round(RATE * (107 + this.seconds));
  }
  frame(lens, cars, t, dt, options) {
    const { plate: p } = this;
    const wide = !options.stack,
      phase = options.reduced ? 0 : this.seconds;
    const glide = Math.sin(phase * 0.316) * 0.043;
    const swell = Math.sin(phase * 0.349) * 0.037;
    const { conditions } = lens.stage;
    lens.start('programme-' + this.mode, dt, t);
    const plane = beauty(lens, cars[0], {
      angle: p.angle + glide,
      reach: p.reach,
      high: p.high + swell,
      x: wide ? p.x : 0.5,
      y: wide ? p.y : (options.pivot ?? 0.292),
      ratio: wide ? p.ratio : 0.813,
      height: wide ? 0.466 : (options.height ?? 0.261),
      roll: p.roll || 0,
    });
    return {
      plane,
      stop: p.stop,
      external: true,
      shutter: 0,
      cards: conditions === 'day' ? 0.29 : 0.57,
      adjust: conditions === 'dusk' ? 1.125 : 1,
    };
  }
}
