// Exercise the real mobile renderer and the transition into a second race.
// Synthetic timing samples make this a state/resize test, not a phone benchmark.
import assert from 'node:assert/strict';
import { visit } from './browser.mjs';
import { open, ready } from './menu.mjs';

await visit(
  async (page) => {
    await open(page);
    await page.waitForFunction(ready);
    const sizes = await page.evaluate(async () => {
      const g = window.club;
      cancelAnimationFrame(g.frame);
      const d = g.drive;
      const b = d.budget;
      b.target = 60;
      const size = () => {
        if (g.scene !== 'race' || !b.compact || b.quality !== 'lite') throw Error('Expected a compact race');
        d.draw(1 / 60, 1);
        const gl = d.venue.stage.renderer.getContext();
        if (gl.getError() !== gl.NO_ERROR) throw Error('WebGL error after resize');
        return [gl.drawingBufferWidth, gl.drawingBufferHeight];
      };
      const grid = async () => {
        await g.launch('sprint', 77);
        return size();
      };
      const lap = (seconds, hz) => {
        for (let i = 0; i < seconds * hz; i++) {
          if (b.measure(1 / hz, true)) d.apply();
        }
        return size();
      };
      return [
        await grid(),
        lap(30, 60),
        await grid(),
        lap(3, 48),
        lap(3, 25),
        lap(17, 60),
        await grid(),
        lap(30, 60),
        await grid(),
      ];
    });
    const base = [452, 979],
      extra = [527, 1139],
      low = [371, 803];
    assert.deepEqual(sizes, [base, base, extra, base, low, low, base, base, base]);
    console.log('Mobile Auto through four starts', sizes);
  },
  {
    width: 390,
    height: 844,
    context: { hasTouch: true, deviceScaleFactor: 3 },
    init: () => {
      Object.defineProperty(navigator, 'hardwareConcurrency', { value: 8, configurable: true });
      Object.defineProperty(navigator, 'deviceMemory', { value: 8, configurable: true });
    },
  },
);
