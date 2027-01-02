// "One shelf" at Alamo Square. The figure is a new sculpture of the
// family anecdote in the identity book, with enamel eyes and rubbed noses.
import { Clay, stroke } from './sculpt.mjs';
import { foreleg } from './inlay.mjs';
import { snowHead } from './snow.mjs';
import { paint, Frame, mul, STEEL, STUCCO, CONCRETE, normal, cross } from './kit.mjs';
import { TAU, sat, mix } from '../../../coast/core/math.mjs';
import { noise } from '../../../coast/world/noise.mjs';
import { egg } from './crew.mjs';
import { datum } from './steiner.mjs';
import { streetSite } from './street.mjs';
import { cast, relief } from './letters.mjs';
import { granite, cream, algae } from './storefront.mjs';

const bronze = paint('966946', STEEL, 0.421, 0.29, 0.637, 0, 2.766);
const dark = paint('42291e', STEEL, 0.386, 0.29, 0.593);
const gold = paint('e1b775', STEEL, 0.287, 0.108, 0.691);
const brass = paint('b98346', STEEL, 0.379, 0.163, 0.571);
const enamel = paint('2d211e', STEEL, 0.152, 0.067, 0.481);
const fur = paint('d7b371', STEEL, 0.423, 0.254, 0.56);
const lining = paint('9d5434', STEEL, 0.426, 0.231, 0.638);
const marble = paint('ede1c7', CONCRETE, 0.453, 0.299, 0.163);
const sea = paint('9cd4bf', STUCCO, 0.244, 0.179, 0.231);
const leaf = paint('477868', STEEL, 0.439, 0.167, 0.491);
const nearBlack = paint('221a18', STEEL, 0.263, 0.116, 0.375);
const polished = paint('fff1cb', STEEL, 0.14, 0.108, 0.333, 0.54);
const signs = [-1, 1];
const matte = paint('657767', STEEL, 0.594, 0.311, 0.48);
function patina(base, amount = 0.86) {
  const table = Array.from({ length: 41 }, (_, i) => {
    const t = i / 40;
    return {
      surface: base.surface.map((k, j) => (j === 4 ? k : Math.round(mix(k, matte.surface[j], t)))),
      repeat: base.repeat,
    };
  });
  return (x, y, z, n) => {
    const grain = noise(11 * x - 5 * z, 6 * y + z),
      wash = noise(4 * x + 0.12 * y + 2 * z, 1.24 * y + x);
    const mottle = sat(0.118 + 0.313 * grain + 0.361 * wash - 0.284 * n[1]);
    return table[Math.round(mottle * amount * 40)];
  };
}
function axes(a, b = 0) {
  const y = normal([a, 1, b]),
    z = normal(cross([1, 0, 0], y)),
    x = cross(y, z);
  return [x, y, z];
}

function teddy(p) {
  const clay = new Clay([-1.756, -0.235, -1.772], [1.231, 3.724, 1.772], 0.027);
  clay
    .bulb([0.191, 0.997, 0], [0.867, 1.021, 0.937])
    .bulb([-0.105, 0.952, 0], [0.728, 0.728, 0.719], 0.262)
    .bulb([0.123, 1.659, 0], [0.592, 0.583, 0.66], 0.197)
    .bulb([-0.044, 2.409, 0], [0.872, 0.861, 1.029], 0.096)
    .bulb([-0.578, 2.27, 0], [0.451, 0.509, 0.616], 0.149)
    .bulb([-0.954, 2.231, 0], [0.306, 0.312, 0.451], 0.108);
  for (const s of signs) {
    clay
      .bulb([0.006, 2.982, s * 0.813], [0.237, 0.417, 0.381], 0.097, { basis: axes(0, s * 0.677) })
      .bulb([-0.198, 2.983, s * 0.869], [0.138, 0.234, 0.248], 0.03, { cut: true })
      .bulb([-0.293, 1.363, s * 1.021], [0.342, 0.628, 0.356], 0.084, { basis: axes(0.79, -s * 0.221) })
      .bulb([-0.694, 1.139, s * 1.023], [0.346, 0.312, 0.337], 0.073)
      .bulb([-0.118, 0.503, s * 0.776], [0.756, 0.412, 0.451], 0.067, { basis: axes(-0.09, s * 0.14) })
      .bulb([-0.815, 0.511, s * 0.918], [0.403, 0.537, 0.436], 0.049, { basis: axes(-0.246, s * 0.561) })
      .bulb([-0.856, 2.558, s * 0.411], [0.13, 0.126, 0.13], 0.035, { cut: true });
    // The little hollow above the plush pad.
    clay.bulb([-1.113, 0.542, s * 0.927], [0.189, 0.407, 0.314], 0.04, {
      basis: axes(-0.246, s * 0.561),
      cut: true,
    });
  }
  clay.render(p, patina(bronze), 7430, 0.011, 0.027);
  // Rounded remnants of the centre seam, including a row of stitches.
  const seam = [
    [-0.081, 3.269, 0],
    [-0.367, 3.214, 0],
    [-0.593, 3.087, 0],
    [-0.782, 2.881, 0],
    [-0.89, 2.681, 0],
    [-0.991, 2.509, 0],
  ];
  stroke(p, seam, 0.016, brass, { segments: 6 });
  for (let i = 0; i < seam.length - 1; i++) {
    const a = seam[i],
      b = seam[i + 1];
    for (let j = 0; j < 3; j++) {
      const x = mix(a[0], b[0], (j + 0.5) / 3),
        y = mix(a[1], b[1], (j + 0.5) / 3);
      p.tube([x, y, -0.039], [x, y, 0.039], 0.01, dark, 5);
    }
  }
  for (const s of signs) {
    egg(p, -0.089, 2.995, s * 0.871, 0.063, 0.227, 0.225, lining, 16, 9);
    const foot = p.pivot(-0.993, 0.525, s * 0.917, -s * 0.114);
    const pad = foot.pivot(0, 0, 0, 0, 0.237);
    egg(pad, 0, 0.015, 0, 0.159, 0.398, 0.304, brass, 18, 11);
    egg(p, -0.978, 1.158, s * 1.056, 0.079, 0.196, 0.177, brass, 14, 7);
    // Button eyes are set in a small recess, with bright brass eyelights.
    egg(p, -0.805, 2.554, s * 0.417, 0.098, 0.094, 0.103, enamel, 16, 9);
    egg(p, -0.899, 2.582, s * 0.397, 0.017, 0.019, 0.02, polished, 8, 5);
    stroke(
      p,
      [
        [-1.266, 2.19, 0],
        [-1.249, 2.105, 0],
        [-1.233, 2.084, s * 0.087],
        [-1.201, 2.101, s * 0.182],
        [-1.184, 2.134, s * 0.24],
      ],
      0.014,
      enamel,
      { segments: 7, steps: 4 },
    );
  }
  egg(p, -1.221, 2.368, 0, 0.105, 0.093, 0.145, dark, 14, 8);
  egg(p, -1.265, 2.393, -0.026, 0.077, 0.058, 0.098, brass, 13, 7);
  // Bow around the neck, with folded tails.
  p.tube([0.027, 1.689, 0], [0.027, 1.859, 0], 0.692, leaf, 24, 0.713);
  for (const s of signs) {
    const q = p.pivot(-0.667, 1.757, s * 0.182, s * 0.187, -0.144);
    const ribbon = [
      [0, -0.042, 0],
      [-0.087, -0.227, 0.114 * s],
      [-0.166, -0.452, 0.207 * s],
      [-0.158, -0.568, 0.32 * s],
    ];
    for (let j = 0; j < 3; j++) q.beam(ribbon[j], ribbon[j + 1], 0.052, 0.168, leaf);
    q.tube([-0.046, 0, 0.02 * s], [-0.033, 0.039, 0.237 * s], 0.088, leaf, 12, 0.207);
    egg(q, -0.161, 0.029, s * 0.217, 0.08, 0.168, 0.107, leaf, 12, 6);
  }
  egg(p, -0.776, 1.742, 0, 0.128, 0.145, 0.197, gold, 15, 9);
}

// The eyes and cheek inlays use the same drawing as the little figures
// on the pit wall. Cast the head at monument scale. Pink copper replaces
// the brass where his ears and nose have been polished by touch.
const copper = paint('ce836b', STEEL, 0.308, 0.172, 0.55);
function littleOne(p) {
  const frame = p.pivot(0.148, 3.583, -0.047, -0.123, 0.084, -0.13);
  const local = new Frame(frame.data, frame.o, ...[frame.F, frame.U, frame.R].map((axis) => mul(axis, 3.31)));
  snowHead(local, 0, null, {
    fur,
    snow: polished,
    stripe: dark,
    honey: bronze,
    lip: dark,
    dot: dark,
    iris: sea,
    eye: nearBlack,
    rim: enamel,
    glint: polished,
    pink: copper,
    whisker: gold,
  });
  // Back, haunch and the narrow forelegs passing the bear's ears.
  const body = new Clay([-0.941, -0.163, -1.586], [2.051, 3.948, 1.814], 0.023);
  body
    .bulb([0.807, 3.033, 0.074], [0.456, 0.667, 0.539])
    .bulb([1.039, 2.522, 0.099], [0.497, 0.641, 0.611], 0.18)
    .bulb([1.187, 1.612, 0.253], [0.573, 0.897, 0.629], 0.17)
    .bulb([1.057, 1.138, 0.834], [0.412, 0.53, 0.396], 0.142)
    .bulb([1.15, 0.63, 0.398], [0.552, 0.667, 0.684], 0.189)
    .bulb([1.012, 0.315, 0.798], [0.437, 0.331, 0.344], 0.149);
  const curve = [
    [1.091, 1.299, 0.938],
    [1.101, 1.379, 1.211],
    [0.736, 1.568, 1.471],
    [0.212, 1.591, 1.784],
    [-0.133, 1.876, 1.877],
    [-0.396, 2.241, 1.79],
    [-0.536, 2.443, 1.614],
    [-0.621, 2.584, 1.571],
    [-0.649, 2.69, 1.636],
  ];
  stroke(
    p,
    curve,
    (t) => 0.157 - 0.068 * t,
    (t) => (t > 0.943 ? brass : (t * 5.63 + 0.42) % 1 > 0.638 ? bronze : fur),
    { steps: 11, segments: 14 },
  );
  egg(p, ...curve.at(-1), 0.093, 0.087, 0.09, brass, 12, 9);
  for (const s of signs) {
    const side = s < 0 ? -0.421 : 0.459;
    body.cable(
      [
        [0.664, 3.101, 0.331 * s, 0.174],
        [0.364, 3.214, side, 0.154],
        [0.041, 3.29, side, 0.145],
      ],
      0.075,
    );
    foreleg(p, s, fur, dark);
  }
  body.render(p, patina(fur, 0.413), 4232, 0.014, 0.022);
}

function book(p, w, l, h, binding) {
  p.box(0, h * 0.489, 0, l - 0.266, h - 0.099, w - 0.129, marble);
  for (const y of [0.033, h - 0.033]) p.box(0, y, 0, l, 0.068, w, binding);
  p.tube([-l * 0.477, h * 0.5, -w / 2], [-l * 0.477, h * 0.5, w / 2], h * 0.5, binding, 18);
  for (const s of signs)
    for (const r of [0.306, 0.424]) {
      p.tube(
        [-l * 0.477, h * 0.5, s * w * r],
        [-l * 0.477, h * 0.5, s * (w * r + 0.062)],
        h * 0.5 + 0.02,
        brass,
        18,
      );
    }
}

export function oneShelf(town) {
  const y = datum(town.road, 225, -1) + 1.344;
  const base = streetSite(town.road, 225, -20.921, y, true).pivot(0, 0, 0, 0.673);
  const plaza = base.inBatch(town.batch('Two pairs of ears', { to: 489 }));
  const plinth = paint('bdac97', CONCRETE, 0.733, 0.511);
  const b = plaza;
  const step = (from, to, r1, r2, finish, n = 12) =>
    b.tube([0, from, 0], [0, to, 0], r1, finish, n, r2, true, TAU / (n * 2));
  step(-2.511, 0.443, 3.77, 3.77, plinth);
  step(0.427, 0.538, 3.874, 3.877, marble);
  step(0.528, 0.71, 3.521, 3.339, granite);
  step(0.706, 0.829, 3.361, 3.369, marble);
  step(0.81, 0.983, 3.158, 2.991, algae);
  step(0.963, 1.18, 2.87, 2.667, marble);
  b.box(0, 1.296, 0, 4.462, 0.287, 5.119, plinth);
  b.box(0, 1.457, 0, 4.571, 0.137, 5.217, marble);
  b.box(0, 1.952, 0, 4.218, 0.956, 4.862, granite);
  b.box(0, 2.429, 0, 4.502, 0.113, 5.213, cream);
  b.box(0, 2.578, 0, 4.811, 0.176, 5.546, plinth);
  b.box(-2.139, 1.968, 0, 0.114, 0.786, 4.441, bronze);
  b.box(-2.189, 1.971, 0, 0.039, 0.711, 4.363, dark);
  cast(b, -2.239, 1.978, 0, 'ONE SHELF', 0.336, gold, {
    width: 3.711,
    spacing: 0.155,
    resolution: 3,
    weight: 622,
    depth: 0.058,
  });
  book(b.pivot(0.074, 2.669, 0, -0.039), 4.64, 3.857, 0.52, leaf);
  book(b.pivot(-0.036, 3.182, 0.079, 0.111), 4.301, 3.796, 0.443, lining);
  cast(b.pivot(0.074, 2.669, 0, -0.039), -2.107, 0.264, 0, 'JULY 7', 0.212, gold, {
    width: 1.91,
    resolution: 3,
  });
  relief(b.pivot(-0.036, 3.182, 0.079, 0.111), -2.054, 0.222, 0, 0.493, brass, 0.09);
  const q = plaza.pivot(-0.141, 3.617, 0, 0.077);
  teddy(q);
  littleOne(q);
}
