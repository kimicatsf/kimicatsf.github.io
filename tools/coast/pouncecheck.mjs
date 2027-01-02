// Exercise the optional garage game from the same static build shipped
// on Pages. Touch, focus, resize, key repeat and the standard pad take
// their normal browser paths. Only the right trigger is virtual.
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { visit } from './browser.mjs';
import { open, action, wait, ready } from './menu.mjs';
import { KITTEN } from '../../coast/core/options.mjs';

const touch = process.env.DESKTOP !== '1';
const compact = { width: 390, height: 844 },
  wide = { width: 844, height: 390 };
const context = touch
  ? { hasTouch: true, deviceScaleFactor: 2, isMobile: process.env.BROWSER !== 'firefox' }
  : {};
const pit = [];
let retry = true;
async function route(request, url) {
  if (!url.pathname.includes('/media/') || !url.pathname.includes('/pit/')) return;
  pit.push(url.pathname);
  // A valid gzip member with a truncated portrait should affect only
  // the garage game. Firefox logs native gzip errors even when caught.
  if (retry && url.pathname.endsWith('/snow.bin')) {
    retry = false;
    await request.fulfill({
      body: gzipSync(Buffer.from([0x4b, 0x49, 0x4d, 0x33, 255, 0, 0, 0, 12, 0, 0, 0])),
    });
    return true;
  }
}

await visit(
  async (page, errors) => {
    const expect = (state) =>
      page.waitForFunction((state) => window.club.pit?.root.dataset.start === state, state, {
        timeout: 14500,
      });
    const click = async (name) => {
      if (touch)
        await page
          .locator('[data-act="' + name + '"]:visible')
          .first()
          .tap({ timeout: 7400 });
      else await action(page, name);
    };
    const tap = (x, y) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
    const aim = async (which) => {
      const [x, y] = await page.evaluate((which) => {
        const { pit, dom } = window.club;
        const p = pit.view.project(which === 'face' ? pit.view.poses.head : pit.view.ball.position);
        const r = dom.game.getBoundingClientRect();
        return [r.left + p.x * r.width, r.top + p.y * r.height];
      }, which);
      await tap(x, y);
    };
    const counts = () => page.evaluate(() => window.club.pit.game.points);
    const checkModel = () =>
      page.evaluate(() => !!window.club.drive.venue.fleet.player.nodes.Lucky.userData.trophy);
    const orbit = () =>
      page.evaluate(() => {
        const { orbit, lift, zoom, session } = window.club.drive.exhibit;
        return [orbit, lift, zoom, session.options.scheme];
      });

    await open(page);
    await page.waitForFunction(ready);
    assert.equal(await checkModel(), false);
    await click('garage');
    await click('paint-3');
    await page.evaluate(() => {
      const exhibit = window.club.drive.exhibit;
      exhibit.drag(0.102, 0.026);
      exhibit.dolly(1);
    });
    assert.deepEqual(pit, []);
    const before = await orbit();
    assert.equal(before[3], 3);
    await click('pounce');
    await expect('failed');
    assert.ok(!(await page.evaluate(() => window.club.failed)));
    await click('punch');
    await expect('rest');
    assert.equal(pit.filter((p) => p.endsWith('snow.bin')).length, 2);
    if (touch) assert.ok(pit.every((p) => p.includes('/compact/')));
    await aim('face');
    await page.waitForFunction(() => Number.isFinite(window.club.pit.view.motion.stroke));
    await aim('ball');
    await page.waitForFunction(() => Number.isFinite(window.club.pit.view.motion.touch));
    await click('stroke');
    await page.keyboard.press('Space');
    await expect('red');
    await page.setViewportSize(touch ? wide : { width: 1250, height: 820 });
    await expect('again');
    assert.deepEqual(await counts(), [0, 0]);
    await click('back');
    await wait(page, 'garage');
    assert.deepEqual(await orbit(), before);
    assert.equal(await page.evaluate(() => window.club.pit), null);

    if (touch) await page.setViewportSize(compact);
    await click('pounce');
    await expect('rest');
    await page.evaluate(() => {
      const game = window.club.pit.game;
      const advance = game.advance.bind(game);
      window.signals = [];
      game.advance = (ms) => {
        advance(ms);
        if (game.open && window.signals.at(-1) !== game.lights) window.signals.push(game.lights);
      };
    });
    await page.keyboard.down('w');
    await page.keyboard.down('w');
    await expect('red');
    await page.keyboard.up('w');
    await aim('face');
    await expect('score');
    assert.equal(await page.evaluate(() => window.club.pit.game.player), -1);
    assert.deepEqual(await counts(), [0, 1]);
    assert.equal(await checkModel(), false);

    await page.evaluate(() => (window.signals = []));
    await click('punch');
    await expect('out');
    await tap(touch ? 194 : 740, touch ? 382 : 537);
    await expect('score');
    assert.deepEqual(await page.evaluate(() => window.signals), [0, 1, 2, 3, 4, 5, 0]);
    assert.deepEqual(await counts(), [1, 1]);
    assert.equal(await checkModel(), false);
    // Moving between trigger thresholds must not cause another hit.
    const pressure = async (level) => {
      await page.evaluate((pressure) => {
        window.rt.value = pressure;
        window.rt.pressed = pressure >= 0.5;
      }, level);
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
      );
    };
    await pressure(0.72);
    await expect('red');
    await pressure(0.34);
    await pressure(0.92);
    await expect('red');
    await pressure(0);
    await expect('out');
    await pressure(1);
    await pressure(0);
    await expect('score');
    assert.deepEqual(await counts(), [2, 1]);
    const best = await page.evaluate(() => window.club.paws.best);
    assert.ok(best >= 1 && best < 429);
    assert.equal(await page.evaluate(() => window.club.paws.wins), 1);
    await click('prize');
    await wait(page, 'garage');
    assert.equal(await page.evaluate(() => window.club.look), KITTEN);
    assert.equal(await checkModel(), true);
    await click('pet');
    await page.waitForFunction(() => window.club.drive.exhibit.sway > 0);
    const fetched = pit.length;
    await page.reload();
    await open(page);
    await page.waitForFunction(ready);
    assert.equal(await checkModel(), true);
    assert.equal(await page.evaluate(() => window.club.paws.best), best);
    assert.equal(pit.length, fetched);
    await click('garage');
    await click('pounce');
    await expect('rest');
    assert.equal(await page.locator('.start-best b').textContent(), best + ' ms');
    await page.keyboard.press('Escape');
    await wait(page, 'garage');
    await click('back');
    await wait(page, 'home');
    assert.equal(await page.evaluate(() => window.club.failed), false);
    assert.deepEqual(errors, []);
    console.log(
      'Lights out passed • ' +
        (touch ? 'touch' : 'desktop') +
        ' • retry, rotation, five reds, early tap, 2–1 win, prize saved',
    );
  },
  {
    ...(touch ? compact : { width: 1440, height: 832 }),
    context,
    route,
    init: () => {
      const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
      window.rt = buttons[7];
      const pad = {
        id: 'Virtual RT',
        index: 0,
        connected: true,
        mapping: 'standard',
        buttons,
        axes: [0, 0, 0, 0],
      };
      Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] });
    },
  },
);
