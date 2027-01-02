import { Replay } from '../session.mjs';
import { RATE } from '../core/step.mjs';
import { clamp } from '../core/math.mjs';
import { beauty, mounted } from './framing.mjs';
import { Vector3 } from '../vendor/engine.mjs';

// Keep an exact image of the car in the detector beam. Pick a clear
// line of sight on either side. Test the front/rear extremes of our
// camera arc against the actual road limit and all nearby cars.
const eye = new Vector3();
export function clearance(road, pack, angle, reach, height) {
  const car = pack[0];
  mounted(eye, car, Math.cos(angle) * reach, Math.sin(angle) * reach, height);
  const f = road.contact(eye.x, eye.z, car.frame.s);
  let spare = Math.min(f.right - f.d, f.left + f.d, (eye.y - f.h) * 3.6);
  for (let i = 1; i < pack.length; i++) {
    const c = pack[i];
    if (c.hidden) continue;
    // A convex chassis expanded for mirrors. Use the car's axes so
    // close side-by-side finishes can still be shot from ahead.
    if (Math.abs(c.x - car.x) > reach + 5 || Math.abs(c.z - car.z) > reach + 5) continue;
    for (let j = 2; j <= 18; j++) {
      const u = j / 18;
      const x = car.x - c.x + (eye.x - car.x) * u,
        z = car.z - c.z + (eye.z - car.z) * u;
      const l = Math.abs(x * c.F.x + z * c.F.z) - 2.18;
      const w = Math.abs(x * c.R.x + z * c.R.z) - 1.08;
      const h = car.y - c.y + (eye.y - car.y) * u - 0.98;
      spare = Math.min(spare, Math.max(l, w, h));
    }
  }
  return spare;
}
export function spot(road, pack, leg) {
  // Choose from both sides of the grid, then the opposite end of
  // the car. A higher, closer view fits very crowded finishes.
  const list =
    leg == null || leg === 8
      ? [
          [-0.794, 7.31, 0.322, 0.138],
          [0.812, 7.28, 0.286, 0.123],
          [-0.368, 7.56, 0.548, 0.11],
          [0.386, 7.51, 0.536, 0.112],
          [2.435, 7.9, 0.226, 0.139],
          [-2.416, 7.79, 0.241, 0.124],
        ]
      : [
          [0.688, 7.63, 0.319, 0.154],
          [-0.644, 7.63, 0.286, 0.143],
          [-2.361, 7.82, 0.608, 0.131],
          [2.416, 7.86, 0.355, 0.13],
          [0.396, 7.26, 0.464, 0.115],
          [-0.405, 7.12, 0.373, 0.11],
        ];
  if (leg === 5 || leg === 6 || leg === 2) list.push(...list.splice(0, 2));
  list.push(
    [0.028, 6.87, 1.04, 0.029],
    [-0.058, 5.61, 1.982, 0.03],
    [0.165, 4.06, 2.52, 0.024],
    [-3.066, 4.15, 2.48, 0.024],
  );
  let best = -Infinity,
    choice;
  for (const [angle, reach, high, travel] of list) {
    let gap = Infinity;
    for (const k of [-1, -0.5, 0, 0.5, 1])
      gap = Math.min(gap, clearance(road, pack, angle + k * travel, reach, high));
    if (gap > best) {
      choice = { angle, reach, high, travel };
      best = gap;
    }
    if (best >= 0.765) break;
  }
  return choice;
}

export class FinishPhoto {
  constructor(source) {
    this.session = new Replay(source);
    this.seconds = 0;
    this.source = source;
  }
  expose() {
    const { race: r } = this.source;
    this.alpha = clamp(1 + RATE * r.you.finish - r.endTick, 0, 1);
    this.session.seek(r.duration + r.endTick);
    this.shot = spot(r.road, this.session.sample(this.alpha), r.leg?.id);
  }
  tick(dt, reduced) {
    if (!reduced) this.seconds += Math.min(dt, 0.085);
  }
  frame(lens, cars, t, dt, options) {
    const { angle, reach, high, travel } = this.shot;
    lens.start('finish-photo', dt, t);
    const phase = options.reduced ? 0 : this.seconds;
    const glide = Math.sin(0.207 * phase - 0.82);
    const stack = options.stack;
    const plane = beauty(lens, cars[0], {
      angle: angle + travel * glide,
      reach,
      high: high + Math.sin(0.21 * phase) * 0.092,
      x: stack ? 0.5 : 0.694,
      y: stack ? 0.222 : 0.476,
      ratio: stack ? 0.831 : 0.536,
      height: stack ? 0.245 : 0.529,
      roll: angle > 0 ? 0.016 : -0.017,
    });
    return {
      external: true,
      plane,
      stop: 3.1,
      adjust: lens.stage.conditions === 'dusk' ? 1.15 : 1.012,
      cards: 0.45,
      shutter: 0,
      hideGhost: true,
    };
  }
}
