// Two short heritage lines behind the barrier. Rail and vehicle positions
// use the same sampled curve and the same clock, including in a replay.
import * as T from '../vendor/engine.mjs';
import { clamp, mix } from '../core/math.mjs';

export const CABLE_SPEED = 9 * 0.44704;
export const GAUGE = 1.0668;
export const TRUCK_SPAN = 4.952;
const margin = 8.54;
const ramp = 5.4;
const dwell = 11.44;

// Approximate the grip taking up and releasing the cable with a cosine
// ramp in speed. Plateau velocity is the line speed on the actual grade.
function underway(t) {
  return CABLE_SPEED * 0.5 * (t - (ramp / Math.PI) * Math.sin((Math.PI * t) / ramp));
}
export function traverse(time, distance) {
  const travel = distance / CABLE_SPEED + ramp;
  const half = travel + dwell;
  const t = time - 2 * half * Math.floor(time / (2 * half));
  const f = t >= half ? t - half : t;
  const s =
    f < ramp
      ? underway(f)
      : f < travel - ramp
        ? CABLE_SPEED * (f - 0.5 * ramp)
        : f < travel
          ? distance - underway(travel - f)
          : distance;
  return t >= half ? distance - s : s;
}

const a = new T.Vector3(),
  b = a.clone(),
  forward = a.clone(),
  up = a.clone(),
  right = a.clone(),
  pole = new T.Vector3(0, 1, 0);
export class CableRun {
  constructor(points, offset = 0) {
    this.points = points;
    const lengths = (this.lengths = new Float64Array(points.length / 3));
    for (let i = 1; i < lengths.length; i++) {
      const j = 3 * i;
      lengths[i] =
        lengths[i - 1] +
        Math.hypot(points[j] - points[j - 3], points[j + 1] - points[j - 2], points[j + 2] - points[j - 1]);
    }
    this.length = lengths.at(-1);
    this.offset = offset;
    this.period = 2 * ((this.length - 2 * margin) / CABLE_SPEED + ramp + dwell);
  }
  distance(t) {
    return margin + traverse(t + this.offset, this.length - 2 * margin);
  }
  at(out, s) {
    const { lengths, points } = this;
    let i = 0,
      j = lengths.length - 1;
    while (j > i + 1) {
      const k = (i + j) >> 1;
      if (lengths[k] > s) j = k;
      else i = k;
    }
    const f = clamp((s - lengths[i]) / (lengths[j] - lengths[i]), 0, 1);
    const u = 3 * i;
    return out.set(
      mix(points[u], points[u + 3], f),
      mix(points[u + 1], points[u + 4], f),
      mix(points[u + 2], points[u + 5], f),
    );
  }
  pose(out, t) {
    // The rigid body sits on the chord between the two truck pivots.
    const d = this.distance(t);
    this.at(a, d - TRUCK_SPAN * 0.5);
    this.at(b, d + TRUCK_SPAN * 0.5);
    forward.subVectors(b, a).normalize();
    right.crossVectors(forward, pole).normalize();
    up.crossVectors(right, forward);
    return out.makeBasis(forward, up, right).setPosition(a.lerp(b, 0.5));
  }
}

export function service(stage, g, material, { origin, line, offset }) {
  g.translate(-origin[0], -origin[1], -origin[2]);
  const mesh = new T.Mesh(g, material);
  const path = new CableRun(line, offset);
  const bell = new T.Vector3();
  (stage.bells ??= []).push(bell);
  const update = (_, t) => {
    path.pose(mesh.matrix, t);
    mesh.matrixWorldNeedsUpdate = true;
    bell.setFromMatrixPosition(mesh.matrix);
    bell.y += 2.41;
    mesh.visible = stage.origin.distanceToSquared(a) < 392 * 392;
  };
  mesh.matrixAutoUpdate = false;
  update(0, 0);
  stage.prepare.push(update);
  return mesh;
}
