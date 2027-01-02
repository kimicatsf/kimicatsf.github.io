// Long guard hairs lie over the brushed undercoat. Scatter their roots
// evenly in square millimetres, independent of UV seams and tessellation.
// Only the comb is stored on disk. No strand texture or per-frame sort.
import { daylight } from './daylight.mjs';
import * as T from '../vendor/engine.mjs';

function generator(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Interleave sixteen continuous groups. Each group covers the whole
// cat. Reducing instanceCount therefore keeps whisker pads and tail
// covered, without reshuffling the surviving tips or uploading a mesh.
const lane = (j) => (j * 9 + Math.floor(j / 16) * 5) & 15;
function partitions(count) {
  const starts = new Uint32Array(17);
  const rows = Math.floor(count / 16);
  for (let i = 1; i <= 16; i++) starts[i] = rows;
  for (let i = 16 * rows; i < count; i++) starts[lane(i) + 1]++;
  for (let i = 1; i <= 16; i++) starts[i] += starts[i - 1];
  return starts;
}

export function roots(source, density = 2.43) {
  const index = source.index.array;
  const { position, normal, uv, mark, comb } = source.attributes;
  const ambient = source.attributes.ambient.array;
  const p = position.array,
    q = normal.array,
    h = comb.array,
    m = mark.array,
    t = uv.array;
  const stops = new Uint32Array(index.length / 3);
  const random = generator(707077);
  let target = random();
  for (let i = 0, j = 0; i < index.length; i += 3, j++) {
    const a = index[i] * 3,
      b = index[i + 1] * 3,
      c = index[i + 2] * 3;
    if (h[a] || h[a + 1] || h[a + 2] || h[b] || h[b + 1] || h[b + 2] || h[c] || h[c + 1] || h[c + 2]) {
      const ax = p[b] - p[a],
        ay = p[b + 1] - p[a + 1],
        az = p[b + 2] - p[a + 2];
      const bx = p[c] - p[a],
        by = p[c + 1] - p[a + 1],
        bz = p[c + 2] - p[a + 2];
      const x = ay * bz - az * by,
        y = az * bx - ax * bz,
        z = ax * by - ay * bx;
      const millimetres = 0.5 * Math.sqrt(x * x + y * y + z * z);
      const tag = m[index[i] * 4];
      const amount = tag === 10 ? 0.24 : tag > 10 && tag <= 12 ? 0.66 : tag >= 16 ? 0.38 : 1;
      target += millimetres * density * amount;
    }
    stops[j] = Math.floor(target);
  }
  const count = Math.floor(target);
  const ranges = partitions(count),
    next = ranges.slice();
  const at = new Int16Array(count * 3),
    n = new Int8Array(count * 3),
    dp = new Int8Array(count * 3);
  const coord = new Uint16Array(count * 2),
    group = new Uint8Array(count * 4),
    rand = new Uint8Array(count * 3);
  for (let j = 0, root = 0; j < stops.length; j++) {
    if (root === stops[j]) continue;
    const a = index[j * 3],
      b = index[j * 3 + 1],
      c = index[j * 3 + 2];
    for (; root < stops[j]; root++) {
      const k = next[lane(root)]++;
      const r = Math.sqrt(random()),
        u = 1 - r,
        v = r * random(),
        w = r - v;
      for (let ch = 0; ch < 3; ch++) {
        const x = a * 3 + ch,
          y = b * 3 + ch,
          z = c * 3 + ch,
          l = k * 3 + ch;
        at[l] = Math.round(64 * (p[x] * u + p[y] * v + p[z] * w));
        n[l] = Math.round(127 * (q[x] * u + q[y] * v + q[z] * w));
        dp[l] = Math.round(12 * (h[x] * u + h[y] * v + h[z] * w));
        group[k * 4 + ch] = m[4 * a + ch];
      }
      group[k * 4 + 3] = Math.round(m[a * 4 + 3] * u + m[b * 4 + 3] * v + m[c * 4 + 3] * w);
      for (let ch = 0; ch < 2; ch++) {
        coord[k * 2 + ch] = Math.round(65535 * (t[2 * a + ch] * u + t[2 * b + ch] * v + t[2 * c + ch] * w));
        rand[k * 3 + ch] = random() * 256;
      }
      rand[k * 3 + 2] = Math.round(ambient[a] * u + ambient[b] * v + ambient[c] * w);
    }
  }
  const g = new T.InstancedBufferGeometry();
  g.instanceCount = count;
  g.userData.ends = ranges;
  g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  for (const [name, buffer, width, norm] of [
    ['root', at, 3],
    ['normal', n, 3, true],
    ['comb', dp, 3],
    ['uv', coord, 2, true],
    ['mark', group, 4],
    ['seed', rand, 3, true],
  ]) {
    g.setAttribute(name, new T.InstancedBufferAttribute(buffer, width, !!norm));
  }
  return g;
}

const grow = /*glsl*/ `
attribute vec3 root,comb;
attribute vec3 seed;
attribute vec4 mark;
uniform mat4 joints[12];
uniform sampler2D coat;
uniform vec3 settings;
varying vec3 colour;
#define FUR
${daylight}
void main(){
 mat4 bone=joints[int(mark.y)]*(1.-mark.w/255.)+joints[int(mark.z)]*(mark.w/255.);
 mat4 world=modelMatrix*bone;
 vec3 P=(world*vec4(root/64.,1.)).xyz;
 vec3 n=normalize(mat3(world)*normal);
 vec3 v=normalize(cameraPosition-P);
 vec3 strand=mat3(world)*comb/12.;
 strand+=cross(n,strand)*((seed.x-.5)*.49);
 strand+=n*(.51*(seed.y-.5)*dot(strand,n));
 strand*=(.71+.697*seed.y)*settings.y;
 vec3 side=cross(strand,v);
 side*=inversesqrt(max(.0001,dot(side,side)));
 float halfWidth=settings.x*(.85+.31*seed.x);
 float weight=smoothstep(.05,.67,dot(strand,strand));
 float s=position.y;
 float b=position.x;
 vec3 f=P+side*b*halfWidth*weight+strand*s-n*.129*(1.-s);
 vec4 screen=projectionMatrix*viewMatrix*vec4(f,1.);
 gl_Position=screen;
 vec3 fibre=textureLod(coat,uv,0.).rgb;
 vec3 dir=strand*inversesqrt(max(.001,dot(strand,strand)));
 colour=wrapLight(fibre,n,v,seed.z,dir,fromWindow(P,n))*(.903+.172*s+settings.z*(seed.x-.5));
}
`;

export function velvet(body, uniforms, density) {
  const geometry = roots(body, density);
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: grow,
    fragmentShader: `varying vec3 colour; void main(){gl_FragColor=vec4(colour,1.);}`,
    side: T.DoubleSide,
  });
  const hair = new T.Mesh(geometry, material);
  hair.frustumCulled = false;
  return hair;
}
