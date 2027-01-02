import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { decodeTerrain } from '../coast/world/height.mjs';
import {
  Vector3,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  DoubleSide,
  PerspectiveCamera,
} from '../coast/vendor/engine.mjs';
import { kitePattern, patches, hems, tabs } from '../coast/world/aircells.mjs';
import { wave, placeKite, flutter } from '../coast/world/fetch.mjs';
import { kiteAt, bollard, cord, hitch, ropeLength } from '../coast/world/windline.mjs';

import { flights, delta } from '../coast/world/fair.mjs';
import { overPresidio, airborne } from '../coast/view/bluff.mjs';
const file = (name) => gunzipSync(readFileSync(new URL('../coast/media/' + name + '.bin', import.meta.url)));
const ground = decodeTerrain(file('headlands'));
const post = (x, z, y = 0.896) => new Vector3(x, ground.at(x, z) + y, z);
const mast = post(...bollard, 1.098);

test('no flipped bands at the black hook even as the tail crosses vertical', () => {
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3();
  const frames = Array.from({ length: hems + 1 }, () => new Matrix4());
  for (let t = 0; t < 1800; t += 0.227) {
    wave(t, kiteAt(t).speed, frames);
    for (let i = 1; i <= hems; i++) {
      const m = frames[i],
        n = frames[i - 1];
      assert.ok(Math.abs(m.determinant() - 1) < 1e-9);
      const step = a.setFromMatrixPosition(m).distanceTo(b.setFromMatrixPosition(n));
      assert.ok(Math.abs(1 - step) < 1e-10);
      for (const k of [0, 1, 2])
        assert.ok(a.setFromMatrixColumn(m, k).dot(b.setFromMatrixColumn(n, k)) > 0.786);
      if (i > 6) assert.ok(a.setFromMatrixPosition(m).x > 23);
      // The inside skin must not fold backwards through the bend.
      const r = 1.78 - 0.614 * (i / hems) + 0.347 * (i / hems) ** 3;
      for (let j = 0; j < 8; j++) {
        const theta = (Math.PI / 4) * j;
        a.set(0, r * Math.cos(theta), r * Math.sin(theta));
        b.copy(a).applyMatrix4(n);
        a.applyMatrix4(m).sub(b);
        assert.ok(c.setFromMatrixColumn(m, 0).dot(a) > 0.19);
      }
    }
  }
});

test('bridle patches meet the eight sewn-in attachment points at all three detail levels', () => {
  const g = kitePattern();
  const c = new Mesh(g, new MeshBasicMaterial({ side: DoubleSide }));
  const h = new Vector3(...hitch),
    ranges = g.userData.ranges;
  assert.equal(ranges.length, 3);
  for (const attribute of Object.values(g.attributes)) {
    assert.equal(attribute.count, g.attributes.position.count);
    assert.ok(attribute.array.every(Number.isFinite));
  }
  const n = new Vector3();
  for (let i = 0; i < g.attributes.normal.count; i++) {
    assert.ok(Math.abs(1 - n.fromBufferAttribute(g.attributes.normal, i).length()) < 1e-6);
  }
  let offset = 0;
  ranges.forEach(([start, count], i) => {
    assert.equal(start, offset);
    assert.ok(count / 3 < [26000, 6800, 1777][i]);
    assert.equal(count % 3, 0);
    offset += count;
    g.setDrawRange(start, count);
    for (const side of [-1, 1])
      for (const [point] of patches(side)) {
        const d = new Vector3(...point).sub(h),
          len = d.length();
        const ray = new Raycaster(h, d.normalize(), 0.1, len * 1.084);
        const hit = ray.intersectObject(c).find(({ face }) => g.attributes.part.getX(face.a) === 0);
        assert.ok(hit);
        if (i === 0) assert.ok(Math.abs(hit.distance - len) < 0.004);
      }
  });
  assert.equal(g.index.count, offset);
});

test('the main line stays a fixed length under load and the swivel tracks the first band of fleece', () => {
  const centre = new Vector3(),
    m = new Matrix4(),
    a = new Vector3(),
    b = new Vector3();
  const frames = Array.from({ length: tabs + 1 }, () => new Matrix4());
  for (let t = -30; t < 7200; t += 2.345) {
    const air = kiteAt(t);
    assert.ok(air.tension > 3000 && air.tension < 7200);
    assert.ok(air.sag > 0.017 && air.sag < 0.057);
    cord(a, mast, air, 0);
    let len = 0;
    for (let i = 1; i <= 16; i++) {
      cord(b, mast, air, i / 16);
      len += b.distanceTo(a);
      a.copy(b);
      assert.ok(a.y - ground.at(a.x, a.z) > 0.85);
    }
    assert.ok(Math.abs(len - ropeLength) < 1e-6);
    cord(centre, mast, air, 1);
    placeKite(m, air, centre);
    assert.ok(Math.abs(m.determinant() - 1) < 1e-9);
    flutter(t, air, frames);
    assert.ok(a.setFromMatrixPosition(frames[0]).applyMatrix4(m).distanceTo(centre) < 1e-9);
    for (let j = 1; j < frames.length; j++) {
      const d = a.setFromMatrixPosition(frames[j]).distanceTo(b.setFromMatrixPosition(frames[j - 1]));
      assert.ok(Math.abs(0.545 - d) < 1e-9 && Math.abs(frames[j].determinant() - 1) < 1e-9);
    }
  }
});

test('six delta finishes, separate flight lines and surface clearance under gusts', () => {
  assert.deepEqual(flights.map((f) => f[4]).sort(), [0, 1, 2, 3, 4, 5]);
  const flight = flights.map(([x, z, length, width], i) => ({
    i,
    post: post(x, z),
    length,
    width,
    m: new Matrix4(),
    point: new Vector3(),
    sag: new Vector3(),
  }));
  const centre = new Vector3(),
    arm = new Vector3(),
    temp = new Vector3();
  const sample = (p, q, v, u) => temp.lerpVectors(p, q, u).addScaledVector(v, 4 * u * (1 - u));
  const base = new Vector3(),
    m = new Matrix4();
  for (let t = 0; t < 3100; t += 0.923) {
    const air = kiteAt(t);
    placeKite(m, air, cord(base, mast, air, 1));
    centre.setFromMatrixPosition(m);
    for (const k of flight) {
      delta(k.i, k.post, t, k.m, k.sag);
      k.point.setFromMatrixPosition(k.m);
      assert.ok(Math.abs(k.m.determinant() / k.width ** 3 - 1) < 1e-9);
      const arc = k.post.distanceTo(k.point) + (8 * k.sag.lengthSq()) / (3 * k.length);
      assert.ok(Math.abs(arc - k.length) < 1e-8);
      for (let i = 0; i <= 8; i++) {
        const v = sample(k.post, k.point, k.sag, i / 8);
        assert.ok(v.y > ground.at(v.x, v.z) + 0.7);
        assert.ok(v.distanceTo(centre) > 15);
      }
    }
    for (const a of flight)
      for (const b of flight) {
        if (a === b) continue;
        const d = arm.subVectors(b.point, b.post);
        const x = temp.subVectors(a.point, b.post).dot(d) / d.lengthSq();
        const p = sample(b.post, b.point, b.sag, Math.max(0, Math.min(1, x)));
        assert.ok(p.distanceTo(a.point) > 0.6 * a.width + 3);
        assert.ok(a.point.distanceTo(b.point) > 0.6 * (a.width + b.width) + 12);
      }
  }
});
test('a trip above the bay stays behind the canopy edge in both orientations', () => {
  assert.deepEqual([100, 357, 358, 552, 729, 730, 1290].map(overPresidio), [
    false,
    false,
    true,
    true,
    true,
    false,
    false,
  ]);
  const camera = new PerspectiveCamera(60, 1, 0.071, 2000);
  const lens = {
    pos: new Vector3(),
    aim: new Vector3(),
    u: new Vector3(),
    stage: { camera },
    apply(field) {
      camera.position.copy(this.pos);
      camera.up.copy(this.u);
      camera.lookAt(this.aim);
      camera.fov = field;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    },
  };
  const poses = [
    [142, -4, -9, 39],
    [128, 68, 48, 26],
    [2347.219, 67.885249, 49.9861, 26],
    [99, -23, -18, 46],
    [673, 68, 52, 46],
    ...Array.from({ length: 240 }, (_, i) => [
      i * 7.932,
      i % 2 ? 68 : -23,
      i % 3 ? -18 : 52,
      i % 5 ? 46 : 26,
    ]),
  ];
  for (const [t, bearing, climb, boom] of poses) {
    for (const aspect of [16 / 9, 3 / 2, 1, 4 / 5, 9 / 16]) {
      camera.aspect = aspect;
      const shot = airborne(lens, mast, t, { bearing, climb, boom });
      assert.ok(camera.fov > 21 && camera.fov < 125);
      assert.ok(shot.plane > 12 && shot.plane < 60);
      const { x, y, z } = lens.pos;
      assert.ok(x >= 686 - 1e-6 && z >= -37.001 && z <= 10.501);
      assert.ok(y - ground.at(x, z) > 2);
      assert.ok(camera.projectionMatrixInverse.elements.every(Number.isFinite));
    }
  }
});
