// Pop-up produce stalls, small tables and fabric sunshades at the quay.
import { paint, glow, tint, STEEL, STUCCO, SIDING } from './kit.mjs';
import {
  cabinet,
  white,
  ochre,
  coral,
  blue,
  leaf,
  algae,
  oak,
  cream,
  charcoal,
  granite,
} from './storefront.mjs';
import { site } from './promenade.mjs';
import { TAU, randomStream } from '../../../coast/core/math.mjs';
import { cast } from './letters.mjs';

const pine = paint('bb8e5f', SIDING, 0.748, 0.416);
const tube = paint('7c8179', STEEL, 0.345, 0.277, 0.572);
const bulbs = glow('ffdda9', 2.55);
const butter = paint('efda91', STUCCO, 0.798, 0.298);
const render = paint('943936', STUCCO, 0.721, 0.371);
const tar = paint('363631', STUCCO, 0.861, 0.25);
const melon = paint('597941', STUCCO, 0.747, 0.17);
const shade = tint(white, 0.715);

function tent(p, tone, accent = white) {
  const peak = 3.64,
    h = 2.443,
    r = 1.867;
  for (let j = 0; j < 4; j++) {
    const t = p.pivot(0, 0, 0, TAU * 0.25 * j);
    const edge = tint(tone, 0.852);
    t.face(
      [
        [-r, h, -r],
        [-r, h, r],
        [0, peak, 0],
      ],
      tone,
    );
    t.face(
      [
        [-r, h, -r],
        [0, peak, 0],
        [-r, h, r],
      ],
      edge,
    );
    t.box(-r, h - 0.153, 0, 0.037, 0.344, r * 2, accent);
    t.box(-r, h - 0.327, 0, 0.053, 0.023, r * 2, edge);
    t.box(-1.74, 1.221, -1.74, 0.059, 2.564, 0.059, tube);
    t.box(-1.737, 0.112, -1.739, 0.234, 0.324, 0.265, granite);
    t.beam([-1.74, 1.812, -1.74], [-1.74, 2.442, -1.082], 0.053, 0.063, tube);
    t.beam([-1.74, 1.812, 1.74], [-1.74, 2.442, 1.082], 0.053, 0.063, tube);
  }
  p.box(0, 3.629, 0, 0.144, 0.081, 0.144, tone);
}
function stall(p, variant) {
  const colours = [ochre, coral, leaf, blue];
  const logo = ['sunny', 'flowers', 'sardines', 'port'];
  const colour = colours[variant];
  const shade = variant % 2 ? colour : white;
  const cloth = variant % 2 ? white : tint(colour, 0.63);
  tent(p, shade, colour);
  // Leave the sides open. Back wall stops at counter height.
  p.box(1.721, 0.749, 0, 0.071, 1.514, 3.472, cloth);
  p.box(1.384, 0.492, 0, 0.631, 0.948, 3.13, oak);
  p.box(1.392, 0.998, 0, 0.769, 0.078, 3.184, pine);
  p.box(-1.059, 0.529, 0, 0.818, 0.834, 3.038, cloth);
  p.box(-1.114, 0.961, 0, 1.046, 0.121, 3.129, white);
  p.box(-1.471, 0.246, 0, 0.01, 0.038, 3.071, colour);
  p.box(-1.471, 0.338, 0, 0.01, 0.039, 3.071, colour);
  for (const side of [-1, 1]) {
    p.box(0.268, 1.149, side * 1.72, 0.54, 2.254, 0.056, cloth);
    p.box(-1.672, 1.786, side * 1.591, 0.112, 0.834, 0.123, oak);
  }
  // A short open string of incandescent bulbs over the table.
  p.beam([-1.718, 2.189, -1.739], [-1.718, 2.079, 0], 0.024, 0.024, tar);
  p.beam([-1.718, 2.079, 0], [-1.718, 2.189, 1.739], 0.024, 0.024, tar);
  for (let j = -3; j <= 3; j++) {
    const y = 2.039 + Math.abs(j) * 0.03;
    p.box(-1.722, y + 0.023, 0.459 * j, 0.041, 0.086, 0.043, tar);
    p.tube([-1.722, y - 0.082, 0.459 * j], [-1.722, y + 0.006, 0.459 * j], 0.049, bulbs, 6, 0.041);
  }
  cabinet(p, -1.472, 0.645, 0, [0.664, 1.032, 1.177, 1.123][variant], logo[variant], {
    back: pine,
    rim: 0.031,
    depth: 0.039,
    glow: 0.062,
  });
}
function crate(p) {
  p.box(0, 0.095, 0, 0.728, 0.189, 0.641, oak);
  for (let j = 0; j < 2; j++) {
    const h = 0.083 + j * 0.132;
    for (const sign of [-1, 1]) {
      p.box(0.367 * sign, h, 0, 0.051, 0.096, 0.671, pine);
      p.box(0, h, 0.328 * sign, 0.769, 0.094, 0.039, pine);
    }
  }
}
function fruit(p, x, y, z, r, c) {
  const point = [x, y - r * 0.893, z];
  const seam = [x, y + r * 0.143, z];
  p.tube(point, seam, r * 0.415, c, 5, r, false);
  p.tube(seam, [x, y + r * 0.841, z], r, c, 5, r * 0.514, true);
}
const foods = ['fab72f', 'a33f26', '6e9a3d', 'ea6817', 'dec157', 'a62319'].map((t) =>
  paint(t, 0, 0.428, 0.042),
);
function fruitSet(p) {
  const rng = randomStream(73);
  for (let t = 0; t < 4; t++) {
    const a = p.pivot(-1.116, 1.036, (t - 1.5) * 0.738, 0, 0.137);
    crate(a);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 3; j++) {
        const x = (i - 1.5) * 0.16,
          z = (j - 1) * 0.181;
        const col = t === 2 && rng() < 0.4 ? foods[4] : foods[t];
        fruit(a, x, 0.228 + 0.071 * rng(), z, 0.095 + 0.019 * rng(), col);
      }
    const b = p.pivot(1.367, 1.049, (t - 1.5) * 0.716);
    crate(b);
    b.box(0, 0.293, 0, 0.614, 0.203, 0.581, t % 2 ? render : melon);
    if (t % 2 === 0) crate(b.pivot(0, 0.306, 0));
  }
}
function flowers(p) {
  const rng = randomStream(427);
  for (let k = 0; k < 6; k++) {
    const q = p.pivot(-1.087, 1.033, (k - 2.5) * 0.483);
    q.tube([0, 0, 0], [0, 0.34, 0], 0.127, tube, 7, 0.194);
    q.tube([0, 0.33, 0], [0, 0.353, 0], 0.201, pine, 7);
    const head = [coral, white, butter, ochre, render, white][k];
    for (let i = 0; i < 7; i++) {
      const a = (TAU * i) / 7;
      const b = i === 0 ? 0 : 0.192 + 0.08 * rng();
      const end = [Math.cos(a) * b, 0.657 - 0.17 * rng() + (i === 0 ? 0.258 : 0), Math.sin(a) * b];
      q.beam([0, 0.21, 0], end, 0.039, 0.072, melon);
      fruit(q, ...end, 0.123, head);
    }
  }
  for (let j = -2; j <= 2; j++) {
    const q = p.pivot(1.261, 1.041, j * 0.558);
    q.tube([0, 0, 0], [0, 0.534, 0], 0.166, algae, 6, 0.152);
    q.tube([0, 0.482, 0], [0, 0.581, 0], 0.165, algae, 6, 0.053);
    q.tube([0, 0.577, 0], [0, 0.741, 0], 0.065, algae, 6);
    q.tube([0, 0.128, 0], [0, 0.357, 0], 0.168, j % 2 ? white : brass, 6);
  }
}
const brass = tint(ochre, 0.83);

function counter(p) {
  for (let j = 0; j < 4; j++) {
    const q = p.pivot(-1.124, 1.026, (j - 1.5) * 0.739);
    crate(q);
    for (let k = 0; k < 3; k++)
      for (let l = 0; l < 2; l++) {
        const x = (l - 0.5) * 0.317,
          z = (k - 1) * 0.198;
        q.box(x, 0.297, z, 0.288, 0.15, 0.167, k % 2 ? coral : blue);
        q.box(x, 0.369, z, 0.292, 0.027, 0.169, white);
      }
    const r = p.pivot(1.373, 1.052, (j - 1.5) * 0.726);
    crate(r);
    r.box(0, 0.412, 0, 0.488, 0.441, 0.591, butter);
  }
}

function board(p) {
  p.beam([-0.291, 0.001, 0], [-0.062, 1.132, 0], 0.067, 0.811, oak);
  p.beam([0.246, 0.003, 0], [-0.027, 1.113, 0], 0.064, 0.754, pine);
  const q = p.pivot(-0.261, 0.572, 0, 0, -0.2);
  q.box(0.04, 0, 0, 0.071, 0.916, 0.684, tar);
  cast(q, -0.002, 0.247, 0, 'FRESH', 0.119, white, { width: 0.563, depth: 0, resolution: 1 });
  q.box(-0.009, 0.121, 0, 0.02, 0.011, 0.512, ochre);
  for (let k = 0; k < 4; k++) q.box(-0.009, 0.038 - 0.092 * k, 0, 0.02, 0.024, k % 2 ? 0.357 : 0.513, cream);
}

function parasol(p) {
  const r = 1.622,
    y = 1.938,
    h = 2.493;
  p.tube([0, 0, 0], [0, h, 0], 0.042, white, 7);
  p.tube([0, -0.11, 0], [0, 0.118, 0], 0.392, granite, 8, 0.294);
  for (let i = 0; i < 12; i++) {
    const pts = [i, i + 1].map((j) => [r * Math.cos((TAU * j) / 12), y, r * Math.sin((TAU * j) / 12)]);
    const [a, b] = pts,
      center = [0, h, 0];
    const mat = i % 2 === 0 ? white : coral;
    p.face([b, a, center], mat);
    p.face([a, b, center], tint(mat, 0.56));
    p.beam(center, b, 0.025, 0.035, shade);
    const [c, d] = pts.map(([x, , z]) => [x, y - 0.19, z]);
    p.face([b, d, c, a], mat);
  }
  p.tube([0, 0.706, 0], [0, 0.771, 0], 0.621, oak, 12);
  p.tube([0, 0.762, 0], [0, 0.826, 0], 0.657, cream, 12);
  p.tube([0, 2.417, 0], [0, 2.612, 0], 0.097, cream, 8, 0.041);
  for (let i = 0; i < 3; i++) {
    const f = p.pivot(0, 0, 0, (TAU * i) / 3);
    f.tube([0.974, -0.083, 0], [0.974, 0.436, 0], 0.074, charcoal, 7);
    f.tube([0.974, 0.415, 0], [0.974, 0.482, 0], 0.24, oak, 8);
    f.tube([0.974, -0.036, 0], [0.974, 0.058, 0], 0.186, algae, 7);
    f.box(1.191, 0.667, 0, 0.061, 0.402, 0.344, coral);
    f.tube([0.344, 0.829, 0.081], [0.344, 0.982, 0.081], 0.063, white, 8, 0.082);
  }
}
function lanternString(q, stations, c) {
  for (let k = 0; k < stations.length; k++) {
    const p = stations[k];
    const top = p.pos(0, 4.175, 0);
    q.tube(p.pos(0, -0.189, 0), p.pos(0, 4.306, 0), 0.068, algae, 7, 0.061);
    q.box(...p.pos(0, 4.276, 0), 0.179, 0.118, 0.169, c);
    if (k === 0) continue;
    const low = stations[k - 1].pos(0, 4.175, 0);
    let prev = low;
    const n = Math.round(Math.hypot(top[0] - low[0], top[2] - low[2]) / 0.91);
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const point = top.map((v, j) => v * t + (1 - t) * low[j]);
      point[1] -= 2.578 * t * (1 - t);
      q.beam(prev, point, 0.019, 0.019, tar);
      if (i < n) {
        const [x, y, z] = point;
        q.box(x, y - 0.064, z, 0.047, 0.154, 0.047, tar);
        q.tube([x, y - 0.281, z], [x, y - 0.141, z], 0.076, i % 3 === 1 ? white : bulbs, 6, 0.057);
      }
      prev = point;
    }
  }
}
export function marketPlan(road) {
  const groups = [[], [], [], []],
    cards = [],
    cafe = [];
  function row(a, count, d, stride, seed) {
    for (let i = 0; i < count; i++) {
      const s = a + i * stride;
      groups[(i + seed) % 4].push(site(road, s, d, true, true));
      if (i % 3 === 0) cards.push(site(road, s - 0.991, d - Math.sign(d) * 2.357, true, true));
    }
  }
  row(2080, 7, 19.138, 4.488, 0);
  row(2116, 4, 18.681, 4.289, 2);
  row(2161, 4, 17.998, 4.15, 3);
  row(2053, 4, -18.416, 4.417, 0);
  row(2284, 3, -18.631, 4.573, 3);
  for (const [s, d, n] of [
    [2002, -16.969, 4],
    [2123, -20.078, 6],
    [2223, -18.584, 7],
    [2126, 23.172, 4],
    [2304, 17.651, 3],
  ]) {
    for (let j = 0; j < n; j++) cafe.push(site(road, s + j * 4.271, d, true, true).pivot(0, 0, 0, 0.371 * j));
  }
  return { groups, cards, cafe };
}
export function stalls(town) {
  const { road } = town;
  const { groups, cards, cafe } = marketPlan(road);
  for (const [k, stations] of groups.entries()) stall(town.repeat('Stall ' + k, stations, { to: 261 }), k);
  fruitSet(town.repeat('Fruit and produce', groups[0], { to: 72, probe: false, cast: false }));
  flowers(town.repeat('Bottles and cut flowers', groups[1], { to: 98, probe: false, cast: false }));
  counter(town.repeat('Fishmonger', [...groups[2], ...groups[3]], { to: 78, probe: false, cast: false }));
  board(town.repeat('Chalk menus', cards, { to: 81, probe: false, cast: false }));
  parasol(town.repeat('Bay dining', cafe, { to: 243, probe: true }));
  const railing = town.batch('Festoon lamps', { to: 193, probe: false, cast: false });
  for (const [s, d, n] of [
    [2076.6, 16.264, 6],
    [2120.4, -16.717, 4],
    [2220.8, -16.423, 5],
  ]) {
    lanternString(
      railing,
      Array.from({ length: n }, (_, i) => site(road, s + i * 8.121, d)),
      ochre,
    );
  }
}
