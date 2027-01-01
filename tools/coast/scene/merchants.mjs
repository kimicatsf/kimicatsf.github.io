// The climb behind the waterfront. The loading docks and cornices are
// level while the land drops 12 metres between the garage and hall.
import { paint, glow, BRICK, STEEL, TIN, STUCCO, CONCRETE, SIDING } from './kit.mjs';
import { frames, nickel, interior, windowWall, dusk } from './masonry.mjs';
import {
  algae,
  blue,
  canopy,
  cabinet,
  charcoal,
  copper,
  coral,
  cream,
  eaves,
  gabled,
  granite,
  oak,
  sash,
  shop,
  vents,
  white,
  ochre,
} from './storefront.mjs';
import { printed } from './press.mjs';
import { site } from './promenade.mjs';
import { cast } from './letters.mjs';
import { TAU } from '../../../coast/core/math.mjs';

const clay = paint('925344', BRICK, 0.79, 0.681);
const marine = paint('416467', SIDING, 0.756, 0.556);
const tan = paint('b98b6f', CONCRETE, 0.679, 0.513);
const silver = paint('939698', TIN, 0.39, 0.36, 0.49);
const pipe = paint('625d50', STEEL, 0.4, 0.45, 0.581);
const paper = glow('fff1cd', 1.635);
const band = paint('57453a', BRICK, 0.795, 0.418);
const plum = paint('783c40', STEEL, 0.471, 0.411, 0.29);

function steps(p, w, y, count, x = -0.62, reach = 0.32, trim = granite) {
  p.box(x * 0.5, y - 1.776, 0, -x + 0.018, 3.549, w, band);
  for (let k = 0; k < count; k++)
    p.box(x - reach * (k + 0.5), y - 0.174 * k - 0.41, 0, reach + 0.017, 0.82, w, trim);
}
function landing(p, q, w, c, span = 4.6) {
  p.box(-0.141, 0, 0, 0.462, 0.329, w, c);
  p.box(-0.181, 0.908, -w * 0.5, 0.291, 1.926, 0.328, c);
  p.box(-0.181, 0.908, w * 0.5, 0.291, 1.926, 0.328, c);
  const top = 2.356;
  for (let j = -1; j <= 1; j++) {
    const side = j * w * 0.406;
    p.beam([-0.084, top + 0.671, side], [-span, top, side], 0.073, 0.077, pipe);
    q.box(-span, top * 0.497, side, 0.08, top, 0.077, charcoal);
  }
  p.box(-span * 0.5, top, 0, span + 0.241, 0.126, w + 0.07, c);
}
function signPost(p, x, y, z, w, name) {
  const bracket = charcoal;
  const hook = p.pivot(x, y, z);
  hook.box(-w * 0.608, 0, 0, w * 1.298, 0.123, 0.107, bracket);
  hook.beam([-0.033, -0.827, 0], [-0.911, 0, 0], 0.112, 0.122, bracket);
  hook.box(-0.113, -0.366, 0, 0.245, 1.157, 0.202, bracket);
  for (const side of [-1, 1]) {
    hook.box(-w * (0.651 + 0.32 * side), -0.237, 0, 0.085, 0.452, 0.095, pipe);
    const m = hook.pivot(-w * 0.651, -w * 0.5 - 0.362, 0, -side * TAU * 0.25);
    cabinet(m, -0.044, 0, 0, w, name, { rough: 0.614, back: bracket, rim: 0.072, depth: 0.114 });
  }
}
function drains(q, z, y, w = 0) {
  q.tube([-0.417, 0, z], [-0.417, y, z], 0.082, pipe, 7, 0.082, false);
  for (let h = 1.61; h < y; h += 3.41) q.box(-0.189, h, z, 0.651 + w, 0.063, 0.208, nickel);
}
function workshop(p, q) {
  const w = 19.712;
  p.box(8.293, 1.996, 0, 16.61, 7.526, w, cream);
  p.box(8.313, 5.782, 0, 17.122, 0.392, w + 0.368, plum);
  for (const side of [-1, 1]) {
    const end = p.pivot(8.331, 0, side * 9.907, -side * TAU * 0.25);
    end.box(0, 1.255, 0, 0.278, 6.182, 16.597, cream);
    end.box(-0.113, 4.914, 0, 0.117, 0.624, 16.372, plum);
    end.box(-0.106, 4.478, 0, 0.129, 0.091, 16.379, plum);
    for (let j = -1; j <= 1; j++)
      sash(end, q.pivot(8.331, 0, side * 9.907, -side * TAU * 0.25), j * 4.23, 2.088, 3.136, 1.994, granite, {
        x: -0.163,
        columns: 4,
      });
  }
  steps(p, w, 0.041, 10, -1.412);
  p.box(-0.136, 0.173, 0, 0.452, 0.423, w, granite);
  p.box(-0.091, 4.611, 0, 0.327, 0.107, w, plum);
  p.box(-0.071, 5.05, 0, 0.291, 0.633, w, plum);
  p.box(8.229, 6.185, 0, 15.731, 0.639, 19.231, eaves);
  gabled(p, 0.223, 6.41, 0, 15.952, 19.189, 1.422, silver, cream, cream);
  for (let k = -1; k <= 1; k++) {
    const z = k * 6.22;
    const aperture = k !== -1;
    p.box(-0.156, 2.168, z, 0.484, 4.329, 5.97, granite);
    if (aperture) {
      windowWall(p, -0.423, 0.048, z, 5.347, 4.167, interior(4));
      q.box(-0.48, k ? 3.684 : 3.197, z, 0.147, k ? 0.926 : 1.901, 5.467, silver);
      for (let j = 0; j < (k ? 5 : 11); j++)
        q.box(-0.564, (k ? 3.287 : 2.329) + j * 0.162, z, 0.031, 0.048, 5.453, frames);
      q.box(-0.463, k ? 3.193 : 2.202, z, 0.28, 0.114, 5.539, paper);
    } else {
      p.box(-0.36, 2.135, z, 0.224, 4.213, 5.471, marine);
      for (let j = 0; j < 11; j++) q.box(-0.476, 0.287 + j * 0.373, z, 0.08, 0.061, 5.483, algae);
      sash(p, q, z, 2.024, 5.094, 0.779, charcoal, {
        x: -0.496,
        rows: 1,
        columns: 5,
        apron: 0.073,
        sill: false,
      });
    }
    for (let sign of [-1, 1]) q.box(-0.511, 1.118, z + sign * 2.592, 0.154, 2.074, 0.174, ochre);
  }
  cast(q, -0.261, 5.072, 0, 'MOTOR WORKS', 0.375, white, { width: 8.461, depth: 0.041, weight: 760 });
  signPost(p, -0.298, 7.605, 9.212, 3.289, 'oscar');
  q.box(-0.276, 6.182, 9.232, 0.427, 2.892, 0.643, cream);
  vents(q, -0.142, 6.973, 0, 2.815, 0.643, pipe);
  for (const sign of [-1, 1]) drains(q, 7.97 * sign, 5.784);
}

// Galvanised fire escapes are drawn in silhouette right into their
// brackets. Stairs change direction on successive landings.
function escape(p, q, z, storeys) {
  for (let j = 0; j < storeys; j++) {
    const f = p.pivot(0, 5.173 + j * 3.474, z),
      d = q.pivot(0, 5.173 + j * 3.474, z);
    f.box(-0.88, 0, 0, 1.497, 0.147, 5.184, charcoal);
    f.box(-1.588, 0.984, 0, 0.094, 0.094, 5.239, charcoal);
    d.box(-1.583, 0.538, 0, 0.077, 0.071, 5.153, pipe);
    for (let k = -9; k <= 9; k++) d.box(-1.594, 0.555, k * 0.277, 0.041, 0.963, 0.042, charcoal);
    for (const side of [-1, 1]) {
      f.beam([-1.549, -0.042, side * 2.114], [-0.132, -0.824, side * 2.114], 0.097, 0.081, charcoal);
      f.box(-1.592, 0.491, side * 2.557, 0.106, 1.081, 0.081, charcoal);
      d.box(-0.884, 0.974, side * 2.557, 1.432, 0.089, 0.073, charcoal);
      d.box(-0.178, 0.485, side * 2.557, 0.106, 1.08, 0.078, charcoal);
    }
    if (j + 1 === storeys) continue;
    const a = j % 2 ? -1 : 1;
    f.beam([-1.161, 0.031, -2.224 * a], [-1.161, 3.474, 1.431 * a], 0.138, 0.291, charcoal);
    d.beam([-1.448, 1.022, -2.224 * a], [-1.448, 4.456, 1.431 * a], 0.054, 0.074, pipe);
    for (let k = 1; k <= 14; k++) {
      const t = k / 15;
      d.box(-1.141, t * 3.474, (-2.224 + 3.655 * t) * a, 0.767, 0.073, 0.259, charcoal);
      if (k % 2 === 0)
        d.box(-1.458, t * 3.474 + 0.524, (-2.224 + 3.655 * t) * a, 0.042, 1.038, 0.041, charcoal);
    }
  }
}

function loft(p, q, hotel) {
  const w = hotel ? 23.89 : 27.41;
  const len = 17.32;
  const level = hotel ? 3 : 2;
  const height = 5.036 + level * 3.474;
  const body = hotel ? paint('b99473', STUCCO, 0.758, 0.449) : clay;
  const trim = hotel ? granite : tan;
  const base = hotel ? marble : algae;
  const roof = hotel ? copper : band;
  p.box(len / 2, height * 0.5 - 1.487, 0, len, height + 2.974, w, body);
  p.box(len / 2, 2.102, 0, len + 0.197, 4.568, w + 0.127, base);
  for (const [y, b, h, m] of [
    [0.414, 0.262, 0.347, granite],
    [4.451, 0.499, 0.215, cream],
    [4.665, 0.765, 0.181, trim],
    [height - 0.312, 0.389, 0.201, trim],
    [height, 0.696, 0.324, cream],
    [height + 0.34, 0.992, 0.362, trim],
    [height + 0.553, 1.12, 0.119, white],
    [height + 0.892, 0.162, 0.522, body],
    [height + 1.236, 0.414, 0.25, roof],
  ]) {
    p.box(len * 0.5, y, 0, len + b, h, w + b, m);
  }
  const cols = hotel ? 8 : 10;
  const view = (i, j) => [12, 8, 9, 13, 10, 8, 15, 9, 14, 11][(i * 3 + j * 5) % 10];
  for (let j = 0; j < level; j++) {
    const b = 5.361 + j * 3.474;
    for (let i = 0; i < cols; i++) {
      const z = ((i + 0.5) / cols - 0.5) * w;
      const wide = hotel ? 1.83 : 1.644;
      const style = {
        glass: j === 0 || i % 3 === 2 ? interior(view(i, j)) : dusk,
        columns: 2,
        rows: hotel ? 2 : 3,
        apron: 0.129,
      };
      sash(p, q, z, b, wide, 2.397, trim, style);
      if (j === level - 1) q.box(-0.154, b + 2.546, z, 0.467, 0.182, wide + 0.394, cream);
      if (i % 2 === 0 && i > 0) {
        p.box(-0.068, b + 1.038, z - (w / cols) * 0.5, 0.198, 3.631, 0.345, body);
      }
    }
  }
  for (let i = 0; i <= cols * 2; i++)
    q.box(-0.324, height + 0.019, (i / (cols * 2) - 0.5) * w, 0.318, 0.383, 0.283, trim);
  const shopWidth = w * 0.5 - 0.644;
  const awning = hotel ? coral : blue;
  for (const side of [-1, 1]) {
    const z = side * w * 0.25;
    const floorY = side === 1 || hotel ? 0.191 : -0.725;
    const d = 0.125 + floorY;
    const glass = hotel ? (side === 1 ? 1 : 5) : side === 1 ? 0 : 6;
    shop(p, q, z, d, shopWidth, 3.272 - floorY, glass, hotel ? algae : base, {
      x: -0.145,
      bays: 7,
      door: side,
      kick: 0.611,
    });
    canopy(q, z, 3.684, shopWidth, awning, {
      alternate: hotel ? white : blue,
      depth: 1.665,
      drop: 0.638,
      stripes: 19,
      x: -0.433,
    });
    q.box(-0.173, 3.959, z, 0.297, 0.629, shopWidth, base);
    const sign = hotel ? (side > 0 ? 'LOUNGE' : 'DINING') : side > 0 ? 'BENGAL BOOKSHOP' : '';
    if (sign)
      cast(q, -0.345, 3.971, z, sign, 0.354, hotel ? plum : cream, {
        depth: 0,
        resolution: 2,
        spacing: 0.246,
        width: Math.min(shopWidth - 1, sign.length * 0.491),
      });
    const sidewall = p.pivot(0, 0, side * w * 0.5, -side * TAU * 0.25);
    const sideTrim = q.pivot(0, 0, side * w * 0.5, -side * TAU * 0.25);
    for (let j = 0; j < level; j++) {
      const y = 5.361 + j * 3.474;
      for (let i = 0; i < 5; i++) {
        const off = side * (1.984 + i * 3.347);
        if (side === 1 && !hotel && j === 0 && i < 4) continue;
        if (side === 1 && hotel && Math.abs(i - 2) < 2) continue;
        sash(sidewall, sideTrim, off, y, 1.928, 2.296, trim, { columns: 2, rows: 3 });
      }
    }
    if (side === 1) {
      if (hotel) cabinet(sidewall, -0.127, 9.744, 8.417, 5.189, 'july', { back: charcoal, lit: true });
      else printed(sidewall, -0.031, 6.98, 7.048, 7.147, 'sill', { wear: 0.512, colour: 'eae1d7' });
    }
    p.box(-0.194, 2.131, side * w * 0.486, 0.452, 4.389, 0.588, trim);
    drains(q, w * 0.488 * side, height + 0.392);
    steps(p.pivot(0, 0, z), shopWidth + 0.635, d, 10, -0.819);
  }
  if (!hotel) {
    signPost(p, -0.27, 5.693, 10.63, 2.766, 'books');
    cabinet(q, -0.47, 4.593, -6.853, 3.934, 'fetch', { back: algae, rim: 0.047 });
  } else {
    signPost(p, -0.52, 7.413, 10.239, 3.188, 'race');
    q.box(-0.446, 4.031, 0, 0.287, 1.033, 4.051, plum);
    cast(q, -0.623, 4.011, 0, 'HOTEL', 0.613, white, { depth: 0.063, width: 3.34 });
  }
  p.box(-0.167, 1.69, 0, 0.502, 5.321, 0.407, trim);
  escape(p, q, hotel ? -4.381 : 0.061, level);
  for (let k = 0; k < 3; k++) {
    const z = 2.7 * k - 7.512;
    p.box(13.078, height + 1.183, z, 3.546, 1.653, 2.283, silver);
    q.box(13.074, height + 2.048, z, 3.779, 0.196, 2.378, frames);
    vents(q, 11.263, height + 1.267, z, 1.912, 1.052);
  }
  for (let j = -1; j <= 1; j++) {
    const x = 9.14 + j * 1.037;
    p.tube([x, height + 0.903, 7.456], [x, height + 2.861, 7.456], 0.306, pipe, 9);
    p.tube([x, height + 2.742, 7.456], [x, height + 2.993, 7.456], 0.431, silver, 9);
  }
}
const marble = paint('efe0c6', CONCRETE, 0.615, 0.311);

function exchange(p, q) {
  const w = 34.442;
  p.box(9.131, 2.125, 0, 18.189, 8.314, w, marine);
  p.box(9.132, 6.352, 0, 19.444, 0.372, w + 0.361, white);
  p.box(9.187, 6.61, 0, 19.769, 0.169, w + 0.728, algae);
  p.box(-0.076, 4.754, 0, 0.211, 0.288, w, white);
  steps(p, w + 0.156, 0.117, 13, -0.828);
  for (let k = -2; k <= 2; k++) {
    const z = k * 6.832;
    const y = k > 0 ? 0.109 : k === 0 ? -0.079 : -0.547;
    shop(p, q, z, y, 5.825, 3.891 - y, [2, 3, 6, 5, 2][k + 2], swallow, { bays: 5, kick: 0.407 });
    p.box(-0.198, 2.236, z - 3.411, 0.44, 4.752, 0.771, cream);
    q.box(-0.426, 4.091, z - 3.411, 0.556, 0.371, 0.884, algae);
    sash(p, q, z, 5.031, 5.267, 0.956, cream, { apron: 0.079, columns: 6, rows: 1 });
    if (k % 2 === 0) canopy(q, z, 4.108, 5.876, ochre, { x: -0.296, depth: 2.139, stripes: 11 });
  }
  p.box(-0.198, 2.236, 17.067, 0.44, 4.752, 0.687, cream);
  for (const k of [-1, 0, 1]) {
    gabled(p, 0.184, 6.639, 11.447 * k, 17.881, 10.713, k === 0 ? 2.123 : 1.438, eaves, cream);
    if (k) vents(q, -0.091, 7.129, 11.448 * k, 2.613, 0.79);
    else cabinet(p, -0.189, 7.091, 0, 3.915, 'port', { back: oak, rim: 0.106 });
  }
  for (const side of [-1, 1]) {
    const a = p.pivot(9.076, 0, side * 17.258, -side * TAU * 0.25);
    cabinet(a, -0.053, 3.561, 0, 5.277, side > 0 ? 'sunny' : 'flowers', { back: oak, lit: true });
  }
  p.box(-0.304, 4.551, 0, 0.516, 0.98, 13.623, algae);
  cast(q, -0.587, 4.536, 0, 'FARMERS MARKET', 0.572, white, { width: 11.992, resolution: 2, spacing: 0.197 });
}
const swallow = paint('314c42', STEEL, 0.516, 0.365, 0.24);

function tea(p, q) {
  const tone = paint('dfb982', STUCCO, 0.816, 0.39);
  const w = 28.139;
  p.box(-5.64, -0.901, 0, 11.418, 1.226, 28.751, granite);
  p.box(8.448, 2.498, 0, 16.816, 8.384, w, tone);
  p.box(8.456, 6.606, 0, 17.361, 0.412, w + 0.448, cream);
  p.box(8.456, 6.965, 0, 18.346, 0.232, w + 0.947, algae);
  steps(p, w + 0.166, 0.094, 6, -2.326);
  landing(p, q, w - 0.573, copper, 3.143);
  for (let k = -2; k <= 2; k++) {
    const z = k * 5.537;
    shop(p, q, z, 0.182, 4.449, 3.922, k % 2 === 0 ? 1 : 5, plum, { bays: 4 });
    sash(p, q, z, 4.521, 3.655, 1.759, cream, { columns: 4 });
    for (const side of [-1, 1]) {
      p.box(-2.883, 1.41, z + side * 2.668, 0.167, 2.66, 0.199, plum);
      q.box(-2.881, 2.112, z + side * 2.668, 0.232, 0.391, 0.239, cream);
    }
  }
  gabled(p, 0.027, 6.974, 0, 16.729, 27.456, 1.448, copper, tone);
  cabinet(p, -0.395, 5.508, 0, 4.211, 'tao', { back: algae, rim: 0.093 });
}

export function merchants(town) {
  const plan = [
    ['Oscar service', 2024, 24.953, 22.301, workshop],
    ['Bookshop', 2054, 25.038, 19.578, loft],
    ['Market', 2094, 27.493, 16.547, exchange],
    ['Teahouse', 2137, 34.873, 13.553, tea],
    ['Bay hotel', 2343, 22.982, 9.822, loft, true],
  ];
  for (const [name, s, d, h, build, hotel] of plan) {
    const place = site(town.road, s, d, true);
    place.o[1] = h;
    build(
      place.inBatch(town.batch(name, { to: 647, smooth: true })),
      place.inBatch(town.batch(name + ' • joinery', { to: 211, cast: false, probe: false })),
      hotel,
    );
  }
}
