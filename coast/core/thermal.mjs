import { clamp, smooth } from './math.mjs';
import { AMBIENT, rubber, treadHeat } from './rubber.mjs';
import { ROLL_RADIUS, WHEEL_INERTIA } from './tire.mjs';

// Simulation temperatures are degrees Celsius. Power in watts, capacity
// in J/K. Values represent a single 278 × 22 mm vented iron rotor.
// Two nodes distinguish the short hot flash at the pad track from bulk
// temperature. A third represents the pads, caliper and bridge hardware.
export const AIR = AMBIENT;
export const CAPACITY = Object.freeze({ face: 404, disc: 1360, caliper: 2140 });
const { abs, max, sign, sqrt } = Math;
const RAD = 5.670374419e-8 * 0.3;
const fourth = (v) => v * v * (v * v);
const AMBIENT4 = fourth(273.15 + AIR);
const radiation = (t, area) => RAD * area * (fourth(t + 273.15) - AMBIENT4);

export function conditioned() {
  return { ...rubber(), face: 149, disc: 149, caliper: 64, power: 0, sink: 0, bite: 1 };
}

// Approximate a competition compound with a broad plateau. Decreasing
// pedal authority above the working range does not override the ABS.
export function padBite(face) {
  return 1 - 0.112 * (1 - smooth(28, 138, face)) - 0.47 * smooth(738, 1010, face);
}

// A locked wheel no longer rubs the pads. The road can still heat the
// stationary piece of tread. Account for the last fraction of rotation
// on the exact substep that brings a wheel to rest.
export function brakePower(w, before, dt) {
  const torque = w.brakeTorque;
  if (!torque) return 0;
  const after = w.spin;
  if (before === 0 || before * after > 0) return torque * abs(before + after) * 0.5;
  const radius = w.radius ?? ROLL_RADIUS;
  const retard = torque + radius * w.load * w.rolling - sign(before) * (w.driveTorque - radius * w.fx);
  const elapsed = clamp((abs(before) * (w.inertia ?? WHEEL_INERTIA)) / (dt * max(0.001, retard)), 0, 1);
  return torque * 0.5 * (abs(before) * elapsed + abs(after) * (1 - elapsed));
}

// Air reaches the front ducts more directly than the rear. Vane pumping
// follows wheel speed independently of the duct flow past the body.
export function exchange(t, power, airSpeed, rimSpeed, front, dt) {
  const { face, disc, caliper } = t;
  const through = (front ? 0.67 : 0.45) * airSpeed + 0.33 * rimSpeed;
  const forced = (3.69 * through) / sqrt(sqrt(max(1, through)));
  const faceAir = (7.2 + forced) * 0.076 * (face - AIR) + radiation(face, 0.076);
  const vanes = (7.2 + forced * 1.31) * 0.114 * (disc - AIR) + radiation(disc, 0.016);
  const bodyAir = (2.15 + 1.98 * sqrt(through)) * (caliper - AIR);
  const intoDisc = 698 * (face - disc);
  const intoCaliper = 3.93 * (disc - caliper);
  const share = 0.95 * power;
  t.face += (dt * (share - intoDisc - faceAir)) / CAPACITY.face;
  t.disc += (dt * (intoDisc - intoCaliper - vanes)) / CAPACITY.disc;
  t.caliper += (dt * (power - share + intoCaliper - bodyAir)) / CAPACITY.caliper;
  t.sink = faceAir + vanes + bodyAir;
  t.power = power;
  t.bite = padBite(t.face);
}
export function updateThermal(w, spin, airSpeed, dt) {
  const power = brakePower(w, spin, dt);
  const rimSpeed = abs(w.spin) * w.radius;
  const t = w.temp;
  const rimHeat = 2.91 * (t.caliper - t.liner);
  exchange(t, power, airSpeed, rimSpeed, w.front, dt);
  t.caliper -= (dt * rimHeat) / CAPACITY.caliper;
  treadHeat(t, w, AIR, airSpeed, rimSpeed, rimHeat, dt);
}
