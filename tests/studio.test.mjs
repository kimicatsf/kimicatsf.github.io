import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mix } from '../tools/coast/capture/sound.mjs';
import { Snapshot } from '../coast/sound/snapshot.mjs';
import { Race } from '../coast/core/race.mjs';
import { Circuit } from '../coast/core/ground.mjs';

function linkedTools(t) {
  const folder = mkdtempSync(join(tmpdir(), 'kimi studio-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const tools = join(folder, 'Studio tools');
  symlinkSync(fileURLToPath(new URL('../tools/coast/', import.meta.url)), tools, 'junction');
  return { folder, tools };
}

test('bundle verification actually runs when invoked through a directory link', (t) => {
  const { tools } = linkedTools(t);
  const output = execFileSync(process.execPath, [join(tools, 'bundle.mjs'), '--check'], { encoding: 'utf8' });
  assert.match(output, /OK race\.html/);
  assert.match(output, /OK coast\/media\/mux\.js/);
});

test('a linked sound command writes exactly the same stereo frames as an imported mix', (t) => {
  const { tools, folder } = linkedTools(t);
  const race = new Race(new Circuit(), { mode: 'trial' });
  race.player.engine.rpm = 4200;
  const frame = Buffer.from(new Snapshot().take(race, {}).slice().buffer);
  const src = join(folder, 'test.states');
  const dest = join(folder, 'test.f32');
  writeFileSync(src, Buffer.concat(Array(12).fill(frame)));
  const log = execFileSync(process.execPath, [join(tools, 'capture/sound.mjs'), src, dest], {
    encoding: 'utf8',
  });
  assert.match(log, /12 frames/);
  const actual = readFileSync(dest);
  assert.equal(actual.length, 12 * 800 * 2 * Float32Array.BYTES_PER_ELEMENT);
  assert.deepEqual(actual, Buffer.from(mix(src).buffer));
});
