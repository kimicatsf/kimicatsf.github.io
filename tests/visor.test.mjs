import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearScreen, spray, INTERVAL, FILMS } from '../coast/core/visor.mjs';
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

test('A tear-off waits for turn exit, preserves the fringe and collects grit on the fresh film', () => {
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
  assert.ok(p.phase > 0.92 && p.phase < 1 && p.grime > 0.62);
  travel(c, 0.06, p);
  assert.equal(p.phase, 1);
  assert.ok(p.grime > clean && p.grime < 0.1 && p.edge > 0.44);
  travel(c, 2, p);
  assert.equal(p.cycles, 1);
});

test('A driver cannot pull an infinite supply of fresh films', () => {
  const p = travel(car(1, 1), 100);
  assert.equal(p.cycles, FILMS);
  assert.equal(p.phase, 1);
  assert.equal(p.grime, 1);
});

test('A stationary car never starts a tear and the outer layer takes the rain with it', () => {
  const p = { ...clearScreen(), grime: 0.95 };
  const c = car(0);
  travel({ ...c, u: 0 }, 20, p);
  assert.equal(p.cycles, 0);
  for (let i = 0; i < 240; i++) spray(p, { ...c, u: 0 }, DT, 1);
  for (let i = 0; i < 45; i++) spray(p, c, DT, 1);
  assert.equal(p.cycles, 1);
  assert.ok(p.phase > 0.54 && p.lifted > 0.7 && p.burden < 0.15);
  travel(c, 1, p);
  assert.ok(p.grime < 0.01);
});

test('Arbitrary seeks across a pull restore the exact film, grime and drying state', () => {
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
  assert.ok(frames[42].phase > 0.1 && frames[42].phase < 1);
  const play = tape.player();
  for (const i of [113, 15, 212, 439, 25, 1, 85, 555, 70]) {
    assert.deepEqual(play.seek(i).player.pane, frames[i - 1]);
  }
});

test('Shelter stops new impacts but run-off continues, with spray from a car ahead', () => {
  const p = clearScreen(),
    c = car(0);
  c.u = 0;
  for (let i = 0; i < 240; i++) spray(p, c, DT, 1);
  assert.ok(p.total > 0.97 && p.burden > 0.65);
  const { total, travel: old } = p;
  c.u = 47;
  for (let i = 0; i < 515; i++) spray(p, c, DT, 0);
  assert.equal(p.total, total);
  assert.ok(p.travel > old + 2 && p.burden < 0.001);
  assert.equal(p.cycles, 0);
  const count = (velocity, wake) => {
    const p = clearScreen(),
      c = car(0, wake);
    for (const w of c.wheels) w.water = 0.813;
    c.u = velocity;
    for (let i = 0; i < 960; i++) spray(p, c, DT, 1);
    return p;
  };
  const still = count(0, 0),
    run = count(39, 0),
    following = count(39, 0.26);
  assert.ok(run.burden < still.burden && following.burden > run.burden);
  assert.ok(following.total > run.total && run.total > still.total);
});

test('A seek in the rain restores each droplet clock even while leaving the grid', () => {
  const race = new Race(new Circuit(), { mode: 'sprint', wet: true, seed: 77 });
  const tape = new Tape(race);
  const checks = [58, 121, 179, 217, 245, 529, 590, 723];
  const saved = [];
  for (let i = 1; i <= 750; i++) {
    tape.advance(race, { throttle: 0.82 });
    if (checks.includes(i)) saved.push([i, structuredClone(race.player.pane)]);
  }
  const play = tape.player();
  for (const [i, p] of saved.reverse()) {
    assert.deepEqual(play.seek(i).player.pane, p);
  }
});
