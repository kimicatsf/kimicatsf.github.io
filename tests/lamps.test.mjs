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
  assert.equal(raw[2], 205 + 8 + 12); // Original lights, mural shades and veranda fixtures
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

import { incidentAt, interiorUniforms } from '../coast/view/cabinLight.mjs';
import { Circuit } from '../coast/core/ground.mjs';
import { Matrix4, Vector3 } from '../coast/vendor/engine.mjs';

test('dashboard lights follow the body through the floodlit grid and switch off outside the city', () => {
  const u = {
    ...interiorUniforms(),
    skyLight: { value: new Vector3(0, 1, 0) },
    lampBook: { value: readLamps(raw) },
  };
  const road = new Circuit();
  let peak = 0,
    count = 0,
    lit = 0;
  const sample = (s) => {
    const f = road.frame(s);
    const m = new Matrix4().makeRotationY(Math.atan2(-f.fx, -f.fz)).setPosition(f.x, f.y, f.z);
    incidentAt(u, m);
    if (u.litSources.value === 0) return 0;
    const origin = new Vector3(0, 0.701, -0.413).applyMatrix4(m).applyMatrix4(u.toCabin.value);
    assert.ok(origin.distanceTo(new Vector3(0, 0.701, -0.413)) < 0.0001);
    let power = Infinity;
    for (let k = 0; k < u.litSources.value; k++) {
      const l = u.lightTint.value[k];
      assert.ok(l.w <= power && l.w > 0);
      assert.ok(Math.abs(new Vector3().copy(u.incident.value[k]).length() - 1) < 0.000001);
      power = l.w;
    }
    peak = Math.max(peak, u.lightTint.value[0].w);
    count = Math.max(count, u.litSources.value);
    return u.litSources.value;
  };
  for (let s = 760; s <= 912; s++) if (sample(s)) lit++;
  assert.ok(lit > 117 && peak > 1 && count <= 5);
  assert.ok(sample(840) > 0);
  assert.equal(sample(3833), 0);
  u.skyLight.value.y = 0;
  assert.equal(sample(840), 0);
});
