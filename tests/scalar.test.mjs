import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sin, cos, tanRack, atan, atan2, exp, tanh, power } from '../coast/core/scalar.mjs';
import { randomStream, TAU } from '../coast/core/math.mjs';
import { LOCK } from '../coast/core/step.mjs';

function close(a, b) {
  if (!(Math.abs(a - b) < 4e-15 * Math.max(1, Math.abs(b)))) assert.fail(a + ' versus ' + b);
}

test('reproducible road oscillations and wheel angles stay accurate over the simulation range', () => {
  const random = randomStream(561);
  for (let i = 0; i < 6800; i++) {
    const theta = (random() - 0.5) * TAU * 12700;
    close(sin(theta), Math.sin(theta));
    close(cos(theta), Math.cos(theta));
    const q = (random() - 0.5) * 2 * LOCK;
    close(tanRack(q), Math.tan(q));
    const x = 2 * random() - 1,
      y = 2 * random() - 1;
    close(atan(y / x), Math.atan(y / x));
    close(atan2(y, x), Math.atan2(y, x));
  }
  for (let i = -25; i <= 25; i++) {
    const boundary = ((i + 0.5) * Math.PI) / 2;
    close(sin(boundary), Math.sin(boundary));
    close(cos(boundary), Math.cos(boundary));
  }
  for (const x of [0, 1, -1]) for (const y of [0, 1, -1]) close(atan2(y, x), Math.atan2(y, x));
});

test('tire loads, bank transitions, wake damping and stick response match their target functions', () => {
  const random = randomStream(718);
  for (let i = 0; i < 6200; i++) {
    const x = random() * 21;
    const a = random();
    const p = random() * 38;
    close(tanh(x - 10.5), Math.tanh(x - 10.5));
    close(exp(-p), Math.exp(-p));
    for (const k of [-0.16, -0.093 + a * 0.043]) close(power(0.21 + x, k), (0.21 + x) ** k);
    for (const k of [0.62, 1.365]) close(power(a, k), a ** k);
  }
  close(power(0, 0.62), 0);
  assert.ok(Number.isNaN(power(-1, 0.62)));
  assert.ok(Number.isNaN(power(Infinity, 0.62)));
});
