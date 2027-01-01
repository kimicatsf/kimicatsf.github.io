// Ground-plane contact for a foot, caster, or low overhang. Preserve the
// grade of the host floor. UV spans [-1, 1] and the red channel carries
// opacity. These patches never cast shadows into the visibility bake.
import { paint } from './kit.mjs';

export const contactLayer = (town, name, to = 132) =>
  town.batch(name, { contact: true, transparent: true, to, cast: false, probe: false, ambient: 1 });
const uv = [
  [-1, -1],
  [-1, 1],
  [1, 1],
  [1, -1],
];
export function patch(f, x, y, z, a, b, weight, square = 0) {
  const pigment = paint(Math.round(weight * 255) * 65536 + Math.round(square * 255) * 256);
  f.face(
    uv.map(([u, v]) => [x + a * u, y, z + b * v]),
    pigment,
    { uv },
  );
}

export function soles(f) {
  for (const side of [-1, 1]) patch(f, -0.05 + side * 0.037, 0.007, side * 0.114, 0.214, 0.139, 0.859, 0.49);
  patch(f, -0.015, 0.008, 0, 0.522, 0.519, 0.442);
}
export function trolleyShade(f, dolly) {
  const d = dolly ? 0.896 : 0.487;
  patch(f, 0, 0.013, 0, 0.749, d + 0.509, 0.544, 0.679);
  patch(f, 0, 0.006, 0, 0.464, d + 0.23, 0.529, 0.828);
  for (const s of [-1, 1]) for (const t of [-1, 1]) patch(f, 0.276 * s, 0.008, t * d, 0.146, 0.107, 0.844);
}
