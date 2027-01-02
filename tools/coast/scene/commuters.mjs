// Short hood, long canopy, cargo body and a regional coach, all viewed
// from across the channel. A light paint code lets one draw carry many
// colours. The shoe of each tyre is at local Y = 0.
import { paint, glow, GLASS } from './kit.mjs';

const tint = paint(0xffffff, 20, 0.31, 0.038, 0.22);
const window = paint(0x10232d, GLASS, 0.144, 0.036, 0.11);
const rubber = paint(0x171619, 0, 0.85, 0.02);
const alloy = paint(0x9c9287, 0, 0.28, 0.1, 0.43);
const cream = paint(0xf3ede1, 0, 0.44, 0.12, 0.13);
const pine = paint(0x125f58, 0, 0.39, 0.11, 0.15);
const sunrise = paint(0xf1a044);
const tail = glow(0xff2916, 5.4),
  head = glow(0xffedd1, 16.8);
const cabs = glow(0xffcf59, 1.65);
function wheels(p, axles, width, r) {
  for (const s of [-1, 1])
    for (const x of axles) {
      const z = width / 2;
      p.tube([x, r, (z - 0.286) * s], [x, r, z * s], r, rubber, 8, r, true, 0);
      p.tube([x, r, (z - 0.009) * s], [x, r, (z + 0.01) * s], r * 0.662, alloy, 6);
    }
}
function boxLight(p, x, y, h, w, spread, side) {
  const forward = x > 0;
  for (const s of [-1, 1]) {
    p.box(x, y, s * spread, 0.094, h, w, forward ? head : tail);
    if (side)
      p.box(
        x - Math.sign(x) * 0.17,
        y,
        s * (spread + 0.5 * w - 0.061),
        0.32,
        h,
        0.118,
        forward ? head : tail,
      );
  }
}
// Horizontal slices of the shell. Give the bonnet and luggage
// compartment different heights and let the greenhouse taper inwards.
function shell(p, a, b, c) {
  const cap = Array.isArray(c) ? c : Array(6).fill(c);
  function belt([y, x0, x1, w]) {
    const k = w * 0.143;
    return [
      [x0 + k * 1.73, y, -w],
      [x1 - k * 1.86, y, -w],
      [x1 - k * 0.43, y, -w + k * 0.54],
      [x1, y, -w + k * 1.44],
      [x1, y, w - k * 1.44],
      [x1 - k * 0.43, y, w - k * 0.54],
      [x1 - k * 1.86, y, w],
      [x0 + k * 1.73, y, w],
      [x0 + k * 0.47, y, w - k * 0.53],
      [x0, y, w - k * 1.21],
      [x0, y, -w + k * 1.21],
      [x0 + k * 0.47, y, -w + k * 0.53],
    ];
  }
  const lo = belt(a),
    hi = belt(b);
  const sides = [4, 4, 1, 1, 1, 5, 5, 5, 0, 0, 0, 4];
  for (let i = 0; i < lo.length; i++) {
    const j = (i + 1) % lo.length;
    p.face([lo[i], hi[i], hi[j], lo[j]], cap[sides[i]]);
  }
  p.face(lo, cap[2]);
  p.face(hi.reverse(), cap[3]);
}
function passenger(p, wagon, taxi) {
  const a = wagon ? 1.081 : 0.913;
  const b = wagon ? 1.693 : 1.421;
  const back = wagon ? -2.382 : -2.242;
  const s = [0.197, back + 0.114, 2.164, 0.832];
  const v = [0.538, back, 2.311, 0.933];
  const shoulder = [0.741, back + 0.043, 2.243, 0.944];
  const w = [a, back + 0.095, 2.015, 0.889];
  shell(p, s, v, [tint, tint, rubber, null, tint, tint]);
  shell(p, v, shoulder, [tint, tint, null, null, tint, tint]);
  shell(p, shoulder, w, [tint, tint, null, tint, tint, tint]);
  const roof0 = [a, wagon ? -2.227 : -1.816, 1.418, 0.867];
  const roof1 = [b - 0.079, wagon ? -1.921 : -1.064, 0.51, 0.74];
  const roof2 = [b, wagon ? -1.706 : -0.872, 0.32, 0.608];
  shell(p, roof0, roof1, [window, window, null, null, window, window]);
  shell(p, roof1, roof2, tint);
  for (const side of [-1, 1]) {
    p.box(0.866, a + 0.071, side * 0.967, 0.155, 0.119, 0.242, tint);
    p.box(0.796, a + 0.067, side * 0.967, 0.033, 0.098, 0.194, rubber);
    p.box(-0.096, 0.252, side * 0.85, 2.111, 0.125, 0.101, rubber);
    for (const x of wagon ? [-1.418, -0.339] : [-0.384])
      p.beam([x, a, side * 0.886], [x - 0.068, b - 0.044, side * 0.715], 0.11, 0.067, rubber);
    p.beam(
      [roof0[1], a, side * 0.699],
      [roof1[1], roof1[0], side * 0.577],
      wagon ? 0.22 : 0.153,
      0.081,
      tint,
    );
    p.beam([roof0[2], a, side * 0.699], [roof1[2], roof1[0], side * 0.577], 0.079, 0.081, tint);
  }
  p.box(2.298, 0.507, 0, 0.081, 0.214, 0.943, rubber);
  p.box(2.334, 0.574, 0, 0.031, 0.042, 1.351, alloy);
  p.box(2.261, 0.33, 0, 0.095, 0.073, 1.306, rubber);
  p.box(2.348, 0.45, 0, 0.031, 0.155, 0.371, cream);
  p.box(back + 0.015, 0.693, 0, 0.057, 0.06, 1.124, rubber);
  p.box(back + 0.063, 0.302, 0, 0.083, 0.112, 1.491, rubber);
  if (wagon) p.box(roof1[1] - 0.042, b - 0.074, 0, 0.227, 0.057, 1.274, tint);
  p.box(back, 0.467, 0, 0.05, 0.172, 0.422, cream);
  // Lights follow the incline at the front of the car.
  for (const s of [-1, 1]) {
    p.beam([2.313, 0.643, s * 0.45], [2.239, 0.715, s * 0.821], 0.085, 0.082, head);
    p.beam([2.269, 0.655, s * 0.803], [2.106, 0.74, s * 0.928], 0.049, 0.063, cabs);
    p.beam([back + 0.016, 0.708, s * 0.423], [back + 0.064, 0.69, s * 0.841], 0.103, 0.084, tail);
    p.beam([back + 0.06, 0.68, s * 0.832], [back + 0.342, 0.687, s * 0.942], 0.115, 0.072, tail);
  }
  wheels(p, [-1.413, 1.38], 1.87, wagon ? 0.371 : 0.335);
  if (taxi) {
    p.box(-0.26, b + 0.086, 0, 0.44, 0.168, 0.936, cabs);
    p.box(-0.26, b + 0.195, 0, 0.513, 0.07, 0.974, rubber);
  }
}
function van(p) {
  const low = [0.195, -2.83, 2.699, 0.962];
  const waist = [1.139, -2.87, 2.717, 1.033];
  const top = [2.405, -2.816, 1.393, 0.98];
  shell(p, low, waist, tint);
  shell(p, waist, [1.153, -2.844, 2.207, 1.024], tint);
  shell(p, [1.153, -2.844, 2.207, 1.024], top, [tint, window, null, tint, tint, tint]);
  shell(p, top, [2.517, -2.735, 1.363, 0.928], tint);
  p.box(2.713, 0.58, 0, 0.074, 0.455, 1.32, rubber);
  for (const k of [-1, 1]) {
    const glass = [
      [0.517, 1.24, 1.029 * k],
      [1.992, 1.24, 1.029 * k],
      [1.355, 2.33, 0.987 * k],
      [0.517, 2.33, 0.987 * k],
    ];
    p.face(k > 0 ? glass : glass.reverse(), window);
    p.box(-2.83, 0.954, 0.909 * k, 0.074, 0.634, 0.123, tail);
    p.box(-2.854, 1.69, 0.428 * k, 0.066, 0.815, 0.751, window);
    p.box(1.948, 1.325, 1.115 * k, 0.14, 0.267, 0.218, rubber);
  }
  p.box(-2.839, 0.385, 0, 0.105, 0.162, 1.888, rubber);
  p.box(-2.892, 0.793, -0.406, 0.049, 0.185, 0.411, cream);
  boxLight(p, 2.726, 0.785, 0.216, 0.373, 0.811);
  wheels(p, [-1.781, 1.766], 2.06, 0.379);
}
function coach(p) {
  p.box(0, 0.887, 0, 12.12, 1.228, 2.51, cream);
  p.box(0, 1.179, 0, 12.162, 0.541, 2.541, pine);
  p.box(0, 0.813, 0, 12.147, 0.104, 2.536, sunrise);
  p.box(0, 2.238, 0, 12.117, 1.524, 2.488, window);
  p.box(0, 3.046, 0, 12.136, 0.154, 2.483, cream);
  p.box(-1.421, 3.25, 0, 6.621, 0.311, 2.226, cream);
  for (const k of [-1, 1]) {
    for (let j = 0; j < 7; j++) p.box(4.887 - j * 1.704, 2.212, 1.254 * k, 0.097, 1.49, 0.082, rubber);
    p.box(-5.71, 2.2, 1.251 * k, 0.713, 1.619, 0.116, pine);
    p.box(0.536, 3.41, 0.472 * k, 1.307, 0.054, 0.711, alloy);
  }
  p.box(-6.067, 2.311, 0, 0.094, 1.738, 2.521, pine);
  p.box(6.071, 2.741, 0, 0.081, 0.18, 1.484, cabs);
  boxLight(p, -6.04, 0.624, 0.335, 0.247, 1.037);
  boxLight(p, 6.073, 0.594, 0.204, 0.551, 0.839);
  wheels(p, [-4.571, -3.292, 3.617], 2.55, 0.513);
}
export function traffic(town) {
  const names = ['Saloon', 'Wagon', 'Cab', 'Cargo van', 'Coach'];
  for (const [id, name] of names.entries()) {
    const origin = [0, 0, -3200 - 128 * id];
    const p = town
      .batch('Golden Gate • ' + name, { cast: false, probe: false, commuters: { id, origin } })
      .pivot(...origin);
    if (id === 4) coach(p);
    else if (id === 3) van(p);
    else passenger(p, id === 1, id === 2);
  }
}
