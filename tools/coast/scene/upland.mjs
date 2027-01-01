// Flat lots along straight block fronts step up the hill behind the
// winding tramway. Reuse the distant apartment silhouettes from the Bay.
import { Frame } from './kit.mjs';
import { populate } from './heights.mjs';
import { bounds, clearance, mainLot } from './footprint.mjs';
import { parcels, datum } from './steiner.mjs';
import { TAU, randomStream } from '../../../coast/core/math.mjs';

import { streetSite, grate } from './street.mjs';
const blocks = [
  // From station, to station, signed frontage offset, metres
  [5, 81, -42],
  [105, 182, -44],
  [276, 349, -45],
  [14, 86, -63],
  [103, 188, -65],
  [202, 258, -72],
  [273, 366, -71],
  [93, 176, -87],
  [182, 244, -99],
  [260, 354, -92],
  [14, 86, 49],
  [97, 179, 49],
  [198, 279, 51],
  [299, 358, 52],
  [-13, 84, 69],
  [93, 187, 71],
  [193, 289, 72],
  [301, 372, 71],
  [34, 79, 92],
  [86, 164, 92],
  [181, 273, 93],
  [309, 367, 93],
  [118, 174, 115],
  [194, 284, 116],
  [307, 365, 115],
  [163, 237, 144],
  [244, 342, 138],
  // Follow the hillside east as the dirt hook comes back under Steiner St.
  [369, 446, 54],
  [381, 451, 77],
  [372, 477, 103],
  [386, 459, 129],
  [338, 421, 158],
  [365, 452, -62],
  [367, 453, -84],
];

export function uplandLots(road, land) {
  const placements = Array.from({ length: 12 }, () => []);
  const lots = parcels(road).map(({ p, style }) => mainLot(p, style < 8));
  const rng = randomStream(20261231);
  for (const [start, end, offset] of blocks) {
    const a = road.at(start, offset),
      b = road.at(end, offset);
    const theta = Math.atan2(b.pz - a.pz, b.px - a.px);
    const s = Math.sign(offset),
      l = Math.hypot(b.px - a.px, b.pz - a.pz);
    const origin = new Frame().pivot(a.px, 0, a.pz, theta);
    const n = Math.max(1, Math.floor(l / 11.969) + 1);
    const residual = l - (n - 1) * 12.002;
    let last = -1;
    for (let i = 0; i < n; i++) {
      const base = origin.pivot(i * 12.002 + residual * 0.5, 0, s * (rng() - 0.5) * 1.31, (s * TAU) / 4);
      const terrain = (x, z) => {
        const pos = base.pos(x, 0, z);
        return land.at(pos[0], pos[2]);
      };
      const h = terrain(1.128, 0);
      const rise = terrain(10.94, 0) - h;
      if (rise > 11.6 || rise < -4.35 || Math.abs(terrain(0.73, -4.5) - terrain(0.73, 4.5)) > 5.1) continue;
      // Some land falls towards the rear on a ridge. Keep the downhill
      // wall seated even if the foundations cross the watershed.
      base.o[1] = h + Math.min(0.73, rise * 0.179) - 0.118;
      const lot = bounds(base);
      // Check against *every* road, including where the gravel follows
      // the back of the street. Enclose the whole lot (stairs included).
      const at = road.project(lot.c[0], lot.c[2]);
      const verge = Math.abs(at.d) - (at.d < 0 ? at.left : at.right);
      if (verge < Math.hypot(lot.x, lot.z) + 4.8) continue;
      if (lots.some((other) => clearance(lot, other) < 0.24)) continue;
      lots.push(lot);
      let id = Math.floor(rng() * 12);
      if (rise > 8.1) id = [2, 4, 7, 9, 9][Math.floor(rng() * 5)];
      if (id === last) id = (id + 5) % 12;
      placements[id].push(base);
      last = id;
    }
  }
  return { lots, placements };
}
export function skyline(town) {
  const { placements } = uplandLots(town.road, town.land);
  populate(town, 'Western Addition', placements);
  const openings = alleys.map(([s, d]) => {
    const side = Math.sign(d);
    const y = datum(town.road, s, side) + (side === 1 ? 0.518 : 1.277);
    const incline =
      (datum(town.road, s + 0.9, side) - datum(town.road, s - 0.9, side)) /
      1.8 /
      (1 - d * town.road.frame(s).k);
    return streetSite(town.road, s, d, y, false, incline);
  });
  grate(town.repeat('Tree wells', openings, { to: 158, cast: false }));
}

export const alleys = [
  // Trees between street lamps. The north wall sits higher than the rail bed.
  [15.7, -12.84, 7, 0.449, 0.771],
  [26.57, -12.78, 7, 0.348, 0.549],
  [48.44, -12.82, 2, 0.346, 0.536],
  [55.65, -12.791, 7, 0.421, 0.681],
  [72.117, -12.89, 7, 0.492, 0.74],
  [117.166, -12.89, 7, 0.417, 0.732],
  [141.86, -12.875, 2, 0.323, 0.621],
  [152.68, -12.809, 7, 0.35, 0.632],
  [164.316, -13.034, 7, 0.327, 0.761],
  [197.4, -12.88, 5, 0.722, 0.841],
  [232.2, -12.857, 5, 0.603, 0.917],
  [250.15, -12.789, 5, 0.687, 0.84],
  [284.51, -13.114, 7, 0.354, 0.741],
  [316.11, -12.784, 2, 0.373, 0.636],
  [325.43, -13.066, 7, 0.377, 0.846],
  [60.78, 20.279, 7, 0.359, 0.581],
  [77.9, 20.244, 7, 0.447, 0.721],
  [93.362, 20.222, 2, 0.362, 0.595],
  [112.24, 20.221, 7, 0.362, 0.603],
  [123.51, 20.22, 7, 0.356, 0.67],
  [149.76, 20.267, 2, 0.352, 0.681],
  [170.455, 20.211, 7, 0.398, 0.693],
  [180.7, 20.29, 7, 0.411, 0.658],
  [223.82, 20.242, 7, 0.334, 0.487],
  [252.01, 20.267, 7, 0.309, 0.537],
  [279.64, 20.292, 7, 0.401, 0.614],
  [304.116, 20.22, 7, 0.471, 0.681],
  [323.724, 20.268, 7, 0.346, 0.594],
  [335.112, 20.262, 7, 0.344, 0.636],
];

export const flowering = [
  [4.14, 18.82, 3, 0.683, 0.82],
  [22.078, 28.226, 0, 0.586, 0.741],
  [30.79, 21.58, 7, 0.724, 0.989],
  [46.229, 32.7, 3, 0.71, 0.91],
  [97.9, 27.5, 3, 0.58, 0.757],
  [106.82, 30.14, 7, 0.598, 0.931],
  [88.41, -24.51, 5, 1.102, 1.202],
  [101.563, -22.589, 7, 0.807, 1.118],
  [198.73, 29.03, 7, 0.726, 0.931],
  [191.87, -25.021, 0, 0.745, 0.969],
  [200.15, -34.531, 3, 0.701, 0.86],
  [209.3, -18.24, 7, 0.723, 0.85],
  [217.35, -25.76, 7, 0.834, 0.997],
  [224.25, -31.52, 7, 0.613, 0.838],
  [272.124, -17.31, 5, 0.926, 0.967],
  [275.41, -26.58, 2, 0.612, 0.934],
  [265.25, -35.611, 3, 0.811, 0.882],
  [290, 28.739, 5, 0.888, 1.184],
  [303.74, 27.77, 3, 0.899, 0.81],
  [344, -23.41, 7, 0.858, 0.983],
  [356, -26.63, 3, 0.824, 1.012],
  [363, -16.521, 7, 0.75, 0.874],
  [343, 30.94, 0, 0.921, 0.982],
  [360, 31.01, 7, 0.791, 1.027],
  [376, 25.1, 3, 0.861, 1.059],
];
