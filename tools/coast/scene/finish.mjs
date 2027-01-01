// Temporary flying finishes for Nine Lives. Clamp to the actual rail chord.
// The left and right eyes sit at matching stations. Put the disc and flag
// above car height on the driver's side of any debris netting.
import { wrap } from '../../../coast/core/math.mjs';
import { LESSONS } from '../../../coast/core/lessons.mjs';
import { cap, edge } from '../../../coast/world/kerbside.mjs';
import { Frame, paint, STEEL } from './kit.mjs';
import { cast } from './letters.mjs';

const yellow = paint(0xffc414, 0, 0.461, 0.123, 0.05, 0.365);
const red = paint(0xf33125, 0, 0.464, 0.127, 0.05, 0.48);
const bone = paint(0xfffaf0, 0, 0.393, 0.15, 0.04, 0.312);
const ink = paint(0x181d20, 0, 0.47, 0.25, 0, 0.072);
const alloy = paint(0xa69f90, STEEL, 0.437, 0.508, 0.521);
const dark = paint(0x4d5350, STEEL, 0.41, 0.41, 0.553);
const sheath = paint(0x232a2d, 0, 0.696, 0.108);
const mark = paint(0x302a29, 0, 0.54, 0.26);
const led = paint(0xaaffc5, 0, 0.267, 0.01, 0, 3.9);
const prism = paint(0xfde9d3, 0, 0.32, 0.24, 0.012, 0.68);

function disc(p, finish) {
  const plate = finish ? red : yellow;
  p.tube([0, 0, 0], [0.049, 0, 0], 0.502, dark, 36);
  p.tube([-0.016, 0, 0], [0.003, 0, 0], 0.488, bone, 36);
  p.tube([-0.02, 0, 0], [-0.015, 0, 0], 0.451, plate, 36);
  // Sew a three-row chequer on the tilted baton. Square sizes are
  // measured on the curved silhouette of the flag.
  const q = p.pivot(-0.024, 0, 0, 0, 0, -0.199);
  q.box(0.005, 0.012, -0.223, 0.018, 0.557, 0.035, ink);
  q.tube([0, 0.301, -0.223], [0.002, 0.301, -0.223], 0.026, ink, 9);
  const at = (i, j, x = 0) => [x, -0.046 + (3 - j) * 0.094 + 0.029 * Math.sin(i * 1.098), -0.216 + 0.095 * i];
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 3; j++) {
      q.face([at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)], (i + j) % 2 ? bone : ink);
    }
  }
  for (const j of [0, 3]) {
    for (let i = 0; i < 5; i++) q.beam(at(i, j), at(i + 1, j), 0.014, 0.014, ink);
  }
  q.beam(at(5, 0), at(5, 3), 0.015, 0.015, ink);
  // A separately folded aluminium tab with hem, legend and captive bolts.
  const r = p.pivot(0, -0.641, 0);
  r.box(0.03, 0, 0, 0.055, 0.237, 0.772, dark);
  r.box(-0.013, 0, 0, 0.033, 0.218, 0.747, bone);
  r.box(-0.032, 0, 0, 0.014, 0.191, 0.722, ink);
  cast(r, -0.045, 0.001, 0, finish ? 'FINISH' : '100 M', 0.128, bone, {
    weight: 934,
    depth: 0,
    width: 0.561,
    resolution: 3,
    spacing: 0.035,
  });
  for (const t of [-1, 1]) {
    r.tube([-0.058, 0, t * 0.336], [-0.032, 0, t * 0.336], 0.013, alloy, 6);
    p.box(0.061, t * 0.235, 0, 0.034, 0.065, 0.789, alloy);
    for (const side of [-1, 1])
      p.tube([-0.028, t * 0.235, 0.319 * side], [0.084, t * 0.235, 0.319 * side], 0.012, alloy, 6);
  }
}

function pole(p, side, finish) {
  // A narrow saddle over the rail, with a telescoping post and a
  // braced cantilever over the verge. Local +Z points right.
  p.box(0, 0.022, 0.028 * side, 0.306, 0.063, 0.169, alloy);
  for (let i of [-1, 1]) {
    p.box(0.083 * i, -0.045, -0.049 * side, 0.049, 0.151, 0.027, dark);
    p.tube([0.083 * i, 0.045, 0], [0.083 * i, 0.084, 0], 0.023, dark, 6);
  }
  p.tube([0, 0.048, 0], [0, 1.487, 0], 0.046, dark, 10);
  const saddle = p;
  p = p.pivot(0, 0.60);
  p.tube([0, 0.737, 0], [0, 2.035, 0], 0.033, alloy, 10);
  for (let h of [0.44, 0.74, 0.87, 1.059, 1.962]) p.tube([0, h, 0], [0, h + 0.04, 0], 0.052, ink, 10);
  p.tube([0, 1.047, 0], [0, 1.762, -0.596 * side], 0.027, dark, 8);
  p.tube([0, 1.783, 0], [0, 1.783, -0.723 * side], 0.041, alloy, 10);
  p.box(0, 1.704, -0.688 * side, 0.056, 1.018, 0.06, alloy);
  for (let h of [1.149, 1.555, 2.023]) {
    p.box(-0.031, h, -0.688 * side, 0.056, 0.081, 0.072, dark);
    p.tube([-0.042, h, -0.688 * side], [-0.291, h, -0.688 * side], 0.023, dark, 8);
    p.tube([-0.256, h, -0.688 * side], [-0.306, h, -0.688 * side], 0.048, alloy, 10);
  }
  if (!finish) return;
  // The photocell and the opposite four reflectors are deliberately
  // different so the hardware reads in a long-lens replay.
  const eye = saddle.pivot(-0.126, 0.228, 0.092 * side, side * Math.PI * 0.5);
  saddle.box(-0.096, 0.042, 0.064 * side, 0.153, 0.069, 0.164, dark);
  eye.box(0.003, 0, 0, 0.13, 0.247, 0.185, dark);
  eye.box(-0.03, 0.008, 0, 0.095, 0.233, 0.159, ink);
  eye.box(0.009, -0.131, 0, 0.152, 0.036, 0.191, alloy);
  eye.box(0, -0.176, 0, 0.104, 0.079, 0.096, alloy);
  if (side === -1) {
    eye.tube([-0.095, 0.029, 0], [-0.06, 0.029, 0], 0.051, alloy, 12);
    eye.tube([-0.116, 0.029, 0], [-0.087, 0.029, 0], 0.041, ink, 12);
    eye.tube([-0.119, 0.029, 0], [-0.115, 0.029, 0], 0.03, mark, 12);
    eye.box(-0.082, -0.071, 0, 0.023, 0.019, 0.044, led);
    eye.tube([0, 0.072, 0], [0, 0.456, 0], 0.011, sheath, 6);
    eye.box(0.009, 0.125, 0, 0.27, 0.024, 0.198, alloy);
    eye.tube([0.049, 0.023, 0], [0.054, -0.03, -0.158], 0.01, sheath, 6);
  } else {
    for (const i of [-1, 1])
      for (const j of [-1, 1]) eye.box(-0.084, 0.047 * i, 0.035 * j, 0.018, 0.084, 0.062, prism);
  }
}
function sites(road, s, side) {
  const c = cap(road, s, side, 0.082);
  const p = new Frame(null).pivot(c.x, c.y, c.z, c.az);
  const e = edge(road, s, side);
  const [x, y, z] = p.pos(-0.342, 2.387, -0.688 * side);
  const before = road.frame(s - 37);
  const yaw = Math.atan2(z - before.z, x - before.x);
  const raw = Math.atan2(e.fz, e.fx);
  const angle = Math.atan2(Math.sin(yaw - raw), Math.cos(yaw - raw));
  const q = new Frame(null).pivot(x, y, z, raw + Math.max(-0.493, Math.min(0.493, angle)));
  return [p, q];
}

export function finishBoards(town) {
  for (const finish of [false, true]) {
    const flags = [],
      left = [],
      right = [];
    for (const { to } of LESSONS) {
      const s = wrap(finish ? to : to - 100, town.road.length);
      for (const side of [-1, 1]) {
        const [p, q] = sites(town.road, s, side);
        flags.push(q);
        (side === 1 ? right : left).push(p);
      }
    }
    const name = finish ? 'Flying finish' : 'One hundred';
    const settings = { to: 343, scale: false, ambient: 0.52 };
    disc(town.repeat(name, flags, { ...settings, perLeg: 2 }), finish);
    pole(town.repeat(name + ' left', left, { ...settings, perLeg: 1 }), -1, finish);
    pole(town.repeat(name + ' right', right, { ...settings, perLeg: 1 }), 1, finish);
  }
}
