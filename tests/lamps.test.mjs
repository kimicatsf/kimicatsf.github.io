import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { readLamps } from '../coast/view/lanterns.mjs';
const raw = gunzipSync(readFileSync(new URL('../coast/media/lamps.bin', import.meta.url)));

test('the lamp index covers every affected road cell without gaps, truncation or aliasing', () => {
  const { image } = readLamps(raw);
  assert.equal(image.width, 2048);
  assert.ok(image.height <= 2048);
  assert.equal(raw[2], 205);
  const rows = Array.from({ length: 65536 }, () => []);
  for (let i = 1; i <= raw[2]; i++) {
    const k = i * 16;
    const x = (raw[k] * 256 + raw[k + 1]) / 32 - 384,
      z = (raw[k + 4] * 256 + raw[k + 5]) / 32 - 384;
    const radius = raw[k + 6] / 4;
    assert.ok(radius > 0 && raw[k + 7] > 0);
    for (let r = Math.floor((z + 384 - radius) / 8); r <= Math.floor((z + 384 + radius) / 8); r++)
      for (let t = Math.floor((x + 384 - radius) / 8); t <= Math.floor((x + 384 + radius) / 8); t++) {
        const x0 = t * 8 - 384,
          z0 = r * 8 - 384;
        if (Math.hypot(x - Math.max(x0, Math.min(x0 + 8, x)), z - Math.max(z0, Math.min(z0 + 8, z))) < radius)
          rows[t + 256 * r].push(i);
      }
  }
  for (let i = 0; i < rows.length; i++) {
    const start = 8192 + i * 16;
    const expected = rows[i];
    assert.ok(expected.length <= 16);
    for (let j = 0; j < 16; j++) assert.equal(image.data[start + j], expected[j] || 0);
  }
});

test('each shadow tap stays within its own octahedron, including edges and the top corners', () => {
  const {
    image: { data, width, height },
  } = readLamps(raw);
  const occupied = new Set();
  let next = 8192 * 129;
  for (let i = 1; i <= raw[2]; i++) {
    const a = raw[i * 16 + 14];
    const side = 32 << (a >> 6),
      x = (a & 63) * 32,
      y = raw[i * 16 + 15] * 32;
    assert.ok(y >= 160 && x + side <= width && y + side <= height);
    for (let v = 0; v < side; v += 32)
      for (let u = 0; u < side; u += 32) {
        const start = (y + v) * width + x + u;
        assert.ok(!occupied.has(start));
        occupied.add(start);
      }
    for (let v = 0; v < side; v++)
      for (let u = 0; u < side; u++, next++) {
        const q = ((y + v) * width + x + u) * 4;
        const r = +(u + 1 < side),
          down = v + 1 < side ? side : 0;
        if (
          data[q] !== raw[next] ||
          data[q + 1] !== raw[next + r] ||
          data[q + 2] !== raw[next + down] ||
          data[q + 3] !== raw[next + down + r]
        )
          assert.fail('PCF tile mismatch ' + i);
      }
  }
  assert.equal(next, raw.length);
});

test('truncated shadows and illegal addresses fail during load', () => {
  assert.throws(() => readLamps(raw.subarray(0, 19)), /lamp book/i);
  assert.throws(() => readLamps(raw.subarray(0, -1)), /light samples/i);
  const copy = raw.slice(0).map((a) => a);
  copy[31] = 0;
  assert.throws(() => readLamps(copy), /lamp tile/i);
});
