import test from 'node:test';
import assert from 'node:assert/strict';
import { METRICS } from '../coast/core/formula.mjs';
import { Lookout, alongside } from '../coast/core/nearby.mjs';
import { Radar } from '../coast/ui/locator.mjs';
import { instrumentFrame } from '../coast/ui/grip.mjs';
import { trafficFrame } from '../coast/ui/instruments.mjs';
import { emptyPose } from '../coast/view/pose.mjs';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' versus ' + b);
const length = METRICS.nose + METRICS.tail;
function driver(bank = 0) {
  const c = emptyPose();
  Object.assign(c, { x: -137, y: 7.2, z: -305, vx: 21, vy: 0.1, vz: -17 });
  c.F.set(0.38, 0.083, -0.91).normalize();
  c.R.crossVectors(c.F, c.U.set(0, 1, 0))
    .normalize()
    .applyAxisAngle(c.F, bank);
  c.U.crossVectors(c.R, c.F);
  return c;
}

function rival(c, right, fwd, turn = 0, closing = 0, h = 0) {
  const b = emptyPose();
  b.F.copy(c.F).multiplyScalar(Math.cos(turn)).addScaledVector(c.R, Math.sin(turn));
  b.R.copy(c.R).multiplyScalar(Math.cos(turn)).addScaledVector(c.F, -Math.sin(turn));
  b.U.copy(c.U);
  for (const k of ['x', 'y', 'z']) {
    b[k] = c[k] + fwd * c.F[k] + right * c.R[k] + h * c.U[k];
    b['v' + k] = c['v' + k] + closing * c.F[k];
  }
  return b;
}

test('Both mirror chevrons stay on until the last wing clears, including on a bank', () => {
  for (const bank of [0, 0.27, -0.18]) {
    const c = driver(bank);
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        const v = side * 2.25;
        const nearTip = alongside(c, rival(c, v, end * (length - 0.022)));
        near(nearTip.x, v);
        near(Math.max(nearTip.ahead, nearTip.behind), -0.022);
        near(nearTip.double, 1);
        const clear = alongside(c, rival(c, v, end * (length + 0.47)));
        near(clear.double, 0);
        near(clear.single, end === -1 ? 1 : 0);
      }
    }
  }
});

test('The scan projects the collision outline, including tail first and wheel first', () => {
  const c = driver(0.17);
  const sideways = alongside(c, rival(c, -3.4, -3, Math.PI / 2));
  near(sideways.a, Math.PI / 2);
  near(sideways.behind, 3 - METRICS.tail - METRICS.width * 0.5);
  const tail = alongside(c, rival(c, 2.1, 5.4, Math.PI));
  near(tail.ahead, 5.4 - 2 * METRICS.nose);
  near(tail.double, 1);
  const angled = alongside(c, rival(c, 3.8, -4.91, -0.39));
  near(
    angled.behind,
    4.91 - METRICS.tail - ((METRICS.nose - 0.126) * Math.cos(0.39) + 0.867 * Math.sin(0.39)),
  );
});

test('A closing car gives advance warning, distinct from overlap and from the slipstream', () => {
  const c = driver(-0.21);
  const close = alongside(c, rival(c, 2.8, -11.1, 0, 12));
  near(close.single, 1);
  near(close.double, 0);
  near(alongside(c, rival(c, 2.8, -11.1, 0, -12)).single, 0);
  near(alongside(c, rival(c, 2.8, 11.1, 0, -12)).single, 0);
  near(alongside(c, rival(c, 9, -2, 0, 7)).single, 0);
  const tail = alongside(c, rival(c, 0, -5.5, 0, 7));
  near(tail.single, 0);
  near(tail.fade, 1);
});

test('Both sides can be lit at once. Ghost, replay seek and height changes leave no stale signals', () => {
  const c = driver(),
    scan = new Lookout(),
    right = rival(c, 2.04, -4.23),
    left = rival(c, -2.2, -5.92);
  scan.scan([c, left, right]);
  near(scan.left.single, 1);
  near(scan.left.double, 0);
  near(scan.right.double, 1);
  const slot = scan.points[2];
  right.hidden = true;
  left.ghost = true;
  near(scan.scan([c, left, right]), 0);
  near(scan.right.double, 0);
  near(scan.left.single, 0);
  near(scan.scan([c, rival(c, 2.24, 1, 0, 0, 1.71), rival(c, -21, 0)]), 0);
  assert.equal(slot, scan.points[2]);
  scan.scan([c, rival(c, 2.5, 0.3), rival(c, 2, -7)]);
  near(scan.right.double, 1);
  near(scan.left.single, 0);
  near(scan.scan([c]), 0);
  near(scan.right.single, 0);
});

test('Warn during the launch and with the first approach even if the prior frame was empty', () => {
  const c = driver(),
    b = rival(c, 2.88, -10, 0, 10),
    radar = new Radar();
  const r = { player: c, pack: [c, b], time: -0.1 };
  near(radar.find(r), 0);
  r.time = 0.61;
  near(radar.find(r), 1);
  b.ghost = true;
  near(radar.find(r), 0);
  b.ghost = false;
  r.recovering = 1;
  near(radar.find(r), 0);
  r.recovering = 0;
  r.finished = true;
  near(radar.find(r), 0);
});
test('Plan and two edge indicators clear the live touch controls and each other', () => {
  for (const [w, h, padTop] of [
    [320, 568, 394],
    [390, 844, 612],
    [430, 922, 656],
    [568, 320, 184],
    [844, 390, 232],
    [768, 1024, 809],
    [1366, 1024, 788],
    [1024, 768, 580],
    [1920, 1080, 893],
  ]) {
    const u = Math.max(0.6667, Math.min(w / 1380, h / 786));
    const view = {
      w,
      h,
      left: 11,
      right: w - 11,
      top: 11,
      bottom: h - 12,
      scale: u,
      size: u,
      wide: w >= 929 && w >= 0.96 * h,
      narrow: w < 580,
      padTop,
    };
    for (const touch of [true, false])
      for (const tires of [true, false]) {
        const f = trafficFrame(view, touch, tires ? instrumentFrame(view, touch) : null, true);
        assert.ok(f.y - 53 * u > view.top + u * (view.wide ? 166 : 78));
        assert.ok(f.y + 53 * u < (touch ? padTop : view.bottom));
        assert.ok(f.start < f.end - 28 * f.m);
        assert.ok(f.height + 13 * f.m < (touch ? padTop : view.bottom));
        assert.ok(
          f.x - 53 * u > f.start + 19 * f.m ||
            f.height + 13 * f.m < f.y - 53 * u ||
            f.height - 13 * f.m > f.y + 53 * u ||
            f.x + 53 * u < f.start - 3 * f.m,
        );
      }
  }
});
