// Bake a tile of abrasion, fissures and tread. These three fields repeat
// at different physical scales. They do not describe the race in progress.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { clamp, randomStream, sat, smooth, TAU } from '../../coast/core/math.mjs';
import { noise } from '../../coast/world/noise.mjs';

const n = 1024;
const paint = Buffer.alloc(n * n * 3);
const rand = randomStream(239923);
const pick = (a, b) => a + (b - a) * rand();
const bell = () => rand() + rand() + rand() - 1.5;

function add(i, j, c, v) {
  const k = ((j & (n - 1)) * n + (i & (n - 1))) * 3 + c;
  paint[k] = Math.round(paint[k] + (255 - paint[k]) * sat(v));
}
// Rubber from practice. The raised blocks touch more lightly at the
// margins of the print. Some are solid sliding burns, some are broken.
for (let run = 0; run < 61; run++) {
  const x = bell() * 132 + 512,
    y = rand() * n;
  const length = pick(22, 299),
    fade = pick(0.1, 0.3) * length;
  const w = pick(9.5, 15.2),
    offset = pick(74, 87);
  const oblique = bell() * 119,
    curve = bell() * 64,
    jump = pick(0, 64);
  const depth = run < 8 ? pick(0.59, 0.96) : pick(0.128, 0.36),
    lock = pick(0.45, 1);
  const pitch = pick(0.34, 0.92),
    sign = rand() < 0.5 ? 1 : -1;
  for (const side of [-1, 1]) {
    const bs = pick(0.5, 1);
    for (let j = 0; j < length; j++) {
      const f = j / length;
      const u = x + side * offset + oblique * (f - 0.5) + curve * f * (1 - f) * 2 + 2 * noise(j * 0.02, jump);
      const density = depth * bs * smooth(0, fade, j) * smooth(length, length - fade, j);
      const pad = 0.92 + 0.41 * noise(j * 0.038, jump + 31);
      for (let i = Math.floor(u - w - 2); i < u + w + 2; i++) {
        const z = (i - u) / w;
        const t = 1 - smooth(0.86, 1.05, Math.abs(z));
        if (!t) continue;
        const groove = Math.abs(Math.sin(z * 6.94));
        const block = smooth(-0.81, -0.275, Math.cos(j * pitch + z * 1.7 * sign));
        const edge = 0.69 + 0.31 * smooth(0.04, 0.61, groove);
        const v = (0.77 + 0.29 * rand()) * t * density * (lock + (1 - lock) * block) * edge;
        add(i, (y + j) | 0, 0, v * pad);
      }
    }
  }
}

// Veins through the damaged pavement. The second and third branches are
// fainter and finer than their parent. Use subpixel distance coverage.
function line(x, y, ang, len, r, opacity, depth) {
  const d = pick(0.47, 0.91);
  let a = ang;
  for (let i = 0; i < len; i++) {
    a += bell() * 0.57 + (ang - a) * 0.21;
    const s = smooth(len, len * 0.35, i) * 0.7 + 0.3;
    x += Math.cos(a) * d;
    y += Math.sin(a) * d;
    const radius = r * (0.72 + 0.28 * s) * pick(0.64, 1.23);
    for (let j = Math.floor(y - radius); j < y + radius + 1; j++)
      for (let k = Math.floor(x - radius); k < x + radius + 1; k++) {
        const width = Math.hypot(k - x, j - y);
        add(k, j, 1, (radius + 0.74 - width) * opacity * 0.74 * s);
      }
    if (depth && i > 4 && rand() < 0.029) {
      const sign = rand() < 0.5 ? -1 : 1;
      line(x, y, a + sign * pick(0.61, 1.5), rand() * 91 + 9, r * 0.51, opacity * 0.79, depth - 1);
    }
  }
}

for (let i = 0; i < 71; i++) {
  let x = rand() * n,
    y = rand() * n;
  line(x, y, rand() * TAU, pick(27, 277), pick(0.46, 1.45), pick(0.33, 1), 2);
}

// Two shallow tracks and occasional zigzag tire edges in compacted grit.
// The shader adds the changing centre and the physics rut depth.
for (let i = 0; i < 21; i++) {
  const len = pick(22, 561),
    start = pick(0, n);
  const dx = pick(-78, 78),
    track = bell() * 59;
  const strength = pick(0.26, 0.97);
  const width = pick(14, 24),
    swing = pick(-54, 54);
  const phase = pick(0, 80),
    period = pick(0.8, 1.45);
  for (let j = 0; j < len; j++) {
    const t = j / len;
    const base = 512 + track + dx * t + Math.sin(t * 3.14) * swing;
    const weight = smooth(0, 0.12, t) * smooth(1, 0.91, t) * strength;
    const s = weight * (0.74 + 0.37 * noise(j * 0.024, phase));
    for (const side of [-1, 1])
      for (let k = -Math.ceil(width); k <= width; k++) {
        const f = k / width;
        const edge = smooth(1, 0.68, Math.abs(f));
        if (!edge) continue;
        const teeth = smooth(-0.4, 0.75, Math.sin(period * j + Math.abs(f) * 3));
        const w = 0.18 + 0.72 * teeth + 0.17 * Math.sin(f * 24);
        const center = base + side * 117;
        add(Math.floor(center + k), Math.floor(start + j), 2, w * edge * s * pick(0.6, 1));
      }
  }
}
// Soft deposit of fine stones at the side of the racing line.
for (let j = 0; j < n; j++)
  for (let i = 0; i < n; i++) {
    const d = Math.abs(i - 512) / 512;
    const edge = smooth(0.26, 0.48, d) * smooth(0.98, 0.76, d);
    const clump = clamp(0.28 + noise(i * 0.062, j * 0.043) * 0.64, 0.0, 0.92);
    if (edge && rand() < 0.079) add(i, j, 0, edge * rand() * clump);
  }
const path = fileURLToPath(new URL('../../coast/media/traces.webp', import.meta.url));
execFileSync(
  process.env.FFMPEG || 'ffmpeg',
  [
    '-y',
    '-loglevel',
    'error',
    '-f',
    'rawvideo',
    '-s',
    n + 'x' + n,
    '-pix_fmt',
    'rgb24',
    '-i',
    'pipe:0',
    '-c:v',
    'libwebp',
    '-compression_level',
    '6',
    '-quality',
    '92',
    '-frames:v',
    '1',
    path,
  ],
  { input: paint },
);
