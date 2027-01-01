// This is a cable railway, with a slot and two running rails. There
// are no overhead conductors. The shuttle is separate from the race.
import { paint, tint, CONCRETE, BRICK, STEEL, STUCCO } from './kit.mjs';
import { datum } from './steiner.mjs';
import { streetSite, blade, bench, doubleLight, bin } from './street.mjs';
import { TAU, randomStream, mix } from '../../../coast/core/math.mjs';
import { GAUGE } from '../../../coast/world/transit.mjs';
import { cableCar } from './powell.mjs';
import { cast, relief } from './letters.mjs';
import { charcoal, cream, white } from './storefront.mjs';

const path = paint('b5a593', CONCRETE, 0.728, 0.547);
const joint = paint('766e66', CONCRETE, 0.837, 0.61);
const gutter = paint('9d968d', CONCRETE, 0.718, 0.579);
const red = paint('965643', BRICK, 0.729, 0.683, 0, 0, 2.21);
const clay = paint('a06b55', BRICK, 0.689, 0.618);
const kerb = paint('d2c7b8', CONCRETE, 0.767, 0.437);
const green = paint('32554c', STEEL, 0.416, 0.298, 0.317);
const ember = paint('b63724', STUCCO, 0.71, 0.39);
const dark = paint('171921', STEEL, 0.633, 0.45, 0.17);
const chrome = paint('a6a59e', STEEL, 0.254, 0.192, 0.726);
const metal = paint('554f48', STEEL, 0.437, 0.529, 0.487);
const insulator = paint('ede5cf', STUCCO, 0.302, 0.316);
const walnut = paint('675343', STUCCO, 0.794, 0.471);
const sign = paint('31261f', STUCCO, 0.73, 0.34);
const span = [49, 359];
const down = 13.364,
  up = 16.631;
const head = 0.341;
const sides = [-1, 1];

function transverse(p, side, a, b, i, c) {
  const points = [a[i], a[i + 1], b[i + 1], b[i]];
  p.face(side === 1 ? points : points.reverse(), c);
}
function closing(p, a, sense) {
  for (let j = 0; j < a.length - 2; j++) {
    const [x, y, z] = a[j],
      [u, h, v] = a[j + 1];
    const quad = [a[j], a[j + 1], [u, h - 1.973, v], [x, y - 1.973, z]];
    p.face(sense === 1 ? quad : quad.reverse(), joint);
  }
}
function pavement(town, side) {
  const { road } = town;
  const p = town.batch(side === 1 ? 'California railway reservation' : 'Alamo Square promenade', {
    to: 565,
    cast: false,
  });
  const rng = randomStream(67107 + side);
  const [start, end] = side === 1 ? [48.8, 360.428] : [-5, 354.074];
  const offsets =
    side === 1
      ? [
          [0, 0.242],
          [10.411, 0.242],
          [10.822, 0.261],
          [11.411, 0.327],
          [11.525, 0.316],
          [12.41, 0.316],
          [14.318, 0.316],
          [15.668, 0.316],
          [17.594, 0.316],
          [18.229, 0.316],
          [18.438, 0.304],
          [18.468, 0.48],
          [18.682, 0.487],
          [20.162, 0.501],
          [20.315, 0.516],
          [23.282, 0.593],
          [25.874, 0.616],
          [25.874, -3.217],
        ]
      : [
          [0, 0.152],
          [10.719, 0.169],
          [10.858, 0.204],
          [11.267, 0.209],
          [11.281, 1.222],
          [11.442, 1.239],
          [11.71, 1.247],
          [13.278, 1.281],
          [13.579, 1.285],
          [16.276, 1.31],
          [19.672, 1.344],
          [19.672, -3.243],
        ];
  const patterns =
    side === 1
      ? [
          path,
          kerb,
          path,
          gutter,
          gutter,
          red,
          clay,
          red,
          gutter,
          metal,
          kerb,
          kerb,
          gutter,
          clay,
          path,
          path,
          joint,
        ]
      : [gutter, metal, gutter, clay, kerb, kerb, path, red, path, path, joint];
  const row = (s) => {
    const f = road.frame(s);
    const y = datum(road, s, side);
    return offsets.map(([t, h]) => {
      const d = side * (t || (side === 1 ? f.right : f.left) + 0.144);
      return [f.x - d * f.fz, y + h, f.z + d * f.fx];
    });
  };
  const count = Math.ceil((end - start) / 2.968);
  let a = row(start);
  closing(p, a, -side);
  for (let j = 1; j <= count; j++) {
    const s = mix(start, end, j / count);
    const b = row(s - 0.033),
      c = row(s);
    const slab = tint(path, 0.946 + 0.084 * rng());
    for (let i = 0; i < patterns.length; i++) {
      const mat = patterns[i];
      transverse(p, side, a, b, i, mat === path ? slab : mat);
      transverse(p, side, b, c, i, mat === red || mat === clay ? mat : joint);
    }
    a = c;
  }
  closing(p, a, side);
}

export function cableLine(road, d) {
  const pts = [];
  for (let s = span[0]; s <= span[1]; s++) {
    const f = road.frame(s);
    pts.push(
      ...[f.x - f.fz * d, datum(road, s, 1) + head, f.z + f.fx * d].map((x) => Math.round(x * 1000) * 0.001),
    );
  }
  return pts;
}
function track(town, d, title) {
  const { road } = town;
  const data = cableLine(road, d);
  const p = town.batch(title, { to: 349, probe: false, cast: false });
  // The gauge is measured to the inner edge of the head, not to the
  // centre of the crown. An inset flangeway sits on the inner side.
  const pattern = [
    [-GAUGE / 2 - 0.151, -0.016],
    [-GAUGE / 2 - 0.08, -0.013],
    [-GAUGE / 2 - 0.073, 0],
    [-GAUGE / 2, 0],
    [-GAUGE / 2 + 0.044, -0.018],
    [-GAUGE / 2 + 0.103, -0.015],
    [-0.136, -0.017],
    [-0.068, -0.009],
    [-0.02, -0.006],
    [0.02, -0.006],
    [0.068, -0.009],
    [0.136, -0.017],
    [GAUGE / 2 - 0.103, -0.015],
    [GAUGE / 2 - 0.044, -0.018],
    [GAUGE / 2, 0],
    [GAUGE / 2 + 0.073, 0],
    [GAUGE / 2 + 0.08, -0.013],
    [GAUGE / 2 + 0.151, -0.016],
  ];
  const materials = [
    gutter,
    metal,
    chrome,
    dark,
    metal,
    null,
    metal,
    chrome,
    dark,
    chrome,
    metal,
    null,
    metal,
    dark,
    chrome,
    metal,
    gutter,
  ];
  let last;
  for (let i = 0; i < data.length / 3; i++) {
    const [x, y, z] = data.slice(i * 3, i * 3 + 3);
    const f = road.frame(span[0] + i);
    const row = pattern.map(([d, h]) => [x - d * f.fz, y + h, z + d * f.fx]);
    if (last)
      for (let j = 0; j < materials.length; j++)
        if (materials[j]) transverse(p, 1, last, row, j, materials[j]);
    last = row;
  }
  for (const s of span) {
    const q = streetSite(road, s, d, datum(road, s, 1) + head, false, road.frame(s).dy).inBatch(p);
    const r = q.pivot(0, 0, 0, s === span[0] ? Math.PI : 0);
    r.box(-0.152, 0.068, 0, 0.467, 0.146, 1.883, walnut);
    for (const side of sides) {
      r.beam([-0.994, -0.014, side * 0.539], [-0.108, 0.575, side * 0.539], 0.139, 0.134, metal);
      r.box(-0.148, 0.32, side * 0.526, 0.131, 0.634, 0.149, metal);
    }
    r.box(-0.154, 0.63, 0, 0.191, 0.236, 1.992, ember);
    for (let j = -2; j <= 2; j++) r.box(-0.273, 0.63, j * 0.389, 0.079, 0.224, 0.176, cream);
  }
  return data;
}

function stop(p) {
  p.tube([0, 0, 0], [0, 3.76, 0], 0.069, green, 8, 0.053);
  p.tube([0, 0.001, 0], [0, 0.7, 0], 0.181, charcoal, 7, 0.131);
  p.tube([0, 0.644, 0], [0, 0.749, 0], 0.157, green, 8);
  p.box(0, 2.883, 0, 0.092, 1.332, 0.988, metal);
  for (const s of sides) {
    const q = p.pivot(0, 0, 0, s === 1 ? 0 : TAU / 2);
    q.box(-0.054, 2.898, 0, 0.041, 1.264, 0.918, cream);
    q.box(-0.076, 3.306, 0, 0.034, 0.46, 0.927, ember);
    cast(q, -0.101, 3.301, 0, 'STOP', 0.216, white, { width: 0.794, depth: 0, resolution: 2 });
    cast(q, -0.087, 2.874, 0, 'CABLE CAR', 0.112, sign, { width: 0.778, depth: 0, resolution: 2 });
    relief(q, -0.095, 2.526, 0, 0.73, green, 0.014);
  }
}

function wires(p, frames) {
  for (let i = 1; i < frames.length; i++) {
    const a = frames[i - 1],
      b = frames[i];
    const rng = randomStream(i * 53);
    for (const [z, y, r, sag] of [
      [-0.816, 9.27, 0.016, 0.89],
      [0.811, 9.27, 0.016, 0.91],
      [0, 8.18, 0.029, 1.05],
      [0.306, 7.901, 0.024, 1.143],
    ]) {
      const u = a.pos(0, y, z),
        v = b.pos(0, y, z),
        depth = sag * (0.83 + 0.231 * rng());
      const c = (j) => [mix(u[0], v[0], j), mix(u[1], v[1], j) - 4 * depth * j * (1 - j), mix(u[2], v[2], j)];
      for (let j = 0; j < 9; j++) p.beam(c(j / 9), c((j + 1) / 9), r * 2, r * 2, dark);
    }
  }
}
function mast(p) {
  p.tube([0, -0.067, 0], [0, 9.117, 0], 0.183, walnut, 9, 0.121);
  p.box(0, 8.89, 0, 0.211, 0.168, 2.207, walnut);
  p.box(0, 7.947, 0.13, 0.123, 0.557, 0.548, walnut);
  for (const s of sides) {
    p.beam([-0.061, 8.138, 0], [-0.061, 8.83, s * 0.734], 0.063, 0.064, metal);
    p.tube([0, 8.892, s * 0.813], [0, 9.305, s * 0.813], 0.059, charcoal, 8);
    for (let j = 0; j < 3; j++)
      p.tube([0, 8.97 + j * 0.095, s * 0.813], [0, 9.017 + j * 0.095, s * 0.813], 0.117, insulator, 8, 0.087);
  }
  p.tube([0, 0.563, 0], [0, 0.968, 0], 0.185, ember, 8);
  p.tube([0, 0.913, 0], [0, 1.019, 0], 0.188, cream, 8);
  p.tube([0, 7.263, 0], [0, 7.35, 0], 0.16, metal, 8);
}
function rails(p, road, start, finish, d, side) {
  const steps = Math.ceil((finish - start) / 2.957);
  let old = null;
  for (let i = 0; i <= steps; i++) {
    const s = mix(start, finish, i / steps);
    const h = datum(road, s, side) + (side > 0 ? 0.251 : 1.227);
    const q = streetSite(road, s, d, h);
    q.inBatch(p).tube([0, -0.072, 0], [0, 1.128, 0], 0.059, green, 7, 0.052);
    q.inBatch(p).tube([0, 1.045, 0], [0, 1.16, 0], 0.071, metal, 7);
    if (old)
      for (const y of [0.252, 0.704, 1.086])
        p.beam(old.pos(0, y, 0), q.pos(0, y, 0), y === 1.086 ? 0.069 : 0.048, 0.054, green);
    old = q;
  }
}
export function transit(town) {
  const { road } = town;
  pavement(town, 1);
  pavement(town, -1);
  const outbound = track(town, down, 'Outbound slot');
  const inbound = track(town, up, 'Inbound slot');
  cableCar(town, outbound, 77, 106.8);
  cableCar(town, inbound, 7, 28.6);
  const at = (s, d, h, facing = false, tilt = false) =>
    streetSite(road, s, d, datum(road, s, Math.sign(d)) + h, facing, tilt ? road.frame(s).dy : 0);
  const signs = town.batch('Street names', { to: 358 });
  for (const [s, name, w] of [
    [96.2, 'California', 5.32],
    [191.6, 'Steiner', 4.448],
    [298.5, 'Alamo Sq', 5.617],
  ])
    blade(at(s, 11.21, 0.269).inBatch(signs), name, w, 7.611);
  const posts = town.batch('Safety railings', { to: 211, probe: false });
  rails(posts, road, -4.69, 353.331, -11.45, -1);
  rails(posts, road, 49.43, 359.294, 10.724, 1);
  const stops = [57.8, 196.85, 346.84];
  const postsAt = stops.flatMap((s) => [at(s, 18.953, 0.47), at(s, 11.4, 0.261)]);
  stop(town.repeat('Cable car stops', postsAt, { to: 203 }));
  const lanterns = [6, 32, 63, 98, 132, 172, 208, 242, 274, 301, 333].map((s) => at(s, -12.054, 1.202));
  doubleLight(town.repeat('Street lights', lanterns, { to: 266 }));
  const poles = [64.6, 97.9, 131.4, 162.35, 192.1, 226.1, 257.42, 287.8, 317.48, 343.27].map((s) =>
    at(s, 19.188, 0.477),
  );
  mast(town.repeat('Utilities', poles, { to: 397 }));
  wires(town.batch('Street lines', { to: 327, cast: false, probe: false }), poles);
  const benches = [77.54, 89.6, 108.56, 176.1, 184.26, 217, 221, 239, 257, 268, 337.1, 342].map((s) =>
    at(s, -13.422, 1.268, true, true),
  );
  for (const s of [52.704, 193.94, 350.996]) benches.push(at(s, 20.414, 0.471, true, true));
  bench(town.repeat('Waiting', benches, { to: 161 }));
  const baskets = [92.204, 218.859, 263.573, 340].map((s) => at(s, -13.112, 1.243));
  for (const s of [55.217, 199.265, 354.865]) baskets.push(at(s, 20.844, 0.524));
  bin(town.repeat('Corner bins', baskets, { to: 143 }));
}
