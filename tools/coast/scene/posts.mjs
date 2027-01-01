// Marshal stations. The flagger, second observer, contact shadows and
// metalwork all come from one survey. Coordinates in metres along the lap.
import { edge } from '../../../coast/world/kerbside.mjs';
import { wrap } from '../../../coast/core/math.mjs';
import { Frame, paint, STEEL, TIN, CONCRETE } from './kit.mjs';
import { cast, relief } from './letters.mjs';
import { contactLayer, patch, soles } from './occlusion.mjs';
import { floor } from './promenade.mjs';
import { datum } from './steiner.mjs';
import { streetSite } from './street.mjs';

const sides = [-1, 1];
const white = paint(0xf6efe1, 0, 0.614, 0.285, 0, 0.15);
const ink = paint(0x2d2720, STEEL, 0.501, 0.338, 0.114);
const sage = paint(0x4f8a80, STEEL, 0.435, 0.33, 0.241);
const carmine = paint(0xc15131, STEEL, 0.512, 0.403, 0.15);
const beam = paint(0x785445, STEEL, 0.546, 0.632, 0.357);
const bright = paint(0xa79e8d, STEEL, 0.346, 0.553, 0.576);
const iron = paint(0x736d63, STEEL, 0.406, 0.632, 0.533);
const deck = paint(0x77746b, TIN, 0.521, 0.686, 0.351);
const rubber = paint(0x342c26);
const stone = paint(0x908778, CONCRETE, 0.871, 0.722);
const straw = paint(0xfbdfb7, 0, 0.863, 0.384, 0, 0.109);

const survey = [
  // s, bank, height (zero for sidewalk crews), sunshade, second job
  [886.17, -1, 4.117, false, 2],
  [1082, -1, 1.047, false],
  [1374, 1, 1.216, false, 4],
  [1429, -1, 3.348, true, 2],
  [1659, 1, 1.058, false],
  [1930, -1, 1.264, true, 4],
  [2211, -1, 0, false, 2],
  [2394, 1, 1.106, false],
  [2753, 1, 0.906, false, 4],
  [3154, -1, 1.003, false, 2],
  [3497, 1, 1.095, true, 4],
  [3790, -1, 0.933, false],
  [4035, 1, 1.022, false, 2],
  [181, -1, 0, false, 4],
  [394, -1, 0.95, false],
  [554, 1, 1.073, true, 2],
];
export function positions(road) {
  return survey.map(([s, side, h, roof, job], id) => {
    const e = edge(road, s, side);
    const frame = new Frame().pivot(
      ...e.at(h > 3 ? 0.757 : 0.871, h),
      Math.atan2(e.fz, e.fx) + side * Math.PI * 0.5,
    );
    const coverage = wrap(survey[(id + 1) % survey.length][0] - s, road.length) + 21;
    const post = { s, side, finish: id === 0, coverage, h };
    const crew = [],
      marks = [];
    function worker(x, z, turn, role, index, watch) {
      let mount;
      if (!h) {
        const t = s - z * side;
        const d = s < 300 ? -10.729 : -10.413;
        mount = streetSite(road, t, d, s < 300 ? datum(road, t, side) + 0.168 : floor(road, t, d), true);
        mount = mount.pivot(0, 0, 0, turn);
      } else mount = frame.pivot(x, 0, z, turn);
      marks.push(mount);
      const slot = [...mount.o, Math.atan2(mount.F[2], mount.F[0]), role, index].map(
        (x) => Math.round(1e4 * x) / 1e4,
      );
      if (watch) slot.push(post);
      crew.push(slot);
    }
    worker(0.318, side * (job ? 0.648 : 0.184), -0.234 * side, 5, -1, true);
    if (job) worker(0.47, -side * 0.712, -side * (job === 4 ? 0.42 : 0.155), job, job === 2 ? 6 : -1, false);
    return { frame, post, h, roof, job, marks, crew, id };
  });
}

// A shallow bow over three aluminium ribs. Top white, underside unbleached.
function canopy(q, w) {
  const at = (t, z) => [-0.342 + 2.318 * t, 2.096 + 0.317 * 4 * t * (1 - t), z];
  const cols = [-w, 0, w];
  for (let i = 0; i < 10; i++) {
    const a = i / 10,
      b = a + 0.1;
    for (const z of cols) q.beam(at(a, z), at(b, z), 0.038, 0.039, iron);
    const patch = [at(a, -w - 0.098), at(a, w + 0.098), at(b, w + 0.098), at(b, -w - 0.098)];
    q.face(patch, white);
    q.face(patch.reverse(), straw);
    for (const d of sides) q.beam(at(a, d * (w + 0.098)), at(b, d * (w + 0.098)), 0.026, 0.024, white);
  }
  for (const z of sides) {
    for (const x of [0.073, 1.608]) {
      const top = at((x + 0.342) / 2.318, w * z)[1];
      q.tube([x, 0.931, z * w], [x, top, z * w], 0.024, bright, 6);
      q.tube([x, 0.878, z * w], [x, 1.068, z * w], 0.039, iron, 6);
    }
    const x = z === -1 ? -0.342 : 1.976;
    q.tube([x, 2.083, -w - 0.129], [x, 2.083, w + 0.129], 0.025, bright, 6);
  }
}

function scaffold(town, p, h, w) {
  const support = h > 3 ? beam : iron;
  const level = (a, b) => {
    let [x, y, z] = p.pos(a, 0, b);
    return town.land.at(x, z) - y;
  };
  const legs = [0.083, 1.603];
  for (const x of legs) {
    const base = Math.max(level(x, -w), level(x, w)) + 0.092;
    for (const sign of sides) {
      const z = sign * w;
      const low = level(x, z);
      p.box(x, (low - 0.22) / 2, z, 0.113, -low + 0.022, 0.114, support);
      p.box(x, low - 0.067, z, 0.382, 0.344, 0.388, stone);
      p.box(x, low + 0.122, z, 0.21, 0.055, 0.19, iron);
      if (base < -0.76) {
        p.beam([x, base, z], [x, -0.198, -z], 0.067, 0.033, support);
        p.beam([x, base, z], [1.686 - x, -0.198, z], 0.06, 0.035, support);
      }
    }
    p.box(x, -0.131, 0, 0.122, 0.143, 2 * w + 0.19, support);
  }
  p.box(0.841, -0.053, 0, 1.788, 0.106, 2 * w + 0.18, deck);
  for (const sign of sides) {
    p.box(0.841, -0.118, sign * w, 1.785, 0.141, 0.134, support);
    p.box(0.841, -0.055, sign * (w + 0.092), 1.791, 0.129, 0.047, ink);
  }
  // Ladder at the rear with a step-through gap.
  const z = w - 0.443,
    bottom = level(1.913, z);
  for (const sign of sides) {
    const a = z + 0.273 * sign;
    p.tube([1.913, bottom, a], [1.913, 0.865, a], 0.028, iron, 6);
    p.beam([1.682, 0.867, a], [1.913, 0.867, a], 0.052, 0.041, iron);
    p.beam([1.652, -0.141, a], [1.913, -0.141, a], 0.046, 0.038, iron);
  }
  for (let t = -0.269; t > bottom; t -= 0.269) p.box(1.913, t, z, 0.087, 0.027, 0.544, bright);
  p.box(1.619, 0.926, -0.342, 0.067, 0.063, 2 * w - 0.639, bright);
  p.box(1.619, 0.449, -0.342, 0.042, 0.032, 2 * w - 0.639, iron);
  p.box(1.619, 0.458, z - 0.273, 0.054, 0.942, 0.052, iron);
}

// Full canvas skirt on the tall stations. The remote one-person
// platforms have a lighter steel rail and a clamp-on enamel number.
function enclosure(p, w, num, full, finish) {
  const edgeColor = finish ? carmine : sage;
  for (const side of sides) {
    for (const x of [0.073, 1.608]) p.box(x, 0.471, side * w, 0.062, 0.985, 0.066, iron);
    p.box(0.84, 0.941, w * side, 1.64, 0.052, 0.065, bright);
    if (full) {
      p.box(0.841, 0.433, w * side, 1.582, 0.89, 0.042, white);
      p.box(0.841, 0.044, (w + 0.021) * side, 1.626, 0.075, 0.02, edgeColor);
      const end = p.pivot(0.841, 0.451, (w + 0.026) * side, -Math.PI * side * 0.5);
      cast(end, -0.008, 0, 0, finish ? 'SF' : num, 0.531, ink, {
        weight: 910,
        spacing: 0.022,
        depth: 0,
        resolution: 2,
      });
    } else p.box(0.841, 0.477, w * side, 1.639, 0.042, 0.046, iron);
  }
  p.tube([0.053, 0.944, -w - 0.103], [0.053, 0.944, w + 0.103], 0.036, bright, 8);
  if (full) {
    p.box(0.036, 0.428, 0, 0.047, 0.913, 2 * w + 0.081, white);
    p.box(0.01, 0.031, 0, 0.026, 0.088, 2 * w + 0.102, edgeColor);
    p.box(0.009, 0.113, 0, 0.025, 0.017, 2 * w + 0.102, ink);
    for (const s of sides) {
      for (let j = 0; j <= 6; j++) {
        const z = (j / 3 - 1) * (w - 0.033);
        p.tube([-0.012, 0.467 + 0.356 * s, z], [0.012, 0.467 + 0.356 * s, z], 0.018, iron, 6);
      }
    }
    const letters = { weight: 881, depth: 0, spacing: 0.084, resolution: 2 };
    if (finish) {
      // Individually inset squares at the starter's stand.
      for (const side of sides)
        for (let i = 0; i < 5; i++)
          for (let j = 0; j < 4; j++) {
            if ((i + j) % 2 === 1)
              p.box(-0.002, 0.48 + (j - 1.5) * 0.15, side * (0.791 + i * 0.15), 0.029, 0.15, 0.15, ink);
          }
      cast(p, -0.004, 0.469, 0, 'SF', 0.538, ink, letters);
    } else {
      relief(p, -0.008, 0.482, -0.697, 1.138, edgeColor, 0);
      p.box(-0.002, 0.487, 0.053, 0.029, 0.488, 0.016, edgeColor);
      cast(p, -0.008, 0.472, 0.74, num, 0.548, ink, letters);
    }
  } else {
    p.box(0.056, 0.459, 0, 0.05, 0.052, 2 * w + 0.053, iron);
    p.box(0.056, 0.051, 0, 0.043, 0.097, 2 * w + 0.083, iron);
    p.box(0.022, 0.532, 0, 0.038, 0.712, 1.216, edgeColor);
    p.box(0.003, 0.532, 0, 0.023, 0.621, 1.117, white);
    cast(p, -0.021, 0.531, 0, num, 0.475, ink, { weight: 881, spacing: 0.038, resolution: 2, depth: 0 });
  }
}
function spares(p, w, side) {
  // Three furled cloths standing in a weighted rack.
  const a = p.pivot(1.054, 0, -side * (w - 0.17));
  a.box(0, 0.16, 0, 0.487, 0.312, 0.256, rubber);
  a.box(0, 0.299, 0, 0.526, 0.027, 0.307, iron);
  [0x198666, 0xe5461a, 0xffce31].forEach((c, k) => {
    const x = (k - 1) * 0.127;
    a.tube([x, 0.326, 0], [x * 1.437, 1.411, -0.031 * side], 0.019, bright, 6);
    a.tube([x * 1.27, 0.687, 0], [x * 1.437, 1.375, -0.031 * side], 0.037, paint(c), 6, 0.061);
  });
}
export function trackOfficials(town) {
  const shade = contactLayer(town, 'Officials underfoot');
  for (const station of positions(town.road)) {
    const { frame, h, roof, job, marks, id, post } = station;
    for (const mark of marks) {
      const at = mark.inBatch(shade);
      if (h) soles(at);
      else patch(at, 0, 0.018, 0, 0.265, 0.329, 0.73, 0.12);
    }
    if (!h) continue;
    const num = String(id).padStart(2, '0');
    const p = frame.inBatch(town.batch('Station ' + num, { to: h > 3 ? 443 : 333, probe: true }));
    const w = job ? 1.531 : 1.054;
    scaffold(town, p, h, w);
    enclosure(p, w, num, roof || post.finish, post.finish);
    spares(p, w, post.side);
    if (roof) canopy(p, w);
  }
}
