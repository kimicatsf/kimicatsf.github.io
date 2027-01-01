// Beauty and depth share the RGBA texel. Depth is straight alpha with
// a nonzero floor, so canvas readback preserves dark foreground details.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { readFileSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { output, ff, media, preview } from './garden/ink.mjs';

const n = 320,
  dim = n * 4;
const file = fileURLToPath(new URL('rooms.webp', media));
const directory = process.env.SET_DIR || mkdtempSync(join(tmpdir(), 'kimicat-sets-'));
const bake = fileURLToPath(new URL('./interiors/capture.py', import.meta.url));
const rgb = Buffer.alloc(3 * dim * dim),
  atlas = Buffer.alloc(4 * dim * dim);
const positions = Buffer.alloc(3 * dim * dim);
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
    const o = (i % 4) * n + Math.floor(i / 4) * n * dim;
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
  output(file, atlas, dim, dim, 86, 'rgba');
  console.log('16 room views with axial depth,', statSync(file).size, 'bytes');
} finally {
  if (!process.env.SET_DIR) rmSync(directory, { recursive: true, force: true });
}
