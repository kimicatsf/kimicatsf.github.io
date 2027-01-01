// Fixtures in road coordinates. For a storefront use streetSite with
// facing=true. Local -X then looks back towards the road.
import { paint, glow, Frame, CONCRETE, STEEL, SIDING, STUCCO } from './kit.mjs';
import { cast, relief } from './letters.mjs';
import { TAU } from '../../../coast/core/math.mjs';

const iron = paint('333a35', STEEL, 0.451, 0.31, 0.481);
const jade = paint('263e39', STEEL, 0.428, 0.31, 0.361);
const verde = paint('27504c', STEEL, 0.42, 0.26, 0.411);
const light = paint('b1aca1', CONCRETE, 0.81, 0.57);
const ash = paint('463f36', SIDING, 0.71, 0.431);
const pewter = paint('555451', STEEL, 0.314, 0.296, 0.53);
const leather = paint('a86d43', SIDING, 0.561, 0.52);
const brass = paint('b58a57', STEEL, 0.312, 0.333, 0.67);
const nickel = paint('948a81', STEEL, 0.33, 0.32, 0.52);
const black = paint('151619', STEEL, 0.43, 0.2, 0.31);
const signal = paint('045842', STEEL, 0.829, 0.073, 0.014, 0.057);
const script = paint('f6f4e9', STEEL, 0.38, 0.057, 0.01, 0.399);
const shade = paint('f4e8ca', STUCCO, 0.394, 0.292, 0.04, 0.461);
const mantle = glow('ffe1a4', 1.768);
const etch = glow('fff0c5', 2.931);

export function streetSite(road, s, d, y, facing = false, grade = 0) {
  const f = road.at(s, d);
  const turn = facing ? Math.sign(d) * TAU * 0.25 : 0;
  const a = Math.atan2(f.fz, f.fx) + turn;
  return new Frame().pivot(f.px, y, f.pz, a, facing ? 0 : grade, facing ? -Math.sign(d) * grade : 0);
}
export function stem(p, y0, y1, r0, r1, c, n = 8) {
  p.tube([0, y0, 0], [0, y1, 0], r0, c, n, r1, false);
}
function acorn(p) {
  let y = 0,
    r = 0.056;
  for (const [h, t, c] of [
    [0.186, 0.096, jade],
    [0.305, 0.064, jade],
    [0.401, 0.174, verde],
    [0.442, 0.186, brass],
    [0.521, 0.188, jade],
    [0.555, 0.212, shade],
    [0.766, 0.256, mantle],
    [0.967, 0.268, mantle],
    [1.031, 0.244, shade],
    [1.088, 0.304, jade],
    [1.127, 0.311, brass],
    [1.212, 0.188, verde],
    [1.333, 0.081, jade],
    [1.418, 0.123, verde],
    [1.531, 0.009, jade],
  ]) {
    stem(p, y, h, r, t, c, 8);
    y = h;
    r = t;
  }
  for (let j = 0; j < 4; j++) {
    const arm = p.pivot(0, 0, 0, j * 0.5 * Math.PI);
    arm.beam([0.193, 0.479, 0], [0.266, 0.919, 0], 0.022, 0.026, iron);
    arm.beam([0.266, 0.919, 0], [0.244, 1.066, 0], 0.022, 0.026, iron);
  }
}
export function doubleLight(p, short = false) {
  const h = short ? 4.311 : 6.383;
  p.box(0, 0.048, 0, 0.721, 0.115, 0.721, light);
  let y = 0.097,
    r = 0.285;
  const step = (b, t, c) => {
    stem(p, y, b, r, t, c, 10);
    y = b;
    r = t;
  };
  step(0.148, 0.302, iron);
  step(0.226, 0.269, jade);
  step(0.269, 0.217, verde);
  step(0.944, 0.179, jade);
  step(0.981, 0.206, brass);
  step(1.031, 0.208, jade);
  step(1.144, 0.139, verde);
  step(1.277, 0.126, jade);
  step(1.338, 0.139, verde);
  step(1.382, 0.116, brass);
  step(h - 0.714, 0.084, jade);
  step(h - 0.685, 0.114, brass);
  step(h - 0.562, 0.128, verde);
  step(h - 0.511, 0.097, jade);
  step(h - 0.031, 0.085, jade);
  step(h + 0.108, 0.154, verde);
  step(h + 0.231, 0.091, brass);
  step(h + 0.363, 0.007, jade);
  for (let k = 0; k < 8; k++) {
    const q = p.pivot(0, 0, 0, (k * TAU) / 8);
    q.beam([0.221, 0.269, 0], [0.187, 0.939, 0], 0.044, 0.047, verde);
  }
  for (const sign of [-1, 1]) {
    const q = sign > 0 ? p : p.pivot(0, 0, 0, Math.PI);
    q.beam([0, h, 0], [0, h, 0.781], 0.101, 0.092, jade);
    q.beam([0, h - 0.609, 0], [0, h - 0.593, 0.164], 0.088, 0.083, verde);
    q.beam([0, h - 0.593, 0.154], [0, h - 0.471, 0.326], 0.091, 0.069, verde);
    q.beam([0, h - 0.478, 0.319], [0, h - 0.176, 0.456], 0.087, 0.079, verde);
    q.beam([0, h - 0.191, 0.453], [0, h - 0.029, 0.741], 0.075, 0.071, verde);
    acorn(q.pivot(0, h - 0.053, 0.734));
  }
}
export function bench(p) {
  for (const side of [-1, 1]) {
    const q = p.pivot(0, 0, side * 0.881);
    q.box(0, 0.395, 0, 0.614, 0.127, 0.114, jade);
    for (const x of [-0.183, 0.183]) {
      q.beam([x * 0.83, 0.405, 0], [x * 1.36, 0.033, 0], 0.065, 0.073, iron);
      q.box(x * 1.36, 0.031, 0, 0.195, 0.096, 0.133, iron);
    }
    q.beam([0.22, 0.312, 0], [0.398, 0.937, 0], 0.066, 0.07, iron);
    q.beam([-0.222, 0.403, 0], [-0.234, 0.669, 0], 0.047, 0.05, iron);
    q.box(0.053, 0.661, 0, 0.629, 0.052, 0.092, jade);
  }
  for (let i = 0; i < 6; i++)
    p.box(-0.273 + i * 0.088, 0.471, 0, 0.078, 0.046, 2.192, i === 4 ? ash : leather);
  for (let i = 0; i < 4; i++) p.box(0.267 + i * 0.024, 0.633 + i * 0.091, 0, 0.055, 0.081, 2.192, leather);
}

export function grate(p) {
  p.tube([0, -0.018, 0], [0, 0.034, 0], 1.174, iron, 20);
  p.tube([0, 0.031, 0], [0, 0.042, 0], 1.083, black, 20);
  p.tube([0, 0.04, 0], [0, 0.056, 0], 0.501, ash, 14);
  for (let j = 0; j < 20; j++) {
    const q = p.pivot(0, 0, 0, (j * TAU) / 20);
    q.box(0.799, 0.053, 0, 0.557, 0.025, 0.064, pewter);
  }
}
export function bin(p) {
  const up = (a, b, r, s, c) => p.tube([0, a, 0], [0, b, 0], r, c, 12, s);
  up(0, 0.079, 0.39, 0.39, iron);
  up(0.079, 0.846, 0.377, 0.438, jade);
  up(0.818, 0.893, 0.459, 0.441, pewter);
  up(0.859, 1.087, 0.394, 0.399, black);
  up(1.084, 1.171, 0.455, 0.342, jade);
  up(1.17, 1.241, 0.342, 0.14, verde);
  for (let j = 0; j < 10; j++) {
    const q = p.pivot(0, 0, 0, (j * TAU) / 10);
    q.beam([0.377, 0.089, 0], [0.429, 0.816, 0], 0.036, 0.052, iron);
    if (j % 2 === 0) q.box(0.418, 0.996, 0, 0.068, 0.254, 0.089, jade);
  }
}

// The arm curves down at its far end. Sign lettering shares the
// approach side of the rail so the white edge doesn't fight its depth.
export function blade(p, text, w, height = 7.884) {
  const h = height;
  const reach = w + 2.521;
  p.box(0, 0.126, 0, 0.687, 0.264, 0.703, light);
  p.tube([0, 0.203, 0], [0, h + 0.77, 0], 0.212, verde, 9, 0.125);
  p.tube([0, 0.209, 0], [0, 1.489, 0], 0.29, jade, 8, 0.237);
  for (const y of [0.283, 1.414, h - 0.158, h + 0.558, h + 0.759])
    p.tube([0, y, 0], [0, y + 0.073, 0], y < 2 ? 0.3 : 0.177, iron, 8);
  function point(t) {
    return [0, h + 0.271 + t * (1.144 - t * 1.061), -reach * t];
  }
  for (let j = 0; j < 7; j++)
    p.tube(point(j / 7), point((j + 1) / 7), 0.132 - j * 0.0084, verde, 8, 0.132 - (j + 1) * 0.0084, false);
  const center = -1.84 - w * 0.5;
  const b = h - 0.612;
  p.box(0, b, center, 0.176, 1.379, w, jade);
  p.box(-0.101, b, center, 0.069, 1.335, w - 0.069, script);
  p.box(-0.16, b, center, 0.074, 1.24, w - 0.167, signal);
  for (const sign of [-1, 1]) {
    const z = center + sign * w * 0.33;
    p.beam([0, b + 0.284, z], point(-z / reach), 0.092, 0.097, nickel);
    p.box(0.094, b, z, 0.083, 1.145, 0.119, pewter);
  }
  p.box(0.108, b + 0.267, center, 0.101, 0.106, w - 0.489, iron);
  p.box(0.108, b - 0.227, center, 0.101, 0.106, w - 0.489, iron);
  cast(p, -0.216, b + 0.008, center, text, 0.631, script, {
    width: w - 0.819,
    spacing: 0.035,
    resolution: 3,
    depth: 0,
    weight: 530,
  });
  p.tube(point(1), [0, h + 0.34, -reach - 0.097], 0.085, etch, 8);
}

// Stretched canvas hung between two bolted crossarms. Both faces are
// lettered so the reverse chase camera sees the design the right way.
export function standard(p, kind) {
  const colors = ['293833', 'e99794', 'dea348', '8bb9ab'];
  const letters = kind === 0 ? script : paint('33251e', STUCCO, 0.68, 0.09);
  const contrast = kind === 0 ? paint('efa2af', STUCCO, 0.65, 0.1) : script;
  const canvas = paint(colors[kind], STUCCO, 0.81, 0.12, 0, 0.037);
  const height = 2.584,
    width = 1.058;
  const centre = width * 0.5 + 0.225;
  const h = 4.519;
  p.box(0, h, centre, 0.076, height, width, canvas);
  for (const sign of [-1, 1]) {
    const y = h + sign * (height * 0.5 + 0.027);
    p.tube([0, y, -0.15], [0, y, width + 0.316], 0.041, iron, 6);
    p.box(0, y, 0.118, 0.274, 0.16, 0.171, pewter);
    p.tube([0, y, width + 0.311], [0, y, width + 0.402], 0.063, brass, 7);
    const q = p.pivot(0, h, centre, sign > 0 ? 0 : Math.PI);
    q.box(-0.045, 0.989, 0, 0.032, 0.326, width + 0.011, contrast);
    q.box(-0.045, -0.988, 0, 0.032, 0.081, width + 0.004, letters);
    cast(q, -0.067, 0.326, 0, '77', 0.524, letters, {
      width: 0.84,
      spacing: 0.004,
      resolution: 1,
      depth: 0,
      weight: 850,
    });
    relief(q, -0.072, -0.433, 0, 0.874, letters, 0.013);
  }
}
