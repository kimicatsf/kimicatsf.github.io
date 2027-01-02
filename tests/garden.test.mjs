import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Circuit } from '../coast/core/ground.mjs';
import { decodeTerrain } from '../coast/world/height.mjs';
import { unpack } from '../coast/world/parcels.mjs';
import { decodePlants } from '../coast/world/planting.mjs';
import { connectSprays } from '../coast/world/growth.mjs';
import { ContactPrint } from '../coast/world/shade.mjs';
import { roof } from '../coast/world/ridge.mjs';
import { habitat, STRIDE } from '../coast/world/habitat.mjs';
import { coastline } from '../coast/world/shore.mjs';
import { ledges } from '../tools/coast/garden/substrate.mjs';
import { SEQUENCES, roadside } from '../tools/coast/scene/signals.mjs';
import { boundary, railHeight } from '../coast/world/kerbside.mjs';
import { safeForTree } from '../tools/coast/scene/footprint.mjs';
import { uplandLots } from '../tools/coast/scene/upland.mjs';
import { clears } from '../tools/coast/garden/clearance.mjs';

const file = (name) => gunzipSync(readFileSync(new URL('../coast/media/' + name + '.bin', import.meta.url)));
const plants = decodePlants(file('planting')),
  models = await unpack(file('garden'));
test('no branch, card or stem hangs into the car and camera envelope', () => {
  const road = new Circuit(),
    ground = decodeTerrain(file('headlands'));
  const lid = roof(road, ground);
  assert.ok(plants.length > 1500);
  for (const p of plants) {
    assert.ok(p.y > 2 && p.y <= lid.at(p.x, p.z) + 0.061, 'exposed stem at ' + p.x + ' ' + p.z);
    assert.ok(clears(road, models, p, 0.82, 4.68), 'road crossed at ' + p.x + ' ' + p.z);
  }
});
test('no trunk starts beneath a large outcrop at any level of detail', async () => {
  const road = new Circuit(),
    terrain = decodeTerrain(file('headlands'));
  const sample = ledges(coastline(road, terrain), await unpack(file('outcrops')));
  for (const { x, y, z } of plants) assert.ok(sample(x, z, y) - y < 1.2, 'rock at ' + x + ' ' + z);
});
test('each detailed specimen can continuously reach its second silhouette', () => {
  connectSprays(models);
  for (let k = 0; k < models.length; k += 2) {
    const fine = models[k],
      coarse = models[k + 1];
    assert.equal(fine.name, coarse.name);
    const data = fine.g.attributes.retreat;
    assert.equal(data.count, fine.g.attributes.position.count);
    assert.ok(data.array.every(Number.isFinite));
    assert.ok(data.array.every((v) => Math.abs(v) < 40));
    assert.ok(fine.g.index.count > coarse.g.index.count);
  }
});
test('the contact mask stays local and saturates safely under overlapping crowns', () => {
  const field = new ContactPrint();
  for (let i = 0; i < 20; i++) field.oval(45, 32, 4, 0.64);
  assert.ok(field.sample(45, 32) > 0.97);
  assert.equal(field.sample(58, 36), 0);
});

test('the verge has no roots or large crowns in the lane, including the opposite side of the hairpin', () => {
  const road = new Circuit(),
    terrain = decodeTerrain(file('headlands'));
  const { counts, cells } = habitat(road, terrain, new ContactPrint());
  for (const n of counts) assert.ok(n > 500);
  const o = {};
  for (const { items } of cells) {
    assert.equal(items.length % STRIDE, 0);
    const x = items[0],
      z = items[2],
      hint = road.project(x, z).s;
    for (let k = 0; k < items.length; k += STRIDE) {
      const x = items[k],
        z = items[k + 2];
      let f = road.project(x, z, hint, o);
      const w = Math.hypot(items[k + 4], items[k + 5]),
        h = items[k + 6];
      if (Math.abs(f.d) > 17 || (f.s > 1250 && f.s < 1580)) f = road.project(x, z, undefined, o);
      const gap = Math.abs(f.d) - (f.d < 0 ? f.left : f.right);
      assert.ok(gap > 0.172, 'verge root at ' + f.s);
      if (h > 0.66) assert.ok(gap - w * 0.6 > -0.32, 'intruding crown at ' + f.s);
    }
  }
});

test('planting around the final gravel bend misses both rows of houses and leaves the chevrons visible', () => {
  const road = new Circuit(),
    terrain = decodeTerrain(file('headlands'));
  const { lots } = uplandLots(road, terrain);
  const buildings = lots.filter((q) => q.c[0] < 166 && q.c[0] > -100 && q.c[2] < 160 && q.c[2] > -80);
  const [direction, out, stations] = SEQUENCES.at(-1),
    side = -direction;
  const boards = stations.map((s) => roadside(road, s, side, out, railHeight(boundary(s, side)) + 0.943).o);
  const { cells } = habitat(road, terrain, new ContactPrint());
  const beside = new Uint32Array(boards.length);
  for (const cell of cells) {
    if (cell.x > 132 || cell.x < -120 || cell.z < -40 || cell.z > 163) continue;
    const p = cell.items;
    for (let i = 0; i < p.length; i += STRIDE) {
      const x = p[i],
        y = p[i + 1],
        z = p[i + 2],
        h = p[i + 6],
        width = Math.hypot(p[i + 4], p[i + 5]);
      if (road.project(x, z).s < 4009) continue;
      assert.ok(
        buildings.every((q) => safeForTree(q, x, z, 0.57 * width)),
        'foliage inside property at ' + x + ' ' + z,
      );
      for (const [j, [a, b, c]] of boards.entries()) {
        const clearance = Math.hypot(x - a, z - c) - 0.61 * width;
        if (clearance < 4) beside[j]++;
        if (clearance < 0.63)
          assert.ok(y + 1.122 * h < b - 0.663 - 0.22, 'obscures turn arrow ' + stations[j]);
      }
    }
  }
  assert.ok(
    beside.every((n) => n > 14),
    'unexpected gap in the planted verge',
  );
});

test('all rotated cliff and boulder models fit their surveyed bounds at every resolution', async () => {
  for (const { g } of await unpack(file('outcrops'))) {
    g.computeBoundingBox();
    for (const corner of [g.boundingBox.min, g.boundingBox.max])
      for (const x of corner.toArray()) assert.ok(Math.abs(x) <= 0.501);
  }
  const road = new Circuit(),
    terrain = decodeTerrain(file('headlands'));
  const plots = coastline(road, terrain);
  assert.ok(plots.length > 2000);
  for (const p of plots) {
    for (const x of [-0.501, 0.501])
      for (const y of [-0.501, 0.501])
        for (const z of [-0.501, 0.501]) {
          const world = (i) => x * p.X[i] + y * p.Y[i] + z * p.Z[i];
          assert.ok(Math.abs(world(0)) < p.rx && Math.abs(world(1)) < p.ry && Math.abs(world(2)) < p.rz);
        }
  }
});

test('balconies and park beds retain the rooted leaf pairs and corresponding flower layers', async () => {
  let count = 0;
  for (const site of ['steiner', 'square', 'presidio']) {
    for (const { g, flags, name } of await unpack(file(site))) {
      const { surface, uv, finish, position } = g.attributes;
      const channel = (i) => Math.round(255 * surface.getX(i));
      const seen = new Set();
      for (let index = 0; index < position.count; index++) {
        const layer = channel(index);
        if (layer < 68) continue;
        seen.add(layer);
        assert.ok(layer <= 72);
        const h = position.getY(index) - finish.getW(index);
        if (layer === 70 || layer === 71) assert.ok(h > 0.19 && h < 0.69, name);
        if (layer !== 72) {
          for (const c of [uv.getX(index), uv.getY(index)]) assert.ok(c >= -0.041 && c <= 1.041);
        }
      }
      if (!seen.size) continue;
      count += flags.repeat.poses.length;
      assert.ok(seen.has(72));
      assert.equal(seen.has(70), seen.has(68));
      assert.equal(seen.has(71), seen.has(69));
      assert.ok(seen.has(68) || seen.has(69));
      for (let j = 0; j < g.index.count; j += 3) {
        const first = channel(g.index.getX(j));
        if (first < 68) continue;
        for (const k of [1, 2]) assert.equal(channel(g.index.getX(j + k)), first);
      }
    }
  }
  assert.equal(count, 139);
});
