// Two populations. Falling drops are advected through a volume fixed
// in world space. The coarser beads in the wheel jets inherit the tire
// frame at ejection. All positions are functions of the *race* clock.
import * as T from '../vendor/engine.mjs';
import { PORTALS } from '../core/bore.mjs';
import { FULL, OPEN, THROUGH } from '../core/canopy.mjs';
import { randomStream } from '../core/math.mjs';
import { eachView, Stream } from './instances.mjs';
import { unit } from './stage.mjs';

const common = /*glsl*/ `
uniform vec3 sun;
uniform vec3 sunColor;
uniform vec3 skyFill;
uniform vec3 skyLight;
uniform float clockSeconds;
uniform mat4 previous;
uniform vec4 sensor;
uniform float cabin;
attribute vec4 seed;
varying vec4 lobe;
varying vec2 strip;
void cull(){
  lobe=vec4(0.);
  strip=vec2(0.);
  gl_Position=vec4(-2.,-2.,0.,1.);
}
void expose(vec3 p,vec3 velocity,vec3 hue,float intensity,float radius){
  vec4 eye=viewMatrix*vec4(p,1.);
  if(eye.z>-.25){cull();return;}
  vec4 now=projectionMatrix*eye;
  if(any(greaterThan(abs(now.xy),vec2(1.18*now.w)))){cull();return;}
  // A change of camera, a parked view and a single still exposure
  // have no valid velocity history. They can still see falling rain.
  vec4 then=previous*vec4(p-velocity*sensor.z,1.);
  vec2 swept=(now.xy/now.w-then.xy/max(.13,then.w))*sensor.xy*sensor.w;
  float lengthPx=max(.017,length(swept));
  vec2 along=lengthPx>.02?swept/lengthPx:vec2(0.,1.);
  vec2 across=vec2(-along.y,along.x);
  float width=radius*sensor.y*projectionMatrix[1].y/now.w;
  float blur=clamp(width,.784,3.75);
  float trail=min(sensor.y*.126,lengthPx);
  vec2 shift=along*(position.x*(trail+blur*2.)-.5*trail)+across*(position.y*2.*blur);
  now.xy+=shift*(now.w/sensor.xy);
  gl_Position=now;
  vec3 sight=normalize(p-cameraPosition);
  float aligned=max(0.,dot(sight,sun));
  vec3 light=.756*skyFill+sunColor*(.14+1.046*pow(aligned,6.));
  light+=skyLight.y*vec3(.308,.331,.434);
  float k=clamp(width/blur,.084,1.);
  float spread=1./sqrt(1.+.083*trail);
  lobe=vec4(hue*light,intensity*k*spread);
  strip=uv;
}
`;

const rain = /*glsl*/ `
uniform vec4 gate;
uniform vec4 mouths[2];
uniform vec3 portal;
${common}
// Suppress rain inside the tunnel, including shots looking from
// outdoors into the shade. The first drops beyond the exit remain.
float exposure(vec3 p){
 vec2 loc=p.xz-portal.xy;
 if(dot(loc,loc)<14500. && p.y<43.){
   vec2 a=vec2(dot(p.xz-mouths[0].xy,mouths[0].zw),
               dot(mouths[1].xy-p.xz,mouths[1].zw));
   float margin=min(a.x,a.y);
   float lat=abs(dot(loc,vec2(-portal.z,1.)));
   if(margin>0. && lat<24.)return 0.;
   if(lat<24.)return 1.-smoothstep(-1.4,0.,margin);
 }
 vec2 delta=p.xz-gate.xy;
 float offset=abs(dot(delta,vec2(-gate.w,gate.z)));
 if(p.y<54. && abs(dot(delta,gate.zw))<168.)
   return mix(${THROUGH},1.,smoothstep(${FULL}.,${OPEN}.,offset));
 return 1.;
}
void main(){
  // A seeded lattice of moving drops. Recycle outside a sphere so
  // crossing a wrap plane can never produce a visible line.
  int slab=gl_InstanceID%5;
  float extent=slab<2?8.7:slab<4?21.8:50.;
  float fall=5.98+2.37*seed.w;
  vec3 wind=vec3(3.71+1.092*seed.z,-fall,1.271-.521*seed.y);
  vec3 offset=(seed.xyz-.5)*(2.*extent)+wind*clockSeconds-cameraPosition;
  offset=mod(offset+extent,2.*extent)-extent;
  float r2=dot(offset,offset);
  if(r2>=extent*extent){cull();return;}
  float distanceToCamera=sqrt(r2);
  float start=slab<2?mix(.821,1.84,cabin):slab<4?5.684:14.66;
  if(distanceToCamera<start){cull();return;}
  vec3 p=cameraPosition+offset;
  float live=smoothstep(start,start*1.46,distanceToCamera)*(1.-smoothstep(.672*extent,extent,distanceToCamera));
  live*=exposure(p);
  if(live<.001){cull();return;}
  float intensity=live*(.51+.49*seed.w)*(.924-.307*cabin);
  // Concentrate sparkle in the cones from the front lamps.
  float nearRoad=1.-smoothstep(-1.,2.81,offset.y);
  float glow=1.+nearRoad*skyLight.y*.64;
  float width=(.00097+.00143*seed.w)*(slab<2?1.:slab<4?1.77:2.91);
  expose(p,wind,vec3(.884,.94,1.)*glow,intensity,width);
}
`;

// The narrow, lower part of a tire wake. A group of ballistic
// droplets leaves the trailing tread with linear air resistance.
// Estimate the ground over this short flight using the contact plane.
const jet = /*glsl*/ `
${common}
attribute vec4 launch;
attribute vec4 forward;
attribute vec4 outward;
attribute vec4 detail;
void main(){
 float age=launch.w-seed.x*.03333;
 if(age<0.){cull();return;}
 vec3 axis=normalize(forward.xyz);
 vec3 side=normalize(outward.xyz);
 vec3 up=cross(side,axis);
 up*=sign(up.y);
 float kick=detail.x;
 float strength=clamp(abs(kick)/32.,.03,1.58);
 float rate=fract(dot(seed.xyz,vec3(1.71,8.13,7.21))+detail.w);
 float fan=(.113+seed.y*seed.y*.729)*strength;
 float u=forward.w*(.144+.398*rate)-clamp(kick-forward.w,-14.,16.)*(.37+.48*seed.z);
 float v=outward.w*.71+strength*(1.38+seed.z*6.2);
 float rise=.276+min(6.17,(.746+3.93*seed.w*seed.z)*strength);
 vec3 velocity=axis*u+side*v+up*rise;
 float k=2.37+5.61*seed.y;
 float a=exp(-age*k),b=(1.-a)/k;
 float vertical=9.80665*(age-b)/k;
 vec3 p=launch.xyz+velocity*b-vec3(0.,vertical,0.)+side*(.148*rate-.074);
 float above=dot(p-launch.xyz,up)+.102;
 if(above<.0){cull();return;}
 vec3 speed=velocity*a-vec3(0.,9.80665*b,0.);
 float alpha=detail.y*smoothstep(0.,.057,above)*(1.-smoothstep(.065,.374,age));
 if(alpha<.009){cull();return;}
 vec3 tone=mix(vec3(.957,.983,1.),vec3(.63,.417,.283),max(0.,-detail.z));
 tone+=vec3(.913,.009,.003)*max(0.,detail.z)*(1.24-.9*seed.y);
 expose(p,speed,tone,alpha*(.491+.411*rate),.00257+.0049*fan);
}
`;

function beads() {
  const n = 41;
  const g = new T.BufferGeometry();
  const quad = new T.PlaneGeometry();
  const seeds = noise(n);
  const seed = new Float32Array(n * 16);
  for (const name of ['position', 'uv']) {
    const src = quad.getAttribute(name);
    const a = new Float32Array(n * src.array.length);
    for (let j = 0; j < n; j++) a.set(src.array, j * src.array.length);
    g.setAttribute(name, new T.BufferAttribute(a, src.itemSize));
  }
  const idx = [];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < 4; i++) seed.set(seeds.subarray(j * 4, j * 4 + 4), j * 16 + i * 4);
    for (const v of quad.index.array) idx.push(j * 4 + v);
  }
  g.setAttribute('seed', new T.BufferAttribute(seed, 4));
  g.setIndex(idx);
  return g;
}

const fragment = /*glsl*/ `
varying vec4 lobe;
varying vec2 strip;
void main(){
  vec2 q=abs(2.*strip-1.);
  float w=1.-q.y*q.y;
  float taper=1.-smoothstep(.538,1.,q.x);
  float alpha=min(.819,lobe.w*w*w*taper);
  gl_FragColor=vec4(lobe.rgb,alpha);
}
`;
function noise(count) {
  const rng = randomStream(704410);
  const a = new Float32Array(count * 4);
  for (let i = 0; i < a.length; i++) a[i] = rng();
  return a;
}
function material(uniforms, vertexShader) {
  return new T.ShaderMaterial({
    vertexShader,
    fragmentShader: fragment,
    uniforms,
    depthWrite: false,
    transparent: true,
    blending: T.CustomBlending,
    blendSrc: T.SrcAlphaFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneFactor,
  });
}
const maxDrops = 26700;
export class Downpour {
  constructor(stage, road, eddies) {
    this.eddies = eddies;
    this.stage = stage;
    const mouths = PORTALS.map((s) => {
      const f = road.frame(s);
      return new T.Vector4(f.x, f.z, f.fx, f.fz);
    });
    const [a, b] = mouths;
    const portal = new T.Vector3(0.5 * (a.x + b.x), 0.5 * (a.y + b.y), (b.y - a.y) / (b.x - a.x));
    const u = (this.u = {
      ...stage.uniforms,
      mouths: unit(mouths),
      portal: unit(portal),
      sensor: unit(new T.Vector4()),
      cabin: unit(0),
      previous: unit(new T.Matrix4()),
    });
    this.prior = new T.Matrix4();
    this.last = -100;
    const g = new T.InstancedBufferGeometry();
    const quad = new T.PlaneGeometry();
    g.setIndex(quad.index);
    g.setAttribute('position', quad.getAttribute('position'));
    g.setAttribute('uv', quad.getAttribute('uv'));
    g.setAttribute('seed', new T.InstancedBufferAttribute(noise(maxDrops), 4));
    const mesh = (this.mesh = new T.Mesh(g, material(u, rain)));
    mesh.name = 'Passing shower';
    mesh.layers.set(1);
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.renderOrder = 8;
    mesh.visible = false;
    stage.scene.add(mesh);
    const sheet = (this.fans = new Stream(
      stage,
      'Tire wake',
      beads(),
      material(u, jet),
      null,
      410,
      ['launch', 'forward', 'outward', 'detail'],
      false,
    ));
    sheet.mesh.renderOrder = 7;
    eachView(stage, (view) => {
      mesh.visible = !!stage.shower && view.main;
      sheet.mesh.visible = false;
      if (!mesh.visible) return;
      this.spray(view);
      g.instanceCount = stage.quality === 'lite' ? 7140 : stage.quality === 'sport' ? 15990 : maxDrops;
    });
    stage.prepare.push(() => this.prepare());
  }
  spray(view) {
    const { fans, eddies } = this;
    const now = this.time;
    const at = view.camera.position;
    const far = 42 * view.detail;
    // The rolling list includes newborn drops before their optically
    // thick suspended mist has developed. Evict jets on a strict age cap.
    for (let j = 0; j < eddies.length; j++) {
      const e = eddies.list[(eddies.start + j) % eddies.capacity];
      const dt = now - e.start;
      if (!e.water || dt < 0 || dt > 0.41) continue;
      const r2 = (at.x - e.x) ** 2 + (at.y - e.y) ** 2 + (at.z - e.z) ** 2;
      if (r2 > far * far || !view.sees(e.x, e.y, e.z, 5)) continue;
      const k = fans.count++ * 4;
      fans.launch[k] = e.x;
      fans.launch[k + 1] = e.y;
      fans.launch[k + 2] = e.z;
      fans.launch[k + 3] = dt;
      fans.forward[k] = e.fx;
      fans.forward[k + 1] = e.fy;
      fans.forward[k + 2] = e.fz;
      fans.forward[k + 3] = e.forward;
      fans.outward[k] = e.rx;
      fans.outward[k + 1] = e.ry;
      fans.outward[k + 2] = e.rz;
      fans.outward[k + 3] = e.lateral;
      fans.detail[k] = e.kick;
      fans.detail[k + 1] = Math.min(1.31, e.flow * e.rear * (1 - r2 / (far * far)));
      fans.detail[k + 2] = e.mud > 0.16 ? -e.mud : e.red;
      fans.detail[k + 3] = e.angle;
    }
    fans.flush(false);
  }
  prepare() {
    const { stage, u } = this;
    if (!stage.shower) {
      this.last = -100;
      return;
    }
    const { film, camera } = stage;
    const now = u.clockSeconds.value;
    const dt = now - this.last;
    this.last = now;
    const valid = !film.cut && !film.plate && dt > 0.0001 && dt < 0.079;
    if (valid) u.previous.value.copy(this.prior);
    this.prior.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (!valid) u.previous.value.copy(this.prior);
    const elapsed = valid ? dt : 1 / 60;
    const shutter = film.plate ? 0.00028 : this.shot?.reduced ? 0.0028 : 0.0076;
    u.sensor.value.set(0.5 * film.frame.width, 0.5 * film.frame.height, elapsed, shutter / elapsed);
    u.cabin.value = this.shot?.cockpit ? 1 : 0;
  }
}
