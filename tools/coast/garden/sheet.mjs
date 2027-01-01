import { fileURLToPath } from 'node:url';
import { isEntry } from '../entry.mjs';
import { sat } from '../../../coast/core/math.mjs';
import { Pen, size, mosaic, media, output, preview } from './ink.mjs';
import { cypress, gum, gumBall, fan, feather, pine } from './sprays.mjs';
import { sage, fern, buckwheat, grass, flowers } from './brush.mjs';
const pens = [
  (p) => cypress(p, 0),
  (p) => cypress(p, 1),
  (p) => cypress(p, 2),
  pine,
  gum,
  gumBall,
  fan,
  feather,
  (p) => sage(p, true),
  (p) => sage(p, false),
  fern,
  buckwheat,
  (p) => grass(p, false),
  (p) => grass(p, true),
  (p) => flowers(p, false),
  (p) => flowers(p, true),
];
export function sheets() {
  const cells = [];
  for (const [i, fn] of pens.entries()) {
    const p = new Pen(77214 + i * 11014);
    fn(p);
    const m = p.raster();
    cells.push(m);
    if (process.env.ART) {
      let area = 0;
      for (let j = 1; j < m.length; j += 3) area += m[j];
      console.log(i, p.shapes.length, 'strokes', Math.round((100 * area) / 255 / size / size) + '% coverage');
    }
  }
  return cells;
}
function draw(cells) {
  const { w, h, pixels } = mosaic(cells, size);
  const file = fileURLToPath(new URL('leaves.webp', media));
  output(file, pixels, w, h, 83);
  if (!process.env.ART) return;
  const colored = pixels.slice();
  for (let i = 0; i < pixels.length; i += 3) {
    const alpha = pixels[i + 1] / 255,
      wood = pixels[i + 2] / 255 / Math.max(0.001, alpha);
    const value = pixels[i] + alpha * 22;
    const rgb = wood > 0.76 ? [1, 0.63, 0.14] : wood > 0.21 ? [0.69, 0.54, 0.44] : [0.546, 0.687, 0.284];
    for (let j = 0; j < 3; j++)
      colored[i + j] = Math.round(255 * sat((value * rgb[j] + (1 - alpha) * (231 + 8 * j)) / 255));
  }
  preview('garden', colored, w, h);
}
if (isEntry(import.meta)) draw(sheets());
