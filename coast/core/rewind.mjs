import { RATE } from './step.mjs';
import { INTERVAL, RESET } from './tape.mjs';

export const RUN_UP = 2 * RATE;
const SPAN = 18 * RATE;
const PAGES = Math.ceil((SPAN + RUN_UP) / INTERVAL) + 1;
const fields = ['stick', 'key', 'digital', 'loose', 'filter'];
const row = (index) => Math.floor(index / INTERVAL);
const offset = (index) => (index % INTERVAL) * fields.length;

// The spectator tape records the physical rack and pedal requests. To
// return to live control at the same steering sensitivity, keep the recent
// input filter state as well. Limit memory independently of event duration.
export class Rewind {
  constructor() {
    this.pages = new Map();
    this.full = false;
    this.head = 0;
    this.latest = 0;
  }
  before(s) {
    const { driver, tape, log } = s;
    const n = tape.count,
      page = row(n);
    if (n % INTERVAL === 0) {
      const earlier = this.pages.get(page);
      this.pages.set(page, {
        sheet: log.checkpoint(),
        inputs: earlier?.inputs ?? new Float64Array(INTERVAL * fields.length),
      });
      if (!this.full) while (this.head <= page - PAGES) this.pages.delete(this.head++);
    }
    this.latest = n + 1;
    if (s.runUp) return;
    const part = this.pages.get(page);
    if (!part) return;
    const values = part.inputs,
      start = offset(n);
    for (let i = 0; i < fields.length; i++) values[start + i] = driver[fields[i]];
  }
  bounds(s) {
    if (s.runUp || s.replay || (!this.full && !s.race.live) || s.tape.count !== this.latest) return null;
    // A short bundled race can be entered anywhere from lights-out.
    // As soon as the driver joins, revert to the ordinary rolling window.
    if (this.full) return { from: Math.max(s.race.duration, RUN_UP), end: this.latest - 1 };
    const from = Math.max(
      s.tape.count - SPAN,
      Math.max(this.head * INTERVAL, s.tape.first, s.race.duration) + RUN_UP,
    );
    const end = s.tape.count - Math.round(0.16 * RATE);
    if (end < from || !this.pages.has(row(from - RUN_UP)) || !this.pages.has(row(end))) return null;
    return { from, end };
  }
  begin(s, index) {
    const range = this.bounds(s);
    if (!range || !Number.isInteger(index) || index < range.from || index > range.end)
      throw RangeError('Outside rewind window');
    const { race, log, tape, driver } = s;
    const start = index - RUN_UP,
      page = this.pages.get(row(start));
    // Copy just two seconds of commands. As they play, the recorder can
    // cross a page boundary or even a timing beam and create a fresh page.
    const commands = Array.from({ length: RUN_UP }, (_, i) => {
      const cmd = {},
        aids = {};
      const reset = !!(tape.input(start + i, cmd, aids) & RESET);
      return { cmd, aids, reset };
    });
    const chosen = { ...race.player.aids };
    const saved = this.pages.get(row(index)).inputs,
      p = offset(index);
    log.restore(page.sheet);
    tape.cut(race, start, (r) => log.tick(r));
    for (const key of this.pages.keys()) if (key > row(index)) this.pages.delete(key);
    for (let i = 0; i < fields.length; i++)
      driver[fields[i]] = fields[i] === 'digital' ? !!saved[p + i] : saved[p + i];
    this.full = false;
    this.latest = start;
    return { index, commands, chosen, next: 0 };
  }
}
