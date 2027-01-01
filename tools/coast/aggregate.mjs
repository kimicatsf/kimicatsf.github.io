// Bake relative height at the scale of individual stones. Keep the
// centimetre-scale washboard in the shared suspension/mesh survey.
// node tools/coast/aggregate.mjs <cache with *_disp_1k.jpg>
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
const ffmpeg = process.env.FFMPEG || 'ffmpeg';
const size = 1024,
  area = size * size;
const cache = process.argv[2];
const target = fileURLToPath(new URL('../../coast/media/heights.webp', import.meta.url));
const run = (args, input) => execFileSync(ffmpeg, ['-v', 'error', ...args], { input, maxBuffer: 12 * area });

// Wrapped separable box, transposing as we go. Always subtract a
// local average instead of giving the repeated tile its own horizon.
function across(data, r) {
  const out = new Float32Array(area);
  const mask = size - 1;
  for (let row = 0; row < size; row++) {
    const start = row * size;
    let sum = 0;
    for (let i = -r; i <= r; i++) sum += data[start + (i & mask)];
    for (let i = 0; i < size; i++) {
      out[i * size + row] = sum / (2 * r + 1);
      sum += data[start + ((i + r + 1) & mask)] - data[start + ((i - r) & mask)];
    }
  }
  return out;
}
function pack(key, span, radius) {
  const scan = run([
    '-i',
    resolve(cache, key + '_disp_1k.jpg'),
    '-pix_fmt',
    'gray',
    '-frames:v',
    '1',
    '-f',
    'rawvideo',
    'pipe:1',
  ]);
  if (scan.length !== area) throw Error('Use 1024 by 1024 height maps');
  let low = scan;
  for (let i = 0; i < 3; i++) low = across(across(low, radius), radius);
  const result = Buffer.alloc(area);
  for (let i = 0; i < area; i++)
    result[i] = Math.max(0, Math.min(255, Math.round(102 + (scan[i] - low[i]) / span)));
  return result;
}
// The 4 m tar scan and 2 m gravel scan both represent about 24 mm
// from black to white, from comparison to the scanned normals. Pack
// 5.28 and 14.4 mm, respectively, with the average surface at 40%.
const bytes = run(
  [
    '-f',
    'rawvideo',
    '-s',
    '1024x2048',
    '-pix_fmt',
    'gray',
    '-i',
    'pipe:0',
    '-frames:v',
    '1',
    '-c:v',
    'libwebp',
    '-compression_level',
    '6',
    '-quality',
    '72',
    '-f',
    'webp',
    'pipe:1',
  ],
  Buffer.concat([pack('asphalt_04', 0.22, 11), pack('gravel_road', 0.6, 23)]),
);
if (process.argv.includes('--check')) {
  if (!readFileSync(target).equals(bytes)) throw Error('Rebake aggregate height maps');
} else writeFileSync(target, bytes);
console.log('Height stack', bytes.length, 'bytes');
