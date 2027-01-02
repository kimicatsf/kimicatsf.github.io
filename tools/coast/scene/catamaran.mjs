// Bay commuters. X is forward and +Z is starboard. A pair of demi-hulls
// carry the bridge deck above the water, leaving a clear tunnel underneath.
import { paint, glow, STEEL, GLASS, lerp } from './kit.mjs';
import { cast, relief } from './letters.mjs';
import { egg, kitten } from './crew.mjs';
import { DEMI, HULL } from '../../../coast/world/shipping.mjs';

const sides = [-1, 1];
const enamel = (c) => paint(c, 0, 0.34, 0.137, 0.033);
const white = enamel('f4f3e9'),
  ivory = enamel('dbdedc'),
  fender = paint('1b2327'),
  aluminum = paint('cad2d1', STEEL, 0.39, 0.256, 0.56),
  deck = paint('777977', STEEL, 0.63, 0.41, 0.255),
  dark = enamel('172e3a'),
  glass = paint('162a34', GLASS, 0.221, 0.05, 0.052),
  mint = enamel('a5cfbd'),
  turquoise = enamel('247976'),
  blue = enamel('1e526b'),
  rose = enamel('efa2af'),
  orange = enamel('f24f25'),
  honey = enamel('f0b650');

function demiHull(f) {
  // At the stem the entrance becomes plumb above the black waterline.
  const courses = [
    [-HULL * 0.5, 0.81, 0.08],
    [-16, 0.96, 0],
    [-10, 1, 0],
    [0, 1, 0],
    [7, 1, 0],
    [12, 0.972, 0.005],
    [15.8, 0.77, 0.043],
    [18.72, 0.399, 0.136],
    [20.1, 0.025, 0.52],
  ];
  const profile = [
    [0.23, -1.76],
    [0.89, -1.64],
    [1.39, -0.571],
    [1.51, -0.269],
    [1.58, 0.362],
    [1.625, 0.514],
    [1.671, 0.618],
    [1.736, 1.238],
    [1.777, 1.376],
    [1.827, 2.023],
    [1.821, 2.28],
  ];
  const bands = [dark, dark, fender, fender, ivory, turquoise, blue, mint, blue, white];
  const row = [];
  for (const [x, w, h] of courses) {
    const ring = [];
    for (const side of sides)
      for (const [r, y] of side < 0 ? profile : profile.slice().reverse()) {
        const v = y + (y < -0.48 ? h * 1.74 : h * 0.24);
        ring.push([x - Math.max(0, 1.2 - y) * Math.max(0, x - 10) * 0.04, v, side * r * w]);
      }
    const previous = row.at(-1);
    if (previous) {
      for (let i = 0; i < ring.length; i++) {
        const j = (i + 1) % ring.length;
        const color =
          i < bands.length ? bands[i] : i === bands.length ? deck : bands[ring.length - i - 2] || dark;
        f.face([previous[i], previous[j], ring[j], ring[i]], color);
      }
    }
    row.push(ring);
  }
  f.face(row[0].slice().reverse(), dark);
  f.face(row.at(-1), blue);
}
const corners = ([x0, x1, y, w, a = 0.6, b = 1.226]) => [
  [x0, y, -w + a],
  [x0, y, w - a],
  [x0 + a, y, w],
  [x1 - b, y, w],
  [x1 - b * 0.26, y, w - b * 0.45],
  [x1, y, w - b],
  [x1, y, -w + b],
  [x1 - b * 0.26, y, -w + b * 0.45],
  [x1 - b, y, -w],
  [x0 + a, y, -w],
];
function strake(p, a, b, finish, top = null, base = null) {
  const low = corners(a),
    high = corners(b);
  for (let i = 0; i < low.length; i++) {
    const j = (i + 1) % low.length;
    p.face([low[i], low[j], high[j], high[i]], finish);
  }
  if (top) p.face(high, top);
  if (base) p.face(low.reverse(), base);
}
function skirt(p, a, b, h, c, top = c) {
  strake(
    p,
    a,
    b.map((x, i) => (i === 2 ? x + h : x)),
    c,
    top,
    c,
  );
}
function deckPlate(p, q) {
  for (const s of sides) demiHull(p.pivot(0, 0, s * DEMI));
  const cut = [-19.9, 18.96, 1.32, 4.72, 0.68, 1.45],
    cap = [-20.07, 19.45, 2.16, 5.943, 0.62, 1.147];
  strake(p, cut, cap, blue, null, dark);
  skirt(p, cap, cap, 0.224, ivory, deck);
  const pts = corners(cap);
  // Replaceable rubber belting. Midships it steps up where passengers board.
  for (let j = 0; j < pts.length; j++) q.beam(pts[j], pts[(j + 1) % pts.length], 0.251, 0.205, fender);
  for (const s of sides) {
    const z = s * 6.008;
    q.beam([-19.24, 1.976, z], [-3.75, 1.976, z], 0.201, 0.143, dark);
    q.beam([-3.75, 1.976, z], [-3.065, 2.72, z], 0.201, 0.143, dark);
    q.beam([-3.065, 2.72, z], [0.019, 2.72, z], 0.201, 0.143, dark);
    q.beam([0.019, 2.72, z], [0.731, 1.976, z], 0.201, 0.143, dark);
    for (const x of [-16.7, -15.7, -14.7, 6.77, 7.77, 8.77]) {
      const foot = q.pivot(x, 1.659, s * 5.978, (-s * Math.PI) / 2);
      foot.tube([0, 0, 0], [-0.079, 0, 0], 0.235, white, 10);
      foot.tube([-0.079, 0, 0], [-0.095, 0, 0], 0.18, glass, 10);
    }
  }
}
function cabin(p, q, low, high, v) {
  strake(p, low, high, glass, dark, dark);
  const a = corners(low),
    b = corners(high);
  for (let i = 0; i < a.length; i++) {
    q.beam(a[i], b[i], 0.101, 0.145, white);
    const j = (i + 1) % a.length;
    let n = i === 2 || i === 8 ? v : i === 0 || i === 5 ? 5 : 1;
    for (let k = 1; k < n; k++) q.beam(lerp(a[i], a[j], k / n), lerp(b[i], b[j], k / n), 0.083, 0.091, dark);
  }
}
function saloon(p, q) {
  const low = [-15.034, 12.01, 2.31, 5.643],
    middle = [-14.8, 11.8, 3.07, 5.643];
  strake(p, low, middle, white);
  const roof = [-14.41, 9.52, 4.641, 5.643];
  cabin(p, q, middle, roof, 12);
  strake(p, roof, [-14.35, 9.42, 4.89, 5.643], white);
  skirt(p, [-18.795, 10.32, 4.845, 5.857], [-18.694, 10.214, 4.845, 5.96], 0.321, ivory, deck);
  const curb = [-18.694, 10.214, 5.166, 5.96],
    top = [-18.493, 9.207, 5.85, 5.96];
  strake(p, curb, top, white, deck);
  const upper = [-12.796, 8.644, 5.794, 5.43],
    upperRoof = [-12.4, 6.86, 7.484, 5.43];
  cabin(p, q, upper, upperRoof, 10);
  strake(p, upperRoof, [-12.36, 6.689, 7.78, 5.43], ivory);
  skirt(p, [-13.134, 7.706, 7.652, 5.642], [-13.068, 7.58, 7.652, 5.74], 0.317, white, ivory);
  // Outward rake of the wheelhouse glazing under a broad white brow.
  const bridge = [-0.391, 5.646, 8.514, 4.52, 1.14, 1.575];
  strake(p, [-0.38, 5.549, 7.957, 4.52, 1.14, 1.575], bridge, white);
  const roofline = [-0.884, 6.28, 10.143, 4.955, 1.173, 1.73];
  cabin(p, q, bridge, roofline, 4);
  skirt(
    p,
    [-1.275, 6.659, 10.109, 5.204, 0.94, 1.86],
    [-1.279, 6.68, 10.109, 5.24, 0.94, 1.86],
    0.291,
    white,
  );
  for (const s of sides) {
    // An oblique band in the freeboard carries up into the window brow.
    const art = (points, z, c) =>
      p.face(
        (s < 0 ? points.slice().reverse() : points).map(([x, y]) => [x, y, s * z]),
        c,
      );
    art(
      [
        [-12.5, 2.415],
        [-6.48, 2.415],
        [1.2, 4.84],
        [-2.9, 4.84],
      ],
      5.654,
      turquoise,
    );
    art(
      [
        [-10.37, 2.415],
        [-6.454, 2.415],
        [1.278, 4.84],
        [-1.954, 4.84],
      ],
      5.658,
      mint,
    );
    art(
      [
        [-2.91, 4.832],
        [1.201, 4.832],
        [1.584, 5.834],
        [0.559, 5.834],
      ],
      5.976,
      turquoise,
    );
    art(
      [
        [0.55, 5.794],
        [1.579, 5.794],
        [4.512, 7.654],
        [1.991, 7.654],
      ],
      5.439,
      mint,
    );
    art(
      [
        [1.991, 7.654],
        [4.512, 7.654],
        [7.936, 5.794],
        [5.127, 5.794],
      ].reverse(),
      5.446,
      rose,
    );
    art(
      [
        [5.127, 5.166],
        [7.936, 5.166],
        [7.57, 5.849],
        [4.87, 5.849],
      ],
      5.975,
      rose,
    );
    art(
      [
        [4.635, 4.83],
        [7.506, 4.83],
        [9.63, 2.46],
        [6.939, 2.46],
      ].reverse(),
      5.661,
      rose,
    );
    p.box(-14.106, 6.263, 4.718 * s, 1.942, 1.792, 1.724, white);
    p.box(-14.211, 7.32, 4.718 * s, 1.764, 0.47, 1.759, dark);
    p.box(-14.09, 7.556, 4.718 * s, 1.954, 0.242, 1.845, white);
    for (let i = 0; i < 3; i++) q.box(-14.236, 6.178 + i * 0.267, 5.593 * s, 1.206, 0.163, 0.028, dark);
    for (const x of [-18.868, -16.21])
      q.beam([x - 0.6, 2.164, 5.61 * s], [x, 4.895, s * 5.61], 0.28, 0.26, white);
    for (const x of [-1.13, 4.712]) {
      q.box(x, 3.64, s * 5.703, 1.172, 2.525, 0.081, ivory);
      q.box(x, 3.988, s * 5.749, 0.899, 1.285, 0.023, glass);
      q.box(x + 0.386, 3.412, s * 5.786, 0.063, 0.426, 0.093, aluminum);
    }
    const band = q.pivot(-7.3, 5.508, s * 5.978, (-s * Math.PI) / 2);
    cast(band, 0, 0, 0.37, 'BAY CATAMARANS', 0.378, dark, {
      width: 9.674,
      weight: 760,
      depth: 0,
      resolution: 2,
    });
    relief(band, 0, 0, -5.219, 1.057, turquoise, 0);
  }
}

const rail = (p, a, b, n, h = 1.054) => {
  const lift = ([x, y, z], u) => [x, y + u, z];
  for (let i = 0; i <= n; i++) {
    const t = lerp(a, b, i / n);
    p.beam(t, lift(t, h), 0.047, 0.053, aluminum);
  }
  for (const r of [0.318, 0.618, 1])
    p.beam(lift(a, h * r), lift(b, h * r), r === 1 ? 0.063 : 0.035, 0.045, ivory);
};
function mast(p, q) {
  const at = (y) => [0.81 - 0.224 * (y - 10.323), y, 0];
  p.tube(at(10.31), at(14.745), 0.231, white, 7, 0.092);
  for (const h of [11.229, 13.14, 14.52]) {
    const [x, y] = at(h),
      z = (15.8 - y) * 0.483;
    p.box(x, y, 0, 0.204, 0.176, 2 * z, ivory);
    p.tube([x + 0.18, y, 0], [x + 0.18, y + 0.434, 0], 0.098, aluminum, 6);
    q.tube([x + 0.18, y + 0.376, 0], [x + 0.18, y + 0.594, 0], 0.169, glow('fff9ec', 2.4), 8);
    for (const side of sides) {
      q.tube([x, y, z * side], [x, y + 0.718, side * z], 0.042, ivory, 5, 0.014);
      q.beam(at(y - 0.697), [x, y, z * side * 0.916], 0.053, 0.065, white);
    }
  }
  for (const s of sides) {
    p.tube([-0.56, 10.378, s * 3.78], [-0.56, 10.846, s * 3.78], 0.104, aluminum, 6);
    egg(p, -0.56, 11.06, 3.78 * s, 0.384, 0.396, 0.384, white, 8, 5);
    q.tube(
      [1.059, 10.28, 4.9 * s],
      [1.059, 10.539, 4.9 * s],
      0.164,
      s > 0 ? glow('29e1a5', 2.6) : glow('ff5333', 2.9),
      8,
    );
    q.tube([5.006, 10.242, 3.465 * s], [5.006, 10.562, 3.465 * s], 0.073, aluminum, 6);
    q.tube([4.665, 10.67, s * 3.465], [5.162, 10.67, s * 3.465], 0.183, fender, 10, 0.219);
    q.tube([5.16, 10.67, s * 3.465], [5.202, 10.67, s * 3.465], 0.186, glass, 10);
  }
  p.tube(at(14.711), at(15.63), 0.048, aluminum, 5, 0.018);
  p.tube([-3.18, 7.93, 0], [-3.18, 8.89, 0], 0.195, ivory, 8, 0.238);
  p.tube([-3.18, 8.654, 0], [-3.18, 9.385, 0], 0.54, white, 9, 0.668);
  for (let i = 0; i < 3; i++) {
    const x = -5.81 - i * 2.66;
    q.box(x, 8.241, 0, 2.23, 0.69, 4.09, white);
    for (const s of sides) q.box(x, 8.28, 2.051 * s, 1.724, 0.319, 0.041, aluminum);
  }
}
function floatRing(q, x, y, z) {
  // Reflective tape interrupts the orange collar.
  const r = 0.313,
    n = 16,
    f = (a) => [x + r * Math.cos(a), y + r * Math.sin(a), z];
  for (let i = 0; i < n; i++)
    q.tube(f((i * Math.PI) / 8), f(((i + 1) * Math.PI) / 8), 0.073, i % 4 ? orange : white, 5, 0.077, false);
}
function outfit(p, q) {
  for (const s of sides) {
    rail(q, [12.102, 2.38, 5.799 * s], [18.132, 2.38, 5.799 * s], 6);
    rail(q, [18.132, 2.38, 5.799 * s], [19.32, 2.38, 4.462 * s], 1);
    rail(q, [-19.863, 2.38, 5.345 * s], [-15.38, 2.38, 5.805 * s], 4);
    rail(q, [-18.27, 5.817, s * 5.68], [-12.638, 5.817, s * 5.68], 5, 0.72);
    rail(q, [-12.916, 7.923, s * 5.079], [-1.11, 7.923, s * 5.079], 10, 0.83);
    q.beam([-0.91, 7.985, 4.38 * s], [-12.6, 7.985, 4.38 * s], 0.128, 0.11, white);
    floatRing(q, -16.496, 6.057, s * 5.931);
    for (let j = 0; j < 3; j++) {
      const x = 13.88 + j * 1.815,
        z = 3.043 * s;
      p.tube([x, 2.897, z - 0.799], [x, 2.897, z + 0.799], 0.431, white, 9);
      for (const h of [-0.515, 0.515]) {
        q.tube([x, 2.897, z + h - 0.075], [x, 2.897, z + h + 0.075], 0.454, aluminum, 9);
        q.box(x, 2.48, z + h, 0.886, 0.284, 0.174, deck);
      }
    }
    for (const x of [-19.118, 18.805]) {
      q.box(x, 2.43, 4.314 * s, 0.622, 0.136, 0.807, aluminum);
      for (const k of [-1, 1]) {
        const a = [x, 2.43, s * 4.314 + 0.194 * k],
          b = [a[0], 2.957, a[2]];
        q.tube(a, b, 0.137, dark, 7);
        q.tube(b, [b[0], 3.042, b[2]], 0.183, dark, 7);
      }
    }
  }
  rail(q, [19.32, 2.38, -4.474], [19.32, 2.38, 4.474], 7);
  rail(q, [-18.403, 5.845, -5.286], [-18.403, 5.845, 5.286], 9, 0.72);
  rail(q, [-19.82, 2.38, -5.321], [-19.82, 2.38, 5.321], 10);
  for (const s of sides) q.box(-16.73, 5.993, 3.23 * s, 2.81, 0.395, 1.853, deck);
  for (const s of sides) q.box(-18.578, 3.512, s * 5.505, 0.041, 0.879, 0.504, honey);
  // Deckhands look back down the wake.
  for (const [z, i] of [
    [1.926, 2],
    [1.217, 0],
    [-2.843, 1],
  ]) {
    const body = q.pivot(-18.064, 5.846, z, 0.069 * z);
    const vest = i === 0 ? turquoise : orange;
    for (const a of sides) {
      body.tube([-0.061, 0.096, 0.145 * a], [0, 0.612, 0.107 * a], 0.087, dark, 6, 0.097);
      egg(body, -0.094, 0.05, 0.146 * a, 0.128, 0.07, 0.086, fender, 7, 4);
      body.tube([-0.062, 0.863, 0.174 * a], [-0.207, 0.668, 0.213 * a], 0.079, dark, 6, 0.074);
      body.tube([-0.207, 0.668, 0.213 * a], [-0.349, 0.743, 0.17 * a], 0.076, vest, 6, 0.052);
      egg(body, -0.345, 0.744, 0.17 * a, 0.062, 0.049, 0.066, ivory, 6, 4);
    }
    body.tube([0, 0.472, 0], [-0.04, 0.863, 0], 0.171, vest, 8, 0.215);
    body.tube([-0.02, 0.6, 0], [-0.026, 0.669, 0], 0.196, white, 8, 0.204);
    egg(body, -0.042, 0.871, 0, 0.194, 0.133, 0.233, vest, 8, 4);
    body.tube([-0.047, 0.885, 0], [-0.056, 1.063, 0], 0.126, dark, 6, 0.109);
    kitten(body.pivot(-0.079, 1.128, 0, 0.164 * z), i, i === 0);
  }
}
export function launch(town) {
  function part(name, detail = false, id = null) {
    const origin = [0, 0, 0];
    return town.batch(name, {
      cast: false,
      probe: false,
      water: !detail,
      smooth: true,
      ship: { origin, detail, id },
      ambient: 0.734,
    });
  }
  const p = part('Bay commuters'),
    q = part('Passenger decks', true);
  deckPlate(p, q);
  saloon(p, q);
  mast(p, q);
  outfit(p, q);
  for (const [id, name] of ['FETCH', 'RETURN'].entries()) {
    const label = part(name, true, id);
    for (const s of sides) {
      const frame = label.pivot(2.49, 2.705, s * 5.677, (-s * Math.PI) / 2);
      cast(frame, 0, 0, 0, name, 0.412, dark, {
        weight: 770,
        width: 2.814,
        spacing: 0.29,
        resolution: 2,
        depth: 0,
      });
    }
    cast(label, -18.738, 5.491, 0, name, 0.4, dark, { width: 4.113, depth: 0, resolution: 2 });
  }
}
