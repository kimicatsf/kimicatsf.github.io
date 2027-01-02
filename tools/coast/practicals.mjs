// Bake the distance to the nearest wall around every fixed lamp.
// These are world-space visibility queries. Paint, moving foliage,
// asphalt roughness and the camera response remain live in the game.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import { lampMount } from './scene/stands.mjs';
import { Circuit } from '../../coast/core/ground.mjs';
import { kerbMeshes } from '../../coast/world/rail-geometry.mjs';
import { unpack } from '../../coast/world/parcels.mjs';
import { Town, Frame, normal, distance } from './scene/kit.mjs';

const base = new URL('../../coast/media/', import.meta.url);
const road = new Circuit();
const lamps = [],
  shapes = [];
const tungsten = [1, 0.559, 0.213],
  gas = [1, 0.641, 0.269],
  cream = [1, 0.774, 0.531],
  halide = [0.729, 0.858, 1];
const down = [0, -1, 0];
function lamp(f, p, watts, range, colour, direction = down, cut = -0.39, gap = 0.21) {
  const origin = f.pos(...p).map((x) => Math.round(x * 32) / 32);
  const axis = normal(f.vec(...direction));
  const side = range >= 15 ? 128 : range >= 8 ? 64 : 32;
  lamps.push({ origin, watts, range, colour, axis, cut, gap, side });
}

// The individual rounded lamp shades and gooseneck lights have already
// been modelled. Read them back from the district, grouping lit faces.
function fittings(g, spacing = 0.8) {
  const list = [];
  const { surface, position } = g.attributes;
  for (let i = 0; i < position.count; i++) {
    if (surface.getW(i) < 0.11) continue;
    const p = [position.getX(i), position.getY(i), position.getZ(i)];
    let bulb = list.find((item) => distance(item.ref, p) < spacing);
    if (!bulb) {
      bulb = { ref: p, lo: p.slice(), hi: p.slice() };
      list.push(bulb);
    }
    for (let j = 0; j < 3; j++) {
      bulb.lo[j] = Math.min(bulb.lo[j], p[j]);
      bulb.hi[j] = Math.max(bulb.hi[j], p[j]);
    }
  }
  return list.map(({ lo, hi }) => lo.map((a, i) => (a + hi[i]) * 0.5));
}
function install(name, f, g) {
  if (name === 'Street lights' || name === 'Embarcadero lanterns') {
    // The twin mantles share a frosted source clear of the cast iron.
    lamp(f, [0, 7.014, 0], 83, 24, gas, down, -0.532, 1.105);
  } else if (name.startsWith('Turned work ')) {
    const [point] = fittings(g);
    if (point) lamp(f, point, 8, 6, tungsten, [-0.32, -1, 0], -0.46, 0.2);
  } else if (name === 'Gallery lamps') {
    lamp(f, [-1.021, -0.125, 0], 7.5, 8, cream, [0.22, -1, 0], 0.551, 0.139);
  } else if (name === 'Veranda rails') {
    for (const p of fittings(g)) lamp(f, p, 3.25, 4.5, tungsten, down, -0.146, 0.218);
  } else if (name === 'Work lights') {
    for (const z of [-2.73, 2.73]) lamp(f, [4.42, 3.698, z], 25, 8, halide);
  } else if (name === 'Doors') {
    lamp(f, [-2.238, 4.031, 0], 52, 13, cream, [-0.392, -1, 0], -0.174);
  } else if (name === 'The lookout') {
    lamp(f, [-4.932, 9.101, 0], 95, 21, halide, [-0.974, -1, 0], 0.244);
    for (const z of [-2.55, 2.55]) lamp(f, [-2.33, 8.894, z], 12, 7, cream);
  } else if (name === 'Portable floods') {
    lamp(f, [-0.23, 4.264, 0], 154, 23, halide, [-1, -0.52, 0], 0.414, 0.5);
  } else if (name === 'Sails' || name === 'Tensioners') {
    lamp(f, [lampMount - 0.237, 10.705, -7.005], 401, 35, halide, [-1, -0.725, 0], 0.533, 0.402);
    lamp(f, [lampMount + 0.505, 10.694, -7.005], 55, 15, cream, [1, -0.73, 0], 0.026);
    if (name === 'Sails') lamp(f, [9.747, 10.339, 0], 31, 11, cream);
  } else if (name.startsWith('Stall ')) {
    lamp(f, [-1.98, 2.333, 0], 12, 6, tungsten, [-0.39, -1, 0], -0.331);
  } else if (name === 'Festoon lamps') {
    for (const p of fittings(g, 5.812)) lamp(f, p, 7, 8, tungsten, down, -0.631, 0.286);
  } else if (
    /portico|arcade fittings|Wharf arcade|Freight shed|service • joinery|The cannery|^Market$|Bay hotel/i.test(
      name,
    )
  ) {
    for (const p of fittings(g, 4.22)) lamp(f, p, 16, 10, gas, down, -0.347, 0.41);
  }
}

for (const area of [
  'california',
  'steiner',
  'square',
  'grid',
  'stands',
  'paddock',
  'transport',
  'scoring',
  'ferry',
  'market',
  'pier',
  'promenade',
  'signals',
  'posts',
]) {
  const districts = await unpack(gunzipSync(readFileSync(new URL(area + '.bin', base))));
  const prev = lamps.length;
  for (const { g, name, flags } of districts) {
    const { repeat, contact, shuttle, transparent, from } = flags;
    if (contact || shuttle || transparent || from > 0) continue;
    if (repeat) g.translate(...repeat.origin.map((v) => -v));
    for (const q of repeat?.poses || [null]) {
      const f = q ? new Frame(null, q.slice(9), q.slice(0, 3), q.slice(3, 6), q.slice(6, 9)) : new Frame();
      install(name, f, g);
      shapes.push([g, f]);
    }
  }
  console.log(area, lamps.length - prev);
}
const town = new Town(road);
const f = town.station(new Frame(), road.start + 23.5, 0);
for (let i = -2; i <= 2; i++) lamp(f, [0.69, 6.58, i * 4], 30, 14, cream, down, 0.01);
for (const { metal } of kerbMeshes(road)) if (metal) shapes.push([metal, new Frame()]);
if (lamps.length > 255) throw Error('Lamp index overflow ' + lamps.length);
lamps.sort((a, b) => b.side - a.side);
console.log(lamps.length, 'sources', shapes.length, 'occluders');

function trace() {
  let points = 0,
    count = 0;
  for (const [g] of shapes) {
    points += g.attributes.position.count;
    count += g.index.count;
  }
  const positions = new Float32Array(points * 3),
    faces = new Uint32Array(count);
  let next = 0,
    at = 0;
  for (const [g, f] of shapes) {
    const p = g.attributes.position;
    for (const i of g.index.array) faces[at++] = next + i;
    for (let i = 0; i < p.count; i++) positions.set(f.pos(p.getX(i), p.getY(i), p.getZ(i)), 3 * next++);
  }
  const targets = new Float32Array(lamps.flatMap((s) => [...s.origin, s.range, s.gap, s.side]));
  const input = Buffer.concat(
    [new Uint32Array([next, count / 3, lamps.length]), positions, faces, targets].map((a) =>
      Buffer.from(a.buffer),
    ),
  );
  const dir = mkdtempSync(join(tmpdir(), 'coast-lights-'));
  try {
    const app = join(dir, 'cast');
    execFileSync(process.env.CXX || 'c++', [
      '-std=c++20',
      '-O3',
      '-pthread',
      fileURLToPath(new URL('scene/visibility.cpp', import.meta.url)),
      '-o',
      app,
    ]);
    return execFileSync(app, ['lamps'], { input, maxBuffer: 1 << 24 });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// Header row. Sixteen one-byte references in every eight-metre cell.
// Empty references terminate the list. The last section is a packed
// four-tap contact filter, expanded on load to one RGBA fetch per light.
const w = 2048;
const table = new Uint8Array(w * 4 * 129);
const cells = Array.from({ length: 65536 }, () => []);
const px = [];
let row = 160,
  col = 0,
  cap = 0;
for (let j = 0; j < lamps.length; j++) {
  const {
    origin: [x, y, z],
    watts,
    range,
    colour,
    axis,
    cut,
    side,
  } = lamps[j];
  const short = (v) => {
    const n = Math.round((384 + v) * 32);
    if (n < 0 || n > 65535) throw Error('Out of range');
    return [n >> 8, n & 255];
  };
  const scale = Math.log2(side / 32);
  if (col + side > w) {
    col = 0;
    row += cap;
    cap = 0;
  }
  cap = Math.max(cap, side);
  const byte = (a) => Math.round(a * 255);
  const m = [
    ...short(x),
    ...short(y),
    ...short(z),
    range * 4,
    Math.round(Math.sqrt(watts) * 12),
    ...colour.map(byte),
    byte(0.5 + 0.5 * axis[0]),
    byte(0.5 + 0.5 * axis[2]),
    byte(0.5 + 0.5 * cut),
    scale * 64 + col / 32,
    row / 32,
  ];
  if (m.some((v) => !Number.isInteger(v) || v < 0 || v > 255 || !Number.isFinite(v)))
    throw Error('Light intensity overflow');
  table.set(m, 16 * (j + 1));
  px.push({ col, row, side });
  col += side;
  const i0 = Math.floor((x + 384 - range) / 8),
    i1 = Math.floor((x + 384 + range) / 8);
  const k0 = Math.floor((z + 384 - range) / 8),
    k1 = Math.floor((z + 384 + range) / 8);
  for (let i = i0; i <= i1; i++)
    for (let k = k0; k <= k1; k++) {
      const dx = Math.max(0, Math.abs(i * 8 - 380 - x) - 4);
      const dz = Math.max(0, Math.abs(k * 8 - 380 - z) - 4);
      if (dx * dx + dz * dz >= range * range) continue;
      if (i < 0 || i >= 256 || k < 0 || k >= 256) throw Error('Light list clipped');
      cells[i + 256 * k].push(j + 1);
    }
}
let occupied = 0,
  peak = 0;
for (const [i, cell] of cells.entries()) {
  if (!cell.length) continue;
  peak = Math.max(peak, cell.length);
  occupied++;
  if (cell.length > 16) continue;
  table.set(cell, w * 4 + i * 16);
}
const height = row + cap;
console.log(w, height, 'active', occupied, 'max / cell', peak);
if (peak > 16 || height > w) throw Error('Lighting texture overflow');
const distances = trace();
if (distances.length !== px.reduce((n, t) => n + t.side * t.side, 0)) throw Error('Truncated shadows');
new DataView(table.buffer).setUint16(0, height, true);
table[2] = lamps.length;
table[3] = 1;
const output = gzipSync(Buffer.concat([table, distances]), { level: 9 });
writeFileSync(new URL('lamps.bin', base), output);
console.log(distances.length, 'rays', output.length, 'bytes on disk');
