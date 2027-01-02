import * as T from '../vendor/engine.mjs';
import { air } from '../view/light.mjs';
import { unit } from '../view/stage.mjs';
import { sat, mix, smooth } from '../core/math.mjs';
import { throughGate, END } from './span.mjs';
import { noise, ridge } from './noise.mjs';
import { landStrips } from './horizon.mjs';

const vertex = /* glsl */ `
varying vec3 wp;
varying vec3 worldN;
varying vec2 fogLayer;
void main(){
  wp=position;
  worldN=normal;
  fogLayer=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`;
const fragment = /* glsl */ `
${air}
uniform sampler2D terrainColor;
uniform float lightPass;
varying vec3 wp;
varying vec3 worldN;
varying vec2 fogLayer;
void main(){
  if(lightPass>2.5&&wp.y<0.)discard;
  vec3 n=normalize(worldN);
  vec3 a=texture2D(terrainColor,wp.xz*.0019+wp.y*.00071).rgb-.5;
  vec3 b=texture2D(terrainColor,wp.xz*.009+wp.y*.0033).rgb-.5;
  vec3 c=texture2D(terrainColor,wp.xz*.024).rgb-.5;
  vec3 base=mix(vec3(.026,.039,.031),vec3(.154,.103,.061),sat(.48+a.r*1.71+.94*b.r+.41*c.r));
  base=mix(vec3(.072,.054,.049),base,smoothstep(.39,.84,n.y+.19*b.g+.123*a.b));
  base*=max(.34,.85+.66*b.b+.28*c.g);
  vec3 col=base*(vec3(.24,.36,.52)*fogLayer.x*skyFill+sunColor*overhead(wp,sun)*max(0.,dot(n,sun))*fogLayer.y);
  vec3 ray=normalize(wp-cameraPosition);
  float gap=length(wp-cameraPosition);
  float fog=1.-exp(-gap*airDensity*mix(.613,.274,smoothstep(4.,205.,wp.y)));
  vec3 mist=hazeColor(ray)*vec3(.64,.62,.65);
  float bottom=1.-smoothstep(8.,190.,wp.y+35.*a.g);
  float head=smoothstep(2010.,3780.,gap);
  fog=clamp(fog+.037*bottom+head*.118,0.,.93);
  gl_FragColor=vec4(mix(col,mist,sat(fog)),0.);
}`;

function mound(x, z, cx, cz, rx, rz) {
  const a = (x - cx) / rx,
    b = (z - cz) / rz;
  return Math.exp(-a * a - b * b);
}
export function marinShore(z) {
  const c =
    1882 +
    161 * noise(z / 301, 7.63) +
    218 * noise(z / 876, 1.6) +
    48 * noise(z / 126, 34.52) +
    19 * noise(z / 49, 1.2);
  const wave = 190 * Math.cos(z / 391) - 340 * Math.sin(z / 1074) + 0.000115 * z * z;
  return mix(1862, c + wave, smooth(0, 310, Math.abs(z)));
}
export function marinHeight(x, z) {
  const run = x - marinShore(z);
  const az = z + 83 * noise(x / 223, z / 287);
  const ax = x + 78 * noise(z / 220, x / 192);
  const cutoff = smooth(-12, 185, run);
  const first =
    72 +
    109 * mound(ax, az, 2101, -474, 527, 584) +
    82 * mound(ax, az, 2123, 497, 394, 291) +
    95 * mound(ax, az, 2864, -1390, 512, 971) +
    71 * mound(ax, az, 2312, 1493, 357, 530);
  const savannah =
    63 * ridge(ax / 265, az / 289) + 73 * noise(ax / 535, az / 441) + 36 * noise(ax / 239, az / 197);
  const high =
    142 * mound(x, z, 3352, -1524, 540, 1372) +
    134 * mound(x, z, 3266, 1153, 830, 1493) +
    52 * mound(x, z, 3514, 18, 480, 2403);
  const cliff = ridge(x / 163, z / 183) * 53 + noise(x / 65, z / 59) * 10;
  let y = first + savannah + high + cliff * 0.51;
  y *= 0.18 + 0.52 * smooth(0, 814, run);
  y += smooth(-66, 88, run) * (32 + cliff * 0.42);
  y *= 0.85 - 0.29 * smooth(0, 960, az);
  y = mix(-39, y, cutoff * 0.47 + 0.53 * smooth(-19, 64, run));
  const footing = smooth(293, 0, Math.abs(z)) * smooth(-57, -18, x - END) * smooth(338, 60, x - END);
  // The cut in the hillside starts immediately behind the northern
  // portal. At the edges of the road, natural slopes flank the entrance.
  const edge = smooth(11, 25, Math.abs(z));
  const cap =
    smooth(2017 - edge * 27, 2030 - edge * 24, x) * smooth(2180, 2060, x) * smooth(137, 16, Math.abs(z));
  return (
    mix(y, 74 + 0.41 * (x - END) + noise(x / 189, z / 178) * 8, footing) +
    cap * (17.6 + noise(x / 19, z / 14) * 3.2)
  );
}

export function marin(stage, road, ground) {
  const at = throughGate(road);
  // Sample more densely through the portal and near the waterline.
  const lateral = [-39, -26, -20, -16, -12, -9, -6, -3, 0, 2, 6, 9, 12, 16, 19, 26, 37];
  const depth = [185, 189, 193, 195, 197, 199, 201, 203, 205, 207, 211, 216, 221];
  for (let i = 0; i <= 220; i++) {
    const u = i / 220 - 0.59;
    lateral.push(u * (3675 + 13900 * Math.abs(u)));
  }
  for (let i = 0; i <= 65; i++) {
    const r = i / 65;
    depth.push(677 * r + 1946 * r * r);
  }
  lateral.sort((a, b) => a - b);
  depth.sort((a, b) => a - b);
  const W = lateral.length,
    H = depth.length,
    p = [],
    uv = [],
    indices = [];
  for (let i = 0; i < W; i++) {
    const z = lateral[i];
    const edge = marinShore(z);
    for (let j = 0; j < H; j++) {
      const x = edge - 41 + depth[j];
      const y = marinHeight(x, z);
      p.push(...at(x, y, z));
      const slope =
        marinHeight(x - 27, z) +
        marinHeight(x + 27, z) +
        marinHeight(x, z - 27) +
        marinHeight(x, z + 27) -
        4 * y;
      const shade = sat(0.81 - 0.011 * slope);
      uv.push(shade, 0.45 + 0.55 * shade);
      if (i && j) {
        const a = i * H + j;
        indices.push(a - H - 1, a - 1, a - H, a - H, a - 1, a);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  const mat = new T.ShaderMaterial({
    uniforms: { ...stage.uniforms, terrainColor: unit(ground.grassMap.value) },
    vertexShader: vertex,
    fragmentShader: fragment,
  });
  const mesh = new T.Mesh(g, mat);
  mesh.name = 'Marin';
  mesh.matrixAutoUpdate = false;
  mesh.layers.set(1);
  mesh.layers.enable(5);
  landStrips(stage, mesh, W, H);
  stage.scene.add(mesh);
  return mesh;
}
