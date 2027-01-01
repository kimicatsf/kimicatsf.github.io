// Fictional heritage service modelled on the double-ended California
// Street cars. Origins are at rail height, centres between the trucks.
import { paint, glow, tint, TIN, STEEL, GLASS, STUCCO, SIDING } from './kit.mjs';
import { cast, relief } from './letters.mjs';
import { TAU } from '../../../coast/core/math.mjs';
import { GAUGE, TRUCK_SPAN } from '../../../coast/world/transit.mjs';
import { operator } from './crew.mjs';
const maroon = paint('6e252b', STUCCO, 0.42, 0.264, 0.094);
const black = paint('241f20', STEEL, 0.399, 0.37, 0.45);
const red = paint('762c24', STUCCO, 0.445, 0.314, 0.07);
const yellow = paint('ce914a', SIDING, 0.495, 0.221);
const oak = paint('974d23', SIDING, 0.504, 0.351);
const deep = paint('553629', SIDING, 0.561, 0.412);
const cream = paint('fae8bc', STUCCO, 0.521, 0.168);
const glass = paint('263035', GLASS, 0.184, 0.142, 0.127);
const smoke = paint('374348', GLASS, 0.176, 0.133, 0.094);
const brass = paint('dfac58', STEEL, 0.219, 0.193, 0.635);
const gold = paint('fec65d', STUCCO, 0.379, 0.164, 0.206, 0.102);
const burl = paint('aa7337', STUCCO, 0.443, 0.166, 0.143);
const metal = paint('807764', STEEL, 0.269, 0.48, 0.689);
const shoe = paint('41423f', STEEL, 0.541, 0.511, 0.446);
const wheel = paint('494645', STEEL, 0.613, 0.611, 0.399);
const primrose = glow('fff4dc', 9.46);
const amber = glow('f58539', 2.034);
const canopy = paint('71242b', TIN, 0.491, 0.211);
const sides = [-1, 1];
function truck(p) {
  p.box(0, 0.439, 0, 1.913, 0.284, 1.141, black);
  for (const u of sides) {
    const x = u * 0.638;
    p.tube([x, 0.283, -0.768], [x, 0.283, 0.768], 0.084, shoe, 10);
    for (const s of sides) {
      const z = s * (GAUGE * 0.5 + 0.041);
      p.tube([x, 0.283, z - 0.047], [x, 0.283, z + 0.047], 0.281, metal, 18);
      p.tube([x, 0.283, z - 0.062], [x, 0.283, z + 0.058], 0.248, wheel, 16);
      p.tube([x, 0.283, z - 0.068], [x, 0.283, z + 0.058], 0.177, black, 12);
      p.box(x, 0.289, s * 0.768, 0.269, 0.267, 0.199, wheel);
      p.tube([x, 0.287, s * 0.858], [x, 0.287, s * 0.904], 0.097, black, 10);
      p.box(x, 0.468, s * 0.723, 0.364, 0.133, 0.134, black);
    }
  }
  for (const s of sides) {
    p.box(0, 0.519, s * 0.73, 1.964, 0.141, 0.19, shoe);
    p.box(0, 0.207, s * 0.743, 1.401, 0.089, 0.159, shoe);
    for (const u of sides) p.tube([u * 0.25, 0.226, s * 0.741], [u * 0.25, 0.51, s * 0.741], 0.097, black, 8);
  }
}

function stepwell(p, id) {
  p.box(0, 0.132, 0, 0.237, 0.237, 1.275, tint(metal, 0.76));
  p.box(0.181, 0.428, 0, 0.329, 0.432, 1.314, shoe);
  p.box(0.044, 0.641, 0, 0.407, 0.106, 1.864, black);
  p.box(0.016, 0.689, 0, 0.479, 0.096, 2.404, black);
  p.box(-0.128, 0.708, 0, 0.164, 0.041, 2.048, shoe);
  p.box(-0.124, 0.727, 0, 0.172, 0.133, 0.363, shoe);
  p.box(-0.216, 0.729, 0, 0.049, 0.084, 0.266, black);
  p.box(0.112, 1.145, 0, 0.132, 0.858, 2.047, maroon);
  p.box(0.108, 1.591, 0, 0.158, 0.088, 2.063, black);
  // Front sash has a gentle curved lintel and one open centre light.
  for (let i = -1; i <= 1; i++) {
    const z = i * 0.663;
    if (i !== 0) p.box(0.12, 2.046, z, 0.027, 0.83, 0.62, i === -1 ? smoke : glass);
    p.box(0.085, 2.486, z, 0.122, 0.126, 0.647, yellow);
    for (const s of sides) {
      p.beam([0.089, 2.434, z + s * 0.112], [0.089, 2.377, z + s * 0.313], 0.082, 0.123, yellow);
      p.box(0.109, 2.086, z + s * 0.305, 0.133, 0.948, 0.084, yellow);
    }
    p.box(0.064, 1.674, z, 0.149, 0.086, 0.638, yellow);
  }
  // Number, enamel ribbons and headlight.
  const stroke = (text, y, z, w, h, face, weight = 700) =>
    cast(p, 0.011, y, z, text, h, face, { width: w, spacing: 0.012, resolution: 2, weight, depth: 0 });
  p.box(0.04, 1.408, 0, 0.022, 0.218, 1.461, burl);
  for (const s of sides) {
    p.beam([0.032, 1.396, s * 0.695], [0.032, 1.352, s * 0.856], 0.221, 0.026, burl);
    p.beam([0.064, 1.284, s * 0.718], [0.064, 1.138, s * 0.269], 0.151, 0.026, oak);
    p.beam([0.034, 1.071, s * 0.234], [0.034, 1.005, s * 0.85], 0.212, 0.028, burl);
    p.box(0.036, 0.994, s * 0.83, 0.039, 0.24, 0.088, burl);
    p.box(0.083, 1.853, s * 1.019, 0.113, 1.423, 0.089, yellow);
    p.tube([0.13, 0.575, s * 0.874], [0.13, 2.566, s * 0.874], 0.024, cream, 7);
    p.tube([0.119, 0.589, s * 0.872], [-0.057, 0.589, s * 0.872], 0.051, amber, 8);
    p.box(0.162, 2.628, s * 1.063, 0.163, 0.08, 0.138, black);
    p.tube([0.165, 2.646, s * 1.059], [0.165, 2.731, s * 1.059], 0.037, amber, 7);
  }
  stroke('California Street', 1.424, 0, 1.396, 0.119, cream, 604);
  stroke('Nob', 1.052, -0.529, 0.393, 0.108, cream);
  stroke('Hill', 1.052, 0.529, 0.359, 0.11, cream);
  stroke('' + id, 1.225, 0, id > 9 ? 0.269 : 0.127, 0.114, gold);
  const lamp = primrose;
  for (const [x, r, c] of [
    [0.014, 0.161, black],
    [-0.029, 0.117, metal],
    [-0.061, 0.095, black],
    [-0.073, 0.078, lamp],
  ])
    p.tube([x + 0.067, 0.984, 0], [x, 0.984, 0], r, c, 16);
  // Fog bell and grip lever just behind the centre light.
  p.tube([0.501, 0.679, 0], [0.498, 1.625, 0], 0.031, black, 7);
  p.tube([0.497, 1.624, -0.153], [0.497, 1.624, 0.153], 0.028, deep, 7);
  p.tube([0.329, 2.414, 0.714], [0.332, 2.311, 0.714], 0.043, brass, 8, 0.093);
}

function benches(p) {
  p.box(0.03, 0.981, 0, 1.165, 0.643, 0.073, deep);
  for (const side of sides) {
    p.box(0, 0.854, side * 0.271, 1.203, 0.248, 0.346, red);
    for (let k = 0; k < 5; k++)
      p.box(0, 1.081, side * (0.061 + k * 0.081), 1.198, 0.089, 0.077, k % 2 ? oak : yellow);
    for (let k = 0; k < 5; k++)
      p.box(0, 1.167 + 0.073 * k, side * 0.077, 1.199, 0.068, 0.061, k % 2 ? deep : oak);
    for (const end of sides) {
      p.box(end * 0.581, 0.9, side * 0.429, 0.069, 0.412, 0.093, deep);
      p.beam([end * 0.581, 1.103, side * 0.432], [end * 0.581, 1.49, side * 0.258], 0.075, 0.068, oak);
      p.box(end * 0.581, 1.479, side * 0.184, 0.075, 0.061, 0.317, yellow);
    }
  }
  p.box(0, 1.523, 0, 1.277, 0.092, 0.167, yellow);
}

function roof(p) {
  // Clerestory glass, crown vent and the two rolled edges of the roof.
  const profile = [
    [2.495, -1.251],
    [2.607, -1.252],
    [2.708, -0.72],
    [2.731, 0.72],
    [2.606, 1.252],
    [2.485, 1.251],
  ];
  p.extrusion(-4.529, 4.529, profile, canopy);
  p.box(0, 2.754, 0, 8.846, 0.129, 1.463, yellow);
  p.box(0, 2.906, 0, 8.716, 0.23, 1.296, smoke);
  p.box(0, 3.011, 0, 8.942, 0.096, 1.533, yellow);
  p.box(0, 3.072, 0, 8.61, 0.061, 1.332, oak);
  for (const s of sides) {
    p.box(0, 2.863, s * 0.667, 8.724, 0.054, 0.079, burl);
    for (let j = -11; j <= 11; j++) p.box(j * 0.384, 2.909, s * 0.652, 0.043, 0.204, 0.069, yellow);
    p.box(s * 4.365, 2.887, 0, 0.076, 0.187, 1.33, yellow);
    p.box(0, 2.526, s * 1.236, 8.973, 0.11, 0.106, maroon);
    p.box(0, 2.474, s * 1.214, 8.946, 0.062, 0.113, black);
    p.box(0, 2.451, s * 1.22, 8.952, 0.019, 0.105, gold);
  }
}

function coach(p, id) {
  p.box(0, 0.573, 0, 8.712, 0.244, 1.886, black);
  p.box(0, 0.714, 0, 8.921, 0.133, 2.086, oak);
  p.box(0, 0.769, 0, 8.875, 0.061, 1.982, deep);
  for (const s of sides) {
    const side = p.pivot(0, 0, s * 1.017, (-s * TAU) / 4);
    side.box(0.049, 1.224, 0, 0.159, 0.891, 3.845, maroon);
    side.box(0.017, 1.608, 0, 0.206, 0.083, 3.918, yellow);
    side.box(0.027, 1.644, 0, 0.147, 0.063, 3.936, oak);
    side.box(0.046, 2.031, 0, 0.041, 0.739, 3.824, glass);
    side.box(-0.03, 2.39, 0, 0.197, 0.197, 3.873, deep);
    for (let i = -3; i <= 3; i++) {
      side.box(-0.031, 2.006, i * 0.619, 0.161, 0.719, 0.084, yellow);
      side.box(-0.029, 2.296, i * 0.62, 0.194, 0.093, 0.123, oak);
    }
    side.box(-0.046, 2.165, 0, 0.065, 0.052, 3.746, oak);
    for (const y of [0.867, 0.911, 1.494]) side.box(-0.044, y, 0, 0.037, 0.018, 3.806, gold);
    side.box(-0.039, 0.755, 0, 0.117, 0.183, 8.849, maroon);
    side.box(-0.094, 0.837, 0, 0.093, 0.026, 8.875, gold);
    side.box(-0.021, 0.611, 0, 0.116, 0.127, 8.796, tint(maroon, 0.79));
    side.box(0.096, 0.472, 0, 0.191, 0.184, 3.75, black);
    side.box(0.073, 0.41, 0, 0.257, 0.064, 3.779, shoe);
    cast(side, -0.061, 1.205, 0, 'CALIFORNIA', 0.251, gold, {
      width: 2.748,
      spacing: 0.151,
      resolution: 2,
      depth: 0.026,
      weight: 640,
    });
    cast(side, -0.135, 2.39, 0, 'SAN FRANCISCO', 0.106, cream, {
      width: 2.379,
      spacing: 0.223,
      resolution: 2,
      depth: 0,
      weight: 645,
    });
    for (const j of sides) {
      const panel = side.pivot(-0.064, 1.215, j * 1.624);
      relief(panel, -0.029, 0, 0, 0.351, gold, 0.037);
      const end = j * 3.134;
      side.box(-0.026, 0.489, end, 0.429, 0.061, 2.489, metal);
      side.box(-0.203, 0.47, end, 0.061, 0.077, 2.495, black);
      side.box(-0.237, 0.493, end, 0.022, 0.022, 2.494, cream);
      for (let k = -1; k <= 1; k++) {
        const z = end + 0.994 * k;
        side.box(-0.063, 0.521, z, 0.071, 0.279, 0.094, black);
        side.tube([-0.046, 0.52, z], [-0.046, 2.481, z], 0.024, cream, 8);
        side.tube([-0.046, 0.472, z], [-0.046, 0.663, z], 0.048, black, 8);
        side.tube([-0.046, 2.302, z], [-0.046, 2.528, z], 0.044, brass, 8);
      }
      for (const z of [end - 0.363, end + 0.357])
        side.tube([-0.05, 0.52, z], [-0.05, 2.457, z], 0.022, brass, 6);
    }
  }
  for (const s of sides) {
    const facing = s > 0 ? Math.PI : 0;
    truck(p.pivot(s * TRUCK_SPAN * 0.5, 0, 0));
    const q = p.pivot(s * 1.917, 0, 0, facing);
    q.box(0, 1.636, 0, 0.091, 1.784, 1.973, oak);
    q.box(-0.062, 1.624, 0, 0.071, 1.641, 0.693, yellow);
    for (let j = -1; j <= 1; j++) q.box(-0.108, 1.956, j * 0.608, 0.072, 0.684, 0.527, smoke);
    stepwell(p.pivot(4.393 * s, 0, 0, facing), id);
    operator(p.pivot(s * 3.598, 0.801, 0.007, facing), s === -1 ? id : 84 - id);
    benches(p.pivot(s * 2.654, 0, 0, facing));
  }
  roof(p);
}

export function cableCar(town, line, id, offset) {
  const origin = [-548, 0, -219 - id * 91];
  const p = town.batch('California ' + id, { shuttle: { origin, line, offset } }).pivot(...origin);
  coach(p, id);
}
