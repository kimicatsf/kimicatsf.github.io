import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Circuit } from '../coast/core/ground.mjs';
import { Race } from '../coast/core/race.mjs';
import { Tape } from '../coast/core/tape.mjs';
import { Transfer, WIDTH, HEIGHT, PAGES, PX, ROWS } from '../coast/core/transfer.mjs';
import { Imprint } from '../coast/view/imprint.mjs';
import { place } from '../coast/core/rig.mjs';
import { ratioFor } from '../coast/core/power.mjs';
const road = new Circuit();
const fixture = (abs, s = 917, speed = 33) => {
  const r = new Race(road, { mode: 'free', aids: { abs } });
  const c = place(r.player, road, s, 0, speed);
  const e = c.engine;
  e.gear = 3;
  e.omega = ratioFor(3) * c.wheels[0].spin;
  e.rpm = (e.omega * 30) / Math.PI;
  r.you.replace(c.frame.s);
  return r;
};
function pigment(field) {
  const result = { rubber: 0, earth: 0 };
  for (const p of field.blocks) {
    for (const t of p.tiles) {
      if (!t) continue;
      for (const v of t.bytes) v > 128 ? (result.rubber += v - 128) : (result.earth += 128 - v);
    }
  }
  return result;
}

test('a lock-up lays down more rubber than anti-lock braking. Parked tires leave none', () => {
  const marker = (abs) => {
    const r = fixture(abs);
    for (let i = 0; i < 236; i++) r.tick({ brake: 1 });
    return pigment(r.transfer);
  };
  const a = marker(true),
    l = marker(false);
  assert.ok(l.rubber > 5 * a.rubber && a.rubber > 0);
  assert.equal(l.earth + a.earth, 0);
  const r = new Race(road, { mode: 'free' });
  for (let i = 0; i < 230; i++) r.tick({ brake: 1 });
  assert.deepEqual(pigment(r.transfer), { rubber: 0, earth: 0 });
});

test('material transfers from gravel to tarmac, then runs out. Lifting a wheel breaks the trace', () => {
  // Start past the apex so the car can coast across the seam without steering.
  const r = fixture(true, road.length - 10, 20);
  for (let i = 0; i < 236; i++) r.tick({});
  const p = pigment(r.transfer);
  assert.ok(p.earth > 20000 && p.rubber === 0);
  const w = r.player.wheels[0];
  assert.ok(w.coating > 0 && w.coating < 0.29);
  const saved = r.transfer.revision;
  w.load = 0;
  w.scrub = 29;
  w.heat = 72000;
  for (let i = 0; i < 20; i++) {
    w.ground.s += 0.121;
    r.transfer.contact(w);
  }
  assert.equal(r.transfer.revision, saved);
});

test('rewinding an input recording restores the appropriate tire tracks and undoes later ones', () => {
  const r = fixture(false);
  const tape = new Tape(r),
    frames = new Map();
  for (let j = 0; j < 1065; j++) {
    if (j % 113 === 0) frames.set(j, pigment(r.transfer));
    tape.advance(r, { throttle: j < 305 ? 0 : 1, brake: j < 300 ? 1 : 0 });
  }
  const saved = pigment(r.transfer);
  const playback = tape.player();
  for (const pos of [...frames.keys()].reverse()) {
    assert.deepEqual(pigment(playback.seek(pos).transfer), frames.get(pos));
  }
  assert.deepEqual(pigment(r.transfer), saved);
  assert.deepEqual(pigment(playback.seek(tape.count).transfer), saved);
});

test('pages share clean storage. All 256 page joins and the lap seam interpolate the neighbouring rows', () => {
  const field = new Transfer(road),
    cache = new Imprint(road);
  const blank = field.checkpoint();
  cache.sync(field);
  assert.equal(cache.map.layerUpdates.size, 0);
  cache.map.onUpdate();
  const x = WIDTH / 2 + 11;
  field.deposit(x, -0.5, 0.59);
  cache.sync(field);
  assert.deepEqual(
    [...cache.map.layerUpdates].sort((a, b) => a - b),
    [0, 1, 254, 255],
  );
  assert.ok(field.read(0, 11 / PX) > 0 && field.read(road.length - 0.01, 11 / PX) > 0);
  const stage = field.checkpoint();
  assert.equal(stage.filter((p, i) => p !== blank[i]).length, 2);
  for (let k = 0; k < PAGES; k++) field.deposit(x, k * HEIGHT - 0.2, k % 2 ? 0.55 : -0.55);
  cache.sync(field);
  const bytes = cache.map.image.data;
  const sample = (layer, j) => bytes[(layer * (HEIGHT + 2) + 1 + j) * WIDTH + x];
  for (let row = 0; row < ROWS; row += HEIGHT) {
    const k = row / HEIGHT,
      prev = (k + PAGES - 1) % PAGES;
    assert.equal(sample(k, -1), field.value(x, row - 1));
    assert.equal(sample(k, -1), sample(prev, HEIGHT - 1));
    assert.equal(sample(prev, HEIGHT), field.value(x, row));
    assert.equal(sample(k, 0), sample(prev, HEIGHT));
  }
  field.restore(stage);
  cache.sync(field);
  assert.ok(sample(0, -1) > 128);
  assert.equal(sample(12, 0), 128);
  field.restore(blank);
  cache.sync(field);
  assert.ok(bytes.every((x) => x === 128));
});

test('compact prints average four original texels and preserve both filtered seams on every page', () => {
  const t = new Transfer(road),
    cache = new Imprint(road, true);
  const { width: w, height: h, data } = cache.map.image;
  assert.equal(w, WIDTH / 2);
  assert.equal(h, HEIGHT / 2 + 2);
  assert.equal(cache.layout.z, ROWS / road.length / 2);
  const x = WIDTH / 2 + 8;
  const row = (k, j) => data[(k * h + j + 1) * w + x / 2];
  const mean = (y) =>
    Math.round((t.value(x, y) + t.value(x + 1, y) + t.value(x, y + 1) + t.value(x + 1, y + 1)) / 4);
  const blank = t.checkpoint();
  for (let k = 0; k < PAGES; k++) t.deposit(x - 0.25, k * HEIGHT - 0.3, k % 3 ? -0.73 : 0.93);
  cache.sync(t);
  for (let k = 0; k < PAGES; k++) {
    const last = (k + PAGES - 1) % PAGES;
    assert.equal(mean(k * HEIGHT), row(k, 0));
    assert.equal(row(k, -1), mean(k * HEIGHT - 2));
    assert.equal(row(last, h - 3), row(k, -1));
    assert.equal(row(last, h - 2), row(k, 0));
  }
  t.restore(blank);
  cache.sync(t);
  assert.ok(data.every((v) => v === 128));
});
