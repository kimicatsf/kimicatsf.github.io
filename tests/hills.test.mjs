import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Circuit } from '../coast/core/ground.mjs';
import { hillStart, verifyStart } from '../tools/coast/gradients.mjs';

test('footbrake to handbrake to throttle and back in reverse, across two seams and the steepest streets', () => {
  const road = new Circuit();
  for (const [s, d] of [
    [0, -2.26],
    [road.gravel, 2.12],
    [240, -4],
    [1960, 3.93],
    [3260, 2.3],
    [3640, -3.4],
  ]) {
    const row = hillStart(road, s, d);
    verifyStart(row);
    if (Math.abs(row.grade) > 0.08) {
      assert.ok(Math.abs(row.roll) > 0.4);
      assert.ok(row.creep < 0.006);
    }
  }
});
