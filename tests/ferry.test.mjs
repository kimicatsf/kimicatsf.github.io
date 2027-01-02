import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { unpack } from '../coast/world/parcels.mjs';
import { Circuit } from '../coast/core/ground.mjs';
import { seats, staging } from '../coast/world/seats.mjs';
import { HALL } from '../tools/coast/scene/ferry.mjs';

const path = (name) => new URL('../coast/media/' + name, import.meta.url);
const road = new Circuit();

test('the Ferry Building and steps stay behind the catch fence', async () => {
  const bytes = readFileSync(path('ferry.bin'));
  assert.ok(bytes.length < 405000);
  const groups = await unpack(gunzipSync(bytes));
  const tower = groups.find(({ name }) => name === 'July 7').g;
  tower.computeBoundingBox();
  assert.ok(Math.abs(tower.boundingBox.max.y - HALL.y - 58.37) < 0.025);
  const f = {},
    centre = road.frame(HALL.s);
  let min = Infinity;
  for (const { name, g } of groups) {
    const { position: p } = g.attributes;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i);
      const hint = HALL.s + (x - centre.x) * centre.fx + (z - centre.z) * centre.fz;
      road.project(x, z, hint, f);
      assert.ok(f.d > f.right, name + ' at ' + f.s);
      min = Math.min(min, f.d - f.right);
    }
  }
  assert.ok(min > 2, 'closest point beyond rail ' + min);
});

test('both rows of windows use valid depth layers with clamped texture coordinates', async () => {
  const groups = await unpack(gunzipSync(readFileSync(path('ferry.bin'))));
  const rooms = readFileSync(path('rooms.webp'));
  assert.equal(rooms.toString('ascii', 8, 12), 'WEBP');
  assert.equal(rooms.toString('ascii', 12, 16), 'VP8X');
  assert.ok(rooms[20] & 16, 'room depth plane is missing');
  assert.equal(rooms.readUIntLE(24, 3) + 1, 1280);
  assert.equal(rooms.readUIntLE(27, 3) + 1, ((staging.length * 2 + seats.length) * 320) / 4);
  const layers = new Set(),
    rows = [0, 0];
  for (const { g } of groups) {
    const { surface, axisAO, uv, position } = g.attributes;
    for (let i = 0; i < surface.count; i++) {
      const layer = Math.round(surface.getX(i) * 255) - 24;
      if (layer < 0) continue;
      assert.ok(layer < 8);
      layers.add(layer);
      assert.ok(Math.abs(axisAO.getY(i) - 0.5) < 0.005);
      assert.ok(uv.getX(i) > 0 && uv.getX(i) < 1 && uv.getY(i) > 0 && uv.getY(i) < 1);
      rows[Number(position.getY(i) > HALL.y + 4.1)]++;
    }
  }
  assert.ok(rows.every((n) => n > 340));
  assert.ok(layers.size >= 7);
});

test('all sets furnish the interior in order and put their visitors on the matching furniture', () => {
  assert.equal(staging.length, 16);
  for (const depths of staging) {
    assert.equal(depths.length, 4);
    let low = 0;
    for (const depth of depths) {
      assert.ok(depth > low && depth < 5.2);
      low = depth;
    }
  }
  assert.equal(new Set(seats.map(([layer]) => layer)).size, 8);
  assert.equal(seats.length, 8);
  for (const [index, x, y, z, side] of seats) {
    const levels = staging[index],
      bay = levels[0] === 0.22;
    const top = bay ? 0.934 : index === 0 ? 1.24 : levels[2] > 3 ? 0.782 : 0.484;
    assert.ok(side > 1 && side < 1.3);
    assert.ok(Math.abs(x) + side * 0.5 < 2.4 && y - side * 0.5 > 0 && y + side * 0.5 < 5.2);
    assert.ok(Math.abs(y - levels[bay || index === 0 ? 1 : 2]) < 0.25, 'depth of seat ' + index);
    assert.ok(Math.abs(z - (76 * side) / 390 - top) < 1e-5, 'contact height for room ' + index);
  }
});
