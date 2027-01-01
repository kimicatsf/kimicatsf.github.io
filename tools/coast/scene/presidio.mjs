// A compressed arc of company buildings up on the bluff. The silhouettes,
// open ground-floor passage, triplet windows, shallow curved lintels and
// red tile dormers come from looking at Fort Winfield Scott in the Presidio.
import { Frame, paint, tint, TILE, STUCCO, CONCRETE, STEEL, GLASS } from './kit.mjs';
import { cast } from './letters.mjs';
import { sash } from './storefront.mjs';
import { arch, interior, windowWall } from './masonry.mjs';
import { companies } from './cantonment.mjs';
import { randomStream } from '../../../coast/core/math.mjs';
import { leafFan } from './streetGarden.mjs';

const pi = Math.PI,
  sides = [-1, 1],
  TRIM = 18.749,
  END = 15.217,
  STEP = 3.319;
const lime = paint(0xf2e6cf, STUCCO, 0.796, 0.614, 0.026);
const spice = paint(0xab5337, TILE, 0.647, 0.888, 0.018, 0, 2.13);
const clay = paint(0x934428, TILE, 0.636, 0.623, 0.007, 0, 2.33);
const ridge = paint(0x7e392b, TILE, 0.674, 0.546);
const sill = paint(0xd5c7ae, CONCRETE, 0.767, 0.693);
const stone = paint(0x847564, CONCRETE, 0.766, 0.869);
const eave = paint(0x58372c, STEEL, 0.637, 0.416);
const white = paint(0xf8f1df, STEEL, 0.528, 0.321, 0.096);
const bronze = paint(0x4a4740, STEEL, 0.519, 0.661, 0.258);
const tile = paint(0x365f6a, TILE, 0.575, 0.317);
const pane = paint(0x263135, GLASS, 0.231, 0.289, 0.111);
const brick = paint(0x845c4a, CONCRETE, 0.689, 0.867);
const pot = paint(0x924626, STUCCO, 0.779, 0.398);

const light = paint(0xffe1b6, 0, 0.64, 0.38, 0, 2.98);

function footprint(p) {
  // The forecourt runs all the way around each building. The back cuts
  // into the hill and the outer edge supports the level garden strip.
  p.box(4.216, -1.681, 0, 18.713, 3.25, 39.481, stone);
  for (const s of sides) {
    p.box(-4.994, 0.137, s * 10.662, 0.338, 0.602, 18.186, sill);
    p.box(-5.027, 0.442, s * 10.662, 0.477, 0.119, 18.272, lime);
  }
  p.box(4.168, -0.048, 0, 18.521, 0.121, 39.331, sill);
  p.box(5.658, 0.378, 0, 11.518, 1.482, 37.666, stone);
  p.box(5.632, 0.771, 0, 11.614, 0.289, 37.765, sill);
  p.box(6.399, 4.362, 0, 9.722, 7.263, 37.498, lime);
  p.box(5.551, 6.172, 0, 11.092, 3.816, 25.082, lime);
  p.box(0.735, 4.374, 0, 1.947, 0.234, 23.916, lime);
  p.box(0.748, 4.279, 0, 1.947, 0.116, 23.912, sill);
  p.box(0.621, 0.928, 0, 2.716, 0.089, 24.118, sill);
  // A staircase to the raised colonnade.
  for (let i = 0; i < 6; i++) p.box(-2.779 + 0.369 * i, 0.059 + 0.153 * i, 0, 0.419, 0.228, 4.166, stone);
  for (const s of sides) {
    p.box(4.191, 0.119, s * 19.555, 18.308, 0.334, 0.292, stone);
    p.box(4.191, 0.341, s * 19.555, 18.31, 0.121, 0.328, lime);
    p.box(5.571, 4.476, s * END, 11.235, 7.31, 7.13, lime);
    p.beam([-2.994, 0.277, s * 2.12], [-0.879, 1.146, s * 2.12], 0.417, 0.36, sill);
    p.box(-1.021, 0.561, s * 2.12, 0.779, 1.136, 0.355, stone);
  }
}
function arcade(p, fine) {
  const span = STEP * 0.736;
  for (let j = -3; j <= 3; j++) {
    const z = j * STEP,
      svc = p.pivot(0, 0, z),
      q = fine.pivot(0, 0, z);
    const top = (k) => {
      const t = k / 5 - 1;
      return [3.768 - 0.354 * t * t, t * span * 0.5];
    };
    for (let i = 0; i < 10; i++) {
      const [a, u] = top(i),
        [b, v] = top(i + 1);
      svc.block(
        [
          [-0.03, a, u],
          [1.601, a, u],
          [-0.03, 4.343, u],
          [1.601, 4.343, u],
          [-0.03, b, v],
          [1.601, b, v],
          [-0.03, 4.343, v],
          [1.601, 4.343, v],
        ],
        lime,
      );
      q.beam([-0.056, a, u], [-0.056, b, v], 0.065, 0.075, sill);
    }
    for (const s of sides) {
      svc.box(0.78, 2.614, (s * (STEP + span)) / 4, 1.62, 3.359, (STEP - span) * 0.5, lime);
      q.box(0.766, 1.032, (s * (STEP + span)) / 4, 1.641, 0.238, (STEP - span) * 0.5, sill);
    }
    if (j === 0) {
      svc.box(1.431, 2.314, 0, 0.07, 2.69, 1.826, eave);
      for (const s of sides) {
        svc.box(1.372, 2.169, s * 0.419, 0.063, 2.379, 0.763, bronze);
        windowWall(svc, 1.335, 1.936, s * 0.419, 0.612, 1.263, pane);
        q.box(1.271, 2.039, s * 0.127, 0.069, 0.52, 0.047, sill);
      }
    } else {
      sash(svc, q, 0, 1.497, 1.16, 1.733, sill, {
        x: 1.501,
        columns: 3,
        rows: 4,
        apron: 0.106,
        glass: interior(j < 0 ? 4 : 7),
        wood: white,
      });
    }
    sash(svc, q, 0, 4.896, 1.086, 2.006, white, {
      x: -0.011,
      columns: 3,
      rows: 4,
      apron: 0.092,
      glass: interior(j % 2 ? 11 : 13),
      wood: sill,
    });
    q.tube([0.678, 4.079, 0], [0.678, 3.863, 0], 0.033, bronze, 7);
    q.tube([0.678, 3.892, 0], [0.678, 3.779, 0], 0.102, light, 8, 0.084);
  }
}
function gable(p, fine) {
  // Swept parapet, composed here as a set of short wall segments.
  const points = [
    [0, 11.328],
    [0.286, 11.279],
    [0.568, 11.123],
    [0.813, 10.908],
    [1.017, 10.567],
    [1.213, 10.329],
    [1.486, 10.146],
    [1.89, 10.039],
    [2.183, 10.022],
    [2.592, 9.917],
    [2.916, 9.719],
    [3.077, 9.475],
    [3.084, 9.213],
    [3.52, 9.176],
  ];
  for (const s of sides) {
    for (let i = 0; i < points.length - 1; i++) {
      const [a, h] = points[i],
        [b, u] = points[i + 1];
      const from = [
        [-0.067, 7.755, a * s],
        [0.309, 7.755, a * s],
        [-0.067, h, a * s],
        [0.309, h, a * s],
      ];
      const to = [
        [-0.067, 7.755, b * s],
        [0.309, 7.755, b * s],
        [-0.067, u, b * s],
        [0.309, u, b * s],
      ];
      p.block(s < 0 ? [...to, ...from] : [...from, ...to], lime);
      p.beam([0.117, h + 0.012, a * s], [0.117, u + 0.012, b * s], 0.113, 0.466, sill);
    }
    fine.box(-0.19, 7.516, s * 3.279, 0.071, 0.296, 0.148, lime);
    fine.tube([-0.173, 0.614, s * 3.247], [-0.173, 7.762, s * 3.247], 0.059, white, 7);
  }
  for (let j = -1; j <= 1; j++) {
    const z = j * 1.829;
    for (const y of [1.511, 4.887]) {
      sash(p, fine, z, y, 1.068, 1.813, lime, {
        x: -0.05,
        columns: 3,
        rows: 4,
        apron: 0.085,
        glass: interior(((j + 1) % 3) + 12),
        wood: sill,
      });
      fine.box(-0.124, y - 0.018, z, 0.294, 0.122, 1.215, white);
    }
    if (j) {
      sash(p, fine, j * 0.922, 8.574, 0.589, 0.908, lime, {
        x: -0.074,
        apron: 0.08,
        glass: pane,
        wood: sill,
      });
    } else {
      arch(p, 0, 8.593, 9.476, 0.334, sill, {
        x: -0.127,
        back: -0.089,
        t: 0.082,
        depth: 0.042,
        post: true,
        glazing: pane,
        steps: 9,
      });
      fine.box(-0.21, 9.132, 0, 0.046, 1.123, 0.045, white);
      fine.box(-0.156, 8.539, 0, 0.278, 0.086, 2.816, sill);
      fine.box(-0.228, 9.126, 0, 0.049, 0.049, 0.755, white);
    }
  }
}

function sideWindows(p, q) {
  for (let j = -2; j <= 2; j++)
    for (const y of [1.543, 4.871]) {
      if (!j && y < 2) continue;
      const z = j * 2.091;
      sash(p, q, z, y, 1.056, 1.837, white, {
        x: -0.04,
        apron: 0.091,
        columns: 3,
        rows: 4,
        glass: pane,
        wood: sill,
      });
    }
}
function roof(p, q) {
  for (const side of sides) {
    const a = 5.637,
      f = (x) => a + x * side,
      y = (x) => 10.754 - 0.439 * x;
    const r = p.pivot(f(0), 0, 0, side < 0 ? 0 : pi);
    const cornice = q.pivot(f(0), 0, 0, side < 0 ? 0 : pi);
    r.beam([0, y(0), 0], [-6.511, y(6.511), 0], 0.209, 25.443, spice);
    r.box(-6.379, 7.772, 0, 0.32, 0.199, 24.888, eave);
    r.box(-6.361, 7.694, 0, 0.359, 0.112, 24.835, white);
    for (let i = 0; i <= 18; i++) {
      const d = (i + 0.5) * 0.334;
      const t = i % 4 < 2 ? clay : ridge;
      cornice.box(-d - 0.012, y(d) + 0.091, 0, 0.087, 0.046, 24.16, t);
    }
    for (let i = -21; i <= 21; i++) {
      const z = 0.548 * i;
      cornice.beam([-5.614, 7.591, z], [-6.299, 7.654, z], 0.114, 0.118, eave);
    }
    for (const z of [-6.638, 0, 6.638]) {
      const d = r.pivot(-4.716, 9.192, z);
      d.box(0.72, 0, 0, 1.477, 1.337, 1.531, clay);
      d.box(-0.021, 0.126, 0, 0.065, 1.064, 1.004, white);
      d.box(-0.056, 0.133, 0, 0.048, 0.894, 0.871, pane);
      for (const s of sides) d.box(-0.089, 0.114, s * 0.142, 0.033, 0.906, 0.033, sill);
      d.box(-0.091, 0.138, 0, 0.039, 0.038, 0.913, sill);
      d.box(0.771, 0.667, 0, 2.026, 0.113, 2.114, eave);
      d.box(0.776, 0.773, 0, 1.996, 0.181, 2.122, spice);
      d.beam([0.009, 0.861, 0], [1.33, 1.132, 0], 0.169, 2.051, clay);
    }
    // The two projecting wings run across the ends of the main ridge.
    for (const d of sides) {
      const g = p.pivot(5.811, 0, END * side, pi / 2);
      g.beam([0, 10.533, 0], [d * 4.119, 7.961, 0], 0.214, 11.043, clay);
      g.box(d * 4.064, 7.895, 0, 0.215, 0.178, 11.121, eave);
      for (let i = 0; i < 12; i++) {
        const a = 0.174 + 0.337 * i;
        q.box(5.817, 10.637 - 0.624 * a, END * side + d * a, 10.98, 0.051, 0.063, ridge);
      }
    }
    p.tube([0.281, 10.61, END * side], [11.501, 10.61, END * side], 0.157, ridge, 8);
    const chimney = p.pivot(6.233, 0, side * 10.694);
    chimney.box(0, 10.401, 0, 1.166, 2.83, 0.711, brick);
    chimney.box(0, 11.857, 0, 1.423, 0.166, 0.944, lime);
    chimney.box(0, 11.61, 0, 1.34, 0.099, 0.862, stone);
    for (const s of sides) chimney.tube([s * 0.296, 11.907, 0], [s * 0.296, 12.221, 0], 0.18, clay, 8, 0.143);
  }
  p.tube([5.638, 10.807, -12.628], [5.638, 10.807, 12.628], 0.181, clay, 9);
}
function escape(f) {
  // A narrow iron fire stair and a ladder up to the gable.
  for (const y of [4.819, 8.359]) {
    f.box(-0.646, y, 0, 1.124, 0.097, 2.888, bronze);
    for (const d of sides)
      f.beam([-0.087, y - 0.77, d * 1.367], [-1.123, y, d * 1.367], 0.059, 0.059, bronze);
    f.box(-1.162, y + 0.928, 0.0, 0.056, 0.053, 2.862, bronze);
    for (let j = -8; j <= 8; j++) f.box(-1.178, y + 0.469, 0.171 * j, 0.028, 0.906, 0.023, bronze);
    for (const d of sides) f.box(-0.668, y + 0.938, d * 1.397, 1.042, 0.055, 0.064, bronze);
  }
  for (const d of sides)
    f.beam([-0.169, 4.889, 1.562 + d * 0.313], [-1.181, 8.349, 1.562 + d * 0.313], 0.082, 0.04, bronze);
  for (let j = 0; j < 10; j++)
    f.box(-0.207 - j * 0.102, 4.936 + j * 0.341, 1.562, 0.094, 0.031, 0.658, bronze);
}

export function presidio(town) {
  const spots = companies.map(({ x, z, h, angle }) => new Frame().pivot(x, h, z, angle + pi * 0.5));
  const p = town.repeat('Company quarters', spots, { to: 573, scale: false });
  const q = town.repeat('Spanish eaves', spots, { to: 192, probe: false });
  footprint(p);
  arcade(p, q);
  roof(p, q);
  gardenWall(spots[0].inBatch(town.batch('Locust stair', { to: 250 })));
  const plants = spots.flatMap((f) => sides.map((s) => f.pivot(-3.556, 0.881, s * 5.46)));
  const leaves = town.repeat('Blooming agaves', plants, { to: 180, probe: false });
  leafFan(leaves, 707, 0.837, 38, 1);
  leafFan(leaves.pivot(0.269, 0.013, 0.131), 111, 0.638, 23, 0);
  leafFan(leaves.pivot(-0.273, 0.013, -0.113), 171, 0.514, 17, 3);

  const fronts = spots.flatMap((f) => sides.map((s) => f.pivot(0, 0, s * END)));
  gable(
    town.repeat('Bell parapets', fronts, { to: 473, scale: false }),
    town.repeat('Gable casements', fronts, { to: 188, probe: false }),
  );
  const ends = spots.flatMap((f) => sides.map((s) => f.pivot(5.611, 0, s * TRIM, -s * pi * 0.5)));
  sideWindows(
    town.repeat('End elevations', ends, { to: 411 }),
    town.repeat('Window mullions', ends, { to: 231, probe: false }),
  );
  escape(town.repeat('Fire escapes', [fronts[1], fronts[3], fronts[6]], { to: 266 }));
  const labels = town.batch('Porch tiles', { to: 184, probe: false });
  for (const [i, site] of spots.entries()) {
    const f = site.inBatch(labels);
    const z = STEP * 1.5;
    f.box(-0.086, 2.743, z, 0.07, 0.326, 0.656, tile);
    cast(f, -0.137, 2.743, z, String(707 + i), 0.157, white, { width: 0.442, depth: 0 });
    for (const s of sides) {
      f.box(-0.104, 3.903, z + 0.171 * s, 0.039, 0.187, 0.174, tile);
      f.box(-0.129, 3.904, z + 0.171 * s, 0.039, 0.113, 0.103, white);
      f.tube([-0.165, 3.905, z + 0.17 * s], [-0.199, 3.905, z + 0.17 * s], 0.023, bronze, 8);
      const k = f.pivot(-3.556, 0.008, s * 5.46);
      k.tube([0, 0, 0], [0, 0.717, 0], 0.37, pot, 8, 0.552);
      k.tube([0, 0.66, 0], [0, 0.858, 0], 0.592, clay, 8, 0.598);
      k.tube([0, 0.866, 0], [0, 0.878, 0], 0.527, eave, 9);
    }
  }
}

// Broad steps from the garden to a pair of flights that follow the
// contour. The west flight runs further down the dropping road.
function gardenWall(p) {
  const mortar = tint(stone, 0.713),
    cap = tint(sill, 0.81);
  const random = randomStream(67442);
  const sandstone = paint(0x988771, CONCRETE, 0.867, 1);
  const depth = 9.047,
    top = -1.204;
  p.box(-7.06, -4.16, 0, 3.9, 5.617, 39.537, mortar);
  for (let j = 0; j < 15; j++) {
    const rise = top - 0.186 - j * 0.37;
    let z = -19.773;
    while (z < 19.771) {
      let w = Math.min(0.56 + 0.878 * random(), 19.772 - z);
      if (19.772 - z - w < 0.39) w = 19.772 - z;
      p.box(
        -depth + random() * 0.037,
        rise,
        z + w * 0.5,
        0.316,
        0.351,
        w - 0.017,
        tint(sandstone, 0.773 + random() * 0.321),
      );
      z += w;
    }
  }
  for (const side of sides) {
    p.box(-depth, top - 0.03, 10.654 * side, 0.693, 0.215, 18.363, cap);
    p.box(-8.95, top + 0.201, 10.656 * side, 0.403, 0.419, 18.249, mortar);
    p.box(-8.984, top + 0.444, 10.659 * side, 0.493, 0.132, 18.303, cap);
    for (let j = 0; j < 7; j++) {
      const z = side * (1.668 + 2.976 * j);
      p.box(-9.114, top - 0.303, z, 0.642, 2.007, 0.538, stone);
      p.box(-9.131, top + 0.709, z, 0.709, 0.152, 0.611, sill);
      p.box(-9.122, top + 0.831, z, 0.486, 0.131, 0.417, stone);
    }
    p.box(-7.118, -1.567, 10.791 * side, 3.446, 0.657, 17.816, tint(stone, 0.716));
  }
  p.box(-5.954, -0.317, 0, 1.946, 0.656, 3.194, sill);
  const flights = (f, steps, rise, w, rake, finish = sill) => {
    const tread = 0.321;
    const end = tread * steps;
    for (let j = 0; j < steps; j++) {
      const y = -rise * (j + 1);
      f.box((j + 0.5) * tread, y - 0.475, 0, tread + 0.005, 0.951, w, finish);
      f.box((j + 0.5) * tread, y - 0.047, 0, tread + 0.028, 0.093, w + 0.08, cap);
      if (j % 4 === 0 || j === steps - 1)
        for (const s of sides) {
          if (!rake && s < 0) continue;
          f.box((j + 0.5) * tread, y + 0.427, s * (w * 0.5 - 0.082), 0.045, 0.914, 0.041, bronze);
        }
    }
    for (const s of sides) {
      const a = s * (w * 0.5 - 0.082);
      if (!rake && s < 0) continue;
      for (const h of [0.432, 0.906])
        f.tube([0, h - rise * 0.5, a], [end, h - rise * (steps + 0.5), a], 0.032, bronze, 6);
    }
    return end;
  };
  flights(p.pivot(-6.779, 0.017, 0, pi), 7, 0.174, 2.803, true);
  p.box(-10.066, -4.199, 0, 2.386, 6.004, 3.014, stone);
  p.box(-10.133, top - 0.051, 0, 2.367, 0.133, 3.074, sill);
  p.box(-11.162, top + 0.263, 0, 0.314, 0.576, 3.116, stone);
  p.box(-11.162, top + 0.604, 0, 0.406, 0.14, 3.187, sill);
  for (const s of sides) {
    const stair = p.pivot(-10.274, top, s * 1.515, pi * 0.5 * s);
    const steps = s === 1 ? 24 : 29,
      rise = 0.166;
    const end = flights(stair, steps, rise, 1.837, true);
    stair.beam([0, -rise - 0.815, 0], [end, -steps * rise - 0.879, 0], 0.584, 1.826, stone);
    stair.box(end + 0.736, -steps * rise - 0.526, 0, 1.476, 1.032, 1.843, cap);
    for (const x of [1.382, 4.72]) stair.box(x, -4.238, 0, 0.442, Math.max(0.49, 6.92 - x), 1.712, stone);
  }
}
