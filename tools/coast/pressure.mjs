// Test the visible pressure readings through the same Controls instance
// the live run samples. A synthetic standard pad supplies repeatable axes.
import assert from 'node:assert/strict';
import { visit } from './browser.mjs';
import { ready, open, action, wait } from './menu.mjs';
async function test(page) {
  await open(page);
  const click = (name) => action(page, name);
  const scene = (name) => wait(page, name);
  const key = page.keyboard;
  const reading = async function (k, text) {
    await page.waitForFunction(
      ([id, val]) => document.querySelector('[data-amount="' + id + '"]')?.textContent === val,
      [k, text],
      { timeout: 3500 },
    );
  };
  const props = () =>
    page.evaluate(() => {
      const { p, session: s } = window.club;
      return {
        saved: p,
        live: s?.race.player.aids,
        tick: s?.race.ticks,
        braking: s?.braking,
        mode: s?.steering,
      };
    });
  await page.waitForFunction(ready);
  await click('controls');
  await click('method-pad');
  await click('inputs');
  await scene('inputs');
  await key.down('a');
  await key.down('w');
  await reading('throttle', '100%');
  await reading('steer', 'L 100%');
  await key.up('a');
  await key.up('w');
  await reading('throttle', '0%');
  await key.down('Space');
  await reading('hand', '100%');
  await key.up('Space');
  await reading('hand', '0%');
  const pedal = await page.locator('[data-drive="brake"]:visible').boundingBox();
  const x = pedal.x + pedal.width / 2;
  await page.mouse.move(x, pedal.y + pedal.height * 0.5);
  await page.mouse.down();
  await reading('brake', '100%');
  await page.mouse.move(x, pedal.y + pedal.height * 1.455);
  await page.waitForFunction(
    () => Math.abs(parseFloat(document.querySelector('[data-amount="brake"]').textContent) - 50) <= 1,
    null,
    { timeout: 3000 },
  );
  await page.mouse.up();
  await reading('brake', '0%');
  await page.evaluate(() => {
    const pad = (window.pad = {
      index: 0,
      mapping: 'standard',
      connected: true,
      buttons: Array.from({ length: 17 }, () => ({ value: 0, pressed: false })),
      axes: [0.539, 0, 0, 0],
    });
    pad.buttons[7].value = 0.26875;
    pad.buttons[6].value = 0.75625;
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] });
  });
  await reading('steer', 'R 50%');
  await reading('throttle', '25%');
  await reading('brake', '75%');
  await page.evaluate(() => {
    window.pad.buttons[9].pressed = true;
    window.pad.buttons[7].value = window.pad.buttons[6].value = window.pad.axes[0] = 0;
  });
  await scene('controls');
  await page.evaluate(() => (window.pad.buttons[9].pressed = false));
  await click('settings');
  await click('controls');
  await scene('controls');
  await key.press('Escape');
  await scene('home');
  await page.setViewportSize({ width: 390, height: 844 });
  await click('settings');
  await click('group-sound');
  const input = page.locator('[data-input="effects"]');
  await input.focus();
  await key.press('Home');
  await key.press('ArrowRight');
  assert.equal((await props()).saved.effects, 0.01);
  await click('group-handling');
  await click('set-steering');
  await click('set-auto');
  await click('set-braking');
  await click('set-esc');
  await click('back');
  await click('sprint');
  await scene('race');
  await key.press('Escape');
  await scene('paused');
  const start = await props();
  assert.equal(start.mode, 'direct');
  assert.equal(start.braking, true);
  assert.equal(start.live.esc, false);
  assert.equal(start.live.auto, false);
  await click('controls');
  await click('inputs');
  await key.down('w');
  await key.down('d');
  await reading('steer', 'R 100%');
  await reading('throttle', '100%');
  await key.up('d');
  await key.up('w');
  await key.press('Escape');
  await scene('controls');
  await click('settings');
  await click('defaults');
  const undone = await props();
  assert.equal(undone.tick, start.tick);
  assert.equal(undone.mode, 'sport');
  assert.equal(undone.braking, false);
  assert.equal(undone.live.esc, true);
  assert.equal(undone.live.auto, true);
  await page.reload();
  await open(page);
  const saved = (await props()).saved;
  assert.equal(saved.auto, true);
  assert.equal(saved.effects, 0.01);
  console.log(
    'Keyboard, half brake, analog stick and both triggers, pause, reset and saved mobile settings passed.',
  );
}
await visit(test, { file: 'coast.html' });
