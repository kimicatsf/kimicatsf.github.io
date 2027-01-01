import * as T from '../vendor/engine.mjs';
import { FIELD } from '../core/field.mjs';
import { clamp, mix, smooth } from '../core/math.mjs';

const uniforms = FIELD.map((team, i) => new T.Color('#' + team.colors[i === 0 ? 2 : 0]));
const vest = new T.Color(0xe87b27),
  bib = new T.Color(0xd6d9c4);
const engineers = 1,
  radio = 2,
  mechanic = 3,
  photographer = 4,
  marshal = 5,
  guest = 6;

export function dress(p, job, index) {
  p.job = job;
  p.banner = -1;
  p.height = 0.932 + 0.107 * p.style;
  p.wardrobe[2] = -job;
  if (index >= 0) p.focus = [0, 1, 3, 2, 5, 4, 6].indexOf(index);
  if (job === guest) {
    p.wardrobe[0] = p.style < 0.4 ? 1 : p.style > 0.8 ? 3 : 0;
    return p;
  }
  p.jersey = job === photographer ? bib : job === marshal ? vest : uniforms[index];
  p.wardrobe[0] = job === photographer ? 1 : 2;
  return p;
}

// Solve the two shoulder rotations and the elbow for a target in the
// upper body's frame. Keep both bones at their sculpted lengths, including
// when the photographer pans farther than a paw can reach.
export function reach(p, side, x, y, z) {
  const a = side > 0 ? p.right : p.left;
  const u = -x - 0.023,
    v = y - 0.881,
    w = 0.197 - side * z;
  const d = Math.hypot(u, w);
  const bend = Math.acos(
    clamp((d * d + v * v - 0.232 ** 2 - 0.246 ** 2) / (2 * 0.232 * 0.246), -0.989, 0.999),
  );
  a[0] = Math.atan2(v, d) - Math.atan2(0.246 * Math.sin(bend), 0.232 + 0.246 * Math.cos(bend));
  a[1] = bend;
  a[2] = Math.atan2(w, u);
  a[3] = 0;
}

function headTarget(p, sign, x, y, z, fraction = 1) {
  const yaw = p.look[0],
    pitch = p.look[1];
  const nod = x * Math.cos(pitch) - (y - 1.07) * Math.sin(pitch);
  const up = 1.07 + x * Math.sin(pitch) + (y - 1.07) * Math.cos(pitch);
  reach(
    p,
    sign,
    mix(-0.144, nod * Math.cos(yaw) + z * Math.sin(yaw), fraction),
    mix(0.525, up, fraction),
    mix(0.264, z * Math.cos(yaw) - nod * Math.sin(yaw), fraction),
  );
}
export function atWork(p, t, idle, beat, activity) {
  const job = p.job,
    eyes = p.look;
  if (job === guest) return;
  const read = smooth(-0.67, 0.38, idle - 0.77 * activity);
  eyes[0] *= 0.89;
  eyes[1] = eyes[1] * 0.72 - 0.043;
  eyes[2] = 0.019 + 0.043 * idle;
  eyes[3] = 0.029 * idle;
  const step = Math.sin(t * 1.823 + p.offset);
  if (job === engineers) {
    eyes[0] = mix(eyes[0], -0.044 + 0.11 * step, read);
    eyes[1] = mix(eyes[1], 0.619 + 0.025 * beat, read);
    eyes[2] += 0.084 * read;
    reach(p, -1, -0.341, 0.746, -0.144);
    reach(p, 1, -0.341, 0.747, 0.143);
  } else if (job === photographer) {
    eyes[0] = clamp(eyes[0], -0.558, 0.596);
    eyes[1] = clamp(eyes[1], -0.082, 0.146);
    eyes[2] = 0.033 + 0.034 * activity;
    eyes[3] *= 0.26;
    headTarget(p, -1, -0.442, 1.067, 0.008);
    headTarget(p, 1, -0.297, 1.119, 0.166);
  } else if (job === radio) {
    const listen = smooth(-0.845, -0.112, idle + 0.3 * activity);
    eyes[0] *= 1 - 0.51 * listen;
    eyes[3] -= 0.103 * listen;
    reach(p, -1, -0.208, 0.509, -0.216);
    headTarget(p, 1, -0.066, 1.142, 0.31, listen);
  } else if (job === mechanic) {
    const roll = 0.041 * step;
    eyes[0] = mix(eyes[0], 0.081 * idle, read);
    eyes[1] = mix(eyes[1], 0.44 + 0.038 * beat, read);
    eyes[2] += 0.167 * read;
    eyes[3] += roll;
    reach(p, -1, -0.349, 0.731, -0.103);
    reach(p, 1, -0.336, 0.625, 0.128);
  } else if (job === marshal) {
    eyes[0] = clamp(eyes[0], -0.814, 0.814);
    reach(p, -1, -0.246, 0.639, -0.022);
    reach(p, 1, -0.264, 0.661, 0.092);
  }
}
