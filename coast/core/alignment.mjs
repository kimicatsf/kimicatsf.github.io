import { clamp } from './math.mjs';
import { atan, cos, sin } from './scalar.mjs';
import { WHEEL_INERTIA } from './tire.mjs';

const rad = Math.PI / 180;
// One setup stays bolted to the car for the entire mixed-surface route.
// Toe is per wheel. Wishbone gain is radians per metre of compression.
export const SETUP = Object.freeze({
  front: Object.freeze({ toe: 0, camber: -2.72 * rad, gain: 0.425, caster: 6.15 * rad }),
  rear: Object.freeze({ toe: 0.118 * rad, camber: -2.02 * rad, gain: 0.354, caster: 0 }),
});
const casterSin = sin(SETUP.front.caster);

// Inclination is positive when the top of the tire leans to the driver's
// right. Static negative camber leans both wheels towards the centreline.
// Positive caster tips both fronts into the corner as the rack moves.
export function orient(w, tangent, length) {
  const spec = w.front ? SETUP.front : SETUP.rear;
  const angle = w.front ? atan(tangent / (1 - (tangent * w.d) / length)) : 0;
  const steer = (w.steer = angle - w.side * spec.toe);
  const cs = cos(steer),
    sn = sin(steer);
  const gamma = (w.camber =
    w.side * (spec.camber - spec.gain * clamp(w.q, -0.105, 0.09)) + (w.front ? casterSin * sn : 0));
  const cg = cos(gamma);
  // Driver's right, in sprung coordinates (F,U,R). Positive scalar wheel
  // speed is rotation about the *negative* of this unit axis.
  const axis = w.axis;
  w.pf = axis.x;
  w.pu = axis.y;
  w.pr = axis.z;
  axis.x = -sn * cg;
  axis.y = -sin(gamma);
  axis.z = cs * cg;
}

export function alignment(w, c, normalF, normalU, normalR) {
  const axis = w.axis;
  w.inclination = -(normalF * axis.x + normalU * axis.y + normalR * axis.z);
  // Intersection of the road and wheel planes. Steering on the side
  // of a bank must stay tangent to the actual local contact plane.
  const a = normalU * axis.z - normalR * axis.y;
  const b = normalR * axis.x - normalF * axis.z;
  const d = normalF * axis.y - normalU * axis.x;
  const { F, U, R } = c;
  const f = w.forward;
  const k = 1 / Math.sqrt(a * a + b * b + d * d);
  f.x = (a * F.x + b * U.x + d * R.x) * k;
  f.y = (a * F.y + b * U.y + d * R.y) * k;
  f.z = (a * F.z + b * U.z + d * R.z) * k;
}

// React the change in wheel angular momentum on the body. The moving
// spindle contributes even if the spin rate stays perfectly constant.
// Body rotation enters once through omega cross H, steering and wishbone
// motion through the change in the body's local axle direction.
export function reaction(b, c, w, oldSpin, dt) {
  const n = w.ground;
  const { F, U, R, wf, wu, wr } = c;
  const { x, y, z } = w.axis;
  const inertia = w.inertia ?? WHEEL_INERTIA;
  const rate = inertia / dt;
  const J = 0.5 * inertia * (oldSpin + w.spin);
  const M = w.align;
  b[2] +=
    rate * (x * w.spin - w.pf * oldSpin) + J * (wu * z - wr * y) + M * (n.nx * F.x + n.ny * F.y + n.nz * F.z);
  b[3] +=
    rate * (y * w.spin - w.pu * oldSpin) + J * (wr * x - wf * z) + M * (n.nx * U.x + n.ny * U.y + n.nz * U.z);
  b[4] +=
    rate * (z * w.spin - w.pr * oldSpin) + J * (wf * y - wu * x) + M * (n.nx * R.x + n.ny * R.y + n.nz * R.z);
}
