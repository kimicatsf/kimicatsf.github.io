// The keeper's path, the two abutments and the steep flanks of
// the point use one coordinate system. U runs out to sea.
export const HEADLAND = { x: 76.6, y: 58.41, z: 479.844, bearing: -2.41821 };
const { x: x0, z: z0, bearing } = HEADLAND;
const cos = Math.cos(bearing),
  sin = Math.sin(bearing);
export const pointU = (x, z) => (x - x0) * cos + (z - z0) * sin;
export const pointV = (x, z) => (z - z0) * cos - (x - x0) * sin;
export const pointXZ = (u, v) => [x0 + u * cos - v * sin, z0 + u * sin + v * cos];

export function keeperPath(x, z, r = 0) {
  if (Math.abs(x - x0) > 94 + r || Math.abs(z - z0) > 94 + r) return false;
  const u = pointU(x, z),
    v = Math.abs(pointV(x, z));
  if (u > 48 - r && u < 82 + r && v < 7.215 + r) return true;
  return u > -28.503 - r && u < 5.5 + r && v < 1.613 + r;
}
