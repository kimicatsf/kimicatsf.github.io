// Drive through all seven stops using ordinary physics on a closed lap.
// The car has to arrive by road. Only skip the wait between the camera stops.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { visit } from './browser.mjs';
import { open, action, wait, ready } from './menu.mjs';
import { sights } from '../../coast/core/sights.mjs';

async function check(page) {
  const tap = (name) => action(page, name),
    scene = (id) => wait(page, id);
  const view = async (width, height) => {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(145);
  };
  const aim = async (i, fill) => {
    await tap('hint');
    await page.evaluate((fill) => {
      const mm = window.club.finder.photo.ideal * fill;
      const slider = document.querySelector('[data-input="glass"]');
      slider.value = (1000 * Math.log(mm / 17)) / Math.log(1370 / 17);
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    }, fill);
    const info = await page.waitForFunction(
      () => {
        const f = window.club.finder;
        if (!f || f.photo.dirty || !f.status || f.status === 'check') return false;
        return [f.photo.site.id, f.status, Math.round(f.photo.mm), f.sky];
      },
      null,
      { timeout: 7000 },
    );
    const summary = await info.jsonValue();
    console.log('Stop', i + 1, ...summary);
    assert.equal(summary[1], 'ready');
  };
  await open(page);
  await page.waitForFunction(ready);
  await page.evaluate(() => {
    window.club.p.reduced = true;
    window.club.p.sky = 'sunrise';
    window.club.drive.apply();
  });
  await tap('events');
  await tap('select-free');
  await tap('rally');
  await scene('rally');
  await tap('drive-here');
  await scene('race');
  await page.waitForFunction(() => window.club.session.tape.count >= 4);
  await page.keyboard.press('KeyH');
  const controls = process.env.STILLS;
  const skies = ['sunrise', 'day', 'dusk', 'sunrise', 'day', 'fog', 'sunrise'];
  for (const [i, site] of sights.entries()) {
    if (i) {
      const state = await page.evaluate(({ s }) => {
        const g = window.club;
        g.act('drive-next');
        const run = g.session,
          r = run.race;
        const driver = r.drivers[0];
        if (!window.atWheel) {
          driver.grid = r.player.frame.d;
          window.atWheel = true;
        }
        let n = 0;
        while (Math.abs(r.player.frame.s - s) > 0.29 && n++ < 8600) {
          const cmd = driver.run(r.player, r.pack);
          run.tape.advance(r, cmd);
          run.log.tick(r);
          run.moved();
        }
        g.drive.draw(1 / 60, 1);
        g.act('lookout');
        return [r.player.frame.s, r.you.impacts, g.album.pin, g.album.count, r.time];
      }, site);
      assert.ok(Math.abs(state[0] - site.s) <= 0.29, JSON.stringify(state));
      assert.deepEqual(state.slice(1, 4), [0, i, i]);
    }
    await scene('finder');
    if (!controls) {
      await view(
        ...[
          [1280, 720],
          [390, 844],
          [667, 375],
        ][i % 3],
      );
    }
    for (let k = 0; k < 5; k++) {
      const sky = await page.evaluate(() => window.club.finder.sky);
      if (sky === skies[i]) break;
      await tap('filter');
    }
    await aim(i, [0.97, 0.96, 1.2, 0.97, 0.88, 1.14, 0.95][i]);
    if (controls) await page.screenshot({ path: controls + '-finder-' + i + '.jpg' });
    const before = await page.evaluate(() => window.club.session.tape.count);
    await tap('shutter');
    await page.waitForFunction(() => window.club.finder?.preview, null, { timeout: 13500 });
    if (i === 0) {
      await tap('again');
      await aim(i, 1.12);
      await page.keyboard.press('Space');
      await page.waitForFunction(() => window.club.finder?.preview);
    }
    await tap('mount');
    await scene('rally');
    const state = await page.evaluate(() => {
      const g = window.club;
      return [
        g.album.count,
        g.album.local,
        g.album.pin,
        g.session.tape.count,
        g.drive.venue.stage.conditions,
      ];
    });
    assert.deepEqual(state, [i + 1, true, i === 6 ? -1 : i + 1, before, 'sunrise']);
    await tap('toggle-chart');
    await tap('toggle-chart');
    if (controls) await page.screenshot({ path: controls + '-album-' + i + '.jpg' });
  }
  const download = page.waitForEvent('download', { timeout: 9500 });
  await tap('print-album');
  const file = await download;
  assert.equal(file.suggestedFilename(), 'Kimi_San_Francisco.png');
  const data = await readFile(await file.path());
  assert.deepEqual([data.readUInt32BE(16), data.readUInt32BE(20)], [3600, 3000]);
  if (controls) await file.saveAs(controls + '.png');
  await page.reload();
  await open(page);
  await page.waitForFunction(ready);
  assert.deepEqual(await page.evaluate(() => [window.club.album.count, window.club.album.active]), [
    7,
    false,
  ]);
  await tap('events');
  await tap('select-free');
  await tap('rally');
  await tap('back');
  await tap('begin');
  await scene('race');
  assert.ok(await page.locator('.route-marker').isHidden());
  console.log(
    'Seven prints, camera controls, time freeze, lighting restore, reload and normal Free Drive OK',
  );
}

await visit(check, { width: process.env.STILLS ? 1710 : 1280, height: process.env.STILLS ? 1040 : 720 });
