import { clamp } from '../core/math.mjs';
import { RATE } from '../core/step.mjs';
import { emptyPose, interpolatePose } from './pose.mjs';

// The longest exposure is 1/40 s, three input ticks. Reconstruct a few
// states around the open shutter on a private playhead. Nothing here
// writes to the driver's tape, the road state, or the replay clock.
export class Moment {
  constructor(session, tick) {
    this.road = session.road;
    const { tape } = session;
    this.at = clamp(tick, tape.first, tape.count);
    const head = tape.player();
    this.first = Math.max(tape.first, Math.floor(this.at) - 3);
    this.last = Math.min(tape.count, Math.ceil(this.at) + 3);
    this.frames = [];
    this.image = session.race.pack.map(emptyPose);
    for (let k = this.first; k <= this.last; k++) {
      const r = tape.count ? head.seek(k) : session.race;
      const pack = r.pack.map((c) => interpolatePose(this.road, emptyPose(), c, c, 1));
      this.frames.push({ tick: r.ticks, cut: r.redirect, pack });
    }
    // A tow is instantaneous. An exposure on one side of it must not
    // imprint the image from the other end of the straight.
    const here = Math.ceil(this.at) - this.first;
    let a = here,
      b = here;
    const id = this.frames[here].cut;
    while (a > 0 && this.frames[a - 1].cut === id) a--;
    while (b + 1 < this.frames.length && this.frames[b + 1].cut === id) b++;
    this.start = this.first + a;
    this.end = this.first + b;
    this.at = clamp(this.at, this.start, this.end);
    this.sample(0);
    this.centre = this.image.map((c) => interpolatePose(this.road, emptyPose(), c, c, 1));
    this.time = this.seconds;
  }
  sample(offset) {
    const point = clamp(this.at + offset * RATE, this.start, this.end) - this.first;
    const left = Math.floor(point),
      right = Math.ceil(point);
    const a = this.frames[left],
      b = this.frames[right];
    const t = point - left;
    for (let i = 0; i < this.image.length; i++) {
      const old = a.pack[i],
        now = b.pack[i];
      const skip = (old.x - now.x) ** 2 + (old.z - now.z) ** 2 > 1.21;
      interpolatePose(this.road, this.image[i], skip ? now : old, now, t);
    }
    this.seconds = (a.tick + (b.tick - a.tick) * t) / RATE;
    return this.image;
  }
  // Move an exposure that meets the front or back of the recording
  // wholly inside the available interval. Never invent future steering.
  instant(shutter, i, n) {
    if (!shutter || n <= 1) return 0;
    const length = Math.min(1 / shutter, (this.end - this.start) / RATE);
    const start = clamp(-length * 0.5, (this.start - this.at) / RATE, (this.end - this.at) / RATE - length);
    return start + (length * (i + 0.5)) / n;
  }
}
