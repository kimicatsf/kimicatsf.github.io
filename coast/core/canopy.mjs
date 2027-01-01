// Rain exposure at the glass and ground. Project the world point
// onto the deck's cross axis. This part of the circuit bends through
// the crossing, so a station offset is not a lateral distance.
import { CROSSING, BEARING } from './landmarks.mjs';
import { PORTALS } from './bore.mjs';
import { band, smooth } from './math.mjs';
export const FULL = 11,
  OPEN = 22,
  THROUGH = 0.14;
const u = -Math.sin(BEARING),
  v = Math.cos(BEARING);
export function bridge(road) {
  const f = road.frame(CROSSING);
  return { x: f.x, z: f.z, u, v };
}
export function exposed(gate, x, z, s) {
  const [entry, exit] = PORTALS;
  const tunnel = band(s, entry - 3, entry + 5, exit - 5, exit + 5);
  const distance = (x - gate.x) * gate.u + (z - gate.z) * gate.v;
  const under = Math.abs(s - CROSSING) < 120 ? 1 - smooth(FULL, OPEN, Math.abs(distance)) : 0;
  return (1 - tunnel) * (1 - (1 - THROUGH) * under);
}
