import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Film } from '../coast/view/post.mjs';
import { taps } from '../coast/view/temporal.mjs';
import { Matrix4, Object3D, PerspectiveCamera, Vector3 } from '../coast/vendor/engine.mjs';

const fixture = (float = true) => {
  const film = new Film({ extensions: { has: () => float }, setRenderTarget() {}, render() {} });
  film.resize(960, 540, 0, 0.88);
  const eye = new PerspectiveCamera(44, 16 / 9, 0.1, 7000);
  const render = (jitter = float) => {
    eye.updateMatrixWorld();
    const fixed = eye.projectionMatrix.clone();
    const aim = eye.projectionMatrixInverse.clone();
    film.temporal.offset(eye);
    assert.equal(eye.projectionMatrix.equals(fixed), !jitter);
    film.draw(eye, 1 / 60, { exposure: 1, bloom: 0, blur: 0.7, fade: 1 });
    assert.ok(eye.projectionMatrix.equals(fixed));
    assert.ok(eye.projectionMatrixInverse.equals(aim));
  };
  return { film, eye, render };
};

test('subpixel sampling is centred and does not move the logical camera', () => {
  assert.equal(new Set(taps.map((p) => p.join(','))).size, taps.length);
  for (const axis of [0, 1]) {
    assert.ok(Math.abs(taps.reduce((sum, p) => sum + p[axis], 0)) < 1e-8);
    assert.ok(taps.every((p) => Math.abs(p[axis]) < 0.55));
  }
  const { render, film } = fixture();
  for (let i = 0; i < 16; i++) {
    render();
    if (i)
      assert.ok(
        film.finish.uniforms.lastFromHere.value.elements.every(
          (v, i) => Math.abs(v - new Matrix4().elements[i]) < 1e-6,
        ),
      );
  }
});

test('reprojects each chassis into the previous frame even with both cars rotating', () => {
  const { film, eye, render } = fixture();
  const objects = (film.actors = [new Object3D(), new Object3D()]);
  const point = new Vector3(0.6, 0.19, -1.7);
  const sample = (m) => point.clone().applyMatrix4(m.matrixWorld).project(eye);
  eye.position.set(102, 1.92, -35);
  objects.forEach((actor, i) => {
    actor.position.set(102 + i * 2, 0.35, -41 - i * 6);
    actor.updateMatrixWorld();
  });
  render();
  const u = film.temporal.resolve.uniforms;
  assert.equal(u.confidence.value, 0);
  const screen = objects.map(sample);
  eye.rotation.y = 0.014;
  eye.position.z -= 0.74;
  objects.forEach((actor, i) => {
    actor.position.x += 0.013;
    actor.position.z -= i ? 0.24 : 0.72;
    actor.rotation.y = i ? 0.074 : -0.036;
    actor.updateMatrixWorld();
  });
  render();
  assert.ok(u.confidence.value > 0.45);
  objects.forEach((actor, i) => {
    const now = sample(actor);
    const predicted = now.applyMatrix4(u.vehicle.value[i]);
    assert.ok(predicted.distanceTo(screen[i]) < 1e-8);
  });
  film.cut = true;
  render();
  assert.equal(u.confidence.value, 0);
});

test('no sampling offset on displays without a renderable floating-point target', () => {
  const { film, render } = fixture(false);
  render();
  render();
  assert.ok(!film.temporal.active);
  assert.equal(film.finish.uniforms.source.value, film.frame.texture);
});

test('contact shadows stay at reduced resolution and release their buffers on the low setting', () => {
  const { film, render } = fixture(),
    indirect = film.indirect;
  film.resize(831, 507, 0, 0.93, 'sport');
  render();
  assert.equal(indirect.raw.width, Math.ceil(831 * 0.438));
  assert.equal(indirect.soft.height, Math.ceil(507 * 0.438));
  assert.equal(indirect.output.width, 831);
  assert.equal(film.temporal.resolve.uniforms.source.value, indirect.output.texture);
  film.resize(911, 517, 0, 0.81, 'ultra');
  render();
  assert.equal(indirect.soft.width, 456);
  assert.equal(indirect.raw.height, 259);
  assert.equal(indirect.uniforms.sectors.value, 3);
  assert.equal(indirect.uniforms.depthField.value, film.frame.depthTexture);
  film.resize(960, 540, 0, 0, 'lite');
  render(false);
  for (const t of [indirect.raw, indirect.soft, indirect.output]) assert.equal(t.width * t.height, 1);
  assert.equal(film.finish.uniforms.source.value, film.frame.texture);
  const fallback = fixture(false);
  fallback.film.resize(641, 403, 0, 0.81, 'ultra');
  fallback.render();
  assert.equal(fallback.film.indirect.enabled, false);
  assert.equal(fallback.film.indirect.output.width, 1);
});

test('glare pyramid follows the viewport and bypasses the low setting', () => {
  const { film } = fixture();
  const { scatter } = film;
  for (const [w, h, n] of [
    [1600, 900, 7],
    [727, 433, 6],
    [411, 806, 6],
    [80, 20, 2],
  ]) {
    film.resize(w, h, 0, 0.81, 'sport');
    assert.equal(scatter.count, n);
    const source = scatter.apply(film.frame);
    assert.equal(source, scatter.outward[0]);
    assert.equal(source.width, Math.ceil(w / 2));
    assert.equal(source.height, Math.ceil(h / 2));
  }
  film.resize(960, 540, 0, 0, 'lite');
  assert.equal(scatter.count, 0);
  assert.ok([...scatter.inward, ...scatter.outward].every((t) => t.width === 1 && t.height === 1));
  assert.equal(fixture(false).film.scatter.count, 0);
});
