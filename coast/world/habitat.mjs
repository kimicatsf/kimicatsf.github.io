import { randomStream, TAU, smooth, sat, mix } from '../core/math.mjs';
import { finish } from '../view/build.mjs';
import { keeperPath } from './headland.mjs';
import { biome } from './hills.mjs';
import { noise } from './noise.mjs';

// Four bands of planting follow each bank. The short cut behind the
// railing becomes clumps of fescue, then scrub, then open hillside.
// Work once in road space so this needs no download or height lookup
// in the render loop.
const field = [
  [380, 616, 1.03, 1.27],
  [623, 698, 0.82, 1.03],
  [988, 1045, 0.77, 0.94],
  [1045, 1189, 0.91, 1.04],
  [1189, 1308, 0.43, 0.48],
  [1308, 1538, 0.68, 0.54],
  [1538, 1668, 0.93, 0.78],
  [1668, 1810, 0.88, 1.11],
  [1810, 1974, 0.91, 1.16],
  [2374, 2421, 1.05, 0.81],
  [2619, 2775, 0.91, 1.12],
  [2775, 2974, 0.93, 1.24],
  [2974, 3124, 0.72, 0.91],
  [3124, 3207, 1.14, 1.14],
  [3207, 3432, 0.84, 0.91],
  [3432, 3546, 0.97, 1.07],
  [3546, 3635, 0.82, 1.23],
  [3635, 3779, 1.22, 1.25],
  [3779, 3951, 0.82, 0.97],
  [3951, 4087, 1.07, 1.08],
  [4087, 4139, 0.93, 1.09],
  [4139, 4197, 1.11, 0.91],
  [4197, 4241, 0.882, 1.12],
  [4241, 4266, 0.93, 0.75],
];
// Centreline, side, half-length and depth past the rail. Gold poppies,
// white buckwheat and bush lupine alternate at open, sunny turns.
const bloom = [
  [413, -1, 18, 5.3, 11],
  [488, 1, 37, 8, 14],
  [535, -1, 20, 11, 14],
  [650, 1, 12, 6, 15],
  [1090, 1, 23, 7, 11],
  [1161, -1, 34, 8, 14],
  [1401, 1, 29, 5.4, 15],
  [1516, 1, 20, 9, 11],
  [1617, -1, 29, 7, 14],
  [1740, -1, 42, 14, 14],
  [1792, 1, 17, 7.1, 11],
  [1851, 1, 18, 9, 15],
  [1910, -1, 21, 12, 11],
  [2636, 1, 12, 7, 11],
  [2703, -1, 31, 14, 15],
  [2771, -1, 11, 9, 14],
  [2861, 1, 25, 8, 11],
  [2931, -1, 24, 11, 14],
  [2961, 1, 16, 7, 14],
  [3060, 1, 43, 15, 15],
  [3150, -1, 23, 11, 11],
  [3209, 1, 31, 7.5, 14],
  [3314, -1, 24, 7, 14],
  [3377, 1, 27, 9, 15],
  [3440, 1, 13, 12, 11],
  [3513, -1, 34, 16, 14],
  [3589, 1, 31, 15, 14],
  [3656, -1, 16, 9, 15],
  [3773, 1, 16, 5, 11],
  [3829, 1, 22, 14, 14],
  [3901, -1, 29, 12, 11],
  [3975, 1, 15, 11, 15],
  [4037, -1, 13, 9, 14],
  [4102, -1, 18, 9, 11],
  [4117, 1, 14, 7.6, 15],
  [4178, -1, 29, 11, 14],
  [4187, 1, 21, 8.1, 11],
  [4210, -1, 23, 17, 15],
  [4234, -1, 23, 11, 14],
  [4249, 1, 12, 8, 14],
  [4259, -1, 10, 9, 11],
];

// Positive out runs away from the rail. A narrow inside tip, buildings
// on the waterfront and both tunnel portals are deliberate exclusions.
function radius(s, side) {
  // The western hairpin passes the rear of two blocks on the way in.
  // The left bank opens onto parkland after the last house at 4140.
  if (s >= 4009) {
    if (side < 0) {
      if (s < 4112) return Math.min(18, 11 + (4112 - s) * 0.124);
      if (s < 4144) return 7.4;
      if (s < 4246) return 34;
      return 17;
    }
    if (s < 4074) return 6.54;
    if (s < 4118) return 8.8;
    if (s < 4146) return 10.8;
    if (s < 4225) return 15;
    return 12.8;
  }
  if (side < 0) {
    if (s < 392) return 14;
    if (s > 578 && s < 704) return 22;
    if (s < 1032 && s > 980) return 27;
    if (s > 1371 && s < 1553) return 31;
    if (s > 1650 && s < 1718) return 25;
    if (s > 1961 && s < 2429) return 11;
    if (s > 2791 && s < 2871) return 26;
    if (s > 3110 && s < 3216) return 19;
    if (s > 3627 && s < 3782) return 23;
  } else {
    if (s < 467) return 12;
    if (s >= 678 && s < 722) return 8.23;
    if (s > 541 && s < 747) return 23;
    if (s > 971 && s < 1036) return 12;
    if (s > 1177 && s < 1220) return 7;
    if (s >= 1220 && s < 1297) return 2.07;
    if (s >= 1297 && s < 1349) return 9;
    if (s >= 1349 && s < 1539) return 6;
    if (s >= 1539 && s < 1672) return 11;
    if (s > 1950 && s < 2426) return 12;
    if (s > 3307 && s < 3375) return 44;
    if (s > 3563 && s < 3668) return 22;
    if (s > 3838 && s < 3950) return 37;
  }
  return 79;
}

// A loose spatial index in 24 m squares. Group by general scale
// to skip whole cells outside the current camera's useful range.
export const STRIDE = 12;
export const habitat = (road, terrain, print) => finish(sowField(road, terrain, print));
export function* sowField(road, terrain, print) {
  const bins = new Map(),
    counts = new Int32Array(8);
  const f = {};
  let random;
  const R = (a, b) => a + (b - a) * random();
  const hash = (x, z, g) => (Math.floor(x / 24) * 128 + Math.floor(z / 24)) * 4 + g;
  // A patch grown behind one barrier can spill across a second one
  // inside the faint double turn. Index overlapping road sections once
  // at startup. At four-metre sampling even the tightest bend needs
  // less than half a metre of allowance for the chord and crossfall.
  const reserve = new Map();
  for (let s = 0; s < road.length; s += 4) {
    const { x, z, left, right } = road.frame(s);
    for (let i = Math.floor((x - 21) / 24); i <= Math.floor((x + 21) / 24); i++) {
      for (let j = Math.floor((z - 21) / 24); j <= Math.floor((z + 21) / 24); j++) {
        const id = i * 128 + j;
        let list = reserve.get(id);
        if (!list) reserve.set(id, (list = []));
        list.push(x, z, Math.max(left, right) + 0.5);
      }
    }
  }
  function sow(s, side, out, id, h, w, dry, light) {
    road.frame(s, f);
    const d = side < 0 ? -f.left - out : f.right + out;
    const x = f.x - f.fz * d,
      z = f.z + f.fx * d;
    if (s >= 4009) {
      // Leave space at the end of the promenade and at the base of
      // the yellow direction boards. Nothing tall on the inside line.
      if (out + 0.43 * w > radius(s, side) || (x > -9.3 && z < 10.3)) return;
      if (out < 1.93 + 0.51 * w && h > 0.666 && s > 4160) return;
    }
    const floor = terrain.at(x, z);
    if (floor < 1.32 || keeperPath(x, z, w * 0.53)) return;
    if (out > 7) {
      const list = reserve.get(hash(x, z, 0) / 4);
      if (list) {
        const pad = 0.7 * w;
        for (let i = 0; i < list.length; i += 3)
          if ((x - list[i]) ** 2 + (z - list[i + 1]) ** 2 < (list[i + 2] + pad) ** 2) return;
      }
    }
    const group = id === 8 || id === 9 ? 2 : id === 12 || id === 13 ? 0 : 1;
    const cover = print?.sample(x, z) || 0;
    if (cover > 0.88 || (cover > 0.5 && random() < 0.61)) return;
    if (group === 2 && s > 1301 && s < 1539 && side > 0 && h > 1.13) return;

    let y = floor,
      dx,
      dz;
    if (out < 3.61) {
      const t = smooth(0.38, 3.55, out);
      y = Math.max(y, mix(road.surface(f, d - out * side) - 0.029 + out * side * f.bank, floor - 0.119, t));
      const cross = ((floor - y) / Math.max(1, 3.75 - out)) * side;
      dx = f.dy * f.fx - cross * f.fz;
      dz = f.dy * f.fz + cross * f.fx;
    } else {
      const unit = Math.min(1.28, 0.65 * h + 0.17),
        inv = 0.5 / unit;
      dx = (terrain.at(x + unit, z) - terrain.at(x - unit, z)) * inv;
      dz = (terrain.at(x, z + unit) - terrain.at(x, z - unit)) * inv;
    }
    const steep = dx * dx + dz * dz;
    if (steep > 1.03 || (steep > 0.39 && random() < steep * 0.93)) return;

    w = Math.min(w, Math.max(0.246, 1.32 * out));
    const key = hash(x, z, group);
    let bin = bins.get(key);
    if (!bin) {
      bin = { x: Math.floor(x / 24) * 24 + 12, y, z: Math.floor(z / 24) * 24 + 12, r: 18, group, items: [] };
      bins.set(key, bin);
    }
    const v = R(0, TAU);
    const lum = light * (1 - 0.49 * cover);
    const ht = h * (1 - 0.213 * steep);
    const power = R(0.59, 1.17);
    const floorY = y - Math.min(0.167, ht * (0.101 + 0.161 * steep));
    bin.items.push(x, floorY, z, id, Math.cos(v) * w, Math.sin(v) * w, ht, dry, dx, dz, lum, power);
    bin.r = Math.max(bin.r, Math.sqrt((y - bin.y) ** 2 + 288) + w + ht);
    counts[id - 8]++;
  }
  function verge(side, a, b, density) {
    random = randomStream(65712 + a * 111 + side * 53);
    const broad = (s) => s >= 3186 && s < 4056;
    for (let s = a + R(0.02, 0.27); s < b; s += R(0.169, 0.32)) {
      const scale = R(0.79, 1.21) * density;
      const g = broad(s) ? 1.18 : 1;
      if (random() < 0.72 * scale) {
        const o = R(0.21, 1.55),
          y = R(0.116, 0.401) * g;
        if (0.18 + noise(s * 0.21, side * 17.15) > 0.82 * random() - 0.48)
          sow(s, side, o, random() > 0.62 ? 12 : 13, y, y * R(0.92, 1.69), R(0.55, 0.97), R(0.76, 1.27));
      }
      for (let i = 0; i < 8; i++) {
        const o = R(0.91, Math.min(9.94, radius(s, side)));
        const patch = noise(s * 0.093, o * 0.26 + side * 11.4);
        const k = 0.64 * noise(s * 0.392, o * 0.481) + 0.78 * patch;
        if (k + 0.8 * scale < random() * 0.91) continue;
        const dry = sat(
          R(0.34, 0.832) + 0.31 * noise(s * 0.016 + 91, o * 0.076 + side * 4.56) + 0.23 * patch,
        );
        const y = g * R(0.216, 0.631) * (0.94 + 0.43 * k);
        sow(s, side, o, random() < dry ? 13 : 12, y, y * R(1.17, 2.45), dry, R(0.64, 1.11));
        if (k > 0.06 && random() < 0.632) {
          // Stolon spread. Shorter offsets fill out the crown and
          // follow a common patch of colour on the hillside.
          const sideShoots = Math.min(4, 1 + Math.floor(k * 2.11));
          for (let t = 0; t < sideShoots; t++) {
            const tt = R(0.19, 0.76),
              z = y * R(0.43, 0.917);
            const lateral = Math.min(radius(s, side), Math.max(0.53, o + R(-tt, tt)));
            sow(
              s + R(-tt, tt),
              side,
              lateral,
              random() < dry ? 13 : 12,
              z,
              z * R(1.57, 3.04),
              sat(dry + R(-0.136, 0.096)),
              R(0.62, 1.09),
            );
          }
        }
      }
    }
  }
  function hedge(side, a, b, density) {
    random = randomStream(22561 + a * 71 + side * 53);
    for (let s = a + R(0.09, 0.49); s < b; s += R(0.47, 1.24)) {
      const limit = radius(s, side);
      const outer = side < 0;
      const vista =
        outer &&
        ((s >= 467 && s < 595) ||
          (s >= 1016 && s < 1310) ||
          (s > 1570 && s < 1663) ||
          (s > 1705 && s < 1923) ||
          (s > 2642 && s < 2896) ||
          (s > 2991 && s < 3265) ||
          (s > 3321 && s < 3405) ||
          (s > 3772 && s < 3951));
      const cap = vista ? 0.77 : 1.08;
      for (let j = 0; j < 7; j++) {
        const out = R(1.58, Math.min(19, limit));
        if (out > limit || (out < 2.48 && j > 2)) continue;
        const u = s * 0.132 + side * 3.72,
          v = out * 0.187;
        const h = noise(u, v);
        const field = h * 0.72 + 0.52 * noise(1.22 * v, 12.3 + u * 0.441) + 0.31 * noise(2.74 * u, 1.57 * v);
        if (field < 0.104 + random() * 0.517 - 0.39 * (density - 1)) continue;
        const b = field + R(0.02, 0.65);
        const i = random();
        const id = i < 0.21 ? 10 : i < 0.47 ? 9 : 8;
        const ht = (id === 10 ? 0.54 : 0.91) * b * cap * R(0.86, 1.51);
        const w = ht * R(1.1, 1.68);
        const dry = sat(0.29 + 0.38 * noise(s * 0.031, side * 53.17 + 3.7) + R(-0.28, 0.38));
        sow(s, side, out, id, ht, w, dry, R(0.73, 1.21));
      }
    }
  }
  function moor(side, a, b, density) {
    random = randomStream(586318 + a * 23 + side * 113);
    for (let s = a + R(0.17, 1.18); s < b; s += R(0.76, 1.83)) {
      const limit = radius(s, side);
      if (limit < 9.5) continue;
      for (let j = 0; j < 8; j++) {
        const out = j < 3 ? R(9.27, Math.min(29, limit)) : R(17, limit);
        if (out > limit) continue;
        road.frame(s, f);
        const d = side < 0 ? -f.left - out : f.right + out;
        if (1 - d * f.k < 0.32) continue;
        const x = f.x - f.fz * d,
          z = f.z + f.fx * d;
        const dry = biome(x, z);
        const q = noise(0.057 * x, 0.072 * z) + 0.36 * noise(z * 0.113, x * 0.13);
        const axis = noise(0.148 * x, 0.145 * z);
        const e = q + 0.43 * axis + 0.24 * density;
        if (e < R(0.04, 0.68)) continue;
        const id = axis < -0.51 ? 13 : q > 0.52 ? 8 : 9;
        const h = R(0.81, 2.19) * (0.73 + 0.43 * e);
        sow(s, side, out, id, h, h * R(1.23, 1.89), dry, R(0.67, 1.09));
      }
    }
  }
  function flower([at, side, l, r, id]) {
    random = randomStream(92263 + at * 71 + side * 11);
    for (let k = 0; k < l * r * 0.52; k++) {
      const s = at + R(-l, l),
        out = R(1.33, r);
      const v = (s - at) / l,
        u = out / r;
      const patch = 0.73 * noise(0.201 * s, 0.341 * out) + 0.47 * noise(0.891 * s, 0.43 * out);
      if (v * v + u * u > 1.07 + patch || patch < -0.52) continue;
      for (let j = 0, n = R(2, 6); j < n; j++) {
        const q = s + R(-1.41, 1.41);
        const o = Math.max(0.91, out + R(-1.03, 1.03));
        const h = R(0.371, 0.803) * (1 + 0.27 * patch) * (id === 14 ? 0.91 : 1.34);
        sow(q, side, o, id, h, h * R(0.82, 1.57), R(0.05, 0.55), R(0.88, 1.22));
      }
    }
  }
  for (const [a, b, l, r] of field) {
    for (const side of [-1, 1]) {
      const density = side < 0 ? l : r;
      verge(side, a, b, density);
      hedge(side, a, b, density);
      moor(side, a, b, density);
      yield;
    }
  }
  // The public side of the race village is a bank of native scrub.
  // Keep clear of the service aprons on the far side of the approach.
  for (const [side, a, b] of [
    [1, 697, 744],
    [-1, 698, 709],
    [-1, 901, 984],
  ]) {
    verge(side, a, b, 1.11);
    hedge(side, a, b, 1.21);
  }
  flower([708, 1, 11, 5.43, 11]);
  flower([732, 1, 7, 4.23, 14]);
  flower([922, -1, 12, 6.28, 13]);
  for (const row of bloom) flower(row);
  // Longshore planting at the rounded bow of Aquatic Park. The
  // stone quay replaces the verge here, with salt-tolerant ground
  // cover on the exposed bluff and taller clumps at the retaining wall.
  random = randomStream(43077);
  for (let i = 0; i < 212; i++) {
    const at = R(1967, 1995),
      edge = R(4.3, 42);
    const id = random() < 0.41 ? 9 : 8;
    const size = R(0.77, 1.34);
    const species = random() < 0.71 ? 11 : 14;
    for (let j = 0; j < 12; j++) {
      const s = at + R(-3.1, 3.1),
        out = edge + R(-2.46, 2.46);
      if ((s > 1979.96 && out < 13.57) || s > 1984.75 + Math.abs(out - 26.8) * 0.26) continue;
      const shelter = smooth(1945, 1978, s) * smooth(1989, 1978, s);
      const shrub = j < 3 && size > 0.881;
      const h = shrub ? size * R(0.768, 1.592) * (1 + 0.549 * shelter) : R(0.282, 0.861);
      sow(
        s,
        -1,
        out,
        shrub ? id : j < 6 ? species : 12,
        h,
        h * R(1.25, 2.36),
        R(0.125, 0.533),
        R(0.724, 1.246),
      );
    }
  }
  // A second belt ties the slope to the lower, shaded side of the quay.
  for (let s = 1987; s < 2054; s += 0.213) {
    if (s > 2012 && s < 2024) continue;
    const h = R(0.829, 2.476);
    sow(
      s,
      -1,
      R(13.7, 15.209),
      random() > 0.56 ? 8 : 9,
      h,
      h * R(1.17, 1.446),
      R(0.1, 0.243),
      R(0.586, 0.961),
    );
  }
  const cells = [...bins.values()];
  let pace = 0;
  for (const p of cells) {
    if (++pace % 24 === 0) yield;
    p.items = new Float32Array(p.items);
    if (print) {
      const l = p.items;
      for (let k = 0; k < l.length; k += STRIDE) {
        const bush = p.group === 2;
        print.oval(
          l[k],
          l[k + 2],
          (bush ? 0.14 : 0.32) + (bush ? 1.02 : 0.812) * l[k + 6],
          bush ? 0.718 : p.group === 0 ? 0.347 : 0.26,
        );
      }
    }
  }
  return { cells, counts };
}
