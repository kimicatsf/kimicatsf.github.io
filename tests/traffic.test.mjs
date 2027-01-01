import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Circuit } from '../coast/core/ground.mjs';
import { Traffic, Competitor, character } from '../coast/core/traffic.mjs';
import { METRICS, place, makeCar } from '../coast/core/rig.mjs';
import { RATE, step } from '../coast/core/step.mjs';
import { delta } from '../coast/core/math.mjs';

const road = new Circuit();
const lanes = new Traffic(road);

test('rivals choose a free side and drive around a stationary car with the same tire model', () => {
  for (const [i, at] of [133, 1448, 2700, 3157, 3636].entries()) {
    const rival = new Competitor(lanes, character(i, 2, 1225));
    const start = at - (at >= road.gravel ? 117 : 239);
    const block = place(makeCar(), road, at, rival.plan.line.at(at).d);
    block.staged = true;
    const c = place(makeCar(), road, start, 0);
    const pack = [c, block],
      cmds = [null, { brake: 1 }];
    let passed = false,
      lat = 0;
    for (let j = 0; j < 30 * RATE; j++) {
      const before = [c.x, c.y, c.z, c.vx, c.vy, c.vz];
      const cmd = rival.run(c, pack);
      cmds[0] = cmd;
      assert.ok(cmd.throttle >= 0 && cmd.throttle <= 1 && cmd.brake >= 0 && cmd.brake <= 1);
      assert.deepEqual(before, [c.x, c.y, c.z, c.vx, c.vy, c.vz]);
      step(pack, road, cmds);
      assert.equal(c.hit, 0, 'impact at ' + c.frame.s);
      const ds = delta(at, c.frame.s, road.length);
      if (Math.abs(ds) < 1) lat = Math.max(lat, Math.abs(c.frame.d - block.frame.d));
      if (ds > 15) {
        passed = true;
        break;
      }
    }
    assert.ok(passed && lat > 2, 'blocked at ' + at);
  }
});

test('a competitor backs out of an oblique wall approach without respawning', () => {
  for (const [start, direction] of [
    [204, 1],
    [1471, -1],
    [3760, 1],
  ]) {
    const f = road.frame(start);
    const c = place(
      makeCar(),
      road,
      start,
      direction * ((direction > 0 ? f.right : f.left) - 2.57),
      1,
      direction * 1.81,
    );
    const rival = new Competitor(lanes, character(1, 1));
    const pack = [c],
      cmd = [null];
    let backed = false,
      passed = false;
    for (let j = 0; j < 20 * RATE; j++) {
      cmd[0] = rival.run(c, pack);
      step(pack, road, cmd);
      if (c.engine.gear === -1 && c.u < -0.5) backed = true;
      if (delta(start, c.frame.s, road.length) > 24) {
        passed = true;
        break;
      }
    }
    assert.ok(backed && passed, 'blocked at ' + start);
  }
});

import { rolling } from '../tools/coast/measure.mjs';
test('a fast car leaves a fading wake along its actual path and the trailing car coasts farther', () => {
  const { road: pad, c: lead } = rolling({}, 200, 6);
  const { c: follower } = rolling({}, 200, 6);
  const { c: control } = rolling({}, 200, 6);
  const { c: ghost } = rolling({}, 200, 6);
  follower.x = control.x = ghost.x = -10;
  control.z = 4;
  ghost.ghost = true;
  const pack = [lead, follower, control, ghost],
    cmds = [{}, {}, {}, {}];
  for (let i = 0; i < 2 * RATE; i++) step(pack, pad, cmds);
  assert.ok(follower.wake > 0.42 && lead.wake === 0 && control.wake < 0.01 && ghost.wake === 0);
  assert.ok(follower.u > control.u + 0.14 && follower.u < control.u + 0.59);
  assert.ok(Math.abs(control.u - ghost.u) < 0.004);
  assert.ok(follower.wheels[0].load < control.wheels[0].load);
  for (let i = 0; i < RATE; i++) step(pack, pad, cmds, false);
  assert.equal(follower.wake, 0);
});

import { Session, Replay } from '../coast/session.mjs';

test('a standing launch and brief steering inputs leave a clear path to turn one on both grids', () => {
  for (const mode of ['sprint', 'prix']) {
    for (let level = 0; level < 3; level++) {
      const game = new Session(road, { level, mode, seed: 770707 + level });
      const { race } = game;
      const corrections =
        mode === 'sprint'
          ? [
              [448, 25],
              [553, 16],
              [742, 33, -1],
            ]
          : [
              [352, 24],
              [476, 20],
              [585, 15],
              [733, 33, -1],
            ];
      const command = { keys: true, throttle: 1, steer: 0 };
      let clear = 0;
      while (race.ticks < 7.5 * RATE) {
        const t = race.ticks;
        command.steer = 0;
        for (const [key, duration, axis = 1] of corrections)
          if (t >= key && t < key + duration) command.steer = axis;
        game.tick(command);
        if (t === 3 * RATE) {
          const front = race.pack.at(-2);
          clear = front.frame.s - race.player.frame.s - METRICS.nose - METRICS.tail;
        }
        for (const car of race.pack) assert.ok(car.hit < 0.01, [mode, level, t].join(' '));
      }
      assert.ok(clear > 2.85 && clear < 5);
      assert.ok(race.player.frame.s > 1025 && race.player.speed > 45.5);
      assert.ok(race.pack[1].speed > 31);
      if (level !== 1) continue;
      const replay = new Replay(game);
      replay.seek(game.tape.count);
      const snapshot = (r) => r.pack.map((c) => [c.x, c.z, c.speed, c.engine.gear]);
      assert.deepEqual(snapshot(replay.race), snapshot(race));
    }
  }
});

test('a third car checking out of the tunnel leaves room for the faster car in its mirror', () => {
  for (const mode of ['sprint', 'prix']) {
    const { race: r } = new Session(road, { mode, level: 1, seed: 770716 });
    const driver = r.drivers[0];
    driver.grid = r.player.frame.d;
    const start = { throttle: 1 };
    let pass = false;
    while (r.time < 57) {
      r.tick(r.live ? driver.run(r.player, r.pack) : start);
      const a = r.pack[3],
        b = r.pack[5];
      assert.ok(a.hit < 0.01 && b.hit < 0.01, `${mode} contact at ${r.time}`);
      if (r.time > 50 && a.frame.s > b.frame.s + 3) pass = true;
    }
    assert.ok(pass, mode + ' failed to make the pass');
  }
});
