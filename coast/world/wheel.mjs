// The wheel and the gondolas share a clock and a bearing line. Sample
// their angle from race time, so a seek or replay doesn't need to step
// a second world simulation.
import * as T from '../vendor/engine.mjs';
import { TAU, G } from '../core/math.mjs';

export const RIM = 21.23,
  COUNT = 36,
  RIDE = 148;
const omega = TAU / RIDE;
export const wheelAngle = (t) => (t + 1.8) * omega;
const m = new T.Matrix4();
export function cabinTransform(out, axis, t, id) {
  const angle = wheelAngle(t) + (TAU * id) / COUNT;
  const y = RIM * Math.cos(angle),
    z = RIM * Math.sin(angle);
  // At cruising speed the hanger follows the resultant of gravity
  // and the acceleration in the rotating frame.
  const lean = -Math.atan2(z * omega * omega, G - y * omega * omega);
  out.makeRotationAxis(axis, lean);
  return out.setPosition(-axis.z * z, y, axis.x * z);
}
export function observation(stage, g, material, { role, center, axis }) {
  const pivot = new T.Vector3(...center),
    line = new T.Vector3(...axis).normalize();
  if (role === 'capsule') {
    g.translate(-pivot.x, RIM - pivot.y, -pivot.z);
    const set = new T.InstancedMesh(g, material, COUNT);
    set.position.copy(pivot);
    set.updateMatrix();
    set.instanceMatrix.setUsage(T.DynamicDrawUsage);
    set.boundingSphere = new T.Sphere(new T.Vector3(), RIM + 3.2);
    function animate(dt, t) {
      for (let i = 0; i < COUNT; i++) {
        cabinTransform(m, line, t, i);
        set.setMatrixAt(i, m);
      }
      set.instanceMatrix.needsUpdate = true;
    }
    animate(0, 0);
    stage.prepare.push(animate);
    return set;
  }
  if (role !== 'rim') throw Error('Unknown wheel part ' + role);
  g.translate(-pivot.x, -pivot.y, -pivot.z);
  const wheel = new T.Mesh(g, material);
  wheel.position.copy(pivot);
  stage.prepare.push((dt, t) => {
    wheel.quaternion.setFromAxisAngle(line, wheelAngle(t));
    wheel.updateMatrix();
  });
  return wheel;
}
