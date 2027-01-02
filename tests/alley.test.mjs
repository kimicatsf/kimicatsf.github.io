import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Circuit } from '../coast/core/ground.mjs';
import { unpack } from '../coast/world/parcels.mjs';
import { decodePlants } from '../coast/world/planting.mjs';
import { distance, dot } from '../tools/coast/scene/kit.mjs';
import { stock } from '../tools/coast/scene/press.mjs';
import { parcels } from '../tools/coast/scene/steiner.mjs';

const file = (name) => gunzipSync(readFileSync(new URL('../coast/media/' + name + '.bin', import.meta.url)));
const groups = await unpack(file('steiner'));
const road = new Circuit();
const walls = groups.find(({ name }) => name === 'Feather hunt').g.attributes;

test('the feather chase reads in driving order across the back of four real parcels', () => {
  const prints = ['scout', 'pounce', 'prize', 'cave'];
  const templates = parcels(road)
    .filter(({ s, side }) => side === 1 && s > 209 && s < 245)
    .reverse();
  assert.equal(templates.length, 4);
  assert.equal(walls.position.count, 16);
  const stations = [];
  for (const [index, key] of prints.entries()) {
    const { p } = templates[index],
      flat = key === 'cave';
    const style = 48 + Object.keys(stock).indexOf(key);
    assert.equal(style, 64 + index);
    const frame = p.pivot(flat ? 13.864 : 13.4, 0, 0, Math.PI);
    const corners = new Set();
    for (let i = 0; i < walls.position.count; i++) {
      if (Math.round(walls.surface.getX(i) * 255) !== style) continue;
      const u = walls.uv.getX(i),
        v = walls.uv.getY(i);
      corners.add(u + 2 * v);
      const pt = [walls.position.getX(i), walls.position.getY(i), walls.position.getZ(i)];
      const expected = flat
        ? frame.pos(-0.047, 4.56 + 4.76 * v, -2.38 + 4.76 * u)
        : frame.pos(-0.046, 3.42 + 5.68 * v, -1.293 + 5.68 * u);
      assert.ok(distance(pt, expected) < 0.002, key + ' drifts off the planks');
    }
    assert.deepEqual([...corners].sort(), [0, 1, 2, 3]);
    const [x, , z] = frame.pos(0, 0, flat ? 0 : 1.547);
    const at = road.project(x, z);
    assert.ok(at.d > 15 && at.d < 20 && at.s > 3930 && at.s < 3970);
    stations.push(at.s);
  }
  assert.deepEqual(
    [...stations].sort((a, b) => a - b),
    stations,
  );
});

test('each shade has a matching shadow map aimed down and into the wall', () => {
  const raw = file('lamps');
  const shades = groups.find(({ name }) => name === 'Gallery lamps').flags.repeat.poses;
  assert.equal(shades.length, 8);
  const matched = new Set();
  for (const p of shades) {
    const along = p.slice(0, 3);
    const lens = p.slice(9).map((x, i) => x - 1.021 * along[i] - 0.125 * p[3 + i]);
    let lamp = 0;
    for (let i = 1; i <= raw[2]; i++) {
      const k = 16 * i;
      const pos = [0, 2, 4].map((off) => raw.readUInt16BE(k + off) / 32 - 384);
      if (distance(pos, lens) > 0.028) continue;
      const aim = [(raw[k + 11] * 2) / 255 - 1, 0, (raw[k + 12] * 2) / 255 - 1];
      assert.ok(dot(aim, along) > 0.2 && dot(aim, along) < 0.24);
      assert.ok(raw[k + 6] / 4 >= 7);
      lamp = i;
    }
    assert.ok(lamp, 'unlit wall');
    matched.add(lamp);
  }
  assert.equal(matched.size, 8);
});

test('the open view of the first wall survives the final planting export', () => {
  const yard = decodePlants(file('planting')).filter((p) => p.x > 222 && p.x < 230 && p.z > 96 && p.z < 101);
  assert.equal(yard.length, 1);
  assert.equal(yard[0].species, 1);
  assert.ok(yard[0].height * 8.1 < 2.31);
});
