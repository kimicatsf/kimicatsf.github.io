// From the hairpin we see the gardens of the same houses we passed
// on the way up. Use their footprint, elevations and paint colours.
import { profiles, parcels, bayDimensions } from './steiner.mjs';
import { colours } from './edwardian.mjs';
import { printed } from './press.mjs';
import { paint, glow, STUCCO, STEEL, GLASS } from './kit.mjs';
import { sash, vents, copper, eaves } from './storefront.mjs';
import { windowBox } from './streetGarden.mjs';
import { interior } from './masonry.mjs';

const story = { 7: 'scout', 4: 'pounce', 1: 'prize', 15: 'cave' };
export function terraces(town) {
  const walls = town.batch('Feather hunt', { to: 237, scale: false, probe: false, cast: false });
  const structure = town.batch('Back porches', { to: 214, probe: false });
  const fine = town.batch('Veranda rails', { to: 99, probe: false, cast: false });
  const pots = [[], []],
    lamps = [];
  for (const { p, s, side, style } of parcels(town.road)) {
    if (side !== 1 || s < 112 || s > 284) continue;
    const isFlat = style >= 8;
    const rear = p.pivot(isFlat ? 13.864 : 13.4, 0, 0, Math.PI);
    const sign = s > 209 && s < 245 && story[style];
    const a = rear.inBatch(structure),
      b = rear.inBatch(fine);
    const [x, y, z] = a.pos(-1.65, 0, 0);
    const ground = town.land.at(x, z) - y;
    if (isFlat) apartment(a, b, pots, style - 8, ground, sign);
    else house(a, b, pots, style, ground, sign);
    // Keep the continuous plank heights through each stencil. These
    // offsets and sizes also set the tile coordinates in world/city.
    if (sign) {
      const w = rear.inBatch(walls);
      for (const hand of pair)
        lamps.push(
          w.pivot(0, isFlat ? 10.022 : 9.313, (isFlat ? 0 : 1.547) + hand * (isFlat ? 0.976 : 1.161)),
        );
      if (isFlat)
        printed(w, -0.047, 6.94, 0, 4.76, sign, {
          rough: 0.703,
          wear: 0.482,
          colour: colours[style - 8][0],
          glow: 0,
        });
      else
        printed(w, -0.046, 6.26, 1.547, 5.68, sign, {
          rough: 0.779,
          wear: 0.516,
          colour: profiles[style][0],
          glow: 0,
        });
    }
  }
  hood(town.repeat('Gallery lamps', lamps, { to: 173, cast: false, probe: false }));
  pots.forEach((frames, i) => {
    if (frames.length)
      windowBox(town.repeat('Veranda flowers ' + i, frames, { to: 98, probe: false, cast: false }), i + 1);
  });
}

const scarlet = paint('9f5336', STUCCO, 0.71, 0.51);
const timber = paint('704032', STUCCO, 0.688, 0.374);
const dark = paint('452e25', STUCCO, 0.81, 0.418);
const wrought = paint('2f3935', STEEL, 0.44, 0.363, 0.614);
const sand = paint('c6b699', STUCCO, 0.77, 0.74);
const brass = paint('b08a56', STEEL, 0.377, 0.313, 0.59);
const glowWick = glow('ffe2a7', 1.94);
const pair = [-1, 1];

// Put the capping on the cut ends of the sloping beams. A little
// fanlight, sometimes shuttered, ventilates the attic above the tie.
function rake(p, b, style, h, f) {
  p.box(-0.197, -0.119, 0, 0.49, 0.251, 5.89, f.trim);
  p.box(-0.244, 0.047, 0, 0.54, 0.111, 6.08, f.dark);
  for (const sign of pair) {
    const e = [-0.469, -0.073, sign * 3.154],
      t = [-0.469, h + 0.089, 0];
    p.beam(e, t, 0.262, 0.167, f.trim);
    b.beam([-0.553, -0.013, sign * 3.129], [-0.553, h + 0.071, 0], 0.093, 0.061, f.colour);
    p.beam([-0.201, 0.064, sign * 2.808], [-0.201, 2.246, sign * 1.148], 0.135, 0.126, f.dark);
    p.box(-0.241, -0.34, sign * 2.611, 0.391, 0.317, 0.221, f.trim);
    b.beam([-0.152, -0.704, sign * 2.61], [-0.375, -0.164, sign * 2.61], 0.133, 0.114, f.colour);
  }
  p.box(-0.251, 2.713, 0, 0.17, 2.481, 0.131, f.trim);
  const y = 1.159;
  if (style === 4 || style === 3) {
    p.box(-0.197, y, 0, 0.227, 1.677, 1.319, f.trim);
    vents(b, -0.327, y, 0, 1.09, 1.381, f.colour);
    b.box(-0.288, y - 0.76, 0, 0.254, 0.128, 1.561, f.dark);
  } else {
    const n = style === 1 || style % 3 === 2 ? 8 : 18;
    p.tube([-0.071, y, 0], [-0.232, y, 0], 0.809, f.trim, n);
    p.tube([-0.231, y, 0], [-0.274, y, 0], 0.697, f.colour, n);
    p.tube([-0.274, y, 0], [-0.292, y, 0], 0.626, interiorBlue, n);
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 4;
      const end = (s) => [-0.312, y + Math.cos(angle) * s, Math.sin(angle) * s];
      b.beam(end(-0.63), end(0.63), 0.052, 0.049, f.trim);
    }
    b.tube([-0.31, y, 0], [-0.36, y, 0], 0.144, brass, 8);
  }
  // A narrower pitch covers the stairs. The gutter runs clear of
  // the side-wall windows and returns down the corner board.
  p.beam([-0.106, 2.316, -1.739], [-0.106, 0.038, -6.276], 0.258, 0.199, f.trim);
  b.beam([-0.221, 2.281, -1.753], [-0.221, 0.044, -6.236], 0.104, 0.071, f.dark);
  p.box(-0.133, -0.107, -4.453, 0.276, 0.214, 3.144, f.trim);
  if (style % 3 !== 0) vents(b, -0.112, 0.649, -4.035, 1.282, 0.431, f.dark);
}
const interiorBlue = paint('364854', GLASS, 0.227, 0.219, 0.13);

function lamp(b, y, z, colour = wrought) {
  b.box(-0.074, y + 0.046, z, 0.121, 0.336, 0.211, colour);
  b.beam([-0.111, y + 0.159, z], [-0.527, y + 0.381, z], 0.039, 0.051, colour);
  b.beam([-0.527, y + 0.381, z], [-0.577, y + 0.234, z], 0.04, 0.043, colour);
  b.tube([-0.571, y + 0.114, z], [-0.571, y + 0.241, z], 0.231, colour, 10, 0.063);
  b.tube([-0.571, y - 0.044, z], [-0.571, y + 0.112, z], 0.094, glowWick, 9, 0.146);
  b.tube([-0.571, y - 0.048, z], [-0.571, y - 0.028, z], 0.118, brass, 9);
}

function veranda(p, b, z, level, width, start, f) {
  const x = -1.37,
    edge = width * 0.5 - 0.097;
  p.box(x * 0.5, level - 0.113, z, -x + 0.124, 0.212, width, timber);
  p.box(x, level - 0.134, z, 0.103, 0.289, width + 0.1, f.trim);
  p.box(x + 0.114, level - 0.272, z, 0.139, 0.171, width, dark);
  for (const side of pair) {
    const t = z + edge * side;
    p.box(x + 0.099, (level + 1.074 + start) * 0.5, t, 0.15, level - start + 1.074, 0.148, f.column);
    p.box(x * 0.47, level + 0.983, t, -x * 0.98, 0.131, 0.137, f.rail);
    b.box(x * 0.47, level + 0.165, t, -x * 0.93, 0.085, 0.084, f.rail);
    b.beam([x + 0.105, level - 0.83, t], [-0.611, level - 0.251, t], 0.107, 0.12, f.column);
    b.box(x + 0.097, level + 1.082, t, 0.182, 0.073, 0.182, f.trim);
    b.box(x + 0.097, level + 0.91, t, 0.183, 0.091, 0.18, f.trim);
    for (let j = 1; j <= 5; j++) b.box(-0.203 * j, level + 0.561, t, 0.06, 0.787, 0.061, f.rail);
  }
  for (let j = 1; j <= 4; j++)
    b.box(x * 0.51, level - 0.24, z + width * (j / 5 - 0.5), -x, 0.092, 0.069, dark);
  p.box(x + 0.088, level + 1.006, z, 0.18, 0.142, width - 0.067, f.rail);
  p.box(x + 0.106, level + 0.157, z, 0.091, 0.089, width - 0.139, f.rail);
  const k = Math.round(width / 0.184);
  for (let i = 1; i < k; i++) {
    const t = z + (i / k - 0.5) * (width - 0.185);
    b.box(x + 0.1, level + 0.561, t, 0.066, 0.766, 0.062, f.rail);
    if (i % 5 === 0) b.box(x + 0.099, level + 0.561, t, 0.096, 1.031, 0.096, f.trim);
  }
}

function casement(p, b, z, level, w, h, index, f, door = false) {
  const y = level + (door ? 0.049 : 0.704);
  sash(p, b, z, y, w, h, f.trim, {
    glass: interior(8 + (index % 8)),
    wood: door ? f.colour : f.dark,
    columns: w >= 3 ? 4 : w > 1.8 ? 2 : 1,
    rows: door ? 3 : 2,
    sill: !door,
    apron: door ? 0.122 : 0.147,
  });
  if (door) {
    p.box(-0.102, y + 0.197, z, 0.191, 0.373, w - 0.122, f.colour);
    b.box(-0.204, y + 1.073, z + 0.128, 0.068, 0.187, 0.059, brass);
    b.box(-0.201, y + h - 0.146, z, 0.068, 0.085, w - 0.116, f.dark);
  }
  return y;
}

function house(p, b, pots, style, ground, sign) {
  const [, trim, wood, ink, , kind] = profiles[style];
  const f = {
    trim: paint(trim, STUCCO, 0.67, 0.277),
    colour: paint(wood, STUCCO, 0.59, 0.291),
    dark: paint(ink, STUCCO, 0.61, 0.32),
    column: style % 2 ? timber : paint(trim),
    rail: style % 2 ? paint(trim) : scarlet,
  };
  const { floor, hall } = bayDimensions(style);
  const mid = floor + hall,
    up = 3.528 + 0.097 * (style % 2),
    top = mid + up;
  const gable = 1.547,
    stairs = -2.877;
  const start = ground - 0.574;
  rake(p.pivot(0, top, gable), b.pivot(0, top, gable), style, 3.88 + kind * 0.223, f);
  for (const z of [-4.35, -1.356, 4.377]) {
    p.box(-0.061, (top + start) * 0.5, z, 0.145, top - start, 0.151, f.trim);
    b.box(-0.156, (top + start) * 0.5, z, 0.067, top - start, 0.069, f.dark);
  }
  for (const y of [floor - 0.173, mid - 0.137]) {
    const span = sign && y > floor ? 3.141 : 8.961;
    p.box(-0.086, y, sign && y > floor ? stairs : 0, 0.176, 0.19, span, f.trim);
    b.box(-0.122, y - 0.102, sign && y > floor ? stairs : 0, 0.184, 0.073, span + 0.023, f.dark);
  }
  const stairPorch = style === 1 || style === 4 || style === 5;
  const lower = ground < floor + 0.041;
  for (const i of [0, 1]) {
    const level = i ? mid : floor,
      index = style + i * 3;
    // Where the garden rises to the mezzanine, give the half-basement
    // daylight through high transoms. No doors open onto the hillside.
    if (!i && ground > floor + 0.495) {
      const sill = ground + 0.553,
        h = mid - 0.405 - sill;
      if (h > 0.684) {
        for (const z of [stairs, gable - 1.154, gable + 1.154])
          sash(p, b, z, sill, 1.743, h, f.trim, { wood: f.dark, glass: interior(9 + (style % 6)), rows: 1 });
      }
      continue;
    }
    if (level + 1.683 > ground) {
      const slide = stairPorch && (i || lower);
      const y = casement(p, b, stairs, level, slide ? 1.897 : 1.49, slide ? 2.479 : 2.074, index, f, slide);
      if (slide) veranda(p, b, stairs, level, 2.652, i && lower ? floor + 0.051 : start, f);
      else if (sign || (style + i) % 3 !== 2) pots[(style + i) % 2].push(p.pivot(-0.267, y - 0.355, stairs));
    }
    if (!sign) {
      const open = (i || lower) && (style % 2 === 0 || !stairPorch);
      if (open) {
        casement(p, b, gable, level, 3.29, 2.554, index + 1, f, true);
        veranda(p, b, gable, level, 4.71, i && lower ? floor + 0.041 : start, f);
        lamp(b, level + 1.912, gable - 2.172, f.dark);
      } else if (level + 1.924 > ground) {
        for (const side of pair) {
          const z = gable + 1.223 * side;
          const y = casement(p, b, z, level, 1.819, 2.094, index + 2 + side, f);
          if (side === 1 && y > ground + 0.57) pots[1 - i].push(p.pivot(-0.264, y - 0.337, z));
        }
      }
    }
  }
  if (sign) {
    if (ground < floor) p.box(-0.052, (floor + ground) * 0.5, gable, 0.12, floor - ground, 5.527, sand);
  }
  if (floor - ground > 2.21) {
    p.box(-0.112, ground + 0.915, gable, 0.221, 1.995, 4.45, f.trim);
    for (let i = 0; i < 5; i++) b.box(-0.239, ground + 0.188 + i * 0.347, gable, 0.097, 0.265, 4.197, f.dark);
  }
  b.tube([-0.243, start, 4.193], [-0.246, top - 0.128, 4.193], 0.061, copper, 7);
  b.tube([-0.246, top - 0.128, 4.193], [-0.241, top - 0.012, 4.718], 0.063, copper, 7);
}

function apartment(p, b, pots, i, ground, sign) {
  const [, edge, door, n, kind] = colours[i];
  const base = kind === 'round' || kind === 'store' ? 4.21 : 2.942,
    storey = i % 2 ? 3.07 : 3.37,
    top = base + storey * n;
  const f = {
    trim: paint(edge, STUCCO, 0.726, 0.364),
    colour: paint(door, STUCCO, 0.671, 0.312),
    dark: wrought,
    column: timber,
    rail: i % 3 === 2 ? wrought : paint(edge),
  };
  const height = top - ground + 0.631;
  for (const z of [-4.497, 4.497]) {
    p.box(-0.057, top - height * 0.5, z, 0.163, height, 0.224, f.trim);
    b.tube(
      [-0.176, ground - 0.3, z * 0.957],
      [-0.181, top - 0.184, z * 0.957],
      0.067,
      i % 2 ? copper : eaves,
      7,
    );
  }
  p.box(-0.172, top - 0.301, 0, 0.382, 0.255, 9.462, f.trim);
  b.box(-0.21, top - 0.418, 0, 0.44, 0.083, 9.343, f.colour);
  const bay = kind === 'square' || kind === 'spire';
  let footing = ground - 0.272;
  for (let j = 0; j < n; j++) {
    const level = base + storey * j;
    if (level < ground + 0.018) continue;
    const stamp = j * 2 + i;
    const step = bay && j % 3 !== 2;
    if (level > ground + 0.135) {
      const wide = sign && j === 1 ? 1.917 : 9.219;
      for (const k of wide > 8 ? [0] : pair)
        p.box(-0.095, level - 0.141, k * 3.616, 0.195, 0.108, wide, sand);
    }
    for (const k of pair) {
      const z = 3.219 * k;
      const y = casement(p, b, z, level, 1.671, 1.843, stamp + 1 + k, f);
      if ((stamp + k + 1) % 4 === 0 || (sign && j === 0))
        pots[(i + j) % 2].push(p.pivot(-0.249, y - 0.318, z));
    }
    if (!sign || j === 2) {
      casement(p, b, 0, level, step ? 2.394 : 2.693, step ? 2.416 : 1.891, stamp + 3, f, step);
      if (step) {
        veranda(p, b, 0, level, 3.967, footing, f);
        lamp(b, level + 2.012, -1.713);
        footing = level + 0.051;
      }
    }
  }
}

// The plate above the glass and the bent neck are opaque, the light
// origin is just below the shade. See practicals.mjs for the capture.
function hood(p) {
  p.tube([-0.028, 0.021, 0], [-0.141, 0.021, 0], 0.138, wrought, 9);
  const arc = [
    [-0.138, 0.011, 0],
    [-0.484, 0.205, 0],
    [-0.912, 0.242, 0],
    [-1.004, 0.184, 0],
    [-1.02, 0.124, 0],
  ];
  for (let j = 1; j < arc.length; j++) p.tube(arc[j - 1], arc[j], 0.039, wrought, 7, 0.036, false);
  const collar = (y0, y1, r0, r1, finish) => p.tube([-1.021, y0, 0], [-1.021, y1, 0], r0, finish, 12, r1);
  collar(-0.052, 0.142, 0.204, 0.079, wrought);
  collar(-0.078, -0.044, 0.211, 0.203, brass);
  collar(-0.122, -0.077, 0.119, 0.16, glow('ffe6b5', 3.68));
}
