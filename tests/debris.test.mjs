import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flight, launch, shingle, GravelSpray } from '../coast/view/shingle.mjs';
import { Circuit } from '../coast/core/ground.mjs';
import { randomStream } from '../coast/core/math.mjs';
import { place, makeCar } from '../coast/core/rig.mjs';
import { step } from '../coast/core/step.mjs';

const road = new Circuit();
test('a stone flies under gravity and drag, then loses energy on each graded or banked landing', () => {
  const r = randomStream(3493),
    p = shingle(),
    q = {},
    o = {},
    ground = {};
  p.limit = 1.41;
  p.radius = 0.014;
  p.drag = 0.4;
  p.hot = false;
  let rebounds = 0;
  for (let i = 0; i < 1200; i++) {
    const s = road.gravel + (road.length - road.gravel) * r(),
      d = (r() - 0.5) * 13.6;
    road.normal(road.at(s, d, q));
    const a = p.arcs[0],
      u = (r() - 0.5) * 14,
      v = (r() - 0.5) * 8;
    a.x = q.px;
    a.y = q.h + 0.024;
    a.z = q.pz;
    a.vx = u;
    a.vz = v;
    a.vy = 0.42 + 4.32 * r() - (q.nx * u + q.nz * v) / q.ny;
    launch(p, road, q, 0.44);
    assert.ok(p.duration <= p.limit + 1e-8);
    for (let k = 0; k < p.count; k++) {
      const b = p.arcs[k],
        t = b.end - b.start;
      assert.ok(t > 0);
      flight(o, b, t * 0.5);
      road.contact(o.x, o.z, b.s, ground);
      if (Math.abs(ground.d) < 7) assert.ok(o.y > ground.h - 0.003);
      assert.ok(Math.abs(o.vx) < Math.abs(b.vx));
      assert.ok(o.vy < b.vy);
      if (k + 1 === p.count) continue;
      rebounds++;
      flight(o, b, t);
      const next = p.arcs[k + 1];
      assert.ok(Math.abs(o.y - next.y) < 0.002);
      assert.ok(Math.abs(o.x - next.x) < 1e-11);
      assert.ok(Math.abs(o.z - next.z) < 1e-11);
      const speed = (a) => Math.hypot(a.vx, a.vy, a.vz);
      assert.ok(speed(next) < 0.63 * speed(o));
    }
  }
  assert.ok(rebounds > 1800);
});

test('a loaded wheel throws loose gravel. The same dry asphalt run throws no stones', () => {
  const run = (s) => {
    const spray = new GravelSpray(road),
      c = place(makeCar(), road, s, 0, 26);
    let count = 0;
    for (let i = 1; i < 40; i++) {
      step([c], road, [{}]);
      spray.step({ pack: [c], ticks: i });
      spray.sample((i - 0.2) / 120, (_q, p) => {
        assert.equal(p.hot, false);
        count++;
      });
    }
    spray.reset();
    assert.equal(spray.length, 0);
    return count;
  };
  assert.equal(run(925), 0);
  assert.ok(run(3260) > 300);
});

test('only a hard strike or a scrape can throw sparks. Tire stacks and timber do not spark', () => {
  const run = (s, side, scrape, hit) => {
    const c = place(makeCar(), road, s, 0, 24);
    c.hitX = c.x;
    c.hitZ = c.z;
    c.wallHit = side;
    c.scrape = scrape;
    c.hit = hit;
    const spray = new GravelSpray(road);
    spray.step({ pack: [c], ticks: 4 });
    return spray.particles.filter((p) => p.hot).length;
  };
  assert.equal(run(1470, -1, 40, 12), 0);
  assert.equal(run(3350, -1, 20, 9), 0);
  assert.equal(run(973, -1, 0, 1), 0);
  assert.ok(run(973, -1, 40, 6) > 1);
});
