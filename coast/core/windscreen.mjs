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

export const SECTORS = 128;
export function clearScreen() {
  return { grime: 0, edge: 0, phase: 1, previous: 0, clean: 0, clearFor: 0, since: 10, cycles: 0 };
}

// One monotonic rain counter, plus the value at the last blade
// crossing for each strip of glass. Camera frame rate does not affect
// which drops survive, including when a replay begins mid-stroke.
function wetPane(p, c, dt, incoming, speed, following) {
  if (!p.wipe) {
    p.wipe = new Float32Array(SECTORS);
    p.total = incoming * 0.48;
    p.burden = 0;
    p.since = 0.73;
    p.flow = 0;
  }
  let depth = 0;
  for (const w of c.wheels) depth += 0.25 * (w.water || 0);
  const travel = smooth(0, 41, speed);
  const mist = following * smooth(5, 26, speed) * smooth(0.02, 0.81, depth);
  p.rain = incoming;
  p.mist = mist;
  const dose = (incoming * (0.581 + travel * 0.958) + mist * 1.413) * dt;
  p.flow += (travel - p.flow) * Math.min(1, dt * 3.51);
  p.total += dose;
  p.burden += dose;
}
function clearArc(p, from, to) {
  const index = (phase) => ((SECTORS - 1) * (actuation(phase) - PARK)) / TRAVEL;
  const a = index(from),
    b = index(to);
  for (
    let i = Math.max(0, Math.floor(Math.min(a, b)));
    i <= Math.min(SECTORS - 1, Math.ceil(Math.max(a, b)));
    i++
  )
    p.wipe[i] = p.total;
}

export function spray(p, c, dt, incoming = null) {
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
  if (incoming != null) wetPane(p, c, dt, incoming, speed, following);
  const hit = distance * (0.000017 + 0.000757 * loose * (1 + 4.34 * following));
  p.edge = clamp(p.edge + 0.59 * hit, 0, 1);
  p.grime = clamp(p.grime + hit, 0, 1);
  p.clearFor = loose < 0.12 ? p.clearFor + dt : 0;
  p.since += dt;
  if (p.phase < 1) {
    p.clean = clamp(p.clean + hit, 0, 1);
    const start = p.phase;
    p.phase = Math.min(1, p.phase + dt / INTERVAL);
    if (p.wipe) clearArc(p, start, p.phase);
    if (p.phase === 1) p.grime = p.clean;
    return;
  }
  // Keep the glass clear between bodies of loose road. Prefer a
  // straighter section for a wash, except in a dense plume.
  const wash = p.grime > 0.593 || (p.clearFor > 0.53 && p.clearFor < 6.38 && p.grime > 0.204);
  const straight = Math.abs(c.steer) < 0.061 && Math.abs(c.rightG) < 0.493 && c.brake < 0.374;
  // In rain, start a new stroke as soon as the collected water
  // warrants it. Finish any stroke in progress on entering shelter.
  const due = p.wipe
    ? p.burden > 0.882 && p.since > 1.237
    : wash && p.since > 6.62 && speed > 5.5 && (p.grime > 0.807 || straight);
  if (due) {
    if (p.wipe) p.burden = 0;
    p.previous = p.grime;
    p.clean = p.grime * 0.058;
    p.since = 0;
    p.phase = 0;
    p.cycles++;
  }
}
