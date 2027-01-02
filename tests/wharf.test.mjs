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
  const stage = {
    scene: new T.Scene(),
    maps: {},
    quality: 'sport',
    film: { frame: { height: 960 } },
    uniforms: { skyLight: { value: new T.Vector3(0, 1, 0) } },
    prepare: [],
    origin: new T.Vector3(x, y, z),
  };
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
  assert.equal(cabs.material.uniforms.lampPixel.value, 2 / 960);
  stage.quality = 'ultra';
  for (const prepare of stage.prepare) prepare(0, 36);
  assert.equal(cabs.material.uniforms.lampPixel.value, 0);
  cabs.geometry.computeBoundingBox();
  const a = cabs.geometry.boundingBox;
  assert.ok(Math.abs(a.min.y + 2.491) < 0.001);
  assert.ok(a.max.y < 0.124);
});

const dock = async (name) =>
  unpack(gunzipSync(readFileSync(new URL('../coast/media/' + name + '.bin', import.meta.url))));

test('the promenade clears both barriers and all street blades give more than six metres of headroom', async () => {
  const groups = await dock('promenade');
  const a = road.frame(2191);
  const stage = {
    scene: new T.Scene(),
    maps: {},
    uniforms: {},
    origin: new T.Vector3(a.x, a.y, a.z),
    prepare: [],
  };
  const city = new City(stage, {}).add(groups);
  const v = new T.Vector3(),
    matrix = new T.Matrix4(),
    f = {};
  let min = Infinity,
    over = Infinity,
    poles = 0;
  for (const mesh of city.root.children) {
    const { position } = mesh.geometry.attributes;
    if (mesh.name === 'Embarcadero lanterns') poles = mesh.count;
    for (let i = 0; i < (mesh.count ?? 1); i++) {
      if (mesh.isInstancedMesh) mesh.getMatrixAt(i, matrix);
      else matrix.identity();
      for (let j = 0; j < position.count; j++) {
        v.fromBufferAttribute(position, j).applyMatrix4(matrix);
        const hint = a.s + (v.x - a.x) * a.fx + (v.z - a.z) * a.fz;
        road.project(v.x, v.z, hint, f);
        const gap = Math.abs(f.d) - (f.d > 0 ? f.right : f.left);
        if (gap < 0.08) {
          assert.equal(mesh.name, 'Embarcadero signs');
          over = Math.min(over, v.y - road.surface(f, f.d));
        } else min = Math.min(min, gap);
      }
    }
  }
  assert.ok(min > 0.08, 'promenade cut into verge ' + min);
  assert.ok(over > 6 && Number.isFinite(over), 'blade clearance ' + over);
  assert.equal(poles, 32);
});
test('moving the camera back and forth preserves the active street furniture matrices', async () => {
  const stage = { scene: new T.Scene(), maps: {}, uniforms: {}, origin: new T.Vector3(), prepare: [] };
  const city = new City(stage, {}).add(await dock('promenade'));
  const set = city.sets.find((s) => s.mesh.name === 'Benches');
  const eye = stage.origin;
  let previous;
  for (const s of [2012, 2200, 2383, 2969, 2081, 2377, 2012]) {
    const f = road.frame(s);
    eye.set(f.x, f.y + 2.1, f.z);
    set.select(eye, 1);
    const expected = [];
    set.spheres.forEach((sphere, i) => {
      if (sphere.distanceToPoint(eye) < set.to) expected.push(...set.buffer.slice(i * 16, i * 16 + 16));
    });
    const rows = set.mesh.visible ? set.mesh.count : 0;
    const actual = [...set.mesh.instanceMatrix.array.slice(0, 16 * rows)];
    assert.deepEqual(actual, expected);
    if (!previous) previous = actual;
    if (s === 2012) assert.deepEqual(actual, previous);
  }
});

test('the ticket deck meets the paved walk and all seven printed sign faces keep their original orientation', async () => {
  const groups = await dock('pier');
  const ramp = groups.find((g) => g.name === 'Boarding ramp').g;
  const gap = new T.Vector3(),
    current = new T.Vector3();
  let pierDistance = Infinity,
    streetDistance = Infinity,
    prints = 0;
  const a = road.frame(STAR.s);
  const limit = Math.sin(angle),
    cos = Math.cos(angle);
  const { floor } = await import('../tools/coast/scene/promenade.mjs');
  for (let i = 0; i < ramp.attributes.position.count; i++) {
    current.fromBufferAttribute(ramp.attributes.position, i);
    gap.copy(current).sub(new T.Vector3(x, y, z));
    const lx = gap.x * cos + gap.z * limit;
    if (Math.abs(lx + 15.931) < 0.015) pierDistance = Math.min(pierDistance, Math.abs(gap.y));
    if (Math.abs(lx + 26.667) < 0.015) {
      const f = road.project(current.x, current.z, a.s);
      streetDistance = Math.min(streetDistance, Math.abs(floor(road, f.s, f.d) - current.y));
    }
  }
  assert.ok(streetDistance < 0.015 && pierDistance < 0.008);
  for (const { g } of groups) {
    const { uv, surface } = g.attributes;
    const indices = g.index.array;
    for (let i = 0; i < indices.length; i += 3) {
      const j = indices[i],
        a = indices[i + 1],
        b = indices[i + 2];
      const code = Math.round(surface.getX(j) * 255);
      if (code < 48) continue;
      assert.ok(code < 64);
      const det =
        (uv.getX(a) - uv.getX(j)) * (uv.getY(b) - uv.getY(j)) -
        (uv.getY(a) - uv.getY(j)) * (uv.getX(b) - uv.getX(j));
      assert.ok(det > 0.99);
      prints++;
    }
  }
  assert.equal(prints, 14);
});

test('street furniture survives alternating partial, empty and full view volumes', async () => {
  const stage = { scene: new T.Scene(), maps: {}, uniforms: {}, origin: new T.Vector3(), prepare: [] };
  const city = new City(stage, {}).add(await dock('promenade'));
  const set = city.sets.find((s) => s.mesh.name === 'Benches');
  const eye = stage.origin;
  const pivot = set.mesh.boundingSphere.center;
  eye.copy(pivot);
  for (const x of [0, 1, -1, 2, 1, -1, 0]) {
    const view = { volume: { intersectsSphere: () => x !== 2 }, sees: (px) => x * (px - pivot.x) >= 0 };
    set.select(eye, 1, -1, view);
    const expected = [];
    for (const [i, s] of set.spheres.entries()) {
      if (x !== 2 && s.distanceToPoint(eye) < set.to && view.sees(s.center.x)) {
        expected.push(...set.buffer.slice(i * 16, i * 16 + 16));
      }
    }
    const n = set.mesh.visible ? set.mesh.count : 0;
    assert.deepEqual([...set.mesh.instanceMatrix.array.slice(0, 16 * n)], expected);
  }
});

test('each row house keeps the full balcony in front of the driver after a mirror or sun pass', async () => {
  const stage = { scene: new T.Scene(), maps: {}, uniforms: {}, origin: new T.Vector3(), prepare: [] };
  const city = new City(stage, {});
  for (const name of ['market', 'steiner', 'uptown'])
    city.add((await dock(name)).filter((x) => x.flags.facade));
  const view = { stage, volume: { intersectsSphere: () => true }, sees: () => true };
  let houses = 0;
  for (const set of city.sets) {
    houses += set.spheres.length;
    const { geometry: g } = set.mesh;
    const [lite, sport] = set.facade;
    assert.ok(lite > 0 && sport > lite && sport < g.index.count);
    assert.equal(lite % 3, 0);
    assert.equal(sport % 3, 0);
    stage.origin.copy(set.spheres[0].center);
    for (const [mode, q] of [
      ['lite', 1.6],
      ['sport', 1.22],
      ['ultra', 1],
    ]) {
      stage.quality = mode;
      for (const pass of ['far', 'main', 'probe', 'near', 'mirror', 'projector', 'wide', 'main']) {
        set.select(stage.origin, q, -1, { ...view, [pass]: true });
        const full = ['main', 'near', 'projector'].includes(pass) || mode === 'ultra';
        assert.ok(set.mesh.visible);
        assert.deepEqual(g.drawRange, { start: 0, count: full ? Infinity : mode === 'lite' ? lite : sport });
      }
    }
  }
  assert.equal(houses, 261);
});
