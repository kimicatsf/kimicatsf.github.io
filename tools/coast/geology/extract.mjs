import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scan, ready, size } from './scan.mjs';
import { pack } from '../scene/pack.mjs';
import { media, output, mosaic } from '../garden/ink.mjs';

const dir = resolve(process.argv[2]);
await ready;
const turns = Math.PI / 2;
const list = [
  ['rock_face_01', 0, [6740, 1526, 286]],
  ['rock_face_02', 0, [7140, 1580, 267]],
  ['boulder_01', turns, [2534, 486, 104]],
  ['coastal_cliff_02', 0, [13100, 3510, 921]],
  ['coast_land_rocks_02', turns, [8312, 1732, 421]],
  ['namaqualand_boulder_06', turns, [2164, 476, 107]],
];
const batches = [],
  cells = [];
for (const [id, args] of list.entries()) {
  const result = scan(dir, ...args, id);
  batches.push(...result.batches);
  cells.push(result.surface);
}
const { w, h, pixels } = mosaic(cells, size, 3);
output(fileURLToPath(new URL('facets.webp', media)), pixels, w, h, 86);
await pack({ batches }, new URL('outcrops.bin', media));
