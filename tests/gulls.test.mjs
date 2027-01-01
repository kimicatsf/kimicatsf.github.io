import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { SEQUENCES } from '../tools/coast/scene/signals.mjs';
import { Circuit } from '../coast/core/ground.mjs';
import { Race } from '../coast/core/race.mjs';
import { Tape } from '../coast/core/tape.mjs';
import { place } from '../coast/core/rig.mjs';
import { disturb, roosts } from '../coast/core/roosts.mjs';
import { decodeTerrain } from '../coast/world/height.mjs';
import { boundary, edge, railHeight } from '../coast/world/kerbside.mjs';
import { departure, glide, watch, ledges } from '../coast/world/gulls.mjs';
import { plumage } from '../coast/world/plumage.mjs';

const road = new Circuit();
const terrain = decodeTerrain(
  gunzipSync(readFileSync(new URL('../coast/media/headlands.bin', import.meta.url))),
);

test('approaching competitors, but no ghost or distant car, disturb a roost once per race', () => {
  const flight = [Infinity, Infinity];
  const s = roosts[0][0] - 37;
  const car = { frame: { s }, speed: 39, ghost: true };
  disturb(flight, [car], 1);
  car.ghost = false;
  car.speed = 6;
  disturb(flight, [car], 2);
  assert.equal(flight[0], Infinity);
  car.speed = 38;
  disturb(flight, [{ frame: { s: 91 }, speed: 22 }, car], 4);
  disturb(flight, [car], 9);
  assert.deepEqual(flight, [4, Infinity]);
  const r = new Race(road, { mode: 'free' });
  place(r.player, road, roosts[1][0] - 23.56, 0);
  r.you.replace(r.player.frame.s);
  const tape = new Tape(r);
  for (let i = 0; i < 767; i++) tape.advance(r, { throttle: 0.619 });
  const first = r.flights[1];
  assert.ok(first > 0 && first < 3);
  const replay = tape.player();
  for (const idx of [758, 0, 330, 390, 12, 0, 760]) {
    const trial = replay.seek(idx);
    assert.equal(trial.flights[1], idx / 120 < first ? Infinity : first);
    assert.equal(trial.flights[0], Infinity);
  }
});
test('the folded and extended wings share one rig at all three distances', () => {
  let prev = 1e6;
  for (const i of [0, 1, 2]) {
    const g = plumage(i),
      a = g.attributes;
    g.computeBoundingBox();
    assert.ok(Math.abs(g.boundingBox.max.z - 0.72) < 1e-6);
    assert.equal(a.position.count, a.folded.count);
    assert.equal(a.plume.count, a.normal.count);
    for (const field of Object.values(a)) assert.ok(field.array.every(Number.isFinite));
    for (let k = 0; k < a.position.count; k++) assert.ok(Math.abs(a.folded.getZ(k)) < 0.14);
    assert.ok(g.index.count < prev);
    prev = g.index.count;
  }
});
test('the takeoffs clear the shoulder, one another and the outside chevrons', () => {
  const flock = ledges(road);
  const boards = SEQUENCES.flatMap(([dir, out, stations]) =>
    stations.map((s) => edge(road, s, -dir).at(out, railHeight(boundary(s, -dir)) + 0.943)),
  );
  for (const b of flock) {
    assert.ok(
      Math.abs(b.home[1] - 0.205 * b.scale - edge(road, b.s, -1).y - railHeight(boundary(b.s, -1))) < 0.03,
    );
    departure(b, 5.44, 2);
    const first = structuredClone(b);
    departure(b, 8, 2);
    departure(b, 5.44, 2);
    assert.deepEqual(b, first);
  }
  for (let t = -0.2; t < 60; t += t < 5 ? 0.016 : 0.164) {
    for (const [i, b] of flock.entries()) {
      assert.ok(departure(b, t, 0));
      const { x, y, z } = b;
      assert.ok(y - terrain.at(x, z) > 1);
      for (const [a, h, c] of boards) assert.ok(Math.hypot(x - a, y - h, z - c) > 2.45);
      for (let j = 0; j < i; j++)
        assert.ok(Math.hypot(x - flock[j].x, y - flock[j].y, z - flock[j].z) > 1.54);
    }
  }
});
test('circling birds lean into the bank on separate paths above the cliffs', () => {
  const gulls = watch();
  for (let t = -4; t < 368; t += 0.416)
    for (const [i, p] of gulls.entries()) {
      glide(p, t);
      assert.ok(p.y > terrain.at(p.x, p.z) + 5.48);
      assert.ok(p.bank * p.spin < 0);
      for (let j = 0; j < i; j++) {
        const other = gulls[j];
        assert.ok(Math.hypot(p.x - other.x, p.z - other.z) > 3.98);
      }
    }
});
