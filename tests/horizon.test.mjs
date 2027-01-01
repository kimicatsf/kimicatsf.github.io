import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../coast/vendor/engine.mjs';
import { randomStream, TAU } from '../coast/core/math.mjs';
import { bridgeLand } from '../coast/world/ridge.mjs';
import { waterSurface } from '../coast/world/horizon.mjs';
import { marin } from '../coast/world/marin.mjs';
import { Circuit } from '../coast/core/ground.mjs';
import { seaLevel } from '../coast/world/seaway.mjs';

// Run the actual angle selection on a wide range of camera poses.
// Include oblique side mirrors, an overhead photo and a lens looking
// straight up. Require every visible vertex in the selected range.
function setup() {
  const stage = { scene: new T.Scene(), uniforms: {} };
  const mesh = new T.Mesh(new T.BufferGeometry());
  mesh.layers.set(1);
  const island = marin(stage, new Circuit(), { grassMap: { value: null } });
  waterSurface(stage, mesh);
  const frustum = new T.Frustum(),
    camera = new T.PerspectiveCamera();
  camera.layers.enable(1);
  const view = { volume: frustum, planes: frustum.planes, camera, main: true };
  const matrix = new T.Matrix4();
  function look(x, y, z, yaw, tilt, fov, aspect) {
    camera.position.set(x, y, z);
    mesh.position.set(Math.round(x / 8) * 8, 0, Math.round(z / 8) * 8);
    camera.rotation.set(tilt, yaw, 0, 'YXZ');
    Object.assign(camera, { fov, aspect, near: 0.09, far: 6800 });
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    frustum.setFromProjectionMatrix(
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    for (const render of stage.volumes.listeners) render(view);
  }
  return { view, look, land: island.geometry, water: mesh.geometry, origin: mesh.position };
}

test('the bay and Marin silhouettes stay continuous in portrait, landscape and long lenses', () => {
  const { view, look, land, water, origin } = setup();
  const rand = randomStream(4350),
    p = new T.Vector3();
  const full = water.drawRange.count;
  let visible = 0,
    total = 0;
  for (let t = 0; t < 144; t++) {
    const time = t * 0.42;
    look(
      1200 * rand() - 100,
      2 + 136 * rand(),
      760 * rand(),
      TAU * rand(),
      rand() * 1.83 - 1.3,
      17 + 95 * rand(),
      0.42 + rand() * 2.02,
    );
    total += water.drawRange.count;
    for (const g of [land, water]) {
      const { start, count } = g.drawRange;
      const { position } = g.attributes;
      const present = new Set(g.index.array.subarray(start, start + count));
      assert.ok(start >= 0 && start + count <= g.index.count && count % 3 === 0);
      for (let j = 0; j < position.count; j += 5) {
        p.fromBufferAttribute(position, j);
        if (g === water) {
          const r = p.length();
          p.add(origin);
          p.y = seaLevel(p.x, p.z, time, r);
        }
        if (view.volume.containsPoint(p)) {
          assert.ok(
            present.has(j),
            `visible ${g === water ? 'water' : 'land'} vertex ${j} missing at pose ${t}`,
          );
          visible++;
        }
      }
    }
  }
  assert.ok(visible > 22000);
  assert.ok(total / (144 * full) < 0.63);
});
test('the mirror can skip the ocean, then look through the north seam without drawing two copies', () => {
  const { view, look, water } = setup();
  const full = water.drawRange.count;
  view.main = false;
  look(4, 20, 2, 0, Math.PI / 2, 57, 1);
  assert.equal(water.drawRange.count, 0);
  look(0, 120, 0, 0, -Math.PI / 2, 68, 1);
  assert.ok(water.drawRange.count < full * 0.26);
  view.main = true;
  look(0, 120, 0, 0, -Math.PI / 2, 68, 1);
  assert.equal(water.drawRange.count, full);
  look(0, 20, 0, -Math.PI / 2, -0.1, 49, 1.88);
  const { start, count } = water.drawRange;
  assert.ok(count > 0 && count < full * 0.4 && start + count > full);
  assert.deepEqual(water.index.array.subarray(full, 2 * full), water.index.array.subarray(0, full));
});

test('a reverse pass over Oscar Tunnel keeps the normals outside and restores the full ridge for sunlight', () => {
  const stage = { scene: new T.Scene() };
  const road = new Circuit();
  const roof = bridgeLand(stage, road, { at: () => -10 }, new T.MeshBasicMaterial(), () => 0.5);
  const g = roof.geometry;
  const see = stage.volumes.listeners[0];
  const camera = new T.PerspectiveCamera();
  const volume = { intersectsBox: () => true };
  const view = { volume, camera, mirror: true };
  const full = g.drawRange.count;
  see(view);
  assert.equal(g.drawRange.start, full);
  assert.ok(g.drawRange.count < 0.13 * full);
  // The two resolutions have the same winding even though this grid was
  // built along the road and Marin was built across the water.
  const ix = g.index.array,
    p = g.attributes.position;
  function vertical(i) {
    const a = ix[i],
      b = ix[i + 1],
      c = ix[i + 2];
    return (
      (p.getZ(b) - p.getZ(a)) * (p.getX(c) - p.getX(a)) - (p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a))
    );
  }
  const stride = ix[2];
  for (let i = full; i < ix.length; i += 6) {
    const k = ix[i],
      j = Math.floor(k / stride) * (stride - 1) + (k % stride);
    assert.ok(vertical(i) * vertical(j * 6) > 0);
  }
  see({ ...view, mirror: false, near: true });
  assert.deepEqual(g.drawRange, { start: 0, count: full });
  see({ ...view, volume: { intersectsBox: () => false } });
  assert.equal(g.drawRange.count, 0);
  see({ ...view, mirror: false, main: true });
  assert.deepEqual(g.drawRange, { start: 0, count: full });
});
