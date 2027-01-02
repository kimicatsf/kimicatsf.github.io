// Real WebGL contexts. Verify the surface control, wet depth resolve
// (including hardware multisampling), tire displacement and dry reset.
import assert from 'node:assert/strict';
import { visit } from './browser.mjs';
import { open, ready, wait, action } from './menu.mjs';

await visit(
  async (page) => {
    await open(page);
    await page.waitForFunction(ready);
    const wet = page.locator('[data-act="wet"]');
    assert.equal(await wet.getAttribute('aria-pressed'), 'false');
    await action(page, 'wet');
    assert.equal(await wet.getAttribute('aria-pressed'), 'true');
    await page.evaluate(() => {
      const g = window.club;
      g.p.sky = 'dusk';
      g.p.reduced = true;
      g.drive.apply();
    });
    await action(page, 'sprint');
    await wait(page, 'race');
    const report = await page.evaluate(async () => {
      const g = window.club;
      cancelAnimationFrame(g.frame);
      const v = g.drive.venue,
        s = v.stage,
        r = g.session.race;
      const water = v.floor.rain,
        gl = s.renderer.getContext();
      const draw = water.draw,
        skip = () => {};
      const sample = (active) => {
        s.film.cut = true;
        water.draw = active ? draw : skip;
        v.render(1 / 60, 1, { seat: 'chase', reduced: true });
        const w = gl.drawingBufferWidth,
          h = Math.floor(gl.drawingBufferHeight * 0.41);
        const a = new Uint8Array(w * h * 4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a);
        return a;
      };
      const data = [];
      for (const quality of ['ultra', 'sport', 'lite']) {
        s.setQuality(quality);
        sample(true);
        const before = sample(false),
          after = sample(true);
        let diff = 0;
        for (let i = 0; i < before.length; i += 4) {
          const d =
            Math.abs(before[i] - after[i]) +
            Math.abs(before[i + 1] - after[i + 1]) +
            Math.abs(before[i + 2] - after[i + 2]);
          if (d > 28) diff++;
        }
        const coats = water.scene.children.filter((mesh) => mesh.visible);
        const ranges = coats.every(({ geometry: g }) => {
          const source = v.floor.root.children.find((mesh) => mesh.geometry.index === g.index)?.geometry;
          if (!source || source.attributes.position !== g.attributes.position) return false;
          const { start, count } = g.drawRange,
            road = source.drawRange;
          return count > 0 && start >= road.start && start + count <= road.start + road.count;
        });
        data.push({
          quality,
          ranges: ranges && coats.length > 0,
          mask: water.bindings.roadMask.value < 0,
          trace: s.film.indirect.enabled,
          msaa: s.film.frame.samples,
          pixels: +((4 * diff) / before.length).toFixed(4),
          error: gl.getError(),
        });
      }
      delete water.draw;
      for (let t = 0; t < 1110; t++) g.session.tick({ throttle: 0.9 });
      v.render(1 / 60, 1, { seat: 'driver' });
      const modes = [];
      for (const quality of ['lite', 'sport', 'ultra']) {
        s.setQuality(quality);
        const { visor } = s.film;
        v.render(1 / 60, 1, { seat: 'driver' });
        const wet = visor.lens.visible || visor.pane.visible;
        v.render(1 / 60, 1, { seat: 'driver', reduced: true });
        const hidden = !(visor.pane.visible || visor.lens.visible);
        modes.push(wet && hidden && gl.getError() === 0);
      }
      const { cycles, total, travel } = r.player.pane;
      const speed = r.player.speed;
      const marks = r.sweep.water?.revision;
      const observed = [r.wet, !!water.grid, water.wet.value, s.uniforms.shower.value];
      g.leave();
      g.p.rival = 'solo';
      g.p.wet = false;
      await g.launch('trial');
      v.render(1 / 60, 1, { seat: 'driver' });
      const dry = [
        g.session.race.wet,
        water.wet.value,
        s.uniforms.shower.value,
        water.bindings.roadMask.value,
      ];
      return { data, observed, speed, marks, dry, modes, cycles, total, travel };
    });
    console.log(report);
    assert.deepEqual(report.modes, [true, true, true]);
    assert.ok(report.total > 1 && report.travel > 0.1);
    assert.equal(report.cycles, 0);
    assert.deepEqual(report.observed, [true, true, 1, 1]);
    assert.deepEqual(report.dry, [false, 0, 0, 0]);
    assert.ok(report.speed > 8 && report.marks > 20);
    for (const { quality, pixels, error, trace, mask, ranges } of report.data) {
      assert.ok(ranges);
      assert.equal(mask, trace);
      assert.equal(error, 0);
      assert.ok(pixels > 0.032, quality + ' wet reflections disappeared');
    }
  },
  { width: 1060, height: 628 },
);
