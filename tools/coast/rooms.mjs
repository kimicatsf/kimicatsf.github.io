// Beauty and depth share the RGBA texel. Depth is straight alpha with
// a nonzero floor, so canvas readback preserves dark foreground details.
import { staging, seats } from '../../coast/world/seats.mjs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { readFileSync, existsSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { output, ff, media, preview } from './garden/ink.mjs';

const n = 320,
  dim = n * 4;
const file = fileURLToPath(new URL('rooms.webp', media));
const directory = process.env.SET_DIR || mkdtempSync(join(tmpdir(), 'kimicat-sets-'));
const bake = fileURLToPath(new URL('./interiors/capture.py', import.meta.url));
const rgb = Buffer.alloc(3 * dim * dim),
  atlas = Buffer.alloc(4 * n * n * (32 + seats.length));
const positions = Buffer.alloc(3 * dim * dim);
const origin = (cell) => (cell % 4) * n + Math.floor(cell / 4) * n * dim;
function readFrames(path, side, count = 1) {
  const strips = execFileSync(
    ff,
    ['-v', 'error', '-i', path, '-frames:v', String(count), '-pix_fmt', 'rgba', '-f', 'rawvideo', 'pipe:1'],
    { maxBuffer: 8 << 20 },
  );
  if (strips.length !== side * side * 4 * count) throw Error('Missing view for ' + path);
  return strips;
}
// Store every transparent plate with coverage multiplied into its colour.
// The mip chain can then downsize and interpolate fine edges in one fetch.
function plate(strip, source, cell, slot, side) {
  const o = origin(cell) + ((slot * side) % n) + dim * side * Math.floor((slot * side) / n);
  const line = side * 8;
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      let red = 0,
        green = 0,
        blue = 0,
        alpha = 0;
      const index = (source * 4 * side * side + y * 4 * side + x * 2) * 4;
      for (const delta of [0, 4, line, line + 4]) {
        const i = index + delta,
          a = strip[i + 3];
        alpha += a;
        red += a * strip[i];
        green += a * strip[i + 1];
        blue += a * strip[i + 2];
      }
      const k = 4 * (o + y * dim + x);
      atlas[k] = Math.round(red / 1020);
      atlas[k + 1] = Math.round(green / 1020);
      atlas[k + 2] = Math.round(blue / 1020);
      atlas[k + 3] = Math.round(alpha * 0.25);
    }
}
try {
  if (!process.env.SET_DIR)
    execFileSync(
      process.env.BLENDER || 'blender',
      [
        '-b',
        '--factory-startup',
        '-t',
        '9',
        '--python-exit-code',
        '1',
        '--python',
        bake,
        '--',
        '--size',
        String(n),
        '--samples',
        '60',
        directory,
      ],
      { stdio: 'inherit' },
    );
  for (let i = 0; i < 16; i++) {
    const path = join(directory, String(i));
    const pixels = execFileSync(ff, [
      '-v',
      'error',
      '-i',
      path + '.png',
      '-pix_fmt',
      'rgb24',
      '-f',
      'rawvideo',
      'pipe:1',
    ]);
    const depth = readFileSync(path + '.depth');
    if (depth.length !== n * n || pixels.length !== n * n * 3) throw Error('Wrong room size for ' + path);
    const o = origin(i);
    for (let j = 0; j < 4; j++) {
      const slide = path + '-props' + j + '.png';
      if (!existsSync(slide)) continue;
      const pixels = readFrames(slide, n);
      if (j === 1 && staging[i][0] === 0.22) {
        const sill = readFrames(path + '-sill.png', n);
        const span = n * 4 * 112;
        if (pixels.some((v, k) => k < span && k % 4 === 3 && v > 4))
          throw Error('Pot leaves over shelf texture ' + i);
        pixels.set(sill.subarray(0, span));
      }
      plate(pixels, 0, 16 + i, j, 160);
    }
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const k = y * n + x,
          j = o + y * dim + x;
        for (let a = 0; a < 3; a++) {
          rgb[j * 3 + a] = atlas[j * 4 + a] = pixels[k * 3 + a];
          positions[j * 3 + a] = depth[k];
        }
        atlas[j * 4 + 3] = depth[k];
      }
  }
  preview('interiors', rgb, dim, dim);
  preview('interior-depth', positions, dim, dim);
  seats.forEach(([id, ...target], cell) => {
    const base = join(directory, String(id));
    const centre = JSON.parse(readFileSync(base + '.seat', 'utf8'));
    if (target.some((x, i) => Math.abs(x - centre[i]) > 1e-5))
      throw Error('Update the window lens for ' + id);
    const strip = readFrames(base + '-%d.png', 160, 15);
    for (let j = 0; j < 15; j++) plate(strip, j, 32 + cell, j, 80);
  });
  output(file, atlas, dim, n * (8 + seats.length / 4), 86, 'rgba');
  console.log('16 furnished rooms and eight multi-angle portraits,', statSync(file).size, 'bytes');
} finally {
  if (!process.env.SET_DIR) rmSync(directory, { recursive: true, force: true });
}
