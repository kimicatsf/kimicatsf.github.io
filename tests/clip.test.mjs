import test from 'node:test';
import assert from 'node:assert/strict';
import { clipRange, PROFILES, RATIOS, LENGTHS, tickAt } from '../coast/core/clip.mjs';
import { RATE } from '../coast/core/step.mjs';

test('window centres on a chosen replay picture within one frame at both output rates', () => {
  for (const profile of PROFILES.keys())
    for (const shape of RATIOS.keys())
      for (const length of LENGTHS) {
        const at = 16843.4,
          c = clipRange({ from: 1080, end: 26091, cursor: at }, length, shape, profile);
        assert.equal(tickAt(c, c.frames / 2), Math.round(at));
        assert.equal(c.frames, c.fps * length);
        assert.equal(c.step * c.fps, RATE);
        assert.equal(c.seconds, length);
        assert.equal(c.width / c.height, RATIOS[shape][0] / RATIOS[shape][1]);
        assert.equal(Math.min(c.height, c.width), PROFILES[profile].short);
        assert.equal((c.width % 2) + (c.height % 2), 0);
        assert.equal(c.start, tickAt(c, 0));
        assert.equal(c.last, tickAt(c, c.frames - 1));
      }
});
test('near a boundary or a truncated free drive the cut stays wholly within the surviving tape', () => {
  for (const span of [60, 120, 329, 600, 777, 1281, 1799, 1800, 1801, 3741, 120000]) {
    const from = 14940,
      end = from + span;
    for (const cursor of [from - 27, from, from + 81, from + span / 2, end, end + 90])
      for (const profile of PROFILES.keys()) {
        const a = clipRange({ from, end, cursor }, 15, 1, profile);
        assert.ok(a.start >= from && a.last <= end);
        assert.ok(a.at >= from && a.at <= end);
        assert.ok(a.at >= a.start - a.step && a.at <= a.last + a.step);
        assert.ok(a.frames <= 15 * a.fps);
        assert.equal(a.frames, Math.min(15 * a.fps, 1 + Math.floor(span / a.step)));
        const ticks = Array.from({ length: a.frames }, (_, i) => tickAt(a, i));
        assert.equal(new Set(ticks).size, a.frames);
        assert.ok(ticks.every((t) => Number.isInteger(t) && t >= from && t <= end));
        if (cursor <= from) assert.equal(a.start, from);
        if (cursor >= end) assert.equal(a.last, end);
      }
  }
});
test('bad intervals and unbounded movie requests fail before allocating graphics or sound', () => {
  const good = { from: 0, end: 14784, cursor: 7 };
  for (const e of [{ from: -1 }, { end: -1 }, { cursor: Infinity }, { from: 1.1 }, { end: NaN }]) {
    assert.throws(() => clipRange({ ...good, ...e }, 5, 0, 0), RangeError);
  }
  for (const args of [
    [0, 0, 0],
    [4, 1, 1],
    [1500, 1, 0],
    [5, 3, 0],
    [5, 0, 4],
    [10, 0, 'constructor'],
    [10, {}, 1],
  ]) {
    assert.throws(() => clipRange(good, ...args), RangeError);
  }
});
