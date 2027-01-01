import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Stage, sampling, frameSamples, DETAIL } from '../coast/view/stage.mjs';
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

test('live antialiasing respects the common color and depth formats, including 4-only GPUs', () => {
  const gl = {
    RENDERBUFFER: 10,
    SAMPLES: 11,
    RGBA16F: 2,
    RGBA8: 3,
    DEPTH_COMPONENT24: 4,
    formats: { 2: [2, 8, 4], 3: [2], 4: [4] },
    getInternalformatParameter(target, format, pname) {
      assert.equal(target, 10);
      assert.equal(pname, 11);
      return this.formats[format] ? new Int32Array(this.formats[format]) : null;
    },
  };
  const hdr = frameSamples(gl, true, 8);
  assert.deepEqual(hdr, [4]);
  assert.deepEqual(frameSamples(gl, false, 8), []);
  assert.deepEqual(sampling(DETAIL.ultra, 1920, 1080, false, hdr), { samples: 0, aa: 0.94 });
  assert.deepEqual(sampling(DETAIL.ultra, 1920, 1080, true, hdr), { samples: 4, aa: 0.81 });
  gl.formats[4].push(2);
  assert.deepEqual(frameSamples(gl, true, 8), [4, 2]);
  assert.deepEqual(frameSamples(gl, false, 8), [2]);
  assert.deepEqual(frameSamples(gl, true, 2), [2]);
  gl.formats[2] = [];
  assert.deepEqual(frameSamples(gl, true, 8), []);
  delete gl.formats[4];
  assert.deepEqual(frameSamples(gl, false, 4), []);
  assert.deepEqual(frameSamples({}, true, 0), []);
});

test('live sampling budgets both landscape and portrait without changing the capture path', () => {
  for (const [w, h] of [
    [1920, 1080],
    [1080, 1920],
    [2468, 1388],
  ]) {
    assert.deepEqual(sampling(DETAIL.ultra, w, h, false, [4, 2]), { samples: 2, aa: 0.884 });
    assert.deepEqual(sampling(DETAIL.ultra, w, h, true, [4, 2]), { samples: 4, aa: 0.81 });
    assert.deepEqual(sampling(DETAIL.ultra, w, h, true, []), { samples: 0, aa: 0.94 });
    assert.deepEqual(sampling(DETAIL.sport, w, h, true, [4, 2]), { samples: 0, aa: 0.94 });
    assert.deepEqual(sampling(DETAIL.lite, w, h, true, [4, 2]), { samples: 0, aa: 0 });
  }
  for (const [w, h] of [
    [904, 420],
    [393, 852],
    [1398, 787],
  ]) {
    assert.deepEqual(sampling(DETAIL.lite, w, h, false, [4, 2]), { samples: 0, aa: 0.94 });
  }
  assert.deepEqual(sampling(DETAIL.ultra, 1280, 720, false, [4, 2]), { samples: 4, aa: 0.81 });
});

test('thin-lens radius vanishes at focus and doubles with pupil diameter', async () => {
  const { aperture } = await import('../coast/view/aperture.mjs');
  for (const clip of [0.024, 0.113, 0.76])
    for (const focus of [0.43, 5.22, 212]) {
      const far = 7000;
      const compute = (n) => aperture(focus, n, 0.052, 0.054, clip, far, 949);
      const r = (z, n = 2) => {
        const { shift, spread } = compute(n);
        const depth = (far / (far - clip)) * (1 - clip / z);
        return shift - spread * (1 - depth);
      };
      assert.ok(Math.abs(r(focus)) < 1e-8);
      assert.ok(Math.abs(r(focus * 0.5) + compute(2).radius) < 1e-8);
      assert.ok(Math.abs(r(far, 4) * 2 - r(far, 2)) < 1e-8);
      assert.ok(r(far) > 0 && r(focus * 0.756) < 0);
    }
});

test('showers follow each clock and restore its exact dry light on the next session', () => {
  const stage = fakeStage();
  const u = stage.uniforms;
  u.shower = unit(0);
  const rain = Stage.prototype.rain.bind(stage);
  setSky(stage, 'day');
  for (const key of ['dusk', 'fog', 'sunrise', 'day']) {
    setSky(stage, key);
    const dry = u.sunColor.value.clone();
    const photo = u.skyCoord.value.clone();
    const clear = u.airDensity.value;
    rain(true);
    assert.equal(u.shower.value, 1);
    assert.ok(u.sunColor.value.length() < dry.length());
    assert.ok(u.airDensity.value > clear);
    assert.ok(photo.equals(u.skyCoord.value));
    stage.film.cut = false;
    rain(true);
    assert.equal(stage.film.cut, false);
    setSky(stage, 'fog');
    assert.ok(u.airDensity.value > conditions.fog.haze);
    setSky(stage, key);
    rain(false);
    assert.ok(dry.equals(u.sunColor.value));
    assert.equal(u.airDensity.value, clear);
    assert.equal(u.shower.value, 0);
  }
});
