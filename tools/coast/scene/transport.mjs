// The support paddock. The team's stacker has three independent axles
// and carries an awning. Measurements and graphics are original, in metres.
// Local X crosses the trailer and its kingpin points down positive Z.
import { paint, STEEL, GLASS, tint } from './kit.mjs';
import { cast, relief } from './letters.mjs';
import { raceway } from './paddock.mjs';
import { garageLots, pavement } from './serviceSite.mjs';
import { contactLayer, patch } from './occlusion.mjs';
import { printed } from './press.mjs';
import { stroke } from './sculpt.mjs';

const { silver, nickel, iron, milk, red, teal, white, mint, honey, concrete, asphalt } = raceway;
const tyre = paint(0x252427, 0, 0.597, 0.296, 0.02),
  rubber = paint(0x101012, 0, 0.54, 0.242, 0.029),
  black = paint(0x15171b, STEEL, 0.391, 0.381, 0.341),
  alloy = paint(0xf4eecd, STEEL, 0.265, 0.263, 0.646);
const cream = paint(0xfff5e5, STEEL, 0.316, 0.223, 0.114, 0.037);
const glass = paint(0x1c262f, GLASS, 0.173, 0.203, 0.162);
const grill = paint(0x393c3e, STEEL, 0.533, 0.375, 0.332);
const amber = paint(0xff952b, 0, 0.363, 0.205, 0.163, 0.167);
const blood = paint(0x99201c, 0, 0.244, 0.314, 0.163, 0.061);

const { PI, cos, sin } = Math,
  sides = [-1, 1];

export function vanWheel(p, r = 0.39, detail = true) {
  // Outside faces negative X. A shoulder and a recessed rim keep the
  // contact patch and hub readable separately even at road distance.
  const hoop = (a, b, y, m, n = 16, w = y, cap = true) =>
    p.tube([a * r, 0, 0], [b * r, 0, 0], y * r, m, n, w * r, cap);
  if (!detail) {
    hoop(0.347, -0.219, 1, tyre, 20, 0.994);
    hoop(-0.216, -0.296, 0.997, tyre, 20, 0.879);
    hoop(-0.302, -0.338, 0.594, silver, 16, 0.564);
    hoop(-0.34, -0.357, 0.467, grill, 16);
    hoop(-0.359, -0.385, 0.229, alloy, 12);
    return;
  }
  hoop(-0.327, -0.318, 0.633, tyre, 24, 0.791, false);
  hoop(-0.328, -0.335, 0.603, alloy, 22, 0.543, false);
  hoop(-0.341, -0.392, 0.253, silver, 15, 0.224);
  for (let k = 0; k < 8; k++) {
    const a = (k * PI) / 4,
      f = 0.319 * r,
      u = 0.534 * r;
    p.beam(
      [-0.367 * r, 0.177 * r * cos(a), 0.177 * r * sin(a)],
      [-0.335 * r, u * cos(a), u * sin(a)],
      0.088 * r,
      0.129 * r,
      silver,
    );
    p.tube([-0.359 * r, f * cos(a), f * sin(a)], [-0.392 * r, f * cos(a), f * sin(a)], 0.04 * r, alloy, 6);
  }
  hoop(-0.39, -0.407, 0.154, black, 9);
}
function hauler(p) {
  p.box(0, 0.482, -1.551, 2.484, 0.252, 9.117, iron);
  p.box(0, 1.024, -1.519, 2.479, 1.092, 9.199, white);
  p.box(0, 2.612, 0, 2.48, 2.239, 12.176, cream);
  p.box(0, 3.742, 0, 2.526, 0.085, 12.251, silver);
  p.box(0, 1.487, 4.519, 2.513, 0.107, 3.141, silver);
  p.box(0, 3.799, 0, 2.38, 0.042, 12.037, milk);
  p.box(0, 1.409, 5.076, 2.125, 0.161, 1.625, grill);
  p.tube([0, 1.429, 5.32], [0, 1.19, 5.32], 0.068, nickel, 10);
  p.tube([0, 1.215, 5.32], [0, 1.144, 5.32], 0.117, iron, 10);
  // Five wide ribs, an oversize air-conditioning cowl and a vent hatch.
  for (let i = 0; i < 5; i++) p.box(0, 3.819, -5.19 + 2.424 * i, 2.219, 0.038, 0.086, nickel);
  for (const z of [-2.211, 3.52]) {
    p.box(0.185, 3.927, z, 0.891, 0.214, 1.13, concrete);
    p.box(0.185, 4.033, z, 0.839, 0.057, 1.079, cream);
    p.tube([0.202, 4.05, z], [0.202, 4.069, z], 0.301, iron, 15);
  }
  for (const side of sides) {
    const q = p.pivot(0, 0, 0, side < 0 ? 0 : PI);
    q.box(-1.234, 0.402, 1.49 * side, 0.077, 0.154, 9.424, silver);
    for (const z of [-5.953, 2.644]) {
      const s = p.pivot(side * 1.046, 0, z);
      s.box(0, 0.048, 0, 0.282, 0.091, 0.325, iron);
      s.box(0, 0.352, 0, 0.118, 0.572, 0.122, silver);
      s.box(0, 0.881, 0, 0.192, 0.812, 0.186, iron);
      s.box(0, 1.32, 0, 0.274, 0.18, 0.389, nickel);
    }
    // Three arched mudguards and a low sill between the landing legs.
    for (let i = 0; i < 3; i++) {
      const z = -3.652 + i * 0.897;
      const axle = p.pivot(side * 1.246, 0.414, z, side < 0 ? 0 : PI);
      axle.box(0.057, 0.286, 0, 0.169, 0.517, 0.925, black);
      vanWheel(axle, 0.407, false);
    }
    p.box(side * 1.248, 0.924, -2.753, 0.207, 0.099, 3.07, nickel);
    p.box(side * 1.248, 0.965, -2.753, 0.226, 0.041, 3.12, alloy);
    for (const d of sides)
      p.beam(
        [side * 1.25, 0.923, -2.753 + d * 1.49],
        [side * 1.25, 0.463, -2.753 + d * 1.708],
        0.068,
        0.219,
        nickel,
      );
    for (const z of [-6.076, 6.063])
      p.tube([side * 1.224, z < 0 ? 0.379 : 1.482, z], [side * 1.224, 3.771, z], 0.061, alloy, 9);
    p.beam([side * 1.202, 0.398, 2.461], [side * 1.202, 1.545, 3.792], 0.106, 0.109, alloy);
  }
  // Side entry, push bar, stair and a small smoked observation window.
  p.box(-1.269, 1.702, 1.482, 0.091, 2.62, 1.335, nickel);
  p.box(-1.317, 1.702, 1.482, 0.063, 2.539, 1.214, rubber);
  p.box(-1.349, 1.713, 1.482, 0.062, 2.424, 1.12, cream);
  p.box(-1.381, 2.33, 1.482, 0.033, 0.712, 0.79, black);
  p.box(-1.407, 2.33, 1.482, 0.025, 0.635, 0.695, glass);
  p.box(-1.425, 1.404, 1.079, 0.076, 0.22, 0.156, black);
  p.box(-1.469, 1.401, 1.034, 0.027, 0.087, 0.146, alloy);
  for (let i = 0; i < 2; i++) {
    const a = p.pivot(-1.62 - 0.285 * i, 0.437 - 0.197 * i, 1.517);
    a.box(0, 0, 0, 0.416, 0.074, 1.165, nickel);
    for (const side of sides) a.box(0, -0.122, side * 0.541, 0.121, 0.29, 0.059, black);
  }
  p.box(-1.266, 2.588, 4.363, 0.088, 0.918, 1.892, black);
  p.box(-1.319, 2.588, 4.363, 0.049, 0.798, 1.732, glass);
  p.box(-1.352, 2.588, 4.097, 0.02, 0.841, 0.046, nickel);
  p.box(-1.284, 1.124, -5.223, 0.077, 0.661, 0.915, nickel);
  // Rear lift platform latched upright.
  p.box(0, 2.014, -6.097, 2.518, 3.486, 0.067, nickel);
  p.box(0, 2.029, -6.146, 2.348, 3.215, 0.111, black);
  p.box(0, 2.101, -6.218, 2.181, 2.998, 0.085, cream);
  p.box(0, 0.355, -6.183, 2.388, 0.196, 0.223, nickel);
  for (const s of sides) {
    p.tube([s * 0.99, 0.56, -6.264], [s * 0.99, 3.624, -6.264], 0.029, silver, 8);
    for (let i = 0; i < 3; i++)
      p.tube(
        [s * 1.136, 0.673 + 0.154 * i, -6.256],
        [s * 1.136, 0.673 + 0.154 * i, -6.312],
        0.059,
        i === 2 ? amber : blood,
        9,
      );
    p.box(s * 1.201, 3.653, -6.189, 0.083, 0.097, 0.073, red);
  }
}

function reflectors(p) {
  for (const side of sides) {
    const start = side * 1.287;
    for (let i = 0; i < 17; i++) {
      const z = -6.028 + 0.726 * i;
      if ((z < -1.18 && z > -4.558) || (z > 0.555 && z < 2.33)) continue;
      p.box(start, z > 2.19 ? 1.51 : 0.422, z, 0.037, 0.082, 0.36, red);
      p.box(start, z > 2.19 ? 1.51 : 0.422, z + 0.265, 0.034, 0.078, 0.133, white);
    }
    for (let i = 0; i < 3; i++) {
      const axle = p.pivot(side * 1.246, 0.414, -3.652 + 0.897 * i, side < 0 ? 0 : PI);
      vanWheel(axle, 0.407);
    }
    for (const z of [-5.98, -3.5, -0.06, 2.926, 5.949]) {
      p.box(start, 3.706, z, 0.046, 0.062, 0.159, amber);
      p.box(start, 3.664, z, 0.041, 0.025, 0.203, black);
    }
    for (let i = 0; i < 3; i++) p.box(side * 0.99, 0.941 + 1.031 * i, -6.268, 0.135, 0.137, 0.07, iron);
    if (side === 1)
      for (let i = 0; i < 14; i++) {
        const z = -5.891 + i * 0.894;
        p.box(1.246, 2.615, z, 0.019, 2.043, 0.019, nickel);
      }
    if (side === 1)
      for (let i = 0; i < 3; i++) p.box(-1.424, 0.85 + 0.939 * i, 2.028, 0.045, 0.183, 0.066, alloy);
  }
  for (let i = 0; i < 6; i++) p.box(-1.337, 0.888 + i * 0.092, -5.214, 0.042, 0.041, 0.797, grill);
  p.box(-1.304, 1.728, -0.541, 0.064, 1.812, 0.619, white);
  p.box(-1.347, 1.669, -0.542, 0.034, 0.309, 0.452, black);
  p.box(-1.369, 1.658, -0.54, 0.028, 0.135, 0.349, silver);
  for (const z of [-3.219, 2.873]) {
    p.box(1.248, 1.827, z, 0.045, 0.811, 1.232, black);
    p.box(1.274, 1.827, z, 0.045, 0.767, 1.177, glass);
  }
  const q = p.pivot(0, 0, 0, PI * 0.5);
  printed(q, -6.282, 2.273, 0, 1.648, 'race');
  for (const x of [-0.82, -0.412, 0.412, 0.82]) q.box(-6.299, 0.369, x, 0.073, 0.083, 0.201, red);
}
function livery(p, { main, base, badge }) {
  // Wide film strips on the road-facing wall, with cap screws and a
  // separate, recessed sign on the tail.
  p.box(-1.264, 2.285, -2.965, 0.043, 2.514, 5.913, base);
  p.box(-1.279, 3.386, 3.01, 0.031, 0.216, 5.937, main);
  p.box(-1.28, 1.737, 4.291, 0.036, 0.29, 3.416, base);
  p.box(-1.29, 1.164, -3.841, 0.036, 0.207, 4.025, main);
  p.box(-1.307, 1.375, -3.931, 0.036, 0.039, 3.806, main);
  for (let j = 0; j < 3; j++)
    p.beam(
      [-1.295, 1.038, -2.313 - 0.317 * j],
      [-1.295, 3.519, -1.044 - 0.317 * j],
      j === 1 ? 0.173 : 0.103,
      0.024,
      main,
    );
  if (badge === '77') {
    relief(p, -1.333, 2.241, -4.244, 2.311, mint, 0.032);
    cast(p, -1.359, 2.449, -1.376, badge, 0.799, cream, {
      depth: 0.037,
      width: 1.121,
      weight: 800,
      spacing: 0.047,
    });
  } else if (badge === '17') {
    printed(p, -1.33, 2.473, -4.112, 2.174, 'sunny');
    cast(p, -1.362, 2.3, -1.392, badge, 0.96, white, { depth: 0.036, weight: 800, width: 1.39 });
  } else {
    cast(p, -1.33, 2.72, -4.18, 'LIVE', 0.692, milk, { width: 2.6, weight: 800, depth: 0.02 });
    cast(p, -1.33, 1.947, -4.143, 'KIMI TV', 0.334, mint, {
      width: 2.681,
      weight: 800,
      spacing: 0.196,
      depth: 0,
    });
    p.tube([-1.296, 2.599, -1.253], [-1.357, 2.599, -1.253], 0.291, red, 20);
  }
  for (const z of [-5.713, -0.287])
    for (const y of [1.116, 3.466]) p.tube([-1.279, y, z], [-1.327, y, z], 0.027, alloy, 8);
  p.box(-1.344, 3.51, -1.558, 0.136, 0.133, 8.259, nickel);
  p.box(-1.361, 3.487, -1.465, 0.17, 0.091, 8.36, base);
}
function awning(p, { main, base }) {
  const q = p.pivot(0, 0, -0.672);
  const ht = (x) => 3.559 + 0.171 * (x + 1.307);
  for (const s of sides) {
    const z = s * 4.107;
    q.box(-5.546, 1.403, z, 0.06, 2.82, 0.061, alloy);
    q.box(-5.546, 0.036, z, 0.273, 0.085, 0.253, nickel);
    q.box(-5.546, 1.616, z, 0.096, 0.168, 0.091, black);
    q.beam([-1.363, 2.182, z], [-3.931, ht(-3.931), z], 0.044, 0.052, silver);
    q.beam([-4.411, ht(-4.411), z], [-5.546, 1.979, z], 0.046, 0.046, alloy);
    for (const x of [-1.439, -5.513]) q.box(x, ht(x) - 0.055, z, 0.168, 0.176, 0.091, iron);
    q.box(-5.546, 2.598, z, 0.101, 0.351, 0.096, base);
  }
  for (let j = 0; j <= 4; j++) {
    const z = (j - 2) * 2.059;
    q.beam([-5.655, ht(-5.655), z], [-1.268, ht(-1.268), z], 0.091, 0.107, iron);
    if (j === 4) continue;
    for (let i = 0; i < 4; i++) {
      const x = -5.645 + i * 1.091;
      q.beam(
        [x, ht(x) + 0.052, z + 1.0295],
        [x + 1.107, ht(x + 1.107) + 0.052, z + 1.0295],
        0.055,
        2.056,
        i === 0 ? main : milk,
      );
    }
  }
  q.box(-5.644, ht(-5.644) - 0.102, 0, 0.056, 0.303, 8.385, base);
  q.box(-5.681, ht(-5.644) - 0.192, 0, 0.024, 0.061, 8.423, main);
  for (let j = -1; j <= 1; j++) q.box(-5.634, ht(-5.644) + 0.077, 2.73 * j, 0.068, 0.082, 2.655, alloy);
  for (const z of [-2.409, 2.409]) q.box(-3.406, 3.062, z, 1.125, 0.055, 0.133, raceway.lamp);
}

function aerial(p) {
  const q = p.pivot(0.094, 3.878, -0.71);
  q.box(0, 0.055, 0, 0.774, 0.204, 0.856, iron);
  q.tube([0, 0.151, 0], [0, 6.439, 0], 0.143, white, 9, 0.086);
  q.tube([0, 6.119, 0], [0, 9.356, 0], 0.092, silver, 9, 0.057);
  for (let j = 0; j < 5; j++) q.tube([0, 1.413 + j * 1.37, 0], [0, 1.553 + j * 1.37, 0], 0.171, nickel, 8);
  for (let i = -1; i <= 1; i++) {
    const z = 0.357 * i;
    q.tube([0, 9.113, z], [0, 9.4 + (i ? 0.48 : 1.001), z], 0.024, grill, 7);
    q.tube([0, 9.082, z], [0, 9.297, z], 0.057, white, 8);
  }
  q.box(0, 9.078, 0, 0.116, 0.129, 0.811, silver);
  q.box(0, 8.774, 0, 0.339, 0.391, 0.513, milk);
  q.box(-0.176, 8.776, 0, 0.063, 0.217, 0.354, black);
  q.tube([0, 10.409, 0], [0, 10.533, 0], 0.077, red, 9);
  const dish = p.pivot(0.18, 3.815, 1.56, -0.674);
  dish.box(0, 0.152, 0, 0.876, 0.291, 0.827, nickel);
  dish.tube([0, 0.21, 0], [0, 1.163, 0], 0.141, grill, 12);
  const u = dish.pivot(0, 1.352, 0, 0, -0.756);
  u.tube([0, 0, 0], [-0.366, 0, 0], 0.247, white, 24, 0.926);
  u.tube([-0.373, 0, 0], [-0.299, 0, 0], 0.934, concrete, 24, 0.92);
  for (const s of sides) u.beam([-0.37, -0.342, 0.699 * s], [-1.218, 0, 0], 0.032, 0.033, silver);
  u.tube([-1.099, 0, 0], [-1.289, 0, 0], 0.112, grill, 10);
  u.tube([-1.079, 0, 0], [-1.137, 0, 0], 0.138, cream, 10);
  stroke(
    q,
    [
      [0.116, 6.212, 0],
      [0.241, 5.619, 0.01],
      [0.281, 3.808, 0.04],
      [0.14, 0.597, -0.015],
      [0.437, -0.011, 0.028],
    ],
    0.026,
    black,
    { steps: 3, segments: 5 },
  );
}

function deck(q, d, w, length) {
  const h = length / 2;
  q.box(d, -0.58, 0, w, 1.151, length, concrete);
  q.box(d, -0.022, 0, w - 0.238, 0.051, length - 0.266, asphalt);
  for (const x of [d - w * 0.5 + 0.267, d + w * 0.5 - 0.249]) {
    q.box(x, 0.016, 0, 0.118, 0.031, length - 0.499, cream);
    for (let j = 1; j < length / 4; j++)
      q.box(x + 0.016, 0.112, -h + 4 * j, 0.23, 0.226, 0.232, tint(concrete, 1.13));
  }
  q.box(d + w * 0.5 - 0.116, 0.639, 0, 0.072, 1.201, length, concrete);
  for (const s of sides) {
    q.box(d, 0.021, h * s - 0.131 * s, w, 0.122, 0.197, nickel);
    for (let i = 0; i < Math.floor(w / 3.714); i++) {
      const f = q.pivot(d + (i + 0.5) * 3.714 - w * 0.5, 0, (h - 0.287) * s);
      f.box(0, 0.441, 0, 3.637, 0.696, 0.196, cream);
      f.box(0, 0.764, 0, 3.716, 0.116, 0.235, baseFor(i));
    }
  }
  for (const z of [-6.801, 6.913]) q.box(d, 0.01, z, w - 0.77, 0.009, 0.117, cream);
}
function baseFor(index) {
  return index % 2 ? teal : mint;
}
export function logistics(town) {
  const { teams, media } = garageLots(town.road);
  const shadeLayer = contactLayer(town, 'Awning shade', 169);
  const pads = town.batch('Service lots', { to: 480 });
  deck(teams.inBatch(pads), ...pavement.teams);
  deck(media.inBatch(pads), ...pavement.media);
  const sun = paint(0xf26932, STEEL, 0.377, 0.234, 0.153, 0.087);
  const mocha = paint(0x372418, STEEL, 0.365, 0.22, 0.117);
  const screen = paint(0x262836, STEEL, 0.331, 0.242, 0.12);
  const editions = [
    { p: teams.pivot(2.018, 0.004, 0), base: mocha, main: mint, badge: '77' },
    { p: teams.pivot(2.176, 0.004, -14.452), base: sun, main: honey, badge: '17' },
    { p: media.pivot(0.925, 0.004, -3.172), base: screen, main: mint, badge: 'TV' },
  ];
  const trailers = editions.map((e) => e.p);
  hauler(town.repeat('Stacker trailers', trailers, { to: 278 }));
  reflectors(town.repeat('Sills and hardware', trailers, { to: 133, probe: false }));
  const labels = town.batch('Trailer wraps', { to: 216 });
  const cloth = town.batch('Retractable canopies', { to: 304 });
  const rig = town.batch('Mobile uplink', { to: 399 });
  for (const item of editions) {
    const { p, badge } = item;
    livery(p.inBatch(labels), item);
    if (badge === 'TV') aerial(p.inBatch(rig));
    else awning(p.inBatch(cloth), item);
    const q = p.inBatch(shadeLayer);
    patch(q, 0, 0.014, -0.613, 2.311, 7.726, 0.812, 0.559);
    patch(q, 0, 0.016, -1.386, 1.901, 5.884, 0.861, 0.722);
    patch(q, -1.603, 0.008, 1.471, 1.046, 0.911, 0.694, 0.472);
    for (const s of sides) {
      for (let j = 0; j < 3; j++) patch(q, s * 1.232, 0.016, -3.654 + j * 0.896, 0.417, 0.553, 0.923);
      for (const z of [-5.953, 2.644]) patch(q, s * 1.046, 0.009, z, 0.378, 0.491, 0.791);
      if (badge === 'TV') continue;
      patch(q, -5.546, 0.012, -0.672 + 4.107 * s, 0.477, 0.486, 0.602);
    }
    if (badge !== 'TV') patch(q, -3.2, 0.014, -0.671, 3.65, 5.489, 0.229, 0.782);
  }
}
