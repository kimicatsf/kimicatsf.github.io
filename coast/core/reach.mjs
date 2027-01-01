import { approach, smooth } from './math.mjs';

// Hydraulic force responds to the controls immediately. Visually, wait until
// the moving glove reaches the handle. Preserve even a one-tick tap during
// the transfer, then let the valve spring return the handle under the palm.
export function resting() {
  return { reach: 0, since: 2, lever: 0, peak: 0 };
}
export function reachFor(s, car, dt) {
  if (car.hand > 0.002) s.since = 0;
  else s.since += dt;
  const pulling = s.since < 0.111;
  s.reach = approach(s.reach, pulling ? 1 : 0, dt * (pulling ? 12.5 : 5.463));
  s.peak = s.reach < 1 ? Math.max(car.hand, s.peak) : approach(s.peak, 0, 12 * dt);
  const target = smooth(0.61, 0.952, s.reach) * Math.max(car.hand, s.peak);
  s.lever = approach(s.lever, target, 19 * dt);
}
