import { RATE, DT } from './step.mjs';
import { clamp } from './math.mjs';

// Physics never runs at the display's delta time. Retain the remainder to
// interpolate across refresh rates and cap work during a long interruption.
export class Stopwatch {
  constructor() {
    this.reset();
  }
  reset() {
    this.last = null;
    this.phase = 0;
    this.elapsed = 0;
    this.dropped = 0;
  }
  measure(now) {
    const dt = this.last === null ? 0 : Math.max(0, (now - this.last) * 0.001);
    this.last = now;
    return dt;
  }
  advance(dt, step) {
    const elapsed = clamp(dt, 0, 0.15);
    this.dropped += Math.max(0, dt - elapsed);
    const total = this.phase + elapsed * RATE;
    const count = Math.floor(total + 1e-8);
    this.phase = Math.max(0, total - count);
    for (let i = 0; i < count; i++) {
      this.elapsed += DT;
      step();
    }
    return this.phase;
  }
}
