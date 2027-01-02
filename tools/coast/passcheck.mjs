// Put two opponents either side of a stopped race clock. Exercise the
// shipped cockpit projection and display at both mirror refresh rates.
import assert from 'node:assert/strict';
import { visit } from './browser.mjs';
import { open, action, ready, wait } from './menu.mjs';

async function test(page) {
  await open(page);
  await page.waitForFunction(ready);
  await action(page, 'sprint');
  await wait(page, 'race');
  await page.evaluate(() => {
    const g = window.club;
    const s = g.session,
      r = s.race,
      { player: c, pack } = r;
    cancelAnimationFrame(g.frame);
    s.poses.valid = false;
    r.ticks = 73;
    r.firstThrottle = true;
    g.p.hud = 'full';
    const arrange = (car, right, forward) => {
      car.hidden = car.staged = car.ghost = false;
      for (const k of ['x', 'y', 'z']) {
        car[k] = c[k] + right * c.R[k] + forward * c.F[k];
        car['v' + k] = c['v' + k];
        for (const v of ['F', 'R', 'U']) car[v][k] = c[v][k];
      }
    };
    for (const car of pack) car.hidden = true;
    arrange(c, 0, 0);
    arrange(pack[1], -2.6, -0.87);
    arrange(pack[2], 2.4, -5.76);
    const { radar } = g.hud;
    const original = radar.edges.bind(radar);
    radar.edges = (...args) => {
      window.cues = args.slice(-2);
      original(...args);
    };
  });
  const checks = [];
  const show = async (width, height, seat, ghost = false, back = false) => {
    await page.setViewportSize({ width, height });
    await page.waitForFunction((w) => window.club.hud.view.w === w, width);
    return page.evaluate(
      ({ seat, ghost, back }) => {
        const { p, drive, session: s } = window.club;
        const { mirror } = drive.venue.fleet;
        s.race.pack[1].ghost = ghost;
        p.seat = seat;
        window.club.controls.back = back;
        s.cut = true;
        window.cues = null;
        drive.draw(1 / 60, 1);
        return {
          mirrors: mirror.visible,
          sides: mirror.feeds.map((f) => Math.sign(f.origin.x)),
          lamps: mirror.feeds.map((f) => f.material.uniforms.lamps.value.toArray()),
          visible: mirror.feeds.map((f) => f.inView),
          cues: window.cues,
          rear: !!window.club.hud.radar.rear,
        };
      },
      { seat, ghost, back },
    );
  };
  for (const [w, h] of [
    [1440, 810],
    [844, 390],
    [390, 844],
    [1024, 768],
  ]) {
    const a = await show(w, h, 'driver');
    assert.ok(a.mirrors);
    assert.deepEqual(a.sides, [-1, 1]);
    assert.deepEqual(a.lamps, [
      [1, 1],
      [1, 0],
    ]);
    assert.deepEqual(
      a.cues,
      a.visible.map((x) => !x),
    );
    if (w > 1.7 * h) assert.deepEqual(a.visible, [true, true]);
    if (w < h) assert.deepEqual(a.visible, [false, false]);
    checks.push([w, h, a.visible]);
  }
  const q = await show(844, 390, 'driver', true);
  assert.deepEqual(q.lamps, [
    [0, 0],
    [1, 0],
  ]);
  const c = await show(844, 390, 'chase');
  assert.ok(!c.mirrors);
  assert.deepEqual(c.cues, [true, true]);
  assert.ok(!c.rear);
  const rear = await show(844, 390, 'driver', false, true);
  assert.ok(rear.rear && !rear.mirrors);
  assert.deepEqual(rear.cues, [true, true]);
  console.log(JSON.stringify(checks));
}
const context = { hasTouch: true, isMobile: process.env.BROWSER !== 'firefox' };
await visit(test, { width: 844, height: 390, context });
