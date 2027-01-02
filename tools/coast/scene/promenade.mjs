// Surveyed heights continue downhill with the track. The granite
// steps are level, so the number of exposed treads changes along them.
import { waterfrontPalms } from './palms.mjs';
import { paint, tint, CONCRETE, BRICK, STUCCO, STEEL } from './kit.mjs';
import { mix, smooth, band, randomStream } from '../../../coast/core/math.mjs';
import { streetSite, blade, doubleLight, bench, bin, standard, grate } from './street.mjs';

const cement = paint('bdb3a3', CONCRETE, 0.766, 0.56);
const curb = paint('c9bfb1', CONCRETE, 0.746, 0.551);
const joint = paint('827a6e', CONCRETE, 0.91, 0.66);
const wall = paint('92887c', CONCRETE, 0.89, 0.612);
const clay = paint('a07664', BRICK, 0.78, 0.46, 0, 0, 2.761);
const setts = paint('968778', BRICK, 0.761, 0.37);
const cover = paint('312d29', STEEL, 0.68, 0.58, 0.34);
const lime = paint('d2c5b2', STUCCO, 0.771, 0.52);

export const level = (road, s, side) => road.at(s, side * 9.2).h + 0.167;
export function floor(road, s, d) {
  const side = Math.sign(d);
  const t = Math.abs(d);
  // A small crossfall into the drainage grate. On the uphill bank
  // carry the sidewalk up to the base of the stone retaining wall.
  const extra =
    side > 0
      ? 1.71 * band(s, 1960, 1970, 1996, 2035) + 0.71 * band(s, 2355, 2380, 2418, 2451)
      : 1.13 * band(s, 1931, 1958, 2065, 2112);
  return level(road, s, side) + 0.007 * (t - 9.2) + extra * smooth(12.2, 22.51, t);
}
export function site(road, s, d, facing = false, slope = false) {
  const y = floor(road, s, d);
  const grade = slope ? (floor(road, s + 0.82, d) - floor(road, s - 0.82, d)) / 1.64 : 0;
  return streetSite(road, s, d, y, facing, grade);
}
function pavement(town, side) {
  const { road } = town;
  const root = town.batch(side > 0 ? 'Clock apron' : 'Waterfront', { to: 474, smooth: true, cast: false });
  const rng = randomStream(7186);
  const start = side > 0 ? 1974 : 1981,
    finish = side > 0 ? 2382 : 2397;
  function row(s) {
    function at(t, offset = 0) {
      const d = t * side,
        q = road.at(s, d);
      return [q.px, floor(road, s, d) + offset, q.pz];
    }
    const limit =
      side > 0
        ? 17.327 + 10.441 * band(s, 2014, 2054, 2341, 2373)
        : 21.32 + 10.8 * band(s, 2068, 2116, 2355, 2383);
    const bands = [9.31, 10.501, 10.673, 10.88, 12.871, 13.133, 15.959, 16.146, limit];
    return [...bands.map((d) => at(d)), at(limit, -3.43)];
  }
  let a = row(start);
  const count = Math.ceil((finish - start) / 3.082);
  const edge = (first, second, k, c) =>
    root.face(
      side > 0
        ? [first[k], first[k + 1], second[k + 1], second[k]]
        : [first[k + 1], first[k], second[k], second[k + 1]],
      c,
    );
  function seal(face, sense) {
    for (let k = 0; k < 8; k++) {
      const x = face[k],
        y = face[k + 1];
      const quad = [x, y, [y[0], y[1] - 4.148, y[2]], [x[0], x[1] - 4.148, x[2]]];
      root.face(sense === side ? quad : quad.reverse(), wall);
    }
  }
  seal(a, -1);
  for (let j = 1; j <= count; j++) {
    const s = mix(start, finish, j / count);
    const b = row(s - 0.041),
      c = row(s);
    const main = tint(cement, 0.953 + 0.071 * rng());
    const mats = [main, j % 4 === 1 ? cover : joint, curb, main, setts, clay, setts, main, wall];
    for (let k = 0; k < 9; k++) {
      edge(a, b, k, mats[k]);
      edge(b, c, k, k === 8 ? wall : k === 5 ? clay : joint);
    }
    a = c;
  }
  seal(a, 1);
}

function retaining(town) {
  const { road } = town;
  const root = town.batch('Cut sandstone', { to: 459 });
  for (const [start, end, side, w] of [
    [1971, 2045, 1, 16.951],
    [2357, 2383, 1, 16.68],
    [1980, 2065, -1, 21.118],
  ]) {
    const n = Math.ceil((end - start) / 4.31);
    const coords = (i) => {
      const s = mix(start, end, i / n);
      const d = side > 0 && s < 2020 ? mix(15.01, w, smooth(2001, 2013, s)) : w * side;
      const h = floor(road, s, d);
      const t = road.at(s, d);
      const rise = Math.max(0.641, town.land.at(t.px, t.pz) - h + 1.378);
      return site(road, s, d, true).inBatch(root).pivot(0, rise, 0);
    };
    let a = coords(0);
    for (let j = 1; j <= n; j++) {
      const b = coords(j);
      const run = (depth, h, y, ink, off = 0) => {
        const corners = [];
        for (let k = 0; k < 8; k++)
          corners.push(
            (k & 4) > 0 === side < 0
              ? b.pos((k & 1 ? 1 : -1) * depth * 0.5 + off, y + (k & 2 ? 1 : -1) * h * 0.5, 0)
              : a.pos((k & 1 ? 1 : -1) * depth * 0.5 + off, y + (k & 2 ? 1 : -1) * h * 0.5, 0),
          );
        root.block(corners, ink);
      };
      // Leave the opening between the two gate posts at the bathhouse.
      if (side < 0 && j > 8 && j <= 10) run(0.606, 3.512, -3.092, wall);
      else {
        run(0.606, 5, -2.53, wall);
        run(0.828, 0.177, 0, lime, -0.062);
      }
      if (!(j % 2)) {
        b.box(-0.107, -1.532, 0, 0.858, 3.361, 0.587, joint);
        b.box(-0.112, 0.193, 0, 1.075, 0.212, 0.815, curb);
      }
      a = b;
    }
  }
}
export function fixtures(road) {
  const lights = [],
    seats = [],
    bins = [],
    pits = [],
    colors = [[], [], [], []];
  const addStandard = (s, side, variant) => {
    const p = site(road, s, side * 11.689);
    lights.push(p);
    if (variant >= 0) colors[variant % 4].push(side > 0 ? p.pivot(0, 0, 0, Math.PI) : p);
  };
  for (const [s, d] of waterfrontPalms()) pits.push(site(road, s, d, false, true));
  const lightStations = [
    [
      1999, 2021, 2040, 2059, 2084.2, 2098, 2135, 2163, 2189, 2224, 2245, 2260, 2275, 2297, 2320, 2340, 2360,
      2380,
    ],
    [1995, 2031, 2061, 2090, 2119, 2149, 2178, 2208, 2237, 2267, 2296, 2326, 2355, 2377],
  ];
  for (const side of [-1, 1]) {
    const bank = lightStations[side > 0 ? 1 : 0];
    bank.forEach((s, i) => {
      addStandard(s, side, i % 2 === 0 && s <= 2358 ? i / 2 + (side === 1 ? 0 : 2) : -1);
      const t = s + (i % 2 === 0 ? -1 : 1) * 3.351;
      if (s < 2000 || s > 2371 || s === 2163 || s === 2189) return;
      if (i % 3 !== 1) seats.push(site(road, t, side * 12.544, true, true));
      if (i % 2 === 1) bins.push(site(road, s - 1.651, side * 11.74, false));
    });
  }
  return { lights, seats, bins, pits, colors };
}
function fittings(town) {
  const { road } = town;
  const { lights, seats, bins, pits, colors } = fixtures(road);
  doubleLight(town.repeat('Embarcadero lanterns', lights, { to: 391 }));
  bench(town.repeat('Benches', seats, { to: 169, probe: false }));
  grate(town.repeat('Tree pits', pits, { to: 118, cast: false, probe: false }));
  bin(town.repeat('Bins', bins, { to: 141, probe: false }));
  colors.forEach((sites, i) =>
    standard(town.repeat('Festival cloth ' + i, sites, { to: 246, probe: false }), i),
  );
  const names = town.batch('Embarcadero signs', { to: 472 });
  for (const [s, text, width] of [
    [2010.36, 'The Embarcadero', 9.19],
    [2200.11, 'Market St', 5.17],
    [2344.66, 'Broadway', 5.29],
  ]) {
    const f = site(road, s, 11.474);
    blade(f.inBatch(names), text, width);
  }
}

export function promenade(town) {
  for (const side of [-1, 1]) pavement(town, side);
  retaining(town);
  fittings(town);
}
