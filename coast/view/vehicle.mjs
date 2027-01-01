import * as T from '../vendor/engine.mjs';
import { METRICS as CAR } from '../core/rig.mjs';
import { clamp } from '../core/math.mjs';
import { V } from './stage.mjs';
import { makeModel } from './paint.mjs';
import { Cluster, Sleeves, driver } from './cabin.mjs';
import { Mirror, Probe } from './probe.mjs';

// Position the mesh at its design origin, a point on the body directly
// below the sprung mass. Do not floor the body or wheels by sampling the road
// a second time. That would hide flight, braking dive, roll and wheel travel.
const basis = new T.Matrix4();
export function pose(model, c) {
  const { car, hubs, uniforms } = model;
  const { F, U, R } = c;
  basis.set(R.x, U.x, -F.x, 0, R.y, U.y, -F.y, 0, R.z, U.z, -F.z, 0, 0, 0, 0, 1);
  car.quaternion.setFromRotationMatrix(basis);
  car.position.set(c.x - CAR.sprungHeight * U.x, c.y - CAR.sprungHeight * U.y, c.z - CAR.sprungHeight * U.z);
  for (let i = 0; i < hubs.length; i++) {
    const h = hubs[i],
      w = c.wheels[i];
    h.upright.position.y = CAR.sprungHeight + w.rest + w.q;
    h.upright.rotation.y = -w.steer;
    h.rim.rotation.x = -w.rotation;
  }
  uniforms.braking.value = c.brake > 0.035 || c.hand > 0.1 ? 1 : 0;
  uniforms.reverse.value = c.engine.gear < 0 ? 1 : 0;
  uniforms.soil.value = clamp(c.dust || 0, 0, 1);
  if (model.nodes.Hands) driver(model, c);
}

function modelFor(stage, data, entry, panels) {
  return makeModel(stage, { ...data, panels }, entry);
}

function rival(stage, data, entry) {
  const near = modelFor(stage, data, entry, data.grid);
  const far = new T.Mesh(data.distant.Body, near.paint);
  far.layers.set(2);
  far.visible = false;
  near.car.add(far);
  near.lod = far;
  near.visibleDistance = 1e6;
  return near;
}

function detail(model, distance, quality, focused) {
  const far = model.lod;
  if (!far) return;
  const fall = quality === 'lite' ? 27 : quality === 'sport' ? 41 : 59;
  const distant = !focused && distance > fall + (far.visible ? -3 : 3);
  if (distant !== far.visible) {
    for (const child of model.car.children) child.visible = !distant;
    far.visible = distant;
  }
  model.car.visible = distance < (quality === 'lite' ? 330 : 680);
  model.visibleDistance = distance;
}

export class Fleet {
  constructor(stage, roadMaterial, data, players) {
    this.stage = stage;
    this.roadMaterial = roadMaterial;
    this.probe = new Probe(stage);
    this.players = players;
    this.data = data;
    this.models = players.map((id, i) => (i ? rival(stage, data, id) : makeModel(stage, data, id)));
    this.player = this.models[0];
    this.jacket = new Sleeves(this.player);
    this.mirror = new Mirror(this.probe, this.player);
    this.cluster = new Cluster(this.player);
    this.center = V();
  }
  place(pack, { cockpit = false, imperial = false, focus = 0, bonnet = false } = {}) {
    const { models, stage, player, probe, roadMaterial } = this;
    const { camera } = stage;
    const u = roadMaterial.uniforms;
    let n = 0;
    for (let i = 0; i < models.length; i++) {
      const car = pack[i],
        model = models[i];
      if (!car || car.hidden) {
        model.car.visible = false;
        continue;
      }
      model.car.visible = true;
      pose(model, car);
      detail(model, camera.position.distanceTo(model.car.position), stage.quality, i === focus);
      if (i === focus) {
        probe.center.set(car.x + car.U.x * 0.54, car.y + car.U.y * 0.54, car.z + car.U.z * 0.54);
        u.ownSpeed.value = car.speed;
      }
      if (n < u.footprint.value.length && model.car.visible) {
        u.footprint.value[n++].set(car.x, car.z, car.F.x, car.F.z);
      }
    }
    u.bodies.value = n;
    const eye = cockpit && focus === 0;
    this.cluster.screen.visible = eye;
    this.mirror.visible = eye;
    player.nodes.Helmet.visible = !eye;
    player.nodes.Glass.visible = !eye && !bonnet;
    this.jacket.body.visible = player.car.visible;
    if (player.car.visible) this.jacket.update();
    if (eye) this.cluster.update(pack[0], imperial);
  }
  dispose() {
    this.mirror.dispose();
    this.probe.dispose();
    this.cluster.dispose();
    this.jacket.dispose();
    for (const model of this.models) {
      model.car.removeFromParent();
      model.paint.dispose();
      model.glass.dispose();
    }
  }
}
