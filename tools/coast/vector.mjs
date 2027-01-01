// Raster artwork comes from the site's own marks, outlines and local fonts.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Resvg } from '@resvg/resvg-js';
import woff from 'wawoff2';

const asset = (name) => readFileSync(new URL('../../assets/' + name, import.meta.url));
const fontData = await Promise.all(
  ['DMSans', 'Fraunces'].map(async (name) => Buffer.from(await woff.decompress(asset(name + '.woff2')))),
);
const head = asset('kimi-small-color.svg').toString();
const lid = asset('kimi-helmet.svg').toString();
const prime = asset('kimi-primary-color.svg').toString();
const vehicle = asset('kimi-single-seater.svg').toString();
const nose = vehicle.split('<g id="nose-graphics">')[1].split('</g>')[0];
const paths = (s) => s.match(/<path [^>]+\/>/g).join('');
const bounds = (w, h, v, children, color = '#32241B') =>
  `<svg width="${w}" height="${h}" viewBox="${v}" fill="${color}">${children}</svg>`;
export const face = (w, h) => bounds(w, h, '0 0 400 224', paths(head));
export const cheek = (w, h, c) => bounds(w, h, '1 0 343 217', paths(nose), c);
export const word = (w, h, c) =>
  bounds(
    w,
    h,
    '420 20 628 218',
    prime
      .match(/<path [^>]+\/>/g)
      .slice(24)
      .join(''),
    c,
  );
export const paw = (w, h) =>
  bounds(w, h, '96 76 76 51', paths(lid.split('<g id="paw-curls"')[1].split('</g>')[0]));
export const seven = vehicle.match(/<path d="(M19 0 H100[^"]+)"/)[1];
export const group = (x, y, child, extra = '') => `<g transform="translate(${x} ${y}) ${extra}">${child}</g>`;
export const title = (x, y, size, c, text, opts = '') =>
  `<text x="${x}" y="${y}" fill="${c}" text-anchor="middle" font-family="DM Sans" font-size="${size}" font-weight="800" ${opts}>${text}</text>`;
export const rect = (x, y, w, h, c, r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
export function render(w, h, body, name, quality = 100) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
  const out = new Resvg(svg, {
    font: { fontBuffers: fontData, loadSystemFonts: false, defaultFontFamily: 'DM Sans' },
  }).render();
  if (process.env.ART) {
    writeFileSync(process.env.ART + '/' + name + '.png', out.asPng());
    writeFileSync(process.env.ART + '/' + name + '.svg', svg);
  }
  const file = fileURLToPath(new URL('../../coast/media/' + name + '.webp', import.meta.url));
  execFileSync(
    process.env.FFMPEG || 'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-i',
      'pipe:0',
      '-frames:v',
      '1',
      '-compression_level',
      '6',
      '-c:v',
      'libwebp',
      '-quality',
      String(quality),
      '-lossless',
      quality === 100 ? '1' : '0',
      file,
    ],
    { input: out.asPng() },
  );
}
