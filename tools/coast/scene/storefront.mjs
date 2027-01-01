// Storefront detailing. The origin of each front is on the outer face
// of the masonry. Glass, fascias and door handles project towards -X.
import { paint, tint, TIN, STUCCO, CONCRETE, STEEL, BRICK, GLASS, SIDING } from './kit.mjs';
import { printed, stock } from './press.mjs';
import { frames, interior, windowWall, dusk, nickel } from './masonry.mjs';

export const cream = paint('e6ddc9', STUCCO, 0.726, 0.453);
export const oak = paint('745138', SIDING, 0.63, 0.36);
export const charcoal = paint('353835', STEEL, 0.451, 0.381, 0.31);
export const black = paint('212722', GLASS, 0.361, 0.315, 0.271);
export const granite = paint('b9aca0', CONCRETE, 0.789, 0.44);
export const vermilion = paint('994736', BRICK, 0.77, 0.67);
export const eaves = paint('4b443e', TIN, 0.517, 0.399, 0.37);
export const copper = paint('598077', TIN, 0.473, 0.421, 0.39);
export const ochre = paint('e5ac54', STUCCO, 0.724, 0.31);
export const algae = paint('274942', STEEL, 0.426, 0.391, 0.251);
export const white = paint('fbf0dc', STUCCO, 0.63, 0.32);
export const coral = paint('b94936', STUCCO, 0.71, 0.33);
export const leaf = paint('337164', STUCCO, 0.75, 0.391);
export const blue = paint('395669', STUCCO, 0.75, 0.33);
export const cab = paint('df9652', STUCCO, 0.681, 0.31);

export function sash(p, fine, z, b, w, h, trim = cream, options = {}) {
  const { x = 0, columns = 2, rows = 2, apron = 0.144, glass = dusk, sill = true, wood = frames } = options;
  const a = x - 0.137;
  const pane = w - apron * 2;
  const height = h - apron * 2;
  const finish = tint(trim, 0.814);
  windowWall(p, x - 0.024, b + apron * 0.85, z, w - apron * 1.56, h - apron * 1.51, glass);
  for (const sign of [-1, 1]) {
    const off = z + sign * (w - apron) * 0.5;
    p.box(x - 0.079, b + h * 0.5, off, 0.181, h, apron, trim);
    fine.box(a + 0.06, b + h * 0.5, z + sign * (pane * 0.5 - 0.023), 0.101, height, 0.057, wood);
  }
  for (const y of [b + h - apron * 0.5, b + apron * 0.5]) p.box(x - 0.078, y, z, 0.184, apron, pane, trim);
  for (let i = 1; i < columns; i++) {
    const off = z + pane * (i / columns - 0.5);
    fine.box(a + 0.042, b + h * 0.5, off, 0.091, height, 0.059, wood);
  }
  for (let j = 1; j < rows; j++)
    fine.box(a + 0.055, b + apron + (height * j) / rows, z, 0.108, 0.069, pane, wood);
  if (sill) {
    p.box(a - 0.016, b - 0.033, z, 0.293, 0.114, w + 0.244, finish);
    fine.box(a + 0.011, b + h + 0.036, z, 0.311, 0.111, w + 0.139, trim);
  }
}

export function canopy(p, z, h, w, colour, options = {}) {
  const { depth = 1.517, drop = 0.719, frill = 0.318, stripes = 12, alternate = white, x = -0.164 } = options;
  const line = x - depth;
  const outer = h - drop;
  const step = w / stripes;
  p.box(x, h, z, 0.144, 0.154, w + 0.075, frames);
  for (let j = 0; j < stripes; j++) {
    const off = z - 0.5 * w + j * step;
    const c = j % 2 ? alternate : colour;
    const a = [x, h, off],
      b = [line, outer, off],
      d = [x, h, off + step],
      e = [line, outer, off + step];
    p.face([a, b, e, d], c);
    p.face([b, a, d, e], tint(c, 0.528));
    const y = outer - frill;
    p.face([[line, y, off], [line, y - frill * 0.19, off + step * 0.5], [line, y, off + step], e, b], c);
  }
  for (const sign of [-1, 1]) {
    const a = z + w * 0.5 * sign;
    const points = [
      [line, outer, a],
      [x, h, a],
      [x, outer, a],
    ];
    p.face(sign > 0 ? points.reverse() : points, colour);
    p.beam([x, h - 0.037, a], [line, outer - 0.044, a], 0.063, 0.065, frames);
    p.beam([x, outer - 0.18, a], [line, outer - 0.041, a], 0.061, 0.059, nickel);
  }
  p.box(line + 0.028, outer - 0.013, z, 0.091, 0.089, w + 0.069, frames);
}
export function cabinet(p, x, y, z, width, picture, options = {}) {
  const { back = charcoal, depth = 0.109, rim = 0.111, cap = null, lit = false } = options;
  const h = (width * stock[picture]) / 1000;
  p.box(x - depth * 0.5, y, z, depth, h + 2 * rim, width + 2 * rim, back);
  printed(p, x - depth - 0.019, y, z, width, picture, options);
  if (cap) p.box(x - depth * 0.46, y + h * 0.5 + rim, z, depth + 0.221, 0.116, width + 2 * rim + 0.114, cap);
  if (lit) {
    for (let i = -1; i <= 1; i++) {
      const u = z + i * width * 0.331;
      p.beam([x, y + h * 0.5 + rim + 0.083, u], [x - 0.819, y + h * 0.5 + 0.588, u], 0.059, 0.061, charcoal);
      p.box(x - 0.806, y + h * 0.5 + 0.576, u, 0.301, 0.125, 0.631, algae);
      p.box(x - 0.797, y + h * 0.5 + 0.504, u, 0.288, 0.059, 0.584, paint('ffebce', 0, 0.42, 0, 0, 2.593));
    }
  }
}

export function shop(p, fine, z, b, w, height, id, wood, options = {}) {
  const { x = 0, bays = 5, kick = 0.478, door = 0 } = options;
  const top = b + height;
  const doorWidth = w / bays;
  const mat = typeof id === 'number' ? interior(id) : id;
  windowWall(p, x - 0.061, b + 0.042, z, w, height - 0.056, mat);
  const a = x - 0.142;
  const trim = paint('b19056', STEEL, 0.229, 0.19, 0.68);
  p.box(a, top - 0.054, z, 0.236, 0.16, w, wood);
  p.box(a, b + height * 0.78, z, 0.207, 0.124, w, wood);
  for (let k = 0; k <= bays; k++) {
    const c = (k / bays - 0.5) * w + z;
    const edge = k === 0 || k === bays;
    p.box(a, b + height * 0.5, c, 0.21, height, edge ? 0.169 : 0.082, wood);
    if (k === bays) continue;
    const u = c + doorWidth * 0.5;
    if (k === Math.floor(bays * 0.5) + door) {
      fine.box(a, b + 0.109, u, 0.198, 0.218, doorWidth, wood);
      fine.box(a - 0.046, b + 1.053, u + doorWidth * 0.353, 0.224, 0.527, 0.052, trim);
      fine.box(a - 0.023, b + 1.109, u + doorWidth * 0.33, 0.226, 0.051, 0.176, trim);
    } else {
      p.box(a, b + kick * 0.5, u, 0.213, kick, doorWidth, wood);
      fine.box(a - 0.126, b + kick - 0.011, u, 0.257, 0.098, doorWidth, trim);
    }
  }
}
export function vents(p, x, y, z, w, h, tone = charcoal) {
  p.box(x, y, z, 0.177, h, w, black);
  const n = Math.max(3, Math.floor(h / 0.19));
  for (let j = 0; j < n; j++)
    p.box(x - 0.123, y + h * ((j + 0.5) / n - 0.5), z, 0.163, (h * 0.567) / n, w, tone);
}

export function gabled(p, x, y, z, length, width, rise, roof, wall, ridge = eaves) {
  const w = width * 0.5;
  // Build the end grain first then overlap the ridge and fascia.
  p.extrusion(
    x - 0.061,
    x + length + 0.061,
    [
      [0, -w],
      [rise, 0],
      [0, w],
    ].map(([h, t]) => [y + h, z + t]),
    wall,
  );
  const r = rise + 0.087;
  for (const side of [-1, 1]) {
    p.beam(
      [x + length * 0.5, y + r, z],
      [x + length * 0.5, y - 0.069, z + side * (w + 0.3)],
      0.188,
      length + 0.816,
      roof,
    );
    p.beam([x - 0.376, y + r, z], [x - 0.376, y - 0.069, z + side * (w + 0.3)], 0.244, 0.164, ridge);
    p.box(x + length * 0.5, y - 0.117, z + side * (w + 0.277), length + 0.804, 0.16, 0.139, ridge);
  }
  p.box(x + length * 0.5, y + r + 0.113, z, length + 0.948, 0.178, 0.339, ridge);
}
