import { projector } from './projectors.mjs';
import { silhouette } from './silhouette.mjs';
import { afterfire } from '../core/power.mjs';
import { impressions } from './creases.mjs';
import { loadPatch } from './casing.mjs';
import { Rotary } from './rotary.mjs';
import { Exhaust } from './pipe.mjs';
import * as T from '../vendor/engine.mjs';
import { METRICS as CAR } from '../core/rig.mjs';
import { clamp, smooth } from '../core/math.mjs';
import { incidentAt } from './cabinLight.mjs';
import { V } from './stage.mjs';
import { stand } from './plinth.mjs';
import { Visor } from './visor.mjs';
import { makeModel, refinish } from './paint.mjs';
import { Cluster, Sleeves, driver } from './cabin.mjs';
import { Mirror, Probe } from './probe.mjs';

// Position the mesh at its design origin, a point on the body directly
// below the sprung mass. Do not floor the body or wheels by sampling the road
// a second time. That would hide flight, braking dive, roll and wheel travel.
const basis = new T.Matrix4();
const inner = V();
// Plane fitted to the four current contact heights. The car can roll,
// dive, or leave the road independently of the plane.
export function grounding(plane, c) {
  const { F, R, wheels } = c;
  const a = wheels[0].ground.h,
    b = wheels[1].ground.h;
  const k = wheels[2].ground.h,
    l = wheels[3].ground.h;
  const fy = ((a + b - k - l) * 0.5) / (CAR.back + CAR.front);
  const ry = 0.5 * ((b - a) / CAR.frontTrack + (l - k) / CAR.rearTrack);
  const x = ry * F.z - R.z * fy;
  const y = R.z * F.x - R.x * F.z;
  const z = R.x * fy - ry * F.x;
  const h = (a + b) * 0.5 - CAR.front * fy;
  const originX = c.x - CAR.sprungHeight * c.U.x;
  const originZ = c.z - CAR.sprungHeight * c.U.z;
  plane
    .set(x, y, z, -(x * originX + y * h + z * originZ))
    .multiplyScalar(1 / Math.max(0.1, Math.hypot(x, y, z)));
}

function gap(c, i) {
  const w = c.wheels[i];
  return Math.max(0, w.hub.y - w.ground.h - w.freeRadius * c.U.y);
}

export function pose(model, c, reduced = false) {
  const { car, hubs, uniforms } = model;
  const { F, U, R } = c;
  grounding(uniforms.groundPlane.value, c);
  uniforms.wheels.value.set(c.x, c.z, F.x, F.z);
  basis.set(R.x, U.x, -F.x, 0, R.y, U.y, -F.y, 0, R.z, U.z, -F.z, 0, 0, 0, 0, 1);
  car.quaternion.setFromRotationMatrix(basis);
  car.position.set(c.x - CAR.sprungHeight * U.x, c.y - CAR.sprungHeight * U.y, c.z - CAR.sprungHeight * U.z);
  if (model.cabin) {
    car.updateMatrix();
    incidentAt(uniforms, car.matrix);
  }
  for (let i = 0; i < hubs.length; i++) {
    const h = hubs[i],
      w = c.wheels[i];
    h.upright.position.y = CAR.sprungHeight + w.rest + w.q;
    h.upright.rotation.y = -w.steer;
    h.upright.rotation.z = -w.camber;
    // Bind the outer joints to the same steering, camber and
    // suspension transform. The inboard pivots stay on the tub.
    const joint = uniforms.upright.value[i];
    joint.makeRotationFromQuaternion(h.upright.quaternion);
    inner.copy(h.bind).applyMatrix4(joint).negate().add(h.upright.position);
    joint.setPosition(inner);
    h.rim.rotation.x = -w.rotation;
    h.speed = w.spin;
    uniforms.treadGrit.value.setComponent(i, w.temp.coverage || 0);
    uniforms.padTrack.value.setComponent(i, w.temp.face);
    uniforms.rotor.value.setComponent(i, w.temp.disc);
    loadPatch(uniforms.patches.value.elements, uniforms.flex.value.elements, c, w, i);
  }
  uniforms.braking.value = c.brake > 0.035 || c.hand > 0.1 ? 1 : 0;
  const f = c.frame;
  const lamp = f && f.s > 2381 && f.s < 2643;
  uniforms.lights.value = lamp ? 1 : 0.52;
  if (lamp) {
    uniforms.laneFrame.value.set(f.x, f.y, f.z, f.s);
    uniforms.culvert.value.set(f.fx, f.dy, f.fz, f.bank);
  } else uniforms.laneFrame.value.w = 0;
  uniforms.reverse.value = c.engine.gear < 0 ? 1 : 0;
  impressions(uniforms, c.scars, model.playerPaint);
  uniforms.soil.value = clamp(c.dust || 0, 0, 1);
  if (model.nodes.Hands) driver(model, c, reduced);
}

function modelFor(stage, data, entry, panels) {
  return makeModel(stage, { ...data, panels }, entry);
}

function rival(stage, data, entry) {
  const { panels, distant } = data.entries[entry];
  const near = modelFor(stage, data, entry, panels);
  const far = new T.Mesh(distant, near.paint);
  far.layers.set(2);
  far.visible = false;
  near.car.add(far);
  near.lod = far;
  near.visibleDistance = 1e6;
  return near;
}

function detail(model, distance, quality, focused) {
  model.visibleDistance = distance;
  const far = model.lod;
  if (!far) return;
  const fall = quality === 'lite' ? 27 : quality === 'sport' ? 41 : 59;
  const distant = !focused && distance > fall + (far.visible ? -3 : 3);
  if (distant !== far.visible) {
    for (const child of model.car.children) child.visible = child === model.proxy || !distant;
    far.visible = distant;
  }
  model.car.visible = distance < (quality === 'lite' ? 330 : 680);
}

export class Fleet {
  constructor(stage, roadMaterial, data, players) {
    this.stage = stage;
    this.roadMaterial = roadMaterial;
    this.probe = new Probe(stage);
    this.players = players;
    this.data = data;
    this.models = players.map((id, i) => (i ? rival(stage, data, id) : makeModel(stage, data, id)));
    stage.film.actors = this.models.map((model) => model.car);
    this.player = this.models[0];
    for (const model of this.models) model.playerPaint = this.player.uniforms.enamel.value;
    // A low-detail silhouette for each moving pair of projector shadows.
    // Ghosts are deliberately excluded so their lap cannot darken yours.
    this.models.forEach((model, i) => {
      const proxy = new T.Mesh(data.entries[players[i]].distant, stage.depthMat);
      model.outline = proxy.geometry;
      model.shadow = data.shadow ??= silhouette();
      proxy.name = 'Moving shadow silhouette';
      proxy.layers.set(projector.layer);
      proxy.layers.enable(12);
      model.proxy = proxy;
      model.car.add(proxy);
    });
    this.exhaust = new Exhaust(stage, this.models, roadMaterial);
    this.rotary = new Rotary(stage, this.models);
    this.jacket = new Sleeves(this.player);
    this.mirror = new Mirror(this.probe, this.player);
    this.cluster = new Cluster(this.player);
    this.visor = new Visor(stage, this.player);
    this.center = V();
  }
  refinish(id) {
    refinish(this.player, id);
    this.stage.film.cut = true;
  }
  place(
    pack,
    {
      cockpit = false,
      reduced = false,
      imperial = false,
      focus = 0,
      forwardMount = false,
      overShoulder = false,
      helmetTurn = null,
    } = {},
  ) {
    const { models, stage, player, probe, roadMaterial } = this;
    const { camera } = stage;
    const u = roadMaterial.uniforms;
    // Cars seen through the long lens may occupy more pixels at 140 m
    // than a nearby car in a wide shot. Resolve the other drivers too.
    const magnification = Math.min(4, Math.max(1, 21 / camera.fov));
    let n = 0;
    u.activePipes.value = 0;
    for (let i = 0; i < models.length; i++) {
      const car = pack[i],
        model = models[i];
      if (!car || car.hidden) {
        model.car.visible = false;
        continue;
      }
      model.car.visible = true;
      model.proxy.geometry = stage.quality === 'lite' ? model.shadow : model.outline;
      pose(model, car, reduced);
      model.uniforms.blink.value = car.ghost
        ? 0.16 + 0.15 * Math.sin(13 * stage.uniforms.clockSeconds.value)
        : 0;
      detail(
        model,
        camera.position.distanceTo(model.car.position) / magnification,
        stage.quality,
        i === focus,
      );
      if (i === focus) {
        probe.center.set(car.x + car.U.x * 0.54, car.y + car.U.y * 0.54, car.z + car.U.z * 0.54);
        u.ownSpeed.value = car.speed;
      }
      if (n < u.footprint.value.length && model.car.visible) {
        model.uniforms.exhaust.value = car.ghost ? 0 : afterfire(car.engine);
        this.exhaust.place(i, model, car, n);
        u.activePipes.value += model.uniforms.exhaust.value;
        u.clearances.value[n].set(gap(car, 0), gap(car, 1), gap(car, 2), gap(car, 3));
        u.optics.value[n].copy(model.uniforms.bulbs.value);
        u.lampUp.value[n].set(car.U.x, car.U.y, car.U.z, 0);
        if (u.skyLight.value.y > 0.5) model.uniforms.lights.value = 1;
        u.beams.value[n].set(car.y, car.F.y, model.uniforms.lights.value, model.uniforms.braking.value);
        u.footprint.value[n++].set(car.x, car.z, car.F.x, car.F.z);
      }
    }
    u.bodies.value = n;
    const eye = cockpit && focus === 0;
    this.cluster.screen.visible = eye || (overShoulder && !focus);
    this.mirror.visible = eye;
    if (eye) this.mirror.warn(pack);
    this.visor.update(pack[0]?.pane, eye, reduced);
    player.nodes.Helmet.visible = !eye;
    if (helmetTurn !== null) {
      const { holder, sample } = (this.stand ??= stand(player));
      holder.visible = true;
      sample.rotation.y = helmetTurn;
    } else if (this.stand) this.stand.holder.visible = false;
    // A close halo upright sits outside the useful binocular field.
    player.nodes.Pillar.visible = !eye;
    player.nodes.Glass.visible = !eye && !forwardMount;
    this.jacket.body.visible = player.car.visible;
    if (player.car.visible) this.jacket.update();
    if (this.cluster.screen.visible) this.cluster.update(pack[0], imperial);
  }
  setGhost(entry) {
    if (entry === this.targetEntry) return;
    const old = this.target;
    if (old) {
      old.car.removeFromParent();
      old.paint.dispose();
      old.glass.dispose();
      old.solid.dispose();
      this.target = null;
    }
    this.targetEntry = entry;
    if (entry == null) return;
    const other = (this.target = rival(this.stage, this.data, entry));
    // A depth prepass on the exact same transforms keeps the far wing,
    // brake discs and seats from accumulating through a translucent body.
    const paint = other.paint;
    paint.transparent = true;
    paint.depthWrite = false;
    const solid = (other.solid = new T.ShaderMaterial({
      colorWrite: false,
      transparent: true,
      depthWrite: true,
      uniforms: paint.uniforms,
      vertexShader: paint.vertexShader,
      fragmentShader: 'void main(){gl_FragColor=vec4(0.);}',
    }));
    const parts = [];
    other.car.traverse((node) => {
      if (node.isMesh) parts.push(node);
    });
    for (const mesh of parts) {
      const depth = new T.Mesh(mesh.geometry, solid);
      depth.layers.set(3);
      depth.renderOrder = 2;
      mesh.add(depth);
      mesh.layers.set(3);
      mesh.renderOrder = 3;
    }
    other.car.visible = false;
  }
  ghost(car) {
    const model = this.target;
    if (!model) return;
    const own = this.player.car;
    const gap = car ? Math.hypot(car.x - own.position.x, car.z - own.position.z) : 0;
    const alpha = smooth(1.38, 6.7, gap) * (1 - smooth(211, 322, gap));
    model.car.visible = alpha > 0.018;
    if (!model.car.visible) return;
    pose(model, car);
    detail(model, gap, this.stage.quality, false);
    model.uniforms.spectral.value = alpha;
  }
  dispose() {
    this.setGhost(null);
    this.mirror.dispose();
    this.probe.dispose();
    this.rotary.dispose();
    this.cluster.dispose();
    this.visor.dispose();
    this.jacket.dispose();
    this.stand?.holder.geometry.dispose();
    for (const model of this.models) {
      model.car.removeFromParent();
      model.paint.dispose();
      model.cabin?.dispose();
      model.glass.dispose();
    }
  }
}
