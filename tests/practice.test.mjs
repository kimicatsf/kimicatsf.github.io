import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { Circuit } from '../coast/core/ground.mjs';
import { LESSONS, course } from '../coast/core/lessons.mjs';
import { tune, preferences, driving } from '../coast/core/options.mjs';
import { Session, Replay } from '../coast/session.mjs';
import { delta } from '../coast/core/math.mjs';
import { RATE } from '../coast/core/step.mjs';
import { challenge } from '../coast/core/tape.mjs';
import { unpack } from '../coast/world/parcels.mjs';
import { Fittings } from '../coast/world/fittings.mjs';
import { Vector3 } from '../coast/vendor/engine.mjs';
import { visit } from './parcel.mjs';
import { testLap } from '../tools/coast/controls.mjs';
const road = new Circuit();
const data = (name) => gunzipSync(readFileSync(new URL('../coast/media/' + name + '.bin', import.meta.url)));
const target = await challenge(road, data('kiki'));
const stage = (lesson, variants = {}) => new Session(road, { mode: 'nine', lesson, target, ...variants });

test('the nine stages partition the full circuit, with one finish beyond the dirt seam', () => {
  let prior = 0;
  for (const { id, to } of LESSONS) {
    const spec = course(road, id);
    assert.ok(Math.abs(spec.start - prior) < 1e-7);
    assert.equal(spec.to, to);
    assert.ok(spec.length > 270);
    prior = spec.goal;
  }
  assert.ok(Math.abs(prior - road.length) < 1e-7);
  assert.equal(LESSONS.filter((q) => q.to < q.from).length, 1);
  assert.throws(() => stage(10));
  assert.throws(() => stage(1, { target: null }));
});

for (const wet of [false, true])
  test(
    (wet ? 'Wet' : 'Dry') +
      ' practice reproduces the car, road and timing of all nine sections, including in replay',
    async () => {
      const run = wet ? await challenge(road, data('kiki-wet')) : target;
      assert.throws(() => stage(1, { target: run, wet: !wet }), /surface/);
      const ref = run.tape.player();
      for (const leg of LESSONS) {
        const game = stage(leg.id, { target: run, wet });
        const r = game.race,
          { cut, duration } = game.practice;
        const start = cut + ref.race.duration;
        const cmd = {};
        const follow = () => {
          run.tape.input(start + r.ticks, cmd, r.player.aids);
          game.tape.advance(r, cmd);
        };
        while (!r.live) {
          if (r.rolling) {
            assert.equal(r.lights, 0);
            game.tick({ throttle: 0.43, brake: 1, steer: -0.8, hand: 0.79, reset: true, reverse: true });
          } else follow();
        }
        const reference = ref.seek(start);
        assert.deepEqual(r.player, reference.player);
        assert.ok(Math.abs(r.you.distance) < (r.rolling ? 0.33 : 6));
        assert.deepEqual(r.sweep.blocks, reference.sweep.blocks);
        if (wet) {
          assert.equal(r.sweep.water.time, reference.sweep.water.time);
          assert.deepEqual(r.sweep.water.pages, reference.sweep.water.pages);
          assert.notEqual(r.sweep.water, reference.sweep.water);
        }
        assert.equal(r.you.penalty, false);
        while (!r.finished && r.ticks < Math.ceil(duration * RATE) + 2) follow();
        assert.ok(r.finished);
        assert.equal(r.you.splits.length, 1);
        assert.ok(Math.abs(r.you.finish - duration) < 0.00025);
        assert.throws(() => game.tape.ghost());
        const playback = new Replay(game);
        playback.seek(game.tape.count);
        playback.seek(33);
        playback.seek(game.tape.count);
        assert.deepEqual(r.player, playback.race.player);
        assert.equal(playback.race.you.finish, r.you.finish);
        if (wet) assert.deepEqual(playback.race.sweep.water.pages, r.sweep.water.pages);
      }
    },
  );

test('a practice run can take real keys, use manual gears and turn off brake aids after the lead-in', () => {
  const man = stage(6, { aids: { auto: false, abs: false } });
  for (let i = 0; i < man.race.duration; i++) man.tick({});
  const before = man.race.player.engine.gear;
  man.tick({ shift: 1, throttle: 0.71 });
  assert.equal(man.race.player.engine.gear, before + 1);
  assert.equal(man.race.player.aids.abs, false);
  assert.equal(man.race.player.aids.auto, false);
  for (const { id } of LESSONS) {
    const session = stage(id);
    const results = testLap(road, { session, ticks: 30 });
    assert.equal(results.hit, 0);
    assert.equal(results.off, 0);
    // A rolling sector begins with the target's tires and line.
    // The first sector starts from rest, with an independent launch.
    const delta = results.time - session.practice.duration;
    assert.ok(results.time > 6 && delta < (id ? 0 : 0.4) && delta > -2.1, [id,delta]);
  }
});

test('only the selected sector has boards and every overhang clears the car by height', async () => {
  const groups = await unpack(data('stages'));
  assert.equal(groups.length, 6);
  for (const { g, flags, name } of groups) {
    const per = flags.perLeg;
    assert.equal(flags.repeat.poses.length, per * 9);
    for (let i = 0; i < flags.repeat.poses.length; i++) {
      const { to } = LESSONS[Math.floor(i / per)];
      const s = to - (name.startsWith('Flying') ? 0 : 100);
      const repeat = { ...flags.repeat, poses: [flags.repeat.poses[i]] };
      visit([{ g, name, flags: { repeat } }], (p) => {
        const m = road.project(p.x, p.z, s);
        assert.ok(Math.abs(delta(m.s, s, road.length)) < 0.75);
        if (m.d < m.right && m.d > -m.left) assert.ok(p.y - road.surface(m, m.d) > 2.2);
      });
    }
    const marker = new Fittings(g, undefined, flags);
    for (const k of [6, 3, 4, 0, 6, 0, 8]) {
      const p = road.frame(LESSONS[k].to);
      const eye = new Vector3(p.x, p.y + 2, p.z);
      marker.select(eye, 1, k);
      assert.ok(marker.mesh.visible);
      assert.equal(marker.mesh.count, per);
      assert.ok(marker.active.every((a, i) => a === Number(Math.floor(i / per) === k)));
      marker.select(eye, 1);
      assert.equal(marker.mesh.visible, false);
    }
  }
});

test('pausing during the rolling launch changes the driver settings only at handover', () => {
  const demo = stage(6);
  const p = preferences({
    auto: false,
    abs: false,
    tc: false,
    esc: false,
    steering: 'direct',
    braking: true,
  });
  for (let i = 0; i < 53; i++) demo.tick({});
  const before = { ...demo.race.player.aids };
  for (const key of driving) tune(demo, p, key);
  assert.equal(demo.steering, 'direct');
  assert.deepEqual(demo.race.player.aids, before);
  while (!demo.race.live) demo.tick({});
  const { player } = demo.race;
  assert.equal(player.aids.auto, true);
  demo.tick({ throttle: 0.4 });
  for (const key of ['auto', 'abs', 'tc', 'esc']) assert.equal(player.aids[key], false);
  assert.equal(demo.usedCoach, true);
  p.braking = false;
  p.tc = true;
  tune(demo, p, 'tc');
  tune(demo, p, 'braking');
  demo.tick({ throttle: 0.3 });
  assert.equal(player.aids.tc, true);
  assert.equal(demo.braking, false);
  assert.equal(demo.usedCoach, true);
  const replay = new Replay(demo);
  replay.seek(demo.tape.count);
  assert.deepEqual(replay.race.player, player);
});
