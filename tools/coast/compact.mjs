// Build the smaller plates from the exact release data. Area filtering
// on integer 2x2 boxes keeps the sides of a cell out of the next one.
// Never premultiply an RGB + depth map by its depth channel.
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { COMPACT, plate } from '../../coast/view/residency.mjs';
const media = (name) => fileURLToPath(new URL('../../coast/media/' + name, import.meta.url));
const check = process.argv.includes('--check');
let before = 0,
  after = 0;
for (const name of COMPACT) {
  const source = name + '.webp';
  const file = media(plate(source, true));
  if (!check) mkdirSync(dirname(file), { recursive: true });
  const precision = ['pit', 'recce', 'stratus', 'sunbreaks', 'petals'].includes(name)
    ? 100
    : ['pit/hide', 'kite', 'wraps', 'letterpress', 'rooms', 'leaves', 'canopy', 'pacific', 'tide'].includes(
          name,
        )
      ? 94
      : 88;
  const ffmpeg = process.env.FFMPEG || 'ffmpeg';
  const args = [
    '-v',
    'error',
    '-y',
    '-i',
    media(source),
    '-filter_threads',
    '1',
    '-vf',
    'scale=iw/2:ih/2:flags=area',
    '-frames:v',
    '1',
    '-c:v',
    'libwebp',
    '-compression_level',
    '6',
    '-quality',
    String(precision),
    '-lossless',
    String(+(precision === 100)),
  ];
  if (check) {
    const bytes = execFileSync(ffmpeg, [...args, '-f', 'webp', 'pipe:1'], { maxBuffer: 4000000 });
    if (!bytes.equals(readFileSync(file))) throw Error(source + ' needs a new compact plate');
  } else execFileSync(ffmpeg, [...args, file]);
  const length = statSync(file).size;
  before += statSync(media(source)).size;
  after += length;
  console.log(source, length);
}
console.log('Standard', before, 'bytes. Compact', after, 'bytes.');
