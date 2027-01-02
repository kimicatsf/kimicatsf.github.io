// The pose is sampled on the simulation timeline. A missed animation
// frame never changes the time at which a paw reaches the crinkle ball.
import * as T from '../vendor/engine.mjs';
import { clamp, smooth } from '../core/math.mjs';

export const SILL = -81;
export const TOY = { x: 0, y: SILL + 19, z: 116, radius: 19 };

// Time from contact (seconds), shoulder swing and lift, forward reach,
// then wrist yaw, pitch and roll. Lengths in model millimetres.
const strike = [
  [-0.208, 0, 0, 0, 0, 0, 0],
  [-0.173, -0.002, 0.029, -0.3, -0.012, -0.051, 0.006],
  [-0.129, -0.024, 0.133, -1.89, -0.058, -0.17, 0.12],
  [-0.083, -0.035, 0.236, -2.1, -0.091, -0.183, 0.262],
  [-0.049, -0.002, 0.264, 3.03, -0.112, -0.111, 0.248],
  [-0.021, 0.051, 0.222, 10.24, -0.177, -0.026, 0.196],
  [0.0, 0.09741, 0.1726, 15.34, -0.2078, 0.08145, 0.109],
  [0.034, 0.212, 0.05, 21.61, -0.238, 0.121, 0.044],
  [0.071, 0.291, 0.006, 22.18, -0.221, 0.012, 0.013],
  [0.115, 0.311, 0.013, 17.89, -0.153, -0.043, -0.064],
  [0.188, 0.277, 0.049, 12.31, -0.099, -0.104, -0.068],
  [0.29, 0.137, 0.096, 2, -0.041, -0.04, 0.014],
  [0.414, 0.022, 0.015, 0.33, 0.03, 0.018, 0.003],
  [0.51, 0, 0, 0, 0, 0, 0],
];

function sample(path, t, out) {
  const last = path.length - 1;
  if (t <= path[0][0] || t >= path[last][0]) return out.fill(0);
  let i = 1;
  while (i < last && t > path[i][0]) i++;
  const b = path[i - 1],
    c = path[i],
    a = path[Math.max(0, i - 2)],
    d = path[Math.min(last, i + 1)];
  const span = c[0] - b[0],
    x = (t - b[0]) / span,
    s = 1 - x;
  for (let k = 1; k < b.length; k++) {
    const p = i === 1 ? 0 : ((c[k] - a[k]) * span) / (c[0] - a[0]);
    const q = i === last ? 0 : ((d[k] - b[k]) * span) / (d[0] - b[0]);
    out[k - 1] = b[k] * s * s * (1 + 2 * x) + c[k] * x * x * (1 + 2 * s) + x * s * (s * p - x * q);
  }
  return out;
}

const tail = [
  [-34.16, -98.69, -175.9],
  [-63.51, -37.36, -181.36],
  [-94.91, 21.18, -162.31],
  [-148.01, 34.65, -125.79],
];
const start = new T.Matrix4();
const end = new T.Matrix4();
const pivotAngles = new T.Euler();

// Rotate about a local fulcrum and inherit the parent's transformation.
function turn(out, parent, x, y, z, rx, ry, rz, dx = 0, dy = 0, dz = 0) {
  pivotAngles.set(rx, ry, rz, 'YXZ');
  start.makeTranslation(-x, -y, -z);
  end.makeRotationFromEuler(pivotAngles).setPosition(x + dx, y + dy, z + dz);
  out.multiplyMatrices(end, start);
  if (parent) out.premultiply(parent);
}

export class Poses {
  constructor(uniforms) {
    this.u = uniforms;
    this.joints = uniforms.joints.value;
    this.swing = new Float64Array(6);
    this.head = new T.Vector3();
    this.paws = [new T.Vector3(), new T.Vector3()];
    this.wrists = [new T.Vector3(), new T.Vector3()];
  }

  at({
    time = 0,
    breath = 0,
    turnX = 0,
    turnY = 0,
    lean = 0,
    angle = 0,
    tip = 0,
    forward = 0,
    pitch = 0,
    yaw = 0,
    roll = 0,
    eyeX = 0,
    eyeY = 0.083,
    blink = 0,
    leftEar = 0,
    rightEar = 0,
    alert = 0,
    dilation = 0,
    focus = 0,
    reach = 0,
    flick = 0,
    wave = 0,
    side = 1,
    hit = -2,
    leftPad = 0,
    rightPad = 0,
  } = {}) {
    const { joints: j, u, swing } = this;
    u.aim.value.set(eyeX, eyeY);
    u.squint.value = clamp(blink, 0, 1);
    u.sweep.value.set(reach, tip);
    u.dilation.value = dilation;
    u.focus.value = focus;
    turn(
      j[3],
      null,
      0,
      -127,
      -81,
      0.003 * breath,
      0.013 * turnX,
      0.008 * lean,
      1.3 * turnX,
      0.88 * breath + 0.331 * turnY,
      forward * 0.5,
    );
    turn(j[0], null, 0, -13, -18, pitch, yaw, roll, turnX, turnY + breath, forward);
    this.head.set(0, 0, 19).applyMatrix4(j[0]);
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1;
      const ear = i === 0 ? leftEar : rightEar;
      turn(
        j[1 + i],
        j[0],
        34 * s,
        28,
        9,
        0.031 + 0.105 * alert - 0.081 * ear,
        s * (0.071 + 0.577 * ear) + angle,
        -s * (0.068 + 0.155 * ear - 0.048 * alert),
      );
      sample(strike, side === s ? hit : -2, swing);
      const [sw, lift, dz, bend, flex, bank] = swing;
      const high = i === 0 ? leftPad : rightPad;
      const x = 59 * s,
        z = 69 - 6 * s;
      const arm = j[4 + i],
        paw = j[6 + i];
      turn(
        arm,
        null,
        47 * s,
        -67,
        -72,
        -lift - 0.069 * high,
        -s * sw,
        0,
        0,
        0,
        dz - (s < 0 ? 11.6 * smooth(0, 14, dz) : 0),
      );
      turn(paw, arm, x, -66, z, flex - 0.092 * high, bend * s, s * bank);
      this.paws[i].set(s * 54, -69, z + 29.5).applyMatrix4(paw);
      this.wrists[i].set(x, -66, z).applyMatrix4(arm);
    }
    for (let i = 0; i < 4; i++) {
      const phase = 2.83 * time - 0.63 * i;
      const pulse = flick * (0.36 + 0.201 * i);
      const w = wave * (1 + i * 0.087);
      turn(
        j[8 + i],
        j[i ? 7 + i : 3],
        ...tail[i],
        0.039 * Math.cos(phase) + pulse * 0.11,
        0.074 * Math.sin(0.77 * phase) + pulse * 0.38,
        0.082 * Math.sin(phase) + w * 0.157 + pulse,
      );
    }
    return this;
  }
}
