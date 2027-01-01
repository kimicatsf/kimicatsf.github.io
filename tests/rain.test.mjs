import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Circuit } from '../coast/core/ground.mjs';
import { bridge, exposed, THROUGH } from '../coast/core/canopy.mjs';
import { throughGate } from '../coast/core/landmarks.mjs';
import { Race } from '../coast/core/race.mjs';
import { Tape } from '../coast/core/tape.mjs';
import { DT } from '../coast/core/step.mjs';
import { compound } from '../coast/core/tire.mjs';
import { Sheet, WIDTH, HEIGHT, rainfall, depth, paint } from '../coast/core/sheet.mjs';
import { compare, dampLane } from '../tools/coast/sprinklers.mjs';
import { rolling } from '../tools/coast/measure.mjs';
import { keyFor } from '../coast/core/club.mjs';
import { preferences, setup } from '../coast/core/options.mjs';
import { Journal } from '../coast/saves.mjs';

const road = new Circuit();
const bitmap = (sheet) => {
  const a = new Uint8Array(WIDTH * HEIGHT);
  sheet.copy(a);
  return a;
};
test('Runoff follows the crown, side channels, covered section and both ends of the gravel', () => {
  const sheet = new Sheet(road);
  const mm = rainfall();
  assert.equal(mm.length, WIDTH * HEIGHT);
  for (let s = 2440; s < 2600; s += 3) for (let d = -5; d < 5; d += 0.7) assert.equal(sheet.read(s, d), 0);
  const samples = (from, to) => {
    const out = [];
    for (let s = from; s < to; s += 1) for (let d = -4.9; d < 5; d += 0.33) out.push(sheet.read(s, d));
    return out.sort((a, b) => a - b);
  };
  const median = (a) => a[Math.floor(a.length / 2)];
  const fort = samples(1245, 1275),
    tar = samples(1800, 2400),
    gravel = samples(3230, 4100);
  assert.ok(median(fort) < median(tar) * 0.54);
  assert.ok(median(tar) > 0.35 && median(tar) < 0.78);
  assert.ok(gravel[Math.floor(gravel.length * 0.96)] > 1.65);
  assert.ok(gravel.at(-1) > 6);
  for (const offset of [-3, 0, 3])
    assert.ok(Math.abs(sheet.read(-0.0001, offset) - sheet.read(road.length + 0.0001, offset)) < 0.003);
  for (let j = 0; j < HEIGHT; j += 71) {
    const x = (j + 0.5) / sheet.py;
    assert.ok(Math.abs(sheet.read(x, 1 / 6) - depth(mm[j * WIDTH + 32])) < 1e-11);
  }
});
test('A pass displaces water only under the wheel and runoff gradually replenishes it', () => {
  const sheet = new Sheet(road);
  const w = { ground: road.at(868, -2.18), water: 1, u: 35, v: 0.1, load: 3120, scrub: 1 };
  const read = () => sheet.read(868, -2.18);
  const start = read(),
    beside = sheet.read(868, -1.21);
  const before = sheet.checkpoint();
  for (let j = 0; j < 12; j++) {
    sheet.wipe({ ...w, load: 0 }, DT);
    sheet.wipe({ ...w, u: 0, v: 0, scrub: 0 }, DT);
  }
  assert.equal(read(), start);
  for (let i = 0; i < 5; i++) sheet.wipe(w, DT);
  const clear = read(),
    saved = sheet.checkpoint(),
    copy = bitmap(sheet);
  assert.ok(clear < start * 0.77 && clear > 0);
  assert.equal(sheet.read(868, -1.21), beside);
  assert.ok(!copy.every((v, i) => v === rainfall()[i]));
  sheet.time += 2.5;
  assert.ok(read() > clear && read() < start);
  sheet.wipe(w, DT);
  sheet.restore(saved);
  assert.equal(read(), clear);
  assert.deepEqual(bitmap(sheet), copy);
  sheet.time += 30;
  assert.equal(read(), start);
  sheet.restore(before);
  assert.deepEqual(bitmap(sheet), rainfall());
});
test('On wet pavement, more speed, worn tread, polished rubber and painted stripes all cost grip', () => {
  const load = (overrides = {}) => {
    const t = { wear: 0, pressure: 2.06, rate: 1, grip: 1, elastic: 1, resistance: 1 };
    const w = {
      temp: t,
      ground: road.at(1913, 0),
      load: 3250,
      u: 29,
      v: 1.1,
      water: 1.6,
      damp: 0.92,
      marking: 0,
      polish: 0,
      ...overrides,
    };
    compound(w);
    return w.adhesionX;
  };
  assert.ok(load({ u: 16 }) > load() && load() > load({ u: 46 }));
  assert.ok(load({ polish: 1 }) < load() && load({ marking: 1 }) < load({ polish: 1 }));
  assert.ok(load({ temp: { wear: 0.0043, pressure: 2.06, grip: 1, elastic: 1, resistance: 1 } }) < load());
  assert.ok(paint(road.at(2047, 0.102)) > 0.35);
  assert.equal(paint(road.at(2047, 1.91)), 0);
  assert.ok(paint(road.at(road.start, 0)) > 0.95);
  assert.equal(paint(road.at(3900, 0.104)), 0);
});
test('Front tires clear water for the rear. Standing water adds drag and lowers tread temperature', () => {
  const run = (mm) => {
    const { c, tick } = rolling(dampLane(0, mm), 118, 4);
    for (let j = 0; j < 410; j++) tick({});
    return c;
  };
  const dry = run(0),
    wet = run(1);
  assert.ok(wet.u < dry.u);
  for (let i = 0; i < 2; i++) {
    const f = wet.wheels[i],
      r = wet.wheels[i + 2];
    assert.ok(r.water < f.water * 0.92);
    assert.ok(f.temp.crown < dry.wheels[i].temp.crown);
  }
});
test('Braking and step steer on both surfaces track measured changes in the film', () => {
  for (const gravel of [0, 1]) {
    const a = compare(gravel, 0),
      b = compare(gravel, 0.5776),
      c = compare(gravel, 2.25);
    for (const field of ['hundred', 'brake', 'lock', 'fast', 'radius']) {
      assert.ok(c[field] > b[field] && b[field] > a[field], field);
    }
    assert.ok(a.g > b.g && b.g > c.g);
    for (const x of [a, b, c]) assert.ok(x.lock > x.brake);
  }
});
test('The live sheet rewinds with a multi-car race, including tiles that change after a checkpoint', () => {
  const race = new Race(road, { wet: true, mode: 'sprint', seed: 77 });
  const tape = new Tape(race);
  const stamps = [];
  const driver = race.drivers[0];
  driver.grid = race.player.frame.d;
  for (let i = 0; i < 1796; i++) {
    tape.advance(race, race.live ? driver.run(race.player, race.pack) : { throttle: 1 });
    if (i === 621 || i === 1174 || i === 1519)
      stamps.push([tape.count, bitmap(race.sweep.water), structuredClone(race.pack)]);
  }
  const playback = tape.player();
  for (const [index, picture, pack] of stamps.reverse()) {
    const frame = playback.seek(index);
    assert.ok(frame.wet);
    assert.deepEqual(frame.pack, pack);
    assert.deepEqual(bitmap(frame.sweep.water), picture);
  }
  assert.deepEqual(bitmap(playback.seek(0).sweep.water), rainfall());
});
test('Wet events have independent records. Recorded rivals always run on their original surface', () => {
  const p = preferences({ wet: true, level: 2 });
  for (const mode of ['sprint', 'prix', 'free']) assert.ok(setup(mode, p, 0).wet);
  for (const mode of ['trial', 'nine']) {
    assert.ok(!setup(mode, p, 0).wet);
    assert.ok(!new Race(road, { mode, wet: true }).wet);
  }
  const a = { mode: 'prix', level: 2, wet: true },
    b = { ...a, wet: false };
  const keys = [a, b].flatMap((r) => [false, true].map((coach) => keyFor(r, coach)));
  assert.equal(new Set(keys).size, 4);
  const storage = new Map();
  const area = { getItem: (k) => storage.get(k), setItem: (k, v) => storage.set(k, v) };
  const book = new Journal(area);
  keys.forEach((key, i) => (book.data.stats[key] = { races: 1, wins: 0, time: 411 + i }));
  book.commit();
  const restored = new Journal(area);
  assert.equal(restored.best(a).time, 411);
  assert.equal(restored.best(a, true).time, 412);
  assert.equal(restored.best(b).time, 413);
});

test('the dry band under the approach follows the deck, not the angle of the centreline', () => {
  const gate = bridge(road),
    at = throughGate(road);
  for (const t of [-55, -12, 0, 18, 46]) {
    const [x, , z] = at(t, 13, 10);
    assert.ok(Math.abs(exposed(gate, x, z, 1262 + t) - THROUGH) < 1e-7);
    const [a, , b] = at(t, 13, 24);
    assert.equal(exposed(gate, a, b, 1262 + t), 1);
  }
  const f = road.frame(2500);
  assert.equal(exposed(gate, f.x, f.z, 2500), 0);
});
