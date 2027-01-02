// The last scrape of land above the return. The tower, 12-sided iron
// lantern, second-order lens, hip roof below it and little truss bridge
// take their proportions from Point Bonita. Adjusted for this headland.
// The two levels of rock are cut in cape.mjs.
import { paint, tint, BRICK, STUCCO, CONCRETE, STEEL, GLASS, TILE, SIDING } from './kit.mjs';
import { kitten, egg } from './crew.mjs';
import { stroke } from './sculpt.mjs';
import { point } from './cape.mjs';
import { arch } from './masonry.mjs';
import { sash } from './storefront.mjs';
import { cast, relief } from './letters.mjs';

const pi = Math.PI,
  signs = [-1, 1];
const chalk = paint(0xf7eee0, BRICK, 0.781, 0.231);
const white = paint(0xf9f5e3, STEEL, 0.584, 0.594, 0.04);
const salt = paint(0xe2ddd0, STUCCO, 0.735, 0.938);
const slate = paint(0x807c74, CONCRETE, 0.773, 0.84);
const rust = paint(0xab673c, STEEL, 0.613, 0.78, 0.315);
const black = paint(0x20252a, STEEL, 0.433, 0.515, 0.52);
const steel = paint(0x54564f, STEEL, 0.491, 0.473, 0.366);
const bronze = paint(0x71533e, STEEL, 0.418, 0.64, 0.447);
const pine = paint(0x204139, STEEL, 0.456, 0.529, 0.267);
const light = paint(0xfce5b4, 18, 0.18, 0.034, 0.16, 5.46);
const flare = paint(0xfff0d2, 18, 0.1, 0.164, 0.04, 58);
const lens = paint(0x95b8b7, 18, 0.234, 0.043, 0.137, 1.783);
const pane = paint(0x21434a, GLASS, 0.246, 0.143, 0.17);
const deck = paint(0x7c6c54, SIDING, 0.812, 0.634);
const shingle = paint(0xbd6448, TILE, 0.747, 0.664);
const plank = paint(0xe0dcc7, STEEL, 0.674, 0.72, 0.141);
const bracing = paint(0xc6bdaa, STEEL, 0.632, 0.727, 0.244);

function guard(f, span, h, n, finish = steel) {
  for (let i = 0; i <= n; i++) f.box((i * span) / n, 0.51, 0, 0.061, 1.062, 0.051, finish);
  for (let i = 1; i <= h; i++) f.box(span * 0.5, (0.986 * i) / h, 0, span, 0.044, 0.046, finish);
}

function lamp(p, q) {
  const R = 1.874,
    z = 0;
  function cylinder(p, a, b, r, c, t = r, n = 12) {
    p.tube([0, a, z], [0, b, z], r, c, n, t, true, pi / 12);
  }
  // Lamp room and access hatch. These two decks are offset to
  // leave the full length of the exterior walk open on the east.
  cylinder(p, 4.076, 4.347, 2.319, steel);
  cylinder(p, 4.347, 7.423, 2.143, salt, 2.083);
  cylinder(p, 7.362, 7.583, 2.114, bronze, 2.327);
  cylinder(p, 7.562, 7.752, 2.894, black, 2.914);
  cylinder(p, 7.746, 8.041, 2.038, steel, 2.001);
  cylinder(p, 8.031, 8.186, 2.147, black);
  p.box(0.09, 5.432, 2.167, 1.483, 2.311, 0.736, plank);
  p.box(0.028, 5.388, 2.523, 1.048, 2.179, 0.153, pine);
  p.box(0.026, 5.769, 2.602, 0.692, 0.737, 0.069, pane);
  p.box(0.071, 6.649, 2.263, 1.554, 0.143, 1.132, bronze);
  // A ring of catadioptric steps, narrowing near the poles.
  cylinder(p, 8.106, 8.676, 1.419, steel, 1.202);
  cylinder(p, 8.58, 11.215, 1.18, light, 1.203);
  cylinder(p, 9.423, 10.296, 1.285, flare, 1.284);
  for (let j = -9; j <= 9; j++) {
    const y = 9.868 + j * 0.149,
      t = Math.abs(j) / 9;
    const r = 1.271 + 0.241 * (1 - t * t);
    cylinder(
      q,
      y - 0.069,
      y + 0.061,
      r,
      j === 0 ? flare : j % 3 ? lens : light,
      r - 0.095 * Math.sign(j),
      16,
    );
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * pi) / 6;
    const b = q.pivot(0, 0, 0, a);
    const k = p.pivot(0, 0, 0, a + pi / 12);
    b.box(2.066, 5.829, 0, 0.037, 2.854, 0.082, i % 3 ? bracing : rust);
    for (const h of [4.669, 6.882]) b.box(2.063, h, 0, 0.068, 0.049, 1.071, plank);
    k.box(R, 9.814, 0, 0.107, 3.327, 0.108, black);
    b.box(1.813, 9.357, 0, 0.052, 0.065, 0.994, steel);
    b.box(1.813, 10.516, 0, 0.043, 0.073, 0.994, steel);
    k.box(2.771, 8.304, 0, 0.049, 1.118, 0.067, black);
    for (const h of [8.129, 8.797]) b.box(2.674, h, 0, 0.056, 0.049, 1.447, black);
    k.beam([1.926, 11.581, 0], [0.391, 12.709, 0], 0.091, 0.089, black);
    b.box(1.97, 11.702, 0, 0.161, 0.087, 0.971, steel);
  }
  // Copper cap and ball vent, darkened by age.
  cylinder(p, 11.439, 11.582, 2.095, black);
  cylinder(p, 11.559, 11.742, 2.247, steel, 1.961);
  cylinder(p, 11.715, 12.121, 1.961, black, 1.649);
  cylinder(p, 12.087, 12.483, 1.671, black, 1.038);
  cylinder(p, 12.439, 12.739, 1.088, black, 0.311);
  cylinder(p, 12.695, 12.943, 0.421, bronze, 0.336);
  cylinder(p, 12.918, 13.374, 0.257, black, 0.463);
  cylinder(p, 13.352, 13.623, 0.466, black, 0.276);
  cylinder(p, 13.6, 13.754, 0.296, steel, 0.074);
  cylinder(p, 13.652, 14.728, 0.067, bronze, 0.028, 6);
}
function lightHouse(p, q) {
  p.box(0, 2.031, 0, 5.958, 4.264, 9.719, chalk);
  p.box(0, 0.146, 0, 6.068, 0.377, 9.803, slate);
  p.box(0, 3.887, 0, 6.185, 0.237, 9.935, white);
  p.box(0, 4.139, 0, 6.365, 0.233, 10.096, salt);
  for (const s of signs) {
    const f = p.pivot(s * 2.98, 0, 0, s > 0 ? pi : 0),
      fine = q.pivot(s * 2.98, 0, 0, s > 0 ? pi : 0);
    f.box(-0.062, 1.339, -1.309, 0.128, 2.697, 1.376, white);
    f.box(-0.142, 1.296, -1.302, 0.097, 2.541, 1.159, pine);
    f.box(-0.204, 1.806, -1.304, 0.076, 0.962, 0.983, pane);
    f.box(-0.24, 1.793, -1.303, 0.04, 0.048, 0.994, bronze);
    for (const z of [1.273, 3.717, -3.618])
      sash(f, fine, z, 0.906, 1.013, 1.679, white, {
        wood: pine,
        glass: pane,
        columns: 2,
        rows: 2,
        x: -0.024,
      });
    f.box(-0.107, 3.194, 0, 0.239, 0.099, 9.837, salt);
    const g = p.pivot(0, 0, s * 4.864, -pi * 0.5 * s);
    const t = q.pivot(0, 0, s * 4.864, -pi * 0.5 * s);
    arch(g, 0, 0.419, 2.327, 0.941, salt, { x: -0.083, back: -0.054, t: 0.166, glazing: chalk });
    sash(g, t, 0, 0.817, 1.068, 1.724, white, { wood: pine, glass: pane, x: -0.106 });
    guard(f.pivot(0.012, 4.225, -4.773, pi / 2), 9.552, 2, 7, white);
    guard(g.pivot(0.027, 4.225, -2.991, pi / 2), 5.971, 2, 4, plank);
  }
  // A tiny enamel plate with the two cheek stripes.
  q.box(-3.062, 1.769, 0, 0.098, 0.484, 0.556, pine);
  relief(q, -3.126, 1.77, 0, 0.424, white, 0.072);
  lamp(p, q);
}

// Lower, four-window face above the surf. The hipped roof has
// diagonal cappings, a small vent and two projecting fog horns.
function signal(p, q) {
  p.box(0, 1.916, 0, 9.233, 4.06, 7.344, tint(chalk, 0.86));
  p.box(0, 0.232, 0, 9.424, 0.492, 7.528, slate);
  p.box(0, 3.001, 0, 9.413, 0.237, 7.441, chalk);
  p.box(0, 3.95, 0, 9.61, 0.216, 7.626, bronze);
  p.box(0, 4.057, 0, 9.97, 0.151, 7.96, white);
  for (const s of signs) {
    const side = p.pivot(0, 0, s * 3.673, -s * pi * 0.5);
    const end = p.pivot(s * 4.625, 0, 0, s > 0 ? pi : 0);
    const sash = (f, z, door = false) => {
      const width = door ? 0.812 : 0.545;
      arch(f, z, door ? 0.036 : 0.906, 2.741, width, white, {
        x: -0.09,
        back: -0.054,
        t: 0.157,
        glazing: door ? pine : pane,
      });
      f.box(-0.134, 2.686, z, 0.149, 0.081, width * 2 + 0.148, plank);
      f.box(-0.13, 1.793, z, 0.146, door ? 3.36 : 2.018, 0.073, plank);
      if (!door) {
        for (const y of [1.397, 1.879, 2.327]) f.box(-0.106, y, z, 0.061, 0.052, width * 2 + 0.09, plank);
        f.box(-0.15, 0.814, z, 0.296, 0.152, 1.572, chalk);
      }
    };
    for (const j of [-1, 0, 1]) sash(side, j * 2.793, j === 0 && s < 0);
    sash(end, -1.142, s === 1);
    sash(end, 1.142, s < 0);
    const wall = p.pivot(0, 4.11, 0);
    const a = [-5.101, 0, 4.063 * s],
      b = [5.101, 0, 4.063 * s],
      c = [1.162, 2.362, 0],
      d = [-1.162, 2.362, 0];
    const v = [-5.101 * s, 0, -4.063],
      u = [-5.101 * s, 0, 4.063],
      k = [-1.162 * s, 2.362, 0];
    wall.face(s === 1 ? [a, b, c, d] : [b, a, d, c], shingle);
    wall.face(s === 1 ? [u, v, k] : [v, u, k], shingle);
    // Faces are also seen from under the overhang by a low camera.
    wall.face(s === 1 ? [b, a, d, c] : [a, b, c, d], bronze);
    wall.face(s === 1 ? [v, u, k] : [u, v, k], bronze);
    for (const [i, j] of [
      [a, d],
      [b, c],
    ])
      wall.beam(i, j, 0.148, 0.111, shingle);
    q.box(s * 4.696, 1.96, 3.632, 0.103, 3.842, 0.117, steel);
    const horn = p.pivot(4.444, 3.576, s * 1.58);
    horn.tube([0, 0, 0], [0.624, 0.091, 0], 0.233, steel, 8, 0.185);
    horn.tube([0.569, 0.079, 0], [1.351, 0.177, 0], 0.135, black, 8, 0.392);
    horn.tube([1.307, 0.165, 0], [1.394, 0.177, 0], 0.416, steel, 9, 0.396);
  }
  p.box(0, 6.476, 0, 2.41, 0.165, 0.148, shingle);
  p.box(0.711, 6.855, 0, 0.556, 1.386, 0.481, salt);
  p.box(0.711, 7.531, 0, 0.697, 0.13, 0.637, steel);
}

function suspension(p, fine) {
  const a = 2.019,
    b = 51.331,
    span = b - a;
  const count = 28;
  const path = (i) => a + (span * i) / count;
  const sag = (t, drop) => drop * 4 * t * (1 - t);
  const y = (i) => -0.264 * (i / count) - sag(i / count, 0.346);
  const wire = (i) => y(i) + 7.53 - sag(i / count, 5.55);
  // Two trussed rails, a pair of main cables and a handrail
  // independent from the bracing. The walkway has a slight sag.
  for (let i = 0; i < count; i++) {
    const x = path(i),
      X = path(i + 1),
      Y = y(i),
      h = y(i + 1);
    p.beam([x, Y - 0.146, 0], [X, h - 0.146, 0], 0.187, 2.116, deck);
    fine.box(x, Y - 0.239, 0, 0.131, 0.236, 3.096, steel);
    for (const s of signs) {
      let z = s * 1.103;
      p.beam([x, Y - 0.179, z], [X, h - 0.179, z], 0.213, 0.23, plank);
      p.beam([x, Y + 1.337, z], [X, h + 1.337, z], 0.147, 0.179, white);
      const apex = [(x + X) * 0.5, (Y + h) * 0.5 + 1.28, z];
      p.beam([x, Y - 0.163, z], apex, 0.121, 0.114, white);
      p.beam(apex, [X, h - 0.163, z], 0.112, 0.115, plank);
      fine.beam([x, Y + 0.789, z], [X, h + 0.789, z], 0.045, 0.041, steel);
      fine.box(x, Y + 0.547, z, 0.093, 1.559, 0.069, plank);
      fine.box(x, Y + 1.374, z, 0.135, 0.132, 0.204, bronze);
      z = 1.305 * s;
      p.tube([x, wire(i), z], [X, wire(i + 1), z], 0.051, steel, 6);
      if (i % 2 === 0 && i) {
        p.tube([x, Y - 0.354, z], [x, wire(i), z], 0.029, bronze, 5);
        fine.box(x, wire(i), z, 0.173, 0.118, 0.131, black);
      }
    }
  }
  for (const [x, reach, base] of [
    [a, -1, 0],
    [b, 1, -0.264],
  ]) {
    const f = p.pivot(x, base, 0);
    f.box(0, -2.134, 0, 3.941, 3.937, 4.479, slate);
    f.box(-0.179 * reach, -0.276, 0, 4.368, 0.438, 4.728, salt);
    f.box(0, 7.504, 0, 0.453, 0.392, 3.744, white);
    f.box(0, 4.174, 0, 0.341, 0.336, 3.594, plank);
    for (const s of signs) {
      f.beam([0, -0.127, 1.736 * s], [0, 7.571, 1.445 * s], 0.347, 0.334, white);
      f.beam([0, 4.14, -1.494 * s], [0, 7.491, 1.379 * s], 0.224, 0.179, plank);
      f.beam([0, 0.106, 1.54 * s], [reach * 1.597, -0.091, 2.073 * s], 0.156, 0.153, steel);
      f.tube([0, 7.653, s * 1.312], [reach * 8.147, 0.309, 2.962 * s], 0.064, steel, 6);
      f.box(reach * 8.147, -0.032, 2.962 * s, 1.186, 1.206, 0.799, slate);
      f.box(0, 7.654, s * 1.312, 0.572, 0.329, 0.402, steel);
      f.box(0, 0.371, s * 1.731, 0.497, 1.258, 0.512, bracing);
      f.box(0, -0.021, s * 1.731, 0.624, 0.264, 0.673, bronze);
    }
  }
}

function climb(p, q) {
  // Split the 9 m ascent into flights, with level rest stops. A
  // retaining wall continues below every tread to meet the rock.
  function landing(a, b, h) {
    const mid = (a + b) / 2,
      len = Math.abs(b - a);
    p.box(mid, h - 2.047, 0, len, 4.017, 3.095, slate);
    p.box(mid, h - 0.093, 0, len + 0.015, 0.186, 3.157, salt);
    for (const s of signs) guard(q.pivot(a, h, s * 1.273), b - a, 2, 2, plank);
  }
  function steps(a, b, y, z, n) {
    const run = (b - a) / n,
      rise = (z - y) / n;
    p.beam([a, y - 2.211, 0], [b, z - 2.211, 0], 3.681, 2.614, slate);
    for (let i = 0; i < n; i++) {
      const x = a + run * (i + 0.5),
        h = y + rise * (i + 1);
      p.box(x, h - 0.667, 0, run + 0.008, 1.328, 2.929, salt);
      q.box(x, h - 0.047, 0, run + 0.046, 0.094, 3.003, bracing);
      if (!(i % 3)) for (const s of signs) q.box(x, h + 0.479, s * 1.271, 0.103, 1.084, 0.088, white);
    }
    for (const s of signs) {
      for (const h of [0.553, 1.053])
        p.beam([a, y + h, 1.265 * s], [b, z + h, 1.265 * s], 0.069, 0.097, plank);
      p.beam([a, y + 0.078, 1.469 * s], [b, z + 0.078, 1.469 * s], 0.397, 0.237, slate);
    }
  }
  landing(-28.32, -26.727, -5.199);
  steps(-26.727, -21.707, -5.199, -2.166, 17);
  landing(-21.707, -20.369, -2.166);
  steps(-20.369, -15.757, -2.166, 0.621, 16);
  landing(-15.757, -14.521, 0.621);
  steps(-14.521, -9.678, 0.621, 3.582, 17);
  landing(-9.678, -8.111, 3.582);
  steps(-8.111, -2.814, 3.582, 0.032, 20);
  landing(-2.814, 0.96, 0.032);
  // A reversible marker over the park path. Ball cap on each upright.
  for (const s of signs) {
    p.box(-9.259, 5.093, 1.312 * s, 0.138, 3.487, 0.147, pine);
    p.box(-9.259, 6.864, 1.312 * s, 0.21, 0.117, 0.231, bronze);
  }
  p.box(-9.259, 6.333, 0, 0.143, 0.793, 2.894, pine);
  for (const s of signs) {
    const marker = q.pivot(-9.259, 6.359, 0, s > 0 ? 0 : pi);
    cast(marker, -0.089, 0, 0, 'POINT BONITA', 0.292, white, { width: 2.436, depth: 0.023, weight: 660 });
    for (const t of signs) marker.box(-0.079, t * 0.33, 0, 0.023, 0.023, 2.75, white);
  }
}

export function beacon(town) {
  const p = point.inBatch(town.batch('Point light station', { to: 821, water: true }));
  const q = point.inBatch(town.batch('Lens prisms', { to: 311, probe: false }));
  const gang = point.inBatch(town.batch('Headland footbridge', { to: 611, water: true }));
  const rail = point.inBatch(town.batch('Suspenders', { to: 295, probe: false }));
  p.box(60.894, -2.621, 0, 19.311, 4.819, 11.941, slate);
  p.box(60.849, -0.224, 0, 19.693, 0.254, 12.071, salt);
  p.box(76.132, -5.482, 0, 11.578, 2.628, 11.929, slate);
  p.box(76.176, -4.279, 0, 11.711, 0.406, 12.063, salt);
  lightHouse(p.pivot(63.188, -0.097, 0), q.pivot(63.188, -0.097, 0));
  signal(p.pivot(76.606, -4.076, -0.522), q.pivot(76.606, -4.076, -0.522));
  for (const s of signs) {
    guard(p.pivot(51.441, -0.117, s * 5.87), s < 0 ? 17.018 : 18.657, 3, 12);
    guard(p.pivot(s < 0 ? 77.202 : 70.55, -4.086, s * 5.86), s < 0 ? 4.695 : 11.349, 3, 8);
    guard(p.pivot(51.521, -0.119, s * 2.367, pi * 0.5 * s), 3.476, 3, 3);
  }
  guard(p.pivot(70.309, -0.107, -5.85, pi / 2), 11.617, 3, 8);
  guard(p.pivot(81.829, -4.086, -5.883, pi / 2), 11.677, 3, 10);
  // The side flight sits on its own shoulder, seaward of the guard.
  p.box(69.021, -0.287, -6.392, 1.293, 0.354, 1.376, salt);
  p.box(77.095, -4.248, -6.33, 1.316, 0.369, 1.226, salt);
  guard(q.pivot(68.407, -0.117, -6.991), 1.379, 2, 2);
  guard(q.pivot(76.476, -4.071, -6.891), 1.219, 2, 2);
  for (let j = 0; j < 23; j++) {
    p.box(69.791 + j * 0.299, -0.493 - 0.173 * j, -6.428, 0.317, 0.418, 1.24, salt);
  }
  p.beam([69.659, -0.694, -6.42], [76.738, -4.639, -6.42], 0.474, 1.298, slate);
  guard(q.pivot(69.76, -0.12, -6.98, 0, -0.573), 7.931, 2, 6);
  suspension(gang, rail);
  climb(gang, rail);
  const sites = [point.pivot(-21.102, -2.162, -0.86, 0.801), point.pivot(56.8, -0.096, -5.379, 0.751)];
  keeper(town.repeat('The watch', sites, { to: 151 }));
}

function keeper(f) {
  // Two watchkeepers. At the first landing one has turned the
  // binoculars inland to follow the race.
  const slicker = paint(0xf6a932, 0, 0.431, 0.247);
  const shoes = paint(0x273039, 0, 0.516, 0.263);
  const cuff = tint(slicker, 0.7);
  const fur = paint(0xe7c099, STUCCO, 0.86, 0.1);
  const feet = [-0.12, 0.118];
  for (const z of feet) {
    const x = z * 0.612;
    egg(f, x - 0.054, 0.067, z, 0.157, 0.071, 0.092, shoes, 9, 4);
    f.tube([x, 0.103, z], [0.014, 0.596, z * 0.717], 0.082, pine, 8, 0.106);
    f.tube([x, 0.074, z], [x * 0.521, 0.297, z], 0.087, shoes, 9, 0.114);
    f.tube([x * 0.528, 0.283, z], [x * 0.47, 0.311, z], 0.116, slicker, 8);
  }
  const tabby = tint(fur, 0.554);
  stroke(
    f,
    [
      [0.159, 0.537, 0],
      [0.349, 0.373, 0.102],
      [0.491, 0.21, 0.182],
      [0.588, 0.224, 0.385],
      [0.546, 0.41, 0.461],
    ],
    (t) => 0.067 - 0.018 * t,
    tabby,
    { segments: 8, steps: 4 },
  );
  egg(f, 0.546, 0.41, 0.461, 0.049, 0.049, 0.049, tabby, 8, 4);
  for (const [a, b] of [
    [
      [0.373, 0.349, 0.118],
      [0.404, 0.31, 0.134],
    ],
    [
      [0.504, 0.209, 0.196],
      [0.531, 0.204, 0.231],
    ],
    [
      [0.584, 0.261, 0.417],
      [0.572, 0.307, 0.445],
    ],
  ])
    f.tube(a, b, 0.061, tint(tabby, 0.63), 9);
  f.tube([0.009, 0.461, 0], [-0.017, 1.028, 0], 0.245, slicker, 14, 0.198);
  f.tube([0, 0.694, 0], [-0.014, 0.742, 0], 0.235, white, 14, 0.233);
  egg(f, -0.028, 0.987, 0, 0.187, 0.162, 0.268, slicker, 10, 5);
  egg(f, 0.091, 1.081, 0, 0.176, 0.183, 0.235, cuff, 10, 6);
  f.box(-0.224, 0.782, 0, 0.028, 0.567, 0.074, cuff);
  for (let j = 0; j < 4; j++)
    f.tube([-0.226, 0.571 + j * 0.139, 0], [-0.244, 0.572 + j * 0.139, 0], 0.019, black, 8);
  f.tube([-0.05, 1.071, 0], [-0.072, 1.226, 0], 0.159, cuff, 10, 0.116);
  const gaze = f.pivot(-0.079, 1.293, 0, 0, 0.187);
  kitten(gaze, 0, true);
  gaze.box(-0.291, 0.021, 0, 0.053, 0.043, 0.148, bronze);
  for (const s of signs) {
    const elbow = [-0.286, 0.888, 0.27 * s];
    const wrist = [-0.408, 1.14, s * 0.14];
    stroke(
      f,
      [[-0.056, 1.017, 0.176 * s], elbow, [-0.351, 0.984, s * 0.197], wrist],
      (t) => 0.107 - 0.04 * t,
      slicker,
    );
    f.tube([-0.385, 1.085, s * 0.162], [-0.4, 1.126, s * 0.146], 0.081, white, 14, 0.08);
    egg(f, -0.412, 1.157, s * 0.123, 0.087, 0.08, 0.068, fur, 8, 4);
    const glass = gaze.pivot(0, 0.023, 0.08 * s);
    glass.tube([-0.151, 0, 0], [-0.363, 0, 0], 0.038, black, 9, 0.077);
    glass.tube([-0.299, 0, 0], [-0.443, 0, 0], 0.074, shoes, 10, 0.071);
    glass.tube([-0.431, 0, 0], [-0.453, 0, 0], 0.076, bronze, 11);
    glass.tube([-0.452, 0, 0], [-0.458, 0, 0], 0.062, black, 16);
    egg(glass, -0.456, 0, 0, 0.007, 0.058, 0.058, pane, 16, 8);
    egg(glass, -0.462, 0.018, -0.019, 0.002, 0.007, 0.009, white, 8, 4);
    for (let j = -1; j <= 1; j++)
      egg(f, -0.464, 1.155 - j * 0.026, s * (0.12 + 0.004 * j * j), 0.028, 0.021, 0.037, fur, 8, 5);
  }
}
