// Fractional rigs about 10.5 m long. The shaped panels are rigged dynamically
// with two sail coordinates. The keel, cabins and spreaders stay rigid.
import { paint } from './kit.mjs';
import { egg } from './crew.mjs';
const white = paint('fff8e8'),
  ivory = paint('e9e7da'),
  steel = paint('818b92'),
  dark = paint('253137'),
  sole = paint('977758'),
  cobalt = paint('243e55'),
  jackets = [paint('d76a3f'), dark, white];
const stripe = paint('64787f', 4),
  boom = paint('323b43', 3);

function waterline(f, detail) {
  const shape = detail
    ? [
        [-5.26, 1.067, 0.495],
        [-4, 1.355, 0.712],
        [-2, 1.621, 0.948],
        [0, 1.675, 1],
        [1.87, 1.481, 0.876],
        [3.11, 1.071, 0.617],
        [4.27, 0.572, 0.353],
        [5.26, 0.049, 0.13],
      ]
    : [
        [-5.26, 1.067, 0.495],
        [-1, 1.675, 0.981],
        [2, 1.51, 0.841],
        [5.26, 0.049, 0.13],
      ];
  let prior;
  for (const [x, w, d] of shape) {
    const lift = 0.033 * (x < 0 ? -x : x);
    const ring = [
      [x - 0.304, -0.734 * d, 0.001],
      [x - 0.258, -0.35 * d, -0.689 * w],
      [x - 0.2, 0.052, -w * 0.844],
      [x - 0.091, 0.582 + lift, -0.968 * w],
      [x - 0.065, 0.725 + lift, -1.006 * w],
      [x, 0.951 + lift, -w],
      [x, 0.951 + lift, w],
      [x - 0.065, 0.725 + lift, w * 1.006],
      [x - 0.091, 0.582 + lift, 0.968 * w],
      [x - 0.2, 0.052, w * 0.844],
      [x - 0.258, -0.35 * d, 0.689 * w],
    ];
    const ink = [dark, cobalt, white, stripe, white, ivory, white, stripe, white, cobalt, dark];
    if (prior) {
      for (let j = 0; j < ring.length; j++) {
        const b = (j + 1) % ring.length;
        f.face([prior[j], prior[b], ring[b], ring[j]], ink[j]);
      }
    } else f.face(ring.slice().reverse(), ivory);
    prior = ring;
  }
  f.face(prior, white);
  if (detail) {
    f.beam([-4.947, -0.064, 0], [-4.64, -1.576, 0], 0.436, 0.132, cobalt);
    f.beam([0.478, -0.11, 0], [-0.193, -1.919, 0], 0.935, 0.297, cobalt);
  }
}
function cockpit(p, detail) {
  p.box(-2.613, 1.026, 0, 3.744, 0.127, 1.983, dark);
  p.box(0.571, 1.134, 0, 3.822, 0.357, 2.031, ivory);
  p.box(0.582, 1.247, 0, 3.242, 0.195, 2.071, dark);
  p.box(0.368, 1.347, 0, 3.721, 0.093, 2.104, white);
  for (const s of [-1, 1]) {
    const z = 1.073 * s;
    p.box(-2.999, 1.04, z, 3.151, 0.298, 0.289, ivory);
    if (!detail) continue;
    p.box(-2.999, 1.199, z, 3.116, 0.071, 0.291, sole);
    for (let j = 0; j < 4; j++) {
      const x = -0.442 + j * 0.785;
      p.box(x, 1.274, 1.051 * s, 0.166, 0.273, 0.044, white);
    }
    const posts = [
      [-5.143, 1.054],
      [-3.16, 1.434],
      [-0.084, 1.657],
      [2.404, 1.26],
      [4.24, 0.539],
      [5.121, 0.071],
    ];
    let prior;
    for (const [x, w] of posts) {
      const cap = [x, 1.537 + Math.abs(x) * 0.028, w * s];
      p.beam([x, 0.894, w * s], cap, 0.033, 0.033, steel);
      if (prior) p.beam(prior, cap, 0.026, 0.025, steel);
      prior = cap;
    }
  }
  for (let i = 0; i < (detail ? 4 : 2); i++) {
    const x = -3.873 + 0.821 * i,
      z = (i === 2 ? 1 : -1) * (0.806 + 0.086 * i);
    const c = p.pivot(x, 1.213, z);
    if (detail) {
      c.tube([0, 0, 0], [0.098, 0.529, 0], 0.147, jackets[i % 3], 6, 0.202);
      egg(c, 0.118, 0.645, -0.033, 0.117, 0.152, 0.122, sole, 6, 4);
      egg(c, 0.128, 0.746, -0.033, 0.142, 0.086, 0.159, cobalt, 6, 3);
      for (const k of [-1, 1]) {
        c.beam([0.109, 0.445, 0.18 * k], [0.269, 0.159, 0.138 * k], 0.127, 0.091, cobalt);
        c.beam([0.043, 0.033, 0.128 * k], [0.419, -0.118, 0.049 * k], 0.148, 0.193, dark);
      }
    } else c.box(0, 0.286, 0, 0.29, 0.735, 0.423, cobalt);
  }
}
function spar(p, detail) {
  const head = [0.893, 15.073, 0];
  p.beam([1.071, 1.332, 0], head, 0.138, 0.113, dark);
  p.beam([3.627, 1.093, 0], [6.624, 1.192, 0], 0.123, 0.109, steel);
  p.beam([1.058, 2.416, 0], [-3.392, 2.565, 0], 0.184, 0.14, boom);
  for (const s of [-1, 1]) {
    const a = [0.955, 6.198, s * 1.27],
      b = [0.934, 10.747, s * 0.944];
    p.beam([0.996, a[1], 0], a, 0.101, 0.077, steel);
    if (detail) {
      p.beam([0.953, b[1], 0], b, 0.096, 0.067, steel);
      p.beam([0.463, 0.965, s * 1.396], a, 0.027, 0.026, dark);
      p.beam(a, b, 0.029, 0.027, dark);
      p.beam(b, [0.922, 14.02, 0], 0.027, 0.027, dark);
    }
  }
  if (detail) {
    p.beam([-5.093, 1.107, 0], head, 0.032, 0.028, dark);
    p.beam([5.17, 1.184, 0], [0.924, 14.006, 0], 0.038, 0.032, dark);
  }
}
function canopy(p, id, m, n) {
  const cloth = paint(id === 1 ? 'fcf6e9' : 'e3e1e1', id);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < m; i++) {
      const uv = [
        [i / m, j / n],
        [(i + 1) / m, j / n],
        [(i + 1) / m, (j + 1) / n],
        [i / m, (j + 1) / n],
      ];
      // Proxy rectangle. The vertex shader handles the foot, twist and billow.
      p.face(
        uv.map(([u, v]) => [1 + (id === 1 ? -4 : 5) * u, 1.19 + v * 13.87, 0]),
        cloth,
        { uv },
      );
    }
}
export function regatta(town) {
  for (const detail of [true, false]) {
    const origin = [detail ? 80 : 120, 0, 0];
    const p = town
      .batch(detail ? 'Cityfront fleet' : 'Outer fleet', {
        cast: false,
        water: true,
        probe: false,
        smooth: true,
        ambient: 0.758,
        sail: { origin, detail },
      })
      .pivot(...origin);
    waterline(p, detail);
    cockpit(p, detail);
    spar(p, detail);
    canopy(p, 1, detail ? 8 : 3, detail ? 9 : 4);
    canopy(p, 2, detail ? 12 : 4, detail ? 10 : 5);
  }
}
