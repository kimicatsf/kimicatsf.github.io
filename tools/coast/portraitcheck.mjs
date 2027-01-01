// Exercise the public photo controls. Save PNGs with the actual shutter,
// check the IHDR against the screen's promised dimensions and return to
// the garage without equipping the previewed finish.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { visit } from './browser.mjs';
import { action, wait, open, ready } from './menu.mjs';

const touch = !!process.env.TOUCH;
const book = process.env.STILLS;

await visit(
  async (page) => {
    const tap = (name) => action(page, name);
    const key = (name) => page.keyboard.press(name);
    const input = async (k, v) => {
      const slider = page.locator('[data-input="' + k + '"]');
      await slider.fill(String(v));
      assert.ok(Math.abs((await page.evaluate((name) => window.club.lab.p[name], k)) - v) < 0.01);
    };
    const projection = async (mode) => {
      await page.waitForFunction((name) => {
        const lab = window.club.lab;
        return lab && lab.p.mode === name && !lab.p.dirty && lab.p.mm > 0 && lab.p.plane > 0 && !lab.busy;
      }, mode);
      assert.equal(await page.locator('[data-mode="' + mode + '"]').getAttribute('aria-pressed'), 'true');
    };
    const capture = async (mode) => {
      await projection(mode);
      const expected = await page.evaluate(() => window.club.lab.printer.output);
      const ready = page.waitForEvent('download', { timeout: 30000 });
      await tap('print');
      const file = await ready;
      assert.match(file.suggestedFilename(), /^Formula_77_[\dA-Za-z]+_[A-Za-z]+\.png$/);
      const bytes = await readFile(await file.path());
      assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
      const dimensions = [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
      assert.deepEqual(dimensions, expected);
      assert.ok(bytes.length > 80000, 'unexpectedly uniform frame');
      if (book) await file.saveAs(book + '-' + mode + '.png');
      console.log(file.suggestedFilename(), ...dimensions, bytes.length);
    };
    const garage = () =>
      page.evaluate(() => {
        const g = window.club,
          e = g.drive.exhibit,
          p = e.test.car;
        return [
          g.look,
          g.paint,
          g.journal.scheme,
          g.technical,
          e.session.tape.count,
          e.orbit,
          e.lift,
          e.turn,
          e.tilt,
          p.steer,
        ];
      });
    await open(page);
    await page.waitForFunction(ready);
    await tap('garage');
    await tap('paint-4');
    const outside = await garage();
    assert.deepEqual(outside.slice(0, 5), [0, 4, 0, false, 0]);
    await key('o');
    await wait(page, 'photo');
    await projection('car');
    await tap('set-Pose');
    await input('column', -159);
    await input('yaw', -37);
    await projection('car');
    const [front, other] = await page.evaluate(() => window.club.lab.p.car.wheels.map((w) => w.steer));
    assert.ok(front < other && other < 0);
    assert.deepEqual(await garage(), outside);
    if (book) await capture('car');
    await tap('lens-nose');
    await projection('nose');
    assert.equal(await page.evaluate(() => window.club.lab.p.column), -159);
    await tap('lens-tail');
    await projection('tail');
    await key('o');
    await wait(page, 'garage');
    assert.deepEqual(await garage(), outside);
    for (let j = 0; j < 3; j++) await tap('next-look');
    const helmet = await garage();
    await tap('photo');
    await projection('helmet');
    await tap('lens-side');
    await projection('side');
    await tap('lens-crown');
    await tap('ratio-2');
    await tap('grid');
    await capture('crown');
    await tap('back');
    await wait(page, 'garage');
    assert.deepEqual(await garage(), helmet);
    await tap('next-look');
    await tap('tech');
    const pilot = await garage();
    await tap('photo');
    await projection('cockpit');
    await tap('lens-wheel');
    await projection('wheel');
    if (book) await capture('wheel');
    await tap('lens-kimi');
    await tap('set-Pose');
    await input('lean', 19);
    await input('nod', 19);
    const tilt = await page.evaluate(() => window.club.lab.p.lean);
    assert.ok(tilt > 0 && tilt < 4);
    await input('lean', 9);
    await input('nod', 4);
    await tap('ratio-3');
    await page.setViewportSize({ width: 390, height: 844 });
    await projection('kimi');
    const easel = page.locator('.lab-paper');
    await easel.click({
      position: await easel.evaluate((node) => ({
        x: node.clientWidth * 0.52,
        y: node.clientHeight * 0.418,
      })),
    });
    const distance = await page.evaluate(() => window.club.lab.p.lock);
    assert.ok(distance > 0.22 && distance < 0.56, 'eye focus @ ' + distance);
    await capture('kimi');
    await page.setViewportSize({ width: 844, height: 390 });
    await tap('restore');
    await projection('cockpit');
    await tap('back');
    await wait(page, 'garage');
    assert.deepEqual(await garage(), pilot);
    assert.ok(
      await page.evaluate(() => {
        const g = window.club,
          v = g.drive.venue;
        return (
          v.stage.renderer.getContext().getError() === 0 &&
          !v.stage.film.plate &&
          !g.session &&
          v.session === g.drive.exhibit.session &&
          !g.failed &&
          v.stage.camera.aspect > 2
        );
      }),
    );
    console.log('Returned to the same live controls, paint, steering and session.');
  },
  {
    width: touch ? 390 : 1400,
    height: touch ? 844 : 804,
    context: touch
      ? { hasTouch: true, isMobile: process.env.BROWSER !== 'firefox', deviceScaleFactor: 2 }
      : {},
  },
);
