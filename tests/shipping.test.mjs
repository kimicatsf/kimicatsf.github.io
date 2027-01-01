import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Circuit } from '../coast/core/ground.mjs';
import { TOWER, FAR, END, ANCHOR, throughGate } from '../coast/world/span.mjs';
import { decodeTerrain } from '../coast/world/height.mjs';
import { coastZ } from '../tools/coast/scene/peninsula.mjs';
import { passages, Passage, seaLevel, wakeSlope } from '../coast/world/seaway.mjs';
import { ferries, floatVessel, HULL, DEMI, vessel } from '../coast/world/shipping.mjs';
import { unpack } from '../coast/world/parcels.mjs';
import * as T from '../coast/vendor/engine.mjs';

const data = (name) => gunzipSync(readFileSync(new URL('../coast/media/' + name + '.bin', import.meta.url)));
const road = new Circuit(),
  terrain = decodeTerrain(data('headlands')),
  at = throughGate(road);
const routes = passages.map((q) => new Passage(q));

test('both catamarans hold their scheduled speed and clear the shore, piers and tower foundations', () => {
  const piers = [ANCHOR, TOWER, FAR, END].map((t) => at(t, 0, 0));
  for (const [id, route] of routes.entries()) {
    const { speed, epoch, path } = passages[id];
    const [x0, z0] = path[0],
      start = route.at(epoch);
    assert.ok(Math.hypot(start.x - x0, start.z - z0) < 1e-7);
    for (let t = -4; t < route.period; t += 0.404) {
      const { x, z, fx, fz, k } = route.at(t);
      const follow = route.at(t + 0.005),
        early = route.at(t - route.period),
        back = route.at(t, route.length);
      assert.ok(Math.abs(Math.hypot(follow.x - x, follow.z - z) / 0.005 - speed) < 0.001);
      assert.ok(Math.hypot(early.x - back.x, early.z - back.z) < 1e-7);
      assert.ok(Math.abs(k) * speed * speed < 0.75);
      assert.ok(Math.abs(Math.hypot(fx, fz) - 1) < 1e-8);
      assert.ok(Math.hypot(x - early.x, z - early.z) < 1e-7);
      for (const [a, , b] of piers) assert.ok(Math.hypot(a - x, b - z) > 110);
      for (const u of [-0.5, 0, 0.5])
        for (const d of [-6, 0, 6]) {
          const a = x + fx * u * HULL - fz * d,
            b = z + fz * u * HULL + fx * d;
          assert.ok(terrain.at(a, b) < -15);
          assert.ok(coastZ(a) - b > 180);
        }
    }
  }
});

test('hull pose follows a supporting plane on the rendered swells, including after seeks', () => {
  const m = new T.Matrix4();
  let movement = 0,
    samples = 0;
  for (const route of routes)
    for (let t = 0; t < route.period; t += 1.868) {
      const p = route.at(t);
      const eye = new T.Vector3(p.x, 5, p.z);
      floatVessel(m, p, t, route.speed, eye);
      assert.ok(Math.abs(m.determinant() - 1) < 1e-7);
      assert.ok(Math.abs(m.elements[12] - p.x) < 1e-8);
      let expected = 0;
      for (const side of [-DEMI, DEMI])
        for (let i = -4; i <= 4; i++) {
          const a = p.x + 4.28 * i * p.fx - side * p.fz;
          const b = p.z + 4.28 * i * p.fz + side * p.fx;
          expected += seaLevel(a, b, t);
        }
      assert.ok(Math.abs(m.elements[13] - expected / 18) < 1e-6);
      movement += m.elements[13] ** 2;
      samples++;
      assert.ok(Math.abs(m.elements[13]) < 0.3);
      assert.ok(m.elements[5] > 0.984);
      floatVessel(m, p, t, route.speed, new T.Vector3(9999, 4, 4444));
      assert.equal(m.elements[13], 0);
    }
  // These swells should produce centimetres of heave on a 40 m hull.
  const rms = Math.sqrt(movement / samples);
  assert.ok(rms > 0.019 && rms < 0.061);
});

test('wake arms widen at low Froude number and sample the curved path astern', async () => {
  assert.ok(Math.abs(Math.atan(wakeSlope(8, HULL)) - Math.asin(1 / 3)) < 1e-9);
  assert.ok(wakeSlope(20, HULL) < wakeSlope(11, HULL));
  const stage = { origin: new T.Vector3(900, 6, 512), prepare: [] };
  const sea = ferries(stage);
  const groups = await unpack(data('shipping'));
  const meshes = groups.map(({ g, flags }) => vessel(stage, g, null, flags.ship));
  const sample = (t) => {
    for (const run of stage.prepare) run(0, t);
    return sea.fleet.map((s) => [...s.matrix.elements, ...s.wake]);
  };
  const first = sample(41);
  assert.equal(meshes[0].count, 2);
  assert.ok(meshes.find((m, i) => groups[i].name === 'RETURN').visible);
  sample(579);
  assert.deepEqual(first, sample(41));
  for (const { route, wake } of sea.fleet)
    for (let i = 0; i < 7; i++) {
      const a = route.at(41 - (36 * i) / route.speed);
      assert.ok(Math.hypot(wake[4 * i] - a.x, wake[4 * i + 1] - a.z) < 0.0002);
    }
});
