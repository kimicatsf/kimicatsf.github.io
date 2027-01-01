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
