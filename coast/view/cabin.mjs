import * as T from '../vendor/engine.mjs';
import { unit, V } from './stage.mjs';
import { clamp, TAU } from '../core/math.mjs';

const mint = '#a5f3d0',
  milk = '#fff6e5',
  amber = '#ffc43b',
  red = '#ff5436';
const meters = '#535e62';
const segments = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f];
const ends = [
  [0.006, 0, 0.53, 0],
  [0.56, 0.03, 0.56, 0.47],
  [0.56, 0.53, 0.56, 0.97],
  [0.53, 1, 0.006, 1],
  [-0.024, 0.53, -0.024, 0.97],
  [-0.024, 0.03, -0.024, 0.47],
  [0.006, 0.5, 0.53, 0.5],
];

// Angular numerals with a small gap at every junction. A digital seven
// segment cluster remains legible on a low resolution phone display.
function digits(g, value, x, y, h, color) {
  const s = String(Math.abs(value));
  g.save();
  g.translate(x - ((s.length * 0.77 - 0.23) * h) / 2, y);
  g.transform(h, 0, -0.055 * h, h, 0.048 * h, 0);
  g.lineWidth = 0.118;
  g.strokeStyle = color;
  for (const ch of s) {
    const bits = segments[Number(ch)];
    for (let i = 0; i < 7; i++) {
      const [x0, y0, x1, y1] = ends[i];
      if (!(bits & (1 << i))) continue;
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
    }
    g.translate(0.77, 0);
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
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `uniform sampler2D displayImage;
        varying vec2 t;
        void main(){
          vec3 c=texture2D(displayImage,t).rgb;
          vec3 linear=pow(c,vec3(1.9));
          vec2 edge=abs(t-.5);
          gl_FragColor=vec4(linear*1.26*(1.-.46*smoothstep(.452,.51,max(edge.x,edge.y)))+
            vec3(.003,.004,.005),1.);
        }`,
    });
    this.screen = new T.Mesh(new T.PlaneGeometry(0.357, 0.141), material);
    this.screen.position.set(-0.327, 0.881, -0.2894);
    this.screen.layers.set(4);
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
    const hot = rpm * 50 >= 7500;
    rect(409, 72, 114, 155, hot ? '#F44C35' : '#16262C');
    rect(145, 215, 237, 2, meters);
    for (let i = 0; i < 20; i++) {
      const on = rpm * 50 > 1500 + i * 325;
      rect(131 + 23 * i, 24, 19, 24, on ? (hot ? red : i < 12 ? mint : i < 16 ? amber : red) : '#253139');
    }
    for (let i = 0; i < 6; i++) label(i + 2, 171 + 72 * i, 65, 15, i >= 5 ? red : '#88989C');
    digits(g, speed, 270, 91, 98, milk);
    label(imperial ? 'MPH' : 'KM/H', 270, 245, 23, mint);
    if (e.gear > 0) digits(g, e.gear, 464, 91, 106, hot ? '#131B20' : mint);
    else label('R', 464, 195, 134, red);
    label('GEAR', 466, 245, 20, milk);
    for (let i = 0; i < 10; i++) {
      rect(104, 197 - i * 12, 22, 9, i < brake ? red : '#251D22');
      rect(550, 197 - i * 12, 22, 9, i < gas ? mint : '#142923');
    }
    label('BRK', 75, 106, 20, red);
    label('GAS', 610, 106, 20, mint);
    label('ABS', 69, 201, 23, guard & 2 ? amber : meters);
    label('TC', 616, 201, 23, guard & 1 ? amber : meters);
    label('RPM', 49, 46, 20, mint);
    label(String(rpm * 50), 645, 48, 28, milk);
    rect(208, 261, 303, 5, '#253139');
    rect(208, 261, 3.03 * boost, 5, amber);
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
  around = 16;
const rings = steps + 1;
const radii = [
  0.076, 0.073, 0.077, 0.078, 0.064, 0.069, 0.062, 0.065, 0.063, 0.056, 0.058, 0.06, 0.051, 0.056, 0.057,
  0.055, 0.06, 0.057, 0.053, 0.055, 0.051, 0.049, 0.043,
];

export class Sleeves {
  constructor(model) {
    this.hands = model.nodes.Hands;
    const g = new T.BufferGeometry();
    const n = 2 * rings * around,
      ix = [];
    for (const a of ['position', 'normal', 'uv', 'uv1']) {
      const dim = a.startsWith('uv') ? 2 : 3;
      const buf = new T.BufferAttribute(new Float32Array(n * dim), dim);
      if (dim === 3) buf.setUsage(T.DynamicDrawUsage);
      g.setAttribute(a, buf);
    }
    for (let arm = 0; arm < 2; arm++)
      for (let j = 0; j < rings; j++)
        for (let i = 0; i < around; i++) {
          const a = (arm * rings + j) * around + i;
          const b = a - i + ((i + 1) % around);
          g.attributes.uv.setXY(a, j / steps, i / around);
          g.attributes.uv1.setXY(a, 24 / 63, 0.47 + 0.28 * (j / steps));
          if (j > 0) ix.push(a - around, b - around, b, a - around, b, a);
        }
    g.setIndex(ix);
    this.body = new T.Mesh(g, model.paint);
    this.body.layers.set(2);
    this.body.frustumCulled = false;
    model.car.add(this.body);
    this.v = Array.from({ length: 11 }, () => V());
  }
  update() {
    this.hands.updateMatrix();
    const { position, normal } = this.body.geometry.attributes;
    const [start, end, axis, knee, mid, p, q, x, y, n, w] = this.v;
    for (let arm = 0; arm < 2; arm++) {
      const sign = arm * 2 - 1;
      start.set(-0.327 + 0.139 * sign, 0.885, 0.326);
      end.set(0.186 * sign, -0.025, 0.076).applyMatrix4(this.hands.matrix);
      const d = Math.max(0.1, axis.subVectors(end, start).length());
      axis.normalize();
      knee.set(sign * 0.42, -1, 0.15);
      knee.addScaledVector(axis, -axis.dot(knee)).normalize();
      const h = Math.sqrt(Math.max(0.0003, 0.287 ** 2 - 0.25 * d * d));
      mid.lerpVectors(start, end, 0.5).addScaledVector(knee, h);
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
        for (let i = 0; i < around; i++) {
          const k = (arm * rings + j) * around + i,
            a = (i / around) * TAU;
          const r = radius * (1 + 0.063 * Math.sin(a * 3 - t * 12) * Math.cos(26 * t - a));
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
    this.body.geometry.dispose();
    this.body.removeFromParent();
  }
}

// A quick steering rack, around 486 degrees from stop to stop. The driver's
// hands feed the rim through at high lock instead of crossing through the arms.
export function driver(model, c) {
  const { Steering, Hands, Helmet } = model.nodes;
  const angle = -c.steer * 7.65;
  Steering.rotation.z = angle;
  const a = Math.abs(angle);
  Hands.rotation.z = Math.sign(angle) * (a < 1.25 ? a : 1.25 + 0.49 * Math.tanh((a - 1.25) / 0.49));
  Helmet.rotation.y = clamp(-c.steer * 2.1, -0.5, 0.5);
  Helmet.rotation.z = clamp(-c.rightG * 0.085, -0.132, 0.132);
  Helmet.rotation.x = clamp(-c.forwardG * 0.078 - 0.025, -0.132, 0.096);
}
