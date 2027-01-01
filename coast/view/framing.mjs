import { Vector3 } from '../vendor/engine.mjs';
import { outline } from './outline.mjs';
const { abs, max, sin, cos, atan, tan, PI, sqrt } = Math;
const deg = 360 / PI;

// Position a fixed point on the sprung body. F, R and U are metres
// ahead, to the right and above the centre of mass.
export function mounted(v, c, f, r, h) {
  return v.set(c.x, c.y, c.z).addScaledVector(c.F, f).addScaledVector(c.R, r).addScaledVector(c.U, h);
}

// A centred projection keeps the same vanishing points as the driving
// camera. Pan then tilt so that the subject falls exactly on a chosen
// relative position in the image. Origin at the upper left.
export function compose(lens, field, x = 0.5, y = 0.5, roll = 0, clip = 0.071) {
  const camera = lens.stage.camera;
  lens.apply(field, clip, roll);
  const s = tan(field / deg);
  const ax = s * (2 * x - 1) * camera.aspect,
    ay = s * (2 * y - 1);
  camera.rotateY(atan(ax / sqrt(1 + ay * ay)));
  camera.rotateX(atan(ay));
  camera.updateMatrixWorld();
  return lens.pos.distanceTo(lens.aim) / sqrt(1 + ax * ax + ay * ay);
}

// A shifted film back, for the tight views in the garage. Keep the
// lens facing the wheel and move the vanishing point into the clear
// part of the screen. Panning here would stretch the co-driver.
export function shiftFrame(lens, field, x, y, clip) {
  lens.apply(field, clip);
  const camera = lens.stage.camera;
  const p = camera.projectionMatrix.elements;
  p[8] = 1 - 2 * x;
  p[9] = 2 * y - 1;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  return lens.pos.distanceTo(lens.aim);
}

// Vertical angle needed for a subject of known width. An additional
// vertical bound protects the air intake and tires on ultrawide displays.
export function frameWidth(aspect, span, distance, fraction, height = 0) {
  return deg * atan((0.5 * max(height, span / (aspect * fraction))) / distance);
}

const extreme = new Vector3();
export function projected(lens, c) {
  const eye = lens.stage.camera;
  let left = 1e7,
    right = -1e7,
    top = 1e7,
    bottom = -1e7;
  for (let i = 0; i < outline.length; i += 3) {
    const p = mounted(extreme, c, outline[i] * 0.001, outline[i + 1] * 0.001, outline[i + 2] * 0.001).project(
      eye,
    );
    const x = 0.5 + 0.5 * p.x,
      y = 0.5 - 0.5 * p.y;
    left = Math.min(x, left);
    right = max(x, right);
    top = Math.min(y, top);
    bottom = max(y, bottom);
  }
  return { x: 0.5 * (left + right), y: 0.5 * (top + bottom), width: right - left, height: bottom - top };
}

export function beauty(
  lens,
  c,
  { angle, reach, high, x = 0.5, y = 0.5, ratio = 0.62, height = 0.628, roll = 0 },
) {
  const along = cos(angle),
    side = sin(angle);
  mounted(lens.pos, c, reach * along, reach * side, high);
  mounted(lens.aim, c, 0.28, 0, 0.129);
  lens.u.copy(c.U);
  const { aspect } = lens.stage.camera;
  const span = max(2.863, 4.79 * abs(side) + 1.86 * abs(along));
  let ax = x,
    ay = y;
  let field = frameWidth(aspect, span, reach, ratio, 1.224 / height);
  // Successive perspective fits. The arm moves freely without changing
  // length to fit the frame or crossing through the scenery.
  for (let i = 0; i < 4; i++) {
    compose(lens, field, ax, ay, roll);
    const view = projected(lens, c);
    const k = max(view.width / ratio, view.height / height);
    field = deg * atan(tan(field / deg) * k);
    ax = x + (ax - view.x) / k;
    ay = y + (ay - view.y) / k;
  }
  return compose(lens, field, ax, ay, roll) - 0.859;
}
