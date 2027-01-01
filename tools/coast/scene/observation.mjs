// A working observation wheel. The two rims rotate around the same
// axle. Only one capsule is exported and the viewer instances the rest.
import { RIM, COUNT } from '../../../coast/world/wheel.mjs';
import { TAU } from '../../../coast/core/math.mjs';
import { paint, glow, GLASS, STEEL, TIN, TILE, CONCRETE, SIDING } from './kit.mjs';
import { relief, cast } from './letters.mjs';
import { radialStone } from './masonry.mjs';

const porcelain = paint('efece3', STEEL, 0.338, 0.155, 0.11),
  shell = paint('fcf8f2', STEEL, 0.32, 0.146, 0.096, 0.091);
const steel = paint('bdb8b0', STEEL, 0.45, 0.293, 0.49);
const web = paint('adaeaa', STEEL, 0.43, 0.24, 0.45);
const pine = paint('244141', STEEL, 0.33, 0.253, 0.4),
  enamel = paint('1f3438', STEEL, 0.45, 0.29, 0.39);
const glass = paint('17232c', GLASS, 0.173, 0.103, 0.19);
const vermilion = paint('ad3837', STEEL, 0.34, 0.166, 0.32);
const lamp = glow('fff1cc', 2.53),
  blue = glow('abe8dc', 1.395),
  ruby = glow('ff9488', 1.48);
const dock = paint('827465', TILE, 0.7, 0.64),
  stone = paint('a9a197', CONCRETE, 0.81, 0.5);
const beam = paint('463f35', SIDING, 0.84, 0.48),
  pinewood = paint('745847', SIDING, 0.67, 0.5);
const end = paint('183337', TIN, 0.48, 0.42);
const drink = paint('f0b650', STEEL, 0.381, 0.236, 0.37),
  pink = paint('efa2af', STEEL, 0.4, 0.23, 0.28);

export const STAR = { s: 2190, d: -43, y: 11.4, yaw: -0.626, height: 24.49 };
export function starBase(road) {
  const { s, d, y, yaw } = STAR;
  const f = road.at(s, d);
  return [f.px, y, f.pz, Math.atan2(f.fz, f.fx) + yaw];
}

function capsule(p) {
  // Bowed glazing, door gaskets, upper and lower fairings.
  const sections = [
    [-2.491, 0.707, 0.68, steel],
    [-2.336, 0.908, 0.804, porcelain],
    [-2.146, 0.96, 0.852, porcelain],
    [-2.091, 0.966, 0.863, lamp],
    [-1.744, 1.013, 0.885, glass],
    [-1.644, 1.024, 0.888, vermilion],
    [-1.188, 1.048, 0.904, glass],
    [-0.759, 1.007, 0.896, glass],
    [-0.381, 0.962, 0.866, glass],
    [-0.321, 0.949, 0.858, lamp],
    [-0.192, 0.926, 0.821, porcelain],
    [-0.018, 0.78, 0.736, porcelain],
    [0.061, 0.62, 0.608, steel],
  ];
  function ring([h, x, z]) {
    return [
      [x, h, -z * 0.782],
      [x, h, z * 0.782],
      [x * 0.807, h, z],
      [-x * 0.807, h, z],
      [-x, h, z * 0.782],
      [-x, h, -z * 0.782],
      [-x * 0.807, h, -z],
      [x * 0.807, h, -z],
    ];
  }
  let first = ring(sections[0]);
  p.face(first, steel);
  for (let i = 1; i < sections.length; i++) {
    const second = ring(sections[i]);
    const mat = sections[i][3];
    for (let j = 0; j < 8; j++) {
      const k = (j + 1) % 8;
      p.face([first[j], second[j], second[k], first[k]], j % 2 ? porcelain : mat);
    }
    first = second;
  }
  p.face(first.slice().reverse(), porcelain);
  for (const sign of [-1, 1]) {
    p.box(0, -1.256, sign * 0.906, 0.066, 1.882, 0.061, steel);
    p.box(0, -1.425, 0.948 * sign, 0.253, 0.053, 0.052, pine);
    p.box(0, -0.052, sign * 0.393, 0.764, 0.128, 0.338, porcelain);
    p.box(0.837 * sign, -0.085, 0, 0.483, 0.199, 0.472, web);
    for (const side of [-1, 1]) {
      p.beam(
        [sign * 0.815, -2.173, side * 0.707],
        [sign * 0.959, -1.2, side * 0.778],
        0.076,
        0.145,
        porcelain,
      );
      p.beam(
        [sign * 0.959, -1.2, side * 0.778],
        [sign * 0.843, -0.275, side * 0.736],
        0.076,
        0.145,
        porcelain,
      );
    }
  }
  p.tube([-1.358, 0, 0], [1.358, 0, 0], 0.099, web, 7);
}
function wheel(r, fine) {
  const point = (index, radius, x) => {
    const a = (TAU * index) / COUNT;
    return [x, radius * Math.cos(a), radius * Math.sin(a)];
  };
  for (const sign of [-1, 1]) {
    const z = 1.316 * sign;
    const near = 1.586 * sign;
    const strip = 1.759 * sign;
    const hub = 1.089 * sign;
    const strut = (j, k, r0, r1, w, h, paint, p = r, a = z, b = a) =>
      p.beam(point(j, r0, a), point(k, r1, b), h, w, paint);
    for (let j = 0; j < COUNT; j++) {
      // Two braced concentric rings with lights on the outward face.
      const light = j % 9 < 3 ? ruby : j % 9 < 6 ? lamp : blue;
      strut(j, j + 1, RIM, RIM, 0.18, 0.207, porcelain);
      strut(j, j + 1, RIM - 0.777, RIM - 0.777, 0.131, 0.147, shell, r, near);
      strut(j, j + 0.5, RIM, RIM - 0.777, 0.067, 0.088, steel, fine, z, near);
      strut(j + 0.5, j + 1, RIM - 0.777, RIM, 0.067, 0.088, steel, fine, near, z);
      strut(j + 0.052, j + 0.948, RIM - 0.777, RIM - 0.777, 0.078, 0.078, light, r, 1.692 * sign);
      strut(j, j, RIM, RIM - 0.78, 0.132, 0.184, porcelain, r, z, near);
      strut(j, j, 12.41, 20.521, 0.113, 0.148, porcelain, r, near);
      strut(j, j, 0.936, 12.432, 0.157, 0.174, shell, r, hub, near);
      strut(j, j + 1, 12.41, 12.41, 0.101, 0.124, steel, r, near);
      strut(j, j + 1, 4.06, 4.06, 0.115, 0.119, porcelain, fine, sign * 1.21);
      if (j % 2 === 0) {
        strut(j, j, 1.31, 20.463, 0.07, 0.084, light, r, 1.259 * sign, strip);
        strut(j, j + 1, 4.06, 12.41, 0.059, 0.051, web, fine, sign * 1.236, near);
        strut(j, j - 1, 4.06, 12.41, 0.059, 0.051, web, fine, sign * 1.236, near);
      }
    }
    r.tube([sign * 0.691, 0, 0], [sign * 1.503, 0, 0], 2.291, porcelain, 32);
    r.tube([sign * 1.505, 0, 0], [sign * 1.613, 0, 0], 2.084, enamel, 32);
    radialStone(sign < 0 ? r : r.pivot(0, 0, 0, Math.PI), 0, 0, 1.967, 0.09, -1.7, -1.578, lamp, {
      steps: 40,
      b: TAU,
    });
  }
}

function yoke(p, fine) {
  const h = STAR.height;
  p.tube([-3.42, h, 0], [3.42, h, 0], 0.785, pine, 20);
  for (const sign of [-1, 1]) {
    const q = sign > 0 ? p.pivot(0, 0, 0, Math.PI) : p;
    const d = sign > 0 ? fine.pivot(0, 0, 0, Math.PI) : fine;
    const footX = -5.174,
      axleX = -2.605;
    for (const arm of [-1, 1]) {
      const footZ = arm * 10.916;
      q.box(footX, 0.432, footZ, 2.914, 0.869, 3.676, stone);
      q.box(footX, 0.904, footZ, 1.83, 0.165, 2.25, steel);
      q.tube([footX, 0.916, footZ], [axleX, h, 0], 0.519, porcelain, 12, 0.37);
      d.beam([footX - 0.466, 1.115, footZ], [axleX - 0.337, h, 0], 0.094, 0.092, lamp);
      const c = q.line([footX, 0.916, footZ], [axleX, h, 0]);
      for (const m of [1.23, 11.101, 17.61]) {
        const r = 0.575 - 0.006 * m;
        c.tube([m, 0, 0], [m + 0.24, 0, 0], r, steel, 10);
      }
      q.beam([footX, 0.85, footZ], [footX, 0.4, 0], 0.422, 0.37, steel);
    }
    q.beam([footX + 0.489, 5.72, -8.654], [footX + 0.489, 5.72, 8.654], 0.287, 0.35, porcelain);
    q.tube([-2.447, h, 0], [-3.373, h, 0], 1.21, steel, 24, 1.542);
    q.tube([-3.322, h, 0], [-3.501, h, 0], 1.61, shell, 30);
    q.tube([-3.48, h, 0], [-3.599, h, 0], 1.441, pine, 30);
    radialStone(q, h, 0, 1.493, 0.052, -3.567, -3.471, lamp, { b: TAU, steps: 36 });
    relief(d, -3.611, h, 0, 2.082, drink, 0.061);
  }
}

function basePier(p, d) {
  // Timber apron carried by a concrete caisson on the inshore side,
  // and driven piles supporting the far edge over the shallows.
  p.box(0, -2.517, 5.36, 31.553, 4.77, 34.541, stone);
  p.box(0, -0.298, 0, 31.87, 0.603, 45.639, dock);
  p.box(0, -0.739, 0, 31.641, 0.42, 45.408, beam);
  for (let j = -3; j <= 3; j++) {
    for (const z of [-22, -16, -10]) {
      const x = j * 4.881;
      p.tube([x, -14, z], [x, -0.93, z], 0.487, stone, 8);
      p.box(x, -1.157, z, 1.141, 0.412, 1.18, web);
    }
    p.box(j * 4.881, -0.713, -15.62, 0.747, 0.681, 14.485, beam);
  }
  for (const sign of [-1, 1]) {
    const q = sign < 0 ? d : d.pivot(0, 0, 0, Math.PI);
    for (const h of [0.11, 0.53, 1.125]) {
      q.box(0, h, -22.381, 31.17, 0.094, 0.111, h < 0.2 ? web : enamel);
      for (const side of [-1, 1]) q.box(15.581, h, side * 13.191, 0.12, 0.092, 18.408, enamel);
    }
    for (let j = -7; j <= 7; j++) q.box(2.204 * j, 0.601, -22.381, 0.148, 1.215, 0.148, enamel);
    for (let j = -9; j <= 9; j++)
      if (Math.abs(j) > 1) q.box(15.581, 0.601, 2.474 * j, 0.133, 1.215, 0.145, enamel);
  }
  // Boarding platform. At the bottom a capsule is 0.77 m off deck.
  p.box(0.003, 0.348, 0, 9.883, 0.69, 9.619, steel);
  for (const sign of [-1, 1]) {
    p.box(sign * 3.123, 0.696, 0, 3.41, 0.107, 10.621, stone);
    p.box(sign * 1.607, 0.761, 0, 0.207, 0.029, 10.41, drink);
    for (let j = 0; j < 4; j++)
      p.box(sign * (4.975 + 0.274 * j), 0.09217 * (4 - j), 0, 0.326, 0.18435 * (4 - j), 4.51, stone);
    const q = sign > 0 ? p : p.pivot(0, 0, 0, Math.PI);
    for (const z of [-4.937, 4.937]) {
      q.box(3.144, 1.423, z, 3.211, 0.071, 0.066, web);
      q.box(3.144, 1.853, z, 3.222, 0.079, 0.079, web);
      for (let i = 0; i < 7; i++) q.box(1.519 + i * 0.542, 1.301, z, 0.053, 1.133, 0.051, web);
    }
  }
}

function tickets(p, d) {
  const q = p.pivot(-10.445, 0, 7.977, -0.139),
    e = d.pivot(-10.445, 0, 7.977, -0.139);
  q.box(0, 0.491, 0, 3.215, 0.977, 4.907, pinewood);
  q.box(0, 1.921, 0, 2.94, 1.889, 4.624, glass);
  q.box(0, 1.057, 0, 3.613, 0.111, 5.265, shell);
  q.box(0, 2.711, 0, 3.527, 0.363, 5.255, pink);
  q.box(0, 2.491, 0, 3.49, 0.114, 5.217, lamp);
  q.box(0, 2.936, 0, 3.796, 0.121, 5.532, shell);
  q.box(0, 3.133, 0, 3.241, 0.375, 4.896, end);
  q.box(0, 3.328, 0, 3.411, 0.073, 5.022, blue);
  for (const side of [-1, 1]) {
    for (let j = -2; j <= 2; j++) e.box(1.514 * side, 1.708, j * 1.16, 0.11, 1.662, 0.097, porcelain);
    for (const z of [-2.369, 2.369]) e.box(1.524 * side, 1.593, z, 0.193, 3.088, 0.218, pine);
  }
  q.box(0, 3.626, 0, 0.336, 0.78, 3.644, pine);
  q.box(-0.186, 4.017, 0, 0.241, 0.094, 3.81, shell);
  cast(e, -0.186, 3.653, 0, 'TICKETS', 0.466, lamp, { width: 3.153, depth: 0.053, resolution: 2 });
  for (let j = 0; j < 3; j++) {
    const line = d.pivot(-7.863 - 2.155 * j, 0.002, -7.637);
    for (let i = 0; i < 4; i++) {
      const z = 2.04 * i;
      line.tube([0, 0, z], [0, 1.039, z], 0.069, enamel, 7);
      line.tube([0, 1.034, z], [0, 1.147, z], 0.083, drink, 8);
      if (i < 3) {
        line.beam([0, 0.934, z], [0, 0.769, z + 1.02], 0.051, 0.053, vermilion);
        line.beam([0, 0.769, z + 1.02], [0, 0.934, z + 2.04], 0.051, 0.053, vermilion);
      }
    }
  }
}

export function starWheel(town) {
  const frame = starBase(town.road);
  const platform = town.batch('Wharf', { water: true, smooth: true }).pivot(...frame);
  const rig = town.batch('Station', { to: 285, probe: false, cast: false }).pivot(...frame);
  const pivot = platform.pivot(0, STAR.height, 0);
  const ride = (role) => ({ role, center: pivot.o, axis: pivot.F });
  const rim = town
    .batch('Wheel', { water: true, ride: ride('rim'), ambient: 0.63 })
    .pivot(...frame)
    .pivot(0, STAR.height, 0);
  const detail = town
    .batch('Bracing', { to: 276, cast: false, probe: false, ride: ride('rim'), ambient: 0.57 })
    .pivot(...frame)
    .pivot(0, STAR.height, 0);
  const car = town
    .batch('Gondolas', { water: true, ride: ride('capsule'), ambient: 0.48 })
    .pivot(...frame)
    .pivot(0, STAR.height - RIM, 0);
  wheel(rim, detail);
  capsule(car);
  yoke(platform, rig);
  basePier(platform, rig);
  tickets(platform, rig);
}
