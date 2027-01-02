import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { plate, COMPACT } from '../coast/view/residency.mjs';
import { launchAssets } from '../coast/view/media.mjs';
import { ContactPrint } from '../coast/world/shade.mjs';

const load = (name) => readFileSync(new URL('../coast/media/' + name, import.meta.url));
function size(bytes) {
  const head = bytes.toString('ascii', 12, 16);
  if (head === 'VP8X') return [1 + bytes.readUIntLE(24, 3), 1 + bytes.readUIntLE(27, 3)];
  if (head === 'VP8L') {
    const n = bytes.readUInt32LE(21);
    return [(n & 16383) + 1, ((n >>> 14) & 16383) + 1];
  }
  assert.equal(head, 'VP8 ');
  return [bytes.readUInt16LE(26) & 16383, bytes.readUInt16LE(28) & 16383];
}

test('lower bandwidth artwork retains every cell and keeps the driver controls sharp', () => {
  let orig = 0,
    small = 0;
  for (const n of COMPACT) {
    const file = n + '.webp',
      a = load(plate(file, false)),
      b = load(plate(file, true));
    assert.deepEqual(
      size(a),
      size(b).map((x) => x * 2),
      file,
    );
    orig += a.length;
    small += b.length;
  }
  assert.ok(small < orig * 0.4);
  assert.equal(plate('controls.webp', true), 'controls.webp');
  assert.equal(plate('corona.webp', true), 'corona.webp');
});
test('the reduced ground atlas filters all four samples after plant placement', () => {
  const g = new ContactPrint();
  g.oval(0, 128, 7, 0.96);
  const { data, width } = g;
  const x = 307,
    y = 294;
  const v = (u, w) => data[u * 2 + w * 2 * width];
  const correct = Math.round((v(x, y) + v(x + 0.5, y) + v(x, y + 0.5) + v(x + 0.5, y + 0.5)) / 4);
  assert.ok(correct > 0);
  g.compact();
  assert.equal(g.width, width / 2);
  assert.equal(g.texture.image.data.length, data.length / 4);
  assert.equal(g.texture.image.data[x + y * g.width], correct);
  assert.equal(g.sample(0, 128), correct / 255);
  g.compact();
  assert.equal(g.width, width / 2);
});

import { baseline, Budget } from '../coast/view/budget.mjs';
const drive = (b, seconds, hz, racing = false) => {
  const changes = [];
  for (let i = 0; i < seconds * hz; i++) if (b.measure(1 / hz, racing)) changes.push([b.quality, b.scale]);
  return changes;
};

test('the unloaded refresh measurement rejects stalls and respects low refresh displays', () => {
  for (const hz of [30, 40, 50, 60, 90, 120, 144]) {
    const samples = Array.from(
      { length: 64 },
      (_, i) => 1 / hz + (i % 10 === 0 ? 0.013 : 0.0003 * Math.sin(i)),
    );
    assert.equal(baseline([0, 10, ...samples]), Math.min(60, hz));
  }
  assert.equal(baseline([0.035]), 60);
  const b = new Budget('auto');
  b.target = 30;
  assert.deepEqual(drive(b, 37, 30), []);
  assert.equal(b.quality, 'ultra');
});

test('a sustained drop changes the automatic resolution and leaves a fixed user setting alone', () => {
  for (const mode of ['ultra', 'sport', 'lite']) {
    const b = new Budget(mode, { mobile: true });
    assert.equal(b.compact, mode === 'lite');
    assert.deepEqual(drive(b, 30, 12), []);
    assert.equal(b.quality, mode);
  }
  const b = new Budget('auto');
  assert.equal(b.quality, 'ultra');
  for (let i = 0; i < 40; i++) {
    assert.deepEqual(drive(b, 1, 60), []);
    assert.equal(b.measure(i % 3 === 0 ? 2 : 1 / 48), false);
  }
  b.reset();
  assert.deepEqual(drive(b, 3.2, 47), [['sport', 1]]);
  assert.deepEqual(drive(b, 5, 60), []);
  assert.deepEqual(drive(b, 16, 17), [
    ['lite', 1],
    ['lite', 0.82],
    ['lite', 0.66],
  ]);
  assert.deepEqual(drive(b, 64, 90), []);
  assert.equal(b.beginRace(), false, 'idle time cannot promote a slow device');
  assert.deepEqual(drive(b, 18, 60, true), []);
  b.reset(); // The results and showroom attach their own sessions.
  assert.equal(b.beginRace(), true);
  assert.equal(b.scale, 0.82);
  assert.equal(b.beginRace(), false);
  assert.deepEqual(drive(b, 19, 60, true), []);
  assert.equal(b.beginRace(), true);
  assert.equal(b.scale, 1);
  assert.deepEqual(drive(b, 90, 120, true), []);
  assert.equal(b.beginRace(), false, 'two retries per Auto selection');
  b.set('ultra');
  assert.equal(b.quality, 'ultra');
  assert.equal(b.scale, 1);
});

test('the render scale applies to the capped viewport, including high pixel density phones', () => {
  const b = new Budget('auto', { mobile: true });
  assert.equal(b.compact, true);
  const sizes = [],
    levels = [];
  const stage = {
    quality: 'ultra',
    setQuality(mode, resize) {
      levels.push([mode, resize]);
      this.quality = mode;
    },
    resize(w, h, r) {
      sizes.push(w * h * r * r);
    },
  };
  b.fit(stage, 2532, 1170, 3);
  assert.ok(Math.abs(sizes[0] - 1100000) < 0.01);
  drive(b, 18, 8);
  b.fit(stage, 2532, 1170, 3);
  assert.ok(Math.abs(sizes[1] / sizes[0] - 0.66 ** 2) < 1e-8);
  b.set('sport');
  b.fit(stage, 0, 0);
  b.fit(stage, 412, 890, 2);
  assert.deepEqual(levels, [
    ['lite', false],
    ['sport', false],
  ]);
  assert.ok(Math.abs(sizes[2] - 412 * 890 * 1.35 ** 2) < 0.01);
  assert.equal(b.compact, true);
});

test('the progress bar measures the requested artwork once in each build', () => {
  const files = {
    'test.bin': ['abc', 10],
    'heights.webp': ['high', 273],
    'formula.glb': ['a', 19],
    'compact/formula.glb': ['b', 11],
    'moment-sprint.bin': ['abc', 140],
    'kiki-wet.bin': ['p', 88],
    'purr.bin': ['p', 12],
    'pit/hide.webp': ['sn', 74],
    'compact/pit/hide.webp': ['lite', 17],
    'pit/snow.bin': ['ball', 12],
    'compact/pit/snow.bin': ['mini', 2],
  };
  for (const compact of [false, true]) {
    const manifest = new Map(launchAssets(files, compact));
    assert.deepEqual(
      [...manifest.keys()],
      compact ? ['test.bin', 'compact/formula.glb'] : ['test.bin', 'heights.webp', 'formula.glb'],
    );
    assert.equal(
      [...manifest.values()].reduce((a, b) => a + b, 0),
      compact ? 21 : 302,
    );
  }
});

function raster(b, w = 390, h = 844, dpr = 3) {
  const stage = {
    quality: b.quality,
    resize(width, height, scale) {
      this.size = [Math.round(width * scale), Math.round(height * scale)];
    },
  };
  b.fit(stage, w, h, dpr);
  return stage.size;
}

test('a smooth compact run can sharpen the next grid without downloading full artwork', () => {
  const b = new Budget('auto', { mobile: true });
  assert.deepEqual(raster(b), [452, 979]);
  drive(b, 50, 60);
  assert.equal(b.beginRace(), false, 'only racing earns an upgrade');
  drive(b, 20, 60, true);
  assert.equal(b.beginRace(), false, 'short sessions stay at the lower scale');
  assert.deepEqual(drive(b, 30, 60, true), []);
  assert.deepEqual(raster(b), [452, 979], 'no resize within a healthy race');
  b.reset();
  assert.equal(b.beginRace(), true);
  assert.equal(b.quality, 'lite');
  assert.equal(b.compact, true);
  assert.deepEqual(raster(b), [527, 1139]);
  assert.deepEqual(raster(b, 844, 390), [1139, 527]);
  assert.deepEqual(raster(b, 390, 844, 1), [390, 844]);
  const [w, h] = raster(b, 1800, 1200);
  assert.ok(Math.abs(w * h - 1.1e6) < 2000);
  assert.deepEqual(raster(b), [527, 1139]);
  assert.deepEqual(drive(b, 3, 48, true), [['lite', 1]], 'return extra pixels first');
  assert.deepEqual(raster(b), [452, 979]);
  drive(b, 70, 60, true);
  assert.equal(b.beginRace(), false, 'a rejected increase is not retried');
  b.set('lite');
  assert.deepEqual(raster(b), [452, 979]);
  drive(b, 90, 60, true);
  assert.equal(b.beginRace(), false);
});

test('Auto respects device limits, transient recovery and severe pressure on the sharper grid', () => {
  for (const [device, hz] of [
    [{ mobile: true, cores: 4 }, 60],
    [{ mobile: true, memory: 2 }, 60],
    [{ mobile: true }, 30],
    [{ mobile: false, cores: 2 }, 60],
  ]) {
    const b = new Budget('auto', device);
    b.target = hz;
    assert.deepEqual(raster(b), [452, 979]);
    drive(b, 50, hz, true);
    assert.equal(b.beginRace(), false);
  }
  const b = new Budget('auto', { mobile: true });
  raster(b);
  drive(b, 30, 60, true);
  drive(b, 1.1, 47, true);
  assert.equal(b.beginRace(), false, 'recent pressure cancels the upgrade');
  drive(b, 30, 60, true);
  assert.equal(b.beginRace(), true);
  assert.deepEqual(raster(b), [527, 1139]);
  assert.deepEqual(drive(b, 2, 25, true), [['lite', 0.82]]);
  assert.deepEqual(raster(b), [371, 803]);
  drive(b, 26, 60, true);
  b.set('auto');
  raster(b);
  assert.equal(b.beginRace(), false, 'no pending upgrade after changing settings');
});
