import { test } from 'node:test';
import assert from 'node:assert/strict';
import { figurine, rock, MAX_LEAN } from '../coast/core/bobble.mjs';
import { JIG } from '../coast/core/cell.mjs';
import { DT } from '../coast/core/step.mjs';
import { Session, Replay } from '../coast/session.mjs';
import { Circuit } from '../coast/core/ground.mjs';

const flat = () => ({
  F: { x: 1, y: 0, z: 0 },
  U: { x: 0, y: 1, z: 0 },
  R: { x: 0, y: 0, z: 1 },
  vx: 53,
  vy: 0,
  vz: 0,
  wf: 0,
  wu: 0,
  wr: 0,
});
test('dash ornament settles under combined acceleration, then rings down', () => {
  const s = figurine(),
    c = flat();
  rock(s, c, DT);
  assert.equal(s.pitch, 0);
  let min = 0,
    cross = 0;
  for (let i = 0; i < 400; i++) {
    c.vx -= 5 * DT;
    c.vz += 3 * DT;
    rock(s, c, DT);
    min = Math.min(min, s.pitch);
  }
  // Static torque balance in the small-angle regime.
  const massArm = 0.019 * 0.034 * JIG.charmScale ** 3;
  const ratio = massArm / (0.0366 * JIG.charmScale ** 4 - 9.80665 * massArm);
  assert.ok(Math.abs(s.pitch + 5 * ratio) < 1e-6);
  assert.ok(Math.abs(s.roll - 3 * ratio) < 1e-6);
  assert.ok(min < 1.28 * s.pitch);
  for (let i = 0; i < 480; i++) {
    const p = s.pitch;
    rock(s, c, DT);
    if (p * s.pitch < 0) cross++;
  }
  assert.ok(cross > 24 && cross <= 40);
  assert.ok(Math.hypot(s.roll, s.pitch) < 1e-8);
});
test('collar withstands large changes of linear and angular speed', () => {
  const s = figurine(),
    c = flat();
  rock(s, c, DT);
  c.wr = 0.25;
  rock(s, c, DT);
  assert.ok(s.pitch < 0);
  let worst = 0;
  for (let i = 0; i < 1100; i++) {
    c.wf = ((i % 5) - 2) * 2;
    c.vx = ((i % 16) - 8) * 5;
    c.vz = ((i % 19) - 7) * 4;
    c.vy = i % 7;
    rock(s, c, DT);
    worst = Math.max(worst, Math.hypot(s.roll, s.pitch));
  }
  assert.ok(Math.abs(worst - MAX_LEAN) < 1e-10);
});
test('replay restores the spring, including a seek through recovery', () => {
  const a = new Session(new Circuit(), { mode: 'free' });
  const trace = [];
  for (let i = 0; i < 1250; i++) {
    a.tick({
      throttle: i < 584 ? 1 : 0.1,
      brake: i >= 584 && i < 866 ? 0.9 : 0,
      steer: i > 402 ? 0.291 : -0.06,
      reset: i === 900,
    });
    trace.push({ ...a.race.player.lucky });
  }
  assert.ok(trace[485].roll > 0.04);
  assert.ok(Math.min(...trace.slice(584, 607).map((s) => s.pitch)) < -0.312, 'dives under sustained braking');
  assert.ok(trace[600].pitch < -0.265);
  assert.equal(trace[900].pitch, 0);
  const b = new Replay(a);
  for (let i of [1058, 258, 940, 432, 899, 900, 901]) {
    b.seek(i + 1);
    assert.deepEqual(b.race.player.lucky, trace[i]);
    const expected = i === 900 ? 0 : trace[i].pitch * 0.35 + trace[i - 1].pitch * 0.65;
    assert.ok(Math.abs(b.sample(0.35)[0].lucky.pitch - expected) < 1e-10);
  }
});
