import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Circuit } from '../coast/core/ground.mjs';
import { Race } from '../coast/core/race.mjs';
import { Tape } from '../coast/core/tape.mjs';
import { RATE } from '../coast/core/step.mjs';
import { wave, caution, observe, YELLOW, GREEN, CHEQUERED } from '../coast/core/flags.mjs';
import { unpack } from '../coast/world/parcels.mjs';
import { Crowd, poseFan, wrist } from '../coast/world/crowd.mjs';
import { Scene, Vector4 } from '../coast/vendor/engine.mjs';
import { testLap } from '../tools/coast/controls.mjs';
import { visit } from './parcel.mjs';

const road = new Circuit();
const series = async (name) =>
  unpack(gunzipSync(readFileSync(new URL('../coast/media/' + name + '.bin', import.meta.url))));
const stands = await series('posts');
const crowd = new Crowd({ scene: new Scene(), uniforms: {}, maps: {} }, await series('fans'), null);
const staff = crowd.sections.flatMap((s) => s.attendees.filter((p) => p.post));
const starter = staff.find((p) => p.post.finish).post;
const free = () => new Race(road, { mode: 'free' });

test('every approach including the closed lap seam has upstream marshals and a clear road', () => {
  assert.equal(staff.length, 16);
  let nearest = 1e3;
  visit(stands, (p) => {
    const f = road.project(p.x, p.z);
    nearest = Math.min(nearest, f.d > 0 ? f.d - f.right : -f.d - f.left);
  });
  assert.ok(nearest > 0.313, nearest);
  const race = free();
  race.ticks = RATE * 6;
  for (let s = 0; s < road.length; s += 1.13) {
    race.you.cautionAt = s;
    race.you.cautionUntil = race.ticks + 128;
    assert.ok(
      staff.some((p) => wave(race, p.post) === YELLOW),
      'Unprotected at ' + s,
    );
    assert.equal(caution(race, s - 75), YELLOW);
    assert.equal(caution(race, s - 75, 231, race.you), 0);
    assert.equal(caution(race, s + 75), GREEN);
    assert.equal(caution(race, s + 330), 0);
  }
});
test('a spin or heavy impact raises a local yellow even when still moving', () => {
  const race = free();
  const c = race.player,
    r = race.you;
  c.speed = 19;
  race.ticks = RATE * 4;
  observe(r, c, race.ticks);
  assert.equal(caution(race, c.frame.s), 0);
  const { fx, fz } = c.frame;
  c.F.x = -fz;
  c.F.z = fx;
  observe(r, c, race.ticks);
  assert.equal(caution(race, c.frame.s), YELLOW);
  race.ticks += RATE * 2;
  c.F.x = fx;
  c.F.z = fz;
  c.hit = 8;
  observe(r, c, race.ticks);
  c.hit = 0;
  observe(r, c, race.ticks + 1);
  race.ticks += Math.round(1.6 * RATE);
  assert.equal(caution(race, c.frame.s), YELLOW);
  race.ticks += RATE;
  assert.equal(caution(race, c.frame.s), 0);
});
test('an obstruction clears, reappears during recovery, and rewinds with the replay', () => {
  const r = free(),
    t = new Tape(r);
  const check = new Map();
  const here = road.start - 34;
  for (let i = 0; i <= 13 * RATE; i++) {
    if (!(i % 30)) check.set(i, caution(r, here, 611));
    t.advance(r, { throttle: Number(i > 3 * RATE), brake: Number(i <= 3 * RATE), steer: 0 }, i === 6 * RATE);
  }
  assert.equal(check.get(3 * RATE), YELLOW);
  assert.equal(check.get(5 * RATE), 0);
  assert.equal(check.get(7 * RATE), YELLOW);
  assert.equal(check.get(11 * RATE), 0);
  const movie = t.player();
  for (const [i, expected] of [...check].reverse())
    assert.equal(caution(movie.seek(i), here, 611), expected, 'tick ' + i);
});
test('a finish flag on the last approach never appears on the formation grid or earlier laps', () => {
  const r = new Race(road, { mode: 'trial' }),
    t = new Tape(r);
  const run = testLap(road, { recording: t, ticks: 24 });
  assert.ok(run.time > 90);
  const movie = t.player();
  assert.equal(wave(movie.seek(0), starter), 0);
  assert.equal(wave(movie.seek(r.duration + 22), starter), GREEN);
  const arr = movie.seek(t.count - 65);
  assert.equal(wave(arr, starter), CHEQUERED);
  arr.laps = 3;
  assert.equal(wave(arr, starter), 0);
  assert.equal(wave(movie.seek(t.count - 562), starter), 0);
  assert.equal(wave(movie.seek(t.count), starter), CHEQUERED);
});
test('marshal flags follow the actual paw and stay above the road at all sixteen stations', () => {
  const point = [],
    fleet = [new Vector4()];
  for (const p of staff) {
    p.banner = 18;
    for (let i = 0; i < 377; i++) {
      const t = 4.156 + i * 0.041;
      fleet[0].set(
        p.x - 10 * p.cos - 14 * Math.sin(t) * p.sin,
        p.z - 10 * p.sin + 14 * Math.sin(t) * p.cos,
        0,
        1,
      );
      poseFan(p, t, fleet, 1);
      wrist(p, p.side, point);
      const a = p.pennant;
      assert.deepEqual(Array.from(a.slice(0, 3)), point.map(Math.fround));
      assert.ok(Math.abs(Math.hypot(...a.slice(3)) - 1) < 1e-6);
      const y = a[1] + a[4] * 1.23 - (p.post.h < 2 ? 0.837 : 1.013) * Math.sqrt(1 - a[4] ** 2);
      const f = road.frame(p.post.s);
      assert.ok(
        y - road.surface(f, p.post.side > 0 ? f.right : -f.left) > 1.51,
        [p.post.s, y - f.y].join(' '),
      );
    }
  }
});
