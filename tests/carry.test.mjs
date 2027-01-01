import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Circuit } from '../coast/core/ground.mjs';
import { Race } from '../coast/core/race.mjs';
import { place } from '../coast/core/rig.mjs';
import { Tape } from '../coast/core/tape.mjs';
import { SLICES, rubber, treadHeat, residue } from '../coast/core/rubber.mjs';
import { DT, SUBSTEPS } from '../coast/core/step.mjs';
import { rolling } from '../tools/coast/measure.mjs';
import { carryStop } from '../tools/coast/carry.mjs';

const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);
const dirt = (t) => {
  const mean = t.grit.reduce((a, x) => a + x, 0) / SLICES;
  assert.ok(t.grit.every((x) => x >= 0 && x <= 1));
  near(mean, t.coverage);
  return mean;
};
test('on dry asphalt dirty tires increase the braking distance and a split patch pulls toward the clean half', () => {
  const clean = carryStop(),
    both = carryStop('both'),
    r = carryStop('right'),
    l = carryStop('left');
  near(clean.z, 0);
  near(both.z, 0);
  assert.ok(both.x > clean.x + 0.65 && both.x < clean.x + 2.8);
  assert.ok(l.x > clean.x && l.x < both.x);
  assert.ok(l.z > 0.08 && r.z < -0.08 && Math.abs(r.yaw) > 0.015);
  near(l.x, r.x, 1e-5);
  near(l.z, -r.z, 1e-5);
  near(l.yaw, -r.yaw, 1e-5);
  near(dirt(l.wheels[1].temp), 0);
  assert.ok(dirt(l.wheels[0].temp) > 0);
});
test('a lock scrubs one footprint, while rolling in either direction clears more of the circumference', () => {
  const t = rubber(),
    dt = DT / SUBSTEPS;
  const w = {
    load: 3100,
    ground: { gravel: 1, shoulder: 0 },
    rolling: 0.013,
    heat: 2000,
    u: 20,
    spin: 0,
    scrub: 20,
    rotation: 0,
  };
  const run = (n) => {
    for (let i = 0; i < n; i++) {
      treadHeat(t, w, 16, Math.abs(w.u), Math.abs(w.spin) * 0.326, 0, dt);
      w.rotation += dt * w.spin;
      dirt(t);
    }
  };
  run(180);
  assert.equal(t.grit.filter((x) => x > 0.7).length, 3);
  near(residue(t, Math.PI), 0);
  near(residue(t, 0), residue(t, -2 * Math.PI));
  w.spin = 20 / 0.326;
  w.scrub = 0;
  run(240);
  assert.ok(dirt(t) > 0.99 && residue(t, Math.PI) > 0.99);
  w.ground.gravel = w.spin = w.rotation = 0;
  w.scrub = 20;
  run(220);
  assert.ok(residue(t, 0) < 0.004 && dirt(t) > 0.8 && residue(t, Math.PI) > 0.99);
  w.u = -20;
  w.spin = w.u / 0.326;
  w.scrub = 0;
  run(1600);
  assert.ok(dirt(t) < 0.02);
});
test('neither free spin in the air nor stationary contact fills or cleans grooves', () => {
  const t = rubber(),
    w = {
      load: 0,
      ground: { gravel: 1, shoulder: 0 },
      rolling: 0.013,
      heat: 0,
      u: 18,
      spin: 40,
      scrub: 8,
      rotation: 0,
    };
  for (let i = 0; i < 100; i++) treadHeat(t, w, 16, 18, 13, 0, DT);
  near(dirt(t), 0);
  w.load = 3500;
  w.u = w.spin = w.scrub = 0;
  for (let i = 0; i < 100; i++) treadHeat(t, w, 16, 0, 0, 0, DT);
  near(dirt(t), 0);
  t.grit.fill(0.49);
  t.coverage = 0.49;
  w.ground.gravel = 0;
  for (let i = 0; i < 100; i++) treadHeat(t, w, 16, 0, 0, 0, DT);
  near(dirt(t), 0.49);
});
test('cleaning depends on travel, not the render clock or an instant switch of surface', () => {
  const exit = (v) => {
    const { c, tick, road } = rolling({ gravel: 1 }, v);
    while (c.x < 13) tick({});
    const t = c.wheels[0].temp;
    assert.ok(dirt(t) > 0.99);
    const origin = c.x;
    road.gravel = 0;
    tick({});
    assert.ok(c.wheels[0].coating > 0.87);
    while (c.x < origin + 17) tick({});
    return dirt(t);
  };
  const slow = exit(69),
    fast = exit(141);
  // The distance is the same. At greater speed the wings add
  // normal load, increasing the amount picked out of the tread.
  assert.ok(slow > fast && slow - fast < 0.055);
  assert.ok(slow > 0.29 && slow < 0.57);
});
test('the tow truck keeps the same grooves. Replay seeks can return to a dusty tire after it has cleaned up', () => {
  const road = new Circuit(),
    r = new Race(road, { mode: 'free' });
  const c = place(r.player, road, road.length - 16, 0, 23);
  r.you.replace(c.frame.s);
  const reel = new Tape(r);
  for (let i = 0; i < 96; i++) reel.advance(r, {});
  const a = c.wheels[0].temp;
  assert.ok(dirt(a) > 0.47 && dirt(a) < 0.8);
  const sample = a.grit.slice();
  reel.advance(r, {}, true);
  assert.equal(r.redirect, 1);
  assert.equal(c.wheels[0].temp, a);
  for (let i = 0; i < 570; i++) reel.advance(r, { throttle: i > 160 ? 1 : 0 });
  assert.ok(dirt(c.wheels[0].temp) < 0.18);
  const cleanAt = reel.count,
    cleanOnRoad = c.wheels[0].temp.grit.slice();
  // Straight ahead through the first bend puts the left wheel on the shoulder.
  for (let i = 0; i < 300; i++) reel.advance(r, { throttle: 1 });
  assert.ok(c.wheels[0].ground.shoulder > 0.95 && dirt(c.wheels[0].temp) > 0.9);
  const reader = reel.player();
  assert.deepEqual(reader.seek(cleanAt).player.wheels[0].temp.grit, cleanOnRoad);
  assert.deepEqual(reader.seek(96).player.wheels[0].temp.grit, sample);
  assert.deepEqual(reader.seek(reel.count).player.wheels[0].temp.grit, c.wheels[0].temp.grit);
});
