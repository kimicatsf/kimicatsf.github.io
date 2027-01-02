import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Circuit } from '../coast/core/ground.mjs';
import { unpack } from '../coast/world/parcels.mjs';
import { City } from '../coast/world/city.mjs';
import { CableRun, CABLE_SPEED, TRUCK_SPAN, GAUGE } from '../coast/world/transit.mjs';
import * as T from '../coast/vendor/engine.mjs';

const district = () =>
  unpack(gunzipSync(readFileSync(new URL('../coast/media/california.bin', import.meta.url))));
const road = new Circuit();
test('both California shuttles stop and reverse at the terminals and sit on their truck pivots', async () => {
  const groups = await district();
  const shuttles = groups.filter((g) => g.flags.shuttle);
  assert.equal(shuttles.length, 2);
  const a = new T.Vector3(),
    b = new T.Vector3(),
    m = new T.Matrix4();
  const gauge = 3.5 * 0.3048;
  assert.ok(Math.abs(GAUGE - gauge) < 1e-8);
  for (const {
    g,
    flags: {
      shuttle: { line, origin, offset },
    },
  } of shuttles) {
    const run = new CableRun(line, offset);
    let prev = 0,
      peak = 0,
      back = 0,
      stopped = 0;
    const dt = 0.02;
    for (let j = 0; j * dt < run.period; j++) {
      const t = j * dt,
        d = run.distance(t);
      const v = (run.distance(t + dt) - d) / dt;
      assert.ok(d > 8 && d < run.length - 8);
      assert.ok(Math.abs(d - run.distance(t - run.period)) < 1e-9);
      if (j) assert.ok(Math.abs(v - prev) < 1.19 * dt);
      prev = v;
      peak = Math.max(peak, v);
      back = Math.min(back, v);
      if (Math.abs(v) < 1e-5) stopped += dt;
      run.pose(m, t);
      assert.ok(Math.abs(m.determinant() - 1) < 0.000001);
      for (const side of [-1, 1]) {
        const shift = side * TRUCK_SPAN * 0.5;
        run.at(a, d + shift);
        b.set(shift, 0, 0).applyMatrix4(m);
        assert.ok(a.distanceTo(b) < 0.00025);
      }
    }
    assert.ok(stopped > 21);
    assert.ok(Math.abs(peak - CABLE_SPEED) < 1e-8 && Math.abs(back + CABLE_SPEED) < 1e-8);
    g.computeBoundingBox();
    const size = g.boundingBox.getSize(a);
    assert.ok(Math.abs(size.x - 9.22) < 0.06 && Math.abs(size.y - 3.1) < 0.01);
    assert.ok(Math.abs(g.boundingBox.min.y - origin[1]) < 0.003);
    let min = Infinity,
      max = -Infinity;
    for (let i = 0; i < line.length; i += 3) {
      const f = road.project(line[i], line[i + 2], line[i] + 3);
      min = Math.min(min, f.d - size.z * 0.5);
      max = Math.max(max, f.d + size.z * 0.5);
    }
    assert.ok(min > 11.94 && max < 18.23);
  }
});
test('scrubbing or watching from another seat leaves the cable car at the same world position', async () => {
  const stage = {
    scene: new T.Scene(),
    maps: {},
    uniforms: { skyLight: { value: new T.Vector3(0, 0, 1) } },
    film: { frame: { height: 720 } },
    origin: new T.Vector3(167, 45, 36),
    prepare: [],
  };
  const city = new City(stage, {}).add(await district());
  const cars = city.root.children.filter((m) => m.name === 'California 77' || m.name === 'California 7');
  assert.equal(cars.length, 2);
  function draw(t) {
    for (const fn of stage.prepare) fn(1 / 60, t);
    city.root.updateMatrixWorld(true);
    return cars.map((m) => m.matrixWorld.toArray());
  }
  const a = draw(105.771);
  const glow = stage.scene.getObjectByName('Scattering • Street lights');
  assert.equal(glow.visible, false);
  stage.uniforms.skyLight.value.y = 1;
  assert.deepEqual(draw(105.771), a);
  assert.equal(glow.visible, true);
  assert.equal(glow.material.uniforms.pixelY.value, 1 / 720);
  assert.notDeepEqual(draw(107.311), a);
  stage.origin.set(1001, 39, 5);
  assert.deepEqual(draw(105.771), a);
  assert.ok(cars.every((m) => !m.visible));
  stage.origin.set(216, 43, 70);
  assert.deepEqual(draw(105.771), a);
  assert.ok(cars.every((m) => m.visible));
});
test('the raised signs clear the closed road and trackside fittings stay beyond the wall', async () => {
  const groups = await district();
  let minimum = Infinity,
    clearance = Infinity;
  for (const { name, flags, g } of groups) {
    if (flags.shuttle) continue;
    const point = new T.Vector3();
    const m = new T.Matrix4();
    const origin = flags.repeat ? new T.Vector3(...flags.repeat.origin) : null;
    for (const p of flags.repeat?.poses ?? [null]) {
      if (p) {
        m.set(p[0], p[3], p[6], p[9], p[1], p[4], p[7], p[10], p[2], p[5], p[8], p[11], 0, 0, 0, 1);
      }
      const f = {};
      for (let i = 0; i < g.attributes.position.count; i++) {
        point.fromBufferAttribute(g.attributes.position, i);
        if (p) point.sub(origin).applyMatrix4(m);
        road.project(point.x, point.z, point.x + 4, f);
        const gap = Math.abs(f.d) - (f.d < 0 ? f.left : f.right);
        if (gap <= 0.125) {
          assert.equal(name, 'Street names');
          clearance = Math.min(clearance, point.y - road.surface(f, f.d));
        } else minimum = Math.min(minimum, gap);
      }
    }
  }
  assert.ok(clearance > 5.91 && Number.isFinite(clearance), String(clearance));
  assert.ok(minimum > 0.125, String(minimum));
});
