import assert from 'node:assert/strict';
import { visit } from './browser.mjs';
import { open, ready, action, wait } from './menu.mjs';
import { MOMENTS, atFrame } from '../../coast/core/moments.mjs';
const save = process.env.SHOTS;
const sizes = [
  [1376, 842],
  [1024, 768],
  [884, 620],
  [1135, 650],
  [1096, 620],
  [1095, 618],
  [844, 390],
  [667, 375],
  [560, 320],
  [547, 320],
  [490, 765],
  [456, 335],
  [450, 690],
  [400, 684],
  [320, 568],
  [390, 844],
  [1720, 920],
];
async function check(page, errors) {
  const shot = async (name) => {
    if (save) await page.screenshot({ path: save + '/moment-' + name + '.jpg', quality: 91 });
  };
  const tap = (name) => action(page, name);
  const show = (scene) => wait(page, scene);
  const view = async (which) => {
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
      );
      const measuring = await page.evaluate(() => {
        const controls = [...document.querySelectorAll('.screen button, .screen a')].filter(
          (el) => el.offsetWidth,
        );
        const below = (el) => el.closest('[data-scroll]');
        const outside = controls.filter((el) => {
          const r = el.getBoundingClientRect();
          if (below(el))
            return r.left < -0.5 || r.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1;
          return (
            r.left < -0.5 ||
            r.right > innerWidth + 1 ||
            r.bottom > innerHeight + 1 ||
            r.top < -0.5 ||
            !el.contains(document.elementFromPoint(r.x + r.width * 0.5, r.y + r.height * 0.5))
          );
        });
        return outside.map((el) => el.dataset.act || el.title || el.innerText);
      });
      await shot(which + '-' + width);
      assert.deepEqual(measuring, [], which + ' at ' + width + 'x' + height);
    }
  };
  await open(page);
  await page.waitForFunction(ready);
  await tap('events');
  await show('events');
  await view('events');
  await tap('moments');
  await show('moments');
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.ticket img')].every((el) => el.naturalWidth === 960),
  );
  await view('choice');
  const pick = async (name) => {
    const before = Date.now();
    await tap('jump-' + name);
    await page.waitForFunction(
      () =>
        window.club.scene === 'replay' ||
        window.club.failed ||
        (!window.club.starting && window.club.scene === 'moments'),
      null,
      { timeout: 60000 },
    );
    console.log(
      name,
      Date.now() - before,
      'ms',
      await page.evaluate(() => [window.club.scene, window.club.dom.notice.textContent]),
    );
    if (errors.length) throw Error(errors[0]);
    await show('replay');
    await page.waitForFunction(() => window.club.review.session.index === window.club.review.cursor);
    await shot(name);
  };
  await tap('jump-wet');
  await show('moment-load');
  await tap('back');
  await show('moments');
  for (const m of MOMENTS) {
    await pick(m.id);
    const info = () =>
      page.evaluate(() => {
        const { review: r, drive } = window.club;
        return [
          r.session.index,
          r.source.moment.id,
          r.session.race.wet,
          drive.venue.stage.conditions,
          r.session.race.you.rank,
          Math.round(r.session.race.player.speed * 3.6),
        ];
      });
    const meta = await info();
    assert.deepEqual(meta.slice(0, 4), [atFrame(m.frame), m.id, m.wet, m.sky]);
    if (m.id === 'sprint') await view('preview');
    await tap('rewind');
    await page.waitForFunction(() => window.club.review.session.index === window.club.review.mark - 600);
    await tap('mark');
    await page.waitForFunction(() => window.club.review.session.index === window.club.review.mark);
    assert.deepEqual(await info(), meta);

    const handoff = await page.evaluate(() => {
      const g = window.club;
      cancelAnimationFrame(g.frame);
      const shape = (r) =>
        JSON.stringify([
          r.ticks,
          r.you.rank,
          r.pack.map((c) => [
            c.x,
            c.y,
            c.z,
            c.u,
            c.steer,
            c.wheels.map((w) => [w.spin, w.load, w.water, w.temp.tread]),
          ]),
        ]);
      const expect = shape(g.review.session.race);
      g.act('take-over');
      const s = g.session,
        start = s.remaining;
      while (s.remaining) s.tick({ throttle: 1, steer: -0.2 });
      const equal = shape(s.race) === expect;
      const old = s.race.player.brake;
      for (let i = 0; i < 18; i++) s.tick({ brake: 1, steer: -0.36 });
      const result = {
        start,
        equal,
        old,
        brake: s.race.player.brake,
        practice: s.rewinds,
        edited: s.tape.edited,
        valid: !!s.window,
      };
      g.drive.draw(0.016, 1);
      return result;
    });
    await shot(m.id + '-owned');
    console.log(meta, handoff);
    assert.deepEqual(handoff, {
      start: 240,
      equal: true,
      old: handoff.old,
      brake: 1,
      practice: 1,
      edited: true,
      valid: true,
    });
    await page.evaluate(() => {
      const g = window.club;
      g.pause();
      g.frame = requestAnimationFrame(g.animate);
    });
    await show('paused');
    const resuming = Date.now();
    await tap('restart');
    await tap('again');
    await show('replay');
    await page.waitForFunction(() => window.club.review.session.index === window.club.review.mark);
    assert.deepEqual(await info(), meta);
    console.log('Retry with same film', Date.now() - resuming, 'ms');
    await tap('back');
    await show('moments');
    assert.ok(
      await page.evaluate(
        () =>
          !window.club.session &&
          !window.club.review &&
          window.club.drive.venue.stage.conditions === window.club.p.sky,
      ),
    );
    await tap('back');
    await show('home');
    assert.ok(
      await page.evaluate(
        () =>
          !window.club.session &&
          !window.club.review &&
          window.club.drive.venue.stage.conditions === window.club.p.sky,
      ),
    );
    await tap('events');
    await tap('moments');
    await show('moments');
  }
  console.log('Film start, cancel, camera, seek, handover and return verified.');
}
await visit(check);
