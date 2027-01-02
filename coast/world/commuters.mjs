// A timed six-lane crossing on the deck above the race. An exact seek
// reproduces the platoons and their contact shadows at any time of day.
import * as T from '../vendor/engine.mjs';
import { randomStream, wrap, smooth, TAU } from '../core/math.mjs';
import { TOWER, MAIN, deckY } from './span.mjs';
const route = 2260,
  lead = -220;
const paint = [
  0x222023, 0xf8f8f3, 0xa1a7ae, 0x253546, 0x1f272c, 0xebebeb, 0xcfd9d9, 0x898782, 0x7f3126, 0xe7f0fc,
  0x262421, 0x556450, 0xbeb6a3, 0x4c5563, 0xf0eeee, 0x263e5c, 0xbbb9b6, 0xd8d5cb, 0xb45636,
];
const hue = (kind, r) =>
  kind === 2 ? 0xfbbb30 : kind === 3 && r < 0.67 ? 0xf2f0e8 : paint[Math.floor(r * paint.length)];
export function commuters() {
  const rows = [];
  const r = randomStream(0x6532323);
  // Uniform density looks like a conveyor belt. Alternate close and long
  // gaps, holding at least a few car lengths even at the wrap point.
  for (const dir of [-1, 1])
    for (let lane = 0; lane < 3; lane++) {
      const offset = r() * route;
      const speed = 19.65 - lane * 1.269 + (dir > 0 ? 0.085 : -0.102);
      for (let s = 0; s < route - 43; s += 39 + 238 * r() ** 2) {
        const v = r();
        const kind =
          lane === 2 && v < 0.073
            ? 4
            : lane >= 1 && v < 0.157
              ? 3
              : v >= 0.157 && v < 0.226
                ? 2
                : v < 0.58
                  ? 1
                  : 0;
        const color = hue(kind, r());
        rows.push({ kind, dir, lane, speed, offset: offset + s, phase: r() * TAU, color });
      }
    }
  return rows;
}
export function transitAt(row, clock, point = {}) {
  const { offset, dir, lane, speed, phase } = row;
  const t = clock * 0.173 + phase;
  point.t =
    lead +
    wrap(offset + dir * (clock * speed + 1.46 * Math.sin(t) + 0.372 * Math.sin(t * 1.712 + phase)), route);
  point.z =
    dir * (1.756 + 3.017 * lane + 0.062 * Math.sin(0.37 * clock + phase) + 0.028 * Math.sin(t * 3.72));
  point.y = deckY(point.t) + 0.006;
  return point;
}
// A lane sample represents 56 cm. Encode contact and the light in front
// in one byte, neutral 128. The road shader applies the lateral profile.
const width = 4096;
export class Crossing {
  constructor(stage) {
    this.groups = [];
    this.rows = commuters();
    const data = (this.data = new Uint8Array(width * 6));
    const map = (this.map = new T.DataTexture(data, width, 6, T.RedFormat));
    map.minFilter = map.magFilter = T.LinearFilter;
    this.matrix = new T.Matrix4();
    this.at = {};
    stage.prepare.push((_, t) => this.drive(stage.uniforms.gate.value, t, true));
  }
  fleet(g, material, { origin, id }) {
    g.translate(-origin[0], -origin[1], -origin[2]);
    const rows = this.rows.filter((row) => row.kind === id);
    const mesh = new T.InstancedMesh(g, material, rows.length);
    const color = new T.Color();
    rows.forEach(({ color: rgb }, i) => mesh.setColorAt(i, color.setHex(rgb)));
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false;
    const sphere = g.boundingSphere;
    this.groups.push({
      rows,
      mesh,
      radius: sphere.radius + sphere.center.length(),
      poses: new Float32Array(16 * rows.length),
      colors: mesh.instanceColor.array.slice(),
    });
    return mesh;
  }
  drive({ x, y, z: u, w: v }, clock, defer = false) {
    this.data.fill(128);
    for (const { rows, poses } of this.groups) {
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const { lane, dir, kind } = row;
        const { t, y: h, z } = transitAt(row, clock, this.at);
        const slope = (dir * (TOWER + MAIN * 0.5 - t) * (2 * 2.77)) / (MAIN * 0.5) ** 2;
        const m = 1 / Math.sqrt(1 + slope * slope),
          f = dir * m;
        this.matrix.set(
          u * f,
          -u * f * slope,
          -v * dir,
          x + t * u - z * v,
          slope * m,
          m,
          0,
          h,
          v * f,
          -v * f * slope,
          u * dir,
          y + t * v + z * u,
          0,
          0,
          0,
          1,
        );
        this.matrix.toArray(poses, i * 16);
        const center = ((t - lead) * width) / route - 0.5;
        const half = kind === 4 ? 6.042 : kind === 3 ? 2.766 : 2.274;
        const base = width * (dir > 0 ? 3 + lane : 2 - lane);
        const n = ((half + 7) * width) / route;
        for (let j = Math.max(0, Math.ceil(center - n)); j < width && j < center + n; j++) {
          const d = ((j - center) * dir * route) / width;
          const on = smooth(half + 0.821, half - 1.47, Math.abs(d));
          const beam = smooth(half - 0.5, half + 1.86, d) * smooth(half + 6.45, half + 1, d);
          if (on || beam) this.data[base + j] = Math.round(128 - 108 * on + 115 * beam);
        }
      }
    }
    this.map.needsUpdate = true;
    if (!defer) this.select();
  }
  select(view) {
    // One batch spans more than two kilometres. Most race views contain
    // only a few cars. Pack transforms and paint colours in matching order.
    for (const { rows, mesh, poses, colors, radius } of this.groups) {
      if (view && !mesh.layers.test(view.camera.layers)) continue;
      const m = mesh.instanceMatrix,
        c = mesh.instanceColor;
      let n = 0;
      for (let i = 0; i < rows.length; i++) {
        const k = 16 * i;
        if (view && !view.sees(poses[k + 12], poses[k + 13], poses[k + 14], radius)) continue;
        m.array.set(poses.subarray(k, k + 16), 16 * n);
        c.array.set(colors.subarray(3 * i, 3 * i + 3), 3 * n);
        n++;
      }
      mesh.visible = n > 0;
      mesh.count = n;
      if (n > 0)
        for (const attr of [m, c]) {
          attr.clearUpdateRanges();
          attr.addUpdateRange(0, n * attr.itemSize);
          attr.needsUpdate = true;
        }
    }
  }
}
export const striping = /* glsl */ `
uniform sampler2D movers;
uniform vec4 gate;
float bandWidth(float m,float radius,float aa) {
 return clamp((m+radius)/aa+.5,0.,1.)-clamp((m-radius)/aa+.5,0.,1.);
}
vec3 roadway(vec3 p,vec2 dp,vec3 color,inout float shade,out float lamp) {
 vec2 r=p.xz-gate.xy;
 float t=dot(r,gate.zw), z=dot(r,vec2(-gate.w,gate.z)),az=abs(z);
 float lane=clamp(floor((az-.2475)/3.017),0.,2.);
 float d=az-1.756-lane*3.017;
 float aa=max(.001,dp.y);
 float edge=bandWidth(az-9.247,.094,aa);
 float white=bandWidth(min(abs(az-3.2645),abs(az-6.2815)),.088,aa);
 float line=bandWidth(az-.362,.093,aa);
 float dash=bandWidth(fract(t/12.192)-.5,.135,max(.001,dp.x/12.192));
 dash=mix(dash,.27,smoothstep(6.,13.,dp.x));
 vec3 base=mix(color,vec3(.635,.623,.614),edge+white*dash);
 base=mix(base,vec3(.97,.534,.032),line);
 if(az>9.4)base=mix(base,vec3(.219,.18,.147),.83);
 float scuff=bandWidth(abs(d)-.874,.267,aa);
 base*=1.-.145*scuff;
 float row=z>0.?lane+3.:2.-lane;
 float mask=(texture2D(movers,vec2((t+220.)/2260.,(row+.5)/6.)).r-.50196)*2.;
 float contact=1.-smoothstep(.561,1.495,abs(d));
 float fill=max(0.,-mask)*contact;
 shade*=1.-fill;
 lamp=max(0.,mask)*contact;
 return base*(1.-fill*.86);
}
`;
