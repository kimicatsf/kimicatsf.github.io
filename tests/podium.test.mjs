import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Lens } from '../coast/view/camera.mjs';
import { PerspectiveCamera } from '../coast/vendor/engine.mjs';
import { Circuit } from '../coast/core/ground.mjs';
import { projected } from '../coast/view/framing.mjs';
import { delta } from '../coast/core/math.mjs';
import { place, makeCar } from '../coast/core/rig.mjs';
import { Session } from '../coast/session.mjs';
import { Standings } from '../coast/core/standings.mjs';
import { FinishPhoto, spot, clearance } from '../coast/view/finish.mjs';
import { LESSONS } from '../coast/core/lessons.mjs';
import { Journal } from '../coast/saves.mjs';
import { finish, headline } from '../coast/ui/podium.mjs';

const road = new Circuit();
const rig = (a) =>
  new Lens({ camera: new PerspectiveCamera(51, a, 0.1, 3000), film: { cut: true }, conditions: 'fog' }, road);

test('a finish stand can look over a barrier-free part of each run even at a sharp angle', () => {
  for (const leg of LESSONS)
    for (const d of [-6.65, 0, 6.65])
      for (const yaw of [-2.8, -0.43, 0, 0.685, 1.82]) {
        const car = place(makeCar(), road, leg.to, d, 0, yaw);
        const pack = [car];
        const p = spot(road, pack, leg.id);
        for (const x of [-1, -0.79, -0.25, 0, 0.21, 0.55, 1]) {
          const gap = clearance(road, pack, p.angle + x * p.travel, p.reach, p.high);
          assert.ok(gap > 0.22, [leg.id, d, yaw, gap].join(' '));
        }
      }
});

test('the photo freezes on the beam and rivals finish in a separate world, with real gaps', () => {
  const live = new Session(road, { mode: 'sprint', level: 0, seed: 77 });
  const r = live.race;
  assert.throws(() => new Standings(live));
  const driver = r.drivers[0];
  driver.grid = r.player.frame.d;
  for (let i = 0; i < 22500 && !r.finished; i++) {
    live.tape.advance(r, r.live ? driver.run(r.player, r.pack) : { throttle: 1 });
    live.log.tick(r);
  }
  assert.ok(r.finished);
  const report = new Journal(null).finish(live);
  assert.equal(report.rank, 1);
  for (let i = 0; i < 222; i++) live.tick({});
  const n = live.tape.count;
  const liveCar = structuredClone(r.player);
  const photo = new FinishPhoto(live);
  photo.expose();
  const pack = photo.session.sample(photo.alpha);
  assert.ok(Math.abs(delta(road.start, pack[0].frame.s, road.length)) < 0.001);
  assert.ok(Math.abs(photo.session.seconds - report.time) < 1e-8);
  for (const a of [0.48, 0.86, 1.1, 1.45, 1.78, 2.39]) {
    const lens = rig(a);
    const stack = a <= 1.06;
    for (let t = 0; t <= 30; t += 1.9) {
      photo.seconds = t;
      const k = photo.frame(lens, pack, t, 1 / 30, { stack });
      assert.ok(k.external && k.hideGhost && k.plane > 0);
      const v = projected(lens, pack[0]);
      assert.ok(v.x - v.width / 2 > (stack ? 0.06 : 0.396));
      assert.ok(v.x + v.width / 2 < 0.99 && v.y - v.height / 2 > 0.073);
      assert.ok(v.y + v.height / 2 < (stack ? 0.357 : 0.756));
    }
  }
  const table = new Standings(live);
  const start = table.rows();
  assert.ok(table.pending && start.at(-1).remaining > 0);
  assert.equal(start.at(-1).gap, null);
  let k = 0,
    clock = 0;
  while (table.pending && k++ < 400) table.advance(125, () => clock++);
  const rows = table.rows();
  assert.ok(!table.pending);
  assert.ok(rows.every((s, i) => s.time > 0 && s.rank === i + 1 && s.gap === s.time - report.time));
  assert.deepEqual(r.player, liveCar);
  assert.equal(live.tape.count, n);
  assert.ok(!r.order.at(-1).finish);
  for (let i = 0; i < 5700 && !r.order.at(-1).finish; i++) live.tick({});
  assert.deepEqual(
    rows.map((t) => t.time),
    r.order.map((t) => t.finish),
  );
  const screen = finish({
    journal: new Journal(null),
    mode: 'sprint',
    session: live,
    report,
    p: { imperial: false },
    drive: { table },
  });
  assert.ok(screen.includes('First place') && screen.includes('Golden Gate') && screen.includes('Sunny'));
  assert.doesNotMatch(screen, /undefined|NaN/);
});

test('the headline distinguishes an invalid lap, a personal record and a win against a ghost', () => {
  const g = { report: { mode: 'trial' }, session: { race: {} } };
  assert.equal(headline(g), 'Lap invalid');
  Object.assign(g.report, { clean: true, pb: true, previous: 122 });
  assert.equal(headline(g), 'New best');
  Object.assign(g.report, { beaten: true });
  assert.equal(headline(g), 'Ghost beaten');
  g.session.race.leg = LESSONS[1];
  g.report.tier = 2;
  assert.equal(headline(g), 'Silver');
});
