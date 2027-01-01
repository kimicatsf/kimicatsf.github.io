import assert from 'node:assert/strict';
import { test } from 'node:test';
import { coating, focus, paths, trace } from '../coast/view/objective.mjs';

const sag = (r, x) => (r ? Math.sign(r) * (Math.abs(r) - Math.sqrt(r * r - x * x)) : 0);
test('six optical elements focus an axial beam at infinity without intersecting', () => {
  const design = focus();
  for (let i = 0; i < design.length; i++) {
    const [r, t, , extent] = design[i];
    assert.ok(t > 0.15);
    assert.ok(!r || Math.abs(r) > extent);
    if (i + 1 === design.length) continue;
    const next = design[i + 1];
    for (let k = 0; k <= 64; k++) {
      const x = (k / 64) * Math.min(extent, next[3]);
      assert.ok(t + sag(next[0], x) - sag(r, x) > 0.15);
    }
  }
  const { a, b, c, d, pupils } = trace(design);
  assert.ok(Math.abs(a) < 1e-13);
  assert.ok(Math.abs(b - 46.36) < 0.01);
  assert.ok(Math.abs(a * d - b * c - 1) < 1e-12);
  const stop = pupils.find((x) => x.stop);
  assert.ok(Math.abs((2 * stop.extent) / stop.a - 6.61) < 0.005);
});

test('double reflections conserve the ray transfer determinant and respect all apertures', () => {
  const design = focus();
  const { b: focal } = trace(design);
  const actual = paths(design);
  assert.equal(actual.length, 28);
  const unique = new Set();
  for (const { i, j, frames, range, gain, loss } of actual) {
    unique.add(i * 100 + j);
    assert.ok(i > j && design[i][4] && design[j][4]);
    const { a, b, c, d, pupils } = trace(design, i, j);
    assert.equal(pupils.length, design.length + 2 * (i - j));
    assert.ok(Math.abs(a * d - b * c - 1) < 1e-10);
    assert.ok(range > 0 && gain > 0 && frames.length <= 8);
    assert.ok(loss.every((w) => w > 0 && w < 0.001));
    let count = 0;
    for (let s = 0; s < 0.8; s += 0.013) {
      for (let n = -45; n <= 45; n++) {
        const entrance = (n / 45) * 18 - s * 18;
        const observed = (a * entrance + b * s) / focal;
        const pass = pupils.every((p) => Math.abs(entrance * p.a + s * p.b) <= p.extent);
        const display = s < range && frames.every((p) => Math.abs(observed - p.at * s) <= p.extent);
        assert.equal(display, pass);
        if (display) count++;
      }
    }
    assert.ok(count > 0);
  }
  assert.equal(unique.size, 28);
});

test('a quarter-wave coating suppresses reflections near its design wavelength', () => {
  const residual = (lambda) => coating(1.67, 525, lambda);
  assert.ok(residual(525) < residual(440));
  assert.ok(residual(525) < residual(638));
  assert.ok(residual(525) > 0);
  assert.ok(Math.abs(coating(1.67, 525, 525, Math.sqrt(1.67))) < 1e-15);
});
