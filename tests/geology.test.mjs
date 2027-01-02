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

import { point } from '../tools/coast/scene/cape.mjs';
import { visit } from './parcel.mjs';
test('the two lighthouse decks reach rock, the footbridge crosses the gap and the stair clears the rally road', async () => {
  const groups = await unpack(file('lantern'));
  let closest = Infinity;
  const f = {};
  visit(groups, (p) => {
    road.project(p.x, p.z, 3483, f);
    closest = Math.min(closest, -f.left - f.d);
  });
  assert.ok(closest > 1.22 && closest < 3.74, String(closest));
  for (const [start, end, h, depth] of [
    [52.1, 70.519, -0.097, 4.936],
    [70.613, 81.784, -4.076, 2.73],
  ]) {
    for (let u = start; u < end; u += 0.228)
      for (let v = -5.79; v <= 5.79; v += 0.234) {
        const [x, y, z] = point.pos(u, h, v);
        const distance = y - ground.at(x, z);
        assert.ok(distance > 0.069 && distance < depth, [u, v, distance].join(' '));
      }
  }
  const [x, y, z] = point.pos(29, -0.49, 0);
  assert.ok(y - ground.at(x, z) > 30);
});
