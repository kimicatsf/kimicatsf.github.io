// Construct the peninsula around the surveyed road. The course is never
// fitted to the land. Build: node tools/coast/elevate.mjs.
import { writeFileSync } from 'node:fs';
import { gradeSites } from './scene/foundations.mjs';
import { gzipSync } from 'node:zlib';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { Circuit } from '../../coast/core/ground.mjs';
import { band, clamp, mix, sat, smooth, wrap } from '../../coast/core/math.mjs';
import {
  COLS,
  ROWS,
  COUNT,
  WEST,
  NORTH,
  STEP,
  UNIT,
  HeightField,
  unpackElevation,
} from '../../coast/world/height.mjs';
import { noise, ridge } from '../../coast/world/noise.mjs';

import { TILE, LEVELS, packSplits, unpackSplits } from '../../coast/world/relief.mjs';

const layers = Array.from({ length: LEVELS }, () => []);
const right = TILE,
  bottom = COLS * TILE;
function tree(a, b, c, depth) {
  if (depth === LEVELS) return;
  const m = (a + b) >> 1;
  layers[depth].push(a, b, c, m);
  tree(c, a, m, depth + 1);
  tree(b, c, m, depth + 1);
}
tree(bottom, right, 0, 0);
tree(right, bottom, bottom + right, 0);

// Bound the vertical deviation, with tighter limits along the racing
// surface and on the high-water line. Evaluate levels inside out, so a
// child chosen by either side forces all its ancestors. This leaves the
// mountain profile still while the camera moves through a long corner.
export function chooseSplits(height, distance) {
  const split = new Uint8Array(COUNT);
  const allowance = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    const h = height[i],
      d = Math.max(0, distance[i]);
    allowance[i] = h < -4 ? 3.2 : Math.min(h < 3 ? 0.138 : 0.57, 0.053 + 0.00183 * d);
  }
  for (let level = LEVELS - 1; level >= 0; level--) {
    const layer = layers[level];
    const size = TILE * Math.pow(2, (1 - level) / 2);
    for (let r = 0; r < ROWS - 1; r += TILE)
      for (let k = r * COLS; k < r * COLS + COLS - 1; k += TILE) {
        for (let j = 0; j < layer.length; j += 4) {
          const m = k + layer[j + 3];
          if (split[m]) continue;
          const a = k + layer[j],
            b = k + layer[j + 1],
            c = k + layer[j + 2];
          if (level < LEVELS - 1 && (split[(a + c) >> 1] || split[(b + c) >> 1])) {
            split[m] = 1;
            continue;
          }
          const error = Math.abs(height[m] - 0.5 * (height[a] + height[b]));
          const e = allowance[m];
          if (error > e || size > Math.min(20, 4 + 36 * e)) split[m] = 1;
        }
      }
  }
  return split;
}

const road = new Circuit();
const grade = gradeSites(road);
// Exterior cross sections. Metres out to the sea, width of the built
// or graded shelf, rise of the outer bank, erodibility, and interior
// grading distance. Distances start at the outer edge of the barrier.
const coast = [
  [0, 194, 33, 5, 0.5, 54],
  [80, 212, 64, 13, 0.4, 42],
  [225, 234, 62, 18, 0.35, 41],
  [354, 247, 46, 17, 0.32, 49],
  [435, 216, 48, 8, 0.47, 38],
  [510, 168, 26, -2, 0.64, 32],
  [612, 91, 13, -1, 0.91, 22],
  [680, 74, 16, 5, 0.8, 36],
  [763, 124, 53, 3, 0.38, 51],
  [865, 108, 56, 1, 0.22, 65],
  [962, 83, 48, 0, 0.24, 56],
  [1046, 46, 14, -2, 0.62, 24],
  [1138, 28, 7, 0, 0.65, 17],
  [1220, 36, 12, 0, 0.7, 29],
  [1310, 63, 35, 0, 0.35, 22],
  [1380, 42, 15, 0, 0.35, 18],
  [1438, 33, 14, 0, 0.57, 13],
  [1520, 27, 6, 1, 0.68, 11],
  [1592, 26, 3, -2, 0.93, 11],
  [1665, 51, 7, -2, 0.77, 18],
  [1742, 73, 16, 3, 0.83, 16],
  [1812, 67, 9, 0, 0.7, 17],
  [1915, 51, 14, -4, 0.86, 23],
  [2003, 80, 29, 1, 0.54, 33],
  [2066, 80, 42, 0, 0.34, 45],
  [2167, 57, 42, 0, 0.11, 39],
  [2265, 51, 41, 0, 0.1, 38],
  [2345, 54, 44, 0, 0.15, 34],
  [2405, 64, 33, 2, 0.46, 28],
  [2478, 110, 35, 21, 0.86, 17],
  [2550, 130, 42, 29, 0.89, 13],
  [2625, 105, 29, 11, 0.88, 19],
  [2700, 74, 11, 2, 0.85, 24],
  [2808, 98, 21, 4, 0.86, 19],
  [2897, 73, 12, -1, 0.73, 22],
  [2960, 57, 14, 2, 0.91, 16],
  [3032, 45, 5, -3, 0.89, 14],
  [3100, 85, 23, 1, 0.79, 19],
  [3160, 108, 34, 8, 0.73, 11],
  [3233, 83, 16, 4, 1, 8],
  [3294, 45, 6, -2, 0.89, 7],
  [3372, 54, 5, -5, 0.88, 12],
  [3446, 82, 17, 4, 1, 6],
  [3506, 72, 12, 3, 0.98, 7],
  [3560, 53, 6, -1, 0.9, 12],
  [3614, 66, 12, -2, 0.85, 10],
  [3688, 112, 28, 16, 1, 6],
  [3735, 87, 25, 12, 1, 9],
  [3805, 54, 7, 0, 1, 7],
  [3864, 40, 3, -2, 0.83, 8],
  [3920, 64, 12, 4, 0.88, 11],
  [3972, 122, 18, 9, 0.91, 7],
  [4053, 114, 19, 2, 0.86, 13],
  [4114, 91, 26, 3, 0.83, 19],
  [4183, 115, 21, 6, 0.8, 23],
  [4247, 172, 26, 5, 0.6, 38],
];
function section(s) {
  const i = coast.findLastIndex((v) => s >= v[0]);
  const a = coast[i],
    b = coast[(i + 1) % coast.length];
  const q = (s - a[0]) / ((b[0] || road.length) - a[0]);
  const u = q * 0.5 + smooth(0, 1, q) * 0.5;
  return [0, ...a.slice(1).map((v, j) => mix(v, b[j + 1], u))];
}
function bump(x, z, cx, cz, rx, rz) {
  const a = (x - cx) / rx,
    b = (z - cz) / rz;
  return Math.exp(-a * a - b * b);
}
function interior(x, z) {
  const h =
    32 +
    // The short return winds around the toe of the hill. Keep the ridge inland
    // so the shoulder rounds off before the summit instead of forming a wall.
    49 * bump(x, z, 367, 389, 162, 181) +
    13 * bump(x, z, 159, 443, 102, 162) +
    42 * bump(x, z, 672, 226, 314, 141) +
    48 * bump(x, z, 1008, 272, 126, 116) +
    37 * bump(x, z, 327, 134, 236, 129) +
    24 * bump(x, z, 235, 572, 173, 116) -
    21 * bump(x, z, 825, 454, 217, 96);
  const qx = x + noise(x / 88, z / 174) * 18,
    qz = z + noise(z / 145, x / 56) * 16;
  return h + 19 * ridge(qx / 82, qz / 114) + 6 * noise(qx / 57, qz / 34);
}

// The nearest station at a steep bend can be on either side of a ridge.
// Select the closest chord globally, then use the high resolution spline
// only where the ground is close enough to meet the paved shoulder.
const cut = new Float64Array(COUNT).fill(Infinity);
const station = new Float64Array(COUNT);
const signed = new Float64Array(COUNT);
const limit = 345;
for (let s = 0; s < road.length; s += 4) {
  const a = road.frame(s),
    b = road.frame(Math.min(road.length, s + 4));
  const dx = b.x - a.x,
    dz = b.z - a.z,
    len = dx * dx + dz * dz;
  const minX = Math.max(0, Math.floor((a.x - limit - WEST) / STEP)),
    maxX = Math.min(COLS - 1, Math.ceil((a.x + limit - WEST) / STEP));
  const minZ = Math.max(0, Math.floor((a.z - limit - NORTH) / STEP)),
    maxZ = Math.min(ROWS - 1, Math.ceil((a.z + limit - NORTH) / STEP));
  for (let j = minZ; j <= maxZ; j++)
    for (let i = minX; i <= maxX; i++) {
      const idx = j * COLS + i;
      const x = WEST + i * STEP - a.x,
        z = NORTH + j * STEP - a.z;
      const f = sat((dx * x + dz * z) / len);
      const d = (x - dx * f) ** 2 + (z - dz * f) ** 2;
      if (d < cut[idx]) {
        station[idx] = Math.min(s + 4 * f, road.length - 0.0001);
        cut[idx] = d;
        signed[idx] = dx * z - dz * x;
      }
    }
}

const heights = new Float32Array(COUNT);
const nearest = new Float32Array(COUNT);
const shelf = new Float32Array(COUNT);
const sections = Array.from({ length: Math.ceil(road.length) + 1 }, (_, s) => section(wrap(s, road.length)));
const a = {};
for (let j = 0; j < ROWS; j++)
  for (let i = 0; i < COLS; i++) {
    const idx = j * COLS + i,
      x = WEST + STEP * i,
      z = NORTH + STEP * j;
    const d = Math.sqrt(cut[idx]),
      outside = signed[idx] < 0;
    if (!Number.isFinite(d) || d > 335) {
      heights[idx] = -26;
      nearest[idx] = 500;
      continue;
    }
    if (d < 28) road.project(x, z, station[idx], a);
    else road.frame(station[idx], a);
    const s = a.s;
    const [, width, sill, rise, rough, built] = sections[Math.round(s)];
    const delta = d - (outside ? a.left : a.right);
    nearest[idx] = delta;
    const run = Math.max(0, delta);
    const box = clamp(outside ? -d : d, -a.left, a.right);
    const edge = a.y + box * a.bank - 0.0105 * (Math.hypot(box, 1.3) - 1.3) - 0.47;
    shelf[idx] = edge;
    const chip = noise(x * 0.15, z * 0.15) * 0.175 + noise(z * 0.32, x * 0.32) * 0.16;
    const wide = noise(x * 0.039, z * 0.041);
    const weather = noise(x * 0.012, z * 0.017);
    let h = edge;
    if (outside) {
      const natural = rough * (1 - band(s, 2130, 2160, 2370, 2390));
      const surf = width + natural * (11 * weather + 5 * wide + 3 * noise(x * 0.092, z * 0.125));
      const lip = Math.max(sill, surf - (15 + natural * 36 + 0.41 * a.y));
      const face = smooth(Math.min(surf - 9, lip), surf + 11, run);
      const grass = (0.25 * wide + chip) * smooth(1.6, 8, run);
      const wave = natural * (13.6 * ridge(x / 42, z / 38) + 4.06 * weather);
      const bank =
        edge +
        rise * smooth(1, sill + 9, run) +
        wave * smooth(Math.min(sill, 6), Math.max(sill * 1.2, 24), run) +
        grass;
      h = mix(bank, -9 + 2 * natural * wide, face);
      h = mix(h, -26, smooth(surf + 12, surf + 64, run));
      const overlook =
        band(s, 461, 555, 598, 632) +
        band(s, 984, 1064, 1212, 1257) +
        band(s, 1461, 1521, 1692, 1785) +
        band(s, 1811, 1867, 1936, 2002) +
        band(s, 2672, 2742, 2811, 2872) +
        band(s, 2920, 2971, 3058, 3115) +
        band(s, 3206, 3249, 3402, 3443) +
        band(s, 3507, 3553, 3628, 3678) +
        band(s, 3735, 3801, 3897, 3943);
      const cliff =
        edge -
        0.29 * run -
        0.29 * Math.max(0, run - 8) +
        Math.min(1, run / 12) * (1.7 * wide + 2.1 * weather);
      h = mix(h, Math.min(h, Math.max(-24, cliff)), overlook * smooth(0, 7, run));
    } else {
      const urban =
        band(s, 24, 79, 475, 625) +
        band(s, 701, 760, 1003, 1076) +
        band(s, 1990, 2042, 2350, 2423) +
        band(s, 3822, 3910, 4111, 4148);
      const ledge = band(s, 2346, 2447, 2590, 2680);
      const fill = interior(x, z) + 8 * ledge;
      const near = edge + smooth(1, 18, run) * (urban * 0.68 * wide + chip + 0.37 * wide);
      const finish = built + mix(53, 85, urban) + 44 * band(s, 3144, 3390, 3840, 3981);
      const t = smooth(built * 0.41, finish, run);
      h = mix(near, fill, t);
      h +=
        smooth(1.6, 19, run) *
        (1 - t) *
        (1 - urban) *
        Math.min(17, Math.max(-6, fill - near)) *
        (0.34 + 0.21 * wide);
    }
    heights[idx] = h;
  }

// Smooth only the broader form. Closest-point discontinuities disappear
// without losing the windward ridges, cliff strata or road crossfall.
function wash(data, radius) {
  const horizontal = new Float32Array(COUNT),
    out = new Float32Array(COUNT);
  function sweep(src, dst, n, len, stride, next) {
    for (let j = 0; j < n; j++) {
      const start = j * next;
      let sum = 0;
      for (let i = -radius; i <= radius; i++) sum += src[start + Math.max(0, i) * stride];
      for (let i = 0; i < len; i++) {
        dst[start + i * stride] = sum / (radius * 2 + 1);
        sum +=
          src[start + Math.min(len - 1, i + 1 + radius) * stride] -
          src[start + Math.max(0, i - radius) * stride];
      }
    }
  }
  sweep(data, horizontal, ROWS, COLS, 1, COLS);
  sweep(horizontal, out, COLS, ROWS, COLS, 1);
  return out;
}
const smooth1 = wash(wash(heights, 3), 2);
const smooth2 = wash(wash(heights, 9), 6);
for (let i = 0; i < COUNT; i++) {
  const d = nearest[i],
    x = WEST + STEP * (i % COLS),
    z = NORTH + STEP * ((i / COLS) | 0);
  if (d > 330) {
    heights[i] = -26;
    continue;
  }
  let y = mix(heights[i], smooth1[i], 0.84 * smooth(5, 21, d));
  y = mix(y, smooth2[i], smooth(28, 92, d) * 0.91);
  y += smooth(5, 17, d) * smooth(-8, 9, y) * (0.096 * noise(x / 4, z / 3) + 0.27 * noise(z / 8, x / 11));
  y = mix(shelf[i], y, smooth(1.4, 4.5, d));
  heights[i] = Math.round(grade(x, z, y, d) * UNIT) / UNIT;
}

function encoded() {
  const words = [];
  for (let i = 0; i < COUNT; i++) {
    const prediction =
      (i % COLS ? heights[i - 1] : 0) +
      (i >= COLS && i % COLS ? heights[i - COLS] - heights[i - COLS - 1] : 0);
    const d = (heights[i] - prediction) * UNIT;
    let value = (d << 1) ^ (d >> 31);
    while (value > 127) {
      words.push(128 | (value & 127));
      value >>>= 7;
    }
    words.push(value);
  }
  return Uint8Array.from(words);
}
const raw = encoded(),
  mask = packSplits(chooseSplits(heights, nearest));
const payload = gzipSync(Buffer.concat([raw, mask]), { level: 9 });
const land = new HeightField(unpackElevation(raw), unpackSplits(mask));
for (let i = 0; i < COUNT; i++) if (heights[i] !== land.y[i]) throw new Error('Lossy height encoding');
let margin = Infinity;
for (let s = 0; s < road.length; s += 0.089) {
  const f = road.frame(s);
  for (const t of [-f.left, -f.left + 1, -f.half, -2, 0, 2, f.half, f.right - 1, f.right]) {
    const a = road.at(s, t);
    const d = a.h - land.at(a.px, a.pz);
    margin = Math.min(margin, d);
    if (d < 0.095) throw new Error('Landscape crosses the road at ' + [s, t, d]);
  }
}
writeFileSync(new URL('../../coast/media/headlands.bin', import.meta.url), payload);
console.log('Survey', payload.length, 'bytes. Minimum road clearance', margin);

if (process.env.ART) {
  const buf = Buffer.alloc(COUNT * 3);
  for (let i = 0; i < COUNT; i++) {
    const a = heights[i],
      d = nearest[i];
    const h = (heights[i + 1] - heights[i - 1]) / 4 || 0,
      k = (heights[i + COLS] - heights[i - COLS]) / 4 || 0;
    const light = (1.2 + h * 0.8 + k * 0.65) / Math.hypot(h, k, 1);
    let c =
      a < 0
        ? [43 + a * 0.9, 131 + a * 1.43, 166 + a * 1.35]
        : [127 * light + a * 0.27, 136 * light + a * 0.14, 87 * light + a * 0.24];
    if ((i % COLS) % 50 === 38 || Math.floor(i / COLS) % 50 === 42) c = c.map((v) => v * 0.83);
    if (d < 0) c = d < -3 ? [53, 39, 29] : [212, 194, 147];
    if (d < -8) c = station[i] > road.gravel ? [237, 105, 34] : [255, 239, 218];
    for (let j = 0; j < 3; j++) buf[i * 3 + j] = clamp(c[j], 0, 255);
  }
  execFileSync(
    process.env.FFMPEG || 'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-f',
      'rawvideo',
      '-s',
      COLS + 'x' + ROWS,
      '-pix_fmt',
      'rgb24',
      '-i',
      'pipe:0',
      '-frames:v',
      '1',
      resolve(process.env.ART, 'survey.png'),
    ],
    { input: buf },
  );
}
