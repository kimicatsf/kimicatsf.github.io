import { clamp } from '../core/math.mjs';
import { media } from '../view/stage.mjs';
import { COLS, ROWS, COUNT, TILE, LEVELS, unpackSplits } from './relief.mjs';

export const WEST = -576,
  NORTH = -384,
  STEP = 2;
export const UNIT = 32;
export { COLS, ROWS, COUNT } from './relief.mjs';
export const EAST = WEST + STEP * (COLS - 1),
  SOUTH = NORTH + STEP * (ROWS - 1);

// The same grid supports terrain, props, coast foam and camera clearance.
// Heights are encoded in 1/32 metres. Store the difference from the plane
// through three neighbours. Flat water and constant grades cost one symbol.
export function unpackElevation(input) {
  const heights = new Float32Array(COUNT);
  let k = 0;
  for (let i = 0; i < COUNT; i++) {
    let v = input[k++];
    if (v & 128) {
      v = (v & 127) | (input[k++] << 7);
      if (v & 16384) v = (v & 16383) | (input[k++] << 14);
    }
    const delta = (v >>> 1) ^ -(v & 1);
    const above = i >= COLS && i % COLS ? heights[i - COLS] - heights[i - COLS - 1] : 0;
    heights[i] = (i % COLS ? heights[i - 1] : 0) + above + delta / UNIT;
  }
  if (k !== input.length) throw new Error('Incorrect terrain length');
  return heights;
}

export function decodeTerrain(bytes) {
  const n = bytes.length - Math.ceil(COUNT / 8);
  return new HeightField(unpackElevation(bytes.subarray(0, n)), unpackSplits(bytes.subarray(n)));
}
export class HeightField {
  constructor(y, split) {
    this.split = split;
    this.y = y;
  }
  at(x, z) {
    const xi = (x - WEST) / STEP,
      zi = (z - NORTH) / STEP;
    if (xi < 0 || zi < 0 || xi >= COLS - 1 || zi >= ROWS - 1) return -32;
    if (this.split) {
      const col = ((xi / TILE) | 0) * TILE,
        row = ((zi / TILE) | 0) * TILE;
      const u = (xi - col) / TILE,
        v = (zi - row) / TILE;
      const origin = col + row * COLS,
        side = TILE * COLS,
        first = u + v < 1;
      let a = origin + (first ? side : TILE),
        b = origin + (first ? TILE : side);
      let c = origin + (first ? 0 : side + TILE);
      let wa = first ? v : 1 - v,
        wb = first ? u : 1 - u;
      // Subdivision replaces one endpoint by the shared midpoint.
      // Carry the barycentric weights down to the visible triangle.
      for (let level = 0; level < LEVELS; level++) {
        const m = (a + b) >> 1;
        if (!this.split[m]) break;
        const wc = 1 - wa - wb;
        if (wa >= wb) {
          b = a;
          a = c;
          wb = wa - wb;
          wa = wc;
        } else {
          a = b;
          b = c;
          wa = wb - wa;
          wb = wc;
        }
        c = m;
      }
      const y = this.y;
      return y[a] * wa + y[b] * wb + y[c] * (1 - wa - wb);
    }
    const u = xi | 0,
      v = zi | 0;
    const i = u + v * COLS;
    const a = xi - u,
      b = zi - v,
      y = this.y;
    // Full-resolution survey before the optional mesh has been built.
    if (a + b < 1) return y[i] + a * (y[i + 1] - y[i]) + b * (y[i + COLS] - y[i]);
    return (
      y[i + COLS + 1] + (1 - a) * (y[i + COLS] - y[i + COLS + 1]) + (1 - b) * (y[i + 1] - y[i + COLS + 1])
    );
  }
  slope(x, z) {
    return Math.hypot(this.at(x + 2, z) - this.at(x - 2, z), this.at(x, z + 2) - this.at(x, z - 2)) * 0.25;
  }
  grid(x, z) {
    return (
      clamp(Math.round((x - WEST) / STEP), 0, COLS - 1) +
      COLS * clamp(Math.round((z - NORTH) / STEP), 0, ROWS - 1)
    );
  }
}

export async function readTerrain() {
  const raw = await fetch(media('headlands.bin'));
  if (!raw.ok) throw new Error('Cannot read headland survey');
  const stream = raw.body.pipeThrough(new DecompressionStream('gzip'));
  const source = new Uint8Array(await new Response(stream).arrayBuffer());
  return decodeTerrain(source);
}
