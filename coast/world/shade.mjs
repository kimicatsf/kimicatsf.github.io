import * as T from '../vendor/engine.mjs';
import { clamp } from '../core/math.mjs';

// A single-channel print of near-ground occlusion, in world space. The
// directional shadow moves independently as the light and foliage move.
const x0 = -384,
  z0 = -240,
  w = 3072,
  h = 1920,
  d = 1.6;

export class ContactPrint {
  constructor() {
    this.data = new Uint8Array(w * h);
    const t = (this.texture = new T.DataTexture(this.data, w, h, T.RedFormat));
    t.minFilter = T.LinearMipmapLinearFilter;
    t.magFilter = T.LinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
  }
  oval(x, z, r, weight, stretch = 1, angle = 0) {
    const p = (x - x0) * d - 0.5,
      q = (z - z0) * d - 0.5;
    const extent = r * d * Math.max(1, stretch);
    const l = Math.max(0, Math.floor(p - extent)),
      u = Math.max(0, Math.floor(q - extent));
    const a = Math.min(w - 1, Math.ceil(p + extent)),
      b = Math.min(h - 1, Math.ceil(q + extent));
    const c = Math.cos(angle) / (r * d),
      s = Math.sin(angle) / (r * d);
    const density = 1 / stretch;
    for (let y = u; y <= b; y++) {
      for (let i = l; i <= a; i++) {
        const dx = i - p,
          dz = y - q;
        const f = dx * c + dz * s,
          g = (dz * c - dx * s) * density;
        const k = 1 - f * f - g * g;
        if (k <= 0) continue;
        const j = i + y * w;
        this.data[j] += Math.round((255 - this.data[j]) * k * k * weight);
      }
    }
  }
  sample(x, z) {
    const i = clamp(Math.floor((x - x0) * d), 0, w - 1),
      j = clamp(Math.floor((z - z0) * d), 0, h - 1);
    return this.data[i + j * w] / 255;
  }
  tree(p) {
    const { x, z, width, species } = p;
    const main = species === 6 ? 1.13 : species === 5 ? 1.81 : 2.64;
    this.oval(x, z, Math.max(1.07, main * width), 0.962);
    if (species < 5 || species === 7) {
      const r = width * (species === 1 ? 9.71 : 8.34);
      this.oval(x + 1.76 * Math.cos(p.yaw) * width, z + 1.76 * Math.sin(p.yaw) * width, r, 0.319);
    }
  }
}

export const readShade = /*glsl*/ `
uniform sampler2D groundPrint;
float rootShade(vec3 p){
 return texture2D(groundPrint,(p.xz-vec2(${x0}.,${z0}.))*vec2(${d / w},${d / h})).r;
}
`;
