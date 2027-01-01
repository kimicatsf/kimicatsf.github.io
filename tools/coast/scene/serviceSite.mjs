import { smooth, mix } from '../../../coast/core/math.mjs';
import { streetSite } from './street.mjs';

// Support lots sit above the park turf on the same grade as the
// straight. Site frames are shared by logistics, lighting and people.
export function garageLots(road) {
  const teams = streetSite(road, 775, 22.83, 25.334, true, -0.0461);
  const media = streetSite(road, 738, -22.78, 27.605, true, -0.0728);
  const medical = streetSite(road, 966, 25.472, 21.593, true, -0.0048);
  return { teams, media, medical };
}

// Forecourt in lateral, through-road coordinates. The horizontal
// projection of R is shorter than one metre on a hillside.
export const pavement = {
  teams: [3.529, 17.074, 43.751],
  media: [-0.985, 13.159, 33.953],
  medical: [0.246, 17.84, 19.36],
};

export function cutAndFill(road) {
  const platforms = Object.entries(garageLots(road)).map(([name, { o, F, R }]) => {
    const [offset, w, length] = pavement[name];
    const scale = 1 / (R[0] ** 2 + R[2] ** 2);
    return (x, z, y, margin) => {
      const a = x - o[0],
        b = z - o[2];
      const u = a * F[0] + b * F[2],
        v = (a * R[0] + b * R[2]) * scale;
      const edge = Math.max(Math.abs(u - offset) - w / 2, Math.abs(v) - length / 2);
      if (edge >= 6.68) return y;
      const base = o[1] + v * R[1];
      return mix(
        y,
        Math.max(base - 0.821, Math.min(y, base - 0.197)),
        smooth(6.68, 1.506, edge) * smooth(0.71, 3.65, margin),
      );
    };
  });
  return (x, z, y, margin) => {
    if (x < 646 || x > 932 || z < 8 || z > 182 || margin <= 0.71) return y;
    for (const platform of platforms) y = platform(x, z, y, margin);
    return y;
  };
}

export function fieldTeam(road, visitor) {
  const { teams, medical, media } = garageLots(road);
  const unit = (f, list) =>
    visitor(list.map(([x, z, turn, role, id = -1]) => [f.pivot(x, 0.013, z, turn), role, id]));
  unit(medical, [
    [-0.708, -2.817, 0.77, 2, 6],
    [-1.32, -4.323, -0.124, 5],
    [0.976, -3.496, -2.581, 5],
    [-5.318, 1.113, -0.318, 2, 6],
  ]);
  unit(media, [
    [-3.67, -2.031, -0.193, 1, 4],
    [-2.88, 1.243, 0.237, 4],
    [-4.39, 7.124, 0.359, 4],
    [-2.47, 8.81, 1.86, 2, 4],
    [-2.034, -7.936, 0.19, 2, 4],
  ]);
  for (const [j, index] of [0, 1].entries()) {
    const f = teams.pivot(0.0, 0, -14.452 * j);
    unit(f, [
      [-2.732, -1.414, 0.724, 1, index],
      [-1.494, -3.776, -0.173, 2, index],
      [-2.786, 1.661, 0.149, 2, index],
      [0.025, -2.116, 0.374, 3, index],
    ]);
  }
}
