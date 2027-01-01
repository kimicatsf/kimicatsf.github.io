// The lamps share a shadow atlas, with independent sources to either
// side of the nose. A right or left lamp can fail independently.
// Model coordinates are the centres of the two pairs of front-wing lamps.
import * as T from '../vendor/engine.mjs';
import { JIG } from '../core/cell.mjs';
import { METRICS as CAR } from '../core/rig.mjs';

export const projector = {
  forward: JIG.headlamp[1],
  half: JIG.headlamp[0],
  elevation: JIG.headlamp[2] - CAR.sprungHeight,
  near: 0.27,
  far: 104,
  horizontal: 0.765,
  vertical: 0.36,
  offset: 0.5,
  layer: 11,
};
const L = projector;
const optic = new T.Vector3(),
  right = new T.Vector3(),
  target = new T.Vector3();

// The frustum is shifted down, with the optical axis three quarters of
// the way up the image. Keep all the resolution on the road and signs.
export function projectorCamera() {
  const cam = new T.PerspectiveCamera(
    (360 * Math.atan(L.vertical)) / Math.PI,
    L.horizontal / L.vertical,
    L.near,
    L.far,
  );
  cam.projectionMatrix.elements[9] = -L.offset;
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  cam.layers.set(L.layer);
  return cam;
}

export function aimProjector(cam, pose, beam, up, side) {
  optic.set(pose.z, beam.y, pose.w);
  cam.up.copy(up);
  right.crossVectors(optic, cam.up);
  cam.position
    .set(pose.x, beam.x, pose.y)
    .addScaledVector(optic, L.forward)
    .addScaledVector(up, L.elevation)
    .addScaledVector(right, L.half * side);
  cam.lookAt(target.copy(cam.position).add(optic));
  cam.updateMatrixWorld();
  return cam;
}

export class Headlights {
  constructor(stage) {
    const depth = new T.DepthTexture(4, 4, T.UnsignedIntType);
    depth.compareFunction = T.LessEqualCompare;
    depth.magFilter = depth.minFilter = T.LinearFilter;
    this.atlas = new T.WebGLRenderTarget(4, 4, { depthTexture: depth, format: T.RedFormat });
    this.stage = stage;
    this.camera = projectorCamera();
    const u = stage.uniforms;
    u.lampAtlas = { value: depth };
    u.lampUp = { value: Array.from({ length: 8 }, () => new T.Vector4(0, 1, 0, 0)) };
    stage.auxiliary.push(() => this.draw());
  }
  draw() {
    const { stage, camera, atlas } = this;
    const { renderer, scene, origin, quality, uniforms: u } = stage;
    const on = u.skyLight.value.y > 0.5;
    if (!on && this.ready) return;
    const w = !on ? 1 : quality === 'ultra' ? 384 : quality === 'sport' ? 288 : 160;
    const h = Math.ceil(w / 2);
    atlas.setSize(w * 4, h * 4);
    renderer.setRenderTarget(atlas);
    renderer.clear();
    this.ready = true;
    if (!on) return;
    const prev = renderer.autoClear;
    renderer.autoClear = false;
    scene.overrideMaterial = stage.depthMat;
    this.drawn = 0;
    try {
      for (let i = 0; i < u.bodies.value; i++) {
        const pose = u.footprint.value[i],
          beam = u.beams.value[i],
          up = u.lampUp.value[i];
        const range = Math.hypot(pose.x - origin.x, pose.y - origin.z);
        const limit = quality === 'lite' ? 47 : quality === 'sport' ? 124 : 201;
        up.w = 1 - Math.min(1, Math.max(0, (range - limit) / 43));
        if (up.w <= 0) continue;
        for (let side = 0; side < 2; side++) {
          const k = i * 2 + side;
          aimProjector(camera, pose, beam, up, side * 2 - 1);
          atlas.viewport.set((k % 4) * w, (k >> 2) * h, w, h);
          renderer.setRenderTarget(atlas);
          renderer.render(scene, camera);
          this.drawn++;
        }
      }
    } finally {
      atlas.viewport.set(0, 0, atlas.width, atlas.height);
      scene.overrideMaterial = null;
      renderer.autoClear = prev;
    }
  }
}

// Local coordinates are distance ahead, height and driver's right.
// Positive lateral angles lift the cutoff over the right shoulder.
// The light distribution combines the hot spot with a broad foreground
// reflector. Angular falloff precedes distance falloff.
export const projectors = /*glsl*/ `
uniform vec4 footprint[8];
uniform vec4 beams[8];
uniform vec4 optics[8];
uniform int bodies;
uniform vec4 lampUp[8];
uniform highp sampler2DShadow lampAtlas;

float headShadow(vec3 q,float slot, float blend,vec3 n){
 if(blend<.001)return 1.;
 float bias=.00265*q.x+.009;
 vec3 offset=q+bias*n;
 float dist=max(${L.near},offset.x-.004-bias*.263);
 vec2 st=vec2(offset.z,offset.y)/(vec2(${L.horizontal},${L.vertical})*dist);
 st.y+=${L.offset};
 float edge=max(abs(st.x),abs(st.y));
 if(edge>.987)return 1.;
 vec2 uv=(st*.5+.5+vec2(mod(slot,4.),floor(slot*.25)))*.25;
 float depth=${L.far / (L.far - L.near)}*(1.-${L.near}/dist);
 float light=texture(lampAtlas,vec3(uv,depth));
 return mix(1.,light,(1.-smoothstep(.943,.984,edge))*blend);
}
float reflector(float horizontal,float vertical,float dist){
 float cutoff=mix(-.002,.019,smoothstep(-.02,.147,horizontal));
 float spread=.015+(.059/max(1.,dist));
 float edge=1.-.956*smoothstep(cutoff-spread,cutoff+spread,vertical);
 float dotH=horizontal-.024;
 float spot=exp(-51.9*dotH*dotH-1130.*(vertical+.003)*(vertical+.003));
 float washout=exp(-8.71*horizontal*horizontal-43.*(vertical+.081)*(vertical+.081));
 float broad=exp(-5.87*horizontal*horizontal-13.*(vertical+.194)*(vertical+.194));
 float taper=1.-smoothstep(.608,.75,abs(horizontal));
 return edge*taper*(29580.*spot+4190.*washout+294.*broad)*smoothstep(-.52,-.17,vertical);
}
vec3 localCar(vec3 offset,vec3 f,vec3 u){
 return vec3(dot(offset,f),dot(offset,u),dot(offset,cross(f,u)));
}
#ifdef ROAD_RECEIVER
// Test the shadow ray from a pole against the cockpit, flanks, wings
// and exposed wheels of a single-seater by separating axes. The
// penumbra widens with distance from the receiver to the occluder.
float edgeOfBody(vec3 pos,vec3 dir,vec3 halfExtent,vec3 scale,float extent){
  vec3 d=abs(dir);
  vec3 edge=(abs(cross(dir,pos))-halfExtent.yzx*d.zxy-halfExtent.zxy*d.yzx)*scale;
  float a=dot(-pos,dir), b=dot(abs(dir),halfExtent);
  return max(max(edge.x,max(edge.y,edge.z)),max(-a,a-extent)-b);
}
float carTransmission(vec3 p,vec3 dir,float extent,float spread){
 float coverage=0.;
 for(int k=0;k<8;k++){
  if(k>=bodies)break;
  vec4 f=footprint[k],b=beams[k];
  vec3 q=p-vec3(f.x,b.x,f.y);
  if(dot(q,q)>111.)continue;
  float t=-dot(q,dir);
  vec3 gap=q+dir*t;
  if(t< -2.85||t>extent+2.85||dot(gap,gap)>9.)continue;
  vec3 forward=vec3(f.z,b.y,f.w),up=lampUp[k].xyz;
  vec3 local=localCar(q,forward,up);
  vec3 d=localCar(dir,forward,up);
  vec3 scale=inversesqrt(max(vec3(.00001),1.-d*d));
  float base=edgeOfBody(local-vec3(-.365,-.035,0.),d,vec3(1.12,.059,.557),scale,extent)-.118;
  float nose=edgeOfBody(local-vec3(.553,.046,0.),d,vec3(1.77,.052,.122),scale,extent)-.106;
  float tub=edgeOfBody(local-vec3(-.236,.225,0.),d,vec3(.87,.191,.13),scale,extent)-.124;
  float tail=edgeOfBody(local-vec3(-1.874,.512,0.),d,vec3(.184,.064,.498),scale,extent)-.04;
  float bow=edgeOfBody(local-vec3(2.39,-.177,0.),d,vec3(.227,.023,.789),scale,extent)-.041;
  float side=sign(local.z+t*d.z);
  float front=edgeOfBody(local-vec3(${CAR.front},-.028,side*${CAR.frontTrack * 0.5}),d,vec3(.218,.211,.058),scale,extent)-.072;
  float rear=edgeOfBody(local-vec3(-${CAR.back},-.018,side*${CAR.rearTrack * 0.5}),d,vec3(.221,.213,.067),scale,extent)-.086;
  float width=.041+max(.18,t)*spread;
  float sdf=min(min(base,nose),min(tub,min(front,rear)));
  float block=1.-smoothstep(-width,width,sdf);
  block=max(block,(1.-smoothstep(-width,width,min(bow,tail)))*min(1.,.146/width));
  coverage=max(coverage,block);
 }
 return 1.-.928*coverage;
}
#endif
// Identical cone and shadow lookup on the road, cars, walls and dust.
// The optional view term is for glass beads embedded in signs and paint.
vec3 runningLights(vec3 p,vec3 n,float beads){
 vec3 light=vec3(0.);
 vec3 view=normalize(p-cameraPosition);
 for(int i=0;i<8;i++){
  if(i>=bodies)break;
  vec4 f=footprint[i],b=beams[i],up=lampUp[i];
  vec3 offset=p-vec3(f.x,b.x,f.y);
  if(dot(offset,offset)>10816.)continue;
  vec3 ahead=vec3(f.z,b.y,f.w);
  vec3 pos=localCar(offset,ahead,up.xyz);
  if(pos.x<-2.04){
    if(pos.x<-10.||abs(pos.z)>4.4)continue;
    float x=pos.x+2.21;
    float z=abs(pos.z)-${JIG.taillamp[0]};
    float tail=mix(optics[i].z,optics[i].w,smoothstep(-.51,.51,pos.z));
    float facing=max(0.,dot(n,ahead));
    float gain=smoothstep(2.059,2.39,-pos.x)*(.456+.783*facing);
    float marker=(.192+2.18*b.w)*tail*exp(-2.65*z*z-1.92*pow(abs(pos.y-.516),2.));
    float center=(.018+2.2*b.w+.741*shower)*exp(-4.7*pos.z*pos.z-2.88*pos.y*pos.y);
    light+=vec3(1.,.016,.003)*gain*(marker+center)*exp(-.296*x*x);
    continue;
  }
  pos.xy-=vec2(${L.forward},${L.elevation});
  if(pos.x<.282||abs(pos.z)>${L.half}+.763*pos.x||pos.y>.19*pos.x||pos.y<-.54*pos.x)continue;
  vec3 normalLocal=localCar(n,ahead,up.xyz);
  float vertical=pos.y/pos.x;
  float faded=smoothstep(.31,.961,pos.x)*(1.-smoothstep(71.,101.,pos.x));
  float reflectance=beads*pow(max(0.,dot(ahead,view)),58.);
  float total=0.;
  for(int side=0;side<2;side++){
    float condition=side==0?optics[i].x:optics[i].y;
    vec3 q=pos;
    q.z+=side==0?${L.half}:-${L.half};
    float power=condition*reflector(q.z/q.x,vertical,q.x);
    if(power<1.)continue;
    float vis=headShadow(q,float(2*i+side),up.w,normalLocal);
    float nl=max(0.,-dot(normalLocal,normalize(q)));
    total+=vis*power*(.052+.667*nl+reflectance)/(8.+dot(q,q));
  }
  light+=vec3(1.016,1.015,1.067)*min(7.8,total*.083*faded*b.z);
 }
 return light;
}
`;
