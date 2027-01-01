import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Stage } from '../coast/view/stage.mjs';
import { advectSky, conditions, setSky, SKY_ELEVATION } from '../coast/view/weather.mjs';
import { Vector3, Vector2 } from '../coast/vendor/engine.mjs';

const unit = (value) => ({ value });
function fakeStage() {
  const uniforms = { skyMap: unit(null), clockSeconds: unit(110), skyCoord: unit(new Vector2()) };
  for (const key of ['skyLight', 'skyFill', 'sun', 'sunColor', 'stratus', 'skyDrift', 'airDensity'])
    uniforms[key] = unit(new Vector3());
  const airlight = { marine: { uniforms: { polar: unit(new Vector3()) } }, local: { aerosol: unit(0) } };
  return {
    fx: {},
    maps: { pacific: 'warm', tide: 'cumulus' },
    uniforms,
    film: { cut: false, indirect: { airlight } },
    sun: Stage.prototype.sun,
    staticCascades: [],
  };
}
test('weather changes keep the photographed azimuth registered to the sun and reset temporal history', () => {
  const stage = fakeStage(),
    u = stage.uniforms;
  for (const key of [...Object.keys(conditions), 'day', 'sunrise']) {
    stage.film.cut = false;
    setSky(stage, key);
    const dir = u.sun.value;
    const [az, e] = conditions[key].direction;
    assert.equal(stage.conditions, key);
    assert.equal(stage.film.cut, true);
    assert.ok(Math.abs(dir.length() - 1) < 1e-9);
    assert.ok(Math.abs(dir.y - Math.sin(e)) < 1e-9);
    const uv = u.skyCoord.value;
    const a = e / (Math.PI * 0.5);
    assert.ok(Math.abs(uv.x + az / (2 * Math.PI) - (key === 'day' ? 0.5950927734375 : 0.6372)) < 1e-8);
    assert.ok(
      Math.abs(
        (uv.y * a) / (1 + (uv.y - 1) * a) - (key === 'day' ? SKY_ELEVATION / (Math.PI / 2) : 12.92 / 90),
      ) < 1e-8,
    );
    assert.ok(u.skyFill.value.y > 0);
    assert.equal(u.skyMap.value, key === 'day' ? 'cumulus' : 'warm');
    assert.equal(u.skyLight.value.x, key === 'day' ? 1 : 0);
    assert.equal(u.skyLight.value.y, key === 'dusk' ? 1 : 0);
  }
  assert.throws(() => setSky(stage, 'rain'), /Unknown sky/);
});
test('the high cloud sheet advects with the marine layer and cannot wander away in long drives', () => {
  const p = (t) => advectSky(new Vector3(), 'day', t);
  const a = p(0),
    b = p(0.001);
  assert.ok(Math.abs((b.x - a.x) * 1000 - 4.58) < 0.001);
  assert.ok(Math.abs((b.y - a.y) * 1000 - 1.31) < 0.001);
  for (let t = 0; t < 36000; t += 3.117) {
    assert.ok(p(t).distanceTo(a) < 2220);
    assert.ok(p(t).distanceTo(p(t + 0.016)) < 0.077);
  }
  assert.ok(p(148 + (2 * Math.PI) / 0.00431).distanceTo(p(148)) < 1e-7);
});
