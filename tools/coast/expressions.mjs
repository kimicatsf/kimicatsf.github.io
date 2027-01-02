// Small faces for the stands. Coverage is linear. Red selects the ink,
// green the iris and blue the nose or a glint. Black leaves the individual
// coat visible. Treat the file as data and keep it lossless.
import { readFileSync } from 'node:fs';
import { render, rect } from './vector.mjs';
import { pattern } from './scene/snow.mjs';
import { isEntry } from './entry.mjs';
const size = 192;

export function drawing(name, eyes) {
  const micro = name === 'micro';
  const f = readFileSync(new URL(`../../assets/kimi-${name}-color.svg`, import.meta.url), 'utf8');
  const paths = f.match(/<path [^>]+\/>/g);
  if (paths.length !== (micro ? 12 : 19)) throw Error('Register the new ' + name + ' artwork');
  const scale = (size * (micro ? 0.01556 : 0.000705)) / 0.43;
  // The eye line sits just above the horizontal meridian of the head.
  const x = ((micro ? 0.5 : 1.5) + (eyes ? 0 : 3)) * size - (micro ? 8 : 200) * scale;
  const y = size * (0.5 - (micro ? 0.0285 : 0.017) / 0.43) - (micro ? 5.1 : 61) * scale;
  return `<g transform="translate(${x} ${y}) scale(${scale})">${(eyes ? paths.slice(0, 8) : paths.slice(8)).join('')}</g>`;
}

export function spots() {
  const out = [];
  pattern((row, colour) => {
    const points = row.map(([a, b]) => {
      const x = size * (2.5 + a / (2 * Math.PI)),
        y = size * (0.5 - b / Math.PI);
      return x.toFixed(4) + ',' + y.toFixed(4);
    });
    const paint = colour === 'fawn' ? '#00ff00' : '#ff0000';
    out.push(`<polygon points="${points.join(' ')}" fill="${paint}" stroke="${paint}" stroke-width=".54"/>`);
  });
  return out.join('');
}
if (isEntry(import.meta)) {
  const masks = [true, false]
    .flatMap((eyes) => ['micro', 'small'].map((name) => drawing(name, eyes)))
    .join('')
    .replaceAll('#32241B', '#ff0000')
    .replaceAll('#A5CFBD', '#00ff00')
    .replaceAll('#FFF6E5', '#0000ff')
    .replaceAll('#EFA2AF', '#0000ff');
  render(size * 5, size, rect(0, 0, size * 5, size, '#000') + masks + spots(), 'expressions');
}
