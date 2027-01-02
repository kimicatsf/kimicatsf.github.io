// Yield coordinates in world space, including the poses of each fitting.
// Bounding boxes alone aren't sufficient on a curved road.
import { Vector3, Matrix4 } from '../coast/vendor/engine.mjs';
export function visit(groups, fn) {
  const point = new Vector3();
  const matrix = new Matrix4();
  for (const { g, flags, name } of groups) {
    const attr = g.attributes.position;
    const origin = flags.repeat ? new Vector3(...flags.repeat.origin) : null;
    for (const p of flags.repeat?.poses ?? [null]) {
      if (p) matrix.set(p[0], p[3], p[6], p[9], p[1], p[4], p[7], p[10], p[2], p[5], p[8], p[11], 0, 0, 0, 1);
      for (let j = 0; j < attr.count; j++) {
        point.fromBufferAttribute(attr, j);
        if (p) point.sub(origin).applyMatrix4(matrix);
        fn(point, name, g, j);
      }
    }
  }
}
