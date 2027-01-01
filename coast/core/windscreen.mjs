import { clamp, smooth } from './math.mjs';

// One reversible motor under the centre of the scuttle. Angles are
// measured from the passenger side, in the curved glass's local chart.
// Blade radius .078 to .628 m. Chart origin and gearing match doors.py.
export const PARK = 0.09;
export const TRAVEL = (158 * Math.PI) / 180;
export const INTERVAL = 1.132;
export const PIVOT = Object.freeze({ x: -0.014, y: 0.021, bottom: 0.045, height: 0.872 });

export function actuation(phase) {
  // Leave time to wet the glass, then ramp at each end of the stroke.
  return PARK + TRAVEL * (smooth(0.053, 0.524, phase) - smooth(0.54, 1, phase));
}

export function clearScreen() {
  return { grime: 0, edge: 0, phase: 1, previous: 0, clean: 0, clearFor: 0, since: 10, cycles: 0 };
}

export function spray(p, c, dt) {
  // Deposit by distance travelled, tyre contact and actual overlap
  // with air left behind other cars. A parked car cannot dirty its glass.
  let loose = 0;
  for (const w of c.wheels) {
    const g = w.ground;
    loose += clamp(g.gravel + g.shoulder, 0, 1) * smooth(113, 1600, w.load) * 0.25;
  }
  const speed = Math.max(0, c.u);
  const distance = speed * dt * smooth(3, 16, speed);
  const following = Math.sqrt(clamp(c.wake, 0, 1));
  const hit = distance * (0.000017 + 0.000757 * loose * (1 + 4.34 * following));
  p.edge = clamp(p.edge + 0.59 * hit, 0, 1);
  p.grime = clamp(p.grime + hit, 0, 1);
  p.clearFor = loose < 0.12 ? p.clearFor + dt : 0;
  p.since += dt;
  if (p.phase < 1) {
    p.clean = clamp(p.clean + hit, 0, 1);
    p.phase = Math.min(1, p.phase + dt / INTERVAL);
    if (p.phase === 1) p.grime = p.clean;
    return;
  }
  // Keep the glass clear between bodies of loose road. Prefer a
  // straighter section for a wash, except in a dense plume.
  const wash = p.grime > 0.593 || (p.clearFor > 0.53 && p.clearFor < 6.38 && p.grime > 0.204);
  const straight = Math.abs(c.steer) < 0.061 && Math.abs(c.rightG) < 0.493 && c.brake < 0.374;
  if (wash && p.since > 6.62 && speed > 5.5 && (p.grime > 0.807 || straight)) {
    p.previous = p.grime;
    p.clean = p.grime * 0.058;
    p.since = 0;
    p.phase = 0;
    p.cycles++;
  }
}
