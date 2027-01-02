import assert from 'node:assert/strict';
import test from 'node:test';
import { Album, directions, nextStop, sights, printable, maxBytes } from '../coast/core/sights.mjs';
import { PerspectiveCamera, Vector3 } from '../coast/vendor/engine.mjs';
import { framing, sightLine } from '../coast/view/scout.mjs';

const road = { length: 4113 };
const stub = 'data:image/jpeg;base64,/9j/' + 'a'.repeat(147) + '/9k=';
test('Photo rally uses the short way past the seam and accounts for an overshoot', () => {
  assert.equal(directions(road, 4110, 6).metres, 213);
  for (const [i, site] of sights.entries()) {
    assert.ok(directions(road, site.s - site.before, i).here);
    assert.ok(directions(road, site.s + site.after, i).here);
    const ahead = directions(road, site.s - site.before - 1, i);
    assert.deepEqual([ahead.here, ahead.missed, ahead.metres], [false, false, 1 + site.before]);
    const behind = directions(road, site.s + site.after + 1, i);
    assert.deepEqual([behind.here, behind.missed, behind.metres], [false, true, site.after + 1]);
    assert.ok(!directions(road, site.s + site.after + 100, i).missed);
  }
});

test('The album saves only the captured slots, skips finished stops and wraps around', () => {
  const memory = new Map(),
    storage = { getItem: (k) => memory.get(k), setItem: (k, v) => memory.set(k, v) };
  const first = new Album(storage);
  first.follow(5);
  assert.equal(first.selected, 5);
  for (const i of [5, 6, 0, 1, 3, 4]) assert.ok(first.commit(i, stub));
  assert.equal(nextStop(first.photos, 4), 2);
  assert.equal(nextStop(first.photos, 2), 2);
  const later = new Album(storage);
  assert.equal(later.selected, 2);
  assert.ok(!later.active);
  later.commit(2, stub);
  assert.ok(later.full);
  later.follow(nextStop(later.photos, 2));
  assert.ok(!later.active);
  assert.equal(memory.size, 7);
});
test('A blocked location or full storage keeps photos in memory and flags the temporary visit', () => {
  const block = () => {
    throw Error('blocked');
  };
  for (const area of [null, { getItem: block, setItem: block }, { getItem: () => null, setItem: block }]) {
    const album = new Album(area);
    assert.ok(album.commit(0, stub));
    assert.equal(album.count, 1);
    assert.ok(!album.local);
  }
});
test('Reject non-JPEG URLs and unsafe values before placing a thumbnail in the contact sheet', () => {
  assert.ok(printable(stub));
  for (const value of [
    null,
    71,
    '',
    stub + '\n',
    stub + '" onerror="alert(0)',
    stub.replace('jpeg', 'svg+xml'),
    stub.slice(0, 41),
    stub + 'a'.repeat(maxBytes),
  ]) {
    assert.equal(printable(value), false);
    const album = new Album({ getItem: () => value });
    assert.equal(album.count, 0);
    assert.equal(album.commit(2, value), false);
    assert.equal(album.count, 0);
  }
});
test('A valid photograph needs actual framing, enough visible samples and the right time of day', () => {
  const camera = new PerspectiveCamera((2 * Math.atan(12 / 50) * 180) / Math.PI, 1.5, 0.32, 2100);
  camera.position.set(0, 0, 0);
  camera.lookAt(new Vector3(0, 0, -12));
  camera.updateMatrixWorld(true);
  const mark = { p: [0, 0, -12], depth: 0.6, w: 4, h: 2 };
  const photo = { mark, site: { id: 'eyes' }, mm: 50 };
  assert.equal(framing(photo, camera, 'day'), 'light');
  assert.equal(framing(photo, camera, 'dusk'), 'check');
  assert.equal(framing({ ...photo, mm: 18 }, camera, 'dusk'), 'near');
  assert.equal(framing({ ...photo, mm: 149 }, camera, 'dusk'), 'wide');
  assert.equal(framing({ ...photo, site: { id: 'gate' } }, camera, 'fog'), 'fog');
  assert.ok(sightLine(photo, camera, { read: () => 12 }).clear);
  let n = 0;
  const obscured = sightLine(photo, camera, { read: () => (++n <= 2 ? 12 : 5) });
  assert.equal(obscured.hits, 2);
  assert.equal(obscured.clear, false);
  mark.p[2] = 12;
  assert.equal(framing(photo, camera, 'dusk'), 'aim');
});
