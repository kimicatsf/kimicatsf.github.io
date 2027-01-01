import { exp } from './scalar.mjs';
import { G, clamp, smooth, sat, delta } from './math.mjs';
import { ROLL_RADIUS } from './tire.mjs';
import { DT } from './step.mjs';

// Pressure marks are expressed in station and lateral distance so a track
// follows camber, kerbs and the loop seam. Neutral grey is clean. Rubber
// darkens the surface. Tan material picked up off-line makes a pale track.
// Only Sweep affects forces. These thin films are a record of the lap.
export const WIDTH = 512;
export const PX = 16;
export const HEIGHT = 128;
export const PAGES = 256;
export const ROWS = HEIGHT * PAGES;
const columns = 16,
  tileWidth = WIDTH / columns,
  tileHeight = 16;
const tileCount = columns * (HEIGHT / tileHeight);
const neutral = 128;
const blank = new Uint8Array(tileWidth * tileHeight).fill(neutral);
const { abs, min, max, floor, ceil, round, sqrt } = Math;
const empty = Object.freeze({ tiles: new Array(tileCount).fill(null), revision: 0 });

export function rubberMark(w) {
  const distance = w.scrub / max(2.5, abs(w.u), abs(w.spin) * (w.radius ?? ROLL_RADIUS));
  const rubbing = smooth(0.65, 4.7, w.scrub) * smooth(1140, 8900, w.heat);
  const streak = smooth(0.058, 0.53, distance) * smooth(1.45, 5.1, w.scrub) * smooth(1290, 12500, w.heat);
  return min(1, 0.132 * rubbing + 0.927 * streak);
}

export class Transfer {
  constructor(road) {
    this.circumference = road.length;
    this.py = ROWS / road.length;
    this.blocks = new Array(PAGES).fill(empty);
    this.epoch = {};
    this.revision = 0;
  }
  checkpoint() {
    this.epoch = {};
    return this.blocks.slice();
  }
  restore(stamp) {
    this.epoch = {};
    this.blocks = stamp.slice();
    this.revision++;
  }
  blend(i, j, amount) {
    if (abs(amount) < 0.00391) return;
    const row = j & (ROWS - 1);
    const page = row >> 7;
    const id = ((row & 127) >> 4) * columns + (i >> 5);
    let block = this.blocks[page];
    if (block.epoch !== this.epoch) {
      block = this.blocks[page] = { epoch: this.epoch, revision: block.revision, tiles: block.tiles.slice() };
    }
    let tile = block.tiles[id];
    if (tile?.epoch !== this.epoch) {
      tile = block.tiles[id] = { epoch: this.epoch, bytes: (tile?.bytes ?? blank).slice() };
    }
    const k = (row & 15) * tileWidth + (i & 31);
    const before = tile.bytes[k];
    const next = round(before + (amount > 0 ? 255 - before : before) * clamp(amount, -0.98, 0.98));
    if (next === before) return;
    tile.bytes[k] = next;
    block.revision = ++this.revision;
  }
  value(i, j) {
    const row = j & (ROWS - 1);
    const page = this.blocks[row >> 7];
    const tile = page.tiles[((row & 127) >> 4) * columns + (i >> 5)];
    return tile ? tile.bytes[(row & 15) * tileWidth + (i & 31)] : neutral;
  }
  // Visit rows in the texture's native layout. An extra row on both
  // ends is enough for linear sampling across page boundaries.
  copyRow(j, out, offset) {
    const row = j & (ROWS - 1);
    const page = this.blocks[row >> 7];
    const start = ((row & 127) >> 4) * columns;
    const k = (row & 15) * tileWidth;
    for (let m = 0; m < columns; m++) {
      const tile = page.tiles[start + m];
      if (tile) out.set(tile.bytes.subarray(k, k + tileWidth), offset);
      else out.fill(neutral, offset, offset + tileWidth);
      offset += tileWidth;
    }
  }
  read(s, d) {
    const i = floor(d * PX + 0.5 * WIDTH);
    return i < 0 || i >= WIDTH ? 0 : (this.value(i, floor(s * this.py)) - neutral) / 128;
  }
  deposit(x, y, strength) {
    const ix = max(0, ceil(x - 2.23)),
      ex = min(WIDTH - 1, floor(x + 2.23));
    for (let j = ceil(y - 1.31); j <= y + 1.31; j++) {
      const dz = abs(y - j);
      const pressure = strength * smooth(1.31, 0.16, dz);
      for (let i = ix; i <= ex; i++) {
        const dx = abs(x - i);
        const tread = smooth(2.23, 1.41, dx) * (0.8 + 0.2 * smooth(0.91, 1.51, dx));
        this.blend(i, j, pressure * tread);
      }
    }
  }
  contact(w) {
    const g = w.ground;
    const oldS = w.printS,
      oldD = w.printD;
    w.printS = g.s;
    w.printD = g.d;
    if (w.load < 64) return;
    const ds = oldS === undefined ? 0 : delta(oldS, g.s, this.circumference);
    const dd = oldD === undefined ? 0 : g.d - oldD;
    const speed = sqrt(w.u * w.u + w.v * w.v);
    const length = min(0.85, DT * (speed + 0.26 * w.scrub));
    if (length < 0.0012) return;
    const loose = sat(g.gravel + g.shoulder);
    const load = clamp(w.load / (317 * G), 0.1, 1.46);
    const dirt = w.coating || 0;
    // On tarmac, model material leaving each revolution of the tire.
    // On loose ground, the shoulders refill the grooves particularly fast.
    const a = loose * (1 - 0.51 * (w.swept || 0));
    const wipe = 1 - exp(-length * (0.046 + 0.012 * min(6, w.scrub) + 0.57 * a));
    w.coating = dirt + (a - dirt) * wipe;
    if (loose > 0.994) return;
    const black = rubberMark(w);
    const pale = dirt * (1 - black) * 0.228;
    const ink = (1 - loose) * load * (black - pale);
    if (abs(ink) < 0.007) return;
    const count = max(1, ceil(max(abs(ds) * this.py, abs(dd) * PX) * 1.22));
    // Skip a discontinuity after a reset. A tire spinning on the spot
    // can still leave a small local patch.
    if (count > 39) return;
    const amount = ink * min(1.61, (length * this.py) / count);
    const x = g.d * PX + WIDTH * 0.5 - 0.5,
      y = g.s * this.py - 0.5;
    for (let k = 0; k < count; k++) {
      const back = (k + 0.5) / count;
      this.deposit(x - dd * back * PX, y - ds * back * this.py, amount);
    }
  }
}
