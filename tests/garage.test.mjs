import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GLTFLoader, MeshoptDecoder, Vector3, Scene } from '../coast/vendor/engine.mjs';
import { FIELD, CARS } from '../coast/core/field.mjs';
import { FINISH } from '../coast/view/swatches.mjs';
import { assemble, makeModel, refinish } from '../coast/view/paint.mjs';
import { loadPatch } from '../coast/view/casing.mjs';
import { interpolatePose, emptyPose } from '../coast/view/pose.mjs';
import { pose } from '../coast/view/vehicle.mjs';
import { METRICS, makeCar, place } from '../coast/core/rig.mjs';
import { Circuit } from '../coast/core/ground.mjs';
import { step, LOCK } from '../coast/core/step.mjs';
import { driver, Sleeves, paddleStroke } from '../coast/view/cabin.mjs';
import { dashboardPoint, shiftPoint } from '../coast/view/instruments.mjs';
import { MAX_RPM, ratioFor, torqueAt } from '../coast/core/power.mjs';
import { SWIVEL, MAX_LEAN } from '../coast/core/bobble.mjs';
import { FINISHES } from '../coast/core/club.mjs';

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

for (const key of ['coupe', 'compact/coupe', 'grid', 'distant']) {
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
    if (key.endsWith('coupe')) {
      for (const k of [
        'Hands',
        'RightHand',
        'Steering',
        'Helmet',
        'Occupant',
        'Cabin',
        'Upshift',
        'Downshift',
        'Hydraulic',
        'Lucky',
        'Kitten',
      ])
        assert.ok(panels[k], k);
      panels.Wheel.computeBoundingBox();
      assert.ok(Math.abs(panels.Wheel.boundingBox.max.y - METRICS.radius) < 0.0005);
    }
  });
}

test('the compact chassis keeps exact glass, mechanisms and the ceramic casting', async () => {
  const full = await decode('coupe'),
    light = await decode('compact/coupe');
  const total = (p) =>
    Object.entries(p).reduce(
      (sum, [k, g]) => sum + (g.index.count / 3) * (['Wheel', 'Brake'].includes(k) ? 4 : 1),
      0,
    );
  assert.ok(total(light) < 0.6 * total(full));
  for (const name of [
    'LeftMirror',
    'RightMirror',
    'Glass',
    'Wiper',
    'Steering',
    'Hydraulic',
    'Upshift',
    'Downshift',
    'Kitten',
    'Lucky',
  ]) {
    const a = full[name],
      b = light[name];
    assert.deepEqual(a.index.array, b.index.array);
    for (const key of ['position', 'normal', 'uv', 'uv1']) {
      const u = a.attributes[key],
        v = b.attributes[key];
      assert.equal(u.count, v.count);
      for (let i = 0; i < v.count; i++) {
        assert.equal(u.getX(i), v.getX(i));
        assert.equal(u.getY(i), v.getY(i));
        if (v.itemSize === 3) assert.equal(u.getZ(i), v.getZ(i));
      }
    }
  }
});

test('the dashboard casting turns about the collar and leaves the view above the hood clear', async () => {
  const panels = await decode('coupe');
  const model = makeModel({ scene: new Scene(), uniforms: {}, maps: {} }, { panels });
  const car = place(makeCar(), new Circuit(), 1712, 0, 0);
  const { Kitten, Lucky } = model.nodes;
  const swivel = new Vector3().copy(SWIVEL);
  const pos = Kitten.geometry.attributes.position;
  Lucky.geometry.computeBoundingBox();
  assert.ok(Lucky.geometry.boundingBox.containsPoint(swivel));
  const point = new Vector3();
  let top = 0;
  for (let i = 0; i < 20; i++) {
    const angle = i * 0.1 * Math.PI;
    car.lucky = { pitch: MAX_LEAN * Math.cos(angle), roll: MAX_LEAN * Math.sin(angle) };
    pose(model, car);
    Kitten.updateMatrix();
    assert.ok(point.copy(swivel).applyMatrix4(Kitten.matrix).distanceTo(swivel) < 1e-7);
    for (let j = 0; j < pos.count; j++) {
      point.fromBufferAttribute(pos, j).applyMatrix4(Kitten.matrix);
      top = Math.max(top, point.y);
      assert.ok(point.x > -0.06);
    }
  }
  assert.ok(top > 0.97 && top < 1.029);
  pose(model, car, true);
  Kitten.updateMatrix();
  assert.equal(Kitten.rotation.x, 0);
  assert.equal(Kitten.rotation.z, 0);
});
test('refinishing stays on the same moving chassis and the same shader uniforms', async () => {
  const panels = await decode('coupe');
  const model = makeModel({ scene: new Scene(), uniforms: {}, maps: {} }, { panels });
  const original = model.uniforms.enamel.value;
  for (const scheme of [...FINISHES, FINISHES[0]]) {
    refinish(model, scheme.id);
    assert.equal(model.uniforms.enamel.value, original);
    assert.equal(model.uniforms.edition.value, scheme.id);
    for (const [i, k] of ['enamel', 'trim', 'contrast', 'accent', 'hubFinish'].entries()) {
      assert.equal(model.uniforms[k].value.getHexString().toUpperCase(), scheme.palette[i]);
    }
  }
});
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
    assert.equal(upright.rotation.z, -w.camber);
    const axle = new Vector3(w.side, 0, 0).transformDirection(upright.matrixWorld);
    const spindle = new Vector3()
      .addScaledVector(car.F, w.axis.x)
      .addScaledVector(car.U, w.axis.y)
      .addScaledVector(car.R, w.axis.z);
    assert.ok(axle.distanceTo(spindle) < 1e-6);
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

test('tire shape uses the same four support planes at rest, mid-step and after lift', () => {
  const road = new Circuit(),
    a = place(makeCar(), road, 885),
    b = structuredClone(a);
  const planes = new Float64Array(16),
    shifts = new Float64Array(16);
  for (let i = 0; i < 4; i++) {
    const w = a.wheels[i],
      n = i * 4;
    loadPatch(planes, shifts, a, w, i);
    assert.ok(Math.abs(Math.hypot(...planes.slice(n, n + 3)) - 1) < 1e-6);
    assert.ok(planes[n + 3] > 0.315 && planes[n + 3] < 0.333);
    assert.ok(shifts[n + 3] > 0.008 && shifts[n + 3] < 0.021);
    assert.ok(!shifts[n] && !shifts[n + 1] && !shifts[n + 2]);
  }
  for (let i = 0; i < 8; i++) step([b], road, [{ throttle: 1 }]);
  const p = interpolatePose(road, emptyPose(), a, b, 0.54);
  for (let i = 0; i < 4; i++) loadPatch(planes, shifts, p, p.wheels[i], i);
  assert.ok([...planes, ...shifts].every(Number.isFinite));
  const w = p.wheels[0];
  w.hub.y += 0.125;
  w.fx = w.fy = 0;
  loadPatch(planes, shifts, p, w, 0);
  assert.equal(shifts[3], 0);
  assert.ok(planes[3] > METRICS.radius);
});

test('rubber squirm follows signed tire force and leaves the axle rigid', () => {
  const planes = [],
    shifts = [];
  const c = place(makeCar(), new Circuit(), 1335);
  const w = c.wheels[0];
  for (const [x, y] of [
    [-2200, 1700],
    [2700, -2930],
    [290, 15000],
  ]) {
    w.fx = x;
    w.fy = y;
    const hub = { ...w.hub };
    loadPatch(planes, shifts, c, w, 0);
    assert.deepEqual(w.hub, hub);
    const s = new Vector3(...shifts.slice(0, 3));
    assert.ok(s.dot(c.F) * x > 0 && s.dot(c.R) * y > 0);
    assert.ok(Math.abs(s.dot(c.U)) < 1e-8);
    assert.ok(s.length() < 0.026);
  }
});

test('all eight sets of applied numbers, door and tail graphics stay in their registered cells', async () => {
  const stage = { scene: new Scene(), uniforms: {}, maps: {} };
  const panels = await decode('coupe');
  const { position, uv, uv1 } = panels.Body.attributes;
  assert.equal(new Set(CARS.map((i) => FIELD[i].no)).size, CARS.length);
  const brands = new Set(),
    cells = new Set();
  for (let i = 0; i < FIELD.length; i++) {
    const { uniforms: u } = makeModel(stage, { panels }, i);
    const o = u.pitCell.value;
    assert.equal(u.entrant.value, i);
    cells.add(o.x + ',' + o.y);
    brands.add(u.hubFinish.value.getHex());
    const x0 = 512 * (i % 4),
      y0 = 352 * (i >> 2);
    let hood = 0,
      door = 0,
      tail = 0,
      plate = 0;
    for (let j = 0; j < position.count; j++) {
      const m = Math.round(63 * uv1.getX(j));
      if (m !== 40 && m !== 41) continue;
      const x = (o.x + uv.getX(j)) * 2048 - x0;
      const y = (1 - o.y - uv.getY(j)) * 1024 - y0;
      assert.ok(x >= 2 && x <= 507 && y >= 3 && y <= 347, 'Artwork needs a gutter in the mip chain');
      if (m === 41 && position.getZ(j) < -1.52) hood++;
      if (m !== 40) continue;
      if (y > 163 && y < 269 && x > 179 && x < 501) {
        if (Math.abs(position.getX(j)) > 0.6) door++;
        if (position.getZ(j) > 2) tail++;
      }
      if (x < 165) plate++;
    }
    assert.ok(hood > 20 && door > 25 && tail > 24 && plate > 4);
  }
  assert.equal(brands.size, 8);
  assert.equal(cells.size, 8);
});

test('four rear silhouettes and wheel faces stay fitted at both draw distances', async () => {
  const [grid, far] = await Promise.all([decode('grid'), decode('distant')]);
  const cars = assemble(grid, far);
  const wingSet = new Set(),
    wheelSet = new Set();
  for (const { panels, distant } of cars) {
    const { Wing, Wheel, Body, Brake, Glass } = panels;
    wingSet.add(Wing);
    wheelSet.add(Wheel);
    const cost = (g) => g.index.count / 3;
    assert.ok(cost(Body) + cost(Wing) + cost(Glass) + 4 * (cost(Wheel) + cost(Brake)) < 51000);
    assert.ok(cost(distant) < 9500);
    assert.equal(Wheel.attributes.uv1.count, Wheel.attributes.position.count);
    Wing.computeBoundingBox();
    const { min, max } = Wing.boundingBox;
    assert.ok(min.x > -0.966 && max.x < 0.966 && max.y < 1.44);
    assert.ok(min.y < 0.94 && min.y > 0.864, 'feet meet rear deck');
    assert.ok(min.z > 1.559 && max.z <= 2.218, 'stay on deck');
    const positions = distant.attributes.position;
    let upper = 0,
      left = 0,
      right = 0;
    for (let i = 0; i < positions.count; i++) {
      if (positions.getZ(i) < 1.692) continue;
      const h = positions.getY(i);
      upper = Math.max(upper, h);
      if (h > 1.005) {
        left = Math.min(left, positions.getX(i));
        right = Math.max(right, positions.getX(i));
      }
    }
    assert.ok(Math.abs(upper - max.y) < 0.046, 'foil height through detail change');
    assert.ok(left < min.x + 0.056 && right > max.x - 0.056, 'end plate overlap at distance');
  }
  assert.equal(wingSet.size, 4);
  assert.equal(wheelSet.size, 4);
});

test('The sprung wiper hugs the exported curved screen and returns to the original park without creep', async () => {
  const { Blade } = await import('../coast/view/wiper.mjs');
  const { actuation } = await import('../coast/core/windscreen.mjs');
  const { Wiper, Glass } = await decode('coupe');
  const wiper = new Blade(Wiper, Glass);
  const { position, normal, uv } = wiper.geometry.attributes;
  const { screen, rest } = wiper;
  assert.equal(screen.grid.length, 16);
  assert.ok(screen.grid.every((row) => row.length === 46));
  const q = new Vector3(),
    v = new Vector3();
  let tip = 0;
  for (let i = 0; i < uv.count; i++) {
    if (uv.getX(i) > uv.getX(tip)) tip = i;
    assert.ok(rest[6 * i] > -0.00041 && rest[6 * i] < 0.051);
  }
  for (let j = 0; j <= 144; j++) {
    const theta = actuation(j / 144);
    wiper.move(theta);
    if (j === 77) assert.ok(position.getX(tip) < -0.6);
    for (let i = 0; i < uv.count; i += 17) {
      screen.frame(uv.getX(i) - 0.1, uv.getY(i) - 0.1, Math.cos(theta), Math.sin(theta));
      const h = q.fromBufferAttribute(position, i).sub(screen.p).dot(screen.n);
      assert.ok(Math.abs(h - rest[6 * i]) < 0.000002);
      assert.ok(Math.abs(v.fromBufferAttribute(normal, i).length() - 1) < 0.00005);
    }
  }
  assert.deepEqual(position.array, Wiper.attributes.position.array);
  assert.notEqual(position.array, Wiper.attributes.position.array);
});

test('Convex door mirrors project different quarters from the actual driver eye, independent of the roof camera', async () => {
  const { Mirror, imageDistance } = await import('../coast/view/probe.mjs');
  const { PerspectiveCamera } = await import('../coast/vendor/engine.mjs');
  const camera = new PerspectiveCamera(57, 16 / 9, 0.028, 6400);
  const stage = {
    camera,
    film: { float: true, cut: true },
    scene: new Scene(),
    uniforms: { lightPass: { value: 0 } },
    maps: {},
    count: 0,
    quality: 'ultra',
  };
  const panels = await decode('coupe');
  const model = makeModel(stage, { panels });
  const mirror = new Mirror({ stage }, model);
  const [main, ...sides] = mirror.feeds;
  camera.position.set(-0.327, 1.135, 0.37);
  const targets = new Set();
  stage.renderer = {
    setRenderTarget(target) {
      targets.add(target);
    },
    render(scene, cam) {
      cam.updateMatrixWorld();
      assert.equal(model.car.visible, cam !== main.eye);
      for (const feed of mirror.feeds) assert.ok(!feed.surface.layers.test(cam.layers));
    },
  };
  mirror.visible = true;
  const ray = new Vector3();
  for (const [i, f] of sides.entries()) {
    const side = i ? 1 : -1;
    camera.lookAt(f.origin);
    camera.updateMatrixWorld();
    mirror.capture();
    assert.ok(targets.has(f.target));
    assert.equal(f.material.uniforms.viewFeed.value, f.target.texture);
    assert.ok(f.axis.x * side > 0.224 && f.axis.x * side < 0.33 && f.axis.z > 0.945 && f.axis.y < -0.045);
    assert.ok(
      Math.abs(
        f.eye.position.distanceTo(f.origin) - imageDistance(0.812, camera.position.distanceTo(f.origin)),
      ) < 1e-7,
    );
    const { position, normal } = f.surface.geometry.attributes;
    for (let k = 0; k < normal.count; k++) {
      const n = new Vector3().fromBufferAttribute(normal, k).normalize();
      ray.fromBufferAttribute(position, k).sub(camera.position).reflect(n);
      const local = f.eye.worldToLocal(ray.add(f.eye.position));
      const bound = -local.z * Math.tan((f.eye.fov * Math.PI) / 360);
      assert.ok(Math.abs(local.y) < bound && Math.abs(local.x) < bound * f.eye.aspect);
    }
    const old = f.axis.clone();
    camera.position.z -= 0.035;
    f.aim();
    assert.ok(old.distanceTo(f.axis) > 0.01);
    camera.position.z += 0.035;
    assert.notEqual(f.mist, main.mist);
  }
  assert.equal(targets.size, 3);
  const misted = new Set();
  stage.film.indirect = {
    airlight: {
      reflect(cam, lighting, source, destination) {
        const feed = mirror.feeds.find((p) => p.eye === cam);
        assert.ok(feed);
        assert.equal(lighting, stage.uniforms);
        assert.equal(lighting.lightPass.value, 0);
        assert.equal(source, feed.target);
        assert.equal(destination, feed.haze);
        assert.notEqual(feed.haze, feed.mist);
        assert.notEqual(feed.haze, source);
        misted.add(destination);
        return destination.texture;
      },
    },
  };
  for (const f of sides) {
    camera.lookAt(f.origin);
    camera.updateMatrixWorld();
    mirror.capture();
    assert.equal(f.material.uniforms.viewFeed.value, f.haze.texture);
  }
  assert.equal(misted.size, 3);
  assert.equal(main.material.uniforms.viewFeed.value, main.haze.texture);
  assert.ok(model.car.visible);
  assert.equal(stage.uniforms.lightPass.value, 0);
  mirror.visible = false;
  for (const f of sides) assert.equal(f.surface.material, model.paint);
  mirror.dispose();
});

const mounted = (object, point) => point.clone().applyQuaternion(object.quaternion).add(object.position);
const modelInStudio = async () =>
  makeModel({ scene: new Scene(), uniforms: {}, maps: {} }, { panels: await decode('coupe') });

test('the paddle pins and lever base stay fixed under rotation and the hand reaches the pulled handle', async () => {
  const m = await modelInStudio();
  const { Upshift, Downshift, Hydraulic, Steering, RightHand } = m.nodes;
  const car = place(makeCar(), new Circuit(), 1344);
  const point = new Vector3(-0.05, 0.552, -0.089);
  for (const side of [-1, 1]) {
    const e = Object.assign(car.engine, {
      shiftDirection: side,
      shifting: side === 1 ? 0.106 : 0.121,
      gear: 3,
    });
    assert.ok(Math.abs(paddleStroke(e)) < 1e-10);
    e.shifting *= 0.54;
    assert.equal(paddleStroke(e), side);
    const moving = side === 1 ? Upshift : Downshift,
      fixed = side === 1 ? Downshift : Upshift;
    for (const steer of [-0.072, 0, 0.068]) {
      car.steer = steer;
      driver(m, car);
      assert.ok(moving.quaternion.angleTo(Steering.quaternion) > 0.11);
      assert.ok(fixed.quaternion.angleTo(Steering.quaternion) < 1e-6);
      const pin = new Vector3(0.055 * side, 0, -0.058);
      assert.ok(mounted(moving, pin).distanceTo(mounted(Steering, pin)) < 1e-8);
    }
    e.shifting = 0;
    assert.equal(paddleStroke(e), 0);
  }
  for (const steer of [-LOCK, -0.075, 0.035, LOCK])
    for (const lever of [0, 0.5, 1]) {
      car.steer = steer;
      car.movement = { reach: 1, lever };
      driver(m, car);
      assert.ok(mounted(Hydraulic, point).distanceTo(point) < 1e-8);
      const handle = mounted(Hydraulic, new Vector3(-0.05, 0.813, -0.121));
      const hand = mounted(RightHand, new Vector3(0.17, 0, 0));
      assert.ok(hand.distanceTo(handle) < 1e-8);
      assert.equal(m.uniforms.grasp.value.x, 0);
    }
});

test('lock to lock, at least one glove stays planted while both sleeves remain within reach', async () => {
  const m = await modelInStudio();
  const c = place(makeCar(), new Circuit(), 1344);
  const sleeves = new Sleeves(m);
  const { Steering } = m.nodes;
  const original = sleeves.wrists.map((w) => w.source);
  const previous = [new Vector3(), new Vector3()];
  let feeding = 0;
  for (const reach of [0, 0.44, 1]) {
    for (let i = -110; i <= 110; i++) {
      c.steer = (i / 110) * LOCK;
      c.movement = { reach, lever: reach };
      driver(m, c);
      sleeves.update();
      const { x, w } = m.uniforms.grasp.value;
      if (!reach) {
        assert.ok(!x || !w);
        if (x || w) feeding++;
      }
      const arms = sleeves.wrists.map((w, index) => {
        const s = index ? 1 : -1;
        const wrist = mounted(w.hand, w.pivot);
        const distance = wrist.distanceTo(new Vector3(-0.327 + 0.139 * s, 0.885, 0.326));
        assert.ok(distance > 0.258 && distance < 0.516);
        if (i !== -110) assert.ok(wrist.distanceTo(previous[index]) < 0.03, 'continuous grip');
        previous[index].copy(wrist);
        const palm = mounted(w.hand, new Vector3(0.17 * s, 0, 0));
        if (!reach) {
          const grip = palm
            .clone()
            .sub(Steering.position)
            .applyQuaternion(Steering.quaternion.clone().invert());
          const r = Math.hypot(grip.x, grip.y);
          assert.ok(r > 0.131 && r < 0.181);
          assert.ok(Math.abs(grip.z) < 0.01001);
          if (Math.abs(c.steer) < 0.09) assert.ok(grip.distanceTo(new Vector3(0.17 * s, 0, 0)) < 1e-6);
        }
        return palm;
      });
      assert.ok(arms[0].distanceTo(arms[1]) > 0.154);
      if (i % 11 === 0) {
        for (const item of [sleeves.body, ...sleeves.hands])
          for (const key of ['position', 'normal'])
            assert.ok(item.geometry.attributes[key].array.every(Number.isFinite));
      }
    }
  }
  assert.ok(feeding > 135);
  sleeves.dispose();
  for (let i = 0; i < 2; i++) assert.equal(sleeves.hands[i].geometry, original[i]);
});

test('lamp targets come from tractive effort in consecutive gears and the rev limiter', () => {
  for (let gear = 1; gear <= 5; gear++) {
    const n = shiftPoint(gear);
    const q = ratioFor(gear + 1) / ratioFor(gear);
    const diff = (r) => torqueAt(r) - q * torqueAt(r * q);
    assert.ok(n < MAX_RPM && n > 7000 && diff(n - 5) > 0);
    assert.ok(diff(n) <= 0 || n === MAX_RPM - 135);
  }
  for (const gear of [-1, 0, 6]) assert.equal(shiftPoint(gear), MAX_RPM);
});

test('the dash insert keeps the whole loop clear of the number and the caption', () => {
  const r = new Circuit();
  for (let s = 0; s < r.length; s += 2.86) {
    const f = r.frame(s);
    const point = dashboardPoint(f.x, f.z);
    assert.ok(point.x > 264 && point.x < 695 && point.y > 36 && point.y < 242);
  }
});
