import { pathToFileURL } from 'node:url';
import { rolling } from './measure.mjs';
import { RATE } from '../../coast/core/step.mjs';

// Compare identical warm cars at a fixed road speed on pavement. Preset a
// full layer on zero, two or four tires. No differing run-up, temperatures,
// polish, wheel speeds or suspension response from crossing a real seam.
export function carryStop(side = 'clean', abs = true, kph = 100) {
  const { c, tick } = rolling({ aids: { abs } }, kph);
  for (const w of c.wheels) {
    if (side !== 'both' && side !== (w.side < 0 ? 'left' : 'right')) continue;
    w.temp.grit.fill(1);
    w.temp.coverage = 1;
  }
  let yaw = 0;
  for (let i = 1; i <= RATE * 10; i++) {
    tick({ brake: 1 });
    if (Math.abs(c.wu) > Math.abs(yaw)) yaw = c.wu;
    if (c.speed < 0.1) return { x: c.x, z: c.z, seconds: i / RATE, yaw, wheels: c.wheels };
  }
  throw Error('The test car did not stop');
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const rows = [];
  for (const abs of [true, false])
    for (const side of ['clean', 'left', 'right', 'both']) {
      const { x, z, seconds, yaw } = carryStop(side, abs);
      rows.push({
        ABS: abs,
        grit: side,
        '100–0 m': x.toFixed(3),
        'offset m': z.toFixed(3),
        'peak yaw °/s': ((yaw * 180) / Math.PI).toFixed(2),
        'time s': seconds.toFixed(3),
      });
    }
  console.table(rows);
}
