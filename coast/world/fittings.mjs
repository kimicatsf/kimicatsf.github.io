// Repeated street furniture, signs and balconies. Each group has one
// geometry. Repack the visible prefix for each shadow, mirror or reflection.
import * as T from '../vendor/engine.mjs';
const m = new T.Matrix4();
export class Fittings {
  constructor(g, material, flags) {
    const { repeat, from = 0, to = Infinity, scale = true } = flags;
    const { origin, poses } = repeat;
    g.translate(-origin[0], -origin[1], -origin[2]);
    const mesh = (this.mesh = new T.InstancedMesh(g, material, poses.length));
    const { center, radius } = g.boundingSphere;
    this.facade = flags.facade;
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
  select(eye, quality, leg = -1, view) {
    const { mesh, buffer, active, spheres } = this;
    if (this.facade) {
      const simple = view?.wide || view?.far || view?.probe || view?.mirror;
      const mode = simple && view.stage?.quality;
      const [lite, sport] = this.facade;
      mesh.geometry.setDrawRange(0, mode === 'lite' ? lite : mode === 'sport' ? sport : Infinity);
    }
    const q = this.scale ? quality : 1;
    const near = this.from / q,
      far = this.to / q;
    const bounds = mesh.boundingSphere;
    if (
      (this.perLeg && leg < 0) ||
      bounds.distanceToPoint(eye) > far ||
      (view && !view.volume.intersectsSphere(bounds))
    ) {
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
      const draw = +(
        selected &&
        d < (far + b.radius) ** 2 &&
        (!near || d >= (near + b.radius) ** 2) &&
        (!view || view.sees(b.center.x, b.center.y, b.center.z, b.radius)) &&
        !view?.sight?.hidden(b.center.x, b.center.y + b.radius, b.center.z, b.radius, b.radius)
      );
      if (active[i] !== draw) {
        dirty = true;
        active[i] = draw;
      }
      if (draw === 0) continue;
      if (dirty) target.set(buffer.subarray(16 * i, 16 * i + 16), 16 * n);
      n++;
    }
    if (dirty && n) {
      const a = mesh.instanceMatrix;
      a.clearUpdateRanges();
      a.addUpdateRange(0, 16 * n);
      a.needsUpdate = true;
    }
    mesh.count = n;
    mesh.visible = n > 0;
  }
}
