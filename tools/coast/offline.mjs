// Open the delivered file itself. No HTTP server and no test branch in
// the application. Exercise the inline worklet and a full ghost scan.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { chromium, webkit, firefox } from 'playwright';
import { action } from './menu.mjs';

const type = process.env.BROWSER || 'chromium';
const engine = { chromium, webkit, firefox }[type];
const src = pathToFileURL(process.argv[2]).href;
const browser = await engine.launch(
  engine === chromium
    ? { channel: process.env.CHANNEL || undefined, args: ['--enable-gpu', '--ignore-gpu-blocklist'] }
    : {},
);
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
    hasTouch: !!process.env.TOUCH,
  });
  page.setDefaultTimeout(18000);
  const errors = [],
    external = [];
  page.on('pageerror', (error) => {
    console.log(String(error).slice(0, 290));
    errors.push(error.message);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 320));
    if (m.type() === 'error' || process.env.DEBUG) console.log(m.type(), m.text().slice(0, 175));
  });
  page.on('request', (req) => {
    const url = req.url();
    if (url !== src && !/^(blob|data):/.test(url)) external.push(url.slice(0, 200));
  });
  await page.route(/^https?:/, (r) => r.abort());
  // Inspect which sound path actually connects to the speakers on file:.
  await page.addInitScript(() => {
    window.audioPath = new Set();
    const connect = window.AudioNode.prototype.connect;
    window.AudioNode.prototype.connect = function (...args) {
      window.audioPath.add(this.constructor.name);
      return connect.apply(this, args);
    };
  });
  const t = Date.now();
  await page.goto(src);
  const scene = (x) => page.locator('#game[data-scene="' + x + '"]').waitFor();
  const tap = (x) => action(page, x);
  const back = () => page.keyboard.press('Escape');
  await scene('home');
  await page.waitForFunction(
    () =>
      document.querySelector('#loading').getAttribute('aria-valuenow') === '100' ||
      document.querySelector('#game').dataset.scene === 'lost',
  );
  assert.equal(await page.locator('#game').getAttribute('data-scene'), 'home');
  const ms = Date.now() - t;
  const images = await page.evaluate(async () => {
    await document.fonts.ready;
    return (
      [...document.images].every((x) => x.complete && x.naturalWidth > 0) &&
      document.fonts.check('550 94px Fraunces')
    );
  });
  assert.ok(images);
  await tap('settings');
  await tap('about');
  assert.match(await page.locator('.post').innerText(), /That’s why I drive/);
  await tap('sill');
  await page.waitForFunction(() => window.audioPath.has('AudioBufferSourceNode'));
  await back();
  await scene('settings');
  await back();
  await tap('events');
  await tap('cards');
  const ready = async () => {
    await scene('cards');
    await page.waitForFunction(
      () => document.querySelector('.cards canvas')?.getAttribute('aria-busy') === 'false',
    );
    await page.waitForFunction(() => document.querySelector('[data-act="race-card"]')?.disabled === false);
    return page.locator('.card-time').textContent();
  };
  const sunny = await ready();
  assert.match(sunny, /^2:23\./);
  let guest;
  if (process.argv[3]) {
    await page.locator('.cards input').setInputFiles(process.argv[3]);
    await page.waitForFunction(() => document.querySelector('.card-task')?.textContent.includes('Visitor'));
    guest = await ready();
  }
  await tap('race-card');
  await scene('race');
  await page.keyboard.down('w');
  await page.waitForTimeout(5100);
  await page.keyboard.up('w');
  await page.keyboard.down('s');
  await page.waitForTimeout(380);
  await page.keyboard.up('s');
  await back();
  await scene('paused');
  await tap('replay');
  await scene('replay');
  await page.keyboard.press('o');
  await scene('photo');
  await back();
  await scene('replay');
  await back();
  await scene('paused');
  const audio = await page.evaluate(() => Array.from(window.audioPath));
  assert.ok(audio.includes('AudioWorkletNode') || audio.includes('ScriptProcessorNode'));
  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  console.log({ type, ms, sunny, guest, audio, external });
} finally {
  await browser.close();
}
