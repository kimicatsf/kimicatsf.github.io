import { clamp, smooth } from './math.mjs';

// A stack of laminated tear-offs. Grime and rain live on the driver,
// so jumps in a replay and switching cameras cannot clean a visor.
export const FILMS = 8;
export const INTERVAL = 0.646;
export function clearScreen() {
  return {
    grime: 0,
    edge: 0,
    clean: 0,
    previous: 0,
    phase: 1,
    since: 10,
    clearFor: 0,
    cycles: 0,
    rain: 0,
    mist: 0,
    flow: 0,
    travel: 0,
    total: 0,
    burden: 0,
    lifted: 0,
  };
}

// The drop clock advances with collected water. A second clock drives
// run-off, which continues under cover. Faster air increases impingement
// but also strips the sheet. Fine spray lingers in a slipstream.
function wet(p, c, dt, incoming, speed, following) {
  let depth = 0;
  for (const w of c.wheels) depth += 0.25 * (w.water || 0);
  p.mist = following * smooth(5, 26, speed) * smooth(0.02, 0.81, depth);
  p.rain = incoming;
  const flow = smooth(1, 48, speed) * (1 - 0.32 * following);
  p.flow += (flow - p.flow) * Math.min(1, dt * 3.51);
  p.travel += dt * (0.018 + p.flow * 0.78);
  const dose = dt * (incoming * (0.581 + flow * 0.958) + p.mist * 1.83);
  p.total += dose;
  p.burden = Math.min(1.3, (p.burden + dose) / (1 + dt * (0.51 + 2.73 * p.flow)));
}

export function spray(p, c, dt, incoming = null) {
  let loose = 0;
  for (const w of c.wheels) {
    const g = w.ground;
    loose += clamp(g.gravel + g.shoulder, 0, 1) * smooth(113, 1600, w.load) * 0.25;
  }
  const speed = Math.max(0, c.u);
  const distance = speed * dt * smooth(3, 16, speed);
  const following = Math.sqrt(clamp(c.wake, 0, 1));
  if (incoming != null) wet(p, c, dt, incoming, speed, following);
  const hit = distance * (0.000017 + 0.000757 * loose * (1 + 4.34 * following));
  p.edge = clamp(p.edge + 0.59 * hit, 0, 1);
  p.grime = clamp(p.grime + hit, 0, 1);
  p.clearFor = loose < 0.12 ? p.clearFor + dt : 0;
  p.since += dt;
  if (p.phase < 1) {
    p.clean = clamp(p.clean + hit, 0, 1);
    const last = p.phase;
    p.phase = Math.min(1, p.phase + dt / INTERVAL);
    // The new film is exposed during the second half of the pull.
    if (last < 0.54 && p.phase >= 0.54) {
      p.lifted = p.burden;
      p.burden = 0;
    }
    if (p.phase === 1) p.grime = p.clean;
    return;
  }
  // Water beads can leave on their own. Preserve the limited clean
  // sheets for solid debris. Never reach up mid-turn or under braking.
  const due = p.grime > 0.593 || (p.clearFor > 0.53 && p.clearFor < 6.38 && p.grime > 0.204);
  const safe =
    Math.abs(c.steer) < 0.061 && Math.abs(c.rightG) < 0.493 && c.brake < 0.374 && (c.hand || 0) < 0.01;
  if (due && safe && p.since > 6.62 && speed > 5.5 && p.cycles < FILMS) {
    p.previous = p.grime;
    p.clean = 0;
    p.since = 0;
    p.phase = 0;
    p.cycles++;
  }
}
