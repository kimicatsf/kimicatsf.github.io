// A repeating patch of short Bengal hair for the articulated heads.
// The long direction follows the groom on the model, away from the
// nose. Across it the fibers separate into little groups and tufts.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readFileSync, writeFileSync } from 'node:fs';
import { randomStream, clamp } from '../../coast/core/math.mjs';

const size = 256,
  mask = size - 1;
const { sin, cos, exp, PI, floor } = Math;
const random = randomStream(127707);
const field = new Float32Array(size * size);
const s = (a, b) => a + (b - a) * random();
const hair = (x0, y0, length, tone, width, bend, angle) => {
  for (let i = 0; i <= length; i++) {
    const u = i / length;
    const x = (x0 + i) & mask;
    const y = y0 + (bend * (1 - u) + angle) * u;
    const w = width * (1 - 0.51 * u * u);
    const dy = Math.ceil(3 * w + 0.91);
    const f = tone * sin(PI * u) ** 0.48;
    for (let j = floor(y) - dy; j <= floor(y) + dy; j++) {
      const d = (j - y) / w;
      field[x + size * (j & mask)] += f * (exp(-d * d) - 0.514 * exp(-((d - 1.225) ** 2)));
    }
  }
};
for (let i = 0; i < 3710; i++) {
  const x = floor(s(0, size)),
    y = s(0, size);
  const length = s(14, 40),
    tone = s(-61, 64),
    bend = s(-4, 4),
    slope = s(-3, 3);
  hair(x, y, length, tone, 1.7, bend, slope);
  for (let j = 0; j < 7; j++) {
    const offset = s(-3, 3);
    hair(
      x + floor(s(-9, 13)),
      y + offset,
      s(12, 34),
      s(-31, 36),
      s(0.37, 1),
      bend + s(-1, 1),
      slope + s(-2.3, 2.3),
    );
  }
}
for (let i = 0; i < 1784; i++)
  hair(floor(s(0, size)), s(0, size), s(18, 53), s(-71, 96), s(0.49, 0.74), s(-6, 6), s(-7, 7));
const deviation = Math.sqrt(field.reduce((a, b) => a + b * b, 0) / field.length);
const input = Buffer.from(field.map((v) => clamp(Math.round(128 + (41 * v) / deviation), 0, 255)));
const plate = execFileSync(
  process.env.FFMPEG || 'ffmpeg',
  [
    '-v',
    'error',
    '-f',
    'rawvideo',
    '-s',
    size + 'x' + size,
    '-pix_fmt',
    'gray',
    '-i',
    'pipe:0',
    '-frames:v',
    '1',
    '-c:v',
    'libwebp',
    '-compression_level',
    '6',
    '-quality',
    '88',
    '-f',
    'webp',
    'pipe:1',
  ],
  { input },
);
const file = fileURLToPath(new URL('../../coast/media/brush.webp', import.meta.url));
if (process.argv.includes('--check')) {
  if (!readFileSync(file).equals(plate)) throw Error('Rebuild the brush');
} else writeFileSync(file, plate);
console.log('Groom', plate.length, 'bytes');
