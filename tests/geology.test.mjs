import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Circuit } from '../coast/core/ground.mjs';
import { decodeTerrain } from '../coast/world/height.mjs';
import { unpack } from '../coast/world/parcels.mjs';
import { coastline, tideline } from '../coast/world/shore.mjs';
import { measure } from '../tools/coast/geology/inspect.mjs';

const file = (name) => gunzipSync(readFileSync(new URL('../coast/media/' + name + '.bin', import.meta.url)));
const road = new Circuit(),
  ground = decodeTerrain(file('headlands'));
const stones = coastline(road, ground);
test('every placed rock is embedded in the ground or water and all three meshes clear the barriers', async () => {
  const models = await unpack(file('outcrops'));
  assert.equal(models.length, 18);
  assert.ok(stones.length > 2000);
  for (const p of stones) {
    const { gap, s, low, buried } = measure(road, ground, models, p);
    assert.ok(gap > 0.82, 'overhang at ' + s);
    assert.ok(low < 0 && buried > 0.055, 'floating rock at ' + s);
  }
});
test('the intertidal field adds shore foam only at sea level without moving the ground', () => {
  const original = ground.y.slice();
  const { y } = tideline(ground, stones);
  assert.deepEqual(ground.y, original);
  let exposed = 0;
  for (let j = 0; j < original.length; j++) {
    if (y[j] !== original[j]) {
      assert.ok(original[j] <= 0 && y[j] > original[j]);
      if (y[j] > 0) exposed++;
    }
  }
  assert.ok(exposed > 2000);
});
