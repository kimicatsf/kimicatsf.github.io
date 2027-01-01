// Step-size sensitivity. Keep input and measurement clocks at 120 Hz and
// change only integration. The higher-rate run is a numerical reference,
// not a vehicle measurement. Open stand, no walls, traffic or loose ruts.
import { pathToFileURL } from 'node:url';
import { rolling } from './measure.mjs';
import { controls, DT, RATE, SUBSTEPS } from '../../coast/core/step.mjs';
import { integrate, synchronize } from '../../coast/core/rig.mjs';

export const maneuvers = [
  { name: 'Launch', kph: 0, gear: 1, pedal: { throttle: 1 }, time: 4.8 },
  { name: 'Coast', kph: 166, gear: 5, pedal: {}, time: 7.5 },
  { name: 'ABS', kph: 142, gear: 4, pedal: { brake: 1 }, time: 9.5 },
  { name: 'Light brake', kph: 100, gear: 3, pedal: { brake: 0.26 }, time: 9.5 },
  { name: 'Hill hold', grade: 0.09, kph: 0, gear: 1, pedal: { brake: 1 }, time: 2 },
  { name: 'Steer', kph: 117, gear: 4, pedal: { rack: 0.051, throttle: 0.32 }, time: 1.85 },
  { name: 'Grit', kph: 100, gear: 3, pedal: { brake: 1 }, time: 9.5, grit: true },
];

export function sample({ kph, gear, grade = 0, pedal, time, grit = false }, gravel, steps = SUBSTEPS) {
  const { c, road } = rolling({ gravel, grade }, kph, gear);
  if (grit)
    for (const w of c.wheels) {
      w.temp.grit.fill(1);
      w.temp.coverage = 1;
    }
  let load = 0,
    yaw = 0,
    elapsed = 0;
  for (let i = 0; i < Math.round(RATE * time); i++) {
    controls(c, pedal);
    for (let j = 0; j < steps; j++) integrate(c, road, DT / steps);
    synchronize(c, road);
    elapsed = (i + 1) * DT;
    for (const w of c.wheels) load = Math.max(load, w.load);
    yaw = Math.max(yaw, Math.abs(c.wu));
    if (pedal.brake && kph && c.speed < 0.1) break;
  }
  return { x: c.x, z: c.z, speed: c.speed * 3.6, load, yaw, elapsed };
}

export function checks() {
  const rows = [];
  for (const test of maneuvers)
    for (const gravel of test.grit ? [0] : [0, 1]) {
      const value = sample(test, gravel),
        fine = sample(test, gravel, 4 * SUBSTEPS);
      const diff = Object.fromEntries(Object.keys(value).map((k) => [k, Math.abs(value[k] - fine[k])]));
      rows.push({ name: test.name, surface: gravel ? 'loose' : 'dry', value, fine, diff });
    }
  return rows;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const round = (x) => Number(x.toFixed(4));
  console.log('Solver at', SUBSTEPS * RATE, 'Hz vs', SUBSTEPS * RATE * 4, 'Hz, absolute differences');
  console.table(
    checks().map(({ name, surface, value, fine, diff: d }) => ({
      name,
      surface,
      'run m': round(value.x),
      'fine m': round(fine.x),
      'Δ x m': round(d.x),
      'Δ z m': round(d.z),
      'Δ km/h': round(d.speed),
      'Δ load N': round(d.load),
      'Δ yaw rad/s': round(d.yaw),
      'Δ time ms': round(d.elapsed * 1000),
    })),
  );
}
