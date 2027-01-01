import * as T from '../vendor/engine.mjs';
import { unit, V } from './stage.mjs';
import { SWIVEL } from '../core/bobble.mjs';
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
    canvas.width = 720;
    canvas.height = 284;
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
    this.screen = new T.Mesh(new T.PlaneGeometry(0.357, 0.141), material);
    this.screen.position.set(-0.327, 0.881, -0.2894);
    this.screen.layers.set(4);
    this.screen.renderOrder = -8;
    model.car.add(this.screen);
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
    rect(0, 0, 720, 284, '#0A1117');
    const hot = rpm * 50 >= shiftPoint(e.gear) - 120;
    // The inner radius of the tilted steering rim projects as an ellipse
    // from the driver eye. Follow it with the tacho, and put the two numbers
    // and input meters in the wide part below.
    for (let j = 0; j < 28; j++) {
      const a = (j - 13.5) * 0.041;
      const firing = rpm * 50 > 1000 + j * 250;
      g.save();
      g.translate(360 + 318 * Math.sin(a), 371 - 349 * Math.cos(a));
      g.rotate(a);
      rect(
        -6,
        0,
        12,
        j % 4 === 0 ? 23 : 18,
        firing ? (hot ? red : j < 18 ? mint : j < 24 ? amber : red) : '#253139',
      );
      g.restore();
    }
    label(String(rpm * 50) + ' RPM', 360, 79, 27, hot ? red : mint);
    rect(406, 93, 99, 120, hot ? '#FF542B' : '#16262C');
    rect(193, 211, 195, 2, meters);
    digits(g, speed, 288, 103, 92, milk);
    label(imperial ? 'MPH' : 'KM/H', 238, 239, 24, mint);
    if (e.gear > 0) digits(g, e.gear, 456, 106, 93, hot ? '#131B20' : mint);
    else label('R', 456, 194, 123, red);
    label('GEAR', 471, 239, 23, milk);
    for (let i = 0; i < 10; i++) {
      rect(152, 186 - i * 8, 20, 5.8, i < brake ? red : '#332126');
      rect(539, 186 - i * 8, 20, 5.8, i < gas ? mint : '#153227');
    }
    label('BRK', 166, 109, 18, red);
    label('GAS', 548, 109, 18, mint);
    label('ABS', 264, 90, 21, guard & 2 ? amber : meters);
    label('TC', 455, 87, 21, guard & 1 ? amber : meters);
    rect(207, 249, 62, 6, '#253139');
    rect(207, 249, 0.62 * boost, 6, amber);
    this.feed.needsUpdate = true;
  }
  dispose() {
    this.screen.removeFromParent();
    this.screen.geometry.dispose();
    this.screen.material.dispose();
    this.feed.dispose();
  }
}

// Two-link inverse kinematics. Keep the upper arm on the shoulder and
// solve each elbow in a downward, slightly outward bending plane. The
// garment is a small continuous surface so no gap opens at the wrists.
const steps = 22,
  around = 24,
  stride = around + 1;
const rings = steps + 1;
const radii = [
  0.076, 0.073, 0.077, 0.078, 0.064, 0.069, 0.062, 0.065, 0.063, 0.056, 0.058, 0.06, 0.051, 0.056, 0.057,
  0.055, 0.06, 0.057, 0.053, 0.055, 0.051, 0.049, 0.043,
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
      start.set(-0.327 + 0.139 * sign, 0.885, 0.326);
      const wrist = this.wrists[arm];
      end.copy(wrist.pivot).applyMatrix4(this.hands[arm].matrix);
      const d = Math.max(0.1, axis.subVectors(end, start).length());
      axis.normalize();
      knee.set(sign * 0.42, -1, 0.15);
      knee.addScaledVector(axis, -axis.dot(knee)).normalize();
      const upper = 0.313,
        lower = 0.276;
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

// A quick steering rack, around 486 degrees from stop to stop. The driver's
// hands feed the rim through at high lock instead of crossing through the arms.
export function driver(model, c, reduced = false) {
  const { Steering, Hands, RightHand, Helmet, Kitten } = model.nodes;
  if (Kitten) {
    const a = reduced ? null : c.lucky;
    Kitten.rotation.set(a?.pitch ?? 0, 0, a?.roll ?? 0);
    Kitten.position.copy(SWIVEL).negate().applyQuaternion(Kitten.quaternion).add(SWIVEL);
  }
  const angle = -c.steer * 7.65;
  Steering.rotation.z = angle;
  const left = feed(Steering, Hands, angle, -1);
  const right = feed(Steering, RightHand, angle, 1);
  operate(model, c, left, right);
  Helmet.rotation.y = clamp(-c.steer * 2.1, -0.5, 0.5);
  Helmet.rotation.z = clamp(-c.rightG * 0.085, -0.132, 0.132);
  Helmet.rotation.x = clamp(-c.forwardG * 0.078 - 0.025, -0.132, 0.096);
}

const A = V(),
  B = V(),
  C = V(),
  X = V(1, 0, 0),
  Y = V(0, 1, 0);
const rotation = new T.Quaternion();
const brakePivot = V(-0.05, 0.552, -0.089);

// The inside hand starts the transfer. Windows never overlap, so one hand
// stays planted through both feeds, also on the way back to centre. Angles
// are measured on the wheel itself, which makes reverse playback continuous.
function feed(hub, hand, angle, side) {
  const a = Math.abs(angle);
  const inner = side * angle < 0;
  const t = inner ? smooth(0.762, 1.434, a) : smooth(1.468, 2.312, a);
  const u = inner ? smooth(2.352, 3.212, a) : smooth(3.258, 4.136, a);
  const slip = 4 * (t * (1 - t) + u * (1 - u));
  const shift = Math.sign(angle) * (inner ? 2.029 * t + 1.71 * u : 2.368 * t + 1.774 * u);
  const arc = (side < 0 ? Math.PI : 0) - shift;
  // Exact centreline of the D-shaped suede ring in studio/grip.py. Turn the
  // palm toward the local tangent as the heel of the wheel comes under it.
  const x = Math.cos(arc),
    y = Math.sin(arc);
  const f = clamp((-0.102 - 0.171 * y) / 0.069, 0, 1);
  const dy = 0.171 * (1 - (0.035 / 0.069) * 6 * f * (1 - f));
  const bend = Math.atan2((0.17 - dy) * x * y, 0.17 * y * y + dy * x * x);
  hand.rotation.set(hub.rotation.x, 0, angle - shift + (0.86 - 0.44 * slip) * bend);
  A.set(0.17 * x, 0.171 * y + 0.035 * f * f * (3 - 2 * f), 0.01 * slip);
  B.set((0.17 - 0.005 * slip) * side, 0, 0).applyQuaternion(hand.quaternion);
  hand.position.copy(A).applyQuaternion(hub.quaternion).add(hub.position).sub(B);
  return slip;
}

export function paddleStroke(e) {
  if (!e.shifting || !e.shiftDirection || e.gear < 0) return 0;
  const length = e.shiftDirection > 0 ? 0.106 : 0.121;
  const t = 1 - e.shifting / length;
  return e.shiftDirection * smooth(0, 0.24, t) * smooth(1, 0.59, t);
}

function paddle(hub, p, side, t) {
  // Rotate about the small pin at the rear of the spoke, then apply
  // the same axis tilt and steering angle as the parent assembly.
  const q = rotation.setFromAxisAngle(Y, -side * t * 0.113);
  A.set(0.055 * side, 0, -0.058);
  B.copy(A).applyQuaternion(q);
  p.position.copy(A).sub(B).applyQuaternion(hub.quaternion).add(hub.position);
  p.quaternion.copy(hub.quaternion).multiply(q);
}

// Driver transfer to the hydraulic lever. Both gloves are authored
// around the steering hub. Interpolate the point at the palm instead
// of the model origin, so the hand clears the rim and seats on the grip.
function operate(model, c, left, right) {
  const { Steering, Hands, RightHand, Upshift, Downshift, Hydraulic } = model.nodes;
  const { panel, routeDot, grasp } = model.uniforms;
  const e = c.engine,
    shift = paddleStroke(e);
  const reach = smooth(0, 1, c.movement?.reach ?? c.hand ?? 0);
  const lever = c.movement?.lever ?? c.hand ?? 0;
  const open = 4 * reach * (1 - reach);
  const up =
    Math.max(0, shift) *
    (1 - reach) *
    smooth(0.72, 0.17, Math.abs(Steering.rotation.z - RightHand.rotation.z));
  const down = Math.max(0, -shift) * smooth(0.72, 0.17, Math.abs(Steering.rotation.z - Hands.rotation.z));
  paddle(Steering, Upshift, 1, up);
  paddle(Steering, Downshift, -1, down);
  grasp.value.set(Math.max(open, right * 0.59 * (1 - reach)), up, down, left * 0.59 * (1 - reach));
  const h = Hydraulic.quaternion.setFromAxisAngle(X, lever * 0.197);
  Hydraulic.position.copy(brakePivot).applyQuaternion(h).negate().add(brakePivot);
  const q = RightHand.quaternion;
  if (reach > 0) {
    A.set(0.17, 0, 0);
    B.copy(A).applyQuaternion(q).add(RightHand.position);
    C.set(-0.05, 0.813, -0.121).applyQuaternion(h).add(Hydraulic.position);
    B.lerp(C, reach);
    B.z += open * (0.083 + 0.031 * Math.abs(RightHand.rotation.z));
    B.y += open * 0.025;
    B.x += open * 0.024;
    rotation.setFromAxisAngle(Y, -0.508).premultiply(h);
    q.slerp(rotation, reach);
    RightHand.position.copy(B).sub(A.applyQuaternion(q));
  }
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
