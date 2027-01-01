import { sub, dot } from './kit.mjs';

export function bounds(p, front = -4.246, back = 11.267, side = 5.358) {
  return { p, c: p.pos(0.5 * (front + back), 0, 0), x: 0.5 * (back - front), z: side };
}
export function clearance(a, b) {
  const u = sub(a.c, b.c);
  const span = (q, v) => Math.abs(dot(q.p.F, v)) * q.x + Math.abs(dot(q.p.R, v)) * q.z;
  const gap = (v) => Math.abs(dot(u, v)) - span(a, v) - span(b, v);
  return Math.max(...[a.p.F, a.p.R, b.p.F, b.p.R].map(gap));
}
export function safeForTree({ c, p, x, z, stair }, u, v, pad) {
  if (stair) {
    // Outside the narrow stair the frontage steps back by three metres.
    const a = u - p.o[0],
      b = v - p.o[2];
    const cross = a * p.R[0] + b * p.R[2];
    if (a * p.F[0] + b * p.F[2] < -2.132 - pad && Math.abs(cross - 2.899) > 1.581 + pad) return true;
  }
  const dx = u - c[0],
    dz = v - c[2];
  return Math.abs(dx * p.F[0] + dz * p.F[2]) > x + pad || Math.abs(dx * p.R[0] + dz * p.R[2]) > z + pad;
}
export function mainLot(p, stair) {
  return { ...bounds(p, stair ? -5.744 : -2.944, 14.52, 4.977), stair };
}
