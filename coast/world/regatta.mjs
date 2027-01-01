import * as T from '../vendor/engine.mjs';
import { G, clamp, hermite, smooth, spline, TAU } from '../core/math.mjs';
import { V } from '../view/stage.mjs';
import { Passage, seaLevel } from './seaway.mjs';
import { lighting } from '../view/light.mjs';

// One race under the bridge and a group off each headland.
// Course offsets are in seconds from the first crossing.
export const courses = [
  {
    speed: 4.26,
    epoch: 114,
    path: [
      [837, -256],
      [978, -228],
      [1092, -266],
      [1112, -358],
      [1062, -547],
      [1005, -824],
      [985, -878],
      [975, -888],
      [965, -890],
      [948, -881],
      [843, -739],
      [754, -546],
      [722, -358],
      [762, -289],
    ],
    starts: [-66, -55, -29, -17, -9, 0, 13, 54, 63, 73, 123, 167, 184, 195, 206, 245],
  },
  {
    speed: 4.12,
    epoch: 82,
    path: [
      [-501, -35],
      [-387, -153],
      [-309, -182],
      [-294, -82],
      [-375, 186],
      [-431, 443],
      [-468, 546],
      [-551, 640],
      [-575, 665],
      [-589, 669],
      [-600, 661],
      [-612, 629],
      [-681, 464],
      [-728, 327],
      [-659, 176],
    ],
    starts: [-52, -31, -20, -8, 0, 11, 42, 95, 111, 137, 185, 212, 227, 237, 247, 276, 345],
  },
  {
    speed: 4.06,
    epoch: 59,
    path: [
      [139, 814],
      [204, 768],
      [243, 759],
      [282, 702],
      [347, 652],
      [418, 653],
      [396, 729],
      [253, 830],
      [173, 887],
      [152, 896],
      [143, 895],
      [135, 885],
      [129, 863],
    ],
    starts: [-39, -14, -6, 4, 14, 32, 53, 83, 113, 121, 139],
  },
];

// Use the same prevailing westerly as the spectators' flags. The look-up
// is elapsed time over a course. That preserves smooth navigation through a
// tack and allows an arbitrary jump in the playback clock.
const wind = 0.28,
  windX = Math.cos(wind),
  windZ = Math.sin(wind);
export function paceOnWater(p, speed) {
  const following = p.fx * windX + p.fz * windZ;
  const irons = smooth(-0.704, -0.979, following);
  const reaching = 1 - Math.abs(following - 0.22);
  return speed * clamp(0.985 - 0.413 * irons + 0.171 * reaching - 1.57 * Math.abs(p.k), 0.51, 1.16);
}
export class Regatta {
  constructor(row) {
    const base = (this.path = new Passage(row));
    const n = Math.ceil(base.period * 2);
    const times = (this.times = new Float64Array(n + 1));
    const step = (this.step = base.period / n);
    const p = {};
    for (let i = 0; i < n; i++) {
      base.at(base.epoch + (i + 0.5) * step, 0, p);
      times[i + 1] = times[i] + (step * base.speed) / paceOnWater(p, base.speed);
    }
    this.period = times[n];
    this.starts = row.starts;
    this.rate = times.map(
      (t, i) =>
        (2 * step) /
        ((times[i + 1] ?? this.period + times[1]) - (times[i - 1] ?? times[n - 1] - this.period)),
    );
    // Sail close to the favoured line through the short turns. Filtering
    // curvature in distance keeps the approach gentle, even at a sharp mark.
    const nodes = Array.from(
      { length: Math.ceil(base.length / 9) },
      (_, i) => (i * base.length) / Math.ceil(base.length / 9),
    );
    const spread = nodes.map((s) => {
      let value = 1;
      for (let j = -15; j <= 15; j++) {
        const distance = 3 * j;
        base.at(base.epoch + (s + distance) / base.speed, 0, p);
        const bend = smooth(0.006, 0.055, Math.abs(p.k));
        value = Math.min(value, 1 - 0.897 * bend * smooth(45, 0, Math.abs(distance)));
      }
      return value;
    });
    this.spread = spline(nodes, spread, base.length);
    this.sample = {};
  }
  at(t, index, pose = {}) {
    const { path, times, period, step } = this;
    const value = (t - this.starts[index] - path.epoch) / period;
    const clock = period * (value - Math.floor(value));
    let a = 0,
      b = times.length - 1;
    while (b > a + 1) {
      const m = (a + b) >> 1;
      if (times[m] > clock) b = m;
      else a = m;
    }
    const span = times[b] - times[a],
      f = (clock - times[a]) / span;
    const x = this.rate[a],
      z = this.rate[b];
    const u = hermite(0, step, x, z, f, span) / step;
    const rate = x + f * ((6 * step) / span - 4 * x - 2 * z + 3 * f * (x + z - (2 * step) / span));
    path.at(path.epoch + (a + u) * step, 0, pose);
    const s = (a + u) * step * path.speed,
      section = this.spread(s, this.sample);
    const wave = (TAU * 3) / path.length,
      phase = wave * s + TAU * 0.673 * index;
    const lane = 6.99 * Math.sin(index * 8.92) + 1.88 * Math.sin(phase);
    const v = lane * section.p,
      side = lane * section.v + 1.88 * wave * Math.cos(phase) * section.p;
    const { fx, fz, k } = pose,
      advance = 1 - k * v;
    const scale = Math.hypot(advance, side);
    pose.x -= v * fz;
    pose.z += v * fx;
    pose.fx = (advance * fx - side * fz) / scale;
    pose.fz = (advance * fz + side * fx) / scale;
    pose.k = k / scale;
    pose.speed = path.speed * rate * scale;
    return pose;
  }
}

const F = V(),
  U = V(),
  R = V();
export function setting(boat, time, eye, matrix, trim) {
  const { x, z, fx, fz, speed } = boat;
  const rho = Math.hypot(x - eye.x, z - eye.z);
  const direction =
    wind + 0.062 * Math.cos(0.53 * time - 0.021 * x) + 0.083 * Math.sin(0.371 * time - 0.013 * z);
  const wx = 8.47 * Math.cos(direction),
    wz = 8.47 * Math.sin(direction);
  const cross = fx * wz - fz * wx,
    ahead = wx * fx + wz * fz - speed;
  const apparent = Math.atan2(Math.abs(cross), -ahead);
  const pressure = smooth(0.253, 0.609, apparent);
  const tack = cross / Math.sqrt(cross * cross + 1.88);
  const sheet = clamp(0.554 * apparent - 0.165, 0.089, 1.374) * tack;
  const reach = smooth(-1.86, 0.67, ahead);
  trim.set(sheet, reach, tack, pressure);
  const h = seaLevel(x, z, time, rho),
    pitch =
      (seaLevel(x + fx * 4.26, z + fz * 4.26, time, rho) -
        seaLevel(x - fx * 4.26, z - fz * 4.26, time, rho)) /
      8.52;
  const slope =
    (seaLevel(x - fz * 1.36, z + fx * 1.36, time, rho) - seaLevel(x + fz * 1.36, z - fx * 1.36, time, rho)) /
    2.72;
  const g = (speed * speed * boat.k) / G;
  const bank = -cross * 0.029 * pressure + 0.61 * slope + 0.366 * g;
  F.set(fx, pitch, fz).normalize();
  R.set(-fz, bank, fx);
  U.crossVectors(R, F).normalize();
  R.crossVectors(F, U);
  return matrix.makeBasis(F, U, R).setPosition(x, h * 0.652, z);
}

const vertex = /*glsl*/ `
attribute vec4 axisAO;
attribute vec4 finish;
attribute vec4 surface;
attribute vec4 trim;
attribute vec4 colours;
uniform float clockSeconds;
varying vec3 wp;
varying vec3 n;
varying vec4 pigment;
varying vec3 textile;
vec3 pose(vec2 uv,float kind){
 float u=uv.x,v=uv.y;
 float t=clockSeconds;
 float bend=sin(u*3.14159);
 float flutter=(.034+.177*(1.-trim.w))*sin(7.4*t-12.77*u-19.*v+colours.w*.64);
 float curve=trim.z*(trim.w+.07*sin(2.87*t-2.74*v+colours.w));
 if(kind<1.5){
   float twist=trim.x*(1.+.113*v);
   float length=(4.45+.49*sin(2.832*v))*max(.001,1.-v);
   vec2 mast=vec2(1.058-.165*v,0.);
   vec2 arm=length*vec2(-cos(twist),sin(twist));
   vec2 crosswind=vec2(sin(twist),cos(twist));
   vec2 point=mast+u*arm+crosswind*(length*.125*bend*curve+flutter*u*(1.-v)*v);
   return vec3(point.x,2.423+12.65*v+.153*u*(1.-v),point.y);
 }
 float reach=trim.y;
 float g=1.-v;
 float girth=sin(3.14159*v);
 // The bigger, rounded sail runs from the bowsprit toward a sheet
 // aft and to leeward. The smaller working jib sheets inside the stays.
 vec2 head=vec2(.924,0.);
 vec2 tack=vec2(5.17+1.44*reach,0.);
 float full=reach*girth;
 vec2 luff=mix(tack,head,v);
 luff.x+=full*(1.95+.19*flutter);
 luff.y+=full*trim.z*2.19;
 vec2 clew=mix(vec2(-.18-.411*reach,1.005*trim.z+3.958*reach*trim.z),head,v);
 clew+=vec2(-.817,2.302*curve)*full;
 vec2 point=mix(luff,clew,u);
 point+=vec2(.75*reach*trim.w,curve*(1.058+reach*2.27))*bend*(g*.682+girth*.617);
 point.y+=flutter*bend*g;
 float h=1.183+v*12.823+(.485+1.175*reach)*u*g;
 return vec3(point.x,h,point.y);
}
void main(){
 float kind=floor(surface.x*255.+.51);
 mat4 model=instanceMatrix;
 vec3 p=position;
 vec3 normal1=axisAO.xyz*2.-1.;
 vec3 c=finish.xyz;
 if(kind>=1.&&kind<2.5){
    p=pose(uv,kind);
    vec3 d=pose(uv+vec2(.002,0.),kind)-pose(uv-vec2(.002,0.),kind);
    vec3 e=pose(uv+vec2(0.,.002),kind)-pose(uv-vec2(0.,.002),kind);
    normal1=cross(d,e);
    normal1*=inversesqrt(max(1.e-20,dot(normal1,normal1)));
    if(kind>1.5)c=mix(vec3(.958,.928,.838),colours.rgb,trim.y);
 }else if(kind==3.){
   vec2 v=vec2(p.x-1.058,p.z);
   mat2 turn=mat2(cos(trim.x),-sin(trim.x),sin(trim.x),cos(trim.x));
   p.xz=vec2(1.058,0.)+turn*v;
   normal1.xz=turn*normal1.xz;
 }else if(kind==4.){
   c=colours.rgb*.82;
 }
 pigment=vec4(c,axisAO.w);
 textile=vec3(uv,kind);
 wp=(model*vec4(p,1.)).xyz;
 n=mat3(model)*normal1;
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}
`;

const fragment = /*glsl*/ `
${lighting}
uniform highp sampler2DArray paper;
varying vec3 wp;
varying vec3 n;
varying vec4 pigment;
varying vec3 textile;
void main(){
 if(lightPass>2.5&&wp.y<0.)discard;
 vec3 axis=normalize(n)*(gl_FrontFacing?1.:-1.);
 vec3 base=pigment.rgb;
 vec2 uv=textile.xy;
 float cloth=textile.z;
 float lit=visibility(wp,axis);
 vec3 c;
 if(cloth>.5&&cloth<2.5){
   vec2 footprint=fwidth(uv);
   float detail=1.-smoothstep(.015,.088,footprint.y);
   float g=mod(uv.y*7.+uv.x*.51*(1.-uv.y),1.);
   float join=1.-smoothstep(.009,.073,abs(g-.5));
   float edge=1.-smoothstep(.002,.029,min(min(uv.x,1.-uv.x),uv.y));
   if(cloth>1.5){
     float crossband=uv.y+uv.x*.223;
     base=mix(base,vec3(1.),.41*smoothstep(.527,.544,crossband)*(1.-smoothstep(.626,.653,crossband)));
     base*=1.-.28*edge;
   }else{
     float tape=1.-smoothstep(.011,.039,abs(g-.5));
     join+=tape*smoothstep(.41,.961,uv.x);
     // The class flag is screen printed on the cloth. It follows the roach
     // of the main, so the graphic keeps its aspect as the head narrows.
     float chord=(4.45+.49*sin(2.832*uv.y))*(1.-uv.y);
     vec2 mark=vec2((uv.x-.476)*chord/1.328,(uv.y-.641)*13.525)+.5;
     vec2 border=abs(mark-.5);
     float ink=(1.-smoothstep(.42,.5,max(border.x,border.y)))*
        texture(paper,vec3(mark,15.)).r;
     base=mix(base,vec3(.078,.218,.23),detail*ink);
     base*=1.-.43*edge;
   }
   base*=1.-.256*detail*join;
   float back=max(0.,dot(-axis,sun));
   c=diffuse(base*base,.96,axis,lit)+base*sunColor*lit*(.066+.518*back);
 }else{
   c=diffuse(base*base,pigment.a,axis,lit);
   vec3 v=normalize(cameraPosition-wp);
   c+=min(vec3(1.6),ggx(vec3(.041),.36,axis,v)*sunColor*max(0.,dot(axis,sun))*lit);
 }
 gl_FragColor=vec4(atmosphere(c,wp),0.);
}
`;

const clothDyes = [
  [245, 229, 198],
  [232, 92, 75],
  [251, 181, 62],
  [251, 244, 221],
  [76, 154, 165],
  [229, 136, 165],
  [177, 226, 217],
  [50, 103, 149],
  [237, 225, 196],
  [240, 239, 225],
];
// One shared set of poses for both detail levels, in the main eye, mirrors
// and the reflected view of the bay. Luff and leech follow the same wind.
const byStage = new WeakMap();
export function entries(stage) {
  let set = byStage.get(stage);
  if (set) return set;
  const models = courses.map((r) => new Regatta(r));
  set = models.flatMap((lane, j) =>
    lane.starts.map((_, i) => ({
      lane,
      i,
      matrix: new T.Matrix4(),
      trim: new T.Vector4(),
      pose: {},
      dye: new T.Vector4(...clothDyes[(i + 3 * j) % clothDyes.length].map((c) => c / 255), i + 5 * j),
    })),
  );
  stage.prepare.push((_, t) => {
    for (const item of set) {
      const p = item.lane.at(t, item.i, item.pose);
      item.range = Math.hypot(p.x - stage.origin.x, p.z - stage.origin.z);
      if (item.range < 1820) setting(p, t, stage.origin, item.matrix, item.trim);
    }
  });
  byStage.set(stage, set);
  return set;
}
export function yacht(stage, g, { origin, detail }, uniforms) {
  const boats = entries(stage);
  g.translate(-origin[0], -origin[1], -origin[2]);
  const shader = new T.ShaderMaterial({
    uniforms,
    vertexShader: vertex,
    fragmentShader: fragment,
    side: T.DoubleSide,
  });
  const mesh = new T.InstancedMesh(g, shader, boats.length);
  const attr = () =>
    new T.InstancedBufferAttribute(new Float32Array(boats.length * 4), 4).setUsage(T.DynamicDrawUsage);
  const trim = attr(),
    colours = attr();
  g.setAttribute('trim', trim);
  g.setAttribute('colours', colours);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  stage.prepare.push(() => {
    mesh.count = 0;
    const near = stage.quality === 'ultra' ? 463 : stage.quality === 'sport' ? 332 : 231;
    for (const item of boats) {
      if (item.range >= (stage.quality === 'lite' ? 918 : 1820) || detail !== item.range < near) continue;
      const k = mesh.count++;
      mesh.setMatrixAt(k, item.matrix);
      item.trim.toArray(trim.array, k * 4);
      item.dye.toArray(colours.array, k * 4);
    }
    mesh.visible = mesh.count > 0;
    if (mesh.visible) {
      trim.needsUpdate = colours.needsUpdate = mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  });
  return mesh;
}

// A short bow wave and pale disturbed water under the transom. These
// displacement hulls do not make the driven prop wash of the two ferries.
// At most one local fleet is close enough to resolve foam from the road.
export const breeze = /*glsl*/ `
uniform int sloopCount;
uniform vec4 waterlines[17];
uniform vec2 draft[17];
void trimWake(vec2 p,float range,vec3 detail,inout vec2 water,inout vec3 trail){
 if(range>299.||sloopCount==0)return;
 for(int i=0;i<sloopCount;i++){
   vec4 line=waterlines[i];
   vec2 d=p-line.xy;
   if(dot(d,d)>1180.)continue;
   vec2 f=line.zw,s=vec2(-f.y,f.x);
   float x=5.13-dot(d,f);
   float a=dot(d,s);
   a-=draft[i].x*.5*pow(max(0.,x-5.),2.);
   float y=abs(a);
   if(x<-.51||y>.36*x+3.)continue;
   float fuzz=dot(detail,vec3(.53,.47,.36));
   float v=draft[i].y*smoothstep(-.48,1.36,x)*(1.-smoothstep(12.,32.,x));
   float ridge=y-.355*x-(.86+.06*x)*fuzz;
   float bow=exp(-abs(ridge)*1.59);
   float stern=exp(-abs(ridge+3.35)*1.62)*smoothstep(10.,14.8,x);
   float fan=(1.-smoothstep(.64,2.68,y+.93*fuzz))*smoothstep(9.,13.,x);
   float ripples=bow+.36*stern;
   water+=v*(ripples*(.084*s*sign(a)*sin(ridge*3.77)-.043*f)+fan*.095*detail.xy);
   float churn=v*(.92*bow+.26*stern+.27*fan);
   float hull=smoothstep(.07,1.52,x)*(1.-smoothstep(8.91,12.81,x))*(1.-smoothstep(1.19,2.76,y));
   trail+=vec3(churn*clamp(.74+2.38*fuzz,.056,1.5),churn*.78,hull*.85);
 }
}
`;
export function wash(stage) {
  const rigs = entries(stage);
  const waterlines = { value: new Float32Array(4 * 17) },
    draft = { value: new Float32Array(2 * 17) },
    sloopCount = { value: 0 };
  stage.prepare.push(() => {
    let n = 0;
    if (stage.quality !== 'lite') {
      for (const item of rigs) {
        if (item.range >= 264) continue;
        const { x, z, fx, fz, k, speed } = item.pose;
        waterlines.value[n * 4] = x;
        waterlines.value[n * 4 + 1] = z;
        waterlines.value[n * 4 + 2] = fx;
        waterlines.value[n * 4 + 3] = fz;
        draft.value[n * 2] = k;
        draft.value[n * 2 + 1] = smooth(1.58, 4.51, speed) * smooth(264, 137, item.range);
        if (++n === 17) break;
      }
    }
    sloopCount.value = n;
  });
  return { sloopCount, waterlines, draft };
}
