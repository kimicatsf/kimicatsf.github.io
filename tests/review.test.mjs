import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Circuit } from '../coast/core/ground.mjs';
import { Review } from '../coast/view/review.mjs';
import { Session } from '../coast/session.mjs';
import { RATE } from '../coast/core/step.mjs';

const road = new Circuit();
const run = new Session(road, { mode: 'sprint', level: 0, seed: 77 });
for (let i = 0; i < 12 * RATE; i++) run.tick({ throttle: 1, brake: i > 10 * RATE ? 0.8 : 0 });

test('quarter time and full speed sample precisely the same states at arbitrary refresh rates', () => {
  const m = new Review(run);
  m.select('slow', -1);
  assert.equal(m.slow, 4);
  for (const hz of [37, 60, 144]) {
    m.seek(823);
    for (let i = 0; i <= hz * 2; i++) {
      m.advance((i * 1000) / hz);
      assert.ok(m.alpha > 0 && m.alpha <= 1);
      m.session.sample(m.alpha);
      const expected = 823 + (RATE * i) / (4 * hz);
      assert.ok(Math.abs(m.session.display + m.session.race.duration - expected) < 1e-8);
    }
    assert.equal(m.session.index, 883);
    const other = run.tape.player();
    other.seek(883);
    assert.deepEqual(m.session.race.pack, other.race.pack);
  }
});
test('drag, rewind, freeze and play from the end cannot change a live race', () => {
  const before = structuredClone(run.race.pack);
  const m = new Review(run, { mark: 976 });
  assert.equal(m.playing, false);
  m.advance(125);
  m.step(-1);
  m.advance(333);
  assert.equal(m.session.index, 975);
  const r = m.session;
  let count = 0,
    cleared = 0;
  r.stepHooks.push(() => count++);
  r.resetHooks.push(() => {
    count = 0;
    cleared++;
  });
  m.seek(1211, true);
  m.seek(478, true);
  m.advance(559);
  assert.equal(count, 12);
  m.seek(478);
  m.advance(622);
  assert.equal(count, 330);
  assert.equal(cleared, 2);
  m.play(true);
  m.seek(run.tape.count - 3);
  m.advance(715);
  m.advance(816);
  assert.equal(m.playing, false);
  assert.equal(m.fraction, 1);
  assert.deepEqual(r.race.pack, before);
  m.play();
  m.advance(849);
  assert.equal(m.cursor, 0);
  assert.equal(m.alpha, 1);
  assert.deepEqual(run.race.pack, before);
  assert.equal(run.tape.count, 12 * RATE);
});
test('camera changes respect the actual grid, including wraparound from car 77', () => {
  const m = new Review(run, { seat: 'driver', recent: true });
  assert.equal(m.subject.name, 'Kimi');
  assert.equal(m.elapsed, 2);
  m.select('follow', -1);
  assert.equal(m.subject.name, 'Bravo');
  assert.equal(m.seat, 'chase');
  assert.ok(!m.choices.includes('hood'));
  m.select('follow', 1);
  m.select('follow', 1);
  assert.equal(m.subject.name, 'Sunny');
  assert.ok(m.session.cut);
});

test('close-ups use the full helmet and live instrument panel on the player car', () => {
  const m = new Review(run, { seat: 'helmet', recent: true });
  assert.equal(m.name, 'Helmet');
  for (const key of ['upright', 'shoulder', 'helmet']) assert.ok(m.choices.includes(key));
  m.select('follow', 1);
  assert.equal(m.seat, 'chase');
  assert.ok(!m.choices.includes('helmet') && !m.choices.includes('shoulder'));
  assert.ok(m.choices.includes('upright'));
  m.select('follow', -1);
  m.seat = 'shoulder';
  m.select('follow', -1);
  assert.equal(m.seat, 'chase');
});
