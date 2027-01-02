import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Circuit } from '../coast/core/ground.mjs';
import { Sweep, ACROSS, ROWS } from '../coast/core/sweep.mjs';
import { Race } from '../coast/core/race.mjs';
import { Tape } from '../coast/core/tape.mjs';
import { DT } from '../coast/core/step.mjs';
import { testLap } from '../tools/coast/controls.mjs';
import { stop } from '../tools/coast/measure.mjs';
import { compound } from '../coast/core/tire.mjs';
const road = new Circuit();
const image = (sweep) => {
  const arr = new Uint8Array(ACROSS * ROWS);
  sweep.copy(arr);
  return arr;
};
test('a loaded tire sweeps only its own path, including through row boundaries and station zero', () => {
  const sweep = new Sweep(road),
    initial = sweep.checkpoint();
  const section = road.gravel + 128;
  const w = { u: 29, scrub: 2, load: 3168, ground: { gravel: 1, shoulder: 0, s: section, d: -3.252 } };
  for (let i = 0; i < 125; i++) {
    sweep.contact({ ...w, load: 0 }, DT);
    sweep.contact({ ...w, u: 0, scrub: 0 }, DT);
    sweep.contact({ ...w, ground: { ...w.ground, gravel: 0 } }, DT);
  }
  assert.equal(sweep.revision, 0);
  sweep.contact(w, DT);
  const changed = sweep.checkpoint();
  assert.equal(changed.filter((b, i) => b !== initial[i]).length, 2);
  assert.ok(sweep.read(section, w.ground.d) > 0.019);
  assert.equal(sweep.read(section, w.ground.d + 0.46), 0);
  // Two adjacent half-metre rows receive the centre contact. Their
  // last linear interpolation interval tapers off at exactly 75 cm.
  assert.ok(sweep.read(section + 0.7, w.ground.d) > 0);
  assert.equal(sweep.read(section + 0.751, w.ground.d), 0);
  const after = image(sweep);
  sweep.contact(w, DT);
  assert.notDeepEqual(image(sweep), after);
  sweep.restore(changed);
  assert.deepEqual(image(sweep), after);
  w.ground.s = 0.02;
  sweep.contact(w, DT);
  assert.ok(sweep.read(0.02, w.ground.d) > 0.015);
  assert.ok(Math.abs(sweep.read(0.001, w.ground.d) - sweep.read(road.length - 0.001, w.ground.d)) < 0.001);
  assert.equal(sweep.read(100, w.ground.d), 0);
  sweep.restore(initial);
  assert.equal(image(sweep).some(Boolean), false);
});
test('hard stops shorten as the lane clears. Fresh gravel alongside retains its longer braking distance', () => {
  const sweep = new Sweep(road);
  const options = { station: 3400, sweep, gravel: 1 };
  const r = Array.from({ length: 8 }, () => stop(options));
  assert.ok(r[0].s > 50 && r[0].s < 52);
  assert.ok(r[0].s - r[7].s > 2 && r[0].s - r[7].s < 5);
  for (let i = 1; i < r.length; i++) assert.ok(r[i].s < r[i - 1].s);
  const fresh = stop({ ...options, lane: 3.7 });
  assert.ok(Math.abs(fresh.s - r[0].s) < 0.061);
  assert.ok(sweep.read(3413, 0.81) > 0.8);
  assert.equal(sweep.read(3413, 0), 0);
});
test('both loose shoulders carry a broken, graded windrow and less grip than the packed base', () => {
  for (let s = road.gravel + 14; s < road.length - 14; s += 5.071) {
    const middle = { ground: road.at(s), load: 3100 };
    compound(middle);
    for (const side of [-1, 1]) {
      const edge = { ground: road.at(s, side * 7.093), load: 3100 };
      compound(edge);
      assert.ok(edge.adhesionY < middle.adhesionY * 0.8);
      assert.ok(edge.rolling > middle.rolling * 2);
      let peak = 0;
      for (let d = 3.93; d < 8.739; d += 0.099) {
        const q = road.normal(road.at(s, side * d));
        assert.ok(Math.abs(q.cross) < 0.373);
        assert.ok(Math.abs(q.grade) < 0.36);
        peak = Math.max(peak, q.windrow);
      }
      assert.ok(peak > 0.019 && peak < 0.104);
    }
  }
});
test('seeking a replay restores exactly the same swept road and isolated vehicle state', () => {
  const tape = new Tape(new Race(road, { mode: 'trial' }));
  const keys = [],
    shots = [];
  const result = testLap(road, {
    recording: tape,
    keys: false,
    ticks: 11,
    report(race) {
      if (race.player.frame.s < road.gravel - 51 || tape.count % 479) return;
      keys.push(tape.count);
      shots.push({ frame: structuredClone(race.player), surface: image(race.sweep) });
    },
  });
  assert.ok(result.time > 100 && keys.length > 6);
  const player = tape.player();
  for (let i = keys.length - 1; i >= 0; i--) {
    const r = player.seek(keys[i]);
    assert.deepEqual(r.player, shots[i].frame);
    assert.deepEqual(image(r.sweep), shots[i].surface);
  }
  assert.ok(shots.at(-1).surface.some(Boolean));
  const pages = new Set(tape.pages.flatMap((p) => p.state.surface));
  assert.ok([...pages].reduce((sum, p) => sum + p.byteLength, 0) < 750000);
  assert.ok(!image(player.seek(0).sweep).some(Boolean));
});
