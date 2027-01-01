// Uniform sheet of water with steady replenishment. Isolate water depth
// by keeping this pad free of paint, local drainage and polished grooves.
// Start each run on a fresh lane. The front tires clear a path for the rear.
import { pathToFileURL } from 'node:url';
import { launch, stop } from './measure.mjs';
import { steps } from './handling.mjs';
import { Sheet, HEIGHT } from '../../coast/core/sheet.mjs';

export function dampLane(gravel, mm) {
  const water = new Sheet({ length: HEIGHT });
  water.base = new Uint8Array(water.base.length).fill(Math.round(50 * Math.sqrt(mm)));
  const track = water.patch.bind(water);
  water.patch = (w, dt) => {
    track(w, dt);
    w.marking = 0;
  };
  return { gravel, sweep: { water, contact: () => {}, read: () => 0 } };
}
export function compare(gravel, mm) {
  const run = () => dampLane(gravel, mm);
  const { hundred } = launch(run());
  const brake = stop(run());
  const lock = stop({ ...run(), aids: { abs: false } });
  const fast = stop(run(), 142);
  const turn = steps(run()).reduce((peak, x) => (peak.g > x.g ? peak : x));
  return { gravel, mm, hundred, brake: brake.s, lock: lock.s, fast: fast.s, g: turn.g, radius: turn.radius };
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const report = [];
  for (const gravel of [0, 1])
    for (const mm of [0, 0.16, 0.5776, 1, 2.25]) {
      const row = compare(gravel, mm);
      report.push(Object.fromEntries(Object.entries(row).map(([k, v]) => [k, +v.toFixed(3)])));
    }
  console.table(report);
}
