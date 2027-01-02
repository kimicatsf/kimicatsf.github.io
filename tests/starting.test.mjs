import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { pavement, garageLots } from '../tools/coast/scene/serviceSite.mjs';
import { decodeTerrain } from '../coast/world/height.mjs';
import { Circuit } from '../coast/core/ground.mjs';
import { Race } from '../coast/core/race.mjs';
import { PerspectiveCamera, Vector3 } from '../coast/vendor/engine.mjs';
import { Lens, SEATS } from '../coast/view/camera.mjs';
import { unpack } from '../coast/world/parcels.mjs';
const road = new Circuit();
const district = async (file) =>
  unpack(gunzipSync(readFileSync(new URL('../coast/media/' + file + '.bin', import.meta.url))));

test('two full lenses per signal in sequence, both rows visible in all starting views', async () => {
  const [gate] = await district('grid');
  const { surface, position } = gate.g.attributes;
  const samples = Array.from({ length: 5 }, () => []);
  const from = road.start + 23.5;
  let low = 100;
  for (let i = 0; i < position.count; i++) {
    const code = Math.round(surface.getX(i) * 255);
    const p = new Vector3().fromBufferAttribute(position, i);
    const f = road.project(p.x, p.z, from);
    const height = p.y - road.surface(f, f.d);
    if (f.d >= -f.left - 0.234 && f.d <= f.right + 0.234) low = Math.min(height, low);
    if (code < 11 || code > 15) continue;
    samples[code - 11].push(p);
    const group = code - 13;
    assert.ok(Math.abs(f.d - 0.895 * group) < 0.28);
    assert.ok(Math.abs(f.s - from + 1.86) < 0.044);
    assert.ok(height > 5.18 && height < 6.5);
    assert.ok(surface.getW(i) > 0.5);
  }
  assert.ok(low > 4.92 && low < 5.26, String(low));
  assert.deepEqual(
    samples.map((t) => t.length),
    [56, 56, 56, 56, 56],
  );
  for (const aspect of [390 / 844, 1, 16 / 9, 21 / 9]) {
    const stage = { camera: new PerspectiveCamera(45, aspect, 0.01, 3000), film: { cut: true } };
    const lens = new Lens(stage, road);
    for (const mode of ['trial', 'sprint', 'prix']) {
      const race = new Race(road, { mode });
      for (const seat of SEATS) {
        lens.drive(race.player, seat, race.time, 0);
        for (const point of samples.flat()) {
          const { x, y, z } = point.clone().project(stage.camera);
          assert.ok(
            Math.abs(x) < 0.576 && y < 0.781 && y > 0.065 && z > 0 && z < 1,
            [seat, mode, aspect, x, y, z].join(' '),
          );
        }
      }
    }
  }
});

import { visit } from './parcel.mjs';
import { Scoreboard } from '../coast/world/board.mjs';

test('the scoring tower follows reordering, lap changes, rewinding and shorter grids', () => {
  const race = new Race(road, { mode: 'prix' });
  const board = new Scoreboard();
  const pixels = () => board.texture.image.data.slice();
  const update = () => board.sync(race.order);
  update();
  const v = board.texture.version;
  const a = pixels();
  assert.ok(a.some((x) => x));
  update();
  assert.equal(v, board.texture.version);
  const c = race.order.pop();
  race.order.unshift(c);
  update();
  const b = pixels();
  assert.notDeepEqual(a, b);
  // No. 77 is now at the top. Its seafoam dots move as a pair.
  const count = (data, row) =>
    data.filter((x, i) => i % 4 === 0 && x === 112 && Math.floor(i / 4 / 32 / 10) === row).length;
  assert.ok(count(a, 0) > 0);
  assert.equal(count(a, 6), 0);
  assert.equal(count(a, 0), count(b, 6));
  assert.equal(count(b, 0), 0);
  c.lap = 2;
  update();
  const next = pixels();
  assert.notDeepEqual(next, b);
  assert.deepEqual(next.slice(0, 70 * 32 * 4), b.slice(0, 70 * 32 * 4));
  c.lap = 1;
  race.order.push(race.order.shift());
  update();
  assert.deepEqual(a, pixels());
  board.sync(new Race(road, { mode: 'trial' }).order);
  assert.ok(
    !pixels()
      .slice(0, 60 * 32 * 4)
      .some((v) => v),
  );
});

test('the live panels, garage slip lane and tool carts stay past the pit wall', async () => {
  let lowest = 1e3,
    led = 0;
  const f = {};
  visit([...(await district('paddock')), ...(await district('scoring'))], (p, name, g, i) => {
    road.project(p.x, p.z, road.start, f);
    const gap = f.d - f.right;
    if (Math.round(g.attributes.surface.getX(i) * 255) === 16) led++;
    if (gap < lowest) lowest = gap;
    assert.ok(gap > 0.35, [name, gap, f.s].join(' '));
  });
  assert.equal(led, 8);
  assert.ok(lowest < 0.451);
});

test('both stepped stands and the roof stay outside the fence on the curve', async () => {
  let near = Infinity;
  const f = {};
  const groups = await district('stands');
  visit(groups, (p, name) => {
    road.project(p.x, p.z, 833, f);
    const gap = -f.d - f.left;
    near = Math.min(near, gap);
    assert.ok(gap > 2, [name, gap].join(' '));
  });
  assert.equal(groups.find((x) => x.name === 'Moulded seats').flags.repeat.poses.length, 8);
  assert.ok(near < 2.6);
});

test('service vehicles, mobile broadcast kit and their supports stay on the protected side of the rail', async () => {
  const groups = await district('transport');
  const f = {};
  const lots = new Set();
  visit(groups, (p, name) => {
    road.project(p.x, p.z, p.x > 819 ? 966 : 756, f);
    const gap = f.d < 0 ? -f.d - f.left : f.d - f.right;
    assert.ok(gap > 2.95, [name, gap, f.s, f.d].join(' '));
    lots.add(f.d < 0 ? 'television' : f.s < 830 ? 'teams' : 'course service');
  });
  assert.equal(lots.size, 3);
  assert.equal(groups.find((x) => x.name === 'Stacker trailers').flags.repeat.poses.length, 3);
});

test('every service deck cuts into its bank and clears the full graded surface', () => {
  const ground = decodeTerrain(
    gunzipSync(readFileSync(new URL('../coast/media/headlands.bin', import.meta.url))),
  );
  for (const [name, f] of Object.entries(garageLots(road))) {
    const [c, w, l] = pavement[name];
    for (let i = 0; i <= 70; i++)
      for (let j = 0; j <= 90; j++) {
        const [x, y, z] = f.pos(c + w * (i / 70 - 0.5), 0, l * (j / 90 - 0.5));
        const delta = y - ground.at(x, z);
        assert.ok(delta > 0.12 && delta < 1.05, [name, i, j, delta].join(' '));
      }
  }
});
test('all six terraces stay beyond the racing barriers, including both stair flights', async () => {
  const groups = await district('presidio');
  const f = {};
  let nearest = 1e3;
  visit(groups, (p, name) => {
    road.project(p.x, p.z, Math.max(689, p.x + 85), f);
    const gap = f.d - f.right;
    if (gap < nearest) nearest = gap;
    assert.ok(gap > 2.99, [name, gap, f.s].join(' '));
  });
  assert.ok(nearest < 6);
  assert.equal(groups.find((row) => row.name === 'Company quarters').flags.repeat.poses.length, 6);
});
