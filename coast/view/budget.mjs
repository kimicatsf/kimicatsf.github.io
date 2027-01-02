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
    // Keep compact artwork even after a smooth high-density run. A higher
    // pixel cap alone does not require another texture set.
    this.highDensityMobile = mobile && cores >= 6 && memory >= 4;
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
    this.stableRun = false;
    this.sharp = false;
    this.triedSharp = false;
    this.canSharpen = false;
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
  // A race can earn a single step back at the next standing start.
  // Loading, menus, replays and idle screens never supply the evidence.
  // The decision survives attach/reset while passing through the results.
  beginRace() {
    const stable = this.stableRun;
    this.stableRun = false;
    this.reset();
    if (!stable || this.mode !== 'auto') return false;
    if (this.level > this.initial && this.retries < 2) {
      this.retries++;
      this.level--;
      return true;
    }
    if (this.level === this.initial && this.canSharpen && !this.triedSharp && this.target === 60) {
      this.sharp = this.triedSharp = true;
      return true;
    }
    return false;
  }
  measure(seconds, racing = false) {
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
    this.smooth = clean && racing ? this.smooth + this.time : 0;
    if (poor) this.stableRun = false;
    else if (this.smooth > (this.level > this.initial ? 12 : 24)) this.stableRun = true;
    this.clear();
    if (!severe && this.poor < 2) return false;
    if (this.sharp && this.canSharpen) {
      this.sharp = false;
      // Give back the extra pixels first. A severe drop still goes
      // directly to the smaller 3D buffer on this frame.
      if (severe) this.level++;
    } else {
      this.sharp = false;
      if (this.level >= budgets.length - 1) return false;
      this.level = speed < 0.435 && this.level < 2 ? 2 : this.level + 1;
    }
    this.reset();
    this.cool = severe ? 0.81 : 1.73;
    return true;
  }
  fit(stage, width, height, ratio = 1) {
    if (!(width >= 1 && height >= 1)) return;
    const q = DETAIL[this.quality];
    const limit = Math.min(ratio, q.ratio, Math.sqrt(q.cap / (width * height)));
    const base = q.startRatio ?? q.ratio;
    this.canSharpen = this.highDensityMobile && q === DETAIL.lite && limit > base + 0.01;
    const cap = this.sharp && this.canSharpen ? limit : Math.min(limit, base);
    if (stage.quality !== this.quality) stage.setQuality(this.quality, false);
    stage.resize(width, height, cap * this.scale);
  }
}
