// Pair one of the driver's prints with an uncropped photograph from Kimi's site.
// The station id survives changes in route order. Only decode the requested pair.
import { sights } from '../core/sights.mjs';
import { two } from './kit.mjs';
import { arc, box, label, milk, rule, sable, tau } from './print.mjs';

export const notes = {
  pit: {
    portrait: 'assets/bag-540.webp',
    postage: 'assets/kimi-icon-bag.svg',
    subject: 'His other garage.',
    lines: ['Kimi’s in. The ball’s out.'],
    alt: 'Kimi is tucked inside a grey bag. A little ball sits on the floor outside.',
  },
  gate: {
    portrait: 'assets/about/sunshine.webp',
    postage: 'assets/kimi-icon-golden-gate.svg',
    subject: 'Two red ears.',
    lines: ['One pair holds up a bridge.', 'The other lets the sun through.'],
    alt: 'Sunlight shines through the tips of Kimi’s ears.',
  },
  eyes: {
    portrait: 'assets/about/eyes.webp',
    postage: 'assets/kimi-icon-freckles.svg',
    subject: 'Night shift.',
    lines: ['We left one light on.', 'He left both eyes open.'],
    alt: 'Up close, Kimi looks up with both green eyes wide open.',
  },
  flags: {
    portrait: 'assets/products/cat-dancer-kimi.webp',
    postage: 'assets/kimi-icon-voodoo.svg',
    subject: 'Signal flags.',
    lines: ['Four flags spell Kimi.', 'The rainbow one means fetch.'],
    alt: 'Kimi watches a striped rainbow toy on a string.',
  },
  clock: {
    portrait: 'assets/about/goodnight.webp',
    postage: 'assets/kimi-icon-ferry-building.svg',
    subject: 'Seven past seven.',
    lines: ['We set the clock for July 7,', 'his birthday. We let him sleep.'],
    alt: 'Kimi is asleep, his pink nose tucked into his coat.',
  },
  keeper: {
    portrait: 'assets/profile-600.webp',
    postage: 'assets/kimi-icon-eye.svg',
    subject: 'On lookout.',
    lines: ['One needs binoculars.', 'One just needs a windowsill.'],
    alt: 'Kimi sits in profile looking out over the city at sunset.',
  },
  shelf: {
    portrait: 'assets/about/paws.webp',
    postage: 'assets/kimi-icon-shelf.svg',
    subject: 'Room for two.',
    lines: ['At home, they go on the rug.', 'On Nob Hill, on Teddy’s head.'],
    alt: 'Kimi stretches both striped front legs out on the rug.',
  },
};
const chestnut = '#785337';

export async function image(src) {
  const el = new Image();
  el.src = src;
  await el.decode();
  return el;
}

function stamp(c, art) {
  // Cut twelve scallops per edge. This is a souvenir, not postage.
  c.save();
  c.translate(936, 1207);
  c.rotate(0.066);
  c.translate(-90, -90);
  c.beginPath();
  for (let edge = 0; edge < 4; edge++) {
    c.lineTo(0, 0);
    for (let i = 0; i < 12; i++) c.arc(i * 15 + 7.5, 0, 4.1, Math.PI, 0, true);
    c.lineTo(180, 0);
    c.translate(180, 0);
    c.rotate(Math.PI / 2);
  }
  c.closePath();
  c.lineWidth = 1.45;
  c.strokeStyle = '#bc9f76';
  c.stroke();
  c.strokeStyle = chestnut;
  c.lineWidth = 2;
  c.strokeRect(13, 13, 154, 154);
  c.drawImage(art, 29, 18, 122, 122);
  c.letterSpacing = '2px';
  label(c, 'KIMI  77', 91, 156, 19, sable, 'center');
  c.restore();
}
function cancel(c) {
  c.save();
  c.translate(647, 1204);
  c.rotate(-0.105);
  c.strokeStyle = chestnut;
  c.globalAlpha = 0.84;
  arc(c, chestnut, 83, 0, tau, 2.5);
  arc(c, chestnut, 76, 0, tau, 1.5);
  for (const dir of [-1, 1]) {
    const copy = dir === 1 ? 'SAN FRANCISCO' : 'CALIFORNIA';
    for (let i = 0; i < copy.length; i++) {
      c.save();
      const a = dir * (i - (copy.length - 1) / 2) * 0.184;
      c.rotate(a);
      label(c, copy[i], 0, dir === 1 ? -52 : 64, 16, chestnut, 'center');
      c.restore();
    }
    rule(c, chestnut, -63, dir * 23, 63, dir * 23, 2);
  }
  c.letterSpacing = '1.2px';
  label(c, '07 JUL', 0, 10, 29, chestnut, 'center');
  c.beginPath();
  for (let j = -2; j <= 2; j++) {
    const y = 16 * j;
    c.moveTo(91, y);
    let x = 91;
    for (let i = 0; i < 3; i++) {
      const dy = i === 1 ? 12 : -12;
      c.bezierCurveTo(x + 21, y + dy, x + 35, y + dy, x + 56, y);
      x += 56;
    }
  }
  c.stroke();
  c.restore();
}
export async function printCard(index, src, canvas = document.createElement('canvas')) {
  const site = sights[index],
    note = notes[site.id];
  const [shot, real, art, logo] = await Promise.all([
    image(src),
    image(note.portrait),
    image(note.postage),
    image('assets/kimi-primary-color.svg'),
    document.fonts.load('560 64px Fraunces'),
    document.fonts.load('650 28px DM'),
    document.fonts.load('400 32px DM'),
  ]);
  canvas.width = 1080;
  canvas.height = 1350;
  const c = canvas.getContext('2d', { alpha: false });
  c.imageSmoothingQuality = 'high';
  box(c, milk, 0, 0, 1080, 1350);
  c.drawImage(logo, 48, 39, 308, (308 * 250) / 1052);
  label(c, '@kimicatsf', 1032, 87, 30, sable, 'right');
  rule(c, sable, 48, 139, 1032, 139, 2.35);
  c.drawImage(shot, 48, 166, 984, 656);
  const w = (442 * real.naturalWidth) / real.naturalHeight;
  c.drawImage(real, 48, 860, w, 442);
  const x = 101 + w,
    width = 1032 - x;
  c.letterSpacing = '2px';
  label(c, two(index + 1) + '   /   ' + site.caption.toUpperCase(), x, 897, 24, chestnut, 'left', 650, width);
  c.letterSpacing = '-1.9px';
  label(c, note.subject, x - 2, 978, 61, sable, 'left', 560, width, 'Fraunces');
  c.letterSpacing = '-.4px';
  note.lines.forEach((line, i) => label(c, line, x, 1036 + i * 42, 34, sable, 'left', 400, width));
  c.letterSpacing = '0px';
  stamp(c, art);
  cancel(c);
  return canvas;
}
