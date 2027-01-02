// A conservative line-of-sight test against the actual triangulated
// surface. Take cross sections every 16 metres along each grid axis.
// Every triangle edge is axial or diagonal on this integer grid. All
// bends of a cross section therefore lie at integer sample positions.
import { WEST, NORTH, COLS, ROWS, STEP } from './height.mjs';

const stride = 8;
const spacing = STEP * stride;
const quant = 64;
const { min, max, floor, ceil, abs, clz32 } = Math;

// Store the minimum elevation of every interval of power-of-two
// length. A pair of overlapping intervals covers any shorter query.
function profiles(terrain, reflected, across) {
  const width = across ? ROWS : COLS;
  const rows = ((across ? COLS : ROWS) - 1) / stride;
  const block = width * rows;
  const minima = new Int16Array(block * (32 - clz32(width)));
  const limit = new Int16Array(rows).fill(-32768);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < width; i++) {
      const x = WEST + STEP * (across ? stride * j : i),
        z = NORTH + STEP * (across ? i : stride * j);
      // Share the smaller height at each sample. The line joining
      // two such samples stays at or below both triangulations.
      const low = floor(quant * min(terrain.at(x, z), reflected.at(x, z)));
      minima[j * width + i] = low;
      if (low > limit[j]) limit[j] = low;
    }
  }
  for (let level = 1, size = 1; size * 2 <= width; level++, size *= 2) {
    let p = block * (level - 1);
    for (let i = 0; i < block - size; i++, p++) minima[p + block] = min(minima[p], minima[p + size]);
  }
  return { width, rows, block, minima, limit };
}

function screened(table, from, lateral, delta, extent, low, high, base, roof) {
  const near = abs(delta) - extent;
  if (near < 23) return false;
  const far = abs(delta) + extent;
  const slope = (roof - base) / (roof > base ? near : far);
  const left = low / (low < 0 ? near : far),
    right = high / (high > 0 ? near : far);
  const { width, rows, block, minima, limit } = table;
  const sign = delta > 0 ? 1 : -1;
  let row = sign > 0 ? ceil((from + 9) / spacing) : floor((from - 9) / spacing);
  for (; row >= 0 && row < rows;) {
    const d = (row * spacing - from) * sign;
    if (d >= near - 1) break;
    const here = row;
    row += sign * (d > 315 ? 4 : d > 144 ? 2 : 1);
    const y = (base + slope * d) * quant;
    if (y >= limit[here]) continue;
    const first = floor((lateral + left * d) / STEP),
      last = ceil((lateral + right * d) / STEP);
    if (first < 0 || last >= width) continue;
    const level = 31 - clz32(last - first + 1);
    const i = here * width + block * level;
    if (minima[i + first] > y && minima[i + last + 1 - (1 << level)] > y) return true;
  }
  return false;
}

export class Sight {
  constructor(terrain, reflected = terrain) {
    this.reflected = reflected;
    this.terrain = terrain;
    this.alongX = profiles(terrain, reflected, true);
    this.alongZ = profiles(terrain, reflected, false);
  }
  set(x, y, z, radius = 0.3, reduced = false) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.ready = false;
    if (
      !(radius <= 2.5) ||
      y <= 0.16 ||
      x - radius <= WEST ||
      x + radius >= WEST + (COLS - 1) * STEP ||
      z - radius <= NORTH ||
      z + radius >= NORTH + (ROWS - 1) * STEP
    )
      return false;
    // Allow for the near clipping plane when a mirror or a low camera
    // sits over a ridge. Test the cells around the entire eye first.
    const surface = reduced ? this.reflected : this.terrain;
    for (let i = floor((x - radius) / STEP); i <= ceil((x + radius) / STEP); i++)
      for (let j = floor((z - radius) / STEP); j <= ceil((z + radius) / STEP); j++)
        if (surface.at(i * STEP, j * STEP) >= y - radius - 0.17) return false;
    this.ready = true;
    return true;
  }
  hidden(x, top, z, rx, rz) {
    if (!this.ready) return false;
    const u = x - this.x,
      v = z - this.z;
    // Expand both projected sides and lift the line a little. Never
    // count the submerged portion of terrain as an occluder.
    const roof = max(0.2, top) + 0.215;
    const base = this.y + 0.215;
    rx += 0.13;
    rz += 0.13;
    return abs(u) - rx > abs(v) - rz
      ? screened(this.alongX, this.x - WEST, this.z - NORTH, u, rx, v - rz, v + rz, base, roof)
      : screened(this.alongZ, this.z - NORTH, this.x - WEST, v, rz, u - rx, u + rx, base, roof);
  }
}
