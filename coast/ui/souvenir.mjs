import { sights } from '../core/sights.mjs';
import { two } from './kit.mjs';
import { inkReady } from './letterpress.mjs';
import { box, milk, sable, foam, ear, honey } from './print.mjs';
import { download } from './files.mjs';

async function image(src) {
  const el = new Image();
  el.src = src;
  await el.decode();
  return el;
}
const teal = '#173c38',
  tile = '#f7ebce',
  red = '#9d402c';
function lettering(
  c,
  copy,
  x,
  y,
  size,
  color = sable,
  style = '660',
  spacing = 0,
  align = 'left',
  family = 'DM',
  max = 1060,
) {
  c.fillStyle = color;
  c.font = style + ' ' + size + 'px ' + family;
  c.letterSpacing = spacing + 'px';
  c.textAlign = align;
  c.fillText(copy, x, y, max);
}
function mast(c, mark) {
  box(c, teal, 0, 0, 3600, 301);
  if (mark) c.drawImage(mark, 108, 87, 544, 129.28);
  else lettering(c, 'Kimi', 108, 211, 197, milk, '600', -4, 'left', 'Fraunces');
  box(c, '#779389', 752, 73, 3, 151);
  lettering(c, 'San Francisco', 856, 219, 195, milk, '570', -6, 'left', 'Fraunces', 1812);
  lettering(c, 'COAST CIRCUIT', 3020, 136, 45, foam, '720', 5.5, 'right');
  lettering(c, 'PHOTO RALLY', 3020, 206, 45, milk, '720', 5.5, 'right');
  c.save();
  c.translate(3226, 0);
  c.transform(1, 0, -0.42, 1, 0, 0);
  for (const [j, color] of [foam, honey, ear].entries()) box(c, color, 126 * j, 0, 111, 302);
  c.restore();
}
function seal(c, sill) {
  box(c, foam, 0, 0, 1080, 720);
  c.save();
  c.translate(540, 180);
  c.rotate(-0.095);
  lettering(c, 'Wish you', -1, -14, 141, teal, '570', -5, 'center', 'Fraunces');
  lettering(c, 'were here.', 0, 126, 145, teal, '570', -6, 'center', 'Fraunces');
  c.restore();
  c.drawImage(sill, 118, 335.98, 844, 384.02);
  box(c, teal, 0, 706, 1080, 14);
}
export async function printAlbum(photos, map, length) {
  const chart = map.replace('<svg ', '<svg width="1764" height="1176" ');
  const [mark, route, sill, ...plates] = await Promise.all([
    inkReady(),
    image('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(chart)),
    image('assets/kimi-on-the-sill.svg'),
    ...photos.map(image),
  ]);
  const sheet = document.createElement('canvas');
  sheet.width = 3600;
  sheet.height = 3000;
  const c = sheet.getContext('2d', { alpha: false });
  c.imageSmoothingQuality = 'high';
  box(c, milk, 0, 0, 3600, 3000);
  mast(c, mark);
  const ids = [0, 1, 2, 3, -1, 4, 5, 6, -2];
  for (const [i, index] of ids.entries()) {
    c.save();
    c.translate(108 + (i % 3) * 1152, 388 + Math.floor(i / 3) * 826);
    if (index >= 0) {
      c.drawImage(plates[index], 0, 0, 1080, 720);
      lettering(c, two(index + 1), 0, 775, 38, red, '750', 0.53);
      box(c, '#a88c72', 78, 743, 2, 34);
      lettering(c, sights[index].caption, 110, 776, 43, teal, '690', -0.82);
    } else if (index === -1) {
      box(c, tile, 0, 0, 1080, 720);
      c.drawImage(route, 0, 0, 1080, 720);
      lettering(c, 'Kimi’s cheek stripes', 0, 776, 43, teal, '690', -0.82);
      lettering(c, (length / 1000).toFixed(3) + ' km', 1080, 776, 39, red, '670', 0, 'right');
    } else {
      seal(c, sill);
      lettering(c, 'KIMI CAT SF', 0, 776, 37, teal, '780', 3.2);
      lettering(c, 'No. 77', 1080, 776, 38, red, '690', 1.4, 'right');
    }
    c.restore();
  }
  box(c, sable, 108, 2874, 3384, 3);
  lettering(c, 'CALIFORNIA', 108, 2953, 34, red, '760', 5.8);
  lettering(
    c,
    'Seven photographs from the road around the bay',
    1800,
    2957,
    45,
    sable,
    '540',
    -0.74,
    'center',
    'Fraunces',
    1680,
  );
  lettering(c, 'KIMICATSF.COM', 3492, 2953, 34, teal, '710', 4.76, 'right');
  return new Promise((resolve, reject) =>
    sheet.toBlob((blob) => (blob ? resolve(blob) : reject(Error('No canvas'))), 'image/png'),
  );
}
export async function souvenir(g, map) {
  if (g.printing || !g.album.full) return;
  g.printing = true;
  g.toast('Printing your album…', 5200);
  try {
    const file = await printAlbum(g.album.photos, map, g.road.length);
    download(file, 'Kimi_San_Francisco.png');
    g.audio.cue('confirm');
    g.toast('Poster ready · 3600 × 3000 PNG', 2200);
  } catch {
    g.toast('Couldn’t print the album. Close other tabs and try again.');
  } finally {
    g.printing = false;
  }
}
