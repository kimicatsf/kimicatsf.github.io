// Fit the opening screen before a WebGL context or sound device is
// needed. Use the shipped stylesheet with the real title and map.
import assert from 'node:assert/strict';
import { visit } from './browser.mjs';

const sizes = [
  [320, 320],
  [320, 568],
  [360, 740],
  [375, 667],
  [390, 844],
  [430, 932],
  [440, 400],
  [480, 320],
  [500, 440],
  [532, 622],
  [540, 960],
  [549, 300],
  [568, 320],
  [622, 676],
  [667, 375],
  [744, 694],
  [768, 1024],
  [780, 360],
  [844, 390],
  [884, 662],
  [932, 430],
  [960, 540],
  [1024, 768],
  [1280, 720],
  [1440, 900],
  [1920, 1080],
  [3440, 1440],
];
const html =
  '<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/coast/site/style.css"><main id="game" data-motion="off"></main>';
await visit(
  async (page) => {
    await page.evaluate(async () => {
      const [{ Circuit }, { diagram }, { home }] = await Promise.all([
        import('/coast/core/ground.mjs'),
        import('/coast/ui/map.mjs'),
        import('/coast/ui/home.mjs'),
      ]);
      const { Navigation } = await import('/coast/ui/nav.mjs');
      const game = document.getElementById('game');
      new Navigation({ scene: 'home', dom: { game }, gesture() {}, audio: { cue() {} } }, game);
      const road = new Circuit();
      document.getElementById('game').innerHTML = home({
        road,
        map: diagram(road),
        device: 'keys',
        p: { level: 0, sky: 'fog', imperial: true },
      });
      document.body.getBoundingClientRect();
      await document.fonts.ready;
      await Promise.all(Array.from(document.images, (el) => el.decode()));
    });
    for (const large of [false, true]) {
      if (large)
        await page.addStyleTag({
          content: `:root { font-size: calc(var(--base) * 1.2) }
      @media (min-aspect-ratio:3/2) { :root {--l:max(var(--side),48px); --r:max(var(--side),48px); --b:max(var(--roof),21px)}}
      @media (max-aspect-ratio:2/3) { :root {--t:max(var(--roof),54px); --b:max(var(--roof),34px)}}`,
        });
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        const faults = await page.evaluate(async () => {
          const rect = (query) => document.querySelector(query).getBoundingClientRect();
          const logo = document.querySelector('.brand img');
          await logo.decode();
          const list = [];
          const items = [];
          for (const el of document.querySelectorAll('a,button,.title h1,.title .eyebrow')) {
            const a = el.getBoundingClientRect();
            if (!a.width || !a.height) continue;
            const name = el.dataset.act || el.className || el.tagName;
            if (a.left < -0.9 || a.top < -0.9 || a.right > innerWidth + 0.9 || a.bottom > innerHeight + 0.9)
              list.push(name + ' off screen');
            for (const [other, b] of items) {
              if (Math.min(a.bottom - b.top, b.bottom - a.top, a.right - b.left, b.right - a.left) > 0.9)
                list.push(name + ' over ' + other);
            }
            items.push([name, a]);
          }
          if (rect('.brand img').width < (innerWidth < 360 ? 80 : 144)) list.push('signature scale');
          const start = rect('.action.start');
          if (
            rect('[data-act="garage"]').right > start.right + 1 ||
            rect('.start .end').right > start.right + 1
          )
            list.push('launch width');
          if (rect('.forelegs').width > 0 && rect('.forelegs').width < 29) list.push('paws too small');
          if (rect('.bar .tools').right > rect('.bar').right + 1) list.push('header safe area');
          return list;
        });
        assert.deepEqual(faults, [], `${width} × ${height} at ${large ? 120 : 100}% — ${faults.join(', ')}`);
      }
    }
    // On macOS with keyboard navigation off, WebKit leaves plain
    // Tab on the document body. Option-Tab visits links and buttons.
    await page.keyboard.press('Tab');
    if (await page.evaluate(() => document.activeElement === document.body))
      await page.keyboard.press('Alt+Tab');
    assert.ok(await page.evaluate(() => document.activeElement.matches('.brand, button')));
    await page.evaluate(() => document.activeElement.blur());
    for (const [key, target] of [
      ['ArrowDown', 'sprint'],
      ['ArrowDown', 'events'],
      ['ArrowRight', 'garage'],
    ]) {
      await page.keyboard.press(key);
      assert.equal(await page.evaluate(() => document.activeElement.dataset.act), target);
    }
    const ring = await page.evaluate(() => {
      const style = getComputedStyle(document.activeElement);
      return [style.outlineWidth, style.outlineOffset, style.outlineColor, style.boxShadow];
    });
    assert.deepEqual(ring.slice(0, 3), ['3px', '4px', 'rgb(50, 36, 27)']);
    assert.match(ring[3], /rgb\(255, 246, 229\)/);
    console.log(sizes.length * 2, 'title layouts, keyboard focus and supplied artwork');
  },
  { html },
);
