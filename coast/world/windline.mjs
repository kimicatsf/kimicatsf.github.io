// One ram-air display kite on the headland. Metres, newtons and seconds.
// A quasi-static estimate of the load in the line, not a flight solver.
// The coning angle comes from lift minus fabric weight against drag.
// Sample a short history of the same air that crosses the circuit so
// scrubbing the film to any time gives the same bend and bridle bearing.
import { G } from '../core/math.mjs';
import { onshore } from '../core/aero.mjs';

export const hitch = Object.freeze([-11.7, -8.61, 0]);
export const bollard = Object.freeze([678, -34]);
export const ropeLength = 42;
const history = 32;
const mass = 106;
const deck = 298;
const liftArea = deck * 0.483;
const dragArea = 171;
const lineDensity = 0.072;
const radius = 0.0047;
const local = {};
const { hypot, sin, cos, atan2 } = Math;

export function kiteAt(t, out = {}) {
  let x = 0,
    z = 0,
    q = 0;
  // Integrate over the wing chord as well as time. Less sheltered than
  // the road. The bluffs leave this line exposed to the westerly.
  const breeze = 1.137;
  for (let i = 0; i < history; i++) {
    const u = (i + 0.5) / history;
    for (let j = -1; j <= 1; j++) {
      onshore(728 + j * 9, -10 + j * 2.9, t - u * 12, breeze, local);
      x += local.x;
      z += local.z;
      q += local.x * local.x + local.z * local.z;
    }
  }
  const speed = hypot(x, z) / (3 * history);
  q *= 0.605 / (3 * history);
  const lift = q * liftArea - mass * G,
    drag = q * dragArea;
  const pull = hypot(lift, drag);
  const elevation = atan2(lift, drag);
  const heading = atan2(z, x);
  const c = cos(elevation),
    s = sin(elevation);
  // Uniform load perpendicular to the mean line, smallest with
  // the wind parallel to it. Shorten the chord for the parabolic sag.
  const lateral = lineDensity * G * c + 2 * radius * 1.14 * q * s * s;
  const sag = (lateral * ropeLength * ropeLength) / (8 * pull);
  const chord = ropeLength - (8 * sag * sag) / (3 * ropeLength);
  onshore(722, -12, t - 1.43, breeze, local);
  const drift = atan2(local.z, local.x) - heading;
  const nod = 0.025 * sin(t * 1.397) + 0.016 * sin(t * 1.931 + 1.42);
  out.heading = heading;
  out.elevation = elevation;
  out.speed = speed;
  out.tension = pull;
  out.chord = chord;
  out.sag = sag;
  // Elastic response of the bridle fan.
  out.yaw = heading + 0.367 * drift + 0.063 * sin(0.759 * t);
  out.roll = 0.46 * drift + 0.132 * sin(0.913 * t - 0.414) + 0.036 * cos(1.735 * t);
  out.pitch = nod + 0.124 * (elevation - 0.52);
  out.pressure = q;
  return out;
}
export function cord(point, post, state, u) {
  const { heading: a, elevation: b, chord, sag } = state;
  const h = sag * 4 * u * (1 - u);
  const run = cos(b) * chord * u + sin(b) * h;
  point.x = post.x + cos(a) * run;
  point.y = post.y + sin(b) * chord * u - cos(b) * h;
  point.z = post.z + sin(a) * run;
  return point;
}

// Centre tangent of the sewn-in hook. The gust travels along the
// tail. The curl at its tip follows the direction of the black bands.
export function tailDirection(v, t, speed, out) {
  const g = t - (24 * v) / (speed * 1.56);
  const a = v * v * (3 - 2 * v);
  const k = Math.max(0, Math.min(1, (v - 0.685) / 0.315));
  const pull = (speed - 6.3) * 0.069;
  const up =
    0.226 +
    0.756 * sin(2.521 * v) -
    2.112 * k * k * (3 - 2 * k) -
    pull * v +
    0.126 * sin(1.934 * g) * (0.35 + a) +
    0.076 * sin(2.754 * g + 0.7) * a;
  const bend =
    -1.24 * (0.72 * a + 0.37 * sin(0.5 * Math.PI * v)) +
    (0.33 * sin(0.711 * g - 0.831) + 0.138 * sin(1.416 * g)) * a;
  return out.set(cos(up) * cos(bend), sin(up), cos(up) * sin(bend));
}
