import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Circuit } from '../coast/core/ground.mjs';
import { RATE, DT } from '../coast/core/step.mjs';
import { Race } from '../coast/core/race.mjs';
import { clock, Transponder, timingLoops, rank } from '../coast/core/timing.mjs';
import { place, makeCar } from '../coast/core/rig.mjs';
import { Line, pace } from '../coast/core/line.mjs';
import { Pilot } from '../coast/core/pilot.mjs';
import { wrap } from '../coast/core/math.mjs';

const road = new Circuit();

test('sequential red lamps, rev limiter, a held launch and a brake before the turn', () => {
  const r = new Race(road, { mode: 'trial' });
  const full = { throttle: 1 };
  const x = r.player.x;
  while (!r.live) r.tick(full);
  assert.deepEqual(
    r.notices.map((e) => e.count),
    [1, 2, 3, 4, 5, 0],
  );
  assert.equal(r.notices.at(-1).tick, 0);
  assert.ok(Math.abs(r.player.x - x) < 0.02 && r.player.speed < 0.04);
  assert.ok(r.player.engine.rpm >= 4000 && r.player.engine.rpm < 4700);
  for (let i = 0; i < 4 * RATE; i++) r.tick(full);
  assert.ok(r.player.u > 26.3 && r.player.engine.gear > 1);
  const old = r.you.distance;
  for (let i = 0; i < 4 * RATE; i++) r.tick({ brake: 1 });
  assert.ok(r.player.speed < 0.1 && r.you.distance - old > 28 && r.you.distance - old < 48);
  assert.equal(r.you.finish, 0);
});

test('an unattended player stays on the grid until they take control', () => {
  const r = new Race(road, { mode: 'sprint' });
  const { x, z } = r.player;
  for (let i = 0; i < 12 * RATE; i++) r.tick();
  assert.ok(Math.hypot(r.player.x - x, r.player.z - z) < 0.02);
  assert.equal(r.you.rank, 6);
  assert.ok(r.order[0].distance > 115);
  assert.ok(!r.firstThrottle);
  assert.equal(r.player.engine.gear, 1);
  assert.equal(r.you.recovered, 0);
  assert.ok(r.reset() && r.player.ghost);
  assert.ok(r.you.distance < r.you.start - 2);
  assert.ok(!r.reset() && r.you.penalty);
  for (let i = 0; i < 6 * RATE; i++) r.tick({ throttle: 1 });
  assert.ok(!r.player.ghost && r.player.speed > 26);
});

test('the four timing loops score forward progress exactly once across the wrap and in reverse', () => {
  const car = place(makeCar(), road, road.start - 1);
  const loops = timingLoops(road),
    t = new Transponder(road, loops, 1, 0, car, 3);
  let tick = 0;
  function move(ds) {
    car.frame.s = wrap(car.frame.s + ds, road.length);
    t.sample(car, ++tick);
  }
  // Reverse around the line. Repeated re-crossing cannot count a lap.
  for (let k = 0; k < 5; k++) {
    for (let j = 0; j < 78; j++) move(0.34);
    for (let j = 0; j < 78; j++) move(-0.34);
  }
  assert.equal(t.splits.length, 0);
  while (t.sector < 1) move(0.47);
  for (let j = 0; j < 102; j++) move(-0.36);
  for (let j = 0; j < 102; j++) move(0.36);
  assert.equal(t.splits.length, 1);
  car.frame.s -= 2.5;
  t.replace(car.frame.s);
  while (!t.finish && tick < 41000) move(0.455);
  assert.ok(t.finish > 200);
  assert.equal(t.times.length, 3);
  assert.equal(t.splits.length, 12);
  assert.ok(Math.abs(t.splits[2].time * RATE * 0.455 - (road.length - road.gravel)) < 1e-6);
  assert.ok(Math.abs(t.finish - t.times.reduce((a, b) => a + b, 0)) < 1e-8);
  assert.ok(t.finish <= tick * DT && t.finish > (tick - 1) * DT);
  assert.equal(clock(119.99999), '2:00.000');
});

test('photo finishes use interpolated times and finished ranks remain ahead of live ones', () => {
  const reports = [
    { passes: 0, overtaken: 0, finish: 110.122, grid: 2, distance: 4113.99, rank: 1 },
    { passes: 0, overtaken: 0, finish: 110.121, grid: 1, distance: 4113.87, rank: 2 },
    { finish: 0, grid: 3, distance: 4113.12, rank: 3 },
  ];
  rank(reports);
  assert.deepEqual(
    reports.map((x) => x.grid),
    [1, 2, 3],
  );
  assert.equal(reports[0].passes, 1);
});

test('a complete standing start trial reports the gravel loop and a speed trap with no resets', () => {
  const race = new Race(road, { mode: 'trial' });
  const drive = new Pilot(pace(new Line(road)));
  for (let i = 0; i < RATE * 140 && !race.finished; i++)
    race.tick(race.live ? drive.run(race.player) : { throttle: 1 });
  const t = race.you;
  assert.ok(race.finished && t.finish > 106 && t.finish < 119);
  assert.ok(!t.penalty && t.impacts === 0 && t.splits.length === 4);
  assert.ok(t.gravel > 29 && t.gravel < 40 && Math.abs(t.splits[2].time - t.gravel) < DT);
  assert.ok(t.trap > 58 && t.peak >= t.trap);
  assert.ok(!race.reset());
  assert.equal(t.rank, 1);
  for (let i = 0; i < 2 * RATE; i++) race.tick({ brake: 1 });
  assert.equal(t.times.length, 1);
  assert.equal(t.finish, t.times[0]);
  assert.equal(race.cooldown, 2);
});
