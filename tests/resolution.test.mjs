import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checks } from '../tools/coast/resolution.mjs';

test('fixed-step chassis stays close to a four-times finer step on both test pads', () => {
  for (const { name, surface, value, fine, diff } of checks()) {
    const context = name + ' ' + surface + ' ' + JSON.stringify({ value, fine, diff });
    assert.ok(diff.x < Math.max(0.005, Math.abs(fine.x) * 0.008), context);
    assert.ok(diff.z < 0.055, context);
    assert.ok(diff.speed < 0.94, context);
    assert.ok(diff.elapsed < 0.026, context);
    assert.ok(diff.load < 27, context);
    assert.ok(diff.yaw < 0.009, context);
    if (['ABS', 'Light brake', 'Grit'].includes(name)) {
      assert.ok(value.speed < 0.36 && fine.speed < 0.36, context);
    }
  }
});
