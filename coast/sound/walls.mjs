import { band, sat, smooth, mix } from '../core/math.mjs';
import { boundary } from '../core/boundary.mjs';
import { PORTALS, RADIUS, RISE, SPRING } from '../core/bore.mjs';
const { max, sqrt, abs } = Math;
const [start, end] = PORTALS;

function level(m, side, pass, a) {
  const f = m.frame;
  const material = boundary(f.s, side);
  const width = side > 0 ? f.right : f.left;
  const gap = max(0.285, mix(width, RADIUS, pass) - side * f.d);
  const relativeX = f.fx * m.vx + f.fz * m.vz;
  const across = side * (-f.fz * m.vx + f.fx * m.vz);
  const speed = sqrt(max(1 - 0.0000085 * relativeX * relativeX, 0.83));
  // The current car has travelled a little further along the road
  // than the point where that reflection was emitted.
  const path = (2 * gap) / (speed - across / 343);
  const aperture = material.blocks
    ? 0.245
    : material.wall
      ? 0.775
      : material.timber
        ? 0.317
        : 0.161 + 0.082 * material.rails;
  const wet = (1 / (1 + 0.144 * path)) * mix(aperture, 1.28, pass);
  const i = side < 0 ? 0 : 1;
  a[12 + i] = wet * (m.external ? 0.38 : 1) * smooth(3, -0.6, side * f.d - width);
  a[30 + i] = path;
}
export function walls(m, a) {
  const f = m.frame;
  const height = m.y - f.y - f.bank * f.d;
  const ceiling = SPRING + RISE * sqrt(sat(1 - (f.d * f.d) / (RADIUS * RADIUS)));
  const tunnel =
    band(f.s, start - 7, start + 11, end - 9, end + 7) *
    smooth(ceiling + 1, ceiling, height) *
    smooth(RADIUS + 0.5, RADIUS, abs(f.d));
  const street =
    max(
      smooth(398, 292, f.s),
      smooth(m.road.length - 39, m.road.length, f.s),
      0.68 * band(f.s, 581, 764, 914, 998),
      band(f.s, 1903, 2025, 2387, 2434),
    ) *
    smooth(61, 9, height) *
    smooth(87, 19, abs(f.d));
  a[14] = tunnel;
  a[15] = street;
  a[28] = max(2, 2 * (ceiling - height));
  level(m, -1, tunnel, a);
  level(m, 1, tunnel, a);
}
