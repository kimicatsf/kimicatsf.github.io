import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { unpack } from '../coast/world/parcels.mjs';
import { west, SECTION, LONG_SPAN, SIDE_SPAN, mainCable, profile } from '../coast/world/western.mjs';

test('each West Bay suspension reaches its own tower tops and clears the double deck', () => {
  const supports = [SIDE_SPAN, SIDE_SPAN + LONG_SPAN, SECTION + SIDE_SPAN, SECTION + SIDE_SPAN + LONG_SPAN];
  for (const x of supports) {
    assert.ok(Math.abs(mainCable(x) - 154.2) < 1e-6);
    assert.ok(Math.abs(mainCable(x - 0.002) - mainCable(x + 0.002)) < 0.003);
  }
  for (let i = 0; i <= 2 * SECTION; i++) {
    assert.ok(mainCable(i) - profile(i) > 2.95);
    assert.ok(Math.abs(mainCable(i) - mainCable(2 * SECTION - i)) < 1e-7);
  }
  assert.equal(SECTION, 1412);
});

test('packed skyline retains real tower geometry and the static shadow layer', async () => {
  const path = new URL('../coast/media/bay.bin', import.meta.url);
  const data = readFileSync(path);
  assert.ok(data.length < 875000);
  const groups = await unpack(gunzipSync(data));
  let nearest = Infinity,
    triangles = 0;
  const bridge = groups.find(({ name }) => name === 'Bay Bridge').g;
  const high = groups.find(({ name }) => name === 'Financial District').g;
  high.computeBoundingBox();
  assert.ok(Math.abs(high.boundingBox.max.y - 326) < 0.2);
  const saddles = [SIDE_SPAN, SECTION - SIDE_SPAN, SECTION + SIDE_SPAN, 2 * SECTION - SIDE_SPAN].map((x) =>
    west(x, 154.2, 15.76),
  );
  for (const { g, flags } of groups) {
    assert.ok(flags.horizon && flags.water && !flags.cast);
    g.computeBoundingBox();
    nearest = Math.min(nearest, g.boundingBox.min.z);
    triangles += g.index.count / 3;
  }
  for (const [x, y, z] of saddles) {
    const { position: p } = bridge.attributes;
    let min = Infinity;
    for (let i = 0; i < p.count; i++) {
      const d = (x - p.getX(i)) ** 2 + (z - p.getZ(i)) ** 2 + (y - p.getY(i)) ** 2;
      if (d < min) min = d;
    }
    assert.ok(min < 16, 'cable saddle misses its pier');
  }
  assert.ok(nearest > 312);
  assert.ok(triangles < 80000);
});
