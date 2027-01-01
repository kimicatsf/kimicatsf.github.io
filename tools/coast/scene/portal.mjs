// The entrance faces the player. Its local axes are into the bore,
// up and right. All dimensions follow the same spring line as the tiles.
import { paint, glow, tint, CONCRETE, STEEL, STUCCO, RUST } from './kit.mjs';
import { cast, relief } from './letters.mjs';
import { PORTALS, RADIUS, RISE, SPRING, LIGHT_D, LIGHT_H, pitch } from '../../../coast/world/underpass.mjs';
import { TAU, randomStream, mix } from '../../../coast/core/math.mjs';
const castStone = paint(0xb5ab97, CONCRETE, 0.755, 0.87, 0, 0, 3.71);
const trim = paint(0xd3cbba, CONCRETE, 0.62, 0.76, 0, 0, 3.46);
const cut = paint(0x928578, CONCRETE, 0.671, 0.784);
const dark = paint(0x342f2b, STEEL, 0.52, 0.56, 0.24);
const moss = paint(0x766f5f, CONCRETE, 0.82, 0.916);
const bronze = paint(0x4a3b2a, STEEL, 0.417, 0.583, 0.36);
const patina = paint(0x37544c, RUST, 0.516, 0.43, 0.22);
const brass = paint(0xe6b062, STEEL, 0.321, 0.392, 0.53, 0.08);
const lamp = glow(0xffd493, 4.9);
const warm = glow(0xffcc85, 2.47);
const milk = paint(0xf6ecd6, STUCCO, 0.51, 0.31, 0, 0.082);
const black = paint(0x161c1c, STEEL, 0.48, 0.69, 0.27);
const sides = [-1, 1];
const n = 48;
function arc(x, i, r = 0) {
  const a = Math.PI * (i / n - 0.5);
  return [x, SPRING + (RISE + r) * Math.cos(a), (RADIUS + r) * Math.sin(a)];
}
function passage(f) {
  for (let i = 0; i < n; i++) {
    // Crown above the header up to the parapet.
    const a = arc(0, i, 1.994),
      b = arc(0, i + 1, 1.994);
    f.face([a, b, [0, 15.39, b[2]], [0, 15.39, a[2]]], castStone);
    f.face(
      [
        [0, 15.39, a[2]],
        [0, 15.39, b[2]],
        [2.05, 15.39, b[2]],
        [2.05, 15.39, a[2]],
      ],
      cut,
    );
  }
  for (const [inner, outer, x, back, finish] of [
    [0, 0.093, -0.173, 0.192, moss],
    [0.093, 0.266, -0.37, 0.16, cut],
    [0.266, 0.78, -0.457, 0.08, trim],
    [0.78, 0.85, -0.202, 0.076, bronze],
    [0.85, 1.28, -0.349, 0.15, castStone],
    [1.28, 1.39, -0.266, 0.164, cut],
    [1.39, 1.882, -0.291, 0.095, trim],
    [1.882, 2.01, -0.412, 0.135, cut],
  ]) {
    for (let i = 0; i < n; i++) {
      const a = arc(x, i, inner),
        b = arc(x, i + 1, inner),
        c = arc(x, i + 1, outer),
        d = arc(x, i, outer);
      const tinting = 1 - 0.019 * (Math.floor(i / 3) % 3);
      f.face([a, b, c, d], tint(finish, tinting));
      f.face([a, arc(back, i, inner), arc(back, i + 1, inner), b], cut);
      f.face([d, c, arc(back, i + 1, outer), arc(back, i, outer)], finish);
      if (i && i % 3 === 0 && outer - inner > 0.274) {
        const aa = arc(x - 0.004, i + 0.034, inner),
          bb = arc(x - 0.004, i + 0.034, outer);
        f.face([[x - 0.004, a[1], a[2]], aa, bb, [x - 0.004, d[1], d[2]]], cut);
      }
    }
    for (const sign of sides) {
      const h = SPRING + 2.46;
      f.box(
        (x + back) / 2,
        SPRING - h / 2,
        sign * (RADIUS + 0.5 * (inner + outer)),
        back - x,
        h,
        outer - inner,
        finish,
      );
    }
  }
  for (const sign of sides) {
    f.box(0.95, 1.16, sign * (RADIUS + 0.996), 1.912, 5.025, 1.982, castStone);
    f.box(0.992, 6.194, sign * 16.768, 2, 18.39, 7.19, castStone);
    f.box(-0.265, 3.526, sign * 12.217, 0.78, 0.47, 2.12, trim);
    f.box(-0.275, 1.03, sign * 12.217, 0.656, 2.179, 2.13, cut);
    f.box(-0.242, 2.19, sign * 12.217, 0.73, 0.154, 2.137, trim);
  }
  f.box(0.47, 15.47, 0, 3.214, 0.237, 41.7, trim);
  f.box(0.345, 15.71, 0, 3.61, 0.253, 42.168, cut);
  f.box(0.346, 15.875, 0, 3.744, 0.149, 42.621, moss);
  f.box(-0.141, 15.164, 0, 0.493, 0.198, 41.17, cut);
  f.box(-0.172, 15.012, 0, 0.642, 0.085, 41.47, trim);
  // Deep reveal, vertically ribbed spandrels and raised perimeter beads.
  f.box(-0.111, 14.124, 0, 0.29, 1.594, 22.77, patina);
  for (const t of [-1, 1]) {
    f.box(-0.249, 14.124 + t * 0.787, 0, 0.35, 0.107, 23.102, trim);
    f.box(-0.293, 14.124 + t * 0.631, 0, 0.115, 0.039, 22.66, brass);
    for (let i = 0; i < 14; i++) {
      const y = 14.124;
      const z = t * (7.75 + i * 0.238);
      f.box(-0.266, y, z, 0.084, 1.06, 0.118, bronze);
      f.box(-0.308, y, z, 0.061, 0.974, 0.033, patina);
    }
  }
  cast(f, -0.401, 14.127, 0, 'OSCAR  TUNNEL', 0.797, brass, {
    depth: 0.158,
    width: 14.44,
    weight: 674,
    spacing: 0.251,
  });
}

function pier(f, sign) {
  const z = 15.085 * sign;
  f.box(-0.62, 6.67, z, 1.417, 20.26, 3.765, cut);
  f.box(-1.109, 8.133, z, 0.853, 15.96, 3.44, trim);
  f.box(-1.227, 0.103, z, 1.221, 5.641, 3.94, moss);
  f.box(-1.315, 2.999, z, 1.28, 0.297, 4.1, trim);
  f.box(-1.366, 3.349, z, 0.981, 0.41, 3.737, cut);
  f.box(-1.36, 8.771, z, 0.482, 9.74, 2.367, castStone);
  for (let i = -3; i <= 3; i++) {
    f.box(-1.58, 8.764, z + i * 0.286, 0.322, 9.532, 0.189, trim);
  }
  for (const q of sides) {
    f.box(-1.43, 9.88, z + q * 1.621, 0.53, 12.76, 0.14, cut);
    f.box(-1.49, 10.28, z + q * 1.36, 0.65, 13.09, 0.157, trim);
  }
  for (let i = 0; i < 3; i++) {
    f.box(-0.177, 16.21 + i * 0.35, z, 3.73 - i * 0.21, 0.353, 4.56 - i * 0.31, i % 2 ? cut : trim);
  }
  f.box(-0.017, 17.381, z, 3.21, 0.24, 3.737, patina);
  f.box(-1.711, 14.48, z, 0.688, 2.974, 2.881, trim);
  f.box(-1.91, 14.48, z, 0.465, 2.67, 2.624, bronze);
  f.tube([-2.24, 14.514, z], [-2.092, 14.514, z], 1.246, brass, 48);
  f.tube([-2.274, 14.514, z], [-2.21, 14.514, z], 1.177, patina, 48);
  relief(f, -2.362, 14.514, z, 1.91, brass, 0.117);
  lantern(f, -1.91, 7.99, z);
  for (const [r, depth, l, h, side] of [
    [18.66, 0.54, 4.57, 14.41, -1],
    [20.74, 0.78, 1.208, 13.606, -1],
  ]) {
    f.box(side * 0.28, 6.64, r * sign, depth, h, l, castStone);
  }
  for (let j = 0; j < 5; j++) {
    f.box(-0.66, 9.53, (17.426 + j * 0.496) * sign, 0.308, 11.13, 0.174, trim);
  }
}
function lantern(f, x, y, z) {
  f.box(x + 0.074, y, z, 0.381, 6.72, 0.895, bronze);
  for (const q of [-1, 1]) {
    f.box(x - 0.206, y, z + q * 0.472, 0.651, 6.082, 0.117, brass);
    f.box(x - 0.224, y + q * 3.053, z, 0.72, 0.16, 1.127, patina);
    f.box(x - 0.281, y + q * 3.361, z, 0.568, 0.512, 0.881, bronze);
    f.box(x - 0.378, y + q * 3.678, z, 0.437, 0.239, 0.531, brass);
  }
  f.box(x - 0.313, y, z, 0.324, 6, 0.828, lamp);
  for (let j = -2; j <= 2; j++) {
    f.box(x - 0.484, y, z + j * 0.171, 0.082, 5.982, 0.046, bronze);
  }
  for (let j = -3; j <= 3; j++) {
    f.box(x - 0.49, y + j * 0.794, z, 0.08, 0.061, 0.952, patina);
  }
}
function wing(f, sign) {
  const start = 20.321 * sign;
  const edge = f.pivot(0.81, 0, start, sign * -0.492);
  const length = 27;
  // A sloping wall disappears into grade. Use the same section for
  // each buttress so their caps meet the sloping coping continuously.
  function wall(x) {
    return mix(13.47, 1.94, Math.min(1, -x / length));
  }
  for (let i = 0; i < 6; i++) {
    const a = (-(i + 1) * length) / 6,
      b = (-i * length) / 6;
    const t = 1.21 * sign;
    const front = [
      [a, -5, 0],
      [a, wall(a), 0],
      [b, wall(b), 0],
      [b, -5, 0],
    ];
    const back = front.map(([x, y]) => [x, y, t]);
    edge.face(sign === 1 ? front : front.slice().reverse(), i % 2 ? castStone : tint(castStone, 0.961));
    edge.face(sign === 1 ? back.slice().reverse() : back, moss);
    edge.beam([a, wall(a) + 0.055, t * 0.5], [b, wall(b) + 0.055, t * 0.5], 0.356, 1.76, trim);
    edge.beam([a, wall(a) - 0.318, t * 0.5], [b, wall(b) - 0.318, t * 0.5], 0.268, 1.469, cut);
    edge.box(a, (wall(a) - 4) * 0.5, -0.132 * sign, 0.558, wall(a) + 4, 0.526, cut);
    edge.box(a, wall(a) + 0.06, 0.558 * sign, 0.728, 0.563, 2.065, trim);
  }
}
function portal(town, exit) {
  const s = PORTALS[exit ? 1 : 0];
  const f = town
    .station(town.batch(exit ? 'West portal' : 'Oscar Tunnel', { water: true, smooth: true }), s, 0)
    .pivot(0, 0, 0, exit ? Math.PI : 0);
  passage(f);
  for (const sign of sides) {
    pier(f, sign);
    wing(f, sign);
  }
}

const silver = paint(0x999b9b, STEEL, 0.372, 0.51, 0.36);
const fin = paint(0x828887, STEEL, 0.337, 0.32, 0.28);
const red = paint(0xbe3e2f, STEEL, 0.45, 0.416, 0.21, 0.09);
const aqua = glow(0x69ffc4, 4.714);
function consoleDoor(f, sign) {
  const z = (RADIUS - 0.168) * sign;
  f.box(0, 1.778, z, 0.965, 2.563, 0.337, black);
  f.box(0, 1.768, z - 0.153 * sign, 0.91, 2.456, 0.162, silver);
  f.box(0, 1.736, z - 0.238 * sign, 0.807, 2.284, 0.098, red);
  f.box(0, 2.12, z - 0.303 * sign, 0.66, 0.717, 0.041, dark);
  f.box(0.29, 1.61, z - 0.352 * sign, 0.041, 0.267, 0.106, silver);
  for (let i = 0; i < 7; i++) f.box(0, 0.826 + i * 0.042, z - 0.297 * sign, 0.618, 0.017, 0.036, dark);
  f.box(0, 2.636, z - 0.296 * sign, 0.566, 0.137, 0.044, milk);
  f.box(0, 3.128, z - 0.116 * sign, 1.245, 0.161, 0.581, bronze);
  f.box(0, 3.114, z - 0.392 * sign, 1.137, 0.105, 0.063, warm);
}
function motors(f, side) {
  const z = side * 2.89,
    y = 9.426;
  // Axial jet fan with mounting saddles, silencers and vanes.
  f.tube([-2.26, y, z], [2.26, y, z], 0.731, silver, 24, 0.731, false);
  f.tube([-2.324, y, z], [2.324, y, z], 0.635, black, 24);
  for (const q of sides) {
    f.tube([q * 2.19, y, z], [q * 2.33, y, z], 0.757, fin, 24);
    f.tube([q * 2.328, y, z], [q * 2.341, y, z], 0.679, black, 24);
    f.tube([q * 2.336, y, z], [q * 2.39, y, z], 0.182, fin, 14);
    f.tube([q * 0.761, y, z], [q * 0.882, y, z], 0.794, dark, 24);
    for (const side of sides) {
      f.beam(
        [q * 0.817, y + 0.035, z + 0.748 * side],
        [q * 0.817, y + 1.53, z + 0.994 * side],
        0.105,
        0.119,
        black,
      );
    }
    for (let k = 0; k < 7; k++) {
      const a = (TAU * k) / 7;
      const pt = (t, r, x) => [x * q, y + r * Math.cos(t), z + r * Math.sin(t)];
      f.beam(pt(a, 0.12, 2.363), pt(a + 0.26, 0.572, 2.367), 0.071, 0.13, fin, 0.37);
    }
  }
}
function lanes(f) {
  f.box(0, 8.71, 0, 0.342, 0.273, 17.524, black);
  f.box(0, 8.48, 0, 0.173, 0.127, 17.748, fin);
  for (const side of sides) {
    const z = 3.891 * side;
    f.box(0, 8.777, z, 0.285, 1.553, 1.773, fin);
    f.box(-0.168, 8.777, z, 0.14, 1.467, 1.693, black);
    f.box(-0.286, 8.862, z, 0.045, 0.884, 0.183, aqua);
    f.box(-0.29, 8.419, z, 0.059, 0.208, 0.189, aqua);
    for (const q of sides) {
      f.beam([-0.26, 8.288, z], [-0.26, 8.835, z + q * 0.516], 0.142, 0.127, aqua);
    }
    f.box(-0.31, 9.55, z, 0.46, 0.08, 1.814, dark);
  }
}
export function drawPortal(town) {
  portal(town, false);
  portal(town, true);
  const batch = town.batch('Oscar Tunnel lighting and ventilation', { to: 451, smooth: true });
  const detail = town.batch('Fixings', { to: 208, cast: false, probe: false });
  const [first, end] = PORTALS;
  const rng = randomStream(77313);
  for (let i = 0; i <= 30; i++) {
    const s = first + Math.max(0.21, Math.min(end - first - 0.21, pitch * i));
    const f = town.station(batch, s, 0, 0, false);
    const precise = town.station(detail, s, 0, 0, false);
    for (const sign of sides) {
      const z = sign * LIGHT_D;
      const l = LIGHT_H + 0.275;
      f.beam([0, l, z], [0, l + 1.26, z + 0.92 * sign], 0.166, 0.143, silver);
      f.beam([0, l, z], [0, l + 0.277, z + 1.544 * sign], 0.136, 0.137, black);
      f.box(0, l + 0.32, z + sign * 0.24, 0.257, 0.141, 0.592, dark);
      precise.box(0.106, 3.669, sign * 11.05, 0.096, 1.308, 0.273, fin);
      precise.box(-0.029, 2.906, sign * 10.962, 0.161, 0.076, 0.24, black);
      precise.box(0.169, 4.136, sign * 10.978, 0.138, 0.041, 0.544, black);
      if (i % 5 === 2) consoleDoor(f, sign);
      if (i % 3 === 0) {
        const d = sign * (sign < 0 ? town.road.frame(s).left : town.road.frame(s).right);
        f.box(0, 1.154, d + 0.142 * sign, 0.786, 0.379, 0.29, black);
        for (let j = -1; j <= 1; j++) {
          f.box(j * 0.209, 1.151, d - 0.01 * sign, 0.064, 0.188, 0.051, rng() < 0.8 ? warm : lamp);
        }
      }
    }
    if (i === 8 || i === 21) for (const sign of sides) motors(f, sign);
    if (i === 2 || i === 16 || i === 28) lanes(f);
  }
}
