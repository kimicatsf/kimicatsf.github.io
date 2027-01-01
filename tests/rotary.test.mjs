import assert from 'node:assert/strict';
import { test } from 'node:test';
import { layout, footprint } from '../coast/view/rotary.mjs';
import { Matrix4, PerspectiveCamera } from '../coast/vendor/engine.mjs';

const frame = { width: 1600, height: 900 };
const camera = new PerspectiveCamera(57, frame.width / frame.height, 0.05, 350);
const wheel = (x, y, z, speed = 78, turn = Math.PI / 2) => ({
  hub: { rim: { matrixWorld: new Matrix4().makeRotationY(-turn).setPosition(x, y, z) }, speed },
});
test('the shutter ignores wheels behind the driver, facing away, out of view or nearly stopped', () => {
  for (const w of [
    wheel(0, 0, 1),
    wheel(11, 1, -4),
    wheel(0, 3, -3),
    wheel(0, 0, -8, 0.49),
    wheel(0, 0, -2, 110, -Math.PI / 2),
    wheel(0, 0, -0.39),
    wheel(0, 0, -52),
  ]) {
    assert.equal(footprint(w, camera, frame, 1 / 120), false);
  }
  const moving = wheel(0, 0, -3, 75);
  assert.ok(!footprint(moving, camera, frame, 0));
  assert.ok(footprint(moving, camera, frame, 1 / 120));
  assert.equal(moving.arc, 0.625);
  assert.ok(moving.span > 192 && moving.span < 230);
  const reverse = wheel(0, 0, -3, -75);
  assert.ok(footprint(reverse, camera, frame, 1 / 120));
  assert.equal(reverse.arc, moving.arc);
  assert.ok(footprint(wheel(3.99, 0.4, -4), camera, frame, 1 / 120));
});

test('the bounding circle contains the tread, anywhere in the field of view', () => {
  const p = camera.projectionMatrix.elements;
  let visible = 0;
  for (const d of [0.7, 1, 2, 7, 19, 37])
    for (let i = -5; i <= 5; i++)
      for (let j = -3; j <= 3; j++) {
        const x = i * 0.158 * d,
          y = j * 0.185 * d;
        const job = wheel(x, y, -d, 146);
        if (!footprint(job, camera, frame, 1 / 120)) continue;
        for (let a = 0; a < 6.28; a += 0.11)
          for (const z of [-0.121, 0.121]) {
            const u = (p[0] * (x + 0.339 * Math.cos(a))) / (d - z);
            const v = (p[5] * (y + 0.339 * Math.sin(a))) / (d - z);
            assert.ok(Math.hypot((u - job.x) * frame.width, (v - job.y) * frame.height) < job.span - 3.99);
          }
        visible++;
      }
  assert.ok(visible > 280);
});

for (const sport of [true, false])
  test(
    (sport ? 'Sport' : 'Ultra') +
      ' keeps every exposure in its own tile and stays within the triangle budget',
    () => {
      const width = sport ? 960 : 1920;
      for (let seed = 0; seed < 100; seed++) {
        const jobs = Array.from({ length: 28 }, (_, i) => ({
          arc: 0.05 + ((i * 23 + seed * 17) % 180) * 0.01,
          cost: seed % 3 === 0 ? 112 : 1000 + Math.floor(11400 * Math.abs(Math.sin(seed * i))),
          span: 19 + ((i * 59 + seed * 139) % 830) * (((seed % 3) + 1) / 3) ** 2,
        }));
        const count = layout(jobs, width, sport);
        assert.ok(count > 0);
        const used = jobs.filter((j) => j.active);
        assert.equal(count, used.length);
        assert.ok(used.reduce((sum, j) => sum + j.cost * j.frames, 0) <= (sport ? 354000 : 1320000));
        let bottom = 0,
          right = 0;
        for (const { side, slot, top, frames } of used) {
          const cols = width / side;
          assert.ok(frames >= 4 && frames <= (sport ? 14 : 28));
          for (let i = slot; i < slot + frames; i++) {
            const x = (i % cols) * side,
              y = top + Math.floor(i / cols) * side;
            assert.ok(x >= 0 && y >= 0 && x + side <= width && y + side <= width);
            assert.ok(y >= bottom || (y + side === bottom && x >= right));
            bottom = y + side;
            right = x + side;
          }
        }
      }
    },
  );
