// Accumulate subpixel samples with separate transforms for each chassis.
// Keep the logical camera steady. Apply a sampling offset only to the main
// pass so that shadows, mirrors and the motion estimate don't inherit it.
import * as T from '../vendor/engine.mjs';

function radical(n, base) {
  let sum = 0;
  for (let scale = 1 / base; n; n = Math.floor(n / base), scale /= base) sum += (n % base) * scale;
  return sum;
}
const count = 8;
export const taps = Array.from({ length: count }, (_, i) => [radical(i + 1, 2), radical(i + 1, 3)]);
for (let axis = 0; axis < 2; axis++) {
  const mean = taps.reduce((sum, p) => sum + p[axis], 0) / count;
  for (const tap of taps) tap[axis] -= mean;
}

const resolve = /* glsl */ `
uniform sampler2D source;
uniform sampler2D past;
uniform sampler2D depthField;
uniform vec2 pixel;
uniform mat4 lastFromHere;
uniform mat4 worldFromHere;
uniform int bodies;
uniform vec3 centres[8];
uniform mat4 vehicle[8];
uniform float confidence;
uniform float detail;
varying vec2 st;

// Reversible luminance compression followed by a luma/chroma change
// of basis. A single subpixel reflection should not widen the box to
// contain every colour or overpower the rest of a lamp.
vec3 packLight(vec3 c){
  float y=dot(c,vec3(.25,.5,.25));
  return vec3(y,(c.r-c.b)*.5,c.g-y)/(.72+y);
}
vec3 radiance(vec3 p){
  float r=p.x-p.z;
  return max(vec3(0.),vec3(r+p.y,p.x+p.z,r-p.y)*(.72/max(.013,1.-p.x)));
}

// Evaluate the inner four cubic taps with a single bilinear fetch, then
// the adjacent pairs. Drop the four small corner terms and renormalize.
// This avoids running a tent filter over small type on every reprojection.
vec4 resample(vec2 uv){
  vec2 p=uv/pixel-.5;
  vec2 f=fract(p), origin=(floor(p)+.5)*pixel;
  vec2 l=-.5*f*(1.-f)*(1.-f);
  vec2 r=-.5*f*f*(1.-f);
  vec2 k=1.-l-r;
  vec2 centre=origin+(.5+f*(2.-1.5*f))*f/k*pixel;
  vec4 base=texture2D(past,centre);
  vec3 col=base.rgb*k.x*k.y;
  col+=texture2D(past,vec2(origin.x-pixel.x,centre.y)).rgb*l.x*k.y;
  col+=texture2D(past,vec2(origin.x+2.*pixel.x,centre.y)).rgb*r.x*k.y;
  col+=texture2D(past,vec2(centre.x,origin.y-pixel.y)).rgb*k.x*l.y;
  col+=texture2D(past,vec2(centre.x,origin.y+2.*pixel.y)).rgb*k.x*r.y;
  col/=1.-(l.x+r.x)*(l.y+r.y);
  return vec4(max(vec3(0.),col),base.a);
}

vec4 previous(vec4 clip,vec4 at,float coverage){
  vec4 q=lastFromHere*clip;
  if(coverage>.275){
    vec3 p=at.xyz/max(at.w,.00001);
    float next=10.24;
    for(int i=0;i<8;i++){
      if(i==bodies)break;
      vec3 d=p-centres[i];
      float range=dot(d,d);
      if(range<next){q=vehicle[i]*clip; next=range;}
    }
  }
  return q;
}

void main() {
  vec4 now=texture2D(source,st);
  if(confidence<=0.) {gl_FragColor=now;return;}
  float depth=texture2D(depthField,st).r;
  vec4 clip=vec4(vec3(st,depth)*2.-1.,1.);
  vec4 at=worldFromHere*clip;
  vec4 old=previous(clip,at,now.a);
  vec2 uv=old.xy*(.5/max(.001,old.w))+.5;
  if(old.w<=0.||any(greaterThan(abs(uv-.5),vec2(.5)))) {gl_FragColor=now;return;}

  vec3 here=packLight(now.rgb);
  vec3 sum=here,squared=here*here,lo=here,hi=here,adj=vec3(0.);
  for(int i=-1;i<=1;i++){
    for(int j=-1;j<=1;j++){
      if(i==0 && j==0)continue;
      vec3 c=packLight(texture2D(source,st+pixel*vec2(float(i),float(j))).rgb);
      if(i==0||j==0)adj+=c;
      sum+=c;
      squared+=c*c;
      lo=min(lo,c);
      hi=max(hi,c);
    }
  }
  vec3 mean=sum/9.;
  vec3 stdDev=sqrt(max(squared/9.-mean*mean,vec3(0.)));
  vec4 history=resample(uv);
  vec3 last=packLight(history.rgb);
  float drift=length((uv-st)/pixel)*pixel.y*720.;
  float moving=smoothstep(.2,5.,drift);
  float vehicleMask=smoothstep(.18,.7,now.a);
  float close=smoothstep(1./28.,1./8.,at.w);
  // Clip on the ray toward the mean. Independent channel clipping can
  // drag green from a tree into the sky as a branch uncovers a pixel.
  vec3 extent=(1.56-.37*moving+.16*vehicleMask)*stdDev+.001;
  lo=max(lo,mean-extent);
  hi=min(hi,mean+extent);
  vec3 middle=(lo+hi)*.5;
  vec3 delta=last-middle;
  vec3 length3=abs(delta)/max(.5*(hi-lo),vec3(.00049));
  float ratio=max(1.,max(length3.x,max(length3.y,length3.z)));
  vec3 clean=middle+delta/ratio;

  // Reject displaced car silhouettes and the moving ground shadow.
  // Road motion in pixels falls with distance from the camera, so
  // distant wires and trees still receive most of their history.
  float mismatch=smoothstep(.13,.83,abs(now.a-history.a));
  float road=(1.-vehicleMask)*close*smoothstep(2.,15.,drift);
  float weight=confidence*(.827-.107*moving-.37*road-.07*vehicleMask)*(1.-mismatch*(.33+.66*moving));
  weight*=1.-.32*smoothstep(.093,.305,abs(last.x-clean.x));
  // Restore part of the contrast lost to bilinear history filtering.
  vec3 current=here+clamp((here-.25*adj)*detail,vec3(-.051),vec3(.051));
  vec3 c=mix(current,clean,weight);
  gl_FragColor=vec4(radiance(c),now.a);
}
`;

const uniforms = (value) => ({ value });
const matrices = () => Array.from({ length: 8 }, () => new T.Matrix4());

export class Temporal {
  constructor(film, factory) {
    this.film = film;
    this.resolve = factory(resolve);
    const source = film.finish.uniforms;
    this.resolve.uniforms = {
      lastFromHere: source.lastFromHere,
      depthField: source.depthField,
      source: uniforms(film.frame.texture),
      pixel: source.pixel,
      past: uniforms(null),
      confidence: uniforms(0),
      detail: uniforms(0.28),
      centres: uniforms(Array.from({ length: 8 }, () => new T.Vector3())),
      vehicle: uniforms(matrices()),
      bodies: uniforms(0),
      worldFromHere: uniforms(film.inverse),
    };
    this.previous = matrices();
    this.projection = new T.Matrix4();
    this.textures = [0, 1].map(
      () => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false }),
    );
    this.off = 0;
    this.age = 0;
    this.index = 0;
    this.active = false;
  }
  resize(w, h, amount) {
    this.amount = this.film.float ? amount : 0;
    this.active = this.amount > 0;
    for (const target of this.textures) target.setSize(this.active ? w : 1, this.active ? h : 1);
    this.index = 0;
  }
  offset(cam) {
    if (!this.active) return;
    const { frame, plate } = this.film;
    if (this.film.cut) this.index = 0;
    const [x, y] = taps[plate ? plate.count % count : this.index];
    this.projection.copy(cam.projectionMatrix);
    const p = cam.projectionMatrix.elements;
    p[8] += (2 * x * this.amount) / frame.width;
    p[9] += (2 * y * this.amount) / frame.height;
  }
  restore(cam) {
    if (this.active) cam.projectionMatrix.copy(this.projection);
  }
  integrate(dt, frame = this.film.frame) {
    const { renderer, actors, quad, eye, cut, history, inverse } = this.film;
    if (!this.active) return frame;
    const u = this.resolve.uniforms;
    const reset = !!this.film.plate || cut || dt > 0.155 || dt < 0;
    u.source.value = frame.texture;
    u.past.value = this.textures[this.off].texture;
    this.age = reset ? 0 : Math.min(4, this.age + 1);
    u.confidence.value = reset
      ? 0
      : Math.min(1, 0.37 + 0.246 * this.age, 1.07 - 0.006 * Math.min(45, Math.max(0, dt * 1000 - 16)));
    let n = 0;
    for (let i = 0; i < actors.length && i < 8; i++) {
      const item = actors[i];
      const world = item.matrixWorld;
      if (item.visible) {
        u.centres.value[n].setFromMatrixPosition(world);
        const m = u.vehicle.value[n++];
        m.copy(world).invert().multiply(inverse).premultiply(this.previous[i]).premultiply(history);
      }
      this.previous[i].copy(world);
    }
    u.bodies.value = n;
    this.off = 1 - this.off;
    const target = this.textures[this.off];
    renderer.setRenderTarget(target);
    quad.material = this.resolve;
    renderer.render(quad, eye);
    this.index = (this.index + 1) % count;
    return target;
  }
}
