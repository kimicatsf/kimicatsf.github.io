// Time-based motion in millimetres. Paw strikes and the ball are
// sampled at the same instant, independently of the display rate.
import { clamp, smooth, mix, band } from '../core/math.mjs';
import { roll, orient, rise } from './return.mjs';

const edge = (t, peak, over) => band(t, 0, peak, peak * 1.3, over);
const follow = (start, target, rate, dt) => mix(target, start, Math.exp(-rate * dt));
const clampAim = (x) => clamp(x, -1, 1);

export class Motion {
  constructor() {
    this.clock = 0;
    this.stamp = null;
    this.touch = -Infinity;
    this.stroke = -Infinity;
    this.heldUntil = -Infinity;
    this.ready = -Infinity;
    this.cuddle = 1;
    this.greet = 0;
    this.launch = -Infinity;
    this.side = 1;
    this.sighted = -Infinity;
    this.trigger = -Infinity;
    this.u = this.v = this.h = this.k = this.r = this.z = 0;
    this.nest = 1;
    this.x = this.y = 0;
    this.toy = {};
  }
  point(x, y, now) {
    this.sighted = now;
    this.u = clampAim(x);
    this.v = clampAim(y);
  }
  pet(sign, now) {
    this.nest = sign || 1;
    if (now >= this.heldUntil + 660) this.stroke = now;
    this.heldUntil = now + 580;
  }
  tease(now) {
    if (now - this.touch < 135 || now - this.launch < 1140) return false;
    this.touch = now;
    return true;
  }
  lineUp(now) {
    this.heldUntil = Math.min(this.heldUntil, now);
    this.ready = now;
  }
  track(ms, trial, reduced, poses, object) {
    const dt = this.stamp === null ? 0 : clamp((ms - this.stamp) * 0.001, 0, 0.1);
    this.stamp = ms;
    const t = (this.clock += reduced ? 0 : dt);
    const active = trial.open;
    const miss = trial.player === -1;
    const age = (ms - trial.anim) * 0.001;
    const moment = trial.out === null || trial.kimi === null ? -2 : (ms - trial.out - trial.kimi) * 0.001;
    const reach = moment >= -0.212 && moment < 0.512;
    if (trial.first <= ms && trial.first !== this.trigger) {
      this.launch = this.trigger = trial.first;
      this.side = trial.side;
    }
    const ball = (ms - this.launch) * 0.001;
    // Release a requested pet or idle paw movement over several frames,
    // even if a round starts in the middle of it.
    const settle = 1 - smooth(0.0, 0.24, (ms - this.ready) * 0.001);
    this.greet = follow(this.greet, active || reach || ball < 0.792 ? 0 : 1, 14, dt);
    const attitude = Math.max(settle * this.greet, this.greet * (active ? 0 : 1));
    const pet = (ms - this.stroke) * 0.001;
    const after = (ms - this.heldUntil) * 0.001;
    const rub = smooth(0, 0.273, pet) * (1 - smooth(0, 0.953, after)) * attitude;
    this.cuddle = follow(this.cuddle, this.nest, 9.2, dt);
    const toyBounce = (ms - this.touch) * 0.001;
    const hop = rise(toyBounce, 656);
    const rollIn = roll(this.toy, ball, this.side);
    const { x, y, z, spring } = rollIn;
    object.position.set(x, y + hop, z);
    orient(object, rollIn, this.side, hop);
    const punch = edge(ball, 0.018, 0.076);
    object.scale.set(
      1 + 0.064 * punch - 0.08 * spring,
      1 - 0.084 * punch + 0.049 * spring,
      1 + 0.028 * punch + 0.022 * spring,
    );

    // Ears lead a turn. The eyes catch up before the head. A separate
    // neck spring lets the muzzle settle after a quick look.
    const attentive = 1 - smooth(1.24, 4.13, (ms - this.sighted) * 0.001);
    const then = (ms - trial.start) * 0.001;
    const watch = active || reach ? smooth(0.09, 1.981, then) * (1 - smooth(-0.012, 0.271, moment)) : 0;
    const glance = reduced ? 0 : band((t + 1.11) % 8.9, 4.47, 4.84, 5.53, 6.13);
    const chase = smooth(-0.018, 0.109, ball) * (1 - smooth(0.651, 1.09, ball));
    const gaze = clampAim(1.23 * Math.atan2(x, z - 54));
    // When he loses, glance back up at the player with a puzzled tip.
    // When he wins, raise the chin and close both eyes for a long blink.
    const beat = Math.min(ball - 0.833, age + 0.021);
    const pleased = trial.winner === 'kimi' ? band(beat, 0, 0.353, 0.849, 1.52) : 0;
    const question = trial.winner === 'you' ? band(beat, 0, 0.372, 1.047, 1.826) : 0;
    const mood = attitude * (1 - rub) * (reduced ? 0.45 : 1);
    this.pride = follow(this.pride || 0, mood * pleased, 23, dt);
    this.tilt = follow(this.tilt || 0, mood * question, 21, dt);
    const proud = this.pride,
      tilt = this.tilt;
    const blinkIdle =
      reduced || active || reach
        ? 0
        : Math.max(edge((t + 1.48) % 5.984, 0.075, 0.163), edge((t + 5.1) % 9.293, 0.122, 0.284));
    const doubleBlink = reduced ? 0 : edge((t + 4.867) % 9.293, 0.081, 0.194);
    const twitch = reduced
      ? 0
      : edge((t + 2.897) % 6.73, 0.064, 0.33) - 0.44 * edge((t + 2.695) % 6.73, 0.066, 0.203);
    const call = miss ? edge(age, 0.167, 0.758) : 0;
    const busy = Math.max(rub, watch, chase, tilt, proud);
    const x0 = mix(0.053 * Math.sin(2.5 * t), this.u, attentive);
    const y0 = mix(0.041 * Math.sin(t * 1.68) - glance * 0.811, this.v, attentive);
    const x1 = clampAim(x0 * (1 - busy) + 0.41 * rub * this.cuddle + gaze * chase - 0.121 * tilt * this.side);
    const y1 = clampAim(
      y0 * (1 - busy) - mix(0.895 * watch, 0.838, chase) + 0.62 * rub + 0.379 * proud + 0.127 * tilt,
    );
    this.x = follow(this.x, x1, 26, dt);
    this.y = follow(this.y, y1, 23, dt);
    this.h = follow(this.h, this.x, 8.67, dt);
    this.k = follow(this.k, this.y, 7.24, dt);
    this.r = follow(this.r, watch, 10.67, dt);
    this.z = follow(this.z, this.h, 6.48, dt);
    const startle = 0.368 * edge(age, 0.106, 0.331);
    const pat = attitude * (reduced ? 0 : edge((t + 6.21) % 11.3, 0.273, 0.847));
    const aimed = this.r;
    const listen = 0.326 * x1 - 0.124 * watch - 0.14 * chase;
    const blink = Math.max(
      blinkIdle * attitude,
      attitude * doubleBlink,
      smooth(0.073, 0.976, rub),
      0.36 * call,
      edge(ball - 0.112, 0.086, 0.183) * 0.192,
      smooth(0.32, 0.971, proud),
    );
    const flash = edge(ball, 0.118, 0.527);
    const wind = clamp(Math.sin(2.17 * t) * 0.36 + Math.cos(0.729 * t) * 0.53, -1, 1);
    poses.at({
      time: t,
      hit: moment,
      side: trial.side,
      breath: Math.sin(2.53 * t) * (1 - aimed * 0.66),
      turnX: 2.74 * this.z + 0.92 * wind,
      turnY: 4 - 3.74 * aimed + 3.38 * call + 2.17 * startle + 4.6 * proud + 0.81 * tilt,
      forward: 3 * aimed - 3.37 * call + 8.2 * rub + 3.38 * tilt,
      lean: this.z,
      yaw: -0.06 * (1 - aimed) + 0.546 * this.h,
      pitch: 0.041 - 0.239 * this.k + 0.028 * aimed,
      roll:
        (-0.084 + 0.038 * wind) * (1 - aimed) -
        0.112 * this.z -
        0.204 * rub * this.cuddle +
        0.088 * call +
        0.316 * tilt * this.side +
        0.074 * proud,
      eyeX: clamp(0.083 * (1 - aimed) + 0.637 * this.x - 0.281 * this.h, -0.463, 0.463),
      eyeY: clamp(0.077 + 0.653 * this.y - 0.18 * this.k, -0.438, 0.38),
      blink,
      leftEar: 0.067 + 0.42 * twitch - 0.09 * watch + 0.21 * call + 0.383 * tilt + 0.138 * proud,
      rightEar: 0.127 - 0.07 * twitch + 0.124 * Math.sin(t * 2) + 0.26 * flash - 0.076 * tilt + 0.23 * proud,
      angle: listen,
      dilation: 0.704 * aimed + 0.64 * flash - 0.334 * rub + 0.937 * tilt,
      alert: aimed - startle + tilt,
      focus: aimed,
      reach: aimed - 0.376 * rub,
      tip: 0.77 * aimed + 0.33 * rub,
      leftPad: Math.max(pat, 0.417 * tilt),
      rightPad: Math.max(0.544 * proud, Math.min(0.88, rub)),
      flick: 0.28 * edge(ball, 0.144, 0.47) - 0.126 * edge(ball - 0.29, 0.152, 0.456),
      wave: wind + 0.426 * rub,
    });
    return { ms, hit: moment, ball, aimed, blink, pet };
  }
}
