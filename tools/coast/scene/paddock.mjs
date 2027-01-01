// The mechanics' side of the straight. A continuous service lane follows
// the fence. A second, very shallow plane along the garages keeps all seven
// thresholds on its apron. Frontage reads in Z, apron extends toward -X.
import { paint, glow, tint, GLASS, CONCRETE, TIN, STEEL, SIDING } from './kit.mjs';
import { contactLayer, patch, trolleyShade } from './occlusion.mjs';
import { bayPlace, teams, facePlace, teamsAtWork } from './trackTeam.mjs';
import { cast, relief } from './letters.mjs';

import { interior, windowWall } from './masonry.mjs';
import { edge } from '../../../coast/world/kerbside.mjs';
import { FIELD } from '../../../coast/core/field.mjs';
import { randomStream } from '../../../coast/core/math.mjs';

const pi = Math.PI,
  sides = [-1, 1];
export const raceway = {
  milk: paint(0xf5ebd9, STEEL, 0.446, 0.257, 0.128, 0.057),
  pale: paint(0xdaceba, 0, 0.477, 0.32, 0.053),
  silver: paint(0xaaa9a7, STEEL, 0.373, 0.426, 0.52),
  nickel: paint(0x5e6060, STEEL, 0.352, 0.34, 0.53),
  iron: paint(0x373735, STEEL, 0.483, 0.383, 0.37),
  carbon: paint(0x1e1d1c, 0, 0.65, 0.144, 0.088),
  mint: paint(0xa5cfbd, 0, 0.535, 0.379, 0, 0.15),
  teal: paint(0x21544d, STEEL, 0.42, 0.33, 0.157),
  honey: paint(0xf0b650, 0, 0.53, 0.309, 0, 0.096),
  concrete: paint(0xaaa497, CONCRETE, 0.76, 0.758, 0, 0, 4.312),
  asphalt: paint(0x535251, CONCRETE, 0.81, 0.884, 0.01, 0, 3.79),
  draw: paint(0x8d3a24, STEEL, 0.542, 0.618, 0.259),
  red: paint(0xc73826, 0, 0.47, 0.377, 0.101),
  white: paint(0xfff8e5, 0, 0.47, 0.21, 0.035, 0.167),
  lamp: glow(0xffebc8, 6.15),
};
const {
  milk,
  pale,
  silver,
  nickel,
  iron,
  carbon,
  mint,
  teal,
  honey,
  concrete,
  asphalt,
  draw,
  red,
  white,
  lamp,
} = raceway;
const rivets = paint(0xcccbc0, STEEL, 0.311, 0.319, 0.6);
const metal = paint(0xbdb9a6, TIN, 0.532, 0.516, 0.41);
const glass = paint(0x293332, GLASS, 0.186, 0.205, 0.11);
const lumber = paint(0xad7552, SIDING, 0.655, 0.552, 0.013);
const floor = paint(0x87837d, CONCRETE, 0.364, 0.716, 0.095);
const rubber = paint(0x242424, 0, 0.623, 0.642, 0);
const lit = glow(0xe6f1ff, 8.23);

export function teamColors(i) {
  const entry = FIELD[teams[i]];
  const [color, deep, trim, accent] = entry.colors.map((c) => paint(c, 0, 0.426, 0.344, 0.039, 0.053));
  return { entry, color, deep, trim, accent, team: i === 3 ? mint : color };
}
function apron(town, local) {
  const p = town.batch('Pit road  ·  access');
  // Loft a single, closed strip between the wall and the flat apron.
  const crossSection = (z) => {
    const root = local.pos(-8, 0, z);
    const f = town.road.project(root[0], root[2], 876 - z);
    let s = f.s;
    for (let j = 0; j < 4; j++) {
      const [x, , a] = edge(town.road, s, 1).at(0.39, 0);
      s += (x - root[0]) * local.R[0] + (a - root[2]) * local.R[2];
    }
    const curb = edge(town.road, s, 1);
    const points = [curb.at(0.396, -0.067), curb.at(1.67, -0.076), curb.at(1.83, -0.076)];
    const transition = Math.max(0, Math.abs(z) - 49) / 26;
    const base = local.pos(-7, 0.003, z);
    const lane = local.pos(-7.37, 0.003, z);
    const q = local.pos(-7.235, 0.003, z);
    const middle = local.pos(-0.162, 0, z),
      far = local.pos(12, -0.013, z);
    const end = local.pos(16, -0.158, z);
    const scale = (c) => {
      c[1] += transition * (z > 0 ? 0.598 : 0.114);
      return c;
    };
    return [...points, scale(lane), scale(q), scale(base), scale(middle), scale(far), scale(end)];
  };
  const colours = [concrete, white, asphalt, honey, asphalt, concrete, floor, concrete];
  const strip = (a, b) => {
    for (let i = 0; i < a.length - 1; i++) {
      const base = colours[i];
      p.face([a[i], b[i], b[i + 1], a[i + 1]], base);
    }
    const last = a.length - 1;
    for (const i of [0, last]) {
      const polygon = [
        a[i],
        b[i],
        b[i].map((v, j) => v - (j === 1 ? 2 : 0)),
        a[i].map((v, j) => v - (j === 1 ? 2 : 0)),
      ];
      p.face(i ? polygon.reverse() : polygon, iron);
    }
  };
  let prev = crossSection(-75);
  for (let i = -74; i <= 75; i++) {
    const next = crossSection(i);
    strip(prev, next);
    prev = next;
  }
  const apron = local.inBatch(p);
  for (const side of sides) {
    apron.box(4, side === 1 ? 0.043 : -0.337, side * 74.86, 21.875, 1.114, 0.355, concrete);
    for (let i = 0; i < 8; i++)
      apron.box(-6.45 + 3.012 * i, side === 1 ? 0.936 : 0.513, side * 74.89, 0.147, 1.337, 0.157, silver);
  }
  const joints = local.inBatch(
    town.batch('Drain grilles and apron paint', { to: 206, cast: false, probe: false }),
  );
  for (let j = 0; j < 14; j++) {
    const z = (j - 6.5) * 7;
    joints.box(-6.42, 0.004, z, 0.257, 0.019, 6.99, iron);
    for (let t = 0; t < 46; t++)
      joints.box(-6.421, 0.012, z - 3.417 + 0.152 * t, 0.216, 0.018, 0.044, nickel);
    joints.box(-3.31, 0.005, z + 3.5, 6.45, 0.012, 0.031, nickel);
  }
  for (let i = 0; i < 7; i++) {
    const f = joints.pivot(0, 0, (i - 3) * 14);
    const { team } = teamColors(i);
    for (const sign of sides) {
      f.box(-3.18, 0.003, sign * 4.723, 6.315, 0.023, 0.084, white);
      f.box(-3.25, 0.01, sign * 4.887, 6.43, 0.018, 0.167, team);
      for (const x of [-2.32, -4.409]) {
        f.box(x, 0.005, sign * 1.628, 0.066, 0.019, 1.081, white);
        f.box(x, 0.013, sign * 1.709, 0.631, 0.01, 0.073, honey);
      }
    }
    for (let j = 0; j < 7; j++) {
      const x = -1.143 - j * 0.739;
      f.beam([x, 0.015, 5.19], [x - 0.756, 0.015, 6.71], 0.016, 0.182, pale);
    }
  }
}

function shell(p) {
  p.box(10.751, 2.411, 0, 3.302, 7.401, 14, concrete);
  p.box(9.124, 2.331, 0, 0.305, 5.11, 13.86, iron);
  p.box(9.01, 2.87, 0, 0.194, 2.57, 13.67, milk);
  p.box(4.281, 4.619, 0, 11.174, 0.318, 14, nickel);
  p.box(5.243, 4.34, 0, 9.132, 0.125, 13.854, pale);
  p.box(-0.209, 4.853, 0, 3.937, 1.08, 14, iron);
  for (const side of sides) {
    const edge = side * 6.836;
    p.box(5.76, 2.36, edge, 12.924, 5.606, 0.321, concrete);
    p.box(4.47, 1.561, 6.65 * side, 9.18, 3.512, 0.136, iron);
    p.box(4.457, 2.784, side * 6.561, 9.221, 2.79, 0.136, milk);
    p.box(0.382, 2.16, side * 5.89, 1.372, 4.498, 2.123, concrete);
    p.box(-0.359, 2.167, side * 5.957, 0.157, 4.302, 1.998, nickel);
    p.box(-0.464, 1.437, side * 5.846, 0.153, 2.835, 1.53, carbon);
    p.box(-0.574, 1.411, side * 5.846, 0.125, 2.719, 1.393, pale);
    p.box(-0.664, 1.789, side * 5.846, 0.071, 1.364, 1.191, iron);
    p.box(-0.712, 1.778, side * 5.846, 0.061, 1.268, 1.05, glass);
    p.box(-0.673, 0.209, side * 5.846, 0.089, 0.34, 1.35, silver);
    p.box(-0.668, 3.323, side * 5.846, 0.244, 0.54, 1.453, iron);
    p.box(-0.791, 3.411, side * 5.846, 0.067, 0.228, 1.103, lamp);
    p.box(-0.247, 2.143, side * 4.828, 1.12, 4.44, 0.251, iron);
    p.box(-0.813, 2.173, side * 4.821, 0.096, 4.452, 0.273, milk);
    p.box(-0.767, 0.466, side * 4.828, 0.285, 0.931, 0.35, draw);
    p.box(0.728, 3.512, side * 4.667, 0.423, 1.44, 0.15, silver);
    for (const x of [1.08, 4.51, 7.895]) {
      p.box(x, 4.209, side * 3.565, 0.209, 0.306, 6.826, iron);
      p.box(x, 4.053, side * 3.565, 0.382, 0.087, 6.731, nickel);
    }
    p.box(4.423, 4.077, side * 5.992, 9.023, 0.254, 0.251, iron);
  }
  p.box(-0.239, 4.337, 0, 1.029, 0.518, 9.77, iron);
  p.box(-0.733, 4.226, 0, 0.184, 0.301, 9.394, metal);
  p.box(-0.838, 4.068, 0, 0.15, 0.116, 9.421, carbon);
  p.tube([0.73, 3.992, -4.587], [0.73, 3.992, 4.58], 0.249, silver, 12);
  // A deep bridge overhead makes a walkable balcony.
  p.box(4.79, 5.368, 0, 16.261, 0.377, 14, concrete);
  p.box(-2.324, 5.14, 0, 2.114, 0.28, 14, iron);
  p.box(-3.34, 5.137, 0, 0.137, 0.831, 14, teal);
  p.box(-3.468, 5.479, 0, 0.192, 0.149, 14, silver);
  p.box(-2.058, 4.675, 0, 2.811, 0.796, 14, iron);
  p.box(-3.371, 4.254, 0, 0.273, 0.099, 14, silver);
  p.box(-2.227, 4.232, 0, 0.128, 0.158, 13.89, iron);
  p.box(-2.227, 4.145, 0, 0.119, 0.049, 12.97, lamp);
  for (const s of sides) {
    p.beam([-0.73, 3.21, 6.83 * s], [-3.129, 4.314, s * 6.83], 0.207, 0.16, nickel);
    p.beam([-0.798, 3.084, 6.834 * s], [-3.194, 4.246, s * 6.834], 0.069, 0.219, milk);
  }
}
function lamps(p) {
  for (let i = 0; i < 5; i++) p.box(-0.883, 4.142 + i * 0.074, 0, 0.026, 0.018, 9.294, silver);
  for (const sign of sides)
    for (const z of [1.36, 4.064]) {
      p.box(4.423, 3.946, z * sign, 8.831, 0.168, 0.271, nickel);
      p.box(4.423, 3.849, z * sign, 8.784, 0.082, 0.216, lit);
      p.box(4.423, 3.81, z * sign, 8.796, 0.063, 0.022, silver);
    }
  for (const x of [2.73, 6.219]) {
    p.box(x, 3.842, 0, 0.112, 0.132, 11.74, nickel);
    p.box(x, 3.746, 0, 0.074, 0.064, 11.49, lamp);
  }
  for (const side of sides) {
    p.box(-0.774, 1.147, side * 5.268, 0.177, 0.073, 0.248, rivets);
    for (let i = 0; i < 4; i++) p.box(-0.125, 2.479 + i * 0.11, side * 4.677, 1.2, 0.044, 0.081, nickel);
    for (let i = 0; i < 9; i++) {
      const x = 1.284 + 0.897 * i;
      p.box(x, 2.994, side * 6.486, 0.033, 2.251, 0.023, nickel);
    }
  }
}
function suit(p) {
  p.box(6.372, 7.271, 0, 12.01, 3.486, 13.99, metal);
  p.box(0.293, 7.302, 0, 0.394, 3.433, 13.813, iron);
  p.box(0.069, 5.744, 0, 0.186, 0.283, 14, nickel);
  for (let i = -4; i <= 4; i++) p.box(0.013, 7.259, 1.712 * i, 0.246, 3.632, 0.098, silver);
  p.box(0.021, 8.331, 0, 0.138, 0.081, 13.719, nickel);
  for (const s of sides) {
    p.box(-0.446, 7.409, s * 6.744, 1.547, 3.643, 0.451, iron);
    p.box(-0.986, 7.411, s * 6.741, 0.604, 3.79, 0.527, tint(teal, 1.038));
    p.box(-1.284, 7.335, s * 6.732, 0.11, 3.82, 0.539, silver);
    p.beam([-1.24, 7.55, 6.732 * s], [-4.527, 9.281, 6.732 * s], 0.158, 0.193, silver);
    p.beam([-0.16, 8.624, 6.732 * s], [-4.802, 9.298, 6.732 * s], 0.192, 0.181, nickel);
    // Cedar brise-soleil with a gap at the entry.
    for (let i = 0; i < 6; i++) {
      const q = p.pivot(-0.37, 7.278, s * (4.399 + i * 0.366), s * 0.549);
      q.box(0, 0, 0, 0.719, 3.429, 0.145, lumber);
    }
  }
  // Champagne rail, broken into panes between the posts.
  p.box(-3.291, 6.554, 0, 0.075, 0.079, 14, silver);
  p.box(-3.283, 5.773, 0, 0.092, 0.106, 14, iron);
  for (let j = -4; j < 4; j++) {
    const z = j * 1.75;
    p.box(-3.268, 6.009, z, 0.088, 1.081, 0.081, nickel);
    for (let i = 0; i < 3; i++) p.box(-3.263, 5.916 + 0.184 * i, z + 0.875, 0.046, 0.027, 1.757, steelWire);
  }
  p.box(6.437, 9.001, 0, 12.626, 0.358, 14, metal);
  p.box(6.437, 9.218, 0, 12.835, 0.211, 14, nickel);
  p.box(12.776, 8, 0, 0.235, 2.636, 13.996, iron);
  p.beam([-5.034, 9.547, 0], [1.16, 8.982, 0], 0.389, 14, metal);
  p.beam([-5.023, 9.355, 0], [1.16, 8.798, 0], 0.093, 14, iron);
  for (let i = -3; i <= 3; i++)
    p.beam([-5.043, 9.384, i * 1.919], [1.017, 8.808, i * 1.919], 0.197, 0.145, silver);
  p.box(-5.088, 9.55, 0, 0.201, 0.559, 14, teal);
  p.box(-5.219, 9.617, 0, 0.122, 0.341, 14, milk);
  p.box(-5.049, 9.846, 0, 0.436, 0.123, 14, silver);
  p.box(-4.83, 9.243, 0, 0.154, 0.083, 13.423, lit);
  for (const z of [-3.9, -1.3, 1.3, 3.9]) {
    p.box(-2.218, 9.021, z, 4.228, 0.082, 0.138, nickel);
    p.box(-2.316, 8.981, z, 3.711, 0.047, 0.073, lamp);
  }
}
const steelWire = tint(nickel, 1.39);

function nameplate(p, i) {
  const { team, deep, entry, trim, accent } = teamColors(i);
  p.box(-3.515, 4.879, 0, 0.184, 1.147, 13.936, deep);
  p.box(-3.622, 5.442, 0, 0.102, 0.125, 13.955, team);
  p.box(-3.632, 4.878, -5.94, 0.076, 1.11, 1.991, team);
  p.box(-3.622, 4.849, 5.632, 0.073, 0.927, 2.462, deep);
  p.box(-3.631, 4.354, 0, 0.046, 0.078, 13.961, accent);
  cast(p, -3.709, 4.907, -5.943, entry.no, 0.81, deep, { width: 1.477, weight: 846, spacing: -0.004 });
  cast(p, -3.687, 4.879, -0.323, entry.name.toUpperCase(), 0.718, white, { weight: 740, spacing: 0.199 });
  relief(p, -3.754, 4.879, 5.801, 1.431, trim);
  for (const s of sides) {
    p.box(-0.883, 2.352, s * 4.82, 0.057, 2.868, 0.163, team);
    p.box(3.95, 1.747, s * 6.424, 9.759, 0.6, 0.15, team);
    p.box(4.032, 2.164, s * 6.421, 9.81, 0.057, 0.179, accent);
  }
  p.box(8.877, 1.785, 0, 0.135, 0.711, 13.3, team);
  p.box(8.768, 2.649, 0, 0.186, 2.234, 8.17, deep);
  p.box(8.666, 2.661, -3.1, 0.096, 2.228, 1.986, team);
  cast(p, 8.528, 2.645, -3.108, entry.no, 0.963, deep, {
    weight: 813,
    width: 1.653,
    spacing: 0.004,
    depth: 0.125,
  });
  cast(p, 8.543, 2.655, 1.098, entry.name.toUpperCase(), 0.713, white, {
    weight: 721,
    width: 5.203,
    spacing: 0.137,
    depth: 0.167,
  });
  for (let j = -1; j <= 1; j++) p.box(8.643, 1.827, 1.041 + j * 0.25, 0.083, 0.095, 0.154, accent);
  for (const side of sides) {
    windowWall(p, 0.042, 5.822, 3.404 * side, 6.701, 3.183, interior([6, 5, 7, 1, 4, 0, 5][i]));
  }
}

function closure(f) {
  f.box(6.14, 3.789, 0, 12.699, 11.301, 8.153, metal);
  f.box(-0.468, 5.085, 0, 0.991, 9.458, 7.892, concrete);
  f.box(-0.144, 4.56, 0, 2.196, 9.741, 3.348, teal);
  for (let i = 0; i < 7; i++) {
    f.box(-1.29, 4.65, (i - 3) * 0.432, 0.466, 9.612, 0.21, metal);
  }
  f.box(-1.389, 4.959, 0, 1.269, 10.373, 0.791, nickel);
  f.box(-1.948, 5.293, 0, 0.352, 9.455, 0.466, milk);
  f.box(-2.17, 6.264, 0, 0.141, 7.325, 0.154, lamp);
  for (const sign of sides) {
    f.box(-1.099, 6.789, sign * 2.841, 0.367, 4.498, 1.697, iron);
    f.box(-1.356, 6.855, sign * 2.841, 0.169, 4.133, 1.529, glass);
    for (let i = 0; i < 4; i++) f.box(-1.489, 5.174 + 1.048 * i, sign * 2.841, 0.251, 0.091, 1.583, milk);
  }
  f.box(5.288, 9.521, 0, 15.721, 0.867, 8.59, iron);
  f.box(5.242, 9.953, 0, 16.191, 0.277, 8.962, milk);
  f.box(6.252, 10.324, 0, 11.221, 0.762, 7.639, nickel);
}
function flank(p) {
  p.box(0, 6.99, 0, 0.428, 5.212, 11.776, metal);
  p.box(-0.227, 7.013, 0, 0.234, 4.85, 10.49, tint(iron, 0.732));
  for (let i = -2; i <= 2; i++) p.box(-0.411, 7.012, 2.016 * i, 0.371, 4.125, 1.907, glass);
  p.box(-0.662, 4.089, 0, 1.366, 2.316, 12.835, teal);
  const y = 4.277;
  p.box(-1.303, 3.553, 0, 0.191, 0.137, 12.68, mint);
  p.box(-1.338, 3.298, 0, 0.177, 0.237, 12.71, honey);
  cast(p, -1.512, y, 0, 'COAST CIRCUIT', 0.846, white, {
    weight: 694,
    width: 11.146,
    spacing: 0.09,
    depth: 0.168,
  });
  p.box(-0.561, 8.998, 0, 1.199, 0.253, 12.703, iron);
  p.box(-0.978, 9.171, 0, 0.477, 0.217, 12.721, milk);
  p.box(-0.384, 0.991, 0, 0.6, 2.167, 10.881, iron);
  for (let i = -4; i <= 4; i++) p.box(-0.796, 1.478, i * 1.179, 0.237, 2.939, 0.268, silver);
}
function exhaust(p) {
  p.box(0, 0.382, 0, 2.262, 0.811, 3.627, iron);
  p.box(0, 0.866, 0, 2.41, 0.328, 3.693, milk);
  for (let i = -1; i <= 1; i++)
    for (const sign of sides) p.box(sign * 1.157, 0.452, i * 1.202, 0.188, 0.562, 1.081, nickel);
  for (const sign of sides) {
    p.tube([0, 1.009, sign * 0.871], [0, 1.066, sign * 0.871], 0.742, carbon, 16);
    p.tube([0, 1.011, sign * 0.871], [0, 1.122, sign * 0.871], 0.152, nickel, 8);
    for (let i = -3; i <= 3; i++) p.box(i * 0.157, 1.128, sign * 0.871, 0.027, 0.036, 1.205, iron);
  }
}

function camp(p) {
  for (const side of sides) {
    const q = p.pivot(0, 0, side * 3.128);
    q.box(4.32, 0.432, 0, 7.211, 0.816, 1.386, iron);
    q.box(4.307, 0.947, 0, 7.351, 0.245, 1.512, nickel);
    q.box(4.299, 1.088, 0, 7.398, 0.091, 1.531, steelWire);
    for (let i = 0; i < 6; i++) {
      const u = q.pivot(1.323 + i * 1.196, 0, 0);
      u.box(0, 0.502, side * -0.716, 1.123, 0.733, 0.057, nickel);
      for (let j = 0; j < 4; j++) u.box(0, 0.348 + 0.156 * j, side * -0.751, 1.035, 0.039, 0.055, silver);
    }
  }
}

function toolbox(p) {
  for (const s of sides)
    for (const z of sides) {
      p.tube([s * 0.282, 0.09, z * 0.442], [s * 0.282, 0.09, z * 0.528], 0.088, rubber, 8);
      p.box(s * 0.282, 0.17, z * 0.409, 0.082, 0.214, 0.121, nickel);
    }
  p.box(0, 0.621, 0, 0.711, 0.899, 1.221, iron);
  p.box(-0.111, 0.621, 0, 0.523, 0.813, 1.185, red);
  p.box(0, 1.082, 0, 0.744, 0.114, 1.245, nickel);
  p.box(-0.068, 1.132, 0, 0.565, 0.066, 1.134, carbon);
  for (let j = 0; j < 5; j++) {
    p.box(-0.386, 0.368 + 0.143 * j, 0, 0.043, 0.129, 1.056, draw);
    p.box(-0.418, 0.419 + 0.143 * j, 0, 0.039, 0.022, 0.956, rivets);
  }
}
function trolley(p) {
  for (const sign of sides) {
    const z = 0.862 * sign;
    for (const side of sides) {
      const x = 0.274 * side;
      p.tube([x, 0.112, z], [x, 0.112, z + 0.084 * sign], 0.109, rubber, 9);
      p.box(x, 0.221, z, 0.076, 0.197, 0.087, nickel);
      p.box(x, 0.985, z, 0.078, 1.424, 0.094, silver);
    }
    for (const y of [0.298, 0.988, 1.584]) p.box(0, y, z, 0.755, 0.093, 0.083, draw);
  }
  p.box(0, 0.301, 0, 0.721, 0.106, 1.87, iron);
  p.box(0, 0.935, 0, 0.726, 0.08, 1.8, iron);
  for (const s of sides) for (const y of [0.391, 1.019]) p.box(s * 0.319, y, 0, 0.086, 0.104, 1.812, nickel);
  for (let j = 0; j < 5; j++)
    for (let k = 0; k <= 1; k++) {
      const z = (j - 2) * 0.322,
        h = 0.643 + 0.642 * k;
      p.tube([0, h, z - 0.142], [0, h, z + 0.142], 0.328, rubber, 14);
      for (const side of sides) {
        p.tube([0, h, z + side * 0.137], [0, h, z + side * 0.153], 0.323, carbon, 14, 0.287);
        if (j !== 2 + 2 * side) continue;
        p.tube([0, h, z + side * 0.151], [0, h, z + side * 0.163], 0.255, honey, 14);
        p.tube([0, h, z + side * 0.16], [0, h, z + side * 0.167], 0.24, carbon, 14);
        p.tube([0, h, z + side * 0.165], [0, h, z + side * 0.187], 0.193, nickel, 14);
        p.tube([0, h, z + side * 0.183], [0, h, z + side * 0.189], 0.175, carbon, 12);
        for (let i = 0; i < 6; i++) {
          const u = (pi * i) / 3;
          p.beam(
            [0, h, z + side * 0.203],
            [0.179 * Math.cos(u), h + 0.179 * Math.sin(u), z + side * 0.18],
            0.036,
            0.034,
            silver,
          );
        }
      }
    }
}
export function paddock(town) {
  const place = facePlace(town.road);
  apron(town, place);
  const bays = teams.map((_, i) => bayPlace(town.road, i));
  shell(town.repeat('Doors', bays, { to: 609, scale: false }));
  suit(town.repeat('The lookout', bays, { to: 643, scale: false }));
  lamps(town.repeat('Work lights', bays, { to: 179, probe: false, cast: false }));
  camp(
    town.repeat(
      'Work benches',
      bays.map((p) => p.pivot(0.193, 0, 0)),
      { to: 159, probe: false },
    ),
  );
  const cabinets = [],
    dollies = [],
    hvac = [];
  const fascia = town.batch('Team plates', { to: 373 });
  const rng = randomStream(0x77345);
  for (const [i, p] of bays.entries()) {
    nameplate(p.inBatch(fascia), i);
    cabinets.push(
      p.pivot(2.137 + rng(), 0, -4.825, -0.12 + rng() * 0.322),
      p.pivot(-1.06 - rng(), 0, i % 2 ? 3.793 : -3.47, -0.184 + rng() * 0.619),
    );
    dollies.push(
      p.pivot(2.1 + rng() * 2.9, 0, 4.85, -0.12 + rng() * 0.211 + pi / 2),
      p.pivot(-1.23 - rng() * 2, 0, i % 2 ? -3.93 : 3.72, -0.27 + rng() * 0.472),
    );
    if (i === 3) dollies.push(p.pivot(-3.93, 0, 3.125, 0.197));
    for (const z of [-3.676, 3.634]) {
      hvac.push(p.pivot(7.615, 9.314, z, pi / 2));
    }
  }
  const shade = contactLayer(town, 'On the apron');
  teamsAtWork(town, shade);
  for (const f of cabinets) trolleyShade(f.inBatch(shade), false);
  for (const f of dollies) trolleyShade(f.inBatch(shade), true);
  for (const f of bays) {
    const q = f.inBatch(shade);
    for (const s of sides) {
      patch(q, 4.323, 0.017, s * 3.115, 4.438, 1.66, 0.638, 0.817);
      patch(q, 0.241, 0.018, s * 5.763, 1.734, 1.898, 0.737, 0.59);
      patch(q, 5.363, 0.018, s * 6.209, 5.912, 1.867, 0.638, 0.698);
    }
    patch(q, 4.406, 0.019, 0, 8.08, 8.947, 0.227, 0.872);
  }
  toolbox(town.repeat('Pit carts', cabinets, { to: 150, probe: false }));
  trolley(town.repeat('Tyre carriers', dollies, { to: 131, probe: false }));
  exhaust(town.repeat('Roof vents', hvac, { to: 348 }));
  const caps = sides.map((s) => place.pivot(0, 0, s * 53.061));
  closure(town.repeat('Lift cores', caps, { to: 597, scale: false }));
  flank(
    town.repeat(
      'End elevations',
      caps.map((p, i) => p.pivot(6.181, 0, sides[i] * 4.11, (-sides[i] * pi) / 2)),
      { to: 436 },
    ),
  );
}
