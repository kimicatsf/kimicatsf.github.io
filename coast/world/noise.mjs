// A reproducible and spatially continuous field. The same seed is used by
// the off-line terrain survey and by the grass and brush on the hillsides.
import { randomStream, mix, ease } from '../core/math.mjs';
const rng = randomStream(17772006);
const field = Float32Array.from({ length: 65536 }, () => 2 * rng() - 1);
export function noise(x, y) {
  const a = Math.floor(x),
    b = Math.floor(y);
  const u = ease(x - a),
    v = ease(y - b);
  const x0 = a & 255,
    x1 = (a + 1) & 255,
    y0 = (b & 255) << 8,
    y1 = ((b + 1) & 255) << 8;
  return mix(mix(field[y0 + x0], field[y0 + x1], u), mix(field[y1 + x0], field[y1 + x1], u), v);
}

export function ridge(x, z) {
  let sum = 0,
    w = 1;
  for (let i = 0; i < 6; i++) {
    sum += w * (0.45 - Math.abs(noise(x, z)));
    const t = x;
    x = x * 1.732 + z * 1.054;
    z = z * 1.732 - t * 1.054;
    w *= 0.493;
  }
  return sum;
}
