import { exp } from './scalar.mjs';
import { smooth, clamp } from './math.mjs';

// A sparse trail of previous rear-bumper positions. The wake is left along
// the leader's actual path across the road, including during a lane change.
// These are deliberately small, tunable aero estimates, not CFD coefficients.
const SIZE = 40;
const SKIP = 4;
export function freshAir() {
  return {
    head: 0,
    count: 0,
    time: 0,
    x: new Float64Array(SIZE),
    y: new Float64Array(SIZE),
    z: new Float64Array(SIZE),
    dx: new Float64Array(SIZE),
    dz: new Float64Array(SIZE),
  };
}

function stamp(car, dt) {
  const m = car.trail;
  if (car.u < 9 || car.ghost) {
    m.count = 0;
    m.time = 0;
    return;
  }
  // Carry old samples with the local wind at release. In a crosswind
  // a following driver finds the deepest draft slightly downwind.
  for (let j = m.head, k = 0; k < m.count; k++, j = j ? j - 1 : SIZE - 1) {
    m.x[j] += m.dx[j] * dt;
    m.z[j] += m.dz[j] * dt;
  }
  if (m.time++ % SKIP) return;
  const i = (m.head = (m.head + 1) % SIZE);
  m.count = Math.min(m.count + 1, SIZE);
  m.x[i] = car.x - 2.13 * car.F.x;
  m.y[i] = car.y - 2.13 * car.F.y;
  m.z[i] = car.z - 2.13 * car.F.z;
  m.dx[i] = 0.66 * car.air.rear.x;
  m.dz[i] = 0.66 * car.air.rear.z;
}

function pickup(car, lead) {
  const dx = lead.x - car.x,
    dz = lead.z - car.z;
  const separation = dx * car.F.x + dz * car.F.z;
  const m = lead.trail;
  if (separation < 2.5 || separation > 57 || m.count < 2 || Math.abs(dx * car.F.z - dz * car.F.x) > 11)
    return 0;
  const facing = car.F.x * lead.F.x + car.F.z * lead.F.z;
  if (facing < 0.79) return 0;
  const x = car.x + 2 * car.F.x,
    z = car.z + 2 * car.F.z,
    y = car.y + 2 * car.F.y;
  let best = 1e3,
    age = 0;
  let j = m.head;
  for (let i = 1; i < m.count; i++) {
    const k = j === 0 ? SIZE - 1 : j - 1;
    const a = x - m.x[j],
      b = z - m.z[j],
      u = m.x[k] - m.x[j],
      v = m.z[k] - m.z[j];
    const t = clamp((a * u + b * v) / Math.max(0.01, u * u + v * v), 0, 1);
    const h = y - m.y[j] - (m.y[k] - m.y[j]) * t;
    const rr = (a - u * t) ** 2 + (b - v * t) ** 2 + h * h;
    if (rr < best) {
      best = rr;
      age = i - 1 + t;
    }
    if (t < 0.01 && rr > 7) break;
    j = k;
  }
  const gap = Math.max(0, separation - 4.18);
  const width = 1.43 + gap * 0.023;
  const cover = exp(-best / (width * width));
  const decay = exp(-0.056 * gap - 0.024 * age) * (1 - smooth(25, 39, age));
  return cover * decay * smooth(9, 31, lead.u) * smooth(10, 30, car.u) * smooth(0.79, 0.977, facing);
}

export function slipstream(pack, enabled, dt) {
  if (!enabled || pack.length < 2) {
    for (let i = 0; i < pack.length; i++) {
      pack[i].wake = 0;
      pack[i].trail.count = 0;
    }
    return;
  }
  for (let i = 0; i < pack.length; i++) stamp(pack[i], dt);
  for (let i = 0; i < pack.length; i++) {
    const c = pack[i];
    let strongest = 0;
    if (!c.ghost && c.u > 10)
      for (let j = 0; j < pack.length; j++) {
        if (i !== j && !pack[j].ghost) strongest = Math.max(strongest, pickup(c, pack[j]));
      }
    c.wake += 0.137 * (strongest - c.wake);
  }
}
