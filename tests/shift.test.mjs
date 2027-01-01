import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rolling } from '../tools/coast/measure.mjs';
import { testLap } from '../tools/coast/controls.mjs';
import { RATE } from '../coast/core/step.mjs';
import { afterfire, makeEngine, shift, shiftPoint, ratioFor, MAX_RPM } from '../coast/core/power.mjs';
import { Session, Replay } from '../coast/session.mjs';
import { Circuit } from '../coast/core/ground.mjs';

test('afterfire is limited to a short interruption on a loaded upshift', () => {
  function sample(step, rpm, load, boost) {
    const c = { engine: Object.assign(makeEngine(), { gear: 3, rpm, load, boost }), u: 15 };
    assert.equal(shift(c, step), true);
    const e = c.engine;
    assert.equal(afterfire(e), 0);
    e.shifting = 0.067;
    const power = afterfire(e);
    e.shifting = 0.002;
    assert.equal(afterfire(e), 0);
    return power;
  }
  assert.equal(sample(-1, 7260, 1, 1), 0);
  assert.equal(sample(1, 5400, 0, 0), 0);
  assert.equal(sample(1, 7400, 1, 0.19), 0);
  assert.ok(sample(1, 7510, 1, 1) > 0.66);
});

test('interpolation at the start of an upshift never creates an extra pulse', () => {
  const s = new Session(new Circuit(), { mode: 'trial' });
  const marks = [];
  let number = 0;
  while (s.race.time < 4.5) {
    s.tick({ throttle: 1 });
    const e = s.race.player.engine;
    const times = [0, 0.333, 0.667, 1].map((alpha) => afterfire(s.sample(alpha)[0].engine));
    if (number !== e.shiftNumber) {
      assert.ok(times.every((p) => p === 0));
      number = e.shiftNumber;
    }
    if (times[2] > 0.03) marks.push({ index: s.tape.count, power: times[2] });
  }
  assert.ok(number >= 2 && marks.length > 8 && marks.length < 32);
  const m = new Replay(s);
  for (const { index, power } of marks.reverse().filter((_, i) => i % 4 === 0)) {
    m.seek(index);
    assert.equal(afterfire(m.sample(0.667)[0].engine), power);
  }
});

test('at full load the gearbox and the lights agree in all five upshifts', () => {
  const { c, tick } = rolling();
  const changes = [];
  for (let i = 0; i < 18 * RATE; i++) {
    const { gear, rpm } = c.engine;
    tick({ throttle: 1 });
    if (c.engine.gear > gear) {
      changes.push(gear);
      assert.ok(Math.abs(shiftPoint(gear) - rpm) < 165, [gear, rpm]);
    }
  }
  assert.deepEqual(changes, [1, 2, 3, 4, 5]);
});
test('the automatic blips into the power band on approach without over-revving, even on gravel', () => {
  for (const gravel of [0, 1]) {
    const { c, tick } = rolling({ gravel }, 190, 6);
    const sequence = [];
    let matches = 0,
      blipped = false;
    for (let i = 0; i < 10 * RATE && c.speed > 1; i++) {
      const gear = c.engine.gear;
      tick({ brake: i < 4 * RATE ? 0.44 : 1 });
      const e = c.engine;
      if (e.gear < gear) {
        const rev = ((c.u / c.wheels[2].radius) * ratioFor(e.gear) * 30) / Math.PI;
        assert.ok(rev > (e.gear === 1 ? 4930 : 5820) && rev < 6090, [e.gear, c.speed, rev]);
        sequence.push(e.gear);
        if (e.gear === 5) assert.ok(c.speed * 3.6 > 151);
        blipped = false;
      }
      if (e.blip > 0.8 && !blipped) {
        matches++;
        blipped = true;
      }
      assert.ok(e.rpm < MAX_RPM);
    }
    assert.deepEqual(sequence, [5, 4, 3, 2, 1]);
    assert.ok(matches >= 4);
  }
});
test('short key releases on an entire lap rarely reverse an automatic shift', () => {
  const game = new Session(new Circuit(), { mode: 'trial' });
  let last = -Infinity,
    previous = 0,
    changed = 0,
    quick = 0;
  game.stepHooks.push((r) => {
    const e = r.player.engine;
    if (e.shiftNumber === changed) return;
    if (previous !== e.shiftDirection && r.time - last < 1.1) quick++;
    previous = e.shiftDirection;
    last = r.time;
    changed = e.shiftNumber;
  });
  const lap = testLap(game.road, { session: game, ticks: 30 });
  assert.ok(lap.time > 0 && !lap.hit && !lap.off);
  assert.ok(changed >= 16 && changed <= 32, changed);
  assert.ok(quick <= 2, quick);
});
