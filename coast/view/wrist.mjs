import * as T from '../vendor/engine.mjs';
import { V } from './stage.mjs';
import { JIG } from '../core/cell.mjs';
import { clamp } from '../core/math.mjs';

// Bend the long fabric cuff, not the palm holding the rim. The two
// straight sections meet on a short Bezier fillet at the wrist. Each
// cross-section follows its tangent, so a stripe cannot flatten out on
// the outside of a deep bend or pull apart from the stitching.
const length = 0.051;

export class Wrist {
  constructor(hand, sign) {
    this.hand = hand;
    this.pivot = V((JIG.grip + 0.013) * sign, -0.012, 0.081);
    this.rest = V(0.006 * sign, -0.023, 0.09).normalize();
    const base = (this.source = hand.geometry);
    const g = (hand.geometry = base.clone());
    const { normal, position } = base.attributes;
    const packed = new T.Float32BufferAttribute(3 * normal.count, 3);
    packed.setUsage(T.DynamicDrawUsage);
    g.setAttribute('normal', packed);
    g.attributes.position.setUsage(T.DynamicDrawUsage);
    hand.frustumCulled = false;
    const points = (this.points = new Float32Array(position.count * 10));
    this.offset = 0;
    const p = (this.point = V()),
      n = (this.normal = V());
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      n.fromBufferAttribute(normal, i).normalize();
      packed.setXYZ(i, n.x, n.y, n.z);
      const t = clamp(0.5 + (0.5 * (p.z - this.pivot.z)) / (length * this.rest.z), 0, 1);
      if (!t) continue;
      p.sub(this.pivot).addScaledVector(this.rest, (1 - 2 * t) * length);
      const j = this.offset;
      points[j] = i;
      points[j + 1] = t;
      p.toArray(points, j + 2);
      n.toArray(points, j + 5);
      points[j + 8] = -(1 - t) * (1 - t) * length;
      points[j + 9] = t * t * length;
      this.offset += 10;
    }
    this.q = new T.Quaternion();
    this.roll = new T.Quaternion();
    this.axis = V();
    this.last = V();
  }
  align(wrist, elbow) {
    const { axis, hand, pivot, points, point, normal, rest, q, roll, last } = this;
    axis.subVectors(elbow, wrist).normalize().applyQuaternion(roll.copy(hand.quaternion).invert());
    if (last.distanceToSquared(axis) < 0.0000004) return;
    last.copy(axis);
    q.setFromUnitVectors(rest, axis);
    const a = hand.geometry.attributes;
    for (let j = 0; j < this.offset; j += 10) {
      const i = points[j],
        t = points[j + 1];
      roll.set(t * q.x, t * q.y, t * q.z, 1 + t * (q.w - 1)).normalize();
      point
        .fromArray(points, j + 2)
        .applyQuaternion(roll)
        .add(pivot)
        .addScaledVector(rest, points[j + 8])
        .addScaledVector(axis, points[j + 9]);
      normal.fromArray(points, j + 5).applyQuaternion(roll);
      a.position.setXYZ(i, point.x, point.y, point.z);
      a.normal.setXYZ(i, normal.x, normal.y, normal.z);
    }
    a.position.needsUpdate = a.normal.needsUpdate = true;
  }
  dispose() {
    this.hand.geometry.dispose();
    this.hand.geometry = this.source;
  }
}
