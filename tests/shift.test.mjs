import { test } from 'node:test';
import assert from 'node:assert/strict';
import { afterfire, makeEngine, shift } from '../coast/core/power.mjs';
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
