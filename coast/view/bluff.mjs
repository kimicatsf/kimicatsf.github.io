// One bonus camera above the Presidio on the descent to the line.
// Sample the kite at this shutter time, without reading last frame's
// scene matrix. The main race and its tape are left on the ground.
import { Vector3, Matrix4 } from '../vendor/engine.mjs';
import { kiteAt, cord } from '../world/windline.mjs';
import { hems, tabs } from '../world/aircells.mjs';
import { placeKite, wave, flutter } from '../world/fetch.mjs';
import { compose } from './framing.mjs';

const { cos, sin, min, max, atan, tan, PI } = Math;
const k = PI / 180;
const position = new Vector3(),
  rig = new Matrix4(),
  wind = {};
export const overPresidio = (s) => s >= 358 && s <= 729;
export const kiteControls = {
  bearing: ['Angle', -23, 68, 0.5],
  climb: ['Elevation', -18, 52, 0.5],
  boom: ['Distance', 26, 46, 0.1],
};
export function vantage(lens, post, time, { bearing, climb, boom }) {
  const { aim, pos, u } = lens;
  const a = k * bearing,
    up = k * climb;
  cord(position, post, kiteAt(time, wind), 1);
  placeKite(rig, wind, position);
  aim.set(3.4, -2.47, 0).applyMatrix4(rig);
  const x = cos(a),
    z = sin(a),
    horizontal = cos(up);
  // Stay between the groves and the tails of the neighbouring deltas.
  const arc = min(
    boom * horizontal,
    (aim.x - 686) / x,
    z > 0 ? (10.5 - aim.z) / z : (aim.z + 37) / max(0.001, -z),
  );
  pos.set(aim.x - arc * x, aim.y + arc * tan(up), aim.z + arc * z);
  u.set(0, 1, 0);
  return rig;
}
const fins = Array.from({ length: hems + 1 }, () => new Matrix4());
const chaser = Array.from({ length: tabs + 1 }, () => new Matrix4());
const marks = [
  // Head, ears, both flying mittens, extended feet, hip, streamer.
  [0, 0.14, 0, 7.824],
  [0.381, 7.524, -6, 2.024],
  [0.381, 7.524, 6, 2.024],
  [-8.13, -4.41, -5.11, 2.3],
  [-6.6, -5.1, 5.5, 2.3],
  [26.73, -2.72, 5.71, 2.132],
  [25.92, -3.71, -5.71, 2.132],
  [13, 0, 0, 6.8],
  [-11.62, -8.62, 0, 3.473],
  ...fins.map(() => [0, 0, 0, 1.775]),
  ...chaser.map(() => [0, 0, 0, 1.624]),
];
const v = new Vector3();
// Fit a cone around the moving silhouette in either orientation.
// The free end of the streamer may be ten metres nearer than the face.
export function airborne(lens, post, time, settings) {
  const pose = vantage(lens, post, time, settings);
  wave(time, wind.speed, fins);
  flutter(time, wind, chaser);
  let slot = marks.length - fins.length - chaser.length;
  for (const series of [fins, chaser])
    for (const frame of series) {
      const dest = marks[slot++];
      v.setFromMatrixPosition(frame).toArray(dest);
    }
  const camera = lens.stage.camera;
  settings.span = lens.pos.distanceTo(lens.aim);
  // Centre the angular envelope. Fitting NDC coordinates directly can
  // oscillate at high angles if a wingtip crosses the original plane.
  compose(lens, 54);
  for (let i = 0; i < 6; i++) {
    let x0 = 100,
      x1 = -100,
      y0 = 100,
      y1 = -100;
    for (const [x, y, z, r] of marks) {
      v.set(x, y, z).applyMatrix4(pose).applyMatrix4(camera.matrixWorldInverse);
      const d = -v.z;
      const ax = Math.atan2(v.x, d),
        ay = Math.atan2(v.y, d);
      const rx = Math.asin(min(1, r / Math.hypot(v.x, d)));
      const ry = Math.asin(min(1, r / Math.hypot(v.y, d)));
      x0 = min(x0, ax - rx);
      x1 = max(x1, ax + rx);
      y0 = min(y0, ay - ry);
      y1 = max(y1, ay + ry);
    }
    if (i === 5) {
      const w = tan(min(1.36, max(-x0, x1)));
      const h = tan(min(1.36, max(-y0, y1)));
      camera.fov = (2 * atan(min(1.89, max(1.18 * h, (1.22 * w) / camera.aspect)))) / k;
      camera.updateProjectionMatrix();
      break;
    }
    camera.rotateY(-0.5 * (x0 + x1));
    camera.rotateX(0.5 * (y0 + y1));
    camera.updateMatrixWorld();
  }
  const plane = -v.set(-4.836, 0.582, 0).applyMatrix4(pose).applyMatrix4(camera.matrixWorldInverse).z;
  return { plane: max(1, plane), external: true, scenery: lens.aim };
}
