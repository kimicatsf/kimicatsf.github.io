import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Circuit } from '../coast/core/ground.mjs';
import { Race } from '../coast/core/race.mjs';
import { Driver } from '../coast/core/input.mjs';
import { Tape, challenge, Ghost, GHOST_BYTES } from '../coast/core/tape.mjs';
import { RATE } from '../coast/core/step.mjs';
import { testLap } from '../tools/coast/controls.mjs';
const road = new Circuit();
const trial = () => new Race(road, { mode: 'trial' });

function publicState(race) {
  return structuredClone({
    pack: race.pack,
    notices: race.notices,
    order: race.order.map((r) => [r.entry, r.distance, r.passes, r.lastGate, r.rank, r.recovered]),
    waiting: race.waiting,
    ticks: race.ticks,
  });
}

test('the replay reproduces wheel spin, driver decisions and all poses after backward seeks', () => {
  const r = new Race(road, { mode: 'sprint', seed: 188 });
  const d = new Driver();
  const t = new Tape(r);
  const points = [0, 1, 350, 359, 360, 361, 895, 1066, 1067, 1317, 1843, 2724, 3108];
  const states = new Map();
  for (let i = 0; i <= points.at(-1); i++) {
    if (points.includes(i)) states.set(i, publicState(r));
    if (i === 792) r.player.aids.esc = false;
    if (i === 1330) r.player.aids.auto = false;
    const cmd = d.sample(r.player, {
      throttle: i < 1464 ? 1 : 0.55,
      steer: 0.41 * Math.sin((1.6 * i) / RATE),
      shift: i === 1780 ? 1 : 0,
    });
    t.advance(r, cmd, i === 1066);
  }
  const before = publicState(r);
  const p = t.player();
  for (const i of [...points, ...points.slice().reverse(), 1843, 359, 1067])
    assert.deepEqual(publicState(p.seek(i)), states.get(i));
  assert.deepEqual(publicState(r), before);
});

test('portable trials are bounded commands and reproduce the measured finish and equal-distance lead', async () => {
  const t = new Tape(trial());
  const run = testLap(road, { ticks: 30, recording: t });
  const raw = t.ghost();
  const target = await challenge(road, raw);
  assert.ok(run.time > 145 && run.time < 153);
  assert.equal(target.duration, run.time);
  let last = 0;
  for (let s = 0; s < road.length; s += 2.516) {
    const at = target.timeAt(s);
    assert.ok(at > last);
    last = at;
  }
  assert.equal(target.timeAt(road.length), target.duration);
  for (const tick of [100, 2200, 8800, 1512, 580]) {
    const car = target.at(tick);
    assert.deepEqual(car, t.player().seek(tick + trial().duration).player);
  }
  assert.equal(target.at(t.count), null);
  assert.throws(() => new Ghost(road, raw.subarray(1)));
  assert.throws(() => new Ghost(road, new Uint8Array(GHOST_BYTES + 1)));
  const corrupt = raw.slice();
  corrupt[15] |= 128;
  assert.throws(() => new Ghost(road, corrupt));
  await assert.rejects(challenge(road, raw.slice(0, 112)), /valid finish/);
});

test('family rivals complete real trials in order of difficulty', async () => {
  let previous = Infinity;
  for (const name of ['sunny', 'kiki', 'oscar']) {
    const bytes = gunzipSync(readFileSync(new URL('../coast/media/' + name + '.bin', import.meta.url)));
    const ghost = new Ghost(road, bytes);
    while (ghost.advance()) {}
    assert.ok(ghost.race.finished);
    const run = ghost.race.you;
    assert.ok(!run.penalty && run.impacts === 0 && run.splits.length === 4);
    assert.ok(run.finish < previous && run.finish > 100);
    previous = run.finish;
  }
});

test('a rear brake paddle tap moves the fingers immediately and survives a keyframe', () => {
  const r = new Race(road, { mode: 'free' });
  const t = new Tape(r),
    list = [];
  for (let i = 0; i < 490; i++) {
    t.advance(r, { throttle: 0.34, hand: i === 100 || (i >= 355 && i <= 378) ? 1 : 0 });
    list.push(structuredClone(r.player.movement));
    if (i === 100) {
      assert.ok(r.player.hand > 0.1 && r.player.wheels[3].brakeTorque > 0);
      assert.equal(r.player.movement.lever, r.player.hand);
    }
  }
  assert.ok(list[100].lever > 0 && list[100].lever < 1);
  assert.equal(list[104].lever, list[100].lever, 'A single tick still shows at 30 fps');
  assert.equal(list[109].lever, 0);
  assert.ok(list[355].lever > 0 && list[355].lever < 1);
  assert.equal(list[375].lever, 1);
  assert.equal(list[460].lever, 0);
  const playback = t.player();
  for (const frame of [400, 354, 358, 359, 360, 365, 382, 381, 109, 99, 461, 363]) {
    assert.deepEqual(playback.seek(frame + 1).player.movement, list[frame]);
  }
});
