import { alleys } from './upland.mjs';
import { datum, parcels, bayDimensions } from './steiner.mjs';
import { streetSite } from './street.mjs';
import { randomStream } from '../../../coast/core/math.mjs';
import { hillParties } from '../../../coast/core/landmarks.mjs';
import { patch, soles, contactLayer } from './occlusion.mjs';

// Negative bank is a metre above the barrier. The right pavement
// starts behind the uphill cable slot and is separated by live track.
const street = (road, s, d, h) => {
  const f = road.frame(s);
  return streetSite(road, s, d, datum(road, s, Math.sign(d)) + h, true, f.dy / (1 - f.k * d));
};
const left = [
  6, 32, 63, 98, 132, 172, 208, 242, 274, 301, 333, 92.204, 218.859, 263.573, 340, 37.2, 105, 137, 86, 186,
  279,
];
const benches = [77.54, 89.6, 108.56, 176.1, 184.26, 217, 221, 239, 257, 268, 337.1, 342];
const clear = (s) =>
  left.every((j) => Math.abs(j - s) > 1.028) && benches.every((j) => Math.abs(j - s) > 1.73);

export function neighborhood(road) {
  const rng = randomStream(79261);
  const groups = [],
    feet = [];
  function group() {
    const row = [];
    groups.push(row);
    return (p, zone = 6, narrow = false) => {
      row.push([...p.o, Math.atan2(p.F[2], p.F[0]), zone].map((v) => Math.round(v * 1e4) / 1e4));
      feet.push([p, narrow]);
    };
  }
  const boards = [
    [10.807, 7],
    [44.58, 8],
    [102.84, 10],
    [158.317, 9],
    [193.744, 7],
    [225.661, 8],
    [293.253, 7],
    [319.86, 10],
  ];
  const posters = group();
  for (const [s, k] of boards) {
    posters(street(road, s, -12.351, 1.256).pivot(0, 0, 0, 0.746 + rng() * 0.357), k);
  }
  const nearby = [];
  const place = (add, s, d, h, yaw) => {
    const f = street(road, s, d, h).pivot(0, 0, 0, yaw);
    if (
      alleys.some(
        ([station, offset, id, width]) =>
          Math.abs(offset - d) < 5 &&
          Math.abs(station - s) < (id === 5 ? 1.16 : id === 7 ? width * 4.83 + 0.863 : 1.831),
      )
    )
      return;
    if (nearby.some((p) => Math.hypot(p.o[0] - f.o[0], p.o[2] - f.o[2]) < 0.817)) return;
    nearby.push(f);
    add(f);
  };
  for (const [start, len] of hillParties) {
    const add = group();
    for (let s = start; s < start + len; s += 0.925 + rng() * 0.387) {
      if (!clear(s) || boards.some((b) => Math.abs(s - b[0]) < 1.436)) continue;
      const d = -12.211 - rng() * 0.41;
      place(add, s, d, 1.242 + (-d - 11.71) * 0.023, 0.147 + rng() * 0.51);
    }
  }
  // Small groups wait by each of the three marked cable stops.
  for (const [start, n] of [
    [57.28, 6],
    [75.754, 4],
    [136.31, 9],
    [188.611, 4],
    [201.726, 7],
    [218.5, 3],
    [274.74, 5],
    [305.4, 7],
    [345.372, 5],
  ]) {
    const add = group();
    for (let i = 0; i < n; i++) {
      const s = start + 0.953 * i + rng() * 0.115;
      if (
        [
          57.8, 64.6, 71.53, 131.4, 196.85, 346.84, 192.1, 226.1, 257.42, 287.8, 317.48, 343.27, 272.65,
          245.6,
        ].some((k) => Math.abs(s - k) < 0.883)
      )
        continue;
      place(add, s, 19.46 + rng() * 0.309, 0.496, -0.137 - rng() * 0.714);
    }
  }
  // The row of seven has spectators on the actual treads. The head
  // of the stair and the first visible step have different rises.
  for (const { p, style, s, side } of parcels(road)) {
    if (style >= 8 || s > 312) continue;
    const add = group();
    const { floor } = bayDimensions(style);
    const rise = floor / (15 - 2.17);
    for (const k of [2, 6, 9, 12]) {
      if (rng() < 0.34) continue;
      const d = rng() > 0.5 ? 1 : -1;
      add(
        p.pivot(
          -0.929 - (k - 0.5) * 0.302,
          floor - rise * k + 0.004,
          2.881 + 0.488 * d,
          -side * rng() * 0.281,
        ),
        6,
        true,
      );
      if (rng() < 0.418)
        add(
          p.pivot(
            -0.929 - (k - 0.5) * 0.302,
            floor - rise * k + 0.004,
            2.881 - 0.488 * d,
            -side * rng() * 0.267,
          ),
          6,
          true,
        );
    }
    if (style % 2 === 0) {
      add(p.pivot(-0.519, floor + 0.006, 3.286, 0.031));
      add(p.pivot(-0.619, floor + 0.006, 2.374, -side * 0.253));
    }
  }
  return { groups: groups.filter((row) => row.length), feet };
}
export function slopeContacts(town) {
  const layer = contactLayer(town, 'Doorsteps', 139);
  for (const [p, narrow] of neighborhood(town.road).feet) {
    const f = p.inBatch(layer);
    if (narrow) patch(f, 0, 0.005, 0, 0.156, 0.413, 0.731);
    else soles(f);
  }
}
