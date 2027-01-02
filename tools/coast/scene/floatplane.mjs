// The camera ship. A short radial nose, high wing, straight struts,
// ventral rudder and two stepped floats. X forward, Y up, Z starboard.
import { Frame, GLASS, paint, glow, normal } from './kit.mjs';
import { cast, relief } from './letters.mjs';
import { egg } from './crew.mjs';
import { printed } from './press.mjs';

const sides = [-1, 1];
const enamel = (c) => paint(c, 0, 0.31, 0.071, 0.066);
const milk = enamel('fff4d9'),
  chalk = enamel('dbdaca'),
  teal = enamel('045153'),
  mint = enamel('97dac6'),
  orange = enamel('f55321'),
  red = enamel('be391c'),
  honey = enamel('ffbc40'),
  glass = paint('172732', GLASS, 0.172, 0.01, 0.072),
  rubber = paint('201c1a'),
  dark = enamel('19252d'),
  nickel = paint('a6adb3', 0, 0.274, 0.121, 0.641),
  trim = paint('eee5d9', 0, 0.228, 0.088, 0.516);

function loft(p, stations, ring, finish, cap) {
  let prev;
  for (const [index, station] of stations.entries()) {
    const row = ring(...station);
    if (!prev) p.face(row.slice().reverse(), cap);
    else
      for (let j = 0; j < row.length; j++) {
        const k = (j + 1) % row.length;
        const coat = typeof finish === 'function' ? finish(j, index) : finish[j];
        p.face([prev[j], prev[k], row[k], row[j]], coat);
      }
    prev = row;
  }
  p.face(prev, cap);
}
function body(p) {
  // The waist stripe narrows all the way down to the rudder post.
  const profile = [
    [-6.69, 0.046, 0.51, 0.822],
    [-6.27, 0.11, 0.397, 0.862],
    [-5.6, 0.184, 0.267, 0.912],
    [-3.22, 0.406, -0.113, 1.08],
    [-1.89, 0.566, -0.371, 1.192],
    [-1.28, 0.675, -0.46, 1.215],
    [-0.96, 0.72, -0.497, 1.194],
    [0.78, 0.72, -0.602, 1.194],
    [1.315, 0.699, -0.615, 0.748],
    [1.56, 0.646, -0.649, 0.674],
    [1.715, 0.653, -0.653, 0.663],
  ];
  const shape = (x, w, a, b) => {
    const u = b - a,
      row = [];
    for (const s of sides) {
      const wall = [
        [0.38, 0],
        [0.81, 0.038],
        [0.97, 0.147],
        [1, 0.264],
        [1, 0.312],
        [1, 0.436],
        [1, 0.468],
        [1, 0.537],
        [0.942, 0.865],
        [0.735, 1],
      ];
      for (const [z, y] of s < 0 ? wall : wall.reverse()) row.push([x, a + u * y, s * z * w]);
    }
    return row;
  };
  const bands = [milk, milk, milk, teal, orange, honey, milk, milk, milk];
  loft(
    p,
    profile,
    shape,
    (j, i) => {
      if (j === 19) return chalk;
      if (j === 9) return i === 8 ? glass : i > 8 ? teal : milk;
      const side = j < 9 ? j : 18 - j;
      if (i === 8 && side >= 7) return glass;
      return bands[side];
    },
    teal,
  );
  for (const s of sides) {
    const place = (x, y) => [x, y, s * (0.738 - (y - 0.36) * 0.074)];
    const bottom = [
      [-0.871, 0.436],
      [-0.264, 0.451],
      [-0.094, 0.451],
      [0.756, 0.45],
    ];
    const top = [
      [-0.833, 1.025],
      [-0.253, 1.025],
      [0.114, 1.025],
      [0.706, 1.025],
    ];
    for (const i of [0, 2]) {
      const pane = [bottom[i], bottom[i + 1], top[i + 1], top[i]].map((pt) => place(...pt));
      p.face(s > 0 ? pane : pane.slice().reverse(), glass);
      for (let i = 0; i < 4; i++) p.beam(pane[i], pane[(i + 1) % 4], 0.043, 0.041, trim);
    }
    p.beam(place(0.791, 1.094), [1.326, 0.725, s * 0.543], 0.075, 0.065, milk);
    p.beam(place(0.02, 0.421), place(0.105, 1.057), 0.024, 0.029, teal);
    for (const x of [-0.875, -0.018]) p.box(x, 0.384, 0.731 * s, 0.137, 0.029, 0.043, trim);
    const w = p.pivot(-1.51, 0.742, 0.606 * s, s > 0 ? -0.166 : 0.166);
    w.box(0, 0, 0, 0.357, 0.297, 0.069, milk);
    w.box(0, 0, s * 0.035, 0.314, 0.245, 0.034, glass);
    const emblem = p.pivot(-3.379, 0.685, 0.377 * s, s > 0 ? -1.408 : 1.408);
    cast(emblem, -0.039, 0, 0, '77', 0.29, teal, { depth: 0.039, weight: 920, spacing: 0.005 });
  }
  p.beam([1.317, 0.754, 0], [0.753, 1.221, 0], 0.052, 0.043, milk);
  p.beam([-0.362, 1.267, 0], [-0.634, 1.702, 0], 0.026, 0.042, nickel);
  p.beam([-0.622, 1.681, 0], [-5.991, 2.276, 0], 0.009, 0.008, dark);
}
function radial(p) {
  p.tube([1.488, 0, 0], [2.141, 0, 0], 0.703, orange, 24, 0.686, false);
  p.tube([1.57, 0, 0], [1.674, 0, 0], 0.708, honey, 24, 0.705, false);
  p.tube([1.467, 0, 0], [1.509, 0, 0], 0.714, teal, 24, 0.711);
  p.tube([2.14, 0, 0], [2.276, 0, 0], 0.686, orange, 24, 0.595);
  p.tube([2.276, 0, 0], [2.302, 0, 0], 0.574, trim, 24, 0.546);
  p.tube([2.302, 0, 0], [2.323, 0, 0], 0.535, rubber, 24);
  for (let i = 0; i < 9; i++) {
    const angle = (i * Math.PI * 2) / 9;
    const y = Math.cos(angle),
      z = Math.sin(angle);
    p.tube([2.319, 0.143 * y, 0.143 * z], [2.321, 0.476 * y, 0.476 * z], 0.081, nickel, 6, 0.114);
  }
  p.tube([2.28, 0, 0], [2.418, 0, 0], 0.222, dark, 12, 0.139);
  egg(p, 2.449, 0, 0, 0.211, 0.163, 0.163, trim, 12);
  p.box(1.899, -0.622, 0, 0.779, 0.267, 0.342, teal);
  p.box(2.29, -0.634, 0, 0.031, 0.121, 0.253, dark);
  p.tube([1.765, -0.536, 0.173], [1.193, -0.814, 0.308], 0.101, nickel, 8, 0.085);
}
function floats(p) {
  const spacing = 1.461;
  const section = (x, w, top, depth) => {
    const row = [];
    for (const s of sides) {
      const wall = [
        [0.041, 1],
        [0.522, 0.852],
        [1, 0.698],
        [0.937, 0.54],
        [0.874, 0.33],
        [0.839, 0.254],
        [0.806, 0.161],
        [0.719, 0.029],
      ];
      for (const [z, y] of s < 0 ? wall : wall.reverse()) row.push([x, top - depth * y, s * w * z]);
    }
    return row;
  };
  const band = [nickel, chalk, teal, teal, honey, orange, milk];
  const skin = (j) => (j === 15 ? nickel : j === 7 ? chalk : band[j < 7 ? j : 14 - j]);
  for (const s of sides) {
    const f = p.pivot(0, 0, s * spacing, 0, -0.034);
    // A short vertical step breaks the suction of the afterbody.
    loft(
      f,
      [
        [-4.198, 0.241, -1.386, 0.255],
        [-2.12, 0.417, -1.342, 0.414],
        [-0.453, 0.496, -1.333, 0.596],
      ],
      section,
      skin,
      teal,
    );
    loft(
      f,
      [
        [-0.453, 0.496, -1.333, 0.835],
        [1.431, 0.493, -1.335, 0.845],
        [2.12, 0.46, -1.341, 0.782],
        [2.956, 0.332, -1.369, 0.568],
        [3.529, 0.096, -1.481, 0.248],
        [3.576, 0.025, -1.568, 0.087],
      ],
      section,
      skin,
      teal,
    );
    f.beam([-4.188, -1.477, 0], [-4.499, -1.404, 0], 0.068, 0.087, nickel);
    egg(f, -4.551, -1.394, 0, 0.257, 0.237, 0.03, teal, 8, 4);
    f.box(3.101, -1.388, 0, 0.164, 0.092, 0.101, rubber);
    for (const [x, d, a] of [
      [-2.349, -1.876, -0.224],
      [-0.642, 0.474, -0.49],
      [1.361, 1.172, -0.539],
      [1.361, 0.512, -0.46],
    ]) {
      const joint = [x, -1.362 - 0.034 * x, s * spacing];
      p.beam(joint, [d, a, s * 0.494], 0.113, 0.085, trim);
      p.box(...joint, 0.196, 0.104, 0.143, teal);
    }
    for (const x of [-0.642, 1.361])
      p.tube([x, -1.394 - 0.034 * x, spacing * s], [x - 0.061, -0.45, -s * 0.523], 0.014, nickel, 4);
    for (const x of [-1.715, -0.736])
      p.beam([x, -1.262, spacing * s], [x + 0.232, -0.25, s * 0.592], 0.042, 0.037, nickel);
    for (const t of [0, 0.33, 0.66, 1])
      p.box(-1.226 + 0.232 * t, -1.262 + t * 1.012, (spacing - 0.869 * t) * s, 1.081, 0.035, 0.121, trim);
  }
  for (const x of [-0.642, 1.361]) p.box(x, -1.427 - 0.034 * x, 0, 0.156, 0.109, 2 * spacing, trim);
}

// Cambered section. Keep the lower skin beneath the registration flat.
function surface(p, span, cap) {
  const shape = [
    [0, 0.133],
    [0.258, 0.019],
    [0.339, 0],
    [0.893, 0],
    [0.977, 0.172],
    [1, 0.437],
    [0.979, 0.741],
    [0.913, 0.905],
    [0.743, 1],
    [0.473, 0.868],
    [0.233, 0.583],
    [0, 0.233],
  ];
  const airfoil = ([z, x, y, chord, h]) => shape.map(([u, v]) => [x + chord * u, y + h * v, z]);
  let prev;
  for (const row of span) {
    const profile = airfoil(row);
    if (!prev) p.face(profile.slice().reverse(), cap);
    else
      for (let i = 0; i < shape.length; i++) {
        const j = (i + 1) % shape.length;
        const c = row[5];
        p.face(
          [prev[i], prev[j], profile[j], profile[i]],
          i === 11 ? teal : i === 1 && c === milk ? chalk : c,
        );
      }
    prev = profile;
  }
  p.face(prev, cap);
}
function wings(p) {
  const sizes = [
    [0.73, -1.004, 1.088, 1.841, 0.265, milk],
    [4.941, -1.004, 1.187, 1.841, 0.264, milk],
    [5.291, -1.004, 1.195, 1.841, 0.264, teal],
    [5.471, -1.004, 1.2, 1.841, 0.264, mint],
    [5.582, -1.004, 1.203, 1.841, 0.264, teal],
    [6.25, -1.004, 1.218, 1.841, 0.264, milk],
    [6.364, -1.004, 1.221, 1.841, 0.264, honey],
    [7.061, -1.004, 1.238, 1.841, 0.254, orange],
    [7.214, -0.935, 1.263, 1.71, 0.202, orange],
    [7.315, -0.801, 1.291, 1.391, 0.132, red],
  ];
  const mirrored = (sz) => sz.map(([z, x, y, c, h], i) => [-z, x, y, c, h, sz[i + 1]?.[5] ?? milk]).reverse();
  surface(p, [...mirrored(sizes), ...sizes], orange);
  for (const s of sides) {
    const root = [-0.241, -0.361, s * 0.593],
      end = [0.227, 1.241, s * 4.748];
    p.beam(root, end, 0.091, 0.166, milk);
    p.beam([0.351, -0.45, 0.581 * s], [0.122, 0.771, s * 3.525], 0.045, 0.037, nickel);
    p.beam([0.121, 0.731, 3.446 * s], [-0.506, 1.22, 3.551 * s], 0.044, 0.034, milk);
    p.beam([0.121, 0.731, 3.446 * s], [0.287, 1.22, 3.551 * s], 0.04, 0.049, trim);
    for (const r of [1.097, 2.99, 4.477, 6.132, 6.876])
      p.box(-0.612, 1.064 + 0.0234 * r, s * r, 0.179, 0.089, 0.053, nickel);
    egg(
      p,
      -0.037,
      1.323,
      7.312 * s,
      0.146,
      0.074,
      0.063,
      s < 0 ? glow('ff3112', 4.57) : glow('18fe99', 4.57),
      8,
      4,
    );
    const face = new Frame(
      p.data,
      p.pos(0.067, 1.05 + 0.02348 * 2.933, 2.933 * s),
      normal(p.vec(0, 1, -0.02348 * s)),
      p.F,
      normal(p.vec(0, -0.02348 * s, -1)),
    );
    if (s === 1) cast(face, 0, 0, 0, '77', 0.93, teal, { weight: 968, spacing: -0.011, depth: 0 });
    else printed(face, 0, 0, 0, 3.671, 'kimi', { wear: 0.011, rough: 0.311, glow: 0.043 });
  }
  const tail = [
    [0.099, -6.617, 0.669, 1.229, 0.142, milk],
    [1.556, -6.635, 0.687, 1.07, 0.134, milk],
    [1.931, -6.641, 0.69, 1.041, 0.132, teal],
    [2.139, -6.627, 0.693, 0.922, 0.117, honey],
    [2.465, -6.534, 0.698, 0.577, 0.097, orange],
  ];
  surface(p, [...mirrored(tail), ...tail], orange);
}
function empennage(p) {
  const outline = [
    [-6.739, 0.57],
    [-4.197, 0.73],
    [-4.315, 0.986],
    [-4.871, 1.148],
    [-5.236, 1.412],
    [-5.746, 2.222],
    [-5.966, 2.43],
    [-6.229, 2.49],
    [-6.411, 2.426],
    [-6.652, 1.823],
    [-6.754, 1.022],
  ];
  // Use a fan inside the fin, leaving a thin return in enamel.
  for (const s of sides) {
    for (let i = 0; i < outline.length; i++) {
      const a = outline[i],
        b = outline[(i + 1) % outline.length];
      const points = [
        [...a, s * 0.063],
        [...b, s * 0.063],
        [-6.135, 1.134, s * 0.063],
      ];
      p.face(s > 0 ? points : points.slice().reverse(), teal);
      if (s > 0)
        p.face(
          [
            [...a, -0.063],
            [...b, -0.063],
            [...b, 0.063],
            [...a, 0.063],
          ],
          orange,
        );
    }
    const emblem = p.pivot(-6.068, 1.794, 0.063 * s, s > 0 ? -Math.PI / 2 : Math.PI / 2);
    relief(emblem, -0.011, 0, 0, 0.928, milk, 0.011);
    const band = [
      [-6.75, 1.101],
      [-5.084, 1.302],
      [-5.257, 1.461],
      [-6.727, 1.268],
    ].map((a) => [...a, s * 0.068]);
    p.face(s > 0 ? band : band.slice().reverse(), orange);
  }
  egg(p, -5.727, 0.342, 0, 0.832, 0.457, 0.062, teal, 12, 6);
  egg(p, -6.204, 2.499, 0, 0.089, 0.065, 0.07, paint('ff260b', 10, 0.368, 0, 0, 9.6), 8, 4);
}
export function floatplane(town) {
  const origin = [-910, 150, -1500];
  const p = town.batch('Seven Seven • Camera ship', { water: true, aircraft: { origin } }).pivot(...origin);
  body(p);
  radial(p);
  wings(p);
  empennage(p);
  floats(p);
}
