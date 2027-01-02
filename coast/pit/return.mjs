// A little captive crinkle ball, with a spring buffer at either end
// of the case. Distances here and on the model are millimetres.
// The two brass tracks leave the same cradle on opposite tangents.
// Each is straight, then a circular bend, then a straight along the lip.
import * as T from '../vendor/engine.mjs';
import { TOY } from './pose.mjs';
import { G, clamp } from '../core/math.mjs';

const v0 = Math.hypot(1084, 901),
  sine = 901 / v0,
  cosine = 1084 / v0;
const angle = Math.atan2(901, 1084);
const start = 29,
  offset = 35,
  radius = (offset - start * sine) / (1 - cosine);
const endX = start * cosine + radius * sine,
  end = start + radius * angle;
const run = 111;
export const channel = Object.freeze({
  start,
  endX,
  end,
  angle,
  radius,
  offset,
  sine,
  cosine,
  stop: endX + run - end,
});

// Constant rolling resistance on the mat. The rubber buffer is an
// underdamped spring. Set the damping to return the remaining energy
// required to roll exactly one track length back to the cradle.
const drag = 196;
const hit = Math.sqrt(v0 * v0 - 2 * run * drag);
const exit = Math.sqrt(2 * run * drag);
const frequency = 147;
const dwell = Math.PI / frequency;
const decay = Math.log(hit / exit) / dwell;
const buffer = (v0 - hit) / drag;
const release = buffer + dwell;
const returned = release + exit / drag;
const peak = Math.atan(frequency / decay) / frequency;
const travel = (t) => (hit * Math.exp(-t * decay) * Math.sin(frequency * t)) / frequency;
const stroke = travel(peak);

export const cycle = Object.freeze({ buffer, release, returned, stroke, peak: buffer + peak });
export const rise = (t, v) => (t > 0 ? Math.max(0, t * (v - 500 * G * t)) : 0);

export function roll(out, t, side) {
  const active = t >= 0 && t < returned;
  const load = active && t > buffer && t < release ? travel(t - buffer) : 0;
  const s = !active
    ? 0
    : t < buffer
      ? t * (v0 - 0.5 * drag * t)
      : t < release
        ? run + load
        : 0.5 * drag * (returned - t) ** 2;
  const line = Math.min(start, s),
    arc = clamp(s - start, 0, end - start),
    straight = Math.max(0, s - end);
  const theta = angle - arc / radius;
  const x = line * cosine + radius * (sine - Math.sin(theta)) + straight;
  const z = line * sine + radius * (Math.cos(theta) - cosine);
  out.x = TOY.x - side * x;
  out.y = TOY.y + rise(t, 247);
  out.z = TOY.z + z;
  out.line = line;
  out.arc = arc;
  out.straight = straight;
  out.spring = load / stroke;
  out.pressed = -side * load;
  return out;
}

// Rolling without slip on a plane. On the bend, use a frame turning
// with the tangent. In that frame both the roll per millimetre and
// the counter-rotation about Y are constant, so one quaternion
// integrates the bend exactly. Retracing the guide unwinds the spin.
const axis = new T.Vector3(),
  q = new T.Quaternion(),
  Y = new T.Vector3(0, 1, 0);
const rollRate = 1 / TOY.radius,
  turnRate = 1 / radius,
  curveRate = Math.hypot(rollRate, turnRate);
export function orient(object, track, side, hop) {
  const pose = object.quaternion;
  object.rotation.set(0.047 + 0.003 * hop, 0, -0.063 - 0.012 * hop);
  if (!track.line) return;
  const rotate = (d, a) => pose.premultiply(q.setFromAxisAngle(d, a));
  rotate(axis.set(sine, 0, side * cosine), track.line * rollRate);
  if (track.arc) {
    rotate(Y, -side * angle);
    rotate(axis.set(0, (side * turnRate) / curveRate, (side * rollRate) / curveRate), track.arc * curveRate);
    rotate(Y, side * (angle - track.arc * turnRate));
  }
  if (track.straight) rotate(axis.set(0, 0, side), track.straight * rollRate);
}
