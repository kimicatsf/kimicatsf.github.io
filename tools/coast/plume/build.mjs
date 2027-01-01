// Four independent simulations into two flipbooks. The filenames refer
// to optical depth with ±X response and view centroid with ±Y response.
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
const run = promisify(execFile);
const cc = process.env.CXX || 'c++',
  ffmpeg = process.env.FFMPEG || 'ffmpeg';
const source = fileURLToPath(new URL('./eddy.cpp', import.meta.url));
const tmp = await mkdtemp(join(tmpdir(), 'kimi-fluid-'));
const width = 128,
  area = width * width * 3,
  side = width * 8;
const output = ['density', 'centroid'].map((name) =>
  fileURLToPath(new URL('../../../coast/media/' + name + '.webp', import.meta.url)),
);
const sheets = output.map(() => Buffer.alloc(side * side * 3));

async function burst(i) {
  const path = join(tmp, 'v' + i + '.bin');
  const { stdout } = await run(join(tmp, 'eddy'), [String(i), path]);
  const rows = stdout.trim().split('\n');
  console.log('Cell', i, rows[0], rows.at(-1));
  const bytes = await readFile(path);
  if (bytes.length !== 32 * area) throw Error('Unexpected volume');
  for (let k = 0; k < 16; k++) {
    const x = k % 8,
      y = i * 2 + Math.floor(k / 8);
    for (let j = 0; j < width; j++)
      for (let c = 0; c < 2; c++) {
        const a = area * (k * 2 + c) + j * width * 3;
        const b = 3 * ((y * width + j) * side + x * width);
        bytes.copy(sheets[c], b, a, a + width * 3);
      }
  }
}
async function compress(bytes, i) {
  const raw = join(tmp, 'map' + i + '.rgb');
  const path = join(tmp, 'map' + i + '.webp');
  await writeFile(raw, bytes);
  await run(ffmpeg, [
    '-y',
    '-loglevel',
    'error',
    '-f',
    'rawvideo',
    '-s',
    side + 'x' + side,
    '-pix_fmt',
    'rgb24',
    '-i',
    raw,
    '-c:v',
    'libwebp',
    '-quality',
    i === 0 ? '95' : '92',
    '-compression_level',
    '6',
    '-frames:v',
    '1',
    path,
  ]);
  const data = await readFile(path);
  if (data.length > 485000) throw Error('Map too large');
  const { stdout } = await run(
    ffmpeg,
    ['-loglevel', 'error', '-i', path, '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'],
    { encoding: 'buffer', maxBuffer: bytes.length * 2 },
  );
  let err = 0;
  for (let j = 1; j < bytes.length; j += 3) err += (bytes[j] - stdout[j]) ** 2;
  const rms = Math.sqrt((err * 3) / bytes.length);
  if (!(rms < 6)) throw Error('Map differs from bake ' + rms);
  console.log(i, data.length, 'bytes, central channel RMS', rms.toFixed(3));
  return data;
}
try {
  await run(cc, ['-O3', '-std=c++17', '-Wall', '-Wextra', '-Werror', source, '-o', join(tmp, 'eddy')]);
  await Promise.all([0, 1, 2, 3].map(burst));
  const maps = await Promise.all(sheets.map(compress));
  if (process.argv.includes('--check')) {
    const original = await Promise.all(output.map((path) => readFile(path)));
    if (maps.some((bytes, i) => !original[i].equals(bytes)))
      throw Error('Different rendering toolchain or changed simulation');
  } else await Promise.all(output.map((path, i) => writeFile(path, maps[i])));
} finally {
  await rm(tmp, { recursive: true, force: true });
}
