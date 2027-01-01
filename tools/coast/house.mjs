// Test the complete site links offline, including an unmodified GP77
// challenge, and offer a working 2D exit on unsupported graphics hardware.
import assert from 'node:assert/strict';
import { visit } from './browser.mjs';
import { action, open, ready, wait } from './menu.mjs';
import { read } from './bundle.mjs';

const code = read('gp/family.js')
  .toString()
  .match(/code: '(GP77-[\w-]+)'/)[1];
await visit(
  async (page) => {
    page.setDefaultTimeout(14000);
    const follow = async (file, from = '') => {
      const nav = page.locator(from + ' a[href="' + file + '"]:visible').first();
      await nav.click();
      await page.waitForURL('**/' + file);
    };
    const arrived = async () => {
      await open(page);
      await page.waitForFunction(ready);
      await wait(page, 'home');
    };
    const tap = (x) => action(page, x);
    await follow('race.html');
    await arrived();
    await tap('settings');
    await tap('about');
    await follow('about.html');
    await follow('race.html');
    await arrived();
    await tap('settings');
    await tap('about');
    await follow('race-arcade.html');
    await page.locator('#home').waitFor();
    assert.equal(await page.locator('#event-title').textContent(), 'Bay Rush');
    const inbound = new URL('race.html?test=1#' + code, page.url());
    await page.goto(inbound.href, { waitUntil: 'commit' });
    await page.waitForURL(
      (url) => url.pathname === '/race-arcade.html' && url.hash === '#' + code && url.search === '?test=1',
    );
    await page.locator('#home').waitFor();
    assert.equal(await page.locator('#event-title').textContent(), 'Time Trial');
    assert.match(await page.locator('#event-desc').textContent(), /Beat your friend/);
    await follow('index.html');
    await page.setViewportSize({ width: 360, height: 680 });
    await follow('race.html');
    await arrived();
    await tap('settings');
    await tap('about');
    const reduced = await page.evaluate(() => {
      const { p } = window.club;
      const current = p.reduced;
      p.reduced = false;
      return current;
    });
    await tap('sill');
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll('.sill .rim')].filter((path) => path.getAttribute('d')).length === 2,
    );
    await page.waitForFunction(() => !document.querySelector('.sill .rim').getAttribute('d'));
    await page.evaluate(() => {
      window.club.p.reduced = true;
    });
    await tap('sill');
    assert.equal(await page.locator('.sill .answer').innerText(), 'Mrrp!');
    assert.equal(await page.locator('.sill .rim').first().getAttribute('d'), '');
    await page.evaluate((v) => {
      window.club.p.reduced = v;
    }, reduced);
    await follow('race-classic.html');
    await page.locator('h1').waitFor();
    assert.match(await page.title(), /Classic/);
    await follow('race.html');
    await arrived();
    // Navigate from a fresh page without waking a sound device on exit.
    // Test the nested logo target and the keyboard's native link path.
    const brand = page.locator('a.brand[href="index.html"]');
    await page.keyboard.press('Tab');
    await brand.focus();
    await brand.evaluate((a) => {
      const key = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, code: 'Enter' });
      if (!a.dispatchEvent(key)) throw Error('Native link activation was cancelled');
      window.addEventListener('pagehide', () => {
        sessionStorage.setItem('sound-on-exit', window.club.audio.ctx ? 'running' : 'quiet');
      });
    });
    await brand.locator('img').click();
    await page.waitForURL('**/index.html');
    assert.equal(await page.evaluate(() => sessionStorage.getItem('sound-on-exit')), 'quiet');
    console.log('Home · About · Grand Prix · GP77 guest · Classic · Home');
  },
  { file: 'index.html' },
);

await visit(
  async (page, errors) => {
    await page.locator('#game[data-scene=lost]').waitFor({ timeout: 7500 });
    assert.ok(
      errors.length > 0 && errors.every((m) => /WebGL|context|graphics/i.test(m)),
      errors.join('\n').slice(0, 440),
    );
    errors.length = 0;
    await page.locator('.left-menu a[href="race-classic.html"]').click();
    await page.waitForURL('**/race-classic.html');
    assert.match(await page.title(), /Classic/);
    console.log('2D link works without WebGL 2');
  },
  {
    init: () => {
      const get = window.HTMLCanvasElement.prototype.getContext;
      window.HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
        if (kind === 'webgl2') return null;
        return get.call(this, kind, ...rest);
      };
    },
  },
);

await visit(
  async (page, errors) => {
    await page.locator('#unavailable').waitFor({ timeout: 5000 });
    assert.ok(
      errors.every((m) => /failed to load|404|script|module|network/i.test(m)),
      errors.join('\n').slice(0, 330),
    );
    errors.length = 0;
    await page.locator('#unavailable a[href="race-classic.html"]').click();
    await page.waitForURL('**/race-classic.html');
    console.log('2D link works without the game script');
  },
  {
    route: async (r, url) => {
      if (url.pathname !== '/coast/site/code.js') return false;
      await r.fulfill({ status: 404, body: 'Not found' });
      return true;
    },
  },
);
