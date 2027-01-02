import * as T from '../vendor/engine.mjs';
import { unit, V } from './stage.mjs';
import { SWIVEL } from '../core/bobble.mjs';
import { METRICS } from '../core/formula.mjs';
import { JIG } from '../core/cell.mjs';
import { pull } from './pull.mjs';
import { Wrist } from './wrist.mjs';
import { dashboardPoint, shiftPoint } from './instruments.mjs';
import { clamp, smooth, TAU } from '../core/math.mjs';

const mint = '#a5f3d0',
  milk = '#fff6e5',
  amber = '#ffc43b',
  red = '#ff5436';
const meters = '#535e62';
const segments = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f];
// Chamfer each seven-segment emitter, leaving a dark gutter where three
// faces meet. The optical centre is slightly different for a solitary 1.
const segmentsAt = [
  [0, 0, 0.545, 0],
  [0.545, 0, 0.545, 0.5],
  [0.545, 0.5, 0.545, 1],
  [0, 1, 0.545, 1],
  [0, 0.5, 0, 1],
  [0, 0, 0, 0.5],
  [0, 0.5, 0.545, 0.5],
];
function digits(g, value, x, y, h, color) {
  const s = String(Math.abs(value));
  const advance = 0.803;
  g.save();
  g.translate(x - ((s.length - 1) * advance + 0.545) * h * 0.5 - (s === '1' ? 0.2725 * h : 0), y);
  g.transform(h, 0, -0.052 * h, h, 0.026 * h, 0);
  g.fillStyle = color;
  for (const ch of s) {
    const bits = segments[Number(ch)];
    for (let i = 0; i < 7; i++) {
      if (!(bits & (1 << i))) continue;
      const [ax, ay, bx, by] = segmentsAt[i];
      const u = bx > ax ? 1 : 0,
        v = by > ay ? 1 : 0;
      const r = 0.061;
      g.beginPath();
      g.moveTo(ax + 0.012 * u, ay + 0.012 * v);
      g.lineTo(ax + 0.079 * u - v * r, ay + 0.079 * v + u * r);
      g.lineTo(bx - 0.079 * u - v * r, by - 0.079 * v + u * r);
      g.lineTo(bx - 0.012 * u, by - 0.012 * v);
      g.lineTo(bx - 0.079 * u + v * r, by - 0.079 * v - u * r);
      g.lineTo(ax + 0.079 * u + v * r, ay + 0.079 * v - u * r);
      g.closePath();
      g.fill();
    }
    g.translate(advance, 0);
  }
  g.restore();
}

export class Cluster {
  constructor(model) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 288;
    this.g = canvas.getContext('2d', { alpha: false });
    const feed = (this.feed = new T.CanvasTexture(canvas));
    feed.anisotropy = 4;
    feed.minFilter = T.LinearFilter;
    feed.generateMipmaps = false;
    this.last = '';
    const material = new T.ShaderMaterial({
      uniforms: { displayImage: unit(feed) },
      vertexShader: `varying vec2 t;
        void main(){
          t=uv;
          gl_Position=projectionMatrix*(modelViewMatrix*vec4(position,1.));
        }`,
      fragmentShader: `uniform sampler2D displayImage;
        varying vec2 t;
        void main(){
          vec2 u=dFdx(t)*.227,v=dFdy(t)*.227;
          vec3 c=.25*(texture2D(displayImage,t+u+v).rgb+texture2D(displayImage,t+u-v).rgb+
             texture2D(displayImage,t-u+v).rgb+texture2D(displayImage,t-u-v).rgb);
          vec3 linear=pow(c,vec3(1.9));
          vec2 edge=abs(t-.5);
          gl_FragColor=vec4(linear*1.26*(1.-.46*smoothstep(.452,.51,max(edge.x,edge.y)))+
            vec3(.003,.004,.005),1.);
        }`,
    });
    this.screen = new T.Mesh(new T.PlaneGeometry(...JIG.display), material);
    this.screen.position.set(JIG.screen[0], JIG.screen[2], -JIG.screen[1]);
    this.screen.layers.set(4);
    this.screen.renderOrder = -8;
    model.nodes.Steering.add(this.screen);
  }
  update(c, imperial = false) {
    const e = c.engine,
      rpm = Math.round(e.rpm / 50),
      speed = Math.round(c.speed * (imperial ? 2.2369363 : 3.6));
    const brake = Math.round(c.brake * 10),
      gas = Math.round(c.throttle * 10),
      boost = Math.round(e.boost * 100);
    const guard = +(e.absActive > 0.001) * 2 + +(e.tcCut > 0.01);
    const key = [e.gear, guard, speed, rpm, brake, gas, boost, imperial].join('.');
    if (key === this.last) return;
    this.last = key;
    const g = this.g;
    const rect = (x, y, w, h, c) => {
      g.fillStyle = c;
      g.fillRect(x, y, w, h);
    };
    const label = (text, x, y, h, color) => {
      g.font = 'bold ' + h + 'px monospace';
      g.textAlign = 'center';
      g.fillStyle = color;
      g.fillText(text, x, y);
    };
    rect(0, 0, 512, 288, '#061014');
    const hot = e.gear > 0 && rpm * 50 >= shiftPoint(e.gear) - 120;
    // Leave the outer 5% for the bevel and a short shift flash.
    const surround = hot ? red : '#132628';
    rect(28, 18, 456, 38, '#112427');
    rect(30, 18, 105, 38, guard & 2 ? amber : '#193338');
    rect(382, 18, 100, 38, guard & 1 ? amber : '#193338');
    label('ABS', 82, 47, 29, guard & 2 ? '#171614' : meters);
    label('TC', 433, 47, 29, guard & 1 ? '#171614' : meters);
    label(String(rpm * 50) + ' RPM', 255, 48, 32, hot ? red : mint);
    rect(325, 64, 118, 167, surround);
    digits(g, speed, 186, 84, 117, milk);
    if (e.gear > 0) digits(g, e.gear, 385, 83, 128, hot ? '#0b1518' : mint);
    else label('R', 384, 206, 153, red);
    rect(77, 223, 231, 3, meters);
    label(imperial ? 'MPH' : 'KM/H', 185, 263, 31, mint);
    label('GEAR', 384, 263, 27, milk);
    for (let i = 0; i < 10; i++) {
      rect(31, 222 - i * 16.5, 27, 13.5, i < brake ? red : '#351e1b');
      rect(455, 222 - i * 16.5, 27, 13.5, i < gas ? mint : '#153227');
    }
    label('B', 44, 263, 28, red);
    label('T', 468, 263, 28, mint);
    rect(83, 66, 222, 7, '#22303a');
    rect(83, 66, 2.22 * boost, 7, amber);
    this.feed.needsUpdate = true;
  }
  dispose() {
    this.screen.removeFromParent();
    this.screen.geometry.dispose();
    this.screen.material.dispose();
    this.feed.dispose();
  }
}

// Elbow swivel about the line from shoulder to wrist. At high lock
// one forearm crosses above the other. The angle depends on which
// grip rises, so rewinding the steering produces exactly the same pose.
const highArm = [
  [0, 0.176],
  [50, 0.33],
  [70, 0.43],
  [90, 0.755],
  [110, 1.15],
  [130, 1.635],
  [150, 1.953],
  [159, 2.085],
];
const lowArm = [
  [0, 0.176],
  [50, 0.315],
  [80, 0.618],
  [110, 0.73],
  [130, 0.694],
  [150, 0.938],
  [159, 1.035],
];
function swivel(turn, sign) {
  const samples = turn * sign > 0 ? highArm : lowArm;
  const d = (Math.abs(turn) * 360) / TAU;
  for (let j = 1; j < samples.length; j++) {
    const [x, a] = samples[j];
    if (x < d) continue;
    const [y, b] = samples[j - 1];
    return b + ((a - b) * (d - y)) / (x - y);
  }
  return samples[samples.length - 1][1];
}
const steps = 22,
  around = 24,
  stride = around + 1;
const rings = steps + 1;
const radii = [
  0.064, 0.066, 0.068, 0.065, 0.062, 0.06, 0.058, 0.059, 0.054, 0.055, 0.053, 0.056, 0.052, 0.052, 0.056,
  0.054, 0.052, 0.053, 0.05, 0.051, 0.048, 0.047, 0.041,
];

export class Sleeves {
  constructor(model) {
    this.hands = [model.nodes.Hands, model.nodes.RightHand];
    this.wrists = this.hands.map((hand, i) => new Wrist(hand, i * 2 - 1));
    const g = new T.BufferGeometry();
    const n = 2 * rings * stride,
      ix = [];
    for (const a of ['position', 'normal', 'uv', 'uv1']) {
      const dim = a.startsWith('uv') ? 2 : 3;
      const buf = new T.BufferAttribute(new Float32Array(n * dim), dim);
      if (dim === 3) buf.setUsage(T.DynamicDrawUsage);
      g.setAttribute(a, buf);
    }
    for (let arm = 0; arm < 2; arm++)
      for (let j = 0; j < rings; j++)
        for (let i = 0; i <= around; i++) {
          const a = (arm * rings + j) * stride + i;
          const b = a + 1;
          g.attributes.uv.setXY(a, j / steps, i / around);
          g.attributes.uv1.setXY(a, 24 / 63, 0.47 + 0.28 * (j / steps));
          if (j > 0 && i < around) ix.push(a - stride, b - stride, b, a - stride, b, a);
        }
    g.setIndex(ix);
    this.body = new T.Mesh(g, model.cabin ?? model.paint);
    this.body.renderOrder = -6;
    this.body.layers.set(2);
    this.body.frustumCulled = false;
    model.car.add(this.body);
    this.v = Array.from({ length: 11 }, () => V());
  }
  update() {
    for (const hand of this.hands) hand.updateMatrix();
    const { position, normal } = this.body.geometry.attributes;
    const [start, end, axis, knee, mid, p, q, x, y, n, w] = this.v;
    for (let arm = 0; arm < 2; arm++) {
      const sign = arm * 2 - 1;
      start.set(JIG.shoulder[0] * sign, JIG.shoulder[2], -JIG.shoulder[1]);
      const wrist = this.wrists[arm];
      end.copy(wrist.pivot).applyMatrix4(this.hands[arm].matrix);
      const d = Math.max(0.1, axis.subVectors(end, start).length());
      axis.normalize();
      knee.set(0, -1, 0);
      knee.addScaledVector(axis, -axis.dot(knee)).normalize();
      const regrip = this.hands[arm].userData.pull || 0;
      const theta = swivel(this.hands[arm].rotation.z, sign) * (1 - regrip) - regrip * 0.092;
      q.crossVectors(knee, axis);
      knee.multiplyScalar(Math.cos(theta)).addScaledVector(q, sign * Math.sin(theta));
      const upper = 0.307,
        lower = 0.247;
      const reach = (upper * upper - lower * lower + d * d) / (2 * d);
      const h = Math.sqrt(Math.max(0.0003, upper * upper - reach * reach));
      mid.copy(start).addScaledVector(axis, reach).addScaledVector(knee, h);
      wrist.align(end, mid);
      const compression = Math.min(0.13, h * 0.59);
      end.lerp(mid, 0.176);
      // Round the cloth over the elbow. Use the slope of the blended
      // bone centreline as the cross section's axis.
      w.set(1, 0, 0);
      for (let j = 0; j < rings; j++) {
        const t = j / steps;
        const point = (dst, s) => {
          const f = clamp((s - 0.4) * 5, 0, 1);
          return dst
            .copy(start)
            .multiplyScalar((1 - f) * (1 - 2 * s))
            .addScaledVector(mid, 2 * s * (1 - f) + 2 * (1 - s) * f)
            .addScaledVector(end, (2 * s - 1) * f);
        };
        point(p, t);
        point(q, Math.min(1, t + 0.01));
        point(y, Math.max(0, t - 0.01));
        q.sub(y).normalize();
        x.copy(w).addScaledVector(q, -q.dot(w)).normalize();
        w.copy(x);
        y.crossVectors(q, x);
        const radius = radii[j];
        for (let i = 0; i <= around; i++) {
          const k = (arm * rings + j) * stride + i,
            a = (i / around) * TAU;
          const elbow = smooth(0.268, 0.039, Math.abs(t - 0.56));
          const ripple = Math.sin(a * 2 + 98 * t + sign) * Math.cos(17 * t - 2 * a);
          const fold = 0.046 * Math.sin(a * 3 - t * 12) * Math.cos(26 * t - a);
          const r = radius * (1 + fold + (0.022 + compression * elbow) * ripple);
          n.copy(x).multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a));
          position.setXYZ(k, p.x + n.x * r, p.y + n.y * r, p.z + n.z * r);
          const dRadius = (radii[Math.min(steps, j + 1)] - radii[Math.max(0, j - 1)]) / 0.046;
          n.addScaledVector(q, -dRadius).normalize();
          normal.setXYZ(k, n.x, n.y, n.z);
        }
      }
    }
    position.needsUpdate = true;
    normal.needsUpdate = true;
  }
  dispose() {
    for (const wrist of this.wrists) wrist.dispose();
    this.body.geometry.dispose();
    this.body.removeFromParent();
  }
}

// 7.7:1 quick rack. Both grips and three paddles always travel with
// the yoke, including when the driver catches an oversteer slide.
export function driver(model, c, reduced = false) {
  const { Steering, Hands, RightHand, Helmet, Kitten } = model.nodes;
  if (Kitten) {
    const a = reduced ? null : c.lucky;
    Kitten.rotation.set(a?.pitch ?? 0, 0, a?.roll ?? 0);
    Kitten.position.copy(SWIVEL).negate().applyQuaternion(Kitten.quaternion).add(SWIVEL);
  }
  Steering.rotation.z = -c.steer * METRICS.steeringRatio;
  RightHand.rotation.copy(Steering.rotation);
  operate(model, c);
  Helmet.rotation.y = clamp(-c.steer * 1.88, -0.237, 0.237);
  Helmet.rotation.z = reduced ? 0 : clamp(-c.rightG * 0.072, -0.108, 0.108);
  Helmet.rotation.x = reduced ? 0 : clamp(-c.forwardG * 0.061 - 0.017, -0.073, 0.069);
  pull(model, reduced ? 1 : (c.pane?.phase ?? 1));
}

const A = V(),
  B = V(),
  Y = V(0, 1, 0);
const rotation = new T.Quaternion();

export function paddleStroke(e) {
  if (!e.shifting || !e.shiftDirection || e.gear < 0) return 0;
  const length = e.shiftDirection > 0 ? 0.106 : 0.121;
  const t = 1 - e.shifting / length;
  return e.shiftDirection * smooth(0, 0.24, t) * smooth(1, 0.59, t);
}

function paddle(hub, p, side, t, pin = JIG.paddle) {
  // Rotate about the small pin at the back of the panel before
  // applying the column's tilt and the current steering angle.
  const q = rotation.setFromAxisAngle(Y, -side * t * 0.128);
  A.set(pin[0] * side, pin[2], -pin[1]);
  B.copy(A).applyQuaternion(q);
  p.position.copy(A).sub(B).applyQuaternion(hub.quaternion).add(hub.position);
  p.quaternion.copy(hub.quaternion).multiply(q);
}

function operate(model, c) {
  const { Steering, Upshift, Downshift, Hydraulic } = model.nodes;
  const { panel, routeDot, grasp } = model.uniforms;
  const e = c.engine,
    shift = paddleStroke(e);
  const lever = c.movement?.lever ?? c.hand ?? 0;
  const up = Math.max(0, shift),
    down = Math.max(0, -shift);
  paddle(Steering, Upshift, 1, up);
  paddle(Steering, Downshift, -1, down);
  paddle(Steering, Hydraulic, -1, lever, JIG.lever);
  grasp.value.set(0, up, down, lever);
  const remaining = shiftPoint(e.gear) - e.rpm;
  const active = e.gear > 0 && e.gear < 6;
  panel.value.set(
    active ? 4.37 - remaining / 392 : -2,
    smooth(0, 0.056, e.absActive),
    smooth(0.01, 0.18, e.tcCut),
    active ? smooth(309, 120, remaining) : 0,
  );
  dashboardPoint(c.x, c.z, routeDot.value);
}
