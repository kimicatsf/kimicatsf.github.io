import test from 'node:test';
import assert from 'node:assert/strict';
import { rolling } from '../tools/coast/measure.mjs';
import { forcePoint, surfaceAt, surfaceName, Patches, instrumentFrame, WIDTH } from '../coast/ui/grip.mjs';
import { cycles, detailed, preferences, advance } from '../coast/core/options.mjs';

test('the live force vector is in each rolling frame and reaches the measured fraction of its ellipse', () => {
  for (const options of [{}, { gravel: 1 }, { split: true }, { cross: 0.09, grade: -0.07 }]) {
    const { c, tick } = rolling(options, 108, 4);
    const meter = new Patches();
    let abs = false;
    for (let t = 0; t < 150; t++) {
      tick({ brake: t > 30 ? 1 : 0, throttle: t < 24 ? 1 : 0, rack: t > 65 ? 0.057 : 0 });
      meter.read(c);
      for (let i = 0; i < 4; i++) {
        const p = meter.points[i],
          w = c.wheels[i];
        if (w.load < 3) continue;
        assert.equal(p.x, w.fy);
        assert.equal(p.y, -w.fx);
        assert.ok(Math.abs(Math.hypot(p.x / p.width, p.y / p.height) - w.utilization) < 1e-9);
        assert.ok(meter.limit >= Math.max(p.width, p.height));
        abs ||= p.abs;
      }
      if (t === 59) {
        assert.ok(meter.points.every((p) => p.y > 0));
        assert.ok(meter.points[0].height > meter.points[2].height);
        assert.ok(meter.points[1].height > meter.points[3].height);
      }
    }
    assert.ok(abs);
    const frozen = structuredClone(c);
    meter.read(c);
    assert.deepEqual(c, frozen);
    assert.equal(surfaceName(c), options.split ? 'Mixed' : options.gravel ? 'Gravel' : 'Asphalt');
  }
});
test('split grip, curbs, the verge and unloaded tires retain their own reading', () => {
  const { c } = rolling({ split: true }, 80);
  assert.equal(surfaceName(c), 'Mixed');
  const [l, r] = c.wheels;
  assert.equal(surfaceAt(l), 'Asphalt');
  assert.equal(surfaceAt(r), 'Gravel');
  assert.ok(forcePoint(l).width > forcePoint(r).width);
  l.ground.kerb = 0.72;
  r.ground.shoulder = 0.9;
  assert.equal(surfaceAt(l), 'Curb');
  assert.equal(surfaceAt(r), 'Verge');
  for (const w of c.wheels) w.load = 1;
  assert.equal(surfaceName(c), 'Airborne');
  assert.deepEqual(forcePoint(l), { x: 0, y: 0, width: 0, height: 0, use: 0, abs: false });
});
test('Tires is optional. The small contact view stays clear of the steering rail and radar', () => {
  const p = preferences({});
  assert.equal(p.hud, 'full');
  p.hud = advance(cycles.hud, p.hud);
  assert.equal(p.hud, 'grip');
  assert.ok(detailed(preferences(p)));
  assert.equal(detailed({ hud: 'off' }), false);
  for (const [w, h, padTop] of [
    [320, 568, 394],
    [375, 844, 610],
    [568, 320, 184],
    [844, 390, 232],
    [1200, 910, 650],
  ]) {
    const u = Math.max(0.6667, Math.min(w / 1380, h / 786));
    const f = instrumentFrame(
      { w, h, left: 11, top: 11, bottom: h - 12, padTop, scale: u, size: u, wide: w > 929 },
      true,
    );
    const end = f.y + (f.compact ? 144 : 196) * f.k;
    assert.ok(end < padTop);
    assert.ok(f.radarX - 53 * u > f.x + f.k * WIDTH || f.radarY - 53 * u > end);
  }
});
