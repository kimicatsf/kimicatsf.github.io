// Four colours of crimped foil share the crinkle ball in the brand kit.
// Long folds, short cross-creases and torn ends catch different parts
// of the same window as it spins. No external environment map required.
import * as T from '../vendor/engine.mjs';
import { randomStream, TAU } from '../core/math.mjs';
import { TOY } from './pose.mjs';
import { daylight } from './daylight.mjs';

export function folds() {
  const random = randomStream(7777);
  const p = [],
    q = [];
  function tri(a, b, c, ink, value) {
    p.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) q.push(ink, value);
  }
  function strip(ink, axis, arc, width, rot, radius, rows, cols) {
    const prev = [];
    const start = random() * TAU;
    const slope = random() * 1.267;
    const matrix = new T.Matrix4().makeRotationFromEuler(new T.Euler(...axis));
    const point = new T.Vector3();
    let fold = 0;
    for (let y = 0; y <= rows; y++) {
      const t = y / rows;
      const theta = arc * (t - 0.5) + rot;
      const size = width * (0.874 + 0.235 * random());
      const rid = radius + fold + (random() - 0.5) * 0.052;
      let before, last;
      for (let x = 0; x <= cols; x++) {
        const rim = x === 0 || x === cols;
        const a = (x / cols - 0.5) * size + (random() - 0.5) * 0.092 + 0.082 * Math.cos(7.21 * t + start);
        const b = theta + 0.142 * a + Math.sin(3.763 * t + slope) * a * 0.12 + 0.119 * (random() - 0.5);
        const r = rid + (random() - 0.523) * 0.077 + (rim ? 0.031 : 0);
        point.set(Math.sin(a), Math.cos(a) * Math.sin(b), Math.cos(a) * Math.cos(b)).applyMatrix4(matrix);
        const at = point.multiplyScalar(r * TOY.radius).toArray();
        if (y && x) {
          const value = 0.86 + 0.14 * random();
          if (random() > 0.5) {
            tri(last, prev[x], before, ink, value);
            tri(prev[x], at, before, ink, value);
          } else {
            tri(last, prev[x], at, ink, value);
            tri(last, at, before, ink, value);
          }
        }
        last = prev[x];
        prev[x] = before = at;
      }
      fold = fold > 0.018 ? -0.083 * random() : 0.071 * random();
    }
  }
  strip(0, [0, 0, 0], TAU + 0.364, 3.22, 0, 0.744, 21, 12);
  strip(1, [0, 0.28, 1.08], TAU + 0.212, 1.68, 0.23, 0.824, 26, 7);
  strip(2, [0, 0.64, -1.61], TAU + 0.253, 0.94, -0.74, 0.861, 31, 5);
  strip(0, [0, 0.51, 0.213], TAU + 0.18, 1.41, -0.12, 0.837, 32, 6);
  strip(1, [0, -0.646, -0.194], 4.877, 1.12, -0.07, 0.927, 19, 5);
  strip(2, [0, 0.049, 1.146], 3.4, 0.756, -0.933, 0.948, 14, 4);
  strip(0, [0, 0.187, -0.619], 2.836, 1.17, 0.14, 0.967, 13, 5);
  strip(3, [0, 0.601, -0.576], 2.13, 0.183, 0.43, 0.913, 12, 2);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(q, 2));
  geometry.computeVertexNormals();
  return geometry;
}

const vertexShader = /*glsl*/ `
varying vec3 P,N,U;
varying vec2 t;
varying float radius;
void main(){
 P=(modelMatrix*vec4(position,1.)).xyz;
 N=normalize(mat3(modelMatrix)*normal);
 t=uv;U=position;
 radius=length(position)/19.;
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}
`;
const fragmentShader = /*glsl*/ `
${daylight}
varying vec3 P,N,U;
varying vec2 t;
varying float radius;
vec3 room(vec3 r) {
 float high=smoothstep(.102,.359,r.y);
 float strip=1.-smoothstep(.054,.106,abs(r.y-.571));
 float aperture=smoothstep(.24,.572,-r.x)*(1.-smoothstep(.91,.96,abs(r.y)));
 float bar=1.-smoothstep(.026,.082,abs(r.z-.261));
 vec3 c=mix(vec3(.049,.031,.028),vec3(.119,.163,.207),high);
 c+=vec3(.822,.672,.526)*aperture*(1.-.929*bar);
 c+=vec3(1.,.94,.86)*strip;
 c+=vec3(.234,.476,.427)*smoothstep(.12,.93,-r.y);
 c+=vec3(.299,.295,.213)*(1.-smoothstep(.0,.1,abs(r.z+.271)));
 return c;
}
void main(){
 vec3 v=normalize(cameraPosition-P);
 vec3 n=normalize(gl_FrontFacing?N:-N);
 vec3 p=U*2.27;
 vec3 ridges=sin(p+1.31*p.zxy+.93*sin(p.yzx));
 float fade=1.-smoothstep(.43,2.,length(fwidth(U)));
 vec3 rough=normalize(n+(.074*ridges+.028*sin(3.*U.yzx))*fade);
 vec3 r=reflect(-v,rough);
 vec3 ink=t.x<.5?vec3(.331,.813,.689):t.x<1.5?vec3(.981,.417,.526):
    t.x<2.5?vec3(.949,.603,.166):vec3(.922,.904,.817);
 vec3 albedo=ink*ink;
 float ao=.256+.744*smoothstep(.743,.973,radius);
 float light=fromWindow(P,n);
 float f=.041+.959*pow(1.-max(0.,dot(n,v)),4.);
 vec3 highlight=room(r);
 vec3 c=albedo*lightAt(n,light)*.45;
 c+=highlight*mix(albedo,vec3(1.),f+.073)*.917;
 c+=light*vec3(1.,.928,.63)*pow(max(0.,dot(window,r)),21.)*.76;
 c*=ao*t.y;
 c+=vec3(.037,.061,.059)*smoothstep(.86,.98,ridges.y)*fade;
 gl_FragColor=vec4(sqrt(c),1.);
}
`;

export function crinkle() {
  const material = new T.ShaderMaterial({ vertexShader, fragmentShader, side: T.DoubleSide });
  const ball = new T.Mesh(folds(), material);
  ball.position.set(TOY.x, TOY.y, TOY.z);
  return ball;
}
