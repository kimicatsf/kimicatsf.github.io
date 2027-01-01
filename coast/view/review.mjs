import { Broadcast, onCar } from './broadcast.mjs';
import { Replay } from '../session.mjs';
import { RATE } from '../core/step.mjs';
import { clamp, wrap } from '../core/math.mjs';
import { SEATS, CAMERA_NAMES, advance } from '../core/options.mjs';
import { FIELD } from '../core/field.mjs';

// The clock is in recorded physics ticks. Render between ticks even at
// quarter speed. Never alter a live command, lap time, or race position.
export class Review {
  constructor(source, { mark = null, recent = false, seat = 'chase', retake = false } = {}) {
    this.source = source;
    this.session = new Replay(source);
    const { first, count } = source.tape;
    this.from = first;
    this.end = count;
    this.mark = mark;
    this.cursor = clamp(mark ?? (recent ? count - 10 * RATE : first), first, count);
    this.retake = retake;
    if (retake) {
      const range = source.window;
      if (!range) throw RangeError('No rewind window');
      this.from = range.from;
      this.end = range.end;
      this.cursor = clamp(count - RATE * 5, this.from, this.end);
    }
    this.playing = !retake && mark == null && count > first;
    this.slow = retake ? 2 : 1;
    this.seat = seat;
    this.focus = 0;
    this.hideGhost = false;
    this.broadcast = new Broadcast(this.session.race);
    this.last = null;
    this.scrub = false;
    this.hidden = false;
    this.wake();
  }
  get choices() {
    if (this.moment) return SEATS;
    const seats = this.focus === 0 ? SEATS : ['chase', 'low', 'bumper'];
    const mounts = Object.keys(onCar).filter((k) => !this.focus || !onCar[k].playerOnly);
    return ['cinema', ...seats, ...mounts];
  }
  get name() {
    return onCar[this.seat]?.name ?? CAMERA_NAMES[SEATS.indexOf(this.seat)] ?? 'Cinema';
  }
  get drivers() {
    return this.source.race.players;
  }
  get subject() {
    return FIELD[this.drivers[this.focus]];
  }
  get elapsed() {
    return (this.cursor - this.from) / RATE;
  }
  get duration() {
    return (this.end - this.from) / RATE;
  }
  get fraction() {
    return (this.cursor - this.from) / Math.max(1, this.end - this.from);
  }
  get atEnd() {
    return this.cursor >= this.end;
  }
  get alpha() {
    return 1 + this.cursor - this.session.index;
  }
  wake() {
    this.hidden = false;
    this.touched = performance.now();
  }
  cut() {
    this.session.cut = true;
    this.last = null;
    this.changed = true;
  }
  select(k, sign = 1) {
    if (this.retake && k !== 'angle') return false;
    if (k === 'follow') {
      this.focus = wrap(this.focus + sign, this.drivers.length);
      if (!this.choices.includes(this.seat)) this.seat = 'chase';
    } else if (k === 'angle') this.seat = advance(this.choices, this.seat, sign);
    else if (k === 'slow') this.slow = advance([1, 2, 4], this.slow, sign);
    else if (k === 'ghost') this.hideGhost = !this.hideGhost;
    else return false;
    if (k === 'angle' || k === 'follow') this.cut();
    this.wake();
    this.changed = true;
    return true;
  }
  play(playing = !this.playing) {
    this.scrub = false;
    if (playing && this.atEnd) this.seek(this.from);
    this.playing = playing && this.end > this.from;
    this.last = null;
    this.changed = true;
    this.wake();
  }
  seek(index, drag = false) {
    if (!Number.isFinite(index)) return;
    this.cursor = clamp(Math.round(index), this.from, this.end);
    this.scrub = drag;
    this.cut();
    this.wake();
  }
  step(delta) {
    this.play(false);
    this.seek(Math.round(this.cursor) + delta);
  }
  // One seek per presented frame, irrespective of pointer event frequency.
  // The first frame after a jump is shown before the clock starts moving.
  advance(ms) {
    const dt = this.last == null ? 0 : clamp((ms - this.last) / 1000, 0, 0.125);
    this.last = ms;
    const delta = this.playing && !this.scrub ? dt / this.slow : 0;
    if (delta) {
      const at = this.cursor + delta * RATE;
      this.cursor = Math.min(this.end, Math.abs(at - Math.round(at)) < 1e-7 ? Math.round(at) : at);
      if (this.atEnd) this.play(false);
    }
    this.session.seek(Math.ceil(this.cursor), this.scrub);
    this.changed = false;
    return delta;
  }
  frame(lens, pack, time, dt, options = {}) {
    if (this.seat === 'cinema' || onCar[this.seat]) {
      const shot = this.broadcast.frame(lens, pack, time, dt, options, this.focus, this.seat);
      shot.hideGhost = this.hideGhost;
      return shot;
    }
    const { reduced = false } = options;
    const basic = lens.drive(pack[this.focus], this.seat, time, dt, { reduced });
    return {
      ...basic,
      forwardMount: !this.focus && basic.forwardMount,
      focus: this.focus,
      external: !!this.focus,
      hideGhost: this.hideGhost,
    };
  }
}
