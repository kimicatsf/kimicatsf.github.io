// A small offline rasterizer for the branch, herb and grass sheets.
// Each radial segment tapers at its ends. The ridge down the centre
// describes a leaf vein or the lit edge of a twig.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { sat, mix, randomStream, clamp } from '../../../coast/core/math.mjs';

export const media = new URL('../../../coast/media/', import.meta.url);
export const size = 448;
export const ff = process.env.FFMPEG || 'ffmpeg';
export const base = { x: 0, y: 0 };
export const branch = (o, a, l) => ({ x: o.x + Math.sin(a) * l, y: o.y + Math.cos(a) * l });
export const blend = (a, b, t) => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) });
const toByte = (x) => Math.round(255 * sat(x));
const LEAF = 0.025;
export const WOOD = 0.49,
  BLOOM = 0.996;
export function output(file, buffer, w, h, quality = 86, format = 'rgb24') {
  const preview = file.endsWith('.png');
  execFileSync(
    ff,
    [
      '-y',
      '-loglevel',
      'error',
      '-f',
      'rawvideo',
      '-pix_fmt',
      format,
      '-s',
      w + 'x' + h,
      '-i',
      'pipe:0',
      ...(preview ? [] : ['-c:v', 'libwebp', '-quality', String(quality), '-compression_level', '6']),
      '-frames:v',
      '1',
      file,
    ],
    { input: buffer },
  );
}
export function preview(name, pixels, w, h) {
  if (process.env.ART) output(join(process.env.ART, name + '.png'), pixels, w, h);
}
export class Pen {
  constructor(seed) {
    this.rng = randomStream(seed);
    this.shapes = [];
  }
  range(a, b) {
    return mix(a, b, this.rng());
  }
  side() {
    return this.rng() < 0.5 ? -1 : 1;
  }
  line(a, b, ra, rb, tone, ink = LEAF, ridge = 0.03) {
    if (a.x === b.x && a.y === b.y) return;
    this.shapes.push({ a, b, ra, rb, tone, ink, ridge });
  }
  // Lance-shaped sweep with a fold. The central vein starts on the
  // supporting twig, so the network stays continuous in silhouette.
  leaf(o, angle, length, width, bend, tone, ink = LEAF, rounded = 0.72, parts = 5) {
    let a = o,
      r = 0.06 * width;
    const ridge = this.range(-0.23, 0.23);
    for (let j = 1; j <= parts; j++) {
      const t = j / parts;
      const b = branch(a, angle + bend * (t - 0.5 / parts), length / parts);
      const s = width * Math.sin(Math.PI * t) ** rounded;
      this.line(a, b, r, s, tone * (0.68 + 0.34 * t), ink, ridge);
      a = b;
      r = s;
    }
    return a;
  }
  raster(res = size, samples = 3) {
    const width = res * samples;
    const canvas = new Uint32Array(width * width);
    let radius = 0,
      high = 0;
    for (const { a, b, ra, rb } of this.shapes) {
      radius = Math.max(radius, Math.abs(a.x) + ra, Math.abs(b.x) + rb);
      high = Math.max(high, a.y + ra, b.y + rb);
    }
    const sx = (width * 0.489) / radius,
      sy = (width * 0.98) / high,
      sw = Math.sqrt(sx * sy);
    for (const { a, b, ra, rb, tone, ink, ridge } of this.shapes) {
      const px = width * 0.5 + a.x * sx,
        py = width * 0.991 - a.y * sy;
      const qx = width * 0.5 + b.x * sx,
        qy = width * 0.991 - b.y * sy;
      const dx = qx - px,
        dy = qy - py,
        inv = 1 / (dx * dx + dy * dy);
      const w0 = ra * sw,
        w1 = rb * sw;
      const l = Math.max(0, Math.floor(Math.min(px - w0, qx - w1))),
        r = Math.min(width, Math.ceil(Math.max(px + w0, qx + w1)));
      const u = Math.max(0, Math.floor(Math.min(py - w0, qy - w1))),
        d = Math.min(width, Math.ceil(Math.max(py + w0, qy + w1)));
      const chroma = toByte(ink);
      for (let y = u; y < d; y++) {
        const v = y + 0.5 - py;
        for (let x = l; x < r; x++) {
          const h = x + 0.5 - px;
          const t = sat((h * dx + v * dy) * inv);
          const nx = h - t * dx,
            ny = v - t * dy,
            rad = mix(w0, w1, t);
          if (nx * nx + ny * ny > rad * rad) continue;
          const edge = clamp(((nx * dy - ny * dx) * Math.sqrt(inv)) / Math.max(rad, 0.1), -1, 1);
          const crease =
            (edge > 0 ? 1 : -1) * ridge * (1 - 0.45 * Math.abs(edge)) +
            (Math.abs(edge) < 0.052 ? 0.11 : 0) -
            0.088 * edge * edge;
          const value = toByte(0.07 + tone * (0.858 + crease));
          canvas[x + y * width] = value | (255 << 8) | (chroma << 16);
        }
      }
    }
    // These are premultiplied in the atlas. The renderer can reconstruct
    // the tone and ink even after several levels of texture filtering.
    const p = Buffer.alloc(res * res * 3),
      scale = 1 / (samples * samples);
    for (let j = 0; j < res; j++)
      for (let i = 0; i < res; i++) {
        let detail = 0,
          count = 0,
          ink = 0;
        for (let y = 0; y < samples; y++)
          for (let x = 0; x < samples; x++) {
            const a = canvas[i * samples + x + width * (j * samples + y)];
            detail += a & 255;
            count += (a >> 8) & 255;
            ink += a >> 16;
          }
        const k = (i + j * res) * 3;
        p[k] = Math.round(detail * scale);
        p[k + 1] = Math.round(count * scale);
        p[k + 2] = Math.round(ink * scale);
      }
    return p;
  }
}
export function mosaic(cells, res, cols = 4) {
  const w = res * cols,
    h = res * Math.ceil(cells.length / cols),
    pixels = Buffer.alloc(w * h * 3);
  for (const [j, cell] of cells.entries()) {
    const left = (j % cols) * res,
      top = Math.floor(j / cols) * res;
    for (let i = 0; i < res; i++) {
      const a = i * res * 3;
      cell.copy(pixels, (left + (i + top) * w) * 3, a, a + res * 3);
    }
  }
  return { w, h, pixels };
}
