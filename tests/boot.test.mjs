import { test } from 'node:test';
import assert from 'node:assert/strict';
import { finish, assemble, budget } from '../coast/view/build.mjs';
import { Circuit } from '../coast/core/ground.mjs';
import { Line, pace } from '../coast/core/line.mjs';
import { pavement, layRoad } from '../coast/view/asphalt.mjs';
import { deposit, shoulders } from '../coast/world/chips.mjs';
import { Ruts } from '../coast/view/loam.mjs';

test('the browser gets time for input between scheduled groups of work', async () => {
  const hits = [];
  let t = 3;
  const breathe = budget(
    12,
    () => t,
    async () => {
      hits.push(t);
      t += 10;
    },
  );
  function* slices() {
    for (let i = 0; i < 11; i++) {
      t += 5;
      yield;
    }
    return t;
  }
  const result = await assemble(slices(), breathe);
  assert.deepEqual(hits, [18, 43, 68]);
  assert.equal(result, 88);
  assert.equal(finish(slices()), 143);
  assert.equal(await assemble(slices()), 198);
  function* invalid() {
    yield;
    throw Error('damaged surface');
  }
  await assert.rejects(assemble(invalid(), breathe), /damaged surface/);
});
test('scheduling the road never changes mesh vertices, normals, wear, loose gravel or plants', async () => {
  const road = new Circuit(),
    profile = pace(new Line(road));
  let pauses = 0;
  const breathe = async () => {
    pauses++;
    await Promise.resolve();
  };
  const first = pavement(road, profile);
  const next = await assemble(layRoad(road, profile), breathe);
  assert.equal(pauses, first.length);
  first.forEach((g, k) => {
    assert.deepEqual(g.index.array, next[k].index.array);
    for (const [key, attr] of Object.entries(g.attributes))
      assert.deepEqual(attr.array, next[k].attributes[key].array);
  });
  const a = new Ruts(road),
    b = new Ruts(road);
  const apron = shoulders(road, a);
  const alternate = await assemble(deposit(road, b), breathe);
  assert.ok(pauses > 100);
  assert.deepEqual(apron, alternate);
  assert.deepEqual(a.cover.image.data, b.cover.image.data);
});
