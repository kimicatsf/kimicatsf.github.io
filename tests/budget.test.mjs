import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { plate, COMPACT } from '../coast/view/residency.mjs';
import { ContactPrint } from '../coast/world/shade.mjs';

const load = (name) => readFileSync(new URL('../coast/media/' + name, import.meta.url));
function size(bytes) {
  const head = bytes.toString('ascii', 12, 16);
  if (head === 'VP8X') return [1 + bytes.readUIntLE(24, 3), 1 + bytes.readUIntLE(27, 3)];
  if (head === 'VP8L') {
    const n = bytes.readUInt32LE(21);
    return [(n & 16383) + 1, ((n >>> 14) & 16383) + 1];
  }
  assert.equal(head, 'VP8 ');
  return [bytes.readUInt16LE(26) & 16383, bytes.readUInt16LE(28) & 16383];
}

test('lower bandwidth artwork retains every cell and keeps the driver controls sharp', () => {
  let orig = 0,
    small = 0;
  for (const n of COMPACT) {
    const file = n + '.webp',
      a = load(plate(file, false)),
      b = load(plate(file, true));
    assert.deepEqual(
      size(a),
      size(b).map((x) => x * 2),
      file,
    );
    orig += a.length;
    small += b.length;
  }
  assert.ok(small < orig * 0.4);
  assert.equal(plate('controls.webp', true), 'controls.webp');
  assert.equal(plate('corona.webp', true), 'corona.webp');
});
test('the reduced ground atlas filters all four samples after plant placement', () => {
  const g = new ContactPrint();
  g.oval(0, 128, 7, 0.96);
  const { data, width } = g;
  const x = 307,
    y = 294;
  const v = (u, w) => data[u * 2 + w * 2 * width];
  const correct = Math.round((v(x, y) + v(x + 0.5, y) + v(x, y + 0.5) + v(x + 0.5, y + 0.5)) / 4);
  assert.ok(correct > 0);
  g.compact();
  assert.equal(g.width, width / 2);
  assert.equal(g.texture.image.data.length, data.length / 4);
  assert.equal(g.texture.image.data[x + y * g.width], correct);
  assert.equal(g.sample(0, 128), correct / 255);
  g.compact();
  assert.equal(g.width, width / 2);
});
