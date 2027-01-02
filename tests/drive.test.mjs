import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Stopwatch } from '../coast/core/clock.mjs';
import { Circuit } from '../coast/core/ground.mjs';
import { RATE } from '../coast/core/step.mjs';
import { place, makeCar } from '../coast/core/rig.mjs';
import { Lens, Spring, SEATS } from '../coast/view/camera.mjs';
import { Vector3, PerspectiveCamera } from '../coast/vendor/engine.mjs';
import { Session, Replay } from '../coast/session.mjs';
const road = new Circuit();
function render(hz) {
  const s = new Session(road, { mode: 'trial' });
  const clock = new Stopwatch();
  let sample = 0;
  const input = () => {
    const t = sample++ / RATE;
    s.tick({ throttle: t < 7.5 ? 1 : 0, steer: t > 6.4 && t < 7.2 ? -0.23 : 0, brake: t > 7.5 ? 0.84 : 0 });
  };
  for (let i = 0; i < 10 * hz; i++) {
    const alpha = clock.advance(1 / hz, input);
    const p = s.sample(alpha)[0];
    assert.ok(Math.abs(p.F.dot(p.U)) < 1e-7);
    assert.ok(Math.abs(p.R.lengthSq() - 1) < 1e-7);
    assert.ok(Number.isFinite(p.x + p.y + p.z + p.wheels[3].rotation + p.engine.rpm));
  }
  assert.equal(sample, 10 * RATE);
  return s;
}

test('full input and timing pipeline gives the same dynamics across screen refresh rates', () => {
  const r = render(60).race;
  for (const hz of [30, 75, 90, 120, 144]) {
    const other = render(hz).race;
    assert.deepEqual(other.player, r.player);
    assert.equal(other.you.distance, r.you.distance);
  }
  const clock = new Stopwatch();
  let calls = 0;
  clock.advance(100, () => calls++);
  assert.equal(calls, 18);
  assert.ok(clock.dropped > 99);
});

test('instant replay can jump backwards without changing a recorded race', () => {
  const s = render(60);
  const original = structuredClone(s.race.player);
  const r = new Replay(s);
  r.seek(629);
  r.seek(301);
  r.seek(r.tape.count);
  assert.deepEqual(r.race.player, original);
  r.seek(376);
  for (let i = 376; i < r.tape.count; i++) r.tick();
  assert.deepEqual(r.race.player, original);
  assert.deepEqual(s.race.player, original);
  assert.equal(r.elapsed, 10);
  assert.equal(r.duration, 10);
});

test('the damped camera follows the short turn through the wrap, independently of sampling frequency', () => {
  const result = [];
  for (const hz of [20, 60, 144]) {
    const s = new Spring(Math.PI - 0.16);
    for (let i = 0; i < hz / 4; i++) {
      s.update(-Math.PI + 0.125, 19, 1 / hz, false, true);
      assert.ok(Math.abs(s.x) > 2.9);
    }
    result.push(s.x);
  }
  assert.ok(Math.max(...result) - Math.min(...result) < 1e-12);
});

test('the chase cameras retain the car in a spin and never pass the moving wall boundary', () => {
  const car = makeCar(),
    p = new Vector3();
  for (const aspect of [16 / 9, 0.52, 2.25, 1.05]) {
    const stage = { camera: new PerspectiveCamera(55, aspect, 0.1, 6800), film: { cut: true } };
    const lens = new Lens(stage, road);
    for (const seat of SEATS.slice(0, 2)) {
      for (let s = 0; s < road.length; s += 13.8) {
        const f = road.frame(s);
        for (const side of [-1, 0, 1]) {
          const d = side > 0 ? f.right - 2.6 : side < 0 ? -f.left + 2.6 : 4 * Math.sin(0.5 * s);
          place(
            car,
            road,
            s,
            d,
            side ? 11 : 45,
            side ? Math.PI * 1.91 * Math.sin(1.5 * s) : 0.125 * Math.sin(0.129 * s),
          );
          car.forwardG = Math.sin(s * 0.28);
          lens.drive(car, seat, s, 1 / 60);
          const eye = stage.camera.position;
          const wall = road.project(eye.x, eye.z, s);
          assert.ok(wall.d > -wall.left + 0.45 && wall.d < wall.right - 0.45);
          for (const u of [-2.13, 2.08])
            for (const y of [-0.46, 0.54])
              for (const x of [-0.921, 0.921]) {
                p.copy(car)
                  .addScaledVector(car.F, u)
                  .addScaledVector(car.U, y)
                  .addScaledVector(car.R, x)
                  .project(stage.camera);
                assert.ok(
                  p.z > 0 && p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1,
                  seat + ' framed at ' + s,
                );
              }
        }
      }
    }
  }
});

test('Held glances clear the seat, pan to the correct side and return to the same sightline', () => {
  const car = place(makeCar(), road, 987, 0.72, 27);
  const camera = new PerspectiveCamera(55, 1.8, 0.1, 6800);
  const stage = { camera, film: { cut: true } };
  const lens = new Lens(stage, road);
  const base = new Vector3(),
    dir = new Vector3();
  for (const seat of SEATS) {
    for (const look of [-1, 1]) {
      lens.reset();
      lens.drive(car, seat, 7, 1 / 60);
      camera.getWorldDirection(base);
      const neutral = camera.position.clone();
      stage.film.cut = false;
      for (let i = 0; i < 19; i++) lens.drive(car, seat, 7 + i / 60, 1 / 60, { look });
      camera.getWorldDirection(dir);
      assert.ok(dir.dot(car.R) * look > 0.68);
      if (seat === 'driver')
        assert.ok(Math.abs(camera.position.clone().sub(neutral).dot(car.F) - 0.048) < 0.004);
      for (let i = 0; i < 58; i++) lens.drive(car, seat, 8 + i / 60, 1 / 60);
      camera.getWorldDirection(dir);
      assert.ok(dir.dot(base) > 0.9998);
      assert.ok(neutral.distanceTo(camera.position) < 0.003, seat);
    }
  }
});
