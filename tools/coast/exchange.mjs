import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { visit } from './browser.mjs';
import { action, wait, open, ready } from './menu.mjs';
import { testLap } from './controls.mjs';
import { Circuit } from '../../coast/core/ground.mjs';
import { Session } from '../../coast/session.mjs';
import { readCard } from '../../coast/core/postcard.mjs';
import { timer } from '../../coast/ui/kit.mjs';

const road = new Circuit();
const wet = process.env.WET === '1';
const drive = new Session(road, { mode: 'trial', wet });
const input = [];
testLap(road, { session: drive, ticks: 30, report: (_, cmd) => input.push(cmd) });
const t = drive.race.you.finish;
const bytes = drive.tape.ghost();
const verified = async (page) => {
  await wait(page, 'cards');
  await page.waitForFunction(() => window.club.cards?.trip && !window.club.cards.busy, null, {
    timeout: 20000,
  });
};

async function verify(page) {
  page.setDefaultTimeout(12500);
  const tap = (x) => {
    if (process.env.STEPS) console.log('click', x);
    return action(page, x);
  };
  const scene = (x) => wait(page, x);
  const esc = () => page.keyboard.press('Escape');
  const g = (fn) => page.evaluate(fn);
  await open(page);
  await page.waitForFunction(ready);
  await page.evaluate(
    async ({ raw, wet }) => {
      const g = window.club;
      Object.assign(g.p, { reduced: true, rival: 2, wet, sky: wet ? 'dusk' : g.p.sky });
      await g.launch('trial');
      cancelAnimationFrame(g.frame);
      for (const sample of raw) g.session.tick(sample);
      for (let i = 0; i < 230; i++) g.session.tick({});
      g.drive.race(0.01, performance.now());
      g.frame = requestAnimationFrame(g.animate);
    },
    { raw: input, wet },
  );
  await scene('results');
  const original = await g(() => window.club.report.time);
  assert.equal(original, t);
  await tap('cards');
  await verified(page);
  const download = async () => {
    const preparing = page.waitForEvent('download', { timeout: 12000 });
    await tap('save-card');
    const file = await preparing;
    assert.ok(file.suggestedFilename().startsWith('Kimi_Lap_' + timer(t).replace(/\D/g, '') + '_'));
    const exported = await readFile(await file.path());
    assert.equal(Buffer.compare(readCard(exported), bytes), 0);
    assert.equal(exported.readUInt32BE(16), 1440);
    assert.equal(exported.readUInt32BE(20), 1800);
    return exported;
  };
  const own = await download();
  if (process.env.OUTPUT) await writeFile(process.env.OUTPUT, own);
  await tap('next-shot');
  await verified(page);
  assert.equal(await g(() => window.club.cards.index), 1);
  const next = await download();
  assert.ok(!own.equals(next));
  await esc();
  await scene('results');
  assert.equal(await g(() => window.club.report.time), t);
  await tap('choose-event');
  await scene('events');
  await tap('cards');
  await verified(page);
  assert.equal(await g(() => window.club.cards.choice), 'best');
  assert.equal(Buffer.compare(readCard(await download()), bytes), 0);
  const insert = async (buffer) => {
    const choose = page.waitForEvent('filechooser');
    await tap('load-card');
    await (await choose).setFiles({ buffer, mimeType: 'image/png', name: 'another.png' });
  };
  await insert(Buffer.from([137, 80, 78, 71]));
  await page.waitForFunction(() => window.club.dom.notice.textContent.includes('original'));
  await verified(page);
  assert.equal(await g(() => !!window.club.guest), false);
  const visitor = process.env.INPUT ? await readFile(process.env.INPUT) : own;
  await insert(visitor);
  await page.waitForFunction(() => !!window.club.guest);
  await verified(page);
  const report = () =>
    g(() => {
      const { cards, guest, journal, p } = window.club;
      return [cards.choice, p.rival, guest.duration, guest.trace.clean, journal.data.finishes];
    });
  assert.deepEqual(await report(), ['guest', 'guest', t, true, 1]);
  await tap('watch-card');
  await scene('replay');
  await page.waitForFunction(() => window.club.review.cursor > 6);
  await g(() => {
    const m = window.club.review;
    m.play(false);
    m.seek(1135);
  });
  await page.waitForFunction(() => window.club.review.session.index === 1135);
  await page.keyboard.press('o');
  await scene('photo');
  await page.waitForFunction(() => !!window.club.lab?.p.mm);
  await esc();
  await scene('replay');
  assert.equal(await g(() => window.club.review.cursor), 1135);
  await esc();
  await verified(page);
  assert.deepEqual(await report(), ['guest', 'guest', t, true, 1]);
  await g(() => {
    const g = window.club;
    const launch = g.launch.bind(g);
    g.launch = async (...args) => {
      await launch(...args);
      cancelAnimationFrame(g.frame);
    };
  });
  await tap('race-card');
  await scene('race');
  assert.equal(await g(() => window.club.session.options.versus), 'guest');
  assert.equal(await g(() => window.club.session.race.wet), wet);
  const result = await page.evaluate((raw) => {
    const g = window.club,
      s = g.session;
    cancelAnimationFrame(g.frame);
    const same = s.target === g.guest && s.target.tape.options.wet === s.race.wet;
    let max = 0;
    for (let i = s.tape.count; i < raw.length; i++) {
      s.tick(raw[i]);
      if (i % 80) continue;
      const shadow = s.target.at(s.race.ticks);
      if (shadow)
        max = Math.max(max, Math.abs(s.race.player.x - shadow.x), Math.abs(s.race.player.z - shadow.z));
    }
    return { same, max, time: s.race.you.finish, count: s.tape.count };
  }, input);
  console.log({ PNG: own.length, exported: t, ...result });
  assert.ok(result.same);
  assert.ok(result.max < 0.001);
  assert.equal(result.time, t);
}

await visit(verify, { file: 'race.html', width: 1320, height: 780 });
