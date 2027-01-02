// Physical inputs in the garage. The game sees the same DOM, pointer
// capture, ResizeObserver and standard gamepad events as in a race.
import assert from 'node:assert/strict';
import { METRICS } from '../../coast/core/formula.mjs';
import { open, action, ready } from './menu.mjs';
import { visit } from './browser.mjs';

const init = () => {
  const pad = {
    index: 0,
    id: 'Garage controls',
    axes: [0, 0, 0, 0],
    connected: true,
    mapping: 'standard',
    buttons: Array.from({ length: 17 }, () => ({ value: 0, pressed: false })),
  };
  window.pad = pad;
  Object.defineProperty(navigator, 'getGamepads', { value: () => [window.pad] });
};

await visit(
  async (page) => {
    const click = (a) => action(page, a);
    const until = (fn, arg) => page.waitForFunction(fn, arg, { timeout: 8000 });
    const composed = () =>
      until(() => {
        const { studio, drive } = window.club;
        if (!studio.frame) return false;
        const { pivot } = studio.frame;
        const camera = drive.venue.stage.camera;
        return Math.abs(0.5 * (camera.projectionMatrix.elements[9] + 1) - (pivot ?? 0.49)) < 0.003;
      });
    const centered = () => until(() => Math.abs(window.club.drive.exhibit.test.car.steer) < 0.0001);
    // The lap chart and the garage have different scales. The three
    // interior RPM labels sit on the 2k, 4k and 6k vertical grid lines.
    const axis = async () => {
      const issues = await page.evaluate(() => {
        const box = (s) => document.querySelector(s).getBoundingClientRect();
        const chart = box('.sheet .plot svg');
        const tier = box('.sheet dl');
        const prev = box('[data-act=back]');
        const tab = box('[data-act=tech]');
        const rev = box('[data-act=rev]');
        const labels = [...document.querySelectorAll('.rpm-axis span')];
        const errors = [];
        if (labels.length !== 5 || chart.width < 1) errors.push('missing chart');
        let end = chart.left - 2;
        for (let i = 0; i < labels.length; i++) {
          const r = labels[i].getBoundingClientRect();
          const centre = chart.left + chart.width * (i / 4);
          if (r.left < end || r.right > chart.right + 1) errors.push('label spacing ' + i);
          if (r.top < chart.bottom - 2 || r.bottom > tier.top + 1) errors.push('baseline ' + i);
          if (i && i < 4 && Math.abs(r.left + r.width / 2 - centre) > 1) errors.push('tick ' + i);
          end = r.right;
        }
        if (prev.bottom > tab.top || rev.bottom > innerHeight) errors.push('controls');
        return errors;
      });
      assert.deepEqual(issues, []);
    };
    const hand = () =>
      page.evaluate(() => {
        const { drive, studio } = window.club;
        const { exhibit, venue: v } = drive,
          c = exhibit.test.car;
        return {
          active: studio.active,
          hand: studio.steerPointer,
          angle: c.steer,
          left: c.wheels[0].steer,
          right: c.wheels[1].steer,
          actual: v.fleet.player.nodes.Steering.rotation.z,
          text: document.querySelector('[data-deflection]')?.textContent,
          look: exhibit.look,
          sway: exhibit.sway,
          anchor: [c.x, c.y, c.z, ...c.wheels.map((w) => w.spin)],
          recording: exhibit.session.tape.count,
          rpm: c.engine.rpm,
          err: v.stage.renderer.getContext().getError(),
        };
      });
    const point = (name, x, y, z) =>
      page.evaluate(
        ([node, x, y, z]) => {
          const g = window.club,
            v = g.drive.venue,
            n = v.fleet.player.nodes[node];
          const p = n.localToWorld(n.position.clone().set(x, y, z)).project(v.stage.camera);
          const box = g.dom.game.getBoundingClientRect();
          return [box.left + box.width * (0.5 + 0.5 * p.x), box.top + box.height * (0.5 - 0.5 * p.y)];
        },
        [name, x, y, z],
      );
    await open(page);
    await page.waitForFunction(ready);
    await click('garage');
    await click('next-look');
    const initial = await hand();
    assert.equal(initial.look, 1);
    await page.keyboard.down('a');
    // At .355 radians the column may still be two degrees short of
    // the stop. Wait for the actual mechanical limit on both sides.
    await until((lock) => window.club.drive.exhibit.test.car.steer === -lock, METRICS.rack);
    const left = await hand();
    assert.ok(left.left < left.right && left.right < 0);
    assert.equal(left.text, 'L 159°');
    await page.keyboard.up('a');
    await centered();
    await click('tech');
    await axis();
    for (let i = 0; i < 3; i++) await click('next-look');
    assert.equal((await hand()).look, 4);
    await page.keyboard.down('r');
    await page.keyboard.down('d');
    await until(
      (lock) =>
        window.club.drive.exhibit.test.car.engine.rpm > 3950 &&
        window.club.drive.exhibit.test.car.steer === lock,
      METRICS.rack,
    );
    const right = await hand();
    assert.ok(right.right > right.left && right.left > 0);
    assert.ok(Math.abs(right.actual + METRICS.steeringRatio * right.angle) < 0.0001);
    assert.equal(right.text, 'R 159°');
    await page.keyboard.up('d');
    await page.keyboard.up('r');
    await centered();
    await page.evaluate(() => (window.pad.axes[2] = -0.63));
    await until(() => {
      const ex = window.club.drive.exhibit;
      return ex.rack < -0.15 && Math.abs(ex.test.car.steer - ex.rack) < 0.0001;
    });
    const stick = await hand();
    assert.ok(stick.angle > -0.21 && stick.angle < -0.2);
    await page.evaluate(() => (window.pad.axes[2] = 0));
    await centered();

    // Hold the right grip and rotate it down to six o'clock.
    const r = METRICS.rack;
    const grip = await point('Steering', 0.119, 0, 0);
    const end = await point('Steering', 0, -0.119, 0);
    await page.mouse.move(...grip);
    await page.mouse.down();
    await page.mouse.move(...end, { steps: 9 });
    await until(() => {
      const e = window.club.drive.exhibit;
      return e.rack > 0.135 && Math.abs(e.test.car.steer - e.rack) < 0.0001;
    });
    const spin = await hand();
    assert.ok(Math.abs(Math.PI / 2 + spin.actual) < 0.15, JSON.stringify(spin));
    await page.mouse.up();
    await centered();

    await page.setViewportSize({ width: 560, height: 301 });
    const larger = await page.addStyleTag({ content: ':root { font-size: calc(var(--base) * 1.2) }' });
    await axis();
    await larger.evaluate((el) => el.remove());
    await page.setViewportSize({ width: 390, height: 844 });
    await until(() => window.club.drive.venue.stage.camera.aspect < 0.5);
    await click('coats');
    await composed();
    const pat = await point('Kitten', 0.25, 0.654, -0.571);
    await page.mouse.click(...pat);
    await until(() => window.club.drive.exhibit.sway > 1);
    const start = await point('Steering', 0, 0, 0);
    await page.mouse.move(...start);
    await page.mouse.down();
    await page.mouse.move(start[0] - 95, start[1], { steps: 8 });
    await until(() => window.club.drive.exhibit.test.car.steer < -0.35);
    assert.ok(Math.abs((await hand()).angle + r) < 0.012);
    await page.mouse.up();
    await centered();

    if ((process.env.BROWSER || 'chromium') === 'chromium') {
      const client = await page.context().newCDPSession(page);
      const send = (type, points) =>
        client.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: points.map(([x, y], id) => ({ x, y, id: id + 1, radiusX: 6, radiusY: 6, force: 1 })),
        });
      await click('tech');
      await composed();
      const button = await page.locator('[data-act=rev]').boundingBox();
      const gas = [button.x + button.width * 0.5, button.y + button.height * 0.5];
      const p = await point('Steering', 0, 0, 0);
      await send('touchStart', [gas, p]);
      await send('touchMove', [gas, [p[0] + 97, p[1]]]);
      await until(
        () =>
          window.club.drive.exhibit.test.car.engine.rpm > 3900 &&
          window.club.drive.exhibit.test.car.steer > 0.35,
      );
      await send('touchCancel', []);
      await centered();
      assert.equal((await hand()).hand, null);
    }
    await click('next-look');
    await until(() => window.club.drive.venue.shot.cockpit && window.club.drive.exhibit.look === 5);
    await composed();
    await page.mouse.click(...(await point('Kitten', 0.249, 0.654, -0.571)));
    await until(() => window.club.drive.exhibit.sway > 1);
    const last = await hand();
    assert.deepEqual(last.anchor, initial.anchor);
    assert.equal(last.recording, 0);
    assert.equal(last.err, 0);
    console.log({
      left: left.text,
      right: right.text,
      quarterTurn: spin.text,
      pad: stick.text,
      pet: last.sway,
    });
  },
  { init },
);
