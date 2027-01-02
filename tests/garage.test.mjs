import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GLTFLoader, MeshoptDecoder, Vector3, Scene } from '../coast/vendor/engine.mjs';
import { FIELD, CARS } from '../coast/core/field.mjs';
import { coating, visorRamp } from '../tools/coast/iridium.mjs';
import { stand } from '../coast/view/plinth.mjs';
import { FINISH, VISOR } from '../coast/view/swatches.mjs';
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
import { JIG } from '../coast/core/cell.mjs';
import { FINISHES } from '../coast/core/club.mjs';
import { givePrize } from '../coast/pit/prize.mjs';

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

for (const key of ['formula', 'compact/formula', 'grid', 'distant']) {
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
        if (name !== 'Rods') assert.ok(uv.getX(i) < 2, name + ' has a suspension address');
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
    const cost =
      counts.Body +
      (counts.Glass || 0) +
      2 * ((counts.Wheel || 0) + (counts.Drive || 0) + (counts.Brake || 0) + (counts.DriveBrake || 0)) +
      (counts.Rods || 0);
    if (key === 'distant') {
      assert.deepEqual(Object.keys(counts).sort(), ['Body', 'Wing0', 'Wing1', 'Wing2', 'Wing3']);
      assert.ok(cost + Math.max(...[0, 1, 2, 3].map((i) => counts['Wing' + i])) < 6000);
    } else {
      assert.ok(
        counts.Wheel && counts.Brake && counts.Drive && counts.DriveBrake && counts.Glass && counts.Rods,
      );
      assert.ok(cost < (key === 'grid' ? 51000 : 205000));
    }
    if (key.endsWith('formula')) {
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
      for (const [name, spec] of [
        ['Wheel', JIG.front],
        ['Drive', JIG.rear],
      ]) {
        panels[name].computeBoundingBox();
        const { min, max } = panels[name].boundingBox;
        assert.ok(Math.abs(max.y - spec.free) < 0.0005 && Math.abs(min.z + spec.free) < 0.0005);
        assert.ok(Math.abs(max.x - min.x - spec.width) < 0.002);
      }
      assert.ok(panels.Pillar && panels.Wing);
    }
  });
}

test('the compact chassis keeps exact glass, mechanisms and the ceramic casting', async () => {
  const full = await decode('formula'),
    light = await decode('compact/formula');
  const total = (p) =>
    Object.entries(p).reduce(
      (sum, [k, g]) =>
        sum + (g.index.count / 3) * (['Wheel', 'Drive', 'Brake', 'DriveBrake'].includes(k) ? 2 : 1),
      0,
    );
  assert.ok(total(light) < 0.6 * total(full));
  for (const name of [
    'LeftMirror',
    'RightMirror',
    'Glass',
    'Pillar',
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

test('Kimi turns about the ceramic collar clear of the view ahead and the steering wheel', async () => {
  const panels = await decode('formula');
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
      assert.ok(point.x > 0.197 && point.x < 0.306);
    }
  }
  assert.ok(top > 0.689 && top < JIG.eyes[2] - 0.119);
  pose(model, car, true);
  Kitten.updateMatrix();
  assert.equal(Kitten.rotation.x, 0);
  assert.equal(Kitten.rotation.z, 0);
});
test('refinishing stays on the same moving chassis and the same shader uniforms', async () => {
  const panels = await decode('formula');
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
  const panels = await decode('formula');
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
    assert.ok(Math.abs(clearance - w.rollRadius) < 0.034, 'tire height relative to contact patch');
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
    assert.ok(Math.abs(planes[n + 3] - w.rollRadius) < 0.006);
    assert.ok(shifts[n + 3] > 0.005 && shifts[n + 3] < 0.013);
    assert.ok(Math.abs(shifts[n + 3] + planes[n + 3] - w.freeRadius) < 1e-8);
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
  assert.ok(planes[3] > w.freeRadius);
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

test('all eight sets of nose, wing and sidepod graphics stay in their registered cells', async () => {
  const stage = { scene: new Scene(), uniforms: {}, maps: {} };
  const panels = await decode('formula');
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
    let nose = 0,
      sides = 0,
      fin = 0,
      wing = 0;
    for (let j = 0; j < position.count; j++) {
      const m = Math.round(63 * uv1.getX(j));
      if (m !== 40 && m !== 41 && m !== 43) continue;
      const x = (o.x + uv.getX(j)) * 2048 - x0;
      const y = (1 - o.y - uv.getY(j)) * 1024 - y0;
      assert.ok(x >= 2 && x <= 507 && y >= 3 && y <= 347, 'Artwork needs a gutter in the mip chain');
      if (m === 43 && position.getZ(j) < -1.75) nose++;
      if (m === 41 && position.getZ(j) < -2) wing++;
      if (m === 41 && position.getZ(j) > 0.94) fin++;
      if (m === 40 && y > 163 && y < 269 && x > 179 && x < 501 && Math.abs(position.getX(j)) > 0.582) sides++;
    }
    assert.ok(
      nose > 165 && sides > 382 && fin >= 12 && wing >= 12,
      JSON.stringify({ nose, sides, fin, wing }),
    );
    // The rear word is sampled by the curved airfoil shader. Verify
    // the complete left and right span exists on both physical faces.
    const { uv: map, uv1: mats } = panels.Wing.attributes;
    const plane = new Set();
    for (let j = 0; j < map.count; j++) {
      if (Math.round(63 * mats.getX(j)) !== 46) continue;
      if (Math.abs(map.getY(j)) > 0.97 && Math.abs(map.getX(j)) > 0.49)
        plane.add(Math.sign(map.getX(j)) + ',' + Math.sign(map.getY(j)));
    }
    assert.equal(plane.size, 4);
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
    const { Wing, Wheel, Drive, Body, Brake, DriveBrake, Glass, Rods } = panels;
    wingSet.add(Wing);
    wheelSet.add(Wheel);
    const cost = (g) => g.index.count / 3;
    assert.ok(
      cost(Body) +
        cost(Wing) +
        cost(Glass) +
        cost(Rods) +
        2 * (cost(Wheel) + cost(Drive) + cost(Brake) + cost(DriveBrake)) <
        44000,
    );
    assert.ok(cost(distant) < 6000);
    assert.equal(Wheel.attributes.uv1.count, Wheel.attributes.position.count);
    Wing.computeBoundingBox();
    const { min, max } = Wing.boundingBox;
    assert.ok(min.x > -0.565 && max.x < 0.565 && Math.abs(max.y - 0.985) < 0.014);
    assert.ok(Math.abs(min.y - 0.325) < 0.013, 'wing stays meet their mounts');
    assert.ok(min.z > 1.318 && max.z <= 2.068, 'within rear impact envelope');
    const positions = distant.attributes.position;
    let upper = 0,
      left = 0,
      right = 0;
    for (let i = 0; i < positions.count; i++) {
      if (positions.getZ(i) < 1.692) continue;
      const h = positions.getY(i);
      upper = Math.max(upper, h);
      if (h > 0.832) {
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

test('Both detail levels connect the suspension links to four moving upright frames', async () => {
  const road = new Circuit();
  for (const key of ['formula', 'compact/formula', 'grid']) {
    const origin = await decode(key);
    const panels = key === 'grid' ? assemble(origin, await decode('distant'))[1].panels : origin;
    const m = makeModel({ scene: new Scene(), uniforms: {}, maps: {} }, { panels });
    const c = place(makeCar(), road, 3932, -0.45, 16);
    const { uv } = panels.Rods.attributes;
    const weights = [[], [], [], []];
    for (let i = 0; i < uv.count; i++) {
      const k = uv.getX(i) - 2;
      assert.ok(k >= 0 && k < 4 && Number.isInteger(k));
      weights[k].push(uv.getY(i));
    }
    for (let k = 0; k < 4; k++) {
      assert.ok(weights[k].length > 56);
      assert.ok(Math.min(...weights[k]) < 0.012 && Math.max(...weights[k]) > 0.988);
    }
    for (let j = 0; j < 23; j++) {
      step([c], road, [{ rack: -0.42, brake: 0.53 }]);
      pose(m, c);
      for (const [k, { bind, upright }] of m.hubs.entries()) {
        const shift = m.uniforms.upright.value[k];
        assert.ok(bind.clone().applyMatrix4(shift).distanceTo(upright.position) < 1e-7);
        const r = new Vector3(0.072, 0.022, -0.053);
        const housing = r.clone().add(bind).applyMatrix4(shift);
        assert.ok(
          housing.distanceTo(r.clone().applyQuaternion(upright.quaternion).add(upright.position)) < 1e-6,
        );
      }
    }
  }
});

test('Short deflector leaves the apex and both lateral sightlines open', async () => {
  const { Glass } = await decode('formula');
  Glass.computeBoundingBox();
  const { min, max } = Glass.boundingBox;
  assert.ok(max.y < JIG.eyes[2] - 0.09 && min.y > 0.56);
  assert.ok(min.z < -0.71 && max.z < -0.589);
  assert.ok(max.x < 0.2 && min.x > -0.2);
});

test('Two convex side mirrors project opposite quarters from the driver eye with independent haze', async () => {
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
  const panels = await decode('formula');
  const model = makeModel(stage, { panels });
  const mirror = new Mirror({ stage }, model);
  const sides = mirror.feeds;
  assert.equal(sides.length, 2);
  camera.position.set(JIG.eyes[0], JIG.eyes[2], -JIG.eyes[1]);
  const targets = new Set();
  stage.renderer = {
    setRenderTarget(target) {
      targets.add(target);
    },
    render(scene, cam) {
      cam.updateMatrixWorld();
      assert.ok(model.car.visible, 'the rear wheels must appear in each reflection');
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
    assert.notEqual(f.mist, sides[1 - i].mist);
  }
  assert.equal(targets.size, 2);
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
  assert.equal(misted.size, 2);
  assert.ok(model.car.visible);
  assert.equal(stage.uniforms.lightPass.value, 0);
  mirror.visible = false;
  for (const f of sides) assert.equal(f.surface.material, model.paint);
  mirror.dispose();
});

const mounted = (object, point) => point.clone().applyQuaternion(object.quaternion).add(object.position);
const modelInStudio = async () =>
  makeModel({ scene: new Scene(), uniforms: {}, maps: {} }, { panels: await decode('formula') });

test('all three paddle pivots stay fixed under pressure without taking a hand off the yoke', async () => {
  const m = await modelInStudio();
  const { Upshift, Downshift, Hydraulic, Steering, RightHand } = m.nodes;
  const car = place(makeCar(), new Circuit(), 1344);
  const point = new Vector3(-JIG.lever[0], JIG.lever[2], -JIG.lever[1]);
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
      const pin = new Vector3(JIG.paddle[0] * side, JIG.paddle[2], -JIG.paddle[1]);
      assert.ok(mounted(moving, pin).distanceTo(mounted(Steering, pin)) < 1e-8);
    }
    e.shifting = 0;
    assert.equal(paddleStroke(e), 0);
  }
  for (const steer of [-LOCK, -0.075, 0.035, LOCK])
    for (const lever of [0, 0.5, 1]) {
      car.steer = steer;
      car.movement = { lever };
      driver(m, car);
      assert.ok(mounted(Hydraulic, point).distanceTo(mounted(Steering, point)) < 1e-8);
      const delta = Hydraulic.quaternion.angleTo(Steering.quaternion);
      assert.ok(Math.abs(delta - 0.128 * lever) < 1e-6);
      assert.ok(RightHand.quaternion.angleTo(Steering.quaternion) < 1e-6);
      assert.equal(m.uniforms.grasp.value.w, lever);
      assert.equal(m.uniforms.grasp.value.x, 0);
    }
});

test('Both palms stay registered lock to lock and the right glove stays planted during a pull', async () => {
  const m = await modelInStudio();
  const c = place(makeCar(), new Circuit(), 1344);
  const sleeves = new Sleeves(m);
  const { Steering, Hands, Helmet } = m.nodes;
  const original = sleeves.wrists.map((w) => w.source);
  const previous = [new Vector3(), new Vector3()];
  const { pinch } = await import('../coast/view/pull.mjs');
  for (const pull of [false, true]) {
    let furthest = 0;
    for (let i = 0; i <= 220; i++) {
      const phase = i / 220;
      c.steer = (2 * phase - 1) * LOCK * (pull ? 0.148 : 1);
      c.movement = { lever: pull ? 0 : phase };
      c.pane = { phase: pull ? phase : 1 };
      driver(m, c);
      sleeves.update();
      const palms = sleeves.wrists.map((w, index) => {
        const side = index ? 1 : -1;
        const wrist = mounted(w.hand, w.pivot);
        const distance = wrist.distanceTo(
          new Vector3(JIG.shoulder[0] * side, JIG.shoulder[2], -JIG.shoulder[1]),
        );
        assert.ok(distance > (pull ? 0.195 : 0.3) && distance < 0.482);
        if (i) assert.ok(wrist.distanceTo(previous[index]) < 0.015, 'continuous wrist movement');
        previous[index].copy(wrist);
        const anchor = new Vector3(JIG.grip * side, 0, 0);
        const palm = mounted(w.hand, anchor);
        const gap = palm.distanceTo(mounted(Steering, anchor));
        if (!pull || index || i === 0 || i === 220) assert.ok(gap < 1e-6);
        furthest = Math.max(furthest, gap);
        return palm;
      });
      assert.ok(palms[0].distanceTo(palms[1]) > 0.21);
      if (pull && i === 90) {
        const tab = mounted(Helmet, new Vector3(-0.164, -0.011, -0.067));
        assert.ok(mounted(Hands, pinch).distanceTo(tab) < 0.002);
      }
      if (i % 11 === 0) {
        for (const item of [sleeves.body, ...sleeves.hands])
          for (const key of ['position', 'normal'])
            assert.ok(item.geometry.attributes[key].array.every(Number.isFinite));
      }
    }
    if (pull) assert.ok(furthest > 0.231);
  }
  driver(m, { ...c, pane: { phase: 0.411 } }, true);
  assert.ok(Hands.position.equals(Steering.position));
  sleeves.dispose();
  for (let i = 0; i < 2; i++) assert.equal(sleeves.hands[i].geometry, original[i]);
});

test('lamp targets come from tractive effort in consecutive gears and the rev limiter', () => {
  for (let gear = 1; gear <= 5; gear++) {
    const n = shiftPoint(gear);
    const q = ratioFor(gear + 1) / ratioFor(gear);
    const diff = (r) => torqueAt(r) - q * torqueAt(r * q);
    assert.ok(n < MAX_RPM && n > 6500 && diff(n - 5) > 0);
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

import { silhouette } from '../coast/view/silhouette.mjs';

// Orthographic shadow masks in the car's local frame. Cast both the
// moving-car reference and the mobile depth mesh into the same image.
// Compare occupied pixels, not the number or density of faces.
function overlap(bodies, shadowMesh, a, b) {
  const resolve = 48,
    N = resolve * 6,
    offset = N / 2;
  const u = [Math.cos(a), 0, Math.sin(a)],
    v = [-Math.sin(a) * Math.sin(b), Math.cos(b), Math.cos(a) * Math.sin(b)];
  const shadow = (items) => {
    const stencil = new Uint8Array(N * N);
    const project = (n, x, y, z) => (n[0] * x + n[1] * y + n[2] * z) * resolve + offset;
    function draw(g) {
      const p = g.attributes.position;
      const ix = g.index.array,
        X = new Float32Array(p.count),
        Y = new Float32Array(p.count);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        X[i] = project(u, x, y, z);
        Y[i] = project(v, x, y, z);
      }
      for (let i = 0; i < ix.length; i += 3) {
        const A = ix[i],
          B = ix[i + 1],
          C = ix[i + 2];
        const ax = X[A],
          ay = Y[A],
          bx = X[B],
          by = Y[B],
          cx = X[C],
          cy = Y[C];
        const det = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
        if (Math.abs(det) < 1e-5) continue;
        const minX = Math.ceil(Math.min(ax, bx, cx)),
          maxX = Math.max(ax, bx, cx);
        const minY = Math.ceil(Math.min(ay, by, cy)),
          maxY = Math.max(ay, by, cy);
        for (let y = minY; y <= maxY; y++)
          for (let x = minX; x <= maxX; x++) {
            const s = ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) / det;
            if (s < 0 || s > 1) continue;
            const t = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / det;
            if (t >= 0 && s + t <= 1) stencil[x + N * y] = 1;
          }
      }
    }
    for (let g of items) draw(g);
    return stencil;
  };

  const p = shadow(bodies),
    q = shadow([shadowMesh]);
  let both = 0,
    either = 0;
  for (let i = 0; i < p.length; i++) {
    if (p[i] && q[i]) both++;
    if (p[i] || q[i]) either++;
  }
  return both / either;
}
test('the mobile shadow shares the Formula silhouette from the sides, above and at road level', async () => {
  const mesh = silhouette(),
    far = await decode('distant');
  assert.ok(mesh.index.count / 3 <= 540);
  let sum = 0,
    count = 0;
  for (const wing of [far.Wing0, far.Wing1, far.Wing2, far.Wing3]) {
    for (const pitch of [0, 0.2, 0.71, Math.PI / 2]) {
      for (const yaw of [0, 0.4, 0.8, 1.22, Math.PI / 2, Math.PI * 1.09]) {
        const score = overlap([far.Body, wing], mesh, yaw, pitch);
        assert.ok(score > 0.86, `silhouette diverged at ${yaw}, ${pitch} (${score})`);
        count++;
        sum += score;
      }
    }
  }
  assert.ok(sum / count > 0.907);
});

test('both convex mirrors stay current across staggered updates and refresh immediately after a cut', async () => {
  const { Mirror } = await import('../coast/view/probe.mjs');
  const { reflectionDue, farStep } = await import('../coast/view/schedule.mjs');
  const { PerspectiveCamera } = await import('../coast/vendor/engine.mjs');
  const camera = new PerspectiveCamera(78, 2.2, 0.028, 6400);
  camera.position.set(JIG.eyes[0], JIG.eyes[2], -JIG.eyes[1]);
  camera.updateMatrixWorld();
  const stage = {
    camera,
    film: { float: false, cut: true },
    scene: new Scene(),
    uniforms: { lightPass: { value: 0 } },
    maps: {},
    count: 10,
    quality: 'lite',
  };
  const panels = await decode('compact/formula');
  const model = makeModel(stage, { panels });
  const mirror = new Mirror({ stage }, model);
  let draws = 0;
  stage.renderer = {
    setRenderTarget() {},
    render() {
      draws++;
    },
  };
  mirror.visible = true;
  for (const [q, rate] of [
    ['lite', 4],
    ['sport', 2],
    ['ultra', 1],
    ['lite', 4],
  ]) {
    stage.quality = q;
    stage.film.cut = true;
    stage.count += 7;
    draws = 0;
    mirror.capture();
    assert.equal(draws, 2);
    stage.film.cut = false;
    let count = 0,
      probe = 0;
    const updates = [0, 0];
    for (let k = 0; k < 48; k++) {
      const f = ++stage.count;
      draws = 0;
      mirror.capture();
      const reflect = reflectionDue(f, q, true);
      count += draws;
      probe += Number(reflect);
      for (const [i, side] of mirror.feeds.entries()) {
        assert.equal(side.target.width, q === 'lite' ? 192 : 288);
        assert.equal(side.target.height, side.target.width / 2);
        assert.ok(f - side.last < rate);
        if (f === side.last) updates[i]++;
      }
      if (q === 'lite') {
        assert.ok(draws <= 1);
        if (draws) assert.equal(reflect, false);
        if (farStep(f, q) === 12) assert.equal(draws + Number(reflect), 0);
      }
    }
    assert.deepEqual(updates, [48 / rate, 48 / rate]);
    assert.equal(count, 96 / rate);
    assert.equal(probe, q === 'lite' ? 16 : 48);
  }
  mirror.dispose();
});

test('the gold coating turns seafoam at a grazing view without tinting a perfect mirror', () => {
  assert.deepEqual(VISOR, visorRamp());
  assert.deepEqual(VISOR[0], [255, 255, 255]);
  const [r, g, b] = VISOR.at(-1);
  const [x, y, z] = VISOR[16];
  assert.ok(r > g && g > b && y > z && z > x);
  for (let i = 0; i < 189; i++) {
    const j = Math.floor(i / 3),
      t = (i % 3) / 3;
    coating(i / 189).forEach((gain, k) => {
      const fromTable = ((1 - t) * VISOR[j][k] + t * VISOR[j + 1][k]) / 255;
      assert.ok(Math.abs(gain - fromTable) < 0.004);
    });
  }
});

test('garage turntable reuses the driver helmet and has a complete material index on every ring', async () => {
  const model = await modelInStudio();
  const { holder, sample } = stand(model);
  assert.equal(holder.parent, model.car);
  assert.equal(sample.parent, holder);
  assert.equal(sample.geometry, model.nodes.Helmet.geometry);
  assert.equal(sample.material, model.paint);
  const g = holder.geometry;
  for (const attr of Object.values(g.attributes)) {
    assert.equal(attr.count, g.attributes.position.count);
    assert.ok(attr.array.every(Number.isFinite));
  }
  for (let i = 0; i < g.index.count; i += 3) {
    const m = [0, 1, 2].map((j) => Math.round(g.attributes.uv1.getX(g.index.getX(i + j)) * 63));
    assert.ok(m.every((v) => v === m[0] && FINISH[v]));
  }
});

test('the print is right-reading on both wing plates and both cheeks with three complete freckles per side', async () => {
  for (const key of ['formula', 'compact/formula']) {
    const { Wing, Helmet } = await decode(key);
    const { uv, uv1, position } = Helmet.attributes;
    const highestByPanel = new Map();
    for (let i = 0; i < uv.count; i++) {
      if (Math.round(63 * uv1.getX(i)) !== 45) continue;
      const part = Math.round(uv.getX(i));
      highestByPanel.set(part, Math.max(highestByPanel.get(part) ?? -Infinity, position.getY(i)));
    }
    assert.ok(highestByPanel.get(-1) > 0.17, 'ear flanges have their own chart');
    assert.ok(Math.abs(highestByPanel.get(1) - 0.1437) < 0.0001, 'the illustration stays on the crown');
    for (const side of [-1, 1]) {
      for (const [surface, left, right] of [
        [Helmet, 1344, 1608],
        [Wing, 1071, 1335],
      ]) {
        const { position, uv, uv1 } = surface.attributes;
        const start = [],
          end = [];
        for (let i = 0; i < position.count; i++) {
          if (Math.sign(position.getX(i)) !== side || Math.round(63 * uv1.getX(i)) !== 27) continue;
          const u = uv.getX(i) * 2048;
          if (Math.abs(u - left) < 0.25) start.push(position.getZ(i) * side);
          if (Math.abs(u - right) < 0.25) end.push(position.getZ(i) * side);
        }
        assert.ok(start.length >= 3 && end.length >= 3);
        assert.ok(Math.min(...start) > Math.max(...end) + 0.08);
      }
      const { position, uv1 } = Helmet.attributes;
      const roots = new Map();
      const root = (i) => (roots.has(i) && roots.get(i) !== i ? root(roots.get(i)) : i);
      for (let i = 0; i < Helmet.index.count; i += 3) {
        const triangle = [0, 1, 2].map((k) => Helmet.index.getX(i + k));
        const [a] = triangle;
        if (Math.sign(position.getX(a)) !== side || Math.round(63 * uv1.getX(a)) !== 60) continue;
        const seed = root(a);
        for (const k of triangle) roots.set(root(k), seed);
      }
      const freckles = new Map();
      for (const i of roots.keys()) {
        const seed = root(i);
        if (!freckles.has(seed)) freckles.set(seed, []);
        freckles.get(seed).push(new Vector3().fromBufferAttribute(position, i));
      }
      assert.equal(freckles.size, 3);
      for (const ring of freckles.values()) {
        assert.equal(ring.length, 12);
        const center = ring.reduce((p, q) => p.add(q), new Vector3()).divideScalar(ring.length);
        const radii = ring.map((p) => p.distanceTo(center));
        assert.ok(Math.min(...radii) > 0.003 && Math.max(...radii) - Math.min(...radii) < 0.00005);
      }
    }
  }
});

test('the shoulder and lap webbing clear the thighs after packing', async () => {
  for (const name of ['formula', 'compact/formula']) {
    const { Occupant: g } = await decode(name);
    const { position, uv1 } = g.attributes;
    const suit = [],
      samples = [];
    for (let i = 0; i < g.index.count; i += 3) {
      const id = Math.round(uv1.getX(g.index.getX(i)) * 63);
      if (id !== 24 && id !== 38) continue;
      const tri = [0, 1, 2].map((j) => new Vector3().fromBufferAttribute(position, g.index.getX(i + j)));
      if (id === 24) suit.push(tri);
      else samples.push(tri[0], tri[1], tri[2], tri[0].clone().lerp(tri[1], 0.5));
    }
    // Drop a vertical ray in chassis coordinates. Check the visible
    // section only. The return loops run down into the seat.
    let seen = 0;
    for (const p of samples) {
      if (p.y < 0.314 || p.z > -0.25) continue;
      for (const [a, b, c] of suit) {
        const X = b.x - a.x,
          Z = b.z - a.z,
          U = c.x - a.x,
          V = c.z - a.z;
        const det = X * V - U * Z;
        if (Math.abs(det) < 1e-11) continue;
        const t = ((p.x - a.x) * V - (p.z - a.z) * U) / det;
        const u = (X * (p.z - a.z) - Z * (p.x - a.x)) / det;
        if (t < 0 || u < 0 || u + t > 1) continue;
        seen++;
        assert.ok(p.y >= a.y + (b.y - a.y) * t + (c.y - a.y) * u + 0.00065);
      }
    }
    assert.ok(seen > 100);
  }
});

test('each glove covers its entire panel once and the knuckles never sample the shifting fingers', async () => {
  for (const key of ['formula', 'compact/formula']) {
    const { Hands, RightHand } = await decode(key);
    for (const g of [Hands, RightHand]) {
      const left = g === Hands;
      const { position, uv, uv1 } = g.attributes;
      const x = (i) => 1024 * uv.getX(i) - (left ? 512 : 0);
      const y = (i) => -1024 * uv.getY(i);
      const printed = (i) => y(i) > 3;
      let area = 0;
      for (let i = 0; i < position.count; i++) {
        if (!printed(i)) continue;
        assert.equal(Math.round(63 * uv1.getX(i)), 48);
        assert.ok(x(i) >= 6 && x(i) <= 506 && y(i) >= 8 && y(i) <= 504, 'artwork bleed');
        const fromWrist = ((x(i) - 6) * 0.161) / 500;
        assert.ok(
          Math.abs(position.getZ(i) + fromWrist - 0.172) < 0.000025,
          'loft and pattern agree to 25 μm',
        );
      }
      for (let i = 0; i < g.index.count; i += 3) {
        const a = g.index.getX(i),
          b = g.index.getX(i + 1),
          c = g.index.getX(i + 2);
        if (!printed(a) && !printed(b) && !printed(c)) continue;
        assert.ok(
          printed(a) && printed(b) && printed(c),
          'kinematic finger and printed cloth must stay disjoint',
        );
        const face = ((x(b) - x(a)) * (y(c) - y(a)) - (x(c) - x(a)) * (y(b) - y(a))) * (left ? -0.5 : 0.5);
        assert.ok(face > 0, 'no inverted fragments after mobile mesh reduction');
        area += face;
      }
      assert.equal(area, 500 * 496);
    }
  }
});

for (const key of ['formula', 'compact/formula']) {
  test(
    key + ' mounts one ball between Kimi’s feet without changing the glaze, surface directions or bounds',
    async () => {
      const { Lucky: original } = await decode(key);
      const n = original.attributes.position.count;
      const Lucky = { geometry: original, userData: {} },
        fleet = { player: { nodes: { Lucky } } };
      givePrize(fleet);
      const ball = Lucky.geometry;
      givePrize(fleet);
      assert.equal(Lucky.geometry, ball);
      assert.ok(ball.attributes.position.count > n);
      assert.ok(ball.boundingBox.equals(original.boundingBox));
      assert.deepEqual(ball.index.array.slice(0, original.index.count), original.index.array);
      for (const [name, source] of Object.entries(original.attributes)) {
        const target = ball.attributes[name];
        assert.equal(target.count, ball.attributes.position.count);
        for (let i = 0; i < n; i++)
          for (let j = 0; j < source.itemSize; j++) {
            const a = source.getComponent(i, j),
              b = target.getComponent(i, j);
            if (name === 'uv1' && j === 1)
              assert.ok(b > 0 && b <= a); // Contact shadow
            else assert.equal(a, b);
          }
      }
      const dyes = new Set();
      for (let i = original.index.count; i < ball.index.count; i++) {
        const j = ball.index.getX(i);
        assert.ok(j >= n && j < ball.attributes.position.count);
        assert.equal(Math.round(63 * ball.attributes.uv1.getX(j)), 29);
        dyes.add(-1 - ball.attributes.uv.getX(j));
      }
      assert.deepEqual([...dyes].sort(), [0, 1, 2, 3]);
    },
  );
}
