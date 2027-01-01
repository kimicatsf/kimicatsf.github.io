import { SCALE } from '../core/route.mjs';

// One distance axis for the navigator, timing screen and event guide.
// Drawing units match the original 344 by 220 cheek illustration.
export function diagram(road) {
  const point = (s) => {
    const f = road.frame(s);
    return [f.x / SCALE + 13, f.z / SCALE + 34];
  };
  const project = (s) =>
    point(s)
      .map((n) => Math.round(10 * n) / 10)
      .join(' ');
  const trace = (from, to) => {
    let line = 'M' + project(from);
    for (let s = from + 8; s < to; s += 8) line += ' ' + project(s);
    return line + ' ' + project(to);
  };
  const asphalt = trace(0, road.gravel);
  const dirt = trace(road.gravel, road.length);
  const classed = (path, key) => `<path class="${key}" d="${path}"/>`;
  const pin = (s, className, r = 7) => {
    const [x, y] = point(s);
    return `<circle class="${className}" cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${r}"/>`;
  };
  function plot(active = null, decoration = '') {
    const selected = active
      ? classed(trace(active.from, active.from + active.length), 'leg') +
        pin(active.from, 'begin', 7.2) +
        pin(active.to, 'stop', 7.2)
      : pin(road.start, 'begin', 9);
    return `<svg class="circuit ${active ? 'partial' : ''}" viewBox="-53 5 390 209" fill="none" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">${classed(asphalt, 'asphalt')}${classed(dirt, 'dirt')}${selected}${decoration}</svg>`;
  }
  return { point, trace, asphalt, dirt, plot, pin };
}
