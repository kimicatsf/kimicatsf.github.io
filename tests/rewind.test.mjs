import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { challenge } from '../coast/core/tape.mjs';
import { channels } from '../coast/core/telemetry.mjs';
import { Session, Replay } from '../coast/session.mjs';
import { Journal } from '../coast/saves.mjs';
import { Circuit } from '../coast/core/ground.mjs';
import { RATE } from '../coast/core/step.mjs';
import { RUN_UP } from '../coast/core/rewind.mjs';
import { tune } from '../coast/core/options.mjs';
import { testLap } from '../tools/coast/controls.mjs';

const road = new Circuit();
const full = { throttle: 1, keys: true };
const noop = {};
function wait(s, n, command = noop) {
  for (let i = 0; i < n; i++) s.tick(command);
}
function sample(r) {
  return {
    ticks: r.ticks,
    low: r.you.lastLap,
    rank: r.you.rank,
    reset: r.redirect,
    splits: r.you.splits.slice(),
    incidents: r.notices.slice(),
    cars: r.pack.map((c) => [
      c.x,
      c.y,
      c.z,
      c.wu,
      c.engine.rpm,
      c.engine.gear,
      c.frame.s,
      c.frame.d,
      c.dust,
      c.scuff,
      c.wheels[1].q,
      c.wheels[0].temp.coverage,
      c.wheels[3].temp.disc,
    ]),
    road: r.sweep.read(r.player.frame.s, r.player.frame.d),
  };
}
function telemetry(s) {
  const l = s.log.now;
  return [
    s.log.laps.length,
    l.id,
    l.count,
    l.time[l.count - 1],
    l.issue,
    l.fresh,
    l.maxCorner,
    l.maxBrake,
    l.inAir,
    l.dirtTime,
    l.flat,
    l.coastTime,
    l.top,
    l.absTime,
    l.tcTime,
    l.clean,
    l.at(l.distance),
  ];
}
test('selection cannot mutate a live race. Takeover keeps all six cars and timing through the selected tick', () => {
  const s = new Session(road, { mode: 'sprint', level: 0, seed: 77 });
  assert.equal(s.window, null);
  const states = new Map();
  for (let i = 0; i < 1610; i++) {
    if (i === 1100 || i === 1240) states.set(i, [sample(s.race), telemetry(s), s.driver.key]);
    s.tick(i >= 1070 && i < 1126 ? { ...full, steer: -1 } : full);
  }
  const before = sample(s.race),
    view = new Replay(s);
  assert.equal(view.window, null);
  view.seek(1100);
  assert.deepEqual(sample(view.race), states.get(1100)[0]);
  assert.deepEqual(sample(s.race), before);
  for (const i of [Infinity, NaN, 1097.9, s.window.from - 1, s.window.end + 1])
    assert.throws(() => s.rejoin(i), RangeError);
  assert.deepEqual(sample(s.race), before);
  s.rejoin(1100);
  assert.equal(s.remaining, RUN_UP);
  assert.equal(s.window, null);
  assert.throws(() => s.rejoin(991), RangeError);
  wait(s, RUN_UP, { steer: 1, reset: true, reverse: true, brake: 1 });
  assert.equal(s.remaining, 0);
  assert.deepEqual([sample(s.race), telemetry(s), s.driver.key], states.get(1100));
  for (let i = 1100; i < 1240; i++) s.tick(i < 1126 ? { ...full, steer: -1 } : full);
  assert.deepEqual([sample(s.race), telemetry(s), s.driver.key], states.get(1240));
  wait(s, 120, { brake: 1 });
  assert.equal(s.tape.count, 1360);
  const play = new Replay(s);
  play.seek(1240);
  assert.deepEqual(sample(play.race), states.get(1240)[0]);
  play.seek(1360);
  assert.deepEqual(sample(play.race), sample(s.race));
  assert.throws(() => s.tape.input(1390, {}, {}), RangeError);
});
test('rewinding past an incident removes its penalty and damage but can never create a record or challenge', () => {
  const s = new Session(road, { mode: 'trial' });
  const inputs = [];
  testLap(road, {
    session: s,
    ticks: 30,
    report(r, input) {
      inputs.push({ ...input });
    },
  });
  const finish = sample(s.race);
  assert.ok(s.race.finished && s.log.now.clean && !s.window);
  const retry = new Session(road, { mode: 'trial' });
  let at = 0;
  while (at < 11_620) retry.tick(inputs[at++]);
  const grip = sample(retry.race),
    read = telemetry(retry);
  assert.ok(grip.cars[0][8] > 0.02);
  retry.tick({ reset: true });
  wait(retry, 475, full);
  assert.equal(retry.race.redirect, 1);
  assert.equal(retry.log.now.issue, 'Recovery');
  retry.rejoin(at);
  wait(retry, RUN_UP, noop);
  assert.deepEqual(sample(retry.race), grip);
  assert.deepEqual(telemetry(retry), read);
  while (at < inputs.length) retry.tick(inputs[at++]);
  assert.deepEqual(sample(retry.race), finish);
  assert.deepEqual(telemetry(retry), telemetry(s));
  assert.throws(() => retry.tape.ghost(), /practice/);
  const journal = new Journal(null),
    snapshot = structuredClone(journal.data);
  const report = journal.finish(retry);
  assert.equal(report.rewinds, 1);
  assert.equal(report.ghost || report.clean || report.pb || report.tier > 0, false);
  assert.deepEqual(journal.data, snapshot);
  assert.equal(journal.readLap(), null);
  assert.deepEqual(report.unlocked, []);
  assert.equal(journal.finish(retry), report);
});
test('repeated cuts and rebuilt page boundaries retain earlier branches, ignore new controls during run-up and honour changed settings afterwards', () => {
  const s = new Session(road, { mode: 'free' });
  const before = new Map();
  for (let i = 0; i < 4300; i++) {
    if ([3060, 3240, 3600, 3877].includes(i)) before.set(i, [sample(s.race), telemetry(s)]);
    s.tick({ brake: 1, throttle: i % 180 < 60 ? 0.43 : 0, keys: true, steer: i % 31 === 0 ? 1 : 0 });
  }
  assert.ok(s.history.pages.size <= 8);
  assert.equal(s.window.from, 4300 - 18 * RATE);
  for (const k of [3877, 3600, 3240, 3060]) {
    s.rejoin(k);
    assert.equal(s.tape.count, k - RUN_UP);
    wait(s, RUN_UP, { throttle: 1, reverse: true, steer: -1 });
    assert.deepEqual([sample(s.race), telemetry(s)], before.get(k));
  }
  assert.equal(s.rewinds, 4);
  s.rejoin(2901);
  wait(s, 60);
  tune(s, { abs: false }, 'abs');
  wait(s, RUN_UP - 60);
  assert.equal(s.race.player.aids.abs, false);
  assert.ok(s.window.from >= s.history.head * 360 + RUN_UP);
});
test('the first selectable page can replay a reset inside the run-up', () => {
  const s = new Session(road, { mode: 'free' });
  wait(s, 63, full);
  s.tick({ reset: true });
  wait(s, 176, full);
  assert.equal(s.tape.count, RUN_UP);
  const before = sample(s.race);
  wait(s, 123, full);
  assert.equal(s.window.from, RUN_UP);
  s.rejoin(RUN_UP);
  assert.equal(s.tape.count, 0);
  wait(s, RUN_UP, noop);
  assert.deepEqual(sample(s.race), before);
  assert.equal(s.race.redirect, 1);
});

function records(s) {
  return s.log.laps.map((l) => [
    l.id,
    l.count,
    l.start,
    l.duration,
    l.issue,
    l === s.log.best,
    l.time.slice(0, l.count),
    l.bounds.slice(0, l.count),
    l.values.slice(0, l.count * channels.length),
  ]);
}
test('a rolling approach, gravel exit and finish survive a rehearsal in Nine Lives', async () => {
  const target = await challenge(
    road,
    gunzipSync(readFileSync(new URL('../coast/media/kiki.bin', import.meta.url))),
  );
  const stage = () => new Session(road, { mode: 'nine', lesson: 7, target });
  const first = stage(),
    next = stage();
  const inputs = [];
  let exit;
  testLap(road, {
    session: first,
    ticks: 30,
    report(r, cmd) {
      if (r.live && r.player.frame.s < 100 && exit === undefined) exit = inputs.length;
      inputs.push(cmd);
    },
  });
  assert.ok(first.race.finished && exit > first.race.duration + RUN_UP);
  let i = 0;
  const to = (n) => {
    while (i < n) next.tick(inputs[i++]);
  };
  // Leave room to take the controls before the new finish gate.
  assert.ok(inputs.length > exit + RATE + 1);
  to(Math.min(inputs.length - 1, exit + RUN_UP));
  next.rejoin(exit + RATE);
  assert.ok(next.race.player.frame.s > road.gravel);
  wait(next, RUN_UP, { reset: true });
  i = exit + RATE;
  assert.ok(next.race.player.frame.s < 100);
  to(inputs.length);
  assert.deepEqual(sample(next.race), sample(first.race));
  assert.deepEqual(records(next), records(first));
  const journal = new Journal(null);
  const clean = structuredClone(journal.data);
  assert.equal(journal.finish(next).rewinds, 1);
  assert.deepEqual(journal.data, clean);
});
test('the best lap and second telemetry sheet are created again when a rewind spans the finish line', () => {
  const fresh = () => new Session(road, { mode: 'free' });
  const s = fresh(),
    inputs = [];
  let flag;
  testLap(road, {
    session: s,
    ticks: 30,
    report(r, cmd) {
      if (s.log.laps.length === 2 && !flag) flag = inputs.length;
      inputs.push(cmd);
    },
  });
  assert.ok(flag > 100 * RATE);
  const drive = fresh();
  const follow = () => {
    while (drive.tape.count < flag + 400) {
      const n = drive.tape.count;
      drive.tick(inputs[n]);
      assert.equal(drive.tape.count, n + 1, 'Rewind stopped recording at ' + n);
    }
  };
  follow();
  assert.equal(drive.log.best, drive.log.laps[0]);
  assert.equal(drive.log.laps.length, 2);
  const end = sample(drive.race),
    board = records(drive);
  for (const delay of [112, -109]) {
    drive.rejoin(flag + delay);
    assert.equal(drive.log.laps.length, 1);
    assert.equal(drive.log.best, null);
    wait(drive, RUN_UP, { reverse: true, reset: true });
    assert.equal(drive.log.laps.length, delay > 0 ? 2 : 1);
    follow();
    assert.deepEqual(sample(drive.race), end);
    assert.deepEqual(records(drive), board);
  }
});
