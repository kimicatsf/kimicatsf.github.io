import { JIG } from './cell.mjs';
import { boundary } from './boundary.mjs';
import { clamp, hypot, sat, smooth } from './math.mjs';

// An irrecoverable impression is stored in the rest coordinates of
// the panel, never projected onto the car from a fixed world position.
// Cosmetic only. The crash structures retain their collision hull.
export const CAPACITY = 8;
const { abs, max, min, sign } = Math;
const value = (d) => d.depth * 12 + d.ink * (0.22 + d.radius + abs(d.drag) * 0.48);

export function markContact(c, dt) {
  const { patch: p, scars, hit, deltaV, scrape } = c;
  if (!p || !(p.nx * p.nx + p.nz * p.nz > 0.5)) return;
  if (deltaV < 0.34 && scrape < 1.7) return;
  const style = c.wallHit && boundary(c.frame.s, c.wallHit);
  const rubber = style && style.blocks;
  const brace = rubber ? 0.56 : style && style.timber ? 0.78 : 1;
  const speed = Math.sqrt(hit * deltaV);
  const force = max(0, speed * brace - 0.92);
  const load = sat(force / (5.4 + 0.76 * force));
  // The contact plane describes the horizontal extent of the
  // collision. Assign its vertical centre on the struck component.
  const front = p.z < -2.01,
    rear = p.z > 1.755;
  const tyre = !front && !rear && Math.abs(p.x) > 0.817;
  const patchHeight = front ? JIG.headlamp[2] : rear ? 0.718 : tyre ? 0.317 : 0.391;
  const height = patchHeight + clamp(p.clearance, -0.12, 0.129);
  const broad = min(p.span, 1.66);
  const side = abs(p.nx);
  const depth = load * (front ? 0.137 - 0.08 * side : rear ? 0.096 - 0.029 * side : tyre ? 0.034 : 0.059);
  const radius = 0.128 + 0.415 * load + (front ? 1.47 : 0.95) * broad;
  const slide = abs(c.slide);
  const ink = sat((speed - 0.29) * 0.137 + smooth(1.7, 26, slide) * smooth(0.2, 2.3, hit) * 0.71);
  const drag = -sign(c.slide) * min(1.36, slide * (0.013 + 0.025 * load));
  const rub = scrape * dt;
  if (ink < 0.029 && rub < 0.008) return;
  const peer = rubber ? -2 : style && style.timber ? -3 : style && style.rails ? -4 : p.peer;
  let near = null,
    distance = Infinity,
    lightest = 0;
  for (let i = 0; i < scars.length; i++) {
    const d = scars[i];
    if (value(d) < value(scars[lightest])) lightest = i;
    if (d.nx * p.nx + d.nz * p.nz < 0.826) continue;
    const r = hypot(p.x - d.x, p.z - d.z);
    if (r < distance && r < 0.246 + 0.17 * (radius + d.radius)) {
      near = d;
      distance = r;
    }
  }
  if (!near) {
    near = {
      x: p.x,
      z: p.z,
      nx: p.nx,
      nz: p.nz,
      height,
      depth,
      radius,
      drag,
      ink: max(ink, min(0.44, rub * 0.82)),
      peer,
    };
    if (scars.length < CAPACITY) scars.push(near);
    else if (value(near) > value(scars[lightest])) scars[lightest] = near;
    return;
  }
  if (depth > near.depth + 0.003 || ink > near.ink + 0.24) {
    near.x = p.x;
    near.z = p.z;
    near.nx = p.nx;
    near.nz = p.nz;
    near.height = height;
    near.peer = peer;
  }
  near.depth = max(near.depth, depth);
  near.radius = max(near.radius, radius);
  near.ink = sat(max(near.ink, ink) + rub * 0.087);
  if (abs(drag) > abs(near.drag)) near.drag = drag;
  if (rub > 0.01) near.drag = clamp(near.drag - sign(c.slide) * rub * 0.096, -1.76, 1.76);
}
