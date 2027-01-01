import { BODY_OUTLINE, METRICS } from './formula.mjs';
import { smooth } from './math.mjs';

const { abs, max, min } = Math;
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;

// Signed clearance along the driver's own heading. Front and rear wings
// project differently when a car turns, spins, or rolls over a curb.
// A positive clearance means the whole car is clear at that end.
function clearances(out, u, forward, right) {
  let near = Infinity,
    far = -Infinity;
  for (let i = 0; i < BODY_OUTLINE.length; i++) {
    const p = BODY_OUTLINE[i];
    const d = forward * p[0] + right * p[1];
    near = min(near, d);
    far = max(far, d);
  }
  out.behind = -METRICS.tail - (u + far);
  out.ahead = u + near - METRICS.nose;
}

// All positions and velocities use metres and seconds in the sprung
// car's frame, including on a bank. Never infer a side from track order.
export function alongside(c, other, out = {}) {
  const x = other.x - c.x,
    y = other.y - c.y,
    z = other.z - c.z;
  const { F, R, U } = c;
  const u = F.x * x + F.y * y + F.z * z;
  const v = R.x * x + R.y * y + R.z * z;
  const h = U.x * x + U.y * y + U.z * z;
  const forward = dot(F, other.F);
  out.x = v;
  out.y = -u;
  out.a = Math.atan2(dot(R, other.F), forward);
  out.range = Math.hypot(v, u);
  clearances(out, u, forward, dot(F, other.R));
  out.fade = out.single = out.double = 0;
  if (other.ghost || c.ghost || c.hidden || other.hidden || abs(h) > 1.65 || out.range > 18.5) return out;
  const level = smooth(1.65, 1, abs(h));
  const side = level * smooth(0.63, 1.31, abs(v)) * smooth(6.3, 4.56, abs(v));
  const gap = max(out.behind, out.ahead);
  // The second stripe reaches full brightness just as the tips overlap.
  // A short blend outside that point avoids flashing on a shared apex.
  out.double = side * smooth(0.38, 0, gap);
  // One stripe gives notice of a quick arrival or a wing tucked
  // just behind us. An already visible car up the road doesn't trigger it.
  const closing = F.x * (other.vx - c.vx) + F.y * (other.vy - c.vy) + F.z * (other.vz - c.vz);
  const warn = max(2.38, min(12.8, closing * 1.18));
  out.single = side * smooth(0.38, 0, out.ahead) * smooth(warn, 0.52 * warn, out.behind);
  out.fade = max(out.single, level * smooth(10.6, 6.6, out.range) * smooth(5.26, 3.64, u));
  return out;
}

// One observer per view. Sample the current poses, independent of the
// frame rate, mirror texture refresh interval or replay direction.
export class Lookout {
  points = [];
  left = { single: 0, double: 0 };
  right = { single: 0, double: 0 };
  scan(pack) {
    const { left, right, points } = this;
    left.single = left.double = right.single = right.double = 0;
    let alpha = 0;
    const c = pack[0];
    for (let i = 1; i < pack.length; i++) {
      const other = pack[i];
      const dx = c.x - other.x,
        dz = c.z - other.z;
      const p = (points[i] ??= {});
      if (dx * dx + dz * dz > 19 * 19) {
        p.fade = p.single = p.double = 0;
        continue;
      }
      alongside(c, other, p);
      alpha = max(alpha, p.fade);
      const light = p.x < 0 ? left : right;
      light.single = max(light.single, p.single);
      light.double = max(light.double, p.double);
    }
    return alpha;
  }
}
