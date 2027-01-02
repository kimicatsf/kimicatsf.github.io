import { Vector3 } from '../vendor/engine.mjs';
import { throughGate, TOWER } from '../core/landmarks.mjs';
import { clamp, wrap, turn, TAU } from '../core/math.mjs';
import { HEADLAND, pointXZ } from '../world/headland.mjs';
import { Moment } from './moment.mjs';

const { atan2, cos, sin, atan, hypot, abs, max } = Math;
const rad = Math.PI / 180;
const add = (p, x, y, z) => [p[0] + x, p[1] + y, p[2] + z];

// Aim at individual faces of the 3D models. The four clocks are on
// separate walls. The bridge and the flags have gaps in their silhouettes.
export function subject(road, key, eye) {
  if (key === 'gate') {
    const at = throughGate(road);
    const tips = [-1, 1].flatMap((s) => [
      at(TOWER, 222, 14.25 * s),
      at(TOWER, 204, 14.49 * s),
      at(TOWER, 178, 14.83 * s),
    ]);
    return { p: at(TOWER, 178, 0), w: 39, h: 106, depth: 9, samples: tips, minimum: 4 };
  }
  if (key === 'clock') {
    const f = road.at(2243, 38.1);
    const x = f.px,
      z = f.pz;
    let best = -Infinity,
      p;
    for (const [u, v] of [
      [f.fx, f.fz],
      [-f.fx, -f.fz],
      [f.fz, -f.fx],
      [-f.fz, f.fx],
    ]) {
      const near = u * (eye.x - x) + v * (eye.z - z);
      if (near > best) {
        best = near;
        p = [x + 4.94 * u, 42.8, z + 4.94 * v];
      }
    }
    return { p, w: 5.48, h: 5.48, depth: 2.65 };
  }
  if (key === 'flags') {
    const p = [1085.495, 42.031, 457.384];
    const samples = [-1.5, -0.5, 0.5, 1.5].map((i) => add(p, 0, i * 1.939, 0));
    return { p, w: 2.1, h: 7.36, depth: 2.59, samples, minimum: 3 };
  }
  if (key === 'pit') {
    const p = [807.12, 27.39, 128.97];
    return {
      p,
      w: 10.2,
      h: 2.3,
      depth: 2.48,
      samples: [-4.323, -2.65, -0.96, 1.25, 2.97, 4.22].map((x) => add(p, x, 0, 0.2 * x)),
      minimum: 3,
    };
  }
  if (key === 'shelf') return { p: [220.42, 47.2, 32.8], w: 4.3, h: 6.33, depth: 3.12 };
  if (key === 'keeper') {
    const [x, z] = pointXZ(-21.102, -0.86);
    return { p: [x, HEADLAND.y - 1.23, z], w: 0.8, h: 1.72, depth: 1.53 };
  }
  if (key === 'eyes') return { p: [1039.5, 315.5, 1996], w: 30.8, h: 18.7, depth: 18.4 };
  throw Error('Unknown viewpoint');
}
function angles(a, p) {
  const x = p[0] - a.x,
    z = p[2] - a.z,
    y = p[1] - a.y;
  return { yaw: atan2(z, x), pitch: atan2(y, hypot(x, z)), range: hypot(x, y, z) };
}
export const shortEnd = 17,
  longEnd = 1370;
const diorama = 1.5;

// The driver has stopped time. The viewfinder sits above the car at
// its actual position, with a 36 × 24 mm image gate. A long lens lets
// the player see the crown well over a kilometre away.
export class Scout {
  constructor(session, site) {
    this.site = site;
    this.moment = new Moment(session, session.tape.count);
    this.shape = 1;
    this.exposure = 0;
    this.fNumber = 0;
    this.zoom = 0;
    this.car = this.moment.centre[0];
    const { x, y, z } = this.car;
    this.eye = new Vector3(x, y + 2.5, z);
    this.mark = subject(session.road, site.id, this.eye);
    this.centre = angles(this.eye, this.mark.p);
    this.span = max(this.mark.w / diorama, this.mark.h);
    this.plane = this.centre.range;
    this.home();
  }
  home() {
    // Open toward the indicated side of the road. Picking the subject
    // out of the scene and the final crop are left to the photographer.
    const { fx, fz } = this.car.frame;
    const [offset, pitch, mm] = {
      pit: [71, 4, 22],
      gate: [-37, 13, 21],
      eyes: [-13, 6, 55],
      flags: [-25, 9, 30],
      clock: [71, 23, 21],
      keeper: [-65, 3, 29],
      shelf: [-48, 6, 29],
    }[this.site.id];
    this.yaw = atan2(fz, fx) + offset * rad;
    this.pitch = pitch * rad;
    this.lens(mm);
  }
  get vertical() {
    return 2 * atan(12 / this.mm);
  }
  get horizontal() {
    return 2 * atan(18 / this.mm);
  }
  lens(mm) {
    this.mm = clamp(mm, shortEnd, longEnd);
    this.dirty = true;
  }
  nudge(dx, dy) {
    this.yaw = wrap(this.yaw + (this.horizontal * dx) / max(0.38, cos(this.pitch)) + Math.PI, TAU) - Math.PI;
    this.pitch = clamp(this.pitch + this.vertical * dy, -0.52, 1.273);
    this.dirty = true;
  }
  get ideal() {
    return clamp((14.8 * this.plane) / this.span, shortEnd, longEnd);
  }
  get direction() {
    return [
      (turn(this.yaw, this.centre.yaw) * cos(this.pitch)) / this.horizontal,
      (this.centre.pitch - this.pitch) / this.vertical,
    ];
  }
  locate() {
    this.yaw = this.centre.yaw;
    this.pitch = this.centre.pitch;
    // Centre and frame. The tallest tower needs almost the entire zoom
    // range before it is recognisable. Keep light and occlusion checks.
    this.lens(this.ideal);
  }
  frame(lens, pack, time, dt) {
    lens.start('scout', dt, time);
    lens.pos.copy(this.eye);
    lens.u.set(0, 1, 0);
    lens.aim
      .set(cos(this.yaw) * cos(this.pitch), sin(this.pitch), sin(this.yaw) * cos(this.pitch))
      .add(this.eye);
    lens.apply(this.vertical / rad, 0.32);
    const plate = lens.stage.film.plate;
    if (plate) {
      // Spread the eight ray samples over one pixel for a clean print.
      const cam = lens.stage.camera;
      const p = cam.projectionMatrix.elements;
      const i = plate.count % 8;
      p[8] += (i - 3.5) / 4 / lens.stage.film.frame.width;
      p[9] += (((i * 3 + 1) % 8) - 3.5) / 4 / lens.stage.film.frame.height;
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    }
    return { plane: this.plane, stop: 0, shutter: 0, hideGhost: true, external: true, focus: 0 };
  }
  render(venue) {
    return venue.render(0, 1, {
      pose: this.moment.centre,
      instant: this.moment.time,
      director: this,
      reduced: true,
    });
  }
}

// Test the central, unblurred projection before taking the exposure.
// No selection by station alone. A sign or a tree in front of the
// subject is a reason to move, even if the player aimed correctly.
function pixel(camera, position) {
  const q = new Vector3(...position).applyMatrix4(camera.matrixWorldInverse);
  const depth = -q.z;
  q.applyMatrix4(camera.projectionMatrix);
  return { u: 0.5 + 0.5 * q.x, v: 0.5 - 0.5 * q.y, depth };
}
export function framing(scout, camera, sky) {
  const { mark, site } = scout;
  const { u, v, depth } = pixel(camera, mark.p);
  if (site.id === 'eyes' && sky !== 'dusk') return 'light';
  if (site.id === 'gate' && sky === 'fog') return 'fog';
  if (depth <= 0 || u < 0.025 || v < 0.025 || u > 0.975 || v > 0.975) return 'aim';
  const w = (mark.w * scout.mm) / (36 * depth),
    h = (mark.h * scout.mm) / (24 * depth);
  const fill = max(w, h);
  if (fill > 0.935) return 'wide';
  if (fill < (site.id === 'pit' ? 0.32 : 0.242)) return 'near';
  if (abs(u - 0.5) > 0.461 - w * 0.48 || abs(v - 0.5) > 0.461 - h * 0.48) return 'aim';
  return 'check';
}
export function sightLine(scout, camera, plate) {
  const { mark } = scout;
  const { p, depth } = mark;
  let samples = mark.samples;
  if (!samples) {
    const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const x = right.x * mark.w * 0.14,
      z = right.z * mark.w * 0.14,
      y = mark.h * 0.152;
    samples = [p, add(p, 0, y, 0), add(p, 0, -y, 0), add(p, x, 0, z), add(p, -x, 0, -z)];
  }
  let hits = 0;
  const diffs = [];
  for (const point of samples) {
    const { u, v, depth: distance } = pixel(camera, point);
    if (distance < 0.32 || u < 0.02 || v < 0.02 || u > 0.98 || v > 0.98) continue;
    const d = plate.read(camera, u, v) - distance;
    diffs.push(d);
    if (abs(d) <= depth) hits++;
  }
  return { hits, diffs, clear: hits >= (mark.minimum ?? 3) };
}
