import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Circuit } from '../coast/core/ground.mjs';
import { defaults } from '../coast/core/options.mjs';
import { challenge } from '../coast/core/tape.mjs';
import { LESSONS } from '../coast/core/lessons.mjs';
import { Journal } from '../coast/saves.mjs';
import { Session } from '../coast/session.mjs';
import { atlas, elevation, medals } from '../coast/ui/atlas.mjs';
import { diagram } from '../coast/ui/map.mjs';
import { rate, timer } from '../coast/ui/kit.mjs';
import { ink } from '../coast/ui/vignettes.mjs';

const road = new Circuit();
const read = (file) => readFileSync(new URL('../' + file, import.meta.url));

test('the track overlay uses both original, unscaled paths from Kimi’s site', () => {
  const vehicle = read('assets/kimi-single-seater.svg').toString();
  const nose = vehicle.split('<g id="nose-graphics">')[1].split('</g>')[0];
  assert.equal(ink, nose.match(/<path [^>]+\/>/g).join(''));
  const { low, high, climb, n, line } = elevation(road);
  assert.ok(low > 8 && low < 10);
  assert.ok(high > 57 && high < 59);
  assert.ok(climb > 98 && climb < 180);
  assert.equal(line.split(' ').length, 2 * (n + 1));
  assert.equal(line.split(' ')[1], line.split(' ').at(-1));
});

test('each guide displays the same length and gold time as the session at the beam', async () => {
  const target = await challenge(road, gunzipSync(read('coast/media/kiki.bin')));
  const g = {
    p: { ...defaults },
    scene: 'course',
    map: diagram(road),
    road,
    journal: new Journal(null),
    school: target,
  };
  const overview = atlas(g);
  assert.equal(overview.match(/data-run=/g).length, 9);
  assert.ok(overview.includes(ink));
  g.scene = 'nine';
  for (const { id } of LESSONS) {
    const game = new Session(road, { mode: 'nine', lesson: id, target });
    const { leg } = game.race;
    g.p.lesson = id;
    g.p.imperial = false;
    const page = atlas(g);
    assert.ok(page.includes(leg.name));
    assert.ok(page.includes(timer(game.target.duration, true)));
    assert.ok(page.includes(Math.round(leg.length) + ' m'));
    assert.ok(page.includes(g.map.trace(leg.from, leg.from + leg.length)));
    if (id) {
      while (!game.race.live) game.tick({});
      const speed = game.race.player.speed;
      const entry = game.target.trace.at(0).speed;
      assert.ok(Math.abs(speed - entry) < 0.09);
      assert.ok(page.includes(rate(entry, false) + ' km/h'));
    } else assert.ok(page.includes('Standing start'));
  }
  assert.ok(!medals(null, 0, 0).includes('00.000'));
});
