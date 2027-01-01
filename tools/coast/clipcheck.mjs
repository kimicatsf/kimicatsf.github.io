// Render a clip from an actual paused race and resume that exact race.
// CHANNEL=chrome node tools/coast/clipcheck.mjs
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { visit } from './browser.mjs';
import { open, ready, action, wait } from './menu.mjs';
const {
  SHOTS,
  CLIP,
  BROWSER = 'chromium',
  SHAPE = '1',
  DURATION = '0',
  PROFILE = '0',
  DISPLAY = '2',
  CAMERA = 'cinema',
  SECOND = '12',
  WEATHER = 'dry',
  SILENT,
  LAYOUT,
} = process.env;
const spec = { camera: CAMERA, second: +SECOND, wet: WEATHER === 'rain' };
async function check(page, errors) {
  page.on('response', (r) => {
    if (r.status() >= 400) console.log('Unsuccessful request', r.status(), r.url().slice(0, 145));
  });
  page.on('requestfailed', (q) => {
    if (!q.url().startsWith('blob:')) console.log('Failed', q.url().slice(0, 145), q.failure());
  });
  const tap = (name) => action(page, name);
  const shot = async (key) => {
    if (SHOTS) await page.screenshot({ path: SHOTS + '/cut-' + BROWSER + '-' + key + '.jpg', quality: 91 });
  };
  page.on('console', (m) => {
    if (m.type() === 'warning' && m.text().includes('Clip')) console.log(m.text().slice(0, 360));
  });
  await open(page);
  await page.waitForFunction(ready);
  const src = await page.evaluate(async ({ second, wet }) => {
    const g = window.club;
    const { Wheel, TestPad } = await import('/tools/coast/capture/tester.mjs');
    const pad = new TestPad();
    pad.connect();
    Object.assign(g.p, {
      steering: 'wheel',
      sky: wet ? 'dusk' : 'sunrise',
      wet,
      level: 0,
      quality: 'ultra',
      muted: true,
    });
    g.drive.apply();
    await g.launch('sprint', 77);
    cancelAnimationFrame(g.frame);
    const s = g.session,
      driver = new Wheel(s.race, { wait: 78 });
    for (let i = 0; i < Math.ceil((second + 9) * 120) && s.race.cooldown < 1.8; i++) {
      pad.move(driver.read());
      g.controls.poll();
      g.drive.liveStep();
    }
    const state = [s.tape.count, s.race.player.x, s.race.player.speed, s.race.you.rank];
    g.pause();
    g.frame = requestAnimationFrame(g.animate);
    return state;
  }, spec);
  await wait(page, 'paused');
  await tap('replay');
  await wait(page, 'replay');
  const index = await page.evaluate(({ camera, second }) => {
    const m = window.club.review;
    m.play(false);
    if (!m.choices.includes(camera)) throw Error('Unknown camera');
    m.seat = camera;
    m.cut();
    m.seek(Math.round(second * 120));
    return m.cursor;
  }, spec);
  await page.waitForFunction((idx) => window.club.review.session.index === idx, index);
  await page.keyboard.press('KeyK');
  await wait(page, 'clips');
  const clock = () =>
    page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    );
  await clock();
  await shot('setup');
  for (const [k, v] of Object.entries({
    shape: SHAPE,
    length: DURATION,
    profile: PROFILE,
    style: DISPLAY,
    audio: SILENT ? '0' : '1',
  }))
    await tap('clip-' + k + '-' + v);
  await clock();
  await shot('start');
  const range = await page.evaluate(() => window.club.editor.range);
  console.log('Range', range, 'Driver', src);
  if (LAYOUT) {
    const sizes = [
      [320, 568],
      [375, 812],
      [400, 760],
      [525, 620],
      [568, 320],
      [660, 384],
      [744, 367],
      [768, 1024],
      [812, 375],
      [904, 552],
      [1280, 720],
      [1440, 920],
    ];
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await clock();
      const bad = await page.evaluate(() =>
        [
          ...document.querySelectorAll(
            '.clips button,.clip-group,.clip-marks,.clip-panel,.clip-ruler,.clip-info,.cutting-room',
          ),
        ]
          .filter((x) => {
            const r = x.getBoundingClientRect();
            const area = x.matches('.clip-ruler') ? x.querySelector('input') : x;
            const inner = area.getBoundingClientRect();
            // The range thumb straddles the ends and the primary action has a clipped diagonal stripe.
            const over = x.matches('.action')
              ? x.querySelector('span').getBoundingClientRect().right > r.right - 4
              : area.scrollWidth > area.clientWidth + 2;
            return over || inner.left < -1 || inner.right > innerWidth + 1;
          })
          .map((x) => [x.dataset.act || x.className, x.scrollWidth - x.clientWidth]),
      );
      await shot(width + 'x' + height);
      assert.deepEqual(bad, [], 'Clip editor at ' + width);
    }
    await tap('clip-make');
    await page.waitForFunction(() => document.querySelector('.clip-status i')?.style.transform);
    await tap('clip-stop');
    await page.waitForFunction(() => !window.club.editor.task);
    assert.equal(await page.evaluate(() => !!window.club.editor.output), false);
  }
  const begin = Date.now();
  await tap('clip-make');
  await page.waitForFunction(() => !window.club.editor?.task || window.club.failed, null, {
    timeout: 180000,
  });
  await page.waitForFunction(
    () =>
      window.club.editor.error ||
      window.club.editor.video?.readyState >= 2 ||
      window.club.editor.video?.error,
    null,
    { timeout: 15000 },
  );
  await shot('finish');
  const finish = await page.evaluate(() => {
    const e = window.club.editor;
    return [e.error, e.output?.kind.ext, e.output?.file.size, e.output?.name];
  });
  console.log('Clip', finish, Date.now() - begin, 'ms');
  assert.equal(finish[0], '');
  assert.ok(finish[2] > 5000);
  const book = page.waitForEvent('download', { timeout: 12000 });
  await tap('clip-save');
  const d = await book;
  const bytes = await readFile(await d.path());
  assert.equal(bytes.byteLength, finish[2]);
  assert.equal(d.suggestedFilename(), finish[3]);
  if (finish[1] === 'mp4') assert.equal(bytes.subarray(4, 8).toString(), 'ftyp');
  else assert.equal(bytes.readUInt32BE(0), 0x1a45dfa3);
  if (CLIP) await writeFile(CLIP + '.' + finish[1], bytes);
  const watch = await page.evaluate(async () => {
    const v = window.club.editor.video;
    const info = () => [v.readyState, v.videoWidth, v.videoHeight, v.duration, v.error?.code];
    if (v.error) return info();
    await Promise.race([v.play().catch(() => {}), new Promise((r) => setTimeout(r, 2100))]);
    v.pause();
    return info();
  });
  console.log('Decode', watch);
  if (watch[4]) {
    assert.equal(await page.isVisible('.clip-picture canvas'), true);
    assert.ok((await page.textContent('.clip-info')).includes('video player'));
  } else {
    assert.deepEqual(watch.slice(1, 3), [range.width, range.height]);
    assert.ok(Math.abs(watch[3] - range.seconds) < 0.125);
  }
  await tap('clip-edit');
  await tap('clip-camera');
  await tap('back');
  await wait(page, 'replay');
  await page.waitForFunction((idx) => window.club.review.session.index === idx, index);
  assert.deepEqual(
    await page.evaluate(() => {
      const { session: s, review: m, drive, editor } = window.club;
      return [
        s.tape.count,
        s.race.player.x,
        s.race.player.speed,
        s.race.you.rank,
        m.cursor,
        m.playing,
        m.seat,
        !!editor,
        drive.venue.session === m.session,
      ];
    }),
    [...src, index, false, CAMERA, false, true],
  );
  await tap('back');
  await wait(page, 'paused');
  await tap('resume');
  await wait(page, 'race');
  await page.waitForFunction((n) => window.club.session.tape.count > n, src[0]);
  console.log('Original race resumed');
}
await visit(check, { width: 1440, height: 890 });
