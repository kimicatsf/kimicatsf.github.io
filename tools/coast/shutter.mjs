import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { visit } from './browser.mjs';
import { action, wait, open, ready } from './menu.mjs';
import { paper } from '../../coast/view/printer.mjs';

const quality = process.env.QUALITY || 'sport';
async function check(page) {
  const tap = (name) => action(page, name);
  const scene = (name) => wait(page, name);
  const key = (name) => page.keyboard.press(name);
  const g = (fn) => page.evaluate(fn);
  await open(page);
  await page.waitForFunction(ready);
  const untouched = await page.evaluate(async (q) => {
    const g = window.club;
    Object.assign(g.p, { sky: 'sunrise', quality: q, reduced: false, rival: 1 });
    g.drive.apply();
    await g.launch('trial');
    cancelAnimationFrame(g.frame);
    for (let i = 0; i < 1350; i++) g.session.tick({ throttle: 1 });
    g.drive.draw(0.016, 1);
    g.pause();
    g.frame = requestAnimationFrame(g.animate);
    const s = g.session;
    return [s.race.ticks, s.tape.count, s.race.player.x, s.race.player.speed];
  }, quality);
  await scene('paused');
  await tap('photo');
  await scene('photo');
  const settled = () =>
    page.waitForFunction(
      () => {
        const l = window.club.lab;
        return l && !l.busy && !l.p.dirty && !l.printer.job && !Number.isFinite(l.printer.due);
      },
      null,
      { timeout: 20000 },
    );
  await settled();
  const card = page.locator('.lab-paper');
  const box = await card.boundingBox();
  const x = box.x + 0.5 * box.width,
    y = box.y + 0.52 * box.height;
  const yaw = await g(() => window.club.lab.p.yaw);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 0.13 * box.width, y + 20, { steps: 5 });
  await page.mouse.up();
  await settled();
  assert.ok(Math.abs((await g(() => window.club.lab.p.yaw)) - yaw) > 18);
  await page.mouse.click(x, y);
  await settled();
  const depth = await g(() => window.club.lab.p.lock);
  assert.ok(depth > 1 && depth < 11, 'focus ' + depth);
  await key('t');
  assert.equal(await g(() => window.club.lab.p.lock), null);
  await tap('set-Orbit');
  await key('g');
  await tap('ratio-4');
  await page.setViewportSize({ width: 390, height: 844 });
  await settled();
  assert.ok(await g(() => window.club.lab.p.grid));
  const download = async (shape) => {
    const ready = page.waitForEvent('download', { timeout: 30000 });
    await tap('print');
    const file = await ready;
    assert.match(file.suggestedFilename(), /^Kimi_Coast_77_\d+\.png$/);
    const data = await readFile(await file.path());
    assert.equal(data.readUInt32BE(), 0x89504e47);
    const size = [data.readUInt32BE(16), data.readUInt32BE(20)];
    assert.deepEqual(size, paper(shape, quality));
    assert.ok(data.length > 42000, 'empty picture');
    if (process.env.DEST) await writeFile(process.env.DEST + shape + '.png', data);
    return size;
  };
  const wide = await download(4);
  await key('Escape');
  await scene('paused');
  await tap('replay');
  await scene('replay');
  await g(() => {
    const m = window.club.review;
    m.play(false);
    m.seek(1166);
  });
  await page.waitForFunction(() => window.club.review?.session.index === 1166);
  const muted = await g(() => window.club.p.muted);
  await tap('mute');
  assert.notEqual(await g(() => window.club.p.muted), muted);
  await page.setViewportSize({ width: 1366, height: 768 });
  await key('o');
  await scene('photo');
  assert.equal(await g(() => window.club.lab.p.primary), 'cinema');
  await settled();
  const normal = await download(0);
  await key('Escape');
  await scene('replay');
  assert.deepEqual(
    await g(() => {
      const { review, drive } = window.club;
      return [
        review.cursor,
        review.playing,
        review.session === drive.venue.session,
        drive.venue.stage.film.plate == null,
      ];
    }),
    [1166, false, true, true],
  );
  await key('Escape');
  await scene('paused');
  const restored = await g(() => {
    const { session: s, drive } = window.club;
    if (s !== drive.venue.session) throw Error('wrong session');
    return [s.race.ticks, s.tape.count, s.race.player.x, s.race.player.speed];
  });
  assert.deepEqual(restored, untouched);
  await tap('resume');
  await scene('race');
  await page.waitForFunction((n) => window.club.session.race.ticks > n, untouched[0] + 14);
  assert.equal(await g(() => window.club.drive.venue.stage.renderer.getContext().getError()), 0);
  console.log({ quality, wide, normal, depth, restored });
}
await visit(check, { file: 'coast.html', width: 1280, height: 720 });
