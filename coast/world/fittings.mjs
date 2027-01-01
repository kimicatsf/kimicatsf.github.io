// Repeated street furniture, signs and balconies. Each group has one
// geometry. Use the same active rows for shadows, mirrors and reflections.
import * as T from '../vendor/engine.mjs';
const m = new T.Matrix4();
export class Fittings {
  constructor(g, material, flags) {
    const { repeat, from = 0, to = Infinity, scale = true } = flags;
    const { origin, poses } = repeat;
    g.translate(-origin[0], -origin[1], -origin[2]);
    const mesh = (this.mesh = new T.InstancedMesh(g, material, poses.length));
    const { center, radius } = g.boundingSphere;
    this.from = from;
    this.perLeg = flags.perLeg || 0;
    this.to = to;
    this.scale = scale;
    this.spheres = [];
    for (let i = 0; i < poses.length; i++) {
      const [a, b, c, d, e, f, h, j, k, x, y, z] = poses[i];
      m.set(a, d, h, x, b, e, j, y, c, f, k, z, 0, 0, 0, 1);
      mesh.setMatrixAt(i, m);
      this.spheres.push(new T.Sphere(center.clone().applyMatrix4(m), radius * m.getMaxScaleOnAxis()));
    }
    mesh.computeBoundingSphere();
    this.buffer = mesh.instanceMatrix.array.slice();
    this.active = new Uint8Array(poses.length).fill(1);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  }
  select(eye, quality, leg = -1) {
    const { mesh, buffer, active, spheres } = this;
    const q = this.scale ? quality : 1;
    const near = this.from / q,
      far = this.to / q;
    if ((this.perLeg && leg < 0) || mesh.boundingSphere.distanceToPoint(eye) > far) {
      mesh.visible = false;
      return;
    }
    let n = 0,
      dirty = false;
    const target = mesh.instanceMatrix.array;
    for (let i = 0; i < spheres.length; i++) {
      const b = spheres[i],
        d = eye.distanceToSquared(b.center);
      const selected = !this.perLeg || Math.floor(i / this.perLeg) === leg;
      const draw = +(selected && d < (far + b.radius) ** 2 && (!near || d >= (near + b.radius) ** 2));
      if (active[i] !== draw) {
        dirty = true;
        active[i] = draw;
      }
      if (draw === 0) continue;
      if (dirty) target.set(buffer.subarray(16 * i, 16 * i + 16), 16 * n);
      n++;
    }
    if (dirty) mesh.instanceMatrix.needsUpdate = true;
    mesh.count = n;
    mesh.visible = n > 0;
  }
}
