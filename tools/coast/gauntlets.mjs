// Full-size cutting pattern in millimetres. +X runs towards the fingers,
// Y unwinds about the palm with a neutral radius of 44 mm. See grip.py.
import { group, rect, seven, word, cheek } from './vector.mjs';
const milk = '#fff6e5',
  mint = '#a5cfbd',
  welt = '#90c7b2';
const radius = 44;
const line = (points) => 'M' + points.map(([x, y]) => x.toFixed(2) + ' ' + y.toFixed(2)).join('L');
function course(at, count) {
  return Array.from({ length: count + 1 }, (_, i) => at(i / count));
}
function bead(contour, width, color, stitch = false) {
  return `<path d="${line(contour)}" stroke="${color}" stroke-width="${width}" fill="none" stroke-linecap="round" stroke-linejoin="round" ${stitch ? 'stroke-dasharray="1.4 1.65"' : ''}/>`;
}
function band(contour, lower, width, color) {
  return `<path d="${line(contour(lower))}L${line(contour(lower + width).reverse()).slice(1)}Z" fill="${color}"/>`;
}
function cuff(cut) {
  return (offset) =>
    course((t) => {
      const y = 288 * (t - 0.5),
        a = -y / radius;
      return [offset + 2.8 * Math.cos(a + cut) + 3.2 * Math.sin(2 * a) - 2.9 * Math.cos(3 * a - 0.1), y];
    }, 150);
}
const chevron = (a) =>
  course((t) => {
    const x = -78 + 62 * t;
    return [x, -radius * (a + 0.114 * Math.sin(0.071 * x))];
  }, 40);
function print(left) {
  const mirror = (w, patch) => (left ? group(w, 0, patch, 'scale(-1 1)') : patch);
  const c = cuff(0),
    d = cuff(0.52);
  let cloth = rect(-175, -144, 171, 288, '#241f1c');
  cloth += rect(-159.6, -144, 3.2, 288, welt);
  cloth += band(c, -155, 5, '#332b26') + band(c, -148, 14, '#46392f');
  cloth += band(c, -146, 8.3, welt) + band(c, -133, 2.8, milk);
  cloth += bead(c(-151), 0.62, '#84756a', true) + bead(c(-136), 0.67, '#15100d', true);
  cloth += band(d, -102, 18, '#4f4037') + band(d, -100, 13, mint) + band(c, -81, 3, milk);
  for (const x of [-99, -88]) cloth += bead(d(x), 0.55, '#507562', true);
  // Two anti-slip panels and a stitched crescent at the thumb saddle.
  cloth += band(chevron, -2.72, 1.68, '#342d29');
  for (const a of [-2.63, -1.13, 0.18, 0.235, 1.54, 2.933]) cloth += bead(chevron(a), 0.8, '#746457', true);
  for (const a of [1.61, 2.909]) {
    const line = course((t) => {
      const x = -71 + 43 * t;
      return [x, -radius * (a + 0.12 * Math.sin(0.053 * x))];
    }, 20);
    cloth += bead(line, 2.45, '#2d2721') + bead(line, 1.38, welt);
  }
  for (let r = 0; r < 7; r++) {
    for (let j = 0; j < 11; j++) {
      const x = -69 + 4.4 * j + 2 * (r % 2),
        y = 56 + 7.4 * r - 3.5 * Math.sin(x * 0.071);
      cloth += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.17" fill="#17120e"/>`;
    }
  }
  // Bias cut ends the cream gusset under the index finger. Use the
  // same bias for its parallel mint inlay and the heel of the hand.
  const dart = (a) =>
    course((t) => {
      const u = Math.abs(a) - 1;
      const x = -68 + t * (24 + 14 * u);
      return [x, -radius * (a + 0.114 * Math.sin(0.071 * x))];
    }, 22);
  cloth += band(dart, 1.165, 0.306, milk) + band(dart, 1.01, 0.113, mint) + band(dart, -0.72, 0.192, mint);
  const numeral = `<path d="${seven}" fill="${milk}"/>`;
  cloth += group(-68, -33.8, mirror(182, numeral + group(82, 0, numeral)), 'skewY(-5.4) scale(.142)');
  // The wrist signature follows the bias seam about the driver's elbow.
  cloth += group(-113, -86, mirror(46.6, word(46.6, 16.18, milk)), 'rotate(75.2)');
  cloth += group(-102, -31, mirror(25, cheek(25, 15.83, mint)), 'rotate(96)');
  const sx = 500 / 161,
    sy = 248 / (Math.PI * radius);
  return `<svg width="512" height="512" viewBox="0 0 512 512">${group(6 + 172 * sx, 256, cloth, `scale(${sx} ${sy})`)}</svg>`;
}
export function printGloves() {
  return group(0, 512, print(false)) + group(512, 512, print(true));
}
