// Garden boxes on balconies, native poppies in the park and old-style
// high-pressure hydrants. Planting respects the measured sidewalk grade.
import { paint, tint, STEEL, TILE, SIDING, STUCCO, CONCRETE, BRICK } from './kit.mjs';
import { algae, white, oak, cream, charcoal, granite } from './storefront.mjs';
import { randomStream, TAU } from '../../../coast/core/math.mjs';
import { streetSite } from './street.mjs';
import { parcels, datum, bayDimensions, stoop } from './steiner.mjs';
import { relief, cast } from './letters.mjs';

const leaf = paint('4b692e', STUCCO, 0.902, 0.482);
const garden = paint('789638', STUCCO, 0.849, 0.332);
const shine = paint('9baf47', STUCCO, 0.763, 0.456);
const olive = paint('254835', STUCCO, 0.762, 0.487);
const dirt = paint('4a3d2d', STUCCO, 0.924, 0.737);
const rose = paint('d94256', STUCCO, 0.792, 0.222, 0, 0.023);
const blush = paint('ed7974', STUCCO, 0.741, 0.163, 0, 0.041);
const poppy = paint('ffad29', STUCCO, 0.767, 0.12, 0, 0.068);
const amber = paint('d16423', STUCCO, 0.768, 0.126, 0, 0.056);
const gold = paint('b98855', STEEL, 0.337, 0.349, 0.676);
const clay = paint('a06251', TILE, 0.73, 0.471);
const limestone = paint('dbcdb0', CONCRETE, 0.745, 0.52);
const pavers = paint('a67d69', BRICK, 0.771, 0.622);
const plank = paint('885534', SIDING, 0.691, 0.463);
const paper = paint('bdc5b1', STUCCO, 0.711, 0.327);
const putty = paint('d2c6aa', STEEL, 0.435, 0.441, 0.413);
const bottle = paint('22322d', STEEL, 0.39, 0.27, 0.481);
const jade = paint('305e55', STEEL, 0.544, 0.23, 0.267);
const blue = paint('3e789d', STEEL, 0.546, 0.256, 0.336);
const red = paint('b7382d', STEEL, 0.471, 0.229, 0.25);
const signs = [-1, 1];
export function leafFan(p, seed, size, plants, flowerHead) {
  const rng = randomStream(seed);
  const petals = [rose, blush, poppy, amber, cream];
  const ends = [];
  for (let j = 0; j < plants; j++) {
    const u = TAU * ((j * 0.6035) % 1),
      length = (0.47 + 0.61 * rng()) * size;
    const x = Math.cos(u) * length,
      z = Math.sin(u) * length;
    const h = 0.112 * size + (0.617 - 0.34 * (length / size) + 0.631 * rng()) * size;
    const base = [x * 0.127, 0, z * 0.127],
      width = (0.139 + 0.193 * rng()) * size;
    const offset = width / length;
    const left = [x * 0.45 + z * offset, h * 0.87 - 0.037, z * 0.45 - x * offset],
      right = [x * 0.45 - z * offset, h * 0.87 - 0.037, z * 0.45 + x * offset];
    const top = [x, h * (0.43 + 0.681 * rng()), z];
    const ridge = [x * 0.536, h * 1.067, z * 0.536];
    const light = [shine, leaf, garden, olive][j % 4];
    const back = [olive, olive, leaf, olive][j % 4];
    for (const pts of [
      [base, left, ridge],
      [ridge, left, top],
      [base, ridge, right],
      [ridge, top, right],
    ]) {
      p.face(pts, back);
      p.face(pts.reverse(), light);
    }
    if (flowerHead && j % 5 === 0) ends.push([x * 0.674, h * 1.13, z * 0.674]);
  }
  for (const [k, [x, y, z]] of ends.entries()) {
    const q = p.pivot(x, y, z, rng() * TAU, rng() - 0.5, rng() - 0.5);
    const outer = petals[(k % 2) + (flowerHead - 1) * 2] || cream;
    const r = (0.112 + 0.094 * rng()) * size;
    q.tube([0, -r * 0.77, 0], [0, 0.047, 0], r * 0.389, outer, 7, r, false);
    for (let j = 0; j < 6; j++) {
      const s = q.pivot(0, 0, 0, (TAU * j) / 6);
      s.face(
        [
          [0, 0, 0],
          [r * 0.767, r * 0.408, r * 0.751],
          [r * 1.67, r * 0.591, 0],
          [r * 0.767, r * 0.371, -r * 0.751],
        ],
        j % 2 ? outer : tint(outer, 1.114),
      );
    }
    q.tube([0, 0.002, 0], [0, 0.058, 0], r * 0.387, poppy, 6, r * 0.168);
  }
}

export function windowBox(p, kind) {
  p.box(0, 0.102, 0, 0.341, 0.271, 1.779, kind === 1 ? algae : plank);
  p.box(0, 0.231, 0, 0.41, 0.079, 1.876, kind === 1 ? cream : oak);
  p.box(0, 0.281, 0, 0.344, 0.044, 1.783, dirt);
  for (let i = -1; i <= 1; i++) {
    const z = i * 0.598;
    leafFan(p.pivot(-0.04, 0.297, z, 0.173 * i), 1426 + kind * 87 + i, 0.374, 18, kind);
    p.box(-0.188, 0.11, z, 0.049, 0.271, 0.068, kind === 1 ? paper : bottle);
    p.beam([0.149, -0.32, z], [-0.145, -0.068, z], 0.073, 0.073, charcoal);
  }
}
function urn(p, kind) {
  const pot = (h0, h1, a, b, mat) => p.tube([0, h0, 0], [0, h1, 0], a, mat, 12, b);
  const mat = kind === 2 ? clay : limestone;
  pot(-0.109, 0.071, 0.337, 0.349, granite);
  pot(0.059, 0.106, 0.293, 0.296, mat);
  pot(0.104, 0.251, 0.292, 0.191, mat);
  pot(0.249, 0.369, 0.191, 0.382, mat);
  pot(0.343, 0.708, 0.347, 0.483, mat);
  pot(0.696, 0.763, 0.531, 0.529, mat);
  pot(0.734, 0.781, 0.43, 0.43, dirt);
  for (const s of signs) {
    const q = p.pivot(0, 0, 0, s > 0 ? TAU / 2 : 0);
    relief(q, -0.432, 0.548, 0, 0.319, gold, 0.113);
  }
  leafFan(p.pivot(0, 0.783, 0), 291 + kind, 0.628, 35, kind);
}
function hydrant(p, cap) {
  const ring = (h0, h1, a, b, c, n = 10) => p.tube([0, h0, 0], [0, h1, 0], a, c, n, b);
  ring(-0.072, 0.065, 0.244, 0.239, charcoal);
  ring(0.058, 0.235, 0.189, 0.158, putty);
  ring(0.226, 0.274, 0.197, 0.211, cream);
  ring(0.271, 0.89, 0.174, 0.16, white);
  ring(0.821, 0.873, 0.21, 0.218, putty, 12);
  ring(0.87, 0.922, 0.217, 0.205, cap, 12);
  ring(0.915, 1.072, 0.201, 0.127, cap, 12);
  ring(1.066, 1.116, 0.13, 0.061, cap, 12);
  ring(1.104, 1.182, 0.055, 0.057, charcoal, 6);
  for (let k = -1; k <= 1; k++) {
    const q = p.pivot(0, k ? 0.657 : 0.467, 0, k * TAU * 0.226);
    const a = k ? 0.088 : 0.135;
    q.tube([-0.099, 0, 0], [-0.215, 0, 0], a * 1.06, cream, 9, a);
    q.tube([-0.197, 0, 0], [-0.268, 0, 0], a * 0.97, putty, 10);
    q.tube([-0.253, 0, 0], [-0.341, 0, 0], a * 0.748, cap, 8, a * 0.611);
    q.tube([-0.318, 0, 0], [-0.367, 0, 0], a * 0.374, bottle, 6);
    q.beam([-0.299, -0.019, 0.034], [-0.273, -0.221, 0.093], 0.015, 0.019, metal);
    q.beam([-0.269, -0.23, 0.092], [-0.156, -0.081, 0.089], 0.017, 0.015, metal);
  }
}
const metal = paint('565044', STEEL, 0.384, 0.41, 0.5);

function square(town, at) {
  const p = town.batch('Alamo Square garden', { to: 287 });
  const beds = [[], []],
    urns = [];
  for (const [a, b] of [
    [183.9, 204.9],
    [211.84, 217.346],
    [230.1, 244.25],
    [249.07, 268.44],
    [273.9, 279.3],
  ]) {
    const n = Math.ceil((b - a) / 3.71);
    for (let j = 0; j < n; j++) {
      const s = a + ((b - a) * (j + 0.5)) / n;
      const w = ((b - a) / n) * (1 + town.road.frame(s).k * 18.9);
      const q = at(s, -18.541, 1.334, true, true).inBatch(p);
      q.box(0.093, -0.172, 0, 2.079, 1.478, w + 0.013, pavers);
      q.box(-0.971, 0.379, 0, 0.167, 0.178, w + 0.023, granite);
      for (const x of [-0.921, 1.091]) q.box(x, 0.604, 0, 0.261, 0.101, w + 0.033, limestone);
      q.box(0.081, 0.562, 0, 1.857, 0.115, w, dirt);
      beds[j % 2].push(q.pivot(0, 0.596, 0));
    }
    for (const s of [a, b]) {
      const q = at(s, -18.548, 1.339, true).inBatch(p);
      q.box(0.014, -0.51, 0, 2.46, 2.575, 0.671, granite);
      q.box(0.024, 0.832, 0, 2.607, 0.121, 0.792, limestone);
      urns.push(q.pivot(-0.738, 0.89, 0));
    }
  }
  const stairs = at(246.69, -19.313, 1.36, true).inBatch(p);
  for (let j = 0; j < 22; j++) {
    const x = j * 0.384,
      h = 0.12 + 0.151 * j;
    stairs.box(x, h / 2 - 0.687, 0, 0.392, h + 1.374, 3.882, granite);
    stairs.box(x - 0.107, h, 0, 0.21, 0.071, 3.924, limestone);
  }
  for (const side of signs) {
    const q = stairs.pivot(0, 0, side * 1.913);
    for (let j = 0; j <= 6; j++) {
      const x = 1.318 * j,
        h = x * 0.393;
      q.tube([x, h - 0.312, 0], [x, h + 1.054, 0], 0.053, bottle, 8);
    }
    q.beam([-0.361, 0.889, 0], [8.117, 4.219, 0], 0.079, 0.084, jade);
    q.beam([-0.053, 0.493, 0], [7.995, 3.661, 0], 0.056, 0.049, jade);
  }
  // Continue to the actual bank. The uphill edge of the landing
  // disappears into the terrain at different points on either side.
  for (let j = 0; j < 6; j++) {
    const x = 8.257 + 1.26 * (j + 0.5);
    stairs.box(x, 1.519, 0, 1.267, 3.547, 3.94, pavers);
    stairs.box(x, 3.296, 0, 1.231, 0.068, 3.881, limestone);
  }
  for (const side of signs) {
    const q = stairs.pivot(0, 0, 1.892 * side);
    for (let j = 0; j < 6; j++)
      q.tube([8.046 + j * 1.268, 3.219, 0], [8.046 + j * 1.268, 4.218, 0], 0.051, bottle, 8);
    q.beam([8.043, 4.217, 0], [14.417, 4.217, 0], 0.078, 0.084, jade);
    q.beam([8.031, 3.653, 0], [14.317, 3.653, 0], 0.057, 0.051, jade);
    q.box(11.028, 3.313, 0, 5.813, 0.162, 0.142, granite);
  }
  // Gateposts that follow the climb. The park sign faces down the course.
  const q = at(253.436, -17.212, 1.33, true).pivot(0, 0, 0, 0.406).inBatch(p);
  for (const s of signs) {
    q.box(0, 0.764, 1.962 * s, 0.261, 2.237, 0.228, jade);
    q.box(0, 1.913, 1.962 * s, 0.38, 0.128, 0.293, gold);
    q.tube([0, 1.95, 1.962 * s], [0, 2.13, 1.962 * s], 0.132, jade, 8, 0.024);
  }
  q.box(0, 1.206, 0, 0.169, 1.299, 4.256, cream);
  q.box(-0.093, 1.206, 0, 0.091, 1.198, 4.162, jade);
  cast(q, -0.151, 1.338, 0, 'ALAMO SQUARE', 0.248, cream, {
    spacing: 0.1,
    width: 3.556,
    depth: 0.018,
    resolution: 2,
  });
  cast(q, -0.151, 0.889, 0, 'SAN FRANCISCO', 0.136, cream, {
    spacing: 0.241,
    width: 2.328,
    depth: 0.016,
    resolution: 2,
  });
  for (let k = 0; k < 2; k++) {
    const block = town.repeat('Flowerbed ' + k, beds[k], { to: 136, probe: false, cast: false });
    for (let j = -1; j <= 1; j++)
      for (let i = 0; i < 2; i++) {
        const q = block.pivot(i === 0 ? -0.29 : 0.337, 0, j * 0.792, (k + j) * 2.135 + i);
        leafFan(q, 15419 + k * 67 + j + i * 3, 0.67, 25, k + 1);
      }
  }
  urn(town.repeat('Cornice urns', urns, { to: 139, probe: false }), 1);
}

function boxes(town) {
  const pots = [[], []],
    windows = [[], []];
  const rng = randomStream(711779);
  for (const { p, style, s, side } of parcels(town.road)) {
    const k = style % 2;
    const bed = (x, z) => {
      const frame = p.pivot(x, 0, z);
      const near = town.road.project(frame.o[0], frame.o[2], s);
      frame.o[1] = stoop(town.road, near.s, side) - 0.027;
      return frame;
    };
    if (style < 8) {
      const { box, floor, hall } = bayDimensions(style);
      windows[k].push(p.pivot(box ? -1.579 : -1.845, floor + 0.326, -1.547));
      if (rng() < 0.47) windows[1 - k].push(p.pivot(box ? -1.579 : -1.845, floor + 0.326 + hall, -1.547));
      pots[k].push(bed(-1.173, -3.947));
    } else if ([12, 15].includes(style)) {
      for (const sign of signs) pots[k].push(p.pivot(-0.72, 0.281, sign * 3.948));
    } else {
      if (style === 13 || style === 11) windows[k].push(p.pivot(-1.772, 3.357, -2.304));
      pots[k].push(bed(-0.938, style === 11 || style === 13 ? 3.166 : -3.578));
    }
  }
  for (let k = 0; k < 2; k++) {
    windowBox(town.repeat('Sill planting ' + k, windows[k], { to: 113, cast: false, probe: false }), 1 + k);
    urn(town.repeat('House pots ' + k, pots[k], { to: 114, probe: false, cast: false }), 1 + k);
  }
}
export function gardens(town) {
  const { road } = town;
  const at = (s, d, h, facing, tilt = false) =>
    streetSite(
      road,
      s,
      d,
      datum(road, s, Math.sign(d)) + h,
      facing,
      tilt ? road.frame(s).dy / (1 - d * road.frame(s).k) : 0,
    );
  square(town, at);
  boxes(town);
  for (const [kind, loc] of [
    [
      red,
      [
        [-1.509, -12.634],
        [105, -12.684],
        [133.8, 20.091],
        [245.6, 20.241],
      ],
    ],
    [
      jade,
      [
        [37.2, -12.413],
        [71.53, 19.219],
        [137, -12.472],
        [272.65, 19.342],
      ],
    ],
    [
      blue,
      [
        [86, -12.038],
        [186, -12.314],
        [279, -12.327],
        [359, 19.427],
      ],
    ],
  ]) {
    const spots = loc.map(([s, d]) => at(s, d, d > 0 ? 0.477 : 1.247, true));
    hydrant(town.repeat('Cast hydrants', spots, { to: 125, probe: false }), kind);
  }
}
