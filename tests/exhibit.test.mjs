import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Lens } from '../coast/view/camera.mjs';
import { PerspectiveCamera } from '../coast/vendor/engine.mjs';
import { Circuit } from '../coast/core/ground.mjs';
import { Exhibit, LOOKS } from '../coast/view/exhibit.mjs';
import { compose, projected } from '../coast/view/framing.mjs';
const road = new Circuit();
const rig = (aspect) =>
  new Lens(
    { camera: new PerspectiveCamera(51, aspect, 0.1, 3000), film: { cut: true }, conditions: 'fog' },
    road,
  );

test('pan and tilt put the hero on the specified point including roll and an off-axis horizon', () => {
  for (const a of [0.48, 1, 1.42, 2, 2.47]) {
    const lens = rig(a);
    for (const x of [0.28, 0.67])
      for (const y of [0.38, 0.56])
        for (const roll of [-0.12, 0.04]) {
          lens.pos.set(783.27, 7.8, 78.1);
          lens.aim.set(788.554, 6.31, 81.25);
          lens.u.set(0.02, 1, 0.009);
          const plane = compose(lens, 36, x, y, roll);
          const actual = lens.aim.clone().applyMatrix4(lens.stage.camera.matrixWorldInverse);
          const p = lens.aim.clone().project(lens.stage.camera);
          assert.ok(Math.abs((1 + p.x) * 0.5 - x) < 1e-8);
          assert.ok(Math.abs((1 - p.y) * 0.5 - y) < 1e-8);
          assert.ok(Math.abs(plane + actual.z) < 1e-8);
        }
  }
});

test('the default orbit keeps the coupe clear of the controls from phone to ultrawide', () => {
  const exhibit = new Exhibit(road);
  const cars = exhibit.session.sample();
  let shift = 0,
    size = 0;
  for (const aspect of [320 / 714, 0.926, 1.08, 1.48, 1.778, 2.372, 3.84]) {
    const lens = rig(aspect);
    const mobile = aspect < 1.06;
    exhibit.panel(false);
    exhibit.frame(lens, cars, 123, 1 / 60, {});
    const v = projected(lens, cars[0]);
    assert.ok(v.x - v.width * 0.5 > (mobile ? 0.04 : 0.36), JSON.stringify(v));
    assert.ok(v.x + v.width * 0.5 < 0.951);
    for (let i = 0; i < 30; i++)
      for (const lift of [-0.2, 0.66, 1.85, 4.06]) {
        exhibit.panel(true);
        exhibit.orbit = (i * Math.PI) / 15;
        exhibit.lift = lift;
        const result = exhibit.frame(lens, cars, 123, 1 / 60, {});
        const b = projected(lens, cars[0]);
        shift = Math.max(
          shift,
          Math.abs(b.x - (mobile ? 0.5 : 0.668)),
          Math.abs(b.y - (mobile ? 0.432 : 0.494)),
        );
        size = Math.max(
          size,
          Math.abs(1 - Math.max(b.width / (mobile ? 0.832 : 0.557), b.height / (mobile ? 0.365 : 0.546))),
        );
        assert.ok(result.plane > 3 && result.cards > 0);
        assert.ok(lens.stage.camera.fov > 0 && lens.stage.camera.fov < 154);
        const g = road.project(lens.pos.x, lens.pos.z, cars[0].frame.s, {});
        assert.ok(Math.abs(g.d) < 8.77 && lens.pos.y > road.surface(g, g.d) + 0.152);
      }
  }
  assert.ok(shift < 0.007, shift.toString());
  assert.ok(size < 0.017, size.toString());
});

test('the garage is isolated from live physics and supports a motionless visit', () => {
  const e = new Exhibit(road, 3);
  const lens = rig(1.88);
  const c = e.session.race.player;
  const point = [c.x, c.y, c.z];
  for (let i = 0; i < LOOKS.length; i++) {
    e.panel(true, i);
    const n = e.session.sample();
    e.frame(lens, n, 0, 1 / 60, { reduced: true });
    const matrix = lens.stage.camera.matrixWorld.clone();
    e.tick(0.033, true);
    const snap = e.frame(lens, n, 0.033, 0.033, { reduced: true });
    assert.deepEqual(lens.stage.camera.matrixWorld.elements, matrix.elements);
    assert.ok(snap.plane > 0 && Number.isFinite(snap.plane));
  }
  const initial = c.lucky.roll;
  e.pet(1);
  for (let i = 0; i < 5; i++) e.tick(1 / 60);
  assert.ok(c.lucky.roll > 0.06);
  for (let i = 0; i < 180; i++) e.tick(1 / 60);
  assert.ok(Math.abs(c.lucky.roll - initial) < 0.0002 && Math.abs(c.lucky.ws) < 0.001);
  assert.deepEqual([c.x, c.y, c.z], point);
  assert.equal(e.session.tape.count, 0);
});
