import { streetSite } from './street.mjs';

// Support lots sit above the park turf on the same grade as the
// straight. Site frames are shared by logistics, lighting and people.
export function garageLots(road) {
  const teams = streetSite(road, 775, 22.83, 25.334, true, -0.0461);
  const media = streetSite(road, 738, -22.78, 27.605, true, -0.0728);
  const medical = streetSite(road, 966, 25.472, 21.593, true, -0.0048);
  return { teams, media, medical };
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
