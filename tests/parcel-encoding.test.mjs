import test from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { encodeTown } from '../tools/coast/scene/pack.mjs';
import { unpack } from '../coast/world/parcels.mjs';
import { staticGeometry } from '../coast/view/residency.mjs';
import * as T from '../coast/vendor/engine.mjs';

function building(name, base) {
  const p = [0, 1, -1, 65531, -1, 0, 8, -1, 1, 32776, 1, 0.25].map((n, i) => n + (i % 3 ? 0 : base));
  return {
    name,
    p,
    uv: [-16, 0, 18, -3, -15, 8188, 444, -2],
    flags: { to: 800 },
    indices: [0, 1, 2, 0, 2, 3],
    n: [1, 0, 0, 0, 1, 0, 0, 0, -1, 0, -1, 0],
    ink: Array.from({ length: 36 }, (_, i) => (179 * i + 77) & 255),
  };
}

test('district bytes round-trip positive, wrapped and half-range steps with per-corner color and AO', async () => {
  const batches = [building('Bay', -100), building('Sunset', 14)];
  const { data } = await encodeTown({ batches });
  const raw = gunzipSync(data);
  const result = await unpack(raw);
  assert.equal(result.length, batches.length);
  for (let i = 0; i < result.length; i++) {
    const { name, flags, g } = result[i],
      b = batches[i];
    assert.equal(name, b.name);
    assert.deepEqual(flags, b.flags);
    assert.deepEqual(Array.from(g.attributes.position.array), b.p);
    assert.deepEqual(Array.from(g.attributes.uv.array), b.uv);
    assert.deepEqual(Array.from(g.index.array), b.indices);
    const plane = g.attributes.axisAO.data;
    for (let j = 0; j < b.p.length / 3; j++) {
      const expected = b.n.slice(3 * j, 3 * j + 3).map((x) => Math.round(127.5 * (x + 1)));
      expected.push(b.ink[9 * j + 8], ...b.ink.slice(9 * j, 9 * j + 8));
      assert.deepEqual(Array.from(plane.array.subarray(12 * j, 12 * (j + 1))), expected);
    }
  }
  await assert.rejects(unpack(raw.subarray(0, raw.length - 8)), /Truncated/);
});

test('static buffer copies survive until first upload, with bounds retained for later cameras', async () => {
  const { data } = await encodeTown({ batches: [building('Pacific', -32), building('Mission', 0)] });
  const [{ g: fixed }, { g: dynamic }] = await unpack(gunzipSync(data));
  const mesh = new T.Mesh(fixed);
  const instances = new T.InstancedMesh(dynamic, new T.MeshBasicMaterial(), 2);
  staticGeometry([{ mesh }, { mesh: instances }]);
  const p = fixed.attributes.position,
    paint = fixed.attributes.finish.data;
  assert.equal(p.count, 4);
  assert.equal(p.array.length, 12);
  const before = fixed.boundingSphere.clone();
  p.onUploadCallback();
  assert.equal(p.array, null);
  assert.equal(p.count, 4);
  assert.equal(paint.array.length, 48);
  fixed.index.onUploadCallback();
  assert.equal(fixed.index.count, 6);
  assert.equal(fixed.index.array, null);
  paint.onUploadCallback();
  assert.equal(fixed.attributes.finish.data.array, null);
  assert.equal(fixed.attributes.uv.array.length, 8);
  assert.deepEqual(fixed.boundingSphere, before);
  assert.ok(fixed.boundingBox.containsPoint(before.center));
  dynamic.attributes.position.onUploadCallback();
  assert.equal(dynamic.attributes.position.array.length, 12);
});
