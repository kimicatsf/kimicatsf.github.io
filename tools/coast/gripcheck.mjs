// Exercise the optional tire meters during a launch, braking and replay.
// CHANNEL=chrome node tools/coast/gripcheck.mjs
import assert from 'node:assert/strict';
import { visit } from './browser.mjs';
import { open, ready, action, wait } from './menu.mjs';
const out = process.env.SHOTS;
const sizes = [
  [1440, 900],
  [400, 690],
  [460, 320],
  [414, 600],
  [608, 360],
  [600, 500],
  [820, 554],
  [1280, 720],
  [1280, 600],
  [980, 670],
  [375, 812],
  [844, 390],
  [568, 320],
  [320, 568],
  [768, 1024],
  [1024, 768],
  [667, 375],
  [390, 844],
];

async function check(page) {
  const shot = async (name) => {
    if (out) await page.screenshot({ path: out + '/grip-' + name + '.jpg', quality: 91 });
  };
  await open(page);
  await page.waitForFunction(ready);
  const initial = await page.evaluate(async () => {
    const g = window.club;
    g.p.muted = true;
    await g.launch('sprint');
    cancelAnimationFrame(g.frame);
    const s = g.session;
    for (let i = -s.race.duration; i < 690; i++) s.tick({ keys: true, throttle: 1, brake: 0, steer: 0 });
    for (let i = 0; i < 25; i++) s.tick({ keys: true, throttle: 0, brake: 1, steer: 0.65 });
    return s.tape.count;
  });
  await wait(page, 'race');
  const mode = () => page.evaluate(() => window.club.p.hud);
  assert.equal(await mode(), 'full');
  await page.keyboard.press('KeyV');
  assert.equal(await mode(), 'grip');
  const draw = async (touch) =>
    page.evaluate((touch) => {
      const g = window.club;
      g.p.touch = touch ? 'on' : 'off';
      g.p.auto = !touch;
      g.hud.controls();
      for (let i = 0; i < 4; i++) g.drive.draw(0.016, 1);
      const c = g.session.race.player;
      return {
        count: g.session.tape.count,
        valid: g.hud.meter.points.every(
          (q, i) => q.x === c.wheels[i].fy && q.y === -c.wheels[i].fx && q.use === c.wheels[i].utilization,
        ),
        use: g.hud.meter.points.map((v) => v.use),
        loaded: c.wheels.map((w) => w.load),
      };
    }, touch);
  let forces;
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction((w) => window.club.hud.view.w === w, width);
    forces = await draw(width <= 1024);
    assert.equal(forces.count, initial);
    assert.ok(forces.valid);
    if (width <= 1024) {
      const overlap = await page.evaluate(() => {
        const { dialX, dialY, dialScale: k } = window.club.hud.view;
        return [...document.querySelectorAll('#driving [data-drive]')]
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return (
              r.width > 0 &&
              r.right > dialX - 86 * k &&
              r.left < dialX + 86 * k &&
              r.bottom > dialY - 34 * k &&
              r.top < dialY + 34 * k
            );
          })
          .map((el) => el.dataset.drive);
      });
      assert.deepEqual(overlap, [], 'Dial obscures touch input at ' + width + 'x' + height);
    }
    await shot('live-' + width + 'x' + height);
  }
  assert.ok(Math.max(...forces.use) > 0.8);
  for (const next of ['slim', 'off', 'full']) {
    await page.keyboard.press('KeyV');
    assert.equal(await mode(), next);
  }
  await page.setViewportSize({ width: 1350, height: 820 });
  await draw(false);
  await page.evaluate(() => {
    const g = window.club;
    g.pause();
    g.drive.clock.reset();
    g.frame = requestAnimationFrame(g.animate);
  });
  await wait(page, 'paused');
  await action(page, 'replay');
  await wait(page, 'replay');
  const stop = (at) =>
    page.evaluate((at) => {
      const m = window.club.review;
      m.play(false);
      m.seek(at);
    }, at);
  const jump = async (at) => {
    await stop(at);
    await page.waitForFunction((at) => window.club.review.session.index === at, at);
  };
  await jump(initial);
  await page.keyboard.press('KeyG');
  const panel = page.locator('.tire-panel');
  assert.ok(await panel.isVisible());
  const sample = () =>
    page.evaluate(() => {
      const m = window.club.review,
        u = m.ui;
      return {
        driver: u.car,
        at: u.tick,
        label: u.canvas.getAttribute('aria-label'),
        name: m.subject.name,
        valid: u.meter.points.every((q, i) => q.x === m.session.race.pack[m.focus].wheels[i].fy),
        read: u.meter.points.map((p) => p.use),
      };
    });
  const head = await sample();
  assert.ok(head.valid);
  assert.equal(head.driver, 0);
  assert.equal(head.at, initial);
  assert.deepEqual(head.read, forces.use);
  assert.ok(head.label.includes('front left'));
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    // Resizing clears the WebGL surface until the next scene render.
    await page.waitForFunction((w) => window.club.hud.view.w === w, width);
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
    );
    const geometry = await page.evaluate(() => {
      const rect = (q) => document.querySelector(q).getBoundingClientRect(),
        box = rect('.tire-panel'),
        line = rect('.reel-status'),
        head = rect('.reel-actions');
      return [
        Math.ceil(head.right - innerWidth),
        Math.ceil(box.bottom - line.top),
        Math.ceil(head.bottom - box.top),
      ];
    });
    await shot('film-' + width + 'x' + height);
    assert.ok(
      geometry.every((value) => value <= 0),
      width + 'x' + height + ' ' + geometry,
    );
  }
  await page.keyboard.press('BracketRight');
  await page.waitForFunction(() => window.club.review.ui.car === 1);
  const rival = await sample();
  assert.ok(rival.valid && rival.label.includes(rival.name));
  await page.keyboard.press('BracketLeft');
  await jump(initial - 70);
  const prior = await sample();
  assert.notDeepEqual(prior.read, head.read);
  assert.ok(prior.valid);
  await jump(initial);
  assert.deepEqual((await sample()).read, head.read);
  await page.keyboard.press('KeyV');
  assert.ok(await page.locator('.reel.film-only').count());
  await page.keyboard.press('KeyV');
  await action(page, 'tire-view');
  assert.ok(await panel.isHidden());
  await action(page, 'back');
  await wait(page, 'paused');
  assert.equal(await page.evaluate(() => window.club.session.tape.count), initial);
  console.log('Tire forces on', sizes.length, 'screens and', rival.name, 'replay.', head.label);
}
await visit(check);
