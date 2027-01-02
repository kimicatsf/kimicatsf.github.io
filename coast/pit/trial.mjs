// Kimi's garage start game. The race supplies the five red lights and
// the variable hold. No workers, countdown timers or simulated drivers.
// All times below are relative to the page's monotonic clock in ms.
import { lamps, startSequence } from '../core/race.mjs';
import { RATE } from '../core/step.mjs';
import { randomStream } from '../core/math.mjs';

const key = 'kimi.coast.paws.1';
const limit = 1350;
const number = (n, max = 1e6) => (Number.isInteger(n) && n >= 0 && n <= max ? n : 0);

export class PawRecord {
  constructor(area) {
    this.area = area;
    let row;
    try {
      row = JSON.parse(area?.getItem(key) || '{}');
    } catch {}
    this.best = number(row?.best, limit);
    this.games = number(row?.games);
    this.wins = Math.min(this.games, number(row?.wins));
  }
  score(attempt, won) {
    const record = attempt > 0 && (!this.best || attempt < this.best);
    if (record) this.best = attempt;
    if (won !== null) {
      this.games++;
      if (won) this.wins++;
    }
    if (record || won !== null) {
      const { best, games, wins } = this;
      try {
        this.area?.setItem(key, JSON.stringify({ best, games, wins }));
      } catch {}
    }
    return record;
  }
}

export class Starts {
  constructor(record) {
    this.record = record;
    this.stage = 'rest';
    this.points = [0, 0];
    this.reset();
  }
  reset() {
    this.lights = 0;
    this.start = null;
    this.out = null;
    this.player = null;
    this.kimi = null;
    this.winner = null;
    this.anim = -Infinity;
    this.first = Infinity;
    this.personal = false;
    this.side = 1;
    this.last = null;
    this.latched = false;
  }
  get finished() {
    return this.points.includes(2);
  }
  get open() {
    return this.stage === 'red' || this.stage === 'out';
  }
  begin(ms, seed) {
    if (this.open || this.stage === 'swing') return false;
    if (this.finished) this.points.fill(0);
    this.reset();
    this.duration = startSequence(seed);
    // Separate draw from the light delay. Neither patience nor the
    // choice of paw predicts Kimi's time in the next round.
    const random = randomStream(seed ^ 0x779cc0);
    this.kimi = Math.round(244 + 94 * random() + 91 * random());
    this.side = random() > 0.5 ? 1 : -1;
    this.start = this.last = ms;
    this.stage = 'red';
    return true;
  }
  cancel() {
    if (!this.open) return false;
    this.reset();
    this.stage = 'again';
    return true;
  }
  advance(ms) {
    if (this.open && this.last !== null && ms - this.last > 220) {
      this.cancel();
      return;
    }
    this.last = ms;
    if (this.stage === 'red') {
      const ticks = Math.floor(Math.max(0, ms - this.start) * RATE * 0.001);
      this.lights = lamps(this.duration, ticks - this.duration);
      if (ticks >= this.duration) {
        this.stage = 'out';
        this.out = ms;
        this.first = ms + this.kimi;
      }
    } else if (this.stage === 'out' && ms - this.out >= limit) {
      this.finish(ms, null);
    }
    if (this.stage === 'swing' && ms >= this.release) this.stage = 'score';
  }
  // Rebase once, to the end of the draw that extinguished the lamps.
  // If it took an unusually long time, replay the start without a loss.
  drawn(ms) {
    if (this.stage !== 'out' || this.latched) return;
    if (ms - this.out > 86) {
      this.cancel();
      return;
    }
    this.out = ms;
    this.first = ms + this.kimi;
    this.latched = true;
  }
  press(ms) {
    if (!this.open || ms < this.start) return false;
    if (this.last !== null && ms - this.last > 220) return this.cancel();
    const early = this.stage === 'red' || ms < this.out;
    this.finish(ms, early ? -1 : ms - this.out >= limit ? null : Math.max(1, Math.round(ms - this.out)));
    return true;
  }
  finish(ms, elapsed) {
    this.player = elapsed;
    this.winner =
      elapsed === this.kimi ? 'tie' : elapsed !== null && elapsed > 0 && elapsed < this.kimi ? 'you' : 'kimi';
    if (this.winner !== 'tie') this.points[this.winner === 'you' ? 0 : 1]++;
    if (elapsed === -1) {
      this.first = ms;
      this.kimi = null;
    } else if (this.winner === 'you') {
      this.first = ms;
    }
    this.personal = this.record.score(elapsed, this.finished ? this.points[0] === 2 : null);
    this.anim = ms;
    this.lights = 0;
    // Show the result immediately. Don't re-arm a false start until
    // the ball has rolled back into the cradle (1.165 s after contact).
    this.release = Math.max(ms + 316, this.first + 1200);
    this.stage = 'swing';
  }
}
