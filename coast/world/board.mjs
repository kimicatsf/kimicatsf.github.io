// A single low-resolution LED matrix serves both faces of the scoring
// pylon. Transfer new pixels only when the lap or a position changes.
import * as T from '../vendor/engine.mjs';
import { FIELD } from '../core/field.mjs';

const letters = {
  0: [14, 17, 19, 21, 25, 17, 14],
  1: [4, 12, 4, 4, 4, 4, 14],
  2: [14, 17, 1, 6, 8, 16, 31],
  3: [30, 1, 1, 14, 1, 1, 30],
  4: [2, 6, 10, 18, 31, 2, 2],
  5: [31, 16, 16, 30, 1, 1, 30],
  6: [7, 8, 16, 30, 17, 17, 14],
  7: [31, 1, 2, 4, 8, 8, 8],
  8: [14, 17, 17, 14, 17, 17, 14],
  9: [14, 17, 17, 15, 1, 2, 28],
  L: [16, 16, 16, 16, 16, 16, 31],
  A: [14, 17, 17, 31, 17, 17, 17],
  P: [30, 17, 17, 30, 16, 16, 16],
};
const w = 32,
  h = 80;
const amber = [242, 102, 16],
  paper = [203, 181, 147],
  mint = [112, 216, 164];
export class Scoreboard {
  constructor() {
    this.texture = new T.DataTexture(new Uint8Array(w * h * 4), w, h);
    this.texture.magFilter = T.NearestFilter;
    this.texture.minFilter = T.LinearMipmapLinearFilter;
    this.texture.generateMipmaps = true;
    this.texture.anisotropy = 2;
    this.texture.needsUpdate = true;
    this.key = -1;
  }
  glyph(n, x, y, rgb) {
    const bytes = this.texture.image.data;
    const grid = letters[n];
    for (let j = 0; j < 7; j++)
      for (let i = 0; i < 5; i++) {
        if (grid[j] & (16 >> i)) bytes.set(rgb, 4 * ((h - y - j - 1) * w + x + i));
      }
  }
  sync(order) {
    const lap = Math.min(99, order[0].lap);
    let code = lap;
    for (let i = 0; i < 7; i++) code = code * 10 + (order[i] ? order[i].entry + 1 : 0);
    if (code === this.key) return;
    this.key = code;
    this.texture.image.data.fill(0);
    const label = 'LAP';
    for (let j = 0; j < 3; j++) this.glyph(label[j], 1 + 6 * j, 1, mint);
    if (lap > 9) this.glyph(Math.floor(lap / 10), 20, 1, paper);
    this.glyph(lap % 10, 26, 1, paper);
    for (let i = 0; i < order.length; i++) {
      const y = i * 10 + 11;
      const d = order[i];
      this.glyph(i + 1, 3, y, amber);
      const car = FIELD[d.entry].no;
      for (let j = 0; j < 2; j++) this.glyph(car[j], 15 + 8 * j, y, d.entry ? paper : mint);
    }
    this.texture.needsUpdate = true;
  }
}
