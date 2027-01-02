import { randomStream, TAU, mix } from '../../../coast/core/math.mjs';
import { companies } from '../scene/cantonment.mjs';
import { safeForTree } from '../scene/footprint.mjs';
import { uplandLots, alleys, flowering } from '../scene/upland.mjs';
import { plots } from '../scene/heights.mjs';
import { waterfrontPalms } from '../scene/palms.mjs';
import { roof } from '../../../coast/world/ridge.mjs';
import { noise } from '../../../coast/world/noise.mjs';
import { BEARING, CROSSING } from '../../../coast/world/span.mjs';
import { keeperPath } from '../../../coast/world/headland.mjs';
import { tree } from '../../../coast/world/forest.mjs';

// Species are indices into the studio specimens. The drawn ellipses and
// roadside belts leave deliberate gaps at sight lines, junctions, cliffs,
// foundations and spectator areas.
const C = 0,
  W = 1,
  H = 2,
  E = 3,
  P = 4,
  D = 5,
  F = 6,
  O = 7;
const cypress = [C, C, H, W, C, W],
  pine = [H, H, P, P, P, C],
  gum = [E, E, E, E, H, P],
  park = [H, E, H, P, O, O, C];
const radius = [3.93, 4.1, 3.39, 2.69, 2.93, 3.26, 2.36, 3.88];

export function planting(road, terrain) {
  const rng = randomStream(1177177);
  const R = (a, b) => mix(a, b, rng());
  const gate = road.frame(CROSSING);
  const ux = Math.cos(BEARING),
    uz = Math.sin(BEARING);
  const plants = [],
    space = new Map();
  const sites = road.frames.filter((_, i) => i % 14 === 0);
  function nearest(x, z) {
    let best = Infinity,
      at = 0;
    for (const p of sites) {
      const d = (x - p.x) ** 2 + (z - p.z) ** 2;
      if (d < best) {
        best = d;
        at = p.s;
      }
    }
    return road.project(x, z, at);
  }
  function grow(
    species,
    x,
    z,
    size,
    angle = R(-Math.PI, Math.PI),
    height = size * R(0.867, 1.19),
    forced = false,
    hint = 0,
  ) {
    const palm = species === D || species === F;
    const bent = species === W;
    const y = terrain.at(x, z);
    if (y < 4 || terrain.slope(x, z) > (forced ? 0.63 : bent ? 0.64 : 0.47)) return;
    const f = nearest(x, z);
    const gap = Math.abs(f.d) - (f.d > 0 ? f.right : f.left);
    const lean = (Math.sin(angle) * f.fx - Math.cos(angle) * f.fz) * Math.sign(f.d);
    if (gap < (palm ? 0.91 : bent ? 3.3 + size * Math.max(0, 1.52 - lean * 4.7) : 1.71 + size * 0.96)) return;
    const s = f.s,
      a = x - gate.x,
      b = z - gate.z;
    if (!forced) {
      if (s < 389 && gap < 67) return;
      if (s > 565 && s < 995 && gap < 53) return;
      if (s > 1167 && s < 1590 && gap < 94) return;
      if (s > 1969 && s < 2422 && gap < 67) return;
      if (s > 2404 && s < 2634 && gap < 17) return;
      if (s > 2952 && s < 3107 && f.d < 0 && gap > 16) return;
      if (s > 4091 && gap < 51) return;
      if (hint && Math.abs(s - hint) > 122 && gap < 44) return;
    }
    const u = a * ux + b * uz,
      v = b * ux - a * uz;
    if (u < 27 && u > -316 && Math.abs(v) < 27) return;
    const ix = Math.floor(x / 13),
      iz = Math.floor(z / 13),
      r = radius[species] * size;
    for (let i = ix - 1; i <= ix + 1; i++)
      for (let j = iz - 1; j <= iz + 1; j++) {
        const others = space.get(i * 128 + j);
        if (!others) continue;
        for (const q of others) if ((q.x - x) ** 2 + (q.z - z) ** 2 < (q.r + r) ** 2) return;
      }
    const k = ix * 128 + iz;
    if (!space.has(k)) space.set(k, []);
    space.get(k).push({ x, z, r });
    const p = tree(
      species,
      x,
      y - (palm ? 0.028 : 0.153) * height,
      z,
      size,
      angle,
      height,
      R(0.78, 1.242),
      R(0.73, 1.24),
      rng() < 0.5,
    );
    const dist = 2.23 * size;
    p.sx = (terrain.at(x + dist, z) - terrain.at(x - dist, z)) / (2 * dist);
    p.sz = (terrain.at(x, z + dist) - terrain.at(x, z - dist)) / (2 * dist);
    plants.push(p);
  }
  function roadTree(s, d, id, size, angle, height, forced = true) {
    const pt = road.frame(s);
    const x = pt.x - d * pt.fz,
      z = pt.z + d * pt.fx;
    grow(id, x, z, size, angle, height, forced, s);
  }
  const specimens = [
    // The crest frames the bridge before the descent.
    [387, -14.1, C, 0.91, -0.84, 1.13],
    [401, 14.7, H, 0.89, 0.12, 1.13],
    [424, -22.5, H, 1.194, 1.35],
    [437, 16.7, W, 1.076, 1.42],
    [480, -15, C, 0.728, 0.63],
    [513, 15.4, C, 1.19, 0.722],
    [546, 15, H, 0.953, 0.789, 1.12],
    [985, 19.4, P, 1.18],
    [1022, 15.4, H, 0.915],
    [1077, 14.6, E, 0.852],
    [1136, 18, C, 1.246, 0.54],
    [1613, -16.8, W, 0.896, 0.25],
    [1610, 17, H, 1.08],
    [1644, 14.86, C, 1.067, 1.36],
    [1701, 15.4, W, 0.877, 1.21],
    [1737, -19.61, W, 0.74, 1.83],
    [1789, 17.44, C, 1.067, -0.732],
    [1834, -15.62, C, 0.737, -1.93],
    [1880, 16.71, P, 1.06],
    [1910, 15.864, E, 0.932],
    [2385, 22.46, P, 1.117],
    [2411, -18.71, H, 0.937],
    [2639, 16.91, H, 1.259],
    [2682, -19.8, C, 1.133, 0.84],
    [2712, 14.4, C, 1.16, 1.12],
    [2756, -15.4, W, 0.847, 2.71],
    [2783, -16.43, W, 1.051, 2.61],
    [2814, 20.72, C, 1.11],
    [2868, -16.31, C, 1.073, 1.37],
    [2887, 14.5, H, 0.946],
    [2918, -18.44, W, 0.86, 2.261],
    [2958, 14.9, H, 1.042, 1.963],
    [3021, -16.31, C, 0.97, 0.931],
    [3083, -15.93, W, 0.846, 3.1],
    [3148, 14.52, E, 0.967, -1],
    [3178, -14.36, H, 1.053],
    [3217, 17.48, C, 1.148, 0.572],
    [3246, -15.46, W, 0.938, -2.91],
    [3300, -16.76, W, 0.871, -2.41],
    [3352, 15.68, C, 0.886, 0.471],
    [3414, -15.88, C, 0.671, 2.133],
    [3472, 14.97, W, 1.08, -1.92],
    [3520, -21.66, W, 0.79, -2.643],
    [3561, 17.37, C, 1.068, -1.86],
    [3613, -17.43, W, 0.84, -2.85],
    [3654, 12.92, E, 0.839],
    [3666, -13.13, E, 0.931],
    [3738, -15.71, E, 1.029],
    [3771, 14.847, H, 0.957],
    [3807, -15.201, W, 0.787, -1.91],
    [3868, -16.63, W, 0.836, -1.912],
    [3924, 14.21, C, 0.975, 0.174],
    [3967, -15.37, W, 1.029, -0.969],
    [4014, 14.7, H, 1.22],
    [4044, -14.6, H, 1.056],
    [4068, 15.3, C, 1.07, 0.363],
    [4102, -15.3, W, 0.71, -1.41],
    [4138, 16.77, O, 0.87, 0.61],
    [4165, -16.8, C, 0.721, 0.74],
    [4212, 16.9, W, 0.846, 1.32],
    [4231, -19.408, E, 0.921, 1.866],
    [4254, -14.735, H, 1.067, 2.115],
  ];
  for (const item of specimens) roadTree(...item);
  // Palms planted in rows alongside the waterfront. The height rhythm
  // changes where the rows cross a pier entrance.
  for (const [s, d] of waterfrontPalms()) {
    if (d < 0) roadTree(s, d, D, R(0.91, 1.036), R(0, TAU), R(0.87, 1.18));
    else roadTree(s, d, F, R(0.91, 1.067), R(0, TAU), R(0.74, 1.17));
  }
  function belt(a, b, d0, d1, n, types, lo = 0.56, hi = 1.116) {
    for (let j = 0; j < n; j++) {
      const s = R(a, b),
        d = R(d0, d1),
        id = types[Math.floor(rng() * types.length)];
      const angle = id === W ? (d > 0 ? R(-1.8, 0.21) : R(-3.11, 2.71)) : R(0, TAU);
      roadTree(s, d, id, R(lo, hi), angle, undefined, false);
    }
  }
  belt(387, 458, -16, -89, 55, park);
  belt(398, 626, 13, 66, 124, pine);
  belt(464, 523, -12, -48, 30, cypress, 0.5, 0.96);
  belt(967, 1148, 16, 54, 131, gum);
  belt(1116, 1193, 17, 78, 45, pine);
  belt(1591, 1664, 15, 44, 27, cypress);
  belt(1694, 1813, 17, 57, 58, pine);
  belt(1814, 1991, 13, 68, 153, gum);
  belt(2351, 2444, 21, 86, 83, pine);
  belt(2468, 2691, 17, 97, 125, park);
  belt(2471, 2664, -19, -49, 72, cypress, 0.5, 1.06);
  belt(2631, 2944, 14, 65, 201, cypress);
  belt(2663, 2793, -14, -27, 33, cypress, 0.47, 0.856);
  belt(2842, 2938, -14, -33, 25, cypress, 0.636, 1.08);
  belt(2920, 3017, 16, 45, 59, pine);
  belt(3079, 3236, -13, -57, 93, cypress);
  belt(3021, 3257, 13, 72, 201, gum);
  belt(3255, 3358, 17, 67, 23, pine, 0.53, 0.89);
  belt(3430, 3514, 17, 49, 42, cypress);
  belt(3560, 3647, 19, 76, 42, pine);
  belt(3632, 3788, -14, -52, 101, gum, 0.723, 1.22);
  belt(3617, 3794, 13, 87, 239, gum, 0.63, 1.24);
  belt(3771, 3845, 14, 48, 39, cypress);
  belt(3932, 4092, 13, 78, 108, pine);
  belt(3947, 4092, -13, -76, 161, cypress);
  function copse(x, z, rx, rz, n, types, lo = 0.52, hi = 1.21) {
    for (let i = 0; i < n; i++) {
      const a = R(0, TAU),
        r = Math.sqrt(rng());
      const u = x + rx * Math.cos(a) * r,
        v = z + rz * Math.sin(a) * r;
      const id = types[Math.floor(rng() * types.length)];
      const height = noise(u * 0.073, v * 0.059);
      if (0.51 * height + noise(u * 0.022, v * 0.019) * 0.32 < r * 0.72 - 0.83) continue;
      grow(id, u, v, R(lo, hi) * (0.94 + 0.163 * height));
    }
  }
  copse(82, -118, 253, 89, 657, pine);
  copse(375, -100, 71, 73, 185, park);
  copse(607, 108, 131, 68, 433, gum);
  copse(831, 212, 187, 83, 521, pine);
  copse(987, 322, 106, 91, 289, cypress);
  copse(122, 306, 214, 167, 539, pine);
  copse(-6, 541, 134, 97, 408, cypress);
  copse(344, 348, 123, 102, 351, gum);
  copse(28, 128, 113, 76, 257, park);
  copse(1131, 181, 51, 64, 73, pine);
  copse(671, 336, 123, 54, 133, park);
  // Plant above the arched lid, which shares a plan footprint with
  // the road but has a separate field for roots and ground contact.
  const lid = roof(road, terrain);
  function settle(p, y) {
    const t = p.width * 1.89;
    const { x, z } = p;
    p.sx = (lid.at(x + t, z) - lid.at(x - t, z)) / (2 * t);
    p.sz = (lid.at(x, z + t) - lid.at(x, z - t)) / (2 * t);
    p.y = y - Math.max(p.width, p.height) * 0.196;
  }
  const raised = [];
  for (const p of plants) {
    const y = lid.at(p.x, p.z);
    if (y > terrain.at(p.x, p.z) + 0.1) {
      settle(p, y);
      raised.push(p);
    }
  }
  for (let i = 0; i < 312; i++) {
    const s = R(2431, 2608);
    const d = R(-36, 46);
    const { px: x, pz: z, y: base } = road.at(s, d);
    const y = lid.at(x, z);
    if (y < base + 12.1 || noise(x / 16, z / 24) < -0.533) continue;
    const species = park[Math.floor(rng() * park.length)];
    const width = R(0.522, 0.984);
    if (raised.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < ((p.width + width) * 3.38) ** 2)) continue;
    const p = tree(
      species,
      x,
      y,
      z,
      width,
      R(0, TAU),
      width * R(0.93, 1.21),
      R(0.77, 1.13),
      R(0.73, 1.09),
      rng() < 0.5,
    );
    settle(p, y);
    if (Math.hypot(p.sx, p.sz) > 0.697) continue;
    raised.push(p);
    plants.push(p);
  }
  // Leafy gaps between the apartment terraces. Add these last to
  // keep the existing forest's seed sequence stable.
  for (const [a, b, d] of [
    [2015, 2087, 46.7],
    [2098, 2140, 51.9],
    [2140, 2190, 71.7],
    [2189, 2264, 61.8],
    [2200, 2280, 85],
    [2259, 2304, 65.6],
    [2312, 2330, 49.1],
    [2359, 2384, 43],
    [2318, 2372, 87],
    [2305, 2345, 70.2],
  ]) {
    for (let s = a; s < b; s += R(6.1, 14.21)) {
      const id = park[Math.floor(rng() * park.length)];
      roadTree(s, d + R(-1.3, 1.3), id, R(0.51, 0.803), R(-3, 3), R(0.672, 1.058));
    }
  }
  const { lots } = uplandLots(road, terrain);
  const clear = (x, z, r) => lots.every((b) => safeForTree(b, x, z, r));
  // Trim the old background forest to the actual houses and terraces.
  const urban = plots(road, terrain).flat();
  const old = plants.filter((p) => {
    if (p.x < -87 || p.x > 489 || p.z < -149 || p.z > 236) return true;
    return clear(p.x, p.z, 1.63);
  });
  plants.length = 0;
  plants.push(...old);
  for (const [s, d, id, w, h] of alleys) {
    const f = road.at(s, d);
    const y = terrain.at(f.px, f.pz) - 0.12;
    const p = tree(id, f.px, y, f.pz, w, R(-3, 3), h, R(0.867, 1.292), R(0.92, 1.311), rng() < 0.5);
    p.sx = f.fx * f.dy;
    p.sz = f.fz * f.dy;
    plants.push(p);
  }
  for (const [s, d, id, w, h] of flowering) {
    const f = road.at(s, d);
    if (clear(f.px, f.pz, 1.576)) roadTree(s, d, id, w, R(-3, 3), h);
  }
  // Spacing on steep ground is horizontal. Leave side streets open
  // for a view into the park and across the racing cut.
  for (const [a, b, d0, d1, count] of [
    [-4, 354, -111, -39, 576],
    [5, 362, 42, 142, 1049],
    [-16, 46, 20, 42, 44],
    [81, 101, -35, -19, 27],
    [88, 114, 24, 41, 18],
    [212, 276, -57, -37, 63],
    [338, 399, 25, 84, 82],
    [321, 381, -48, -29, 41],
    [179, 202, 22, 44, 22],
    [285, 303, 27, 43, 19],
    [4040, 4261, -58, -17, 114],
    [4168, 4241, 14, 37, 44],
  ]) {
    for (let i = 0; i < count; i++) {
      const s = R(a, b),
        d = R(d0, d1),
        f = road.at(s, d);
      if (!clear(f.px, f.pz, 1.545)) continue;
      const id = park[Math.floor(rng() * park.length)];
      roadTree(s, d, id, R(0.452, 0.842), R(-3, 3), R(0.72, 1.21));
    }
  }
  // Monterey cypress behind the quarters, gum trees along the bank.
  // Leave an open view to the bridge from the timing line.
  const season = randomStream(400707);
  const S = (a, b) => mix(a, b, season());
  function hillside(x, z, nx, nz, density, list, lo, hi) {
    for (let i = 0; i < density; i++) {
      const a = S(-Math.PI, Math.PI),
        r = Math.sqrt(season());
      const u = x + nx * r * Math.cos(a),
        v = z + nz * r * Math.sin(a);
      const width = S(lo, hi);
      if (companies.some((f) => f.gap(u, v) < 1 + 2.1 * width)) continue;
      const f = nearest(u, v);
      if (f.d > 0) {
        if (f.s > 747 && f.s < 798 && f.d < 39.86) continue;
        if (f.s >= 798 && f.s < 957 && f.d < 49.7) continue;
        if (f.s >= 957 && f.s < 981 && f.d < 35.953) continue;
      } else if (f.s > 711 && f.s < 904 && f.d > -41) continue;
      const id = list[Math.floor(season() * list.length)];
      grow(id, u, v, width, S(-pi, pi), width * S(0.813, 1.171), true);
    }
  }
  const pi = Math.PI;
  hillside(618, 43, 20, 44, 56, pine, 0.593, 1.263);
  hillside(632, 95, 41, 29, 93, gum, 0.619, 1.21);
  hillside(672, 129, 27, 41, 58, cypress, 0.58, 1.14);
  hillside(684, 154, 67, 34, 84, gum, 0.587, 1.114);
  hillside(733, 183, 56, 30, 65, pine, 0.51, 1.31);
  hillside(790, 169, 36, 24, 92, cypress, 0.502, 1.132);
  hillside(833, 216, 64, 42, 97, gum, 0.427, 1.14);
  hillside(906, 166, 56, 29, 79, pine, 0.651, 1.148);
  hillside(684, 22, 42, 30, 71, park, 0.653, 1.19);
  hillside(772, 36, 56, 39, 86, cypress, 0.476, 1.073);
  hillside(875, 45, 16, 20, 17, cypress, 0.463, 0.712);
  for (const [s, d, id, w] of [
    [677, 17.65, H, 0.88],
    [690, 17.32, C, 0.742],
    [718, 16.41, O, 0.58],
    [726, 19.81, E, 0.697],
    [733, 24.18, C, 0.811],
    [739, 25.26, W, 0.78],
    [743, 16.24, C, 0.667],
    [759, 42.59, H, 0.824],
    [791, 43.71, C, 0.687],
    [797, 27.16, H, 1.03],
    [800, 20.22, C, 0.672],
    [959, 39.48, E, 0.783],
    [970, 38.19, H, 0.991],
    [981, 26.77, W, 0.898],
    [692, -23.27, H, 0.994],
    [699, -16.78, O, 0.912],
    [701, -32.19, H, 0.753],
    [712, -13.67, P, 0.772],
    [742, -39.56, C, 0.828],
    [747, -35.78, H, 0.929],
    [841, -41.671, C, 0.594],
    [889, -39.758, H, 0.747],
  ])
    roadTree(s, d, id, w, S(-1.64, 0.26), w * S(0.91, 1.209));
  // Wind-pruned silhouettes on the inland lip of the western bend.
  // Keep their stochastic tint separate from all earlier plantings.
  for (const specimen of [
    [4194, -37.8, W, 0.975, -0.43, 0.841],
    [4215.6, -53.3, W, 1.038, 1.07, 0.973],
    [4218.8, -46.8, H, 0.731, 0.58, 0.591],
    [4220.5, -52.9, C, 0.87, 0.18, 0.72],
    [4224.9, -45.1, O, 0.631, 0.319, 0.6],
    [4250.1, -29.1, W, 0.946, -1.21, 0.908],
    [4262.4, -22.6, O, 0.713, 2.94, 0.653],
  ])
    roadTree(...specimen);
  // Under the murals, use low shrubs to keep the art visible from
  // the approach. The gaps above them frame the last reveal at dusk.
  for (const p of plants) {
    if (p.x < 13 || p.x > 332 || p.z < 8 || p.z > 122) continue;
    // The kitchen garden faces the return road across the hairpin.
    // Clip a low cypress below the sill of the first feather painting.
    if (p.x > 222 && p.x < 230 && p.z > 96 && p.z < 101) {
      p.species = W;
      p.height = 0.271;
      p.width = 0.342;
      continue;
    }
    const f = road.project(p.x, p.z, p.x + 6);
    if (
      (f.d > 12 && f.d < 36 && f.s > 18 && f.s < 54.5) ||
      (f.d > 24 && f.d < 37 && f.s > 286 && f.s < 310)
    ) {
      const peak = [10, 8.1, 15, 26.1, 19.6, 13.6, 15.8, 11.5][p.species];
      const limit = f.d > 30 ? 5.13 : 3.93;
      const multiplier = Math.min(1, limit / (p.height * peak));
      p.height *= multiplier;
      p.width *= Math.sqrt(multiplier);
    }
  }
  return plants.filter((p) => {
    if (keeperPath(p.x, p.z, 3 + 1.7 * p.width)) return false;
    if (p.x < 551 && p.z < 267 && !clear(p.x, p.z, 0.81)) return false;
    if (
      p.x > 558 &&
      p.x < 962 &&
      p.z > 15 &&
      p.z < 217 &&
      companies.some((q) => q.gap(p.x, p.z) < 1.46 * p.width)
    )
      return false;
    if (p.x < 630 || p.z < 227 || p.z > 534) return true;
    return !urban.some(({ o, F, R }) => {
      const x = p.x - o[0],
        z = p.z - o[2];
      const longitudinal = x * F[0] + z * F[2];
      const transverse = x * R[0] + z * R[2];
      return longitudinal > -3.768 && longitudinal < 12.262 && Math.abs(transverse) < 5.761;
    });
  });
}
