import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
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
