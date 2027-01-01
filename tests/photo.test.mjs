import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Circuit } from '../coast/core/ground.mjs';
import { place } from '../coast/core/rig.mjs';
import { RATE } from '../coast/core/step.mjs';
import { Session, Replay } from '../coast/session.mjs';
import { Moment } from '../coast/view/moment.mjs';
import { Photograph, ratios } from '../coast/view/photograph.mjs';
import { Lens } from '../coast/view/camera.mjs';
import { paper, contactSize, samples } from '../coast/view/printer.mjs';
import { expose, iris } from '../coast/view/pupil.mjs';
import { PerspectiveCamera, Vector3 } from '../coast/vendor/engine.mjs';
import { projected } from '../coast/view/framing.mjs';
const road = new Circuit();
const s = new Session(road, { mode: 'trial', seed: 141 });
for (let i = 0; i < 1232; i++) s.tick({ throttle: 1, steer: i > 1200 ? -0.15 : 0 });
const almost = (x, y, tol = 1e-8) => assert.ok(Math.abs(x - y) < tol, 'expected ' + x + ' ~ ' + y);

test('the still camera samples the same fractional motion as the tape and cannot advance it', () => {
  const original = structuredClone(s.race.pack);
  const r = new Replay(s);
  const tick = 875.279,
    m = new Moment(r, tick);
  assert.equal(r.index, 0);
  const wide = 40,
    short = 500;
  for (const shutter of [wide, short, 0]) {
    const n = 42;
    let last = -Infinity,
      mean = 0;
    for (let i = 0; i < n; i++) {
      const t = m.instant(shutter, i, n);
      if (shutter) {
        assert.ok(t > last);
        assert.ok(Math.abs(t) < 0.5 / shutter);
      } else assert.equal(t, 0);
      mean += t / n;
      last = t;
      const sample = m.sample(t)[0],
        index = tick + t * RATE;
      r.seek(Math.ceil(index));
      const c = r.sample(1 + index - r.index)[0];
      for (const k of ['x', 'y', 'z', 'steer', 'speed']) almost(sample[k], c[k]);
      for (let j = 0; j < 4; j++) almost(sample.wheels[j].rotation, c.wheels[j].rotation);
    }
    almost(mean, 0);
  }
  assert.deepEqual(s.race.pack, original);
  assert.equal(s.tape.count, 1232);
});
test('uncaptured motion never leaks into photographs at the ends of a recording', () => {
  for (const t of [0, 0.13, 1231.35, 1232]) {
    const m = new Moment(s, t);
    for (let i = 0; i < 39; i++) {
      const at = m.instant(40, i, 39) * RATE + m.at;
      assert.ok(at >= 0 && at <= 1232);
    }
  }
  const early = new Session(road, { mode: 'free' });
  const m = new Moment(early, 0);
  assert.equal(m.instant(40, 1, 2), 0);
  almost(m.centre[0].x, early.race.player.x);
});
test('the orbit sets a complete vehicle inside five frames and protects the camera at the wall', () => {
  const testSession = new Session(road, { mode: 'trial' });
  const p = new Photograph(s);
  const car = p.car;
  const camera = new PerspectiveCamera(50, 16 / 9, 0.11, 7000);
  const lens = new Lens({ camera, film: { cut: true } }, road);
  const cases = [229, 502, 1124, 1435, 1995, 2443, 2597, 2711, 3238, 3712, 4082];
  for (const [w, h] of ratios) {
    camera.aspect = w / h;
    for (const k of cases) {
      const f = road.frame(k);
      for (const offset of [-f.left + 1.2, 0, f.right - 1.2]) {
        place(testSession.race.player, road, k, offset, 20);
        const testCar = testSession.poses.sample(testSession.race, 1)[0];
        for (const yaw of [-180, -123, -90, -31, 0, 44, 90, 139]) {
          p.yaw = yaw;
          p.height = 0.23;
          const shot = p.frame(lens, [testCar], 0, 0);
          assert.ok(shot.plane > 0 && Number.isFinite(shot.plane));
          const edge = road.contact(camera.position.x, camera.position.z, k);
          assert.ok(camera.position.y >= edge.h + 0.17);
          assert.ok(edge.d < edge.right - 0.41 && edge.d > 0.41 - edge.left);
          const b = projected(lens, testCar);
          assert.ok(
            Math.abs(b.x - 0.5) + b.width / 2 < 0.51 && Math.abs(b.y - 0.5) + b.height / 2 < 0.51,
            JSON.stringify([k, offset, yaw, w, h, b, p.span, p.lift]),
          );
        }
      }
    }
  }
  assert.ok(car.speed > 0);
});
test('file and preview formats agree and slow shutters draw more samples', () => {
  for (const quality of ['lite', 'sport', 'ultra']) {
    for (const [i, [a, b]] of ratios.entries()) {
      const [w, h] = paper(i, quality);
      assert.equal(w * b, h * a);
      const [x, y] = contactSize(i, quality, 300, 709, 3);
      assert.equal(x * b, y * a);
      assert.ok(x <= w && y <= h);
    }
    const p = { exposure: 0, zoom: 0, car: { speed: 42 } };
    const frozen = samples(p, quality, true);
    const lens = { ...p, mm: 61, plane: 5 };
    const closed = samples({ ...lens, fNumber: 16 }, quality, true);
    assert.ok(samples({ ...lens, fNumber: 1.4 }, quality, true) > closed);
    assert.ok(samples({ ...lens, fNumber: 1.4, plane: 60 }, quality, true) < closed + 8);
    p.exposure = 80;
    assert.ok(samples(p, quality, true) > frozen);
    assert.ok(samples(p, quality, true) >= samples(p, quality, false));
  }
});

test('aperture samples preserve every point in the focus plane under a rolled camera', () => {
  const base = new PerspectiveCamera(38, 1.72, 0.068, 7000);
  base.position.set(31, 6, 59);
  base.lookAt(11, 4, -3);
  base.rotateZ(0.33);
  base.updateMatrixWorld();
  const d = 5.87;
  const world = new Vector3(1.074, 0.582, -d).applyMatrix4(base.matrixWorld);
  const behind = new Vector3(1.074, 0.582, -34).applyMatrix4(base.matrixWorld);
  const p = world.clone().project(base),
    q = behind.clone().project(base);
  const extent = [];
  for (const stop of [1.4, 5.6, 16]) {
    let mean = 0;
    for (let i = 0; i < 72; i++) {
      const cam = base.clone();
      const [x, y] = iris(i, stop);
      assert.ok(Math.hypot(x, y) <= 1);
      expose(cam, 70, d, stop, i);
      const diff = world.clone().project(cam).distanceTo(p);
      assert.ok(diff < 1e-12);
      mean += behind.clone().project(cam).distanceTo(q);
    }
    extent.push(mean);
  }
  assert.ok(extent[0] > 3 * extent[1] && extent[1] > 2 * extent[2]);
});

test('elevation of a remote rival cannot change the height of a nearby rig', () => {
  const p = new Photograph(s);
  const camera = new PerspectiveCamera(50, 16 / 9, 0.11, 7000);
  const lens = new Lens({ camera, film: { cut: true } }, road);
  p.frame(lens, [p.car], 0, 0);
  const pos = camera.position.clone();
  const far = { ...p.car, x: p.car.x + 108, y: p.car.y + 32 };
  p.frame(lens, [p.car, far], 0, 0);
  almost(camera.position.distanceTo(pos), 0);
});
