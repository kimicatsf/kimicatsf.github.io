import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { build } from 'esbuild';
import { chromium, webkit, firefox } from 'playwright';
import { reference } from './reference.mjs';

const files = {};
const wet = process.argv.includes('--wet');
for (const key of ['sunny', 'kiki', 'oscar']) {
  const raw = readFileSync(
    new URL('../../coast/media/' + key + (wet ? '-wet.bin' : '.bin'), import.meta.url),
  );
  files[key] = gunzipSync(raw).toString('base64');
}
const args = {
  files,
  wet,
  mode: process.argv.includes('--prix') ? 'prix' : 'sprint',
  seed: 770707,
};
const js = await build({
  entryPoints: [fileURLToPath(new URL('./reference.mjs', import.meta.url))],
  bundle: true,
  write: false,
  minify: true,
  target: 'es2022',
  globalName: 'coast',
  format: 'iife',
});
const expected = reference(args);
for (const [name, run] of Object.entries(expected))
  console.log(name, run.history.length, 'seconds', run.finish);
for (const type of [chromium, firefox, webkit]) {
  const browser = await type.launch(
    type === chromium && process.env.CHANNEL ? { channel: process.env.CHANNEL } : {},
  );
  try {
    const page = await browser.newPage();
    await page.addScriptTag({ content: js.outputFiles[0].text });
    const actual = await page.evaluate((data) => window.coast.reference(data), args);
    for (const [name, run] of Object.entries(expected)) {
      const other = actual[name];
      for (let j = 0; j < run.history.length; j++) {
        assert.deepEqual(
          other.history[j],
          run.history[j],
          type.name() + ' ' + name + ' tick ' + run.history[j][0],
        );
      }
      assert.equal(other.history.length, run.history.length);
      assert.deepEqual(other.finish, run.finish);
      assert.equal(other.contacts, run.contacts);
    }
    console.log(type.name(), browser.version(), 'matches Node', process.version);
  } finally {
    await browser.close();
  }
}
