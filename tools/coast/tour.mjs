// Run in a new profile. A selection in this test never affects a player.
import assert from 'node:assert/strict';
import { visit } from './browser.mjs';
import { ready, open, action, wait } from './menu.mjs';
async function test(page) {
  await open(page);
  const click = (name) => action(page, name);
  const scene = (name) => wait(page, name);
  const key = page.keyboard;
  const read = () =>
    page.evaluate(() => {
      const g = window.club;
      const { exhibit: e, venue: v } = g.drive;
      return {
        scene: g.scene,
        look: g.look,
        paint: g.paint,
        current: g.journal.scheme,
        zoom: e.zoom,
        angle: e.orbit,
        turn: e.turn,
        stand: !!v.fleet?.stand?.holder.visible,
        rpm: e.session.race.player.engine.rpm,
        rev: e.test.gain,

        ink: g.showMark,
        lesson: g.p.lesson,
        sway: e.sway,
        live: g.session?.race.leg?.id,
        time: g.session?.race.time,
        speed: g.session?.race.player.speed,
        err: v.stage.renderer.getContext().getError(),
        ghost: g.session?.target?.duration,
      };
    });
  await page.waitForFunction(ready);
  await click('events');
  await click('garage');
  await click('paint-3');
  assert.equal((await read()).paint, 3);
  assert.equal((await read()).current, 0);
  await click('paint-1');
  const { angle } = await read();
  await page.mouse.move(660, 324);
  await page.mouse.down();
  await page.mouse.move(1046, 366, { steps: 9 });
  await page.mouse.up();
  assert.ok((await read()).angle - angle > 1.4);
  await click('straighten');
  assert.equal((await read()).angle, angle);
  for (let i = 0; i < 3; i++) await click('next-look');
  assert.equal((await read()).look, 3);
  await page.waitForFunction(() => window.club.drive.venue.fleet.stand?.holder.visible);
  const { turn } = await read();
  await page.mouse.move(670, 341);
  await page.mouse.down();
  await page.mouse.move(1031, 475, { steps: 9 });
  await page.mouse.up();
  const spin = await read();
  assert.ok(spin.turn - turn > 1.35);
  assert.equal(spin.angle, angle);
  await page.setViewportSize({ width: 390, height: 844 });
  await click('paint-5');
  assert.equal((await read()).turn, spin.turn);
  assert.equal((await read()).stand, true);
  await click('straighten');
  assert.equal((await read()).turn, turn);
  await click('next-look');
  await page.waitForFunction(() => !window.club.drive.venue.fleet.stand.holder.visible);
  await page.setViewportSize({ width: 1280, height: 720 });
  await click('next-look');
  await click('next-look');
  await click('paint-1');
  await click('tech');
  await key.down('r');
  await page.waitForFunction(() => window.club.drive.exhibit.session.race.player.engine.rpm > 4000);
  const gas = await read();
  assert.ok(gas.rpm < 4600 && gas.rev > 0.5);
  await key.up('r');
  await page.waitForFunction(() => window.club.drive.exhibit.session.race.player.engine.rpm < 1340);
  await click('previous-look');
  assert.equal((await read()).look, 5);
  await click('pet');
  assert.ok((await read()).sway > 0);
  await click('coats');
  await click('fit');
  await scene('events');
  assert.equal((await read()).current, 1);
  await click('course');
  await click('ink');
  assert.equal((await read()).ink, true);
  assert.ok(await page.locator('.pegs').evaluate((el) => el.inert));
  await click('ink');
  await click('cheek');
  assert.equal((await read()).ink, 'fur');
  assert.ok(await page.locator('.pegs').evaluate((el) => el.inert));
  await click('trace');
  assert.ok(await page.locator('.plate.bare').isVisible());
  await click('trace');
  assert.equal(await page.locator('.plate.bare').count(), 0);
  await click('cheek');
  await click('mark-6');
  await scene('nine');
  await click('run-prev');
  assert.equal((await read()).lesson, 5);
  await page.waitForFunction(() => !!window.club.school);
  await page.setViewportSize({ width: 390, height: 844 });
  const gold = Number(await page.locator('[data-grade="3"] dd').innerText());
  await click('run');
  await scene('race');
  const running = await read();
  assert.equal(running.live, 5);
  assert.ok(Math.abs(running.ghost - gold) <= 0.0005);
  assert.ok(running.speed > 20);
  assert.ok(running.time < 0);
  await key.press('Escape');
  await click('quit');
  await click('abandon');
  await scene('home');
  const end = await read();
  assert.equal(end.err, 0);
  await page.reload();
  await open(page);
  assert.equal(await page.evaluate(() => window.club.journal.scheme), 1);
  console.log(
    'Fitted Sea glass, revved to',
    Math.round(gas.rpm),
    'rpm, ran the gravel entry with a',
    gold,
    'second target. Selection saved.',
  );
}
await visit(test, { file: 'race.html' });
