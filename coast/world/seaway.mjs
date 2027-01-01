import { G, TAU, clamp, smooth, spline, wrap, hermite } from '../core/math.mjs';

// Shared by the ocean vertex shader and the supporting points of a hull.
// Keep absolute phases in world space as the water grid follows the eye.
export const waves = [
  [0.964, 0.266, 31.6, 0.288],
  [0.912, -0.41, 19.1, 0.179],
  [0.45, 0.893, 14.3, 0.11],
  [0.746, 0.666, 7.7, 0.058],
].map(([x, z, length, amplitude]) => ({
  x,
  z,
  length,
  amplitude,
  k: TAU / length,
  rate: Math.sqrt((G * TAU) / length),
}));

export const seaFunction = /*glsl*/ `
void swell(inout vec3 p,inout vec2 slope,vec2 root,vec2 d,float k,float rate,float a){
 float phase=k*dot(root,d)-rate*clockSeconds;
 p.y+=a*sin(phase);
 p.xz+=d*a*cos(phase)*.47;
 slope+=a*k*cos(phase)*d;
}
float displace(inout vec3 p,inout vec2 slope,float reach){
  vec2 root=p.xz;
  float openSea=1.-smoothstep(-202.,700.,p.x);
  float a=reach*(.48+openSea*.58);
  ${waves.map(({ x, z, k, rate, amplitude }) => `swell(p,slope,root,vec2(${x},${z}),${k.toFixed(9)},${rate.toFixed(9)},${amplitude}*a);`).join('\n  ')}
  return openSea;
}
`;
export function strength(x, distance) {
  return (1 - smooth(160, 920, distance)) * (0.48 + 0.58 * (1 - smooth(-202, 700, x)));
}
export function seaLevel(x, z, t, distance = 0) {
  let y = 0;
  for (const w of waves) y += w.amplitude * Math.sin((x * w.x + z * w.z) * w.k - t * w.rate);
  return strength(x, distance) * y;
}

// Two continuous passages. The nearest bow runs parallel to the wharves,
// well inside the line joining the Ferry Building and Coit Tower.
export const passages = [
  {
    speed: 9.64,
    epoch: -4,
    path: [
      [1540, -235],
      [1371, -226],
      [1141, -161],
      [953, -121],
      [726, -159],
      [440, -343],
      [52, -432],
      [-318, -461],
      [-645, -663],
      [-664, -983],
      [-322, -1237],
      [361, -1261],
      [955, -1231],
      [1475, -1064],
      [1909, -784],
      [1932, -450],
      [1772, -292],
    ],
  },
  {
    speed: 10.93,
    epoch: 25.25,
    path: [
      [1074, 640],
      [818, 662],
      [572, 710],
      [355, 848],
      [28, 983],
      [-347, 944],
      [-808, 858],
      [-1236, 946],
      [-1360, 1200],
      [-1173, 1450],
      [-751, 1387],
      [-326, 1217],
      [12, 1140],
      [326, 1107],
      [812, 1110],
      [1446, 1238],
      [1800, 1136],
      [1832, 804],
      [1613, 553],
      [1342, 528],
    ],
  },
];

// A periodic C2 route, reparameterized in arc length. An absolute-time
// sample can look behind the stern without depending on rendered frames.
export class Passage {
  constructor({ path, speed, epoch = 0 }) {
    this.speed = speed;
    this.epoch = epoch;
    let length = 0;
    const nodes = path.map(([x, z], i) => {
      const at = length,
        [u, v] = path[(i + 1) % path.length];
      length += Math.hypot(x - u, z - v);
      return at;
    });
    this.x = spline(
      nodes,
      path.map((p) => p[0]),
      length,
    );
    this.z = spline(
      nodes,
      path.map((p) => p[1]),
      length,
    );
    const n = Math.ceil(length / 3);
    this.stride = length / n;
    const d = (this.metres = new Float64Array(n + 1));
    this.a = {};
    this.b = {};
    const rate = (u) => Math.hypot(this.x(u, this.a).v, this.z(u, this.b).v);
    const tangent = (this.tangent = new Float64Array(n + 1));
    let start = rate(0);
    tangent[0] = 1 / start;
    for (let i = 1; i <= n; i++) {
      const end = rate(i * this.stride);
      d[i] = d[i - 1] + (this.stride * (start + 4 * rate((i - 0.5) * this.stride) + end)) / 6;
      start = end;
      tangent[i] = 1 / end;
    }
    this.length = d[n];
    this.period = d[n] / speed;
  }
  at(t, back = 0, out = {}) {
    const d = this.metres;
    const s = wrap((t - this.epoch) * this.speed - back, this.length);
    let i = 0,
      j = d.length - 1;
    while (j > i + 1) {
      const m = (i + j) >> 1;
      if (s >= d[m]) i = m;
      else j = m;
    }
    const step = d[j] - d[i],
      f = clamp((s - d[i]) / step, 0, 1);
    const u = i * this.stride + hermite(0, this.stride, this.tangent[i], this.tangent[j], f, step);
    const a = this.x(u, this.a),
      b = this.z(u, this.b);
    const v = Math.hypot(a.v, b.v);
    out.x = a.p;
    out.z = b.p;
    out.fx = a.v / v;
    out.fz = b.v / v;
    out.k = (a.v * b.a - b.v * a.a) / (v * v * v);
    return out;
  }
}

// Rabaud & Moisy, Phys. Rev. Lett. 110, 214503, eq. 3. The strongest
// component narrows at higher hull Froude numbers. Return tan(half-angle).
export function wakeSlope(speed, length) {
  const q = (TAU * speed * speed) / (G * length);
  return q <= 1.5 ? 1 / Math.sqrt(8) : Math.sqrt(q - 1) / (2 * q - 1);
}
