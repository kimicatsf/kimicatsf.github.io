import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Circuit } from '../coast/core/ground.mjs';
import { compare, observation } from '../coast/core/debrief.mjs';
import { challenge } from '../coast/core/tape.mjs';
import { RATE } from '../coast/core/step.mjs';
import { Session, Replay } from '../coast/session.mjs';
import { testLap } from '../tools/coast/controls.mjs';

const road = new Circuit();
const kiki = await challenge(
  road,
  gunzipSync(readFileSync(new URL('../coast/media/kiki.bin', import.meta.url))),
);
const near = (a, b, eps = 1e-7) => assert.ok(Math.abs(a - b) < eps, a + ' vs ' + b);
const measured = new Session(road, { mode: 'trial', target: kiki, rival: 2, braking: true });
testLap(road, { session: measured, ticks: 32, coach: true });
const own = measured.log.now;

test('the logger measures actual applied pressure and time, replays only read', () => {
  assert.ok(own.clean && kiki.trace.clean);
  assert.equal(own, measured.log.best);
  assert.equal(own.duration, measured.race.you.finish);
  near(own.top, measured.race.you.peak);
  near(own.dirtTime, measured.race.you.gravel);
  assert.ok(own.count > 15000 && own.onBrake > 12 && own.flat > 5);
  const n = own.count;
  for (let i = 1; i < n; i++) {
    assert.ok(own.bounds[i] > own.bounds[i - 1]);
    assert.ok(own.time[i] > own.time[i - 1]);
  }
  for (let distance = 0; distance < road.length; distance += 0.793) {
    const p = own.at(distance);
    near(p.distance, distance);
    near(own.distanceAt(own.timeAt(distance)), distance);
    assert.ok(p.gear >= 1 && p.gear <= 6 && Number.isInteger(p.gear));
    assert.ok(p.brake >= 0 && p.brake <= 1 && p.throttle >= 0 && p.throttle <= 1);
  }
  for (let i = 0; i < 160; i++) measured.tick({ brake: 1 });
  const replay = new Replay(measured);
  replay.seek(2304);
  replay.seek(1);
  assert.equal(replay.log, measured.log);
  assert.equal(own.count, n);
});

test('sector differences sum to the finish, including launch and the unpaved return', () => {
  const report = compare(own, kiki.trace);
  const sum = (key) => report.sections.reduce((s, part) => s + part[key], 0);
  near(sum('yours'), own.duration);
  near(sum('theirs'), kiki.duration);
  near(sum('delta'), report.delta);
  assert.equal(report.sections.length, 9);
  assert.equal(report.focus.delta, Math.max(...report.sections.map((part) => part.delta)));
  assert.equal(report.focus.lesson.id, 8);
  const entry = compare(own, kiki.trace, 1);
  const lift = entry.key.lift;
  // Check the observation against both recorded pedals on either side
  // of the measured onset, including the lower-speed assisted approach.
  for (const [trace, d] of [
    [own, lift.your],
    [kiki.trace, lift.other],
  ]) {
    assert.ok(trace.at(d - 1).brake < 0.095);
    assert.ok(trace.at(d).brake >= 0.095);
    assert.ok(trace.at(d + 3).brake >= 0.095);
  }
  assert.equal(lift.change, -55);
  assert.match(observation(entry), /55 m earlier/);
  assert.match(observation(entry, true), /180 ft earlier/);
  const self = compare(own, own);
  assert.ok(self.sections.every((x) => x.delta === 0));
  near(self.key.delta, 0);
  const baseline = compare(own);
  assert.equal(baseline.delta, null);
  assert.equal(baseline.point, own.topAt);
});

test('a rolling segment compares only the relevant slice of the reference lap', () => {
  const game = new Session(road, { mode: 'nine', lesson: 7, target: kiki });
  testLap(road, { session: game, ticks: 24 });
  const lap = game.log.now;
  const slice = game.target.trace;
  const r = compare(lap, slice);
  assert.equal(r.focus.lesson.id, 7);
  assert.equal(r.sections.length, 1);
  assert.ok(lap.clean);
  near(slice.at(lap.length).s, game.race.leg.to);
  near(lap.station(lap.length), game.race.leg.to);
  near(r.delta, lap.duration - slice.duration);
  assert.throws(() => compare(lap, kiki.trace));
  for (let d = 3; d < lap.length; d += 1.387) {
    const pt = slice.at(d);
    near(pt.time, slice.timeAt(d));
    near(d, slice.distanceAt(pt.time));
  }
});
test('a return to the track cannot erase a missed limit, a barrier or a recovery', () => {
  const session = new Session(road, { mode: 'free' });
  const r = session.race,
    log = session.log;
  for (let i = 0; i < RATE * 2; i++) session.tick({ throttle: 1 });
  const before = log.now.distance;
  session.tick({ reset: true });
  assert.equal(log.now.issue, 'Recovery');
  assert.equal(before, log.now.distance);
  for (let i = 0; i < 2 * RATE; i++) session.tick({ brake: 1 });
  assert.equal(log.now.issue, 'Recovery');
  const cleanStart = (kind) => {
    const t = new Session(road, { mode: 'free' });
    t.race.ticks = 1;
    const c = t.race.player;
    if (kind === 'Track limits') {
      for (const w of c.wheels) w.ground.d = w.ground.half + 1;
      for (let i = 1; i < 12; i++) {
        t.race.ticks = i;
        t.log.tick(t.race);
        assert.ok(t.log.now.clean);
      }
      t.race.ticks = 12;
    } else {
      c.hit = 1;
      c.wallHit = kind === 'Barrier' ? -1 : 0;
    }
    t.log.tick(t.race);
    assert.equal(t.log.now.issue, kind);
  };
  for (const kind of ['Barrier', 'Track limits', 'Contact']) cleanStart(kind);
  assert.throws(() => compare(log.now));
  assert.equal(r.you.finish, 0);
});
