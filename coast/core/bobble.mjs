// Kimi on the dash, a small inverted pendulum with a torsion spring.
// The head pivots where the collar meets the exposed coil (shelf.py).
// We measure acceleration there, including pitch, roll and impacts.
// The ornament cannot apply force back to the car.
import { METRICS } from './formula.mjs';
import { JIG } from './cell.mjs';
import { clamp } from './math.mjs';

const scale = JIG.charmScale;
const [x, fore, base] = JIG.charm;
export const SWIVEL = Object.freeze({ x, y: base + 0.066 * scale, z: -fore });
const length = -SWIVEL.z,
  height = SWIVEL.y - METRICS.sprungHeight,
  offset = SWIVEL.x;
// Scale the surface mass of the hollow casting, retaining the wall
// thickness. The coil is stiffer here to limit travel on the open tub.
const m = 0.019 * scale * scale,
  arm = 0.034 * scale,
  gyr = 0.023 * scale;
const inertia = m * (arm * arm + gyr * gyr);
const drive = (m * arm) / inertia,
  spring = (0.0366 * scale ** 4) / inertia,
  drag = (0.000341 * scale ** 4) / inertia;
const { max, sqrt } = Math;
export const MAX_LEAN = 0.337;

export function figurine() {
  return { ready: false, pitch: 0, roll: 0, wp: 0, ws: 0, wf: 0, wr: 0, vx: 0, vy: 0, vz: 0 };
}

export function rock(s, c, dt) {
  const { F, U, R, wf, wu, wr } = c;
  const f = wu * offset - wr * height;
  const u = wr * length - wf * offset;
  const r = wf * height - wu * length;
  const vx = c.vx + F.x * f + U.x * u + R.x * r;
  const vy = c.vy + F.y * f + U.y * u + R.y * r;
  const vz = c.vz + F.z * f + U.z * u + R.z * r;
  if (s.ready) {
    const ax = (vx - s.vx) / dt,
      ay = (vy - s.vy) / dt + 9.80665,
      az = (vz - s.vz) / dt;
    const fore = ax * F.x + ay * F.y + az * F.z;
    const right = ax * R.x + ay * R.y + az * R.z;
    const up = clamp(ax * U.x + ay * U.y + az * U.z, -25, 48);
    const p = s.pitch,
      b = s.roll;
    // Small-angle torque. Downward apparent gravity helps the head
    // tip. The elastomer cup stiffens rapidly towards the rim.
    const radius = sqrt(p * p + b * b);
    const stop = max(0, radius - 0.221);
    const rate = spring - drive * up + 78146 * stop * stop;
    const damping = drag + stop * 113;
    // The dashboard turns under the free head. Include the change
    // of its angular velocity about the two horizontal axes.
    const dp = drive * fore * dt - (wr - s.wr);
    const db = drive * right * dt + (wf - s.wf);
    s.wp = (s.wp + clamp(dp, -9, 9) - dt * rate * p) / (1 + dt * damping);
    s.ws = (s.ws + clamp(db, -9, 9) - dt * rate * b) / (1 + dt * damping);
    s.pitch += dt * s.wp;
    s.roll += dt * s.ws;
    const d = sqrt(s.pitch * s.pitch + s.roll * s.roll);
    if (d > MAX_LEAN) {
      const x = s.pitch / d,
        z = s.roll / d;
      const out = max(0, x * s.wp + z * s.ws);
      s.pitch = x * MAX_LEAN;
      s.roll = z * MAX_LEAN;
      s.wp -= 1.19 * out * x;
      s.ws -= 1.19 * out * z;
    }
  }
  s.ready = true;
  s.wf = wf;
  s.wr = wr;
  s.vx = vx;
  s.vy = vy;
  s.vz = vz;
  return s;
}
