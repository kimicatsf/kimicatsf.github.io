import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Circuit } from '../coast/core/ground.mjs';
import { place, makeCar } from '../coast/core/rig.mjs';
import { Lens } from '../coast/view/camera.mjs';
import { Broadcast, onCar, pick } from '../coast/view/broadcast.mjs';
import { mountList, startList } from '../coast/view/locations.mjs';
import { JIG } from '../coast/core/cell.mjs';
import { METRICS } from '../coast/core/formula.mjs';
import { Vector3 } from '../coast/vendor/engine.mjs';
import { mounted, projected } from '../coast/view/framing.mjs';
import { PerspectiveCamera } from '../coast/vendor/engine.mjs';

const road = new Circuit();
function camera(aspect = 16 / 9) {
  const stage = { camera: new PerspectiveCamera(54, aspect, 0.1, 6800), film: { cut: true } };
  return new Lens(stage, road);
}
test('coverage is continuous through the route seam and has no zero duration shots', () => {
  const names = new Set();
  for (const shot of [...mountList, ...startList, ...Object.values(onCar)]) {
    assert.ok(!names.has(shot.name));
    names.add(shot.name);
  }
  for (let i = 0; i < mountList.length; i++) {
    const shot = mountList[i],
      prev = mountList.at(i - 1);
    assert.ok(shot.s >= 0 && shot.s < road.length);
    if (i) assert.ok(shot.s > prev.s);
    const entry = pick(road, shot.s);
    assert.equal(entry.shot, shot);
    assert.equal(entry.p, 0);
    const leaving = pick(road, shot.s - 0.01);
    assert.equal(leaving.shot, prev);
    assert.ok(leaving.p > 0.998 && leaving.p < 1);
  }
  const left = pick(road, road.length - 0.01),
    right = pick(road, 0.01);
  assert.equal(left.shot, right.shot);
  assert.ok(right.p - left.p < 0.001 && right.p > left.p);
});

test('subject framing holds on a phone, landscape and ultrawide, including a spin', () => {
  const car = makeCar();
  for (const aspect of [0.463, 1, 16 / 9, 2.38]) {
    const lens = camera(aspect);
    const rig = new Broadcast({ road, mode: 'sprint', duration: 493 });
    for (let s = 0; s < road.length; s += 4.33) {
      const f = road.frame(s);
      for (const side of [-1, 0, 1]) {
        const d = side > 0 ? f.right - 1.23 : side < 0 ? 1.23 - f.left : 0;
        place(car, road, s, d, 39, side ? 0 : 2.8 * Math.sin(s * 0.13));
        const shot = rig.frame(lens, [car], s + 5, 1 / 60, {});
        const cam = lens.stage.camera;
        assert.ok(
          [...cam.projectionMatrix.elements, ...cam.matrixWorld.elements, shot.plane].every(Number.isFinite),
        );
        assert.ok(shot.plane > 0);
        if (rig.previous.inset || rig.arm) continue;
        const { x, y, width: w, height: h } = projected(lens, car);
        assert.ok(
          x - w * 0.5 >= 0 && x + w * 0.5 <= 1 && y - h * 0.5 >= 0 && y + h * 0.5 <= 1,
          JSON.stringify([rig.previous.name, s, d, aspect, x, y, w, h]),
        );
      }
    }
  }
});

test('an obstacle forces a clean cut to a safe view over the wing and restores the selected rig', () => {
  const a = makeCar(),
    b = makeCar(),
    lens = camera();
  place(a, road, 1092, 0, 19);
  place(b, road, 1092, -2.04, 19);
  const rig = new Broadcast({ road });
  let t = 10;
  function run(pack) {
    lens.stage.film.cut = false;
    const shot = rig.frame(lens, pack, t, 1 / 60, {}, 0, 'sill');
    t += 0.1;
    return shot.cameraKey;
  }
  const side = run([a]);
  const roof = run([a, b]);
  assert.notEqual(roof, side);
  assert.equal(rig.arm, 'roof');
  assert.ok(lens.stage.film.cut);
  for (let i = 0; i < 10; i++) assert.equal(run([a]), roof);
  t += 0.4;
  assert.equal(run([a]), side);
  assert.ok(lens.stage.film.cut);
  assert.equal(run([a]), side);
  assert.equal(lens.stage.film.cut, false);
});

test('rocking across the cut while stopped cannot make a replay strobe', () => {
  const lens = camera();
  const car = makeCar();
  const rig = new Broadcast({ road });
  for (const s of [1055, 1057, 1055.65, 1056.3, 1055.2, 1054]) {
    place(car, road, s, 0, 0);
    lens.stage.film.cut = false;
    rig.frame(lens, [car], 10, 1 / 60, {});
    assert.equal(rig.previous, mountList[s === 1054 || s === 1055 ? 7 : 8]);
  }
});

test('the camera bolted to the car holds its subject in landscape and portrait', () => {
  const car = makeCar(),
    p = new Vector3();
  const { helmet, charm, front } = JIG;
  const targets = {
    helmet: [helmet],
    shoulder: [helmet, charm],
    upright: [[front.x, front.y, front.z]],
    tail: [[0, -1.893, 0.839]],
  };
  for (const aspect of [0.438, 0.56, 1, 1.778, 2.38]) {
    const lens = camera(aspect),
      rig = new Broadcast({ road });
    for (const [mode, targetsOfMode] of Object.entries(targets)) {
      for (const s of [0, 549, 1492, 2250, 3221, 3729]) {
        place(car, road, s, 0, 37);
        const angle = rig.frame(lens, [car], 7, 1 / 60, {}, 0, mode);
        assert.equal(!!angle.overShoulder, mode === 'shoulder');
        for (const [x, y, z] of targetsOfMode) {
          mounted(p, car, y, x, z - METRICS.sprungHeight).project(lens.stage.camera);
          assert.ok(
            Math.abs(p.x) < 0.958 && Math.abs(p.y) < 0.94 && Math.abs(p.z) < 1,
            JSON.stringify([s, mode, aspect, p]),
          );
        }
      }
    }
  }
});
