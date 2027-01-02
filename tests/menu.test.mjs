import { test } from 'node:test';
import assert from 'node:assert/strict';
import { preferences, setup, advance, defaults, cycles, WEATHER } from '../coast/core/options.mjs';
import { conditions } from '../coast/view/weather.mjs';
import { Circuit } from '../coast/core/ground.mjs';
import { course, LESSONS } from '../coast/core/lessons.mjs';
import { lidPosition, eyelids } from '../coast/ui/sill.mjs';
import { nearest } from '../coast/ui/nav.mjs';
import { diagram } from '../coast/ui/map.mjs';
import { timer, distance, rate, safe } from '../coast/ui/kit.mjs';

test('game preferences accept only enumerated choices and bounded faders', () => {
  const p = preferences(
    {
      level: 77,
      steering: 'off',
      muted: 'true',
      volume: 1.2,
      ambient: 0.1,
      tc: false,
      quality: 'lite',
      lesson: 7,
      auto: false,
      engine: Infinity,
      bad: 1,
    },
    true,
  );
  assert.deepEqual(p, {
    ...defaults,
    reduced: true,
    ambient: 0.1,
    tc: false,
    quality: 'lite',
    lesson: 7,
    auto: false,
  });
  assert.deepEqual(preferences(null), defaults);
  const run = setup('nine', p, 3);
  assert.equal(run.scheme, 3);
  assert.equal(run.lesson, 7);
  assert.equal(run.braking, false);
  assert.deepEqual(run.aids, { tc: false, abs: true, esc: true, auto: false });
  run.aids.auto = true;
  assert.equal(p.auto, false);
  assert.deepEqual(new Set(WEATHER), new Set(Object.keys(conditions)));
  for (const [name, list] of Object.entries(cycles)) {
    assert.ok(list.includes(defaults[name]));
    assert.equal(advance(list, list[0], -1), list.at(-1));
    assert.equal(advance(list, list.at(-1)), list[0]);
  }
});

test('the shape on the title screen uses the actual material change and closes at station zero', () => {
  const road = new Circuit(),
    map = diagram(road);
  assert.ok(map.asphalt.startsWith('M13 34 '));
  assert.ok(map.dirt.endsWith(' 13 34'));
  assert.deepEqual(map.dirt.slice(1).split(' ').slice(0, 2), map.asphalt.split(' ').slice(-2));
  for (const { id } of LESSONS) {
    const part = course(road, id);
    const d = map.trace(part.from, part.from + part.length);
    assert.equal(map.plot(part).includes(d), true);
    assert.ok(
      d.endsWith(
        map
          .point(part.to)
          .map((x) => Math.round(x * 10) / 10)
          .join(' '),
      ),
    );
  }
});

test('the closest focus candidate lies in the requested direction, including wrapped layouts', () => {
  const src = { left: 20, top: 40, width: 300, height: 78 };
  const pair = [
    ['left', { left: 20, top: 134, width: 142, height: 44 }],
    ['right', { left: 178, top: 134, width: 142, height: 44 }],
  ];
  const boxes = [
    ['logo', { left: 20, top: 0, width: 127, height: 26 }],
    ['start', src],
    ...pair,
    ['far', { left: 20, top: 253, width: 75, height: 44 }],
  ];
  assert.equal(nearest(src, 'up', boxes), 'logo');
  assert.equal(nearest(src, 'down', boxes), 'left');
  assert.equal(nearest({ ...src, left: 20.125 }, 'down', boxes), 'left');
  assert.equal(nearest({ ...src, left: 22 }, 'down', boxes), 'right');
  assert.equal(nearest(pair[0][1], 'right', boxes), 'right');
  assert.equal(nearest(pair[1][1], 'left', boxes), 'left');
  assert.equal(nearest(pair[1][1], 'up', boxes), 'start');
  assert.equal(nearest(pair[1][1], 'right', boxes), null);
});
test('timing and distances round at display precision across a full minute', () => {
  assert.equal(timer(59.99951), '1:00.000');
  assert.equal(timer(20.9031, true), '20.903');
  assert.equal(timer(Infinity), '—');
  assert.equal(timer(null), '—');
  assert.equal(rate(100 / 3.6, true), 62);
  assert.equal(distance(1609.344, true), '1.00 mi');
  assert.equal(safe('<em>"&"</em>'), '&lt;em&gt;&quot;&amp;&quot;&lt;/em&gt;');
});

test('Kimi’s eyelids close on one curve and the original drawing returns after the purr', () => {
  assert.equal(lidPosition(-1), 0);
  assert.equal(lidPosition(0), 0);
  assert.equal(lidPosition(256), 1);
  assert.equal(lidPosition(561), 1);
  assert.equal(lidPosition(990), 0);
  for (let i = 0; i <= 990; i++) {
    const t = lidPosition(i);
    assert.ok(t >= 0 && t <= 1);
    if (i > 0 && i < 256) assert.ok(t > lidPosition(i - 1));
    if (i > 561) assert.ok(t < lidPosition(i - 1));
    const all = eyelids(t).match(/[\d.]+ [\d.]+/g);
    assert.equal(all.length, 13);
    assert.equal(all[0], all[12]);
    if (t === 1) assert.deepEqual(all.slice(0, 6), all.slice(7).reverse());
  }
});
