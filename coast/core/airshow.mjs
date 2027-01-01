import { G, sat } from './math.mjs';
import { PORTALS } from './bore.mjs';

// The first call to the camera ship comes from the driver's transponder
// inside Oscar Tunnel. A subsequent lap gets its own pass. A U-turn near
// a timing beam must not restart a pass already in progress.
export function callFlight(s, time, previous = Infinity) {
  if (s < PORTALS[0] + 78 || s > PORTALS[0] + 94) return previous;
  return previous === Infinity || time - previous > 52 ? time + 18.9 : previous;
}

// Analytic middle arc and straight approaches. The pilot blends to
// wings-level over four seconds. Integrate the heading, not the bank,
// through the roll to keep the ground speed constant at the joins.
export const PROPELLER_RPM = 1870;
export const AIRSPEED = 46.4,
  AIR_RADIUS = 368;
const rate = AIRSPEED / AIR_RADIUS;
const span = 4,
  start = Math.PI / (2 * rate) - span / 2;
const heading = (u) => rate * (start + 0.5 * u + (span / (2 * Math.PI)) * Math.sin((Math.PI * u) / span));
const nodes = [0.1834346424956498, 0.525532409916329, 0.7966664774136267, 0.9602898564975363];
const weights = [0.362683783378362, 0.3137066458778873, 0.2223810344533745, 0.1012285362903763];
export function passAt(t, p = {}) {
  const side = t < 0 ? -1 : 1,
    u = Math.abs(t);
  const base = Math.min(u, start) * rate;
  let x = -158 + AIR_RADIUS * (Math.cos(base) - 1);
  let drift = AIR_RADIUS * Math.sin(base),
    theta = base,
    turn = rate;
  if (u > start) {
    const stop = Math.min(u - start, span);
    theta = heading(stop);
    turn *= 0.5 * (1 + Math.cos((Math.PI * stop) / span));
    for (let i = 0; i < 4; i++) {
      const half = 0.5 * stop;
      const a = heading(half * (1 - nodes[i])),
        b = heading(half * (1 + nodes[i]));
      const step = AIRSPEED * half * weights[i];
      x -= step * (Math.sin(a) + Math.sin(b));
      drift += step * (Math.cos(a) + Math.cos(b));
    }
    x -= AIRSPEED * Math.max(0, u - start - span);
  }
  p.x = x;
  p.z = 458 - side * drift;
  // Climb over the cypress treetops after the low pass above the bay.
  const climb = sat((t + 7.4) / 12);
  p.y = 82 + 30 * climb ** 3 * (10 - 15 * climb + 6 * climb ** 2);
  p.vx = -side * AIRSPEED * Math.sin(theta);
  p.vy = 75 * (climb * (1 - climb)) ** 2;
  p.vz = -AIRSPEED * Math.cos(theta);
  p.bank = Math.atan2(turn * AIRSPEED, G);
  return p;
}
