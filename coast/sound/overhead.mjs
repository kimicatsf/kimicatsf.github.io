// One analytic flight path for visible aircraft, acoustic image and
// replay. At 300 m a propeller can be more than 40 m past the position
// from which the sound arriving at the driver was emitted.
import { passAt, PROPELLER_RPM, AIRSPEED } from '../core/airshow.mjs';
import { smooth, clamp } from '../core/math.mjs';
import { SOUND_SPEED, panFor, distance } from './geometry.mjs';

export function overhead(m, t, terrain, a, j, p = {}) {
  if (!(t > -19 && t < 32)) return;
  let age = 0,
    d = 0,
    ray = 0,
    dx = 0,
    dy = 0,
    dz = 0;
  // Solve |p(t-age) - m(t)| = c * age with Newton's method. The
  // denominator also gives the fractional shift of a moving source.
  for (let i = 0; i < 4; i++) {
    passAt(t - age, p);
    d = Math.max(0.001, distance(m, p));
    if (!i && d > 1134) return;
    dx = (p.x - m.x) / d;
    dy = (p.y - m.y) / d;
    dz = (p.z - m.z) / d;
    ray = dx * p.vx + dy * p.vy + dz * p.vz;
    age += (d - SOUND_SPEED * age) / (SOUND_SPEED + ray);
  }
  if (d > 960) return;
  const closing = dx * m.vx + dy * m.vy + dz * m.vz;
  const rate = clamp((SOUND_SPEED + closing) / (SOUND_SPEED + ray), 0.57, 1.58);
  let cover = 0;
  if (terrain)
    for (let k = 1; k < 28; k++) {
      const u = (k * d) / 28;
      cover = Math.max(cover, terrain.at(m.x + u * dx, m.z + u * dz) - (m.y + u * dy));
      if (cover > 5) break;
    }
  a[j] = Math.min(1.18, 164 / (d + 36)) * smooth(960, 525, d) * (1 - 0.853 * smooth(0, 5, cover));
  a[j + 1] = panFor(m, p.x, p.y, p.z, d);
  a[j + 2] = rate * (PROPELLER_RPM / 60);
  a[j + 3] = clamp(ray / AIRSPEED, -1, 1);
  return age;
}
