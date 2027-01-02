// Measure the skyline seen from headlight height looking into the
// prevailing wind. The entire result is a little over three KB of text.
// Regenerate only after a change to the built world or course geometry.
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Circuit } from '../../coast/core/ground.mjs';
import { clamp, smooth, mix } from '../../coast/core/math.mjs';
import { decodeTerrain } from '../../coast/world/height.mjs';
import { unpack } from '../../coast/world/parcels.mjs';
import { decodePlants } from '../../coast/world/planting.mjs';
import { Frame } from './scene/kit.mjs';
const road = new Circuit(),
  n = 1024;
const read = (name) =>
  gunzipSync(readFileSync(new URL('../../coast/media/' + name + '.bin', import.meta.url)));
const terrain = decodeTerrain(read('headlands'));
const cols = 2020,
  rows = 1190;
const hard = new Float32Array(cols * rows).fill(-33);
const soft = new Float32Array(cols * rows).fill(-33);
const key = (x, z) => Math.round(x) + 520 + cols * (Math.round(z) + 224);
const inside = (x, z) => x >= -520 && x < 1499 && z >= -224 && z < 965;
function point(a, x, y, z) {
  if (!inside(x, z)) return;
  const i = key(x, z);
  if (a[i] < y) a[i] = y;
}
// Walk the longest edges on one-metre centres and shade the full triangle
// for broad roof spans. Vertical walls count, not just projected roofs.
function bake(a, b, c) {
  const span = (p, q) => Math.max(Math.abs(p[0] - q[0]), Math.abs(p[2] - q[2]));
  const len = Math.ceil(1.19 * Math.max(span(a, b), span(a, c), span(b, c)));
  point(hard, ...a);
  point(hard, ...b);
  point(hard, ...c);
  if (len < 2) return;
  for (let j = 0; j <= len; j++) {
    const v = j / len;
    for (let i = 0; i <= len - j; i++) {
      const u = i / len,
        w = 1 - u - v;
      point(
        hard,
        w * a[0] + u * b[0] + v * c[0],
        w * a[1] + u * b[1] + v * c[1],
        w * a[2] + u * b[2] + v * c[2],
      );
    }
  }
}
for (const area of [
  'california',
  'steiner',
  'square',
  'stands',
  'paddock',
  'transport',
  'scoring',
  'ferry',
  'market',
  'pier',
  'promenade',
  'gate',
  'presidio',
  'lantern',
]) {
  for (const { name, flags, g } of await unpack(read(area))) {
    // Air can flow below the road deck and under the starting lights.
    if (area === 'gate' && !/anchorage|abutment|Fort Point$|tunnel portals/i.test(name)) continue;
    const { repeat, contact, shuttle, transparent, from, commuters, horizon } = flags;
    if (contact || shuttle || transparent || from > 0 || commuters || horizon) continue;
    const p = g.attributes.position,
      idx = g.index.array;
    if (repeat) g.translate(...repeat.origin.map((v) => -v));
    for (const q of repeat?.poses || [null]) {
      const f = q ? new Frame(null, q.slice(9), q.slice(0, 3), q.slice(3, 6), q.slice(6, 9)) : new Frame();
      const pts = Array.from({ length: p.count }, (_, i) => f.pos(p.getX(i), p.getY(i), p.getZ(i)));
      for (let j = 0; j < idx.length; j += 3) bake(pts[idx[j]], pts[idx[j + 1]], pts[idx[j + 2]]);
    }
  }
}
const forms = [];
for (const { flags } of await unpack(read('garden'))) forms[flags.species] = flags.frame;
for (const p of decodePlants(read('planting'))) {
  const [x, y, z, w, h] = forms[p.species];
  const radius = Math.max(1, 0.473 * w * p.width);
  const ox = p.x + (x * Math.cos(p.yaw) - z * Math.sin(p.yaw) * (p.reverse ? -1 : 1)) * p.width;
  const oz = p.z + (x * Math.sin(p.yaw) + z * Math.cos(p.yaw) * (p.reverse ? -1 : 1)) * p.width;
  for (let i = -Math.ceil(radius); i <= radius; i++)
    for (let j = -Math.ceil(radius); j <= radius; j++) {
      const a = 1 - (i * i + j * j) / (radius * radius);
      if (a > 0) point(soft, ox + i, p.y + (y + 0.433 * h * Math.sqrt(a)) * p.height, oz + j);
    }
}
// Fixed coefficients for a racing game. Close solid walls shield more
// than a thin crown. Sample a fan to avoid a post screening a whole car.
function fetchAt(s, d) {
  const p = road.at(s, d);
  let sum = 0;
  for (let i = -8; i <= 8; i++) {
    const a = 0.28 + i * 0.047;
    const dx = -Math.cos(a),
      dz = -Math.sin(a);
    let exposure = 1;
    for (let r = 2; r <= 142; r += r < 27 ? 0.81 : r < 72 ? 1.76 : 3.59) {
      const x = p.px + dx * r,
        z = p.pz + dz * r;
      const ground = terrain.at(x, z);
      const roof = inside(x, z) ? hard[key(x, z)] : -32;
      const tree = inside(x, z) ? soft[key(x, z)] : -32;
      const slope = (cut) => (cut - p.h - 1.08) / (6 + r);
      exposure = Math.min(
        exposure,
        1 - 0.842 * smooth(0.024, 0.534, slope(Math.max(roof, ground))),
        1 - 0.497 * smooth(0.031, 0.645, slope(tree)),
      );
    }
    sum += exposure;
  }
  return sum / 17;
}
const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
const data = [-5, 0, 5].map((d) => {
  const raw = Array.from({ length: n }, (_, i) => fetchAt((i * road.length) / n, d));
  const filtered = raw.map((v, i) => mix(v, 0.5 * (raw[(i + n - 1) % n] + raw[(i + 1) % n]), 0.435));
  console.log(
    'd',
    d,
    'exposure min, mean, max',
    Math.min(...filtered),
    filtered.reduce((a, b) => a + b) / n,
    Math.max(...filtered),
  );
  return filtered.map((v) => alphabet[Math.round(63 * clamp(v, 0, 1))]).join('');
});
const output = new URL('../../coast/core/shelter.mjs', import.meta.url);
const src =
  '// Generated by tools/coast/wind.mjs. Three rows at d = -5, 0 and +5 metres.\n' +
  'export const alphabet = ' +
  JSON.stringify(alphabet) +
  ';\nexport const exposure = [\n' +
  data.map((d) => '  ' + JSON.stringify(d) + ',\n').join('') +
  '];\n';
if (process.argv.includes('--check')) {
  if (readFileSync(output, 'utf8') !== src) throw Error('Exposure map out of date');
} else writeFileSync(output, src);
