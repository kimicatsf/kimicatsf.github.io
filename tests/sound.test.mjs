import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Race } from '../coast/core/race.mjs';
import { Circuit } from '../coast/core/ground.mjs';
import { Motor } from '../coast/sound/kernel.mjs';
import { Snapshot, WORDS, vehicleAt, wheelAt } from '../coast/sound/snapshot.mjs';

const code = new WebAssembly.Module(readFileSync(new URL('../coast/media/audio.wasm', import.meta.url)));
const newBus = (rate = 48000) => new Motor(code, rate);
function constant(rpm, load = 1, rate = 48000, view = {}) {
  const bus = newBus(rate);
  const race = new Race(new Circuit(), { mode: 'trial' });
  const c = race.player;
  c.engine.rpm = rpm;
  c.throttle = c.engine.load = c.engine.boost = load;
  bus.state.set(new Snapshot().take(race, view));
  return bus;
}
function render(bus, duration = 1) {
  const n = Math.round(bus.rate * duration),
    l = new Float32Array(n),
    r = new Float32Array(n);
  bus.play(l, r);
  return { l, r };
}
function power(x) {
  return x.reduce((s, v) => s + v * v, 0) / x.length;
}
// Single-bin measurement. The narrow peak at the firing frequency should
// follow 2 * rpm / 60 regardless of device sample rate.
function strength(x, hz, rate) {
  const step = (2 * Math.PI * hz) / rate;
  let a = 0,
    b = 0;
  for (let i = 0; i < x.length; i++) {
    a += Math.cos(i * step) * x[i];
    b += Math.sin(i * step) * x[i];
  }
  return (2 * (a * a + b * b)) / (x.length * x.length);
}
test('the checked-in mix runs without imports and accepts non-standard output lengths', () => {
  assert.equal(WebAssembly.Module.imports(code).length, 0);
  const bus = constant(5900);
  assert.equal(bus.state.length, WORDS);
  const clock = bus.api.memory.buffer;
  const l = new Float32Array(2054),
    r = new Float32Array(2054);
  l.fill(2);
  r.fill(2);
  bus.play(l, r, 1, 2053);
  for (const out of [l, r]) {
    assert.equal(out[0], 2);
    assert.equal(out[2053], 2);
    assert.ok(out.subarray(1, 2053).every((v) => Math.abs(v) <= 1));
  }
  bus.api.reset(bus.rate);
  const check = render(bus, 2052 / bus.rate);
  assert.deepEqual(l.subarray(1, 2053), check.l);
  assert.deepEqual(r.subarray(1, 2053), check.r);
  assert.equal(bus.api.memory.buffer, clock);
});
test('valve timing in audio follows actual crank speed across output formats', () => {
  for (const rate of [24000, 44100, 48000, 96000]) {
    for (const rpm of [3900, 6720]) {
      const bus = constant(rpm, 1, rate);
      const x = render(bus).l.subarray(rate / 2);
      const hz = rpm / 30,
        peak = strength(x, hz, rate);
      assert.ok(peak > power(x) * 0.15);
      assert.ok(peak > strength(x, hz + 12, rate) * 35);
      assert.ok(peak > strength(x, hz - 12, rate) * 35);
    }
  }
});
test('a closed throttle at the same rpm changes the combustion sound', () => {
  const coast = render(constant(6240, 0)).l;
  const driven = render(constant(6240)).l;
  assert.ok(power(driven) > power(coast) * 4);
});
test('the two ears and three microphone perspectives stay distinct', () => {
  const tracks = ['chase', 'hood', 'driver'].map((seat) => render(constant(5740, 1, 48000, { seat })));
  for (const { l, r } of tracks) {
    assert.ok(power(l.map((a, i) => a - r[i])) > power(l) * 0.0009);
  }
  for (const a of tracks)
    for (const b of tracks)
      if (a !== b) {
        assert.ok(power(a.l.map((x, i) => x - b.l[i])) > power(a.l) * 0.034);
      }
});
test('multiple physics ticks retain limiter duty, road contact and the strongest impact', () => {
  const r = new Race(new Circuit(), { mode: 'prix' }),
    snap = new Snapshot();
  const c = r.player;
  for (let i = 0; i < 4; i++) {
    c.engine.revCut = i === 1;
    c.engine.load = i === 1 ? 0 : 1;
    c.hit = i === 2 ? 4 : 0.5;
    c.wallHit = i === 2 ? -1 : 1;
    c.scrape = i === 2 ? 17 : 2;
    c.wheels[3].dq = i === 0 ? -2 : 1;
    snap.tick(r);
  }
  const a = snap.take(r);
  assert.ok(a.every(Number.isFinite));
  assert.equal(a[7], 7);
  const k = vehicleAt(0);
  assert.equal(a[k + 1], 0.75);
  assert.equal(a[k + 8], 0.25);
  assert.equal(a[k + 21], 4);
  assert.equal(a[k + 22], 17);
  assert.equal(a[k + 24], -1);
  assert.equal(a[wheelAt(3) + 7], 2);
  const b = snap.take(r);
  assert.equal(b[k + 21], 0);
  assert.equal(b[k + 22], 0);
});
