// Arrive by road, photograph the moving kite in two formats and return
// to exactly the paused driver. Use STILLS=/tmp/Fetch to keep the prints.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { visit } from './browser.mjs';
import { open, action, ready, wait } from './menu.mjs';
import { paper } from '../../coast/view/printer.mjs';

const touch = !!process.env.TOUCH;
const quality = process.env.QUALITY || (touch ? 'lite' : 'sport');

async function check(page) {
  const tap = touch
    ? (key) =>
        page
          .locator('[data-act="' + key + '"]:visible')
          .first()
          .tap({ timeout: 7000 })
    : (key) => action(page, key);
  const settled = () =>
    page.waitForFunction(
      () => {
        const l = window.club.lab;
        return l && !l.busy && !l.p.dirty && !l.printer.job && !Number.isFinite(l.printer.due);
      },
      null,
      { timeout: 35000 },
    );
  await open(page);
  await page.waitForFunction(ready);
  await page.evaluate(async (quality) => {
    const g = window.club;
    Object.assign(g.p, { sky: 'fog', quality, reduced: false });
    g.drive.apply();
    await g.launch('free');
    cancelAnimationFrame(g.frame);
    const run = g.session,
      r = run.race,
      driver = r.drivers[0];
    driver.grid = r.player.frame.d;
    let n = 0;
    while (Math.abs(r.player.frame.s - 552) > 0.36 && n++ < 30000) {
      run.tape.advance(r, driver.run(r.player, r.pack));
      run.log.tick(r);
      run.moved();
    }
    if (n > 30000 || r.you.impacts) throw Error('Did not reach the Presidio cleanly');
    g.drive.draw(1 / 60, 1);
    g.pause();
    g.frame = requestAnimationFrame(g.animate);
  }, quality);
  await wait(page, 'paused');
  const state = () =>
    page.evaluate(() => {
      const { race: r, tape } = window.club.session;
      return [r.ticks, tape.count, r.player.frame.s, r.player.speed, r.player.x, r.player.z];
    });
  const initial = await state();
  await tap('photo');
  await wait(page, 'photo');
  await tap('lens-kite');
  await settled();
  const pose = () =>
    page.evaluate(() => {
      const v = window.club.drive.venue;
      return [v.fetch.mesh.matrix.toArray(), v.fetch.fair.frames.map((m) => m.toArray())];
    });
  const first = await pose();
  const save = async (shape) => {
    const got = page.waitForEvent('download', { timeout: 50000 });
    await tap('print');
    const file = await got;
    assert.match(file.suggestedFilename(), /^Kimi_Fetch_\d+\.png$/);
    const png = await readFile(await file.path());
    const pixels = paper(shape, quality);
    assert.equal(png.readUInt32BE(0), 0x89504e47);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], pixels);
    assert.ok(png.byteLength > 60000, 'Unexpectedly small print');
    if (process.env.STILLS) await writeFile(process.env.STILLS + '-' + shape + '.png', png);
    return pixels;
  };
  const wide = await save(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await tap('ratio-4');
  await tap('set-Orbit');
  await settled();
  const checkLayout = async () => {
    const items = await page.evaluate(() => {
      const lab = window.club.lab;
      return [
        lab.p.mode,
        lab.tab,
        lab.sliders.length,
        Array.from(lab.el.querySelectorAll('[data-mode]')).every((e) => e.scrollWidth <= e.clientWidth + 1),
      ];
    });
    assert.deepEqual(items, ['kite', 'Orbit', 4, true]);
  };
  await checkLayout();
  const tall = await save(4);
  await page.setViewportSize({ width: 844, height: 390 });
  await tap('ratio-0');
  await settled();
  await checkLayout();
  assert.deepEqual(await pose(), first);
  const box = await page.locator('.lab-paper').boundingBox();
  const mark = { x: box.x + box.width * 0.5, y: box.y + box.height * 0.362 };
  if (touch) await page.touchscreen.tap(mark.x, mark.y);
  else await page.mouse.click(mark.x, mark.y);
  await settled();
  const plane = await page.evaluate(() => window.club.lab.p.lock);
  assert.ok(plane > 23 && plane < 47, 'Wrong subject ' + plane);
  await tap('focus');
  await tap('lens-orbit');
  await settled();
  await tap('back');
  await wait(page, 'paused');
  assert.deepEqual(await state(), initial);
  await tap('replay');
  await wait(page, 'replay');
  await page.evaluate((t) => {
    const m = window.club.review;
    m.play(false);
    m.seek(t);
  }, initial[1]);
  await page.waitForFunction((t) => window.club.review.session.index === t, initial[1]);
  await tap('photo');
  await wait(page, 'photo');
  await tap('lens-kite');
  await settled();
  assert.deepEqual(await pose(), first);
  await tap('back');
  await wait(page, 'replay');
  assert.equal(await page.evaluate(() => window.club.review.cursor), initial[1]);
  await tap('back');
  await wait(page, 'paused');
  assert.deepEqual(await state(), initial);
  assert.equal(await page.evaluate(() => window.club.drive.venue.stage.renderer.getContext().getError()), 0);
  console.log({ wide, tall, plane, tick: initial[1] });
}
await visit(check, {
  file: 'race.html',
  width: 1280,
  height: 720,
  context: touch ? { hasTouch: true, deviceScaleFactor: 2, isMobile: process.env.BROWSER !== 'firefox' } : {},
});
