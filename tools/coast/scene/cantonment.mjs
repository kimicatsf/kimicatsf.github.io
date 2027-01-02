import { mix, smooth } from '../../../coast/core/math.mjs';

// A short crescent of tiled company houses above the race village.
// Position the lobby on the contour, then cut and fill the pad for its
// whole footprint. Positive depth is away from the road.
export const companies = [
  [636, 64, 34.6, 1.072],
  [655, 109, 31.52, 0.774],
  [695, 141, 30.028, 0.423],
  [744, 163.4, 32.35, 0.221],
  [843, 182.7, 36.421, 0.005],
  [898, 181, 34.32, -0.131],
].map(([x, z, h, angle], index) => {
  const ca = Math.cos(angle),
    sa = Math.sin(angle);
  const gap = (px, pz) =>
    Math.max(
      Math.abs((px - x) * ca + (pz - z) * sa) - 19.807,
      Math.abs((pz - z) * ca - (px - x) * sa - 4.2) - 9.2,
    );
  return { x, z, h, angle, index, gap };
});
export function terrace(x, z, y, margin) {
  if (x < 571 || x > 955 || z < 18 || z > 229 || margin < 5) return y;
  for (const f of companies) {
    const dist = f.gap(x, z);
    if (dist > 14) continue;
    const edge = f.index === 0 ? 5 : 26;
    const side = f.index < 3 ? 8.8 : 14;
    const effect = smooth(edge, edge + 5.4, margin) * smooth(side, 0.66, dist);
    y = mix(y, f.h - 0.12 - 0.051 * Math.max(0, dist), effect);
  }
  return y;
}
