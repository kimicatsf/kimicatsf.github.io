// A second headland across the footbridge. Metres in the bridge's
// own frame run out to sea. The path and both plinths use the same
// survey as the rock ledge, independent of the wheel contact surface.
import { mix, smooth } from '../../../coast/core/math.mjs';
import { noise } from '../../../coast/world/noise.mjs';
import { HEADLAND } from '../../../coast/world/headland.mjs';
import { Frame } from './kit.mjs';

export const point = new Frame().pivot(HEADLAND.x, HEADLAND.y, HEADLAND.z, HEADLAND.bearing);
const { F, R, o } = point;
export function promontory(x, z, old) {
  if (Math.abs(x - o[0]) > 144 || Math.abs(z - o[2]) > 144) return old;
  const u = (x - o[0]) * F[0] + (z - o[2]) * F[2];
  const v = (x - o[0]) * R[0] + (z - o[2]) * R[2];
  if (u < -9.2 || Math.abs(v) > 45) return old;
  // The saddle used to sit beside open water. Cut a sea channel in
  // the inside bend so the suspended walkway spans a real inlet.
  const cutaway = smooth(5, 30, u) * smooth(39, 9, Math.abs(v));
  old = mix(old, Math.min(old, -7 + 2.75 * noise(x * 0.044, z * 0.058)), cutaway);
  if (u < 19) {
    const d = Math.max(-u - 2.8, u - 3.4, Math.abs(v) - 2.6);
    if (d >= 6.243) return old;
    const y = o[1] - 0.305 - 0.239 * Math.max(0, d);
    return mix(old, y, smooth(6.243, 0.777, d));
  }
  // Only a narrow shoulder of the peak is planed flat. A band of
  // broken slate separates the dynamo house from the upper platform.
  const a = u - 66.9,
    b = v + 0.046 * a;
  const roughness =
    3.27 * noise(x * 0.148, z * 0.104) +
    3.174 * noise(z * 0.261, x * 0.222) +
    1.24 * noise(x * 0.531, z * 0.277);
  if (Math.abs(b) > 45 || u > 136) return old;
  const w = 17.344 + 0.361 * Math.max(-11, Math.min(b, 10));
  const q = Math.pow(Math.pow(Math.abs(a) / w, 2.96) + Math.pow(Math.abs(b) / 8.2, 2.96), 1 / 2.96);
  const cliff = (q - 1) * (13.6 + 3.34 * noise(z * 0.058, x * 0.041));
  const cut = Math.max(48.38 - u, u - 68.302, Math.abs(v) - 7.977);
  const step = 4.201 * smooth(-0.672, 0.377, cut);
  const bench = o[1] - 0.458 - step;
  const edge = bench - 2.58 * Math.max(0, cliff - 0.623);
  const broken = edge + (roughness + 1.76 * Math.sin(v + u * 0.43)) * smooth(-1.65, 6.27, cliff);
  const level = Math.max(50.69 - u, u - 81.36, Math.abs(v) - 5.647);
  return Math.max(old, mix(bench, broken, smooth(0.121, 2.871, level)));
}
