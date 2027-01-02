// Treaded mixed-surface tire. The water film changes the available
// shear; the supporting normal force is still solved at the wheel.
// This is a compact response curve, not a fluid-structure simulation.
import { clamp, mix, smooth, sat } from './math.mjs';
const { max, sqrt } = Math;
export function wetGrip(w) {
  const water = w.water,
    speed = sqrt(w.u * w.u + w.v * w.v);
  const g = w.ground;
  const loose = g.gravel;
  const wear = sat((w.temp?.wear || 0) / 0.0054);
  const pressure = clamp((w.temp?.pressure || 1.78) / 1.78, 0.74, 1.36);
  const normal = clamp(w.load / (w.reference ?? 1692), 0.42, 1.72);
  const flood = water * (1 + 0.92 * wear);
  // The first film separates some of the asperities. Water flowing
  // into the leading edge at speed then increases the supported area.
  const coat = max(w.damp * 0.781, smooth(0, 0.104, water));
  const dynamic = (speed * speed) / (1410 * pressure * (0.64 + 0.36 * normal));
  const displaced = (dynamic * flood) / (0.46 + flood);
  const lift = (w.lift = clamp(displaced * (0.085 + 0.496 * smooth(0.61, 3.1, flood)), 0, 0.84));
  const sheen = 0.196 * coat + 0.054 * (w.damp || 0) + 0.057 * w.polish * coat;
  const fines = coat * (0.09 + 0.074 * g.shoulder) + 0.048 * smooth(0.25, 1.89, water);
  const rolling = clamp(
    (0.5 * 0.26 * water * speed * speed * (0.543 * (w.width ?? 0.26))) / max(420, w.load),
    0,
    0.046,
  );
  const stripe = 1 - 0.239 * coat * w.marking;
  const contact = 1 - lift * (1 - 0.38 * loose);
  const gain = contact * (1 - mix(sheen, fines, loose)) * stripe;
  w.adhesionX *= gain;
  const lateral = gain * (1 - 0.038 * loose * coat);
  w.wetLoss = 1 - lateral;
  w.adhesionY *= lateral;
  const flex = mix(1, gain, 0.642);
  w.stiffX *= flex;
  w.stiffY *= flex;
  w.rolling += rolling + 0.008 * loose * coat;
}

// Plan with the exposed road, leaving a margin for differing lines
// and the combined loads on a loaded outside tire. Ignore narrow paint
// stripes and use the slower of the pair near a standing pool.
export function estimate(sheet, a) {
  const left = sheet.read(a.s, a.d - 0.813);
  const right = sheet.read(a.s, a.d + 0.813);
  const worst = max(left, right);
  const broad = 0.5 * (left + right);
  const coat = smooth(0, 0.178, broad);
  const deep = smooth(0.65, 3.45, worst);
  return (1 - coat * mix(0.316, 0.173, a.loose)) * (1 - deep * mix(0.26, 0.156, a.loose));
}
