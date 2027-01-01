// Independent straight-line and tow tests on level pavement. The rig has
// no sides, no racing line and no ambient air until an experiment sets it.
import { pathToFileURL } from 'node:url';
import { rolling } from './measure.mjs';
import { DT, RATE } from '../../coast/core/step.mjs';
import { slipstream } from '../../coast/core/wake.mjs';
import { aerodynamics } from '../../coast/core/aero.mjs';

export function steady(kph, windX = 0, windZ = 0, wake = 0) {
  const { c, road } = rolling({}, kph, 5);
  road.wind = (x, z, t, scale, p) => {
    p.x = windX;
    p.z = windZ;
  };
  c.wake = wake;
  return aerodynamics(c, road, 0);
}

export function gust(windZ = 6) {
  const { c, road, tick } = rolling({}, 162, 5);
  road.wind = (x, z, t, scale, p) => {
    p.x = 0;
    p.z = x > 9 ? windZ : 0;
  };
  const sample = {};
  for (let i = 1; i <= 2 * RATE; i++) {
    tick({});
    if ([RATE / 5, RATE / 4, RATE, 2 * RATE].includes(i)) {
      const { front, rear, yaw, side } = c.air;
      sample[i * DT] = {
        front: front.z,
        rear: rear.z,
        yaw,
        side,
        speed: c.speed,
        offset: c.frame.d,
        steer: c.steer,
      };
    }
  }
  return sample;
}

export function tow(windZ, offsets) {
  // A kinematic fixture isolates the spatial response of the tow.
  // All cars move straight at 45 m/s despite the wind.
  const pack = [0, ...offsets].map((z) => {
    const { c } = rolling({}, 162, 5);
    c.z = z;
    c.air.rear.z = windZ;
    return c;
  });
  for (let i = 0; i < 2 * RATE; i++) {
    for (const [j, c] of pack.entries()) c.x = i * 45 * DT - (j ? 22 : 0);
    slipstream(pack, true, DT);
  }
  return pack.slice(1).map((c) => c.wake);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  console.log('162 km/h, step into a 6 m/s crosswind at x=9 m, steering held straight');
  console.table(gust());
  const offsets = Array.from({ length: 17 }, (_, i) => (i - 8) * 0.375);
  const left = tow(-6, offsets),
    calm = tow(0, offsets),
    right = tow(6, offsets);
  console.log('Fraction of full tow, 22 m centre to centre');
  console.table(offsets.map((metres, i) => ({ metres, left: left[i], calm: calm[i], right: right[i] })));
}
