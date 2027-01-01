import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3, Vector4, Quaternion } from '../coast/vendor/engine.mjs';
import { projector as p, projectorCamera, aimProjector } from '../coast/view/projectors.mjs';
import { randomStream } from '../coast/core/math.mjs';
test('the two light frusta match the shader on pitched and banked approaches, including a sideways car', () => {
  const r = randomStream(17);
  const cam = projectorCamera();
  for (let i = 0; i < 300; i++) {
    const yaw = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 6.284 * r());
    const dive = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 0.59 * r() - 0.295);
    const roll = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.423 * r() - 0.2115);
    const q = yaw.multiply(dive).multiply(roll);
    const f = new Vector3(1, 0, 0).applyQuaternion(q);
    const u = new Vector3(0, 1, 0).applyQuaternion(q);
    const s = new Vector3(0, 0, 1).applyQuaternion(q);
    const center = new Vector3(1200 * r(), 92 * r(), 746 * r());
    for (const side of [-1, 1]) {
      const origin = center
        .clone()
        .addScaledVector(f, p.forward)
        .addScaledVector(u, p.elevation)
        .addScaledVector(s, p.half * side);
      const pose = new Vector4(center.x, center.z, f.x, f.z);
      const beam = new Vector4(center.y + 0.103, f.y, 1, 0);
      aimProjector(cam, pose, beam, u, side);
      assert.ok(origin.distanceTo(cam.position) < 1e-8);
      for (const x of [p.near + 0.003, 1, 13, 33.21, p.far - 0.36]) {
        const z = (r() - 0.5) * x * 1.2,
          y = (r() - 0.57) * x * 0.42;
        const v = origin
          .clone()
          .addScaledVector(f, x)
          .addScaledVector(s, z)
          .addScaledVector(u, y)
          .project(cam);
        assert.ok(Math.abs(v.x - z / (x * p.horizontal)) < 1e-9);
        assert.ok(Math.abs(v.y - (y / (x * p.vertical) + p.offset)) < 1e-9);
        assert.ok(Math.abs(v.z * 0.5 + 0.5 - (p.far / (p.far - p.near)) * (1 - p.near / x)) < 1e-9);
      }
    }
  }
});
