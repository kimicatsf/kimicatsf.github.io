// Shared footprints keep retaining walls, buildings and survey grades
// together. Local x runs along the facade. Positive z goes into the lot.
import { cutAndFill } from './serviceSite.mjs';
import { promontory } from './cape.mjs';
import { terrace } from './cantonment.mjs';
import { mix, smooth } from '../../../coast/core/math.mjs';
import { BEARING, CROSSING, deckY } from '../../../coast/world/span.mjs';
export const fort = {
  s: 1253,
  d: 16.2,
  y: 11.72,
  angle: (-39 * Math.PI) / 180,
  corners: [
    [-33, 0],
    [26, 0],
    [39, 8],
    [33, 19],
    [12, 27],
    [-13, 34],
    [-28, 27],
    [-35, 16],
  ],
};
function site(road, { s, d, angle }) {
  const p = road.at(s, d);
  const a = Math.cos(angle),
    b = Math.sin(angle);
  return {
    u: (x, z) => (x - p.px) * a + (z - p.pz) * b,
    v: (x, z) => (z - p.pz) * a - (x - p.px) * b,
  };
}

export function gradeSites(road) {
  const park = cutAndFill(road);
  const batt = site(road, fort),
    approach = site(road, { s: CROSSING, d: 0, angle: BEARING });
  return (x, z, y, margin) => {
    if (x < 222 && z > 332 && z < 627 && margin > 1.5) return promontory(x, z, y);
    if (x < 954) y = park(x, z, terrace(x, z, y, margin), margin);
    if (margin < 1.5 || x < 954 || x > 1272 || z < 0 || z > 426) return y;
    const u = batt.u(x, z),
      v = batt.v(x, z);
    if (u > -65 && u < 69 && v < 67) {
      let d = -Infinity;
      for (let i = 0; i < fort.corners.length; i++) {
        const [a, b] = fort.corners[i],
          [p, q] = fort.corners[(i + 1) % fort.corners.length];
        d = Math.max(d, ((q - b) * (u - a) - (p - a) * (v - b)) / Math.hypot(p - a, q - b));
      }
      y = mix(y, fort.y - 0.14 - 0.72 * smooth(0.21, 4.4, d), smooth(1.5, 3, margin) * smooth(19, 4.6, d));
    }
    const t = approach.u(x, z),
      off = Math.abs(approach.v(x, z));
    if (t < -96 && t > -374 && off < 76) {
      const rock = 81.6 + 9 * Math.cos((t + 251) * 0.021) - 0.14 * off;
      const entrance = smooth(-213, -231, t);
      const cut = mix(Math.min(y, deckY(t) - 11.4), Math.max(y, rock), entrance);
      y = mix(
        y,
        cut,
        smooth(18, 57, margin) * smooth(-367, -296, t) * smooth(-96, -146, t) * smooth(62, 16, off),
      );
    }
    return y;
  };
}
