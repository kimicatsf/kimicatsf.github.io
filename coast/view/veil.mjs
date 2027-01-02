import * as T from '../vendor/engine.mjs';
import { randomStream, smooth } from '../core/math.mjs';

// A volume of optical depth in a basis parallel to the sun. Accumulate
// along light rays once for the road, cars and all suspended material.
// Store density on two adjacent slices, then integrate from the sun.
// Quantise the integral, never the individual wisps.
const W = 136,
  H = 54,
  D = 52,
  layer = W * H,
  voxel = 0.714,
  rise = 0.536,
  step = 1.84;
const { floor, round, sqrt, max, min } = Math;

function grid(data, w, h, d, loop = false) {
  const t = new T.Data3DTexture(data, w, h, d);
  t.format = T.RedFormat;
  t.minFilter = t.magFilter = T.LinearFilter;
  if (loop) t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

export const extinction = /*glsl*/ `
uniform highp sampler3D veil;
uniform mat4 windBasis;
uniform float casting;
float occluded(vec3 p){
  if(casting<.5)return 0.;
  vec3 uv=(windBasis*vec4(p,1.)).xyz;
  vec3 e=abs(uv-.5);
  float weight=1.-smoothstep(.35,.489,max(e.x,max(e.y,e.z)));
  if(weight<.001)return 0.;
  return texture(veil,uv).r*weight*4.;
}
`;

// Low-frequency structure moves with the prevailing wind. Turbulent
// structure local to each eddy is supplied by the fluid bake.
export function variation() {
  const N = 48;
  const data = new Uint8Array(N * N * N);
  const r = randomStream(4220);
  for (let i = 0; i < data.length; i++) data[i] = r() * 256;
  return grid(data, N, N, N, true);
}

export class Veil {
  constructor(uniforms) {
    this.texture = uniforms.veil.value = grid(new Uint8Array(layer * D), W, H, D);
    this.casting = uniforms.casting;
    this.basis = uniforms.windBasis.value;
    this.tau = new Float32Array(layer * D);
    this.sum = new Float32Array(layer);
    this.focus = new T.Vector3();
  }
  axes(sun, focus) {
    const d = sqrt(sun.x * sun.x + sun.z * sun.z);
    const x = sun.x / d,
      z = sun.z / d;
    const a = -z / voxel,
      b = x / voxel,
      slope = sun.y / d;
    const yy = 1 / rise,
      yx = -x * slope * yy,
      yz = -z * slope * yy;
    const u = x / step,
      v = z / step;
    const shiftX = W / 2 - round(a * focus.x + b * focus.z);
    const shiftY = H / 2 - round(yx * focus.x + yy * focus.y + yz * focus.z);
    const shiftZ = D / 2 - round(u * focus.x + v * focus.z);
    this.basis.set(
      a / W,
      0,
      b / W,
      shiftX / W,
      yx / H,
      yy / H,
      yz / H,
      shiftY / H,
      u / D,
      0,
      v / D,
      shiftZ / D,
      0,
      0,
      0,
      1,
    );
  }
  deposit(p) {
    const m = this.basis.elements;
    const x = (m[0] * p.cx + m[8] * p.cz + m[12]) * W - 0.5;
    const y = (m[1] * p.cx + m[5] * p.cy + m[9] * p.cz + m[13]) * H - 0.5;
    const z = (m[2] * p.cx + m[10] * p.cz + m[14]) * D - 0.5;
    const i = floor(z);
    if (i < 0 || i >= D - 1 || x < 0 || x > W || y < 0 || y > H) return false;
    const sigma = 0.145 * p.radius;
    const r2 = sigma * sigma + 0.098;
    const size = sqrt(6.85 * r2);
    const top = max(0, Math.ceil(y - size / rise)),
      bottom = min(H - 1, floor(y + size / rise));
    const left = max(0, Math.ceil(x - size / voxel)),
      right = min(W - 1, floor(x + size / voxel));
    const ux = (voxel * voxel) / (8 * r2);
    const uy = (rise * rise) / (8 * r2);
    const data = this.tau;
    const f = z - i;
    const scale = ((p.mass * 0.87 * sigma * sigma) / r2) * smooth(0.503, 0.37, Math.abs(z / D - 0.5));
    for (let row = top; row <= bottom; row++) {
      const y2 = 1 - (row - y) * (row - y) * uy;
      let k = i * layer + row * W + left;
      for (let col = left; col <= right; col++, k++) {
        const q = max(0, y2 - (col - x) * (col - x) * ux);
        const a = scale * q * q * q * q;
        data[k] += a * (1 - f);
        data[k + layer] += a * f;
      }
    }
    return true;
  }
  update(list, sun, origin, direction) {
    this.casting.value = 0;
    if (!list.length) return;
    this.axes(sun, this.focus.copy(origin).addScaledVector(direction, 15));
    const data = this.tau,
      bytes = this.texture.image.data,
      sum = this.sum;
    data.fill(0);
    let nonempty = false;
    for (let i = 0; i < list.length; i++) {
      if (this.deposit(list[i])) nonempty = true;
    }
    if (!nonempty) return;
    sum.fill(0);
    for (let start = (D - 1) * layer; start >= 0; start -= layer) {
      for (let j = 0; j < layer; j++) {
        const d = data[start + j],
          a = sum[j];
        sum[j] = a + d;
        bytes[start + j] = min(255, (a + 0.5 * d) * 63.75 + 0.5);
      }
    }
    this.casting.value = 1;
    this.texture.needsUpdate = true;
  }
}
