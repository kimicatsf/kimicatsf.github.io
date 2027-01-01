import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearScreen, spray, actuation, INTERVAL, TRAVEL, PARK } from '../coast/core/windscreen.mjs';
import { Race } from '../coast/core/race.mjs';
import { Tape } from '../coast/core/tape.mjs';
import { DT } from '../coast/core/step.mjs';
import { place } from '../coast/core/rig.mjs';
import { Circuit } from '../coast/core/ground.mjs';

function car(gravel, wake = 0, load = 3500) {
  return {
    rightG: 0,
    brake: 0,
    steer: 0,
    u: 25,
    wake,
    wheels: Array.from({ length: 4 }, () => ({ load, ground: { gravel, shoulder: 0 } })),
  };
}
function travel(c, seconds, p = clearScreen()) {
  for (let i = 0; i < Math.round(seconds / DT); i++) spray(p, c, DT);
  return p;
}

test('Dust responds to distance, surface, tyre contact and following a rival', () => {
  const asphalt = travel(car(0), 5);
  const dirt = travel(car(1), 5);
  const trail = travel(car(1, 0.25), 5);
  assert.equal(travel({ ...car(1), u: 0 }, 60).grime, 0);
  assert.equal(travel({ ...car(1), u: -25 }, 5).grime, 0);
  assert.equal(travel(car(1, 0, 0), 5).grime, asphalt.grime);
  assert.ok(asphalt.grime < dirt.grime && dirt.grime < trail.grime);
  assert.equal(travel(car(0), 150).cycles, 0);
});

test('A wash waits for turn exit, preserves the fringe and collects new grit during the stroke', () => {
  const p = { ...clearScreen(), grime: 0.62, edge: 0.44 };
  const c = car(1);
  travel({ ...c, rightG: 0.72 }, 1, p);
  travel({ ...c, steer: -0.16 }, 1, p);
  travel({ ...c, brake: 0.61 }, 1, p);
  assert.equal(p.cycles, 0);
  spray(p, c, DT);
  assert.equal(p.phase, 0);
  assert.equal(p.previous, p.grime);
  assert.equal(p.cycles, 1);
  const clean = p.clean;
  travel(c, INTERVAL - 0.04, p);
  assert.ok(p.phase > 0.93 && p.phase < 1 && p.grime > 0.62);
  travel(c, 0.06, p);
  assert.equal(p.phase, 1);
  assert.ok(p.grime > clean && p.grime < 0.1 && p.edge > 0.44);
  travel(c, 2, p);
  assert.equal(p.cycles, 1);
});

test('The direct drive pauses at each end and never rotates through the seal', () => {
  let prev = PARK;
  for (let i = 0; i <= 1000; i++) {
    const phase = i / 1000,
      angle = actuation(phase);
    assert.ok(angle >= PARK && angle <= PARK + TRAVEL);
    assert.ok(phase <= 0.524 ? angle >= prev : angle <= prev);
    prev = angle;
  }
  assert.equal(actuation(0.043), PARK);
  assert.equal(actuation(0.532), PARK + TRAVEL);
  assert.equal(actuation(1), PARK);
});

test('Arbitrary seeks across a wash restore the exact actuator, grime and drying state', () => {
  const road = new Circuit(),
    race = new Race(road, { mode: 'free' });
  place(race.player, road, 3270, 0, 19);
  race.you.replace(race.player.frame.s);
  race.player.pane.grime = 0.59;
  const tape = new Tape(race),
    frames = [];
  for (let i = 0; i < 555; i++) {
    tape.advance(race, { throttle: 0.21 });
    frames.push({ ...race.player.pane });
  }
  assert.ok(frames[76].phase > 0.1 && frames[76].phase < 1);
  const play = tape.player();
  for (const i of [113, 15, 212, 439, 25, 1, 85, 555, 70]) {
    assert.deepEqual(play.seek(i).player.pane, frames[i - 1]);
  }
});
