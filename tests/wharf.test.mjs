import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Circuit } from '../coast/core/ground.mjs';
import { unpack } from '../coast/world/parcels.mjs';
import { City } from '../coast/world/city.mjs';
import * as T from '../coast/vendor/engine.mjs';
import { RIDE, RIM, COUNT, cabinTransform, wheelAngle } from '../coast/world/wheel.mjs';
import { STAR, starBase } from '../tools/coast/scene/observation.mjs';
import { TAU } from '../coast/core/math.mjs';

const road = new Circuit();
const [x, y, z, angle] = starBase(road);
const axis = new T.Vector3(Math.cos(angle), 0, Math.sin(angle));
const up = new T.Vector3(0, 1, 0);
const m = new T.Matrix4();

test('every swinging cabin follows its trunnion over a full rotation', () => {
  const a = new T.Vector3(),
    p = new T.Vector3();
  const first = new T.Vector3(),
    prior = new T.Vector3();
  for (let t = 0; t <= RIDE; t += 0.25) {
    for (let j = 0; j < COUNT; j++) {
      cabinTransform(m, axis, t, j);
      p.setFromMatrixPosition(m);
      a.copy(up)
        .multiplyScalar(RIM)
        .applyAxisAngle(axis, wheelAngle(t) + (TAU * j) / COUNT);
      assert.ok(p.distanceTo(a) < 1e-6);
      const hanger = a.copy(up).transformDirection(m);
      assert.ok(hanger.dot(up) > 0.99998);
      assert.ok(Math.abs(p.dot(axis)) < 0.0001);
      assert.ok(p.y + STAR.height - 2.491 > 0.75);
      if (j) assert.ok(p.distanceTo(prior) > 3.5);
      else first.copy(p);
      prior.copy(p);
    }
    assert.ok(p.distanceTo(first) > 3.5);
  }
});

test('the wheel is a rotating assembly and a single instanced cabin mesh, including on seek', async () => {
  const data = readFileSync(new URL('../coast/media/midway.bin', import.meta.url));
  assert.ok(data.length < 300000);
  const groups = await unpack(gunzipSync(data));
  const stage = { scene: new T.Scene(), maps: {}, uniforms: {}, prepare: [], origin: new T.Vector3(x, y, z) };
  const city = new City(stage, {});
  city.add(groups);
  const rim = city.root.getObjectByName('Wheel'),
    cabs = city.root.getObjectByName('Gondolas');
  assert.ok(cabs.isInstancedMesh && cabs.count === COUNT);
  assert.ok(rim.material.defines.MOVING_PART);
  const axle = new T.Vector3(x, y + STAR.height, z);
  const fromWheel = new T.Vector3(),
    fromCar = new T.Vector3();
  let frame;
  for (const t of [36, 87.333, 1.622, 1e3, 36]) {
    for (const prepare of stage.prepare) prepare(0, t);
    stage.scene.updateMatrixWorld(true);
    cabs.getMatrixAt(0, m);
    fromCar.setFromMatrixPosition(m).applyMatrix4(cabs.matrixWorld);
    fromWheel.set(0, RIM, 0).applyMatrix4(rim.matrixWorld);
    assert.ok(fromWheel.distanceTo(fromCar) < 0.00001);
    assert.ok(Math.abs(fromCar.distanceTo(axle) - RIM) < 0.00001);
    if (!frame) frame = fromCar.clone();
  }
  assert.ok(fromCar.distanceTo(frame) < 0.00001);
  cabs.geometry.computeBoundingBox();
  const a = cabs.geometry.boundingBox;
  assert.ok(Math.abs(a.min.y + 2.491) < 0.001);
  assert.ok(a.max.y < 0.124);
});
