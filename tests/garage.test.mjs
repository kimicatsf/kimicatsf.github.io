import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GLTFLoader, MeshoptDecoder, Vector3, Scene } from '../coast/vendor/engine.mjs';
import { FINISH } from '../coast/view/swatches.mjs';
import { makeModel } from '../coast/view/paint.mjs';
import { pose } from '../coast/view/vehicle.mjs';
import { METRICS, makeCar, place } from '../coast/core/rig.mjs';
import { Circuit } from '../coast/core/ground.mjs';
import { step } from '../coast/core/step.mjs';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

async function decode(key) {
  const bytes = await readFile(new URL('../coast/media/' + key + '.glb', import.meta.url));
  const { scene } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  );
  scene.updateMatrixWorld(true);
  const panels = {};
  scene.traverse((node) => {
    if (node.geometry) panels[node.name] = node.geometry.applyMatrix4(node.matrixWorld);
  });
  return panels;
}

for (const key of ['coupe', 'grid', 'distant']) {
  test(key + ' has intact moving groups, material IDs, artwork and baked occlusion', async () => {
    const panels = await decode(key);
    const ids = new Set();
    let minAO = 1,
      maxAO = 0,
      texels = 0;
    const counts = {};
    for (const [name, g] of Object.entries(panels)) {
      const { position, uv1, uv } = g.attributes;
      assert.ok(position.count > 0);
      assert.equal(position.count, uv1.count);
      const a = new Uint8Array(position.count);
      for (let i = 0; i < position.count; i++) {
        const id = uv1.getX(i) * 63,
          material = Math.round(id);
        assert.ok(Math.abs(id - material) < 0.04 && Boolean(FINISH[material]), 'Material lookup precision');
        a[i] = material;
        ids.add(material);
        const ao = uv1.getY(i);
        minAO = Math.min(ao, minAO);
        maxAO = Math.max(maxAO, ao);
        if (material === 27 && uv.getX(i) > 0 && uv.getY(i) > 0) texels++;
      }
      const at = (i) => a[g.index.getX(i)];
      counts[name] = g.index.count / 3;
      for (let i = 0; i < g.index.count; i += 3) {
        if (at(i) !== at(i + 1) || at(i) !== at(i + 2))
          assert.fail('Mixed finishes on ' + name + ' triangle ' + i / 3);
      }
    }
    for (const n of [0, 1, 2, 7, 12, 13, 15, 19, 27, 40, 41])
      assert.ok(ids.has(n), key + ' must contain ' + FINISH[n][0]);
    assert.ok(minAO < 0.38 && maxAO > 0.94, 'AO range');
    assert.ok(texels > 8);
    const cost = counts.Body + (counts.Glass || 0) + 4 * ((counts.Wheel || 0) + (counts.Brake || 0));
    if (key === 'distant') {
      assert.deepEqual(Object.keys(counts), ['Body']);
      assert.ok(cost < 9500);
    } else {
      assert.ok(counts.Wheel && counts.Brake && counts.Glass);
      assert.ok(cost < (key === 'grid' ? 51000 : 205000));
    }
    if (key === 'coupe') {
      for (const k of ['Hands', 'Steering', 'Helmet', 'Occupant', 'Cabin']) assert.ok(panels[k], k);
      panels.Wheel.computeBoundingBox();
      assert.ok(Math.abs(panels.Wheel.boundingBox.max.y - METRICS.radius) < 0.0005);
    }
  });
}

test('GPU attachment points follow actual unsprung travel and steering on a grade', async () => {
  const panels = await decode('coupe');
  const stage = { scene: new Scene(), uniforms: {}, maps: {} };
  const model = makeModel(stage, { panels });
  const road = new Circuit();
  const car = place(makeCar(), road, 3562, 1.25, 17);
  const command = { throttle: 0.11, brake: 0.74, rack: -0.12 };
  for (let i = 0; i < 36; i++) step([car], road, [command]);
  pose(model, car);
  model.car.updateMatrixWorld(true);
  const expected = new Vector3();
  car.wheels.forEach((w, i) => {
    const { upright, rim } = model.hubs[i];
    const actual = upright.getWorldPosition(new Vector3());
    expected
      .copy(car)
      .addScaledVector(car.F, w.l)
      .addScaledVector(car.R, w.d)
      .addScaledVector(car.U, w.rest + w.q);
    assert.ok(actual.distanceTo(expected) < 1e-6);
    assert.equal(upright.rotation.y, -w.steer);
    assert.equal(rim.rotation.x, -w.rotation);
    // Left and right printed rims must both preserve text orientation.
    assert.ok(Math.abs(rim.matrixWorld.determinant() - 1) < 1e-6);
    const plane = model.uniforms.groundPlane.value;
    const clearance = plane.dot({ x: actual.x, y: actual.y, z: actual.z, w: 1 });
    assert.ok(Math.abs(clearance - METRICS.radius) < 0.052, 'tire height relative to contact patch');
  });
  assert.equal(model.uniforms.braking.value, 1);
  assert.ok(model.nodes.Steering.rotation.z > 0);
});
