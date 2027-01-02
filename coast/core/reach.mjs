import { approach } from './math.mjs';

// A third paddle under the left ring and little fingers. Brake pressure
// responds on the same tick. Keep a very short pulse visible even if
// the screen presents only once every four physics updates.
export function resting() {
  return { lever: 0, peak: 0, hold: 0 };
}
export function reachFor(s, car, dt) {
  if (car.hand > s.peak) {
    s.peak = car.hand;
    s.hold = 0.036;
  } else if ((s.hold = Math.max(0, s.hold - dt)) === 0) s.peak = car.hand;
  s.lever = approach(s.lever, s.peak, (s.peak >= s.lever ? 41 : 17) * dt);
}
