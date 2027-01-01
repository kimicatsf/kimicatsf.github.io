// Light through the roof aperture and side windows. The dimensions
// are from studio/glasshouse.py in body coordinates, after export.
import * as T from '../vendor/engine.mjs';
import { smooth, clamp } from '../core/math.mjs';

const maxSources = 5;
const rows = () => Array.from({ length: maxSources }, () => new T.Vector4());
export function interiorUniforms() {
  return {
    toCabin: { value: new T.Matrix4() },
    incident: { value: rows() },
    lightTint: { value: rows() },
    litWindows: { value: 0 },
  };
}

function sample(data, k, dx, dy, dz, d, reach) {
  const a = data[k + 14];
  const size = 32 << (a >> 6);
  const f = 1 / (Math.abs(dx) + Math.abs(dy) + Math.abs(dz));
  let u = dx * f,
    v = dz * f;
  if (dy > 0) {
    u -= Math.sign(u || 1) * dy * f;
    v -= Math.sign(v || 1) * dy * f;
  }
  const x = clamp((u * 0.5 + 0.5) * size - 0.5, 0, size - 1),
    y = clamp((v * 0.5 + 0.5) * size - 0.5, 0, size - 1);
  const j = 4 * ((32 * data[k + 15] + Math.floor(y)) * 2048 + (a & 63) * 32 + Math.floor(x));
  const w = reach / 255;
  const bias = 0.12 + (d * 1.72) / size;
  const tap = (i) => smooth(d - bias * 2, d + bias * 0.2, data[i] * w);
  const tx = x - Math.floor(x),
    ty = y - Math.floor(y);
  return (1 - ty) * ((1 - tx) * tap(j) + tx * tap(j + 1)) + ty * ((1 - tx) * tap(j + 2) + tx * tap(j + 3));
}

// Rank the lamps at the cabin once per car. Their distances exceed
// the width of the driver by an order of magnitude. Across the cabin
// most of the change comes from the shadow of the roof.
export function incidentAt(uniforms, modelMatrix) {
  const { skyLight, toCabin, incident, lightTint, litWindows, lampBook } = uniforms;
  litWindows.value = 0;
  if (!skyLight?.value.y || !lampBook?.value) return;
  const m = modelMatrix.elements;
  const x = m[12] + m[4] * 1.1,
    y = m[13] + m[5] * 1.1,
    z = m[14] + m[6] * 1.1;
  const i = Math.floor((384 + x) / 8),
    j = Math.floor((384 + z) / 8);
  if (i < 0 || i >= 256 || j < 0 || j >= 256) return;
  const data = lampBook.value.image.data,
    first = 8192 + 16 * (i + j * 256);
  if (!data[first]) return;
  const points = incident.value,
    tints = lightTint.value;
  for (let n = 0; n < 16; n++) {
    const k = data[first + n] * 16;
    if (k === 0) break;
    const dx = x + 384 - (data[k] * 256 + data[k + 1]) / 32;
    const dy = y + 384 - (data[k + 2] * 256 + data[k + 3]) / 32;
    const dz = z + 384 - (data[k + 4] * 256 + data[k + 5]) / 32;
    const reach = data[k + 6] / 4;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 >= reach * reach || d2 < 0.01) continue;
    const d = Math.sqrt(d2),
      u = d2 / (reach * reach);
    const ax = (data[k + 11] * 2) / 255 - 1,
      az = (data[k + 12] * 2) / 255 - 1;
    const ay = -Math.sqrt(Math.max(0, 1 - ax * ax - az * az));
    const edge = (data[k + 13] * 2) / 255 - 1;
    const aim = (ax * dx + ay * dy + az * dz) / d;
    if (aim <= edge) continue;
    const strength = smooth(edge, Math.min(1, edge + 0.546), aim);
    const intensity = (data[k + 7] / 12) * (1 - u * u);
    const visibility = sample(data, k, dx, dy, dz, d, reach);
    const power = ((0.041 + 0.959 * visibility) * intensity * intensity * strength) / (0.664 + d2);
    if (power < 0.002) continue;
    const count = litWindows.value;
    if (count === maxSources && tints[count - 1].w >= power) continue;
    let place = Math.min(count, maxSources - 1);
    while (place > 0 && power > tints[place - 1].w) {
      points[place].copy(points[place - 1]);
      tints[place].copy(tints[place - 1]);
      place--;
    }
    litWindows.value = Math.min(count + 1, maxSources);
    points[place].set(-dx / d, -dy / d, -dz / d, 1 / d);
    tints[place].set(
      (data[k + 8] * power) / 255,
      (data[k + 9] * power) / 255,
      (data[k + 10] * power) / 255,
      power,
    );
  }
  toCabin.value.copy(modelMatrix).invert();
}

export const aperture = /* glsl */ `
#ifdef INNER
uniform vec4 incident[${maxSources}];
uniform vec4 lightTint[${maxSources}];
uniform int litWindows;
uniform mat4 toCabin;
varying vec3 illuminated;
float transmission(vec3 p,vec3 ray){
 float h=max(.061,ray.y);
 vec2 q=p.xz+ray.xz*(max(.0,1.322-p.y)/h);
 vec2 door=abs(q-vec2(0.,.356))-vec2(.589,.495);
 float through=smoothstep(-.084,.053,max(door.x,door.y));
 vec2 seat=p.xz+ray.xz*(max(.0,.877-p.y)/h);
 vec2 cut=abs(seat-vec2(0.,.434))-vec2(.756,1.267);
 float fromBelow=1.-smoothstep(-.045,.126,max(cut.x,cut.y));
 return .049+.83*through*fromBelow;
}
vec3 glazedLight(vec3 wp,vec3 n){
 vec3 total=vec3(0.);
 if(litWindows==0)return total;
 vec3 p=(toCabin*vec4(wp,1.)).xyz;
 for(int i=0;i<${maxSources};i++){
  if(i>=litWindows)break;
  vec3 ray=incident[i].xyz;
  float mask=transmission(p,mat3(toCabin)*ray);
  total+=lightTint[i].rgb*(.036+mask*max(0.,dot(n,ray)));
 }
 return total;
}
#endif
`;
