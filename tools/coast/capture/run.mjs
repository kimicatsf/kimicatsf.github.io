import assert from 'node:assert/strict';
import { writeFileSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fps } from './recorder.mjs';
import { visit } from '../browser.mjs';
import { open, ready } from '../menu.mjs';
const [dest, file] = process.argv.slice(2);
if (!dest || !file)
  throw Error('Usage: node tools/coast/capture/run.mjs /path/to/output /path/to/config.json');
if (resolve(file) === resolve(dest + '.json')) throw Error('Use distinct config and output paths');
const options = { width: 1920, height: 1080, duration: 185, ...JSON.parse(readFileSync(file, 'utf8')) };
if (options.rawFile) options.raw = JSON.parse(readFileSync(resolve(dirname(file), options.rawFile), 'utf8'));
if (!Number.isFinite(options.duration) || options.duration <= 0 || options.duration > 900)
  throw Error('Invalid clip length');
async function record(page) {
  await open(page);
  await page.waitForFunction(ready);
  const start = await page.evaluate(async (config) => {
    const { Take } = await import('/tools/coast/capture/take.mjs');
    window.take = new Take(window.club, config);
    return window.take.load();
  }, options);
  console.log(start);
  const begin = Date.now();
  let first = true;
  for (;;) {
    const { audio, picture, log, ...summary } = await page.evaluate(() => window.take.pull(60));
    const flag = first ? 'w' : 'a';
    for (const [suffix, data] of [
      ['states', audio],
      ['264', picture],
    ])
      writeFileSync(dest + '.' + suffix, Buffer.from(data, 'base64'), { flag });
    first = false;
    const { done, frame, at, rank, speed, err } = summary;
    assert.equal(err, 0);
    if (done || !(frame % 600))
      console.log(
        frame,
        at.toFixed(3),
        's, P' + rank,
        (speed * 3.6).toFixed(1),
        'km/h, recording at',
        Math.round((1000 * frame) / (Date.now() - begin)),
        'fps',
      );
    if (done) {
      assert.equal(summary.frame, summary.packets);
      assert.equal(summary.ordered, true, 'Use a low latency encoder to avoid reordering');
      if (options.mustFinish) assert.ok(summary.finish, 'Incomplete race');
      if (!summary.finish) assert.equal(summary.frame, Math.round(options.duration * fps));
      console.log(summary);
      writeFileSync(
        dest + '.json',
        JSON.stringify({ start, summary, config: { ...options, raw: undefined }, log }),
      );
      break;
    }
  }
}
await visit(record, { file: 'coast.html', width: options.width, height: options.height });
