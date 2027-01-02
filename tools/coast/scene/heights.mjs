// Middle-distance neighbourhoods, with separate terrace, parapet,
// stair penthouse and shallow bay silhouettes. The grade is taken at
// the downhill foundation, never at the middle of a flat lot.
import { paint, GLASS, STUCCO, CONCRETE, TILE, SIDING, STEEL } from './kit.mjs';
import { streetSite } from './street.mjs';
import { gabled } from './storefront.mjs';
import { TAU, randomStream } from '../../../coast/core/math.mjs';
const iron = paint('55514b', STEEL, 0.51, 0.21, 0.381);
const milky = paint('ece6d9', STUCCO, 0.73, 0.341);
const grey = paint('a7a395', CONCRETE, 0.741, 0.447);
const slate = paint('7b756e', TILE, 0.65, 0.43);
const tile = paint('ac5d44', TILE, 0.66, 0.48);
const pane = paint('21313e', GLASS, 0.258, 0.168, 0.157);
const sky = paint('41494c', GLASS, 0.212, 0.221, 0.067);
const drapes = paint('9b8a76', GLASS, 0.318, 0.3, 0.102);
const glass = [pane, pane, sky, drapes, pane, sky, drapes, pane];
const house = [
  ['c4a589', 3, 0],
  ['d8d9cd', 3, 3],
  ['ece2c9', 4, 1],
  ['bf8873', 3, 2],
  ['859fa1', 4, 2],
  ['dac696', 4, 3],
  ['adbdad', 3, 1],
  ['dbd7cb', 4, 0],
  ['d1aaa6', 3, 3],
  ['c3baad', 5, 0],
  ['b8baa3', 3, 2],
  ['ebdecb', 3, 0],
];
// Each recessed dark pane gets a light return. In the distance the
// slender rail and centre stile are part of a single repeated model.
function window(p, x, y, z, w, h, ink, colour) {
  const l = z - w * 0.5,
    r = z + w * 0.5,
    a = x - 0.085;
  p.face(
    [
      [x - 0.021, y, l],
      [x - 0.021, y, r],
      [x - 0.021, y + h, r],
      [x - 0.021, y + h, l],
    ],
    colour,
  );
  p.face(
    [
      [a, y - 0.11, l - 0.145],
      [a, y - 0.11, r + 0.145],
      [a, y, r + 0.145],
      [a, y, l - 0.145],
    ],
    ink,
  );
  p.face(
    [
      [a, y, l - 0.105],
      [a, y, l],
      [a, y + h, l],
      [a, y + h, l - 0.105],
    ],
    ink,
  );
  p.face(
    [
      [a, y, r],
      [a, y, r + 0.105],
      [a, y + h, r + 0.105],
      [a, y + h, r],
    ],
    ink,
  );
  p.face(
    [
      [a, y + h, l - 0.105],
      [a, y + h, r + 0.105],
      [a, y + h + 0.082, r + 0.105],
      [a, y + h + 0.082, l - 0.105],
    ],
    ink,
  );
  if (w > 2.13)
    p.face(
      [
        [a, y, z - 0.034],
        [a, y, z + 0.034],
        [a, y + h, z + 0.034],
        [a, y + h, z - 0.034],
      ],
      ink,
    );
}
function dwelling(p, style) {
  const [colour, n, kind] = house[style];
  const width = 9.18,
    depth = 10.84;
  const wall = paint(colour, kind === 2 ? SIDING : STUCCO, 0.836, 0.538);
  const painted = kind === 0 ? grey : milky;
  const top = 3.153 * n + 0.921;
  p.box(5.42, (top - 7) * 0.5, 0, depth, top + 7, width, wall);
  // A retaining plinth cuts into the slope. The front edge carries
  // a low garden wall and a short flight on the uphill neighbour.
  p.box(-1.477, -2.001, 0, 3.176, 5.267, 10.579, grey);
  p.box(-1.54, 0.693, 0, 3.295, 0.151, 10.612, slate);
  p.box(-3.053, 1.046, 0.93, 0.208, 0.699, 8.544, painted);
  p.box(-3.057, 1.408, 0.93, 0.261, 0.081, 8.683, grey);
  p.box(-2.771, 1.082, -5.016, 0.718, 0.773, 0.441, wall);
  p.box(-3.093, 1.083, -3.356, 0.383, 0.844, 0.297, wall);
  p.box(-3.27, 0.381, -4.162, 0.414, 0.411, 1.399, grey);
  p.box(-3.68, 0.071, -4.162, 0.413, 0.411, 1.399, grey);
  p.box(-4.079, -0.241, -4.162, 0.42, 0.411, 1.399, grey);
  p.box(5.437, -2.26, 0, depth + 0.21, 6.502, width + 0.112, grey);
  p.box(5.439, top + 0.149, 0, depth + 0.521, 0.322, width + 0.468, painted);
  const wide = kind === 0 || kind === 2;
  const bays = wide ? 2 : 3;
  for (let j = 0; j < n; j++) {
    const floor = 0.737 + j * 3.153;
    for (let i = 0; i < bays; i++) {
      const z = width * ((i + 0.5) / bays - 0.5);
      const c = glass[(i * 3 + j * 7 + style) % 8];
      const protrude = kind === 2 && i === 1;
      if (protrude) p.box(-0.582, floor + 1.513, z, 1.269, 3.177, 4.022, wall);
      window(p, protrude ? -1.219 : 0, floor + 0.784, z, wide ? 3.144 : 1.792, 1.767, painted, c);
      if (protrude) p.box(-1.12, floor + 0.521, z, 0.416, 0.205, 4.22, milky);
    }
    if (kind === 0 || kind === 3) {
      const b = kind === 0 ? 6.971 : 4.602,
        z = kind === 0 ? 0 : 1.626;
      p.box(-0.724, floor + 0.179, z, 1.64, 0.228, b, painted);
      p.box(-1.487, floor + 1.187, z, 0.128, 0.133, b, iron);
      for (const side of [-1, 1]) {
        p.box(-1.506, floor + 0.737, z + side * b * 0.484, 0.093, 0.926, 0.123, iron);
        p.box(-0.779, floor + 1.184, z + side * b * 0.484, 1.435, 0.097, 0.132, iron);
      }
      if (j % 2 === 0) p.box(-1.497, floor + 0.642, z, 0.089, 0.822, b, wall);
      else p.box(-1.497, floor + 0.719, z, 0.081, 0.094, b, iron);
    }
    for (const side of [-1, 1]) {
      const g = p.pivot(5.412, 0, side * width * 0.5, -side * TAU * 0.25);
      for (let k = -1; k <= 1; k++)
        window(g, 0, floor + 0.867, k * 3.252, 1.619, 1.48, painted, glass[(style + k + j + 1) % 8]);
    }
  }
  if (kind === 1 || kind === 3)
    gabled(
      p,
      -0.048,
      top + 0.321,
      0,
      10.895,
      width,
      kind === 1 ? 1.773 : 0.948,
      style % 3 ? tile : slate,
      wall,
    );
  else {
    p.box(5.388, top + 0.392, 0, 10.601, 0.177, width - 0.133, slate);
    p.box(8.322, top + 0.918, -1.397, 4.547, 1.319, 4.668, wall);
    p.box(8.322, top + 1.599, -1.397, 4.904, 0.167, 5.021, milky);
    p.box(0.221, top + 0.582, 0, 0.416, 0.564, width, wall);
  }
  if (style % 2) p.box(3.676, top + 0.869, 3.663, 1.252, 2.515, 0.948, grey);
  if (style % 3 === 0) {
    p.box(7.218, top + 2.17, -3.162, 0.107, 5.657, 0.107, iron);
    p.box(7.221, top + 4.144, -3.168, 0.122, 0.097, 2.05, iron);
  }
}

// Runs are [first station, last station, setback, optional rotation].
// Advance in metres along the offset street, keeping side streets open.
export function plots(road, land, runs = eastRows, seed = 21418, side = 1) {
  const placements = house.map(() => []);
  const rng = randomStream(seed);
  let previous = -1;
  for (const [a, b, d, angle = 0] of runs) {
    for (let s = a; s <= b;) {
      const f = road.frame(s);
      const rad = Math.max(0.6, 1 - f.k * side * (d + 6));
      const inset = side * (d + rng() * 1.687);
      const p = streetSite(road, s, inset, 0, true).pivot(0, 0, 0, angle);
      const q = p.pos(0.63, 0, 0);
      const base = land.at(q[0], q[2]);
      const back = p.pos(10.83, 0, 0);
      const height = land.at(back[0], back[2]) - base;
      p.o[1] = base - 0.299 + rng() * 0.438;
      let i = Math.floor(rng() * house.length);
      if (i === previous) i = (i + 5) % house.length;
      if (height > 8.1) i = [2, 4, 5, 7, 9][Math.floor(rng() * 5)];
      placements[i].push(p);
      previous = i;
      s += (11.691 + 1.212 * rng()) / rad;
    }
  }
  return placements;
}
export function terrace(town, title, runs, seed = 21418, side = 1) {
  populate(town, title, plots(town.road, town.land, runs, seed, side));
}
export function populate(town, title, placements) {
  for (let i = 0; i < house.length; i++)
    if (placements[i].length)
      dwelling(town.repeat(title + ' ' + i, placements[i], { to: 738, scale: false, facade: true }), i);
}

const eastRows = [
  [2001, 2023, 47, -0.072],
  [2033, 2075, 51],
  [2089, 2138, 57],
  [1996, 2048, 66],
  [2071, 2128, 74],
  [2137, 2182, 77],
  [2159, 2192, 58],
  [2197, 2255, 67],
  [2263, 2314, 71],
  [2303, 2336, 54],
  [2349, 2383, 49],
  [2343, 2387, 68],
  [2184, 2228, 92],
  [2262, 2293, 91],
  [2314, 2353, 95],
];
export function eastSlope(town) {
  terrace(town, 'North Beach', eastRows);
}
