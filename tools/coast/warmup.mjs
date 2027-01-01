// Open the production entry point in a browser with local assets only.
// No fixtures for the game, scene renderer, storage or controller.
import assert from 'node:assert/strict';
import { visit } from './browser.mjs';

const ready = () => window.club.load >= 1 || window.club.failed;
export async function open(page) {
  await page.evaluate(async () => {
    window.club = (await import('/coast/main.mjs')).game;
  });
}
export async function action(page, which) {
  const id = page.locator('[data-act="' + which + '"]:visible').first();
  await id.click({ timeout: 5000 });
}
export async function wait(page, forScene) {
  await page.waitForFunction((name) => window.club.scene === name, forScene, { timeout: 9000 });
}

async function test(page) {
  await open(page);
  const key = page.keyboard;
  const click = (name) => action(page, name);
  const scene = (name) => wait(page, name);
  // Protocol also runs when the local machine is fast enough to
  // finish initialisation before the first user gesture.
  await key.press('Enter');
  await key.press('Escape');
  await scene('home');
  await page.waitForFunction(ready);
  const diagnostic = () =>
    page.evaluate(() => {
      const g = window.club;
      const v = g.drive.venue;
      return {
        phase: g.scene,
        pending: g.starting,
        view: v.stage.conditions,
        settings: g.p,
        error: v.stage.renderer.getContext().getError(),
        loaded: g.load,
        speed: g.session?.race.player.speed,
        time: g.session?.race.time,
        audio: g.audio.kind,
        ghost: g.session?.targetEntry,
        programs: v.stage.renderer.info.programs.length,
        level: g.drive.budget.level,
        tick: g.session?.race.ticks,
      };
    });
  const start = await diagnostic();
  assert.equal(start.phase, 'home');
  assert.equal(start.pending, false);
  assert.equal(start.view, 'fog');
  assert.equal(start.error, 0);
  await click('prev-sky');
  await page.waitForFunction(() => window.club.drive.venue.stage.conditions === 'dusk');
  await click('next-sky');
  await click('mute');
  assert.equal((await diagnostic()).settings.muted, true);
  await key.press('m');
  assert.equal((await diagnostic()).settings.muted, false);
  await click('sprint');
  await key.down('w');
  await scene('race');
  await page.waitForFunction(() => window.club.session.race.player.throttle > 0.8);
  const grid = await diagnostic();
  assert.equal(grid.speed < 0.55, true);
  assert.ok(grid.time < 0);
  assert.equal(grid.error, 0);
  await key.press('Escape');
  await scene('paused');
  await key.up('w');
  const paused = await diagnostic();
  await page.setViewportSize({ width: 874, height: 405 });
  await click('quit');
  await scene('quit');
  await key.press('Escape');
  await scene('paused');
  const after = await diagnostic();
  assert.equal(after.tick, paused.tick);
  await page.setViewportSize({ width: 1280, height: 720 });
  await key.press('Escape');
  await scene('race');
  await key.down('w');
  await page.waitForFunction(() => window.club.session.race.player.speed > 8.3);
  const gate = await diagnostic();
  await key.up('w');
  await key.down('s');
  await page.waitForFunction(() => window.club.session.race.player.speed < 1);
  const brake = await diagnostic();
  await key.up('s');
  assert.ok(brake.time > gate.time);
  assert.ok(brake.time - gate.time < 2.42);
  assert.equal(brake.error, 0);
  await key.press('c');
  assert.equal((await diagnostic()).settings.seat, 'low');
  await key.press('l');
  assert.equal((await diagnostic()).settings.guide, false);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await scene('paused');
  await click('restart');
  await scene('restart');
  await click('again');
  await scene('race');
  const next = await diagnostic();
  assert.ok(next.time < 0);
  await key.press('Escape');
  await click('quit');
  await click('abandon');
  await scene('home');
  await page.waitForFunction(() => window.club.drive.venue.session === window.club.drive.exhibit.session);
  const end = await diagnostic();
  assert.equal(end.error, 0);
  assert.ok(['worklet', 'buffer'].includes(end.audio));
  console.log(
    'Returned to the paddock with',
    end.audio,
    'audio. Initial, grid and launch program counts',
    start.programs,
    grid.programs,
    gate.programs,
  );
}
await visit(test, { file: 'coast.html' });
