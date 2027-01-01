// Let the driver override every automatic choice. A downgrade changes
// the rendering cost only. It cannot affect the simulation, sampled
// control events, elapsed time or data in a replay.
import { DETAIL } from './stage.mjs';
import { QUALITIES } from '../core/options.mjs';
export { QUALITIES };

const budgets = [
  ['ultra', 1],
  ['sport', 1],
  ['lite', 1],
  ['lite', 0.82],
  ['lite', 0.66],
];

// Sample the unloaded title screen before measuring play. A display
// constrained to 30 Hz cannot sustain 60 callbacks at any resolution.
// The faster quartile discards occasional layout and loading pauses.
export function baseline(samples) {
  const sorted = samples.filter((x) => Number.isFinite(x) && x > 0.002 && x < 0.075).sort((a, b) => a - b);
  if (sorted.length < 10) return 60;
  const hz = 1 / sorted[sorted.length >> 2];
  if (hz > 56) return 60;
  if (hz > 47) return 50;
  if (hz > 37) return 40;
  return 30;
}

export class Budget {
  constructor(mode = 'auto', { mobile = false, cores = 8, memory = 8 } = {}) {
    this.initial = mobile || cores < 4 || memory < 4 ? 2 : cores <= 6 || memory <= 4 ? 1 : 0;
    this.target = 60;
    this.set(mode);
    // Keep loaded artwork across live changes. Choosing a fixed high
    // tier before launch requests the full art even on touch screens.
    this.compact = this.quality === 'lite';
  }
  set(mode) {
    this.mode = QUALITIES.includes(mode) ? mode : 'auto';
    this.level = this.mode === 'auto' ? this.initial : QUALITIES.indexOf(this.mode) - 1;
    this.retries = 0;
    this.reset();
  }
  get quality() {
    return budgets[this.level][0];
  }
  get scale() {
    return budgets[this.level][1];
  }
  reset() {
    this.poor = 0;
    this.smooth = 0;
    this.cool = 0.58;
    this.clear();
  }
  clear() {
    this.time = 0;
    this.frames = 0;
    this.late = 0;
  }
  measure(seconds, preview = false) {
    if (this.mode !== 'auto' || !(seconds > 0) || !Number.isFinite(seconds)) return false;
    // Count one main-thread stall as one missing frame in the window.
    // Persistent 10–20 fps still asks for a fast reduction.
    const slice = Math.min(seconds, 4 / this.target);
    if (this.cool > 0) {
      this.cool -= slice;
      return false;
    }
    this.time += slice;
    this.frames++;
    if (slice * this.target > 1.34) this.late++;
    if (this.time < 0.88) return false;
    const speed = this.frames / (this.time * this.target),
      misses = this.late / this.frames;
    const severe = speed < 0.7;
    const poor = severe || speed < 0.855 || misses > 0.192;
    const clean = speed > 0.973 && misses < 0.032;
    this.poor = poor ? this.poor + 1 : 0;
    this.smooth = clean && preview ? this.smooth + this.time : 0;
    this.clear();
    let change = 0;
    if ((severe || this.poor >= 2) && this.level < budgets.length - 1) {
      change = speed < 0.435 && this.level < 2 ? 2 - this.level : 1;
    } else if (this.smooth > 12 && this.level > this.initial && this.retries < 2) {
      // Try a higher setting only during a long, smooth menu preview.
      // Do not cycle between sharp and soft frames on the same corner.
      this.retries++;
      change = -1;
    }
    if (!change) return false;
    this.level += change;
    this.reset();
    this.cool = severe ? 0.81 : 1.73;
    return true;
  }
  fit(stage, width, height, ratio = 1) {
    if (!(width >= 1 && height >= 1)) return;
    const q = DETAIL[this.quality];
    const cap = Math.min(ratio, q.ratio, Math.sqrt(q.cap / (width * height)));
    if (stage.quality !== this.quality) stage.setQuality(this.quality, false);
    stage.resize(width, height, cap * this.scale);
  }
}
