// Drive through all seven stops using ordinary physics on a closed lap.
// The car has to arrive by road. Only skip the wait between the camera stops.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { visit } from './browser.mjs';
import { open, action, wait, ready } from './menu.mjs';
import { notes } from '../../coast/ui/stationery.mjs';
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
    await page.waitForFunction(() => window.club.finder.status === 'ready', null, { timeout: 5200 });
    assert.ok(
      await page.evaluate(() => {
        const p = window.club.finder.photo;
        return Math.abs(p.mm - p.ideal) < 0.01;
      }),
    );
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
  const seen = new Set();
  const primed = () => page.locator('.post-office canvas.developed').waitFor({ timeout: 6500 });
  const saveable = () =>
    page.locator('[data-act="save-postcard"]:not([aria-disabled])').waitFor({ timeout: 6500 });
  page.on('request', (r) => {
    const src = new URL(r.url()).pathname.slice(1);
    if (Object.values(notes).some((n) => n.portrait === src)) seen.add(src);
  });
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
  const cards = [];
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
    assert.equal(seen.size, i, 'Portrait fetched before the card opened');
    await tap('postcard');
    await scene('postcard');
    await primed();
    assert.equal(seen.size, i + 1);
    assert.ok(seen.has(notes[site.id].portrait));
    assert.equal(await page.locator('.mail-picker strong').textContent(), site.caption);
    assert.equal(await page.locator('[data-act=next-letter]').isDisabled(), i === 0);
    assert.equal(await page.locator('.mail-stamps button').count(), i + 1);
    const canvas = page.locator('.post-office canvas');
    assert.ok((await canvas.getAttribute('aria-label')).includes(notes[site.id].alt));
    await saveable();
    const saved = page.waitForEvent('download', { timeout: 8500 });
    await tap('save-postcard');
    const png = await saved;
    assert.equal(png.suggestedFilename(), `Kimi_0${i + 1}_${site.caption.replaceAll(' ', '_')}.png`);
    const bytes = await readFile(await png.path());
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [1080, 1350]);
    if (controls) await png.saveAs(controls + '-mail-' + i + '.png');
    if (i === 4) {
      // Wrap past the last two unearned stamps, then swipe back.
      await tap('next-letter');
      await primed();
      assert.equal(await page.evaluate(() => window.club.post), 0);
      const { x, y, width, height } = await canvas.boundingBox();
      await page.mouse.move(x + width * 0.2, y + height * 0.5);
      await page.mouse.down();
      await page.mouse.move(x + width * 0.8, y + height * 0.5, { steps: 5 });
      await page.mouse.up();
      await primed();
      assert.equal(await page.evaluate(() => window.club.post), 4);
    }
    if (i === 6) {
      // Rendering and PNG export are asynchronous. The last click wins.
      await page.evaluate(() => {
        for (const k of [0, 5, 3, 2]) document.querySelector('[data-act=letter-' + k + ']').click();
        document.querySelector('[data-act=save-postcard]').focus();
      });
      await saveable();
      assert.equal(await page.evaluate(() => window.club.post), 2);
      await page.keyboard.press('ArrowRight');
      await primed();
      assert.equal(await page.evaluate(() => window.club.post), 3);
      const last = page.waitForEvent('download', { timeout: 8500 });
      await saveable();
      await tap('save-postcard');
      assert.deepEqual(await readFile(await (await last).path()), cards[3]);
    }
    cards.push(bytes);
    await page.keyboard.press('Escape');
    await scene('rally');
    assert.deepEqual(
      await page.evaluate(() => {
        const g = window.club;
        return [g.album.selected, g.album.pin, g.session.tape.count, g.album.count];
      }),
      [i, state[2], before, i + 1],
    );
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
    'Seven photos, seven paired postcards, swipe, keyboard, poster, pause, reload and Free Drive OK',
  );
}

await visit(check, { width: process.env.STILLS ? 1710 : 1280, height: process.env.STILLS ? 1040 : 720 });
