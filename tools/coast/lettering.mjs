// Match a display size and track a word by its actual glyph advances.
// Shared by the sign shop and the competitors' vinyl cutters.
import { readFileSync } from 'node:fs';
import { create } from 'fontkit';
import { group } from './vector.mjs';

const data = (name) => readFileSync(new URL('../../assets/' + name, import.meta.url));
const fonts = ['DMSans', 'Fraunces'].map((name) => create(data(name + '.woff2')));
const archive = new Map();
export function ink(x, baseline, h, label, colour, width, weight = 700, serif = false, spacing = 0) {
  const key = [weight, serif].join('/');
  if (!archive.has(key))
    archive.set(
      key,
      fonts[+serif].getVariation(
        serif ? { wght: weight, SOFT: 60, WONK: 1, opsz: 64 } : { wght: weight, opsz: 36 },
      ),
    );
  const f = archive.get(key);
  const run = f.layout(label);
  const sy = h / f.capHeight;
  const gap = spacing * f.unitsPerEm;
  const w = run.advanceWidth + gap * (run.glyphs.length - 1);
  let dx = -0.5 * w,
    d = '';
  for (let i = 0; i < run.glyphs.length; i++) {
    const v = run.positions[i];
    d += group(dx + v.xOffset, v.yOffset, `<path d="${run.glyphs[i].path.toSVG()}" fill="${colour}"/>`);
    dx += v.xAdvance + gap;
  }
  return group(x, baseline, d, `scale(${width ? width / w : sy} ${-sy})`);
}
