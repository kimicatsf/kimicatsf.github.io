import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crc32, gunzipSync } from 'node:zlib';
import { Circuit } from '../coast/core/ground.mjs';
import { Session } from '../coast/session.mjs';
import { testLap } from '../tools/coast/controls.mjs';
import {
  MAX_CARD,
  writeCard,
  readCard,
  raceCard,
  broken,
  missing,
  oversized,
  incompatible,
  invalid,
} from '../coast/core/postcard.mjs';

const image = readFileSync(new URL('../assets/favicon.png', import.meta.url));
const input = new Uint8Array(gunzipSync(readFileSync(new URL('../coast/media/kiki.bin', import.meta.url))));
const road = new Circuit();

test('a lap card preserves every PNG byte, adding only a standard private chunk of commands', () => {
  const raw = writeCard(image, input);
  const data = Buffer.from(raw);
  const at = image.length - 12;
  assert.deepEqual(data.subarray(0, at), image.subarray(0, at));
  assert.deepEqual(data.subarray(-12), image.subarray(-12));
  assert.equal(data.readUInt32BE(at), input.length);
  assert.equal(data.toString('ascii', at + 4, at + 8), 'kiMi');
  assert.equal(data.readUInt32BE(at + 8 + input.length), crc32(data.subarray(at + 4, at + 8 + input.length)));
  assert.deepEqual(data.subarray(at + 8, at + 8 + input.length), Buffer.from(input));
  const offset = Buffer.concat([Buffer.alloc(37), data, Buffer.alloc(54)]);
  const run = readCard(offset.subarray(37, 37 + data.length));
  offset.fill(255);
  assert.deepEqual(run, input);
  assert.equal(run.buffer.byteLength, input.length);
});
test('stripped, oversized, outdated, incomplete and damaged cards fail before simulation', () => {
  const raw = writeCard(image, input);
  assert.throws(() => readCard(image), Error(missing));
  assert.throws(() => writeCard(raw, input), Error(broken));
  const huge = new Uint8Array(MAX_CARD);
  huge.set(raw);
  assert.throws(() => readCard(huge), Error(oversized));
  const old = input.slice();
  old[7]--;
  assert.throws(() => readCard(writeCard(image, old)), Error(incompatible));
  for (const position of [9, 21, 1143, image.length - 12, image.length + 99, raw.length - 1]) {
    const x = raw.slice();
    x[position] ^= 1;
    assert.throws(() => readCard(x), Error(broken));
  }
  for (const n of [8, 42, raw.length - 1]) assert.throws(() => readCard(raw.subarray(0, n)), Error(broken));
  const dup = Buffer.concat([raw.subarray(0, -12), raw.subarray(image.length - 12)]);
  assert.throws(() => readCard(dup), Error(broken));
});
test('a valid lap is re-driven with progress, and a cancelled verification stops at a checkpoint', async () => {
  const session = new Session(road, { mode: 'trial' });
  testLap(road, { session, ticks: 32 });
  const card = writeCard(image, session.tape.ghost());
  let state = 0;
  const lap = await raceCard(road, card, (p) => {
    assert.ok(p > state && p <= 1);
    state = p;
  });
  assert.equal(lap.duration, session.race.you.finish);
  assert.equal(Buffer.compare(lap.tape.ghost(), session.tape.ghost()), 0);
  const end = session.tape.count;
  for (let i = 0; i < 391; i++) session.tick({});
  assert.equal(Buffer.compare(session.tape.ghost(end), lap.tape.ghost()), 0);
  assert.throws(() => session.tape.ghost(end + 901), RangeError);
  assert.equal(state, 1);
  assert.deepEqual(lap.splits, session.race.you.splits);
  for (const d of [0, 41, 805, 2500, 3484, 4113]) assert.equal(lap.timeAt(d), session.log.now.timeAt(d));
  const cancelled = new globalThis.DOMException('Closed', 'AbortError');
  await assert.rejects(
    raceCard(road, card, () => {
      throw cancelled;
    }),
    (e) => e === cancelled,
  );
});
test('finish alone cannot certify a lap that exceeded track limits', async () => {
  const session = new Session(road, { mode: 'trial' });
  // Hold left through the launch bend, then let the driver recover.
  // Merely sampling the keyboard infrequently can still produce a clean lap.
  testLap(road, {
    session,
    ticks: 24,
    report(race, input) {
      if (race.ticks >= 400 && race.ticks < 485) input.steer = -1;
    },
  });
  assert.ok(session.race.finished && !session.log.now.clean);
  assert.equal(session.log.now.issue, 'Track limits');
  await assert.rejects(raceCard(road, writeCard(image, session.tape.ghost())), Error(invalid));
  await assert.rejects(raceCard(road, writeCard(image, input.slice(0, 160))), Error(invalid));
});
