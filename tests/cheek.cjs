'use strict';
const assert = require('node:assert/strict');
// Independent reference: flatten the first pair of paths in the public repeat tile.
// Use the SVG's own 240 × 224 units. No copy of the game's control points is needed.
function polygon(d) {
  const tokens = d.match(/[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)/g);
  const result = [];
  function point() {
    return [Number(tokens.shift()), Number(tokens.shift())];
  }
  while (tokens.length) {
    const cmd = tokens.shift();
    if (cmd === 'Z') break;
    if (cmd === 'L' || cmd === 'M') {
      result.push(point());
      continue;
    }
    assert.ok(cmd === 'C' || cmd === 'Q');
    const curve = [result.at(-1), point(), point()];
    if (cmd === 'C') curve.push(point());
    for (let i = 1; i <= 48; i++) {
      const t = i / 48;
      let work = curve;
      while (work.length > 1) {
        work = work.slice(1).map((p, k) => p.map((v, j) => work[k][j] * (1 - t) + v * t));
      }
      result.push(work[0]);
    }
  }
  return result;
}
function inside(points, x, y) {
  let hit = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [x1, y1] = points[i],
      [x2, y2] = points[j];
    if (y1 > y !== y2 > y && x < x1 + ((x2 - x1) * (y - y1)) / (y2 - y1)) hit = !hit;
  }
  return hit;
}
module.exports = { polygon, inside };
