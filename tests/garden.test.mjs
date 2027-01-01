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
import { clears } from '../tools/coast/garden/clearance.mjs';

const file = (name) => gunzipSync(readFileSync(new URL('../coast/media/' + name + '.bin', import.meta.url)));
const plants = decodePlants(file('planting')),
  models = await unpack(file('garden'));
test('no branch, card or stem hangs into the car and camera envelope', () => {
  const road = new Circuit(),
    ground = decodeTerrain(file('headlands'));
  assert.ok(plants.length > 1500);
  for (const p of plants) {
    assert.ok(p.y > 2 && p.y <= ground.at(p.x, p.z) + 0.061, 'exposed stem at ' + p.x + ' ' + p.z);
    assert.ok(clears(road, models, p, 0.82, 4.68), 'road crossed at ' + p.x + ' ' + p.z);
  }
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
