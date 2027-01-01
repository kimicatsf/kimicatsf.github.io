import * as T from '../vendor/engine.mjs';
import { paths, focus, trace } from './objective.mjs';

const aperture = /* glsl */ `
uniform sampler2D source;
uniform sampler2D depth;
uniform sampler2D suspended;
uniform sampler2D last;
uniform float retention;
uniform float dust;
uniform vec2 origin;
uniform mat2 radius;
varying vec2 st;
void main(){
  // Integrate a 32-sample sunflower pattern over the projected disc.
  // The sky leaves depth untouched. Keep the actual glass transmission
  // of the windscreen and the smoke between it and the light.
  float amount=0.;
  vec2 sampleAxis=vec2(0.,1.);
  mat2 turn=mat2(-.73736888,.6754903,-.6754903,-.73736888);
  for(int i=0;i<32;i++){
    vec2 p=origin+radius*(sampleAxis*sqrt((float(i)+.5)/32.));
    sampleAxis=turn*sampleAxis;
    float z=texture2D(depth,p).r;
    float c=texture2D(source,p).r;
    float cloud=dust>.5?texture2D(suspended,p).a:0.;
    float pass=smoothstep(4.,36.,c)*(1.-cloud);
    amount+=step(.99999994,z)*pass;
  }
  float visible=amount/32.;
  float past=texture2D(last,st).r;
  float loss=mix(.077,.727,smoothstep(0.,.284,visible));
  float v=mix(visible,past,retention*(visible<past?loss:1.));
  gl_FragColor=vec4(v,visible,min(v,visible+.014*past),1.);
}
`;

const lensVertex = /* glsl */ `
attribute vec4 shape;
attribute vec4 rim0;
attribute vec4 rim1;
attribute vec4 rim2;
attribute vec4 rim3;
attribute vec3 reflected;
uniform vec2 slope;
uniform vec2 scale;
uniform vec2 shift;
uniform float strength;
uniform sampler2D amount;
varying vec4 a,b,c,d;
varying vec2 ray;
varying vec3 light;
varying float spread;
void main(){
 vec2 centre=shape.x*slope;
 float extent=shape.y;
 float angle=length(slope);
 float front=texture2D(amount,vec2(.5)).r;
 if(angle>=shape.z||front<=.00005){
   gl_Position=vec4(3.,3.,0.,1.);
   return;
 }
 a=rim0;b=rim1;c=rim2;d=rim3;
 float cutoff=1.-smoothstep(shape.z*.967,shape.z,angle);
 light=reflected*(strength*front*cutoff);
 spread=shape.w;
 ray=centre+position.xy*(extent+1.1*spread);
 gl_Position=vec4(ray*scale-shift,0.,1.);
}
`;

const lensFragment = /* glsl */ `
varying vec4 a,b,c,d;
varying vec2 ray;
varying vec3 light;
varying float spread;
uniform vec2 slope;
float circle(vec2 iris){
 vec2 s=ray-iris.x*slope;
 vec2 v=abs(mat2(.9887711,.1494381,-.1494381,.9887711)*s);
 float r=length(v);
 // Eight slightly rounded blades with their edges 0.92388 radii out.
 float polygon=1.0823922*max(max(v.x,v.y),.70710678*(v.x+v.y));
 return (iris.y<0.?mix(r,polygon,.726):r)-abs(iris.y);
}
float clipPair(vec4 q){return max(circle(q.xy),circle(q.zw));}
void main(){
 float range=max(max(clipPair(a),clipPair(b)),max(clipPair(c),clipPair(d)));
 float inside=1.-smoothstep(-spread,spread,range);
 float rim=exp(-abs(range+.839*spread)*2.185/spread);
 gl_FragColor=vec4(light*(inside+.149*rim),0.);
}
`;

// Far field of the eight-blade aperture, integrated over a solar
// disc at ten wavelengths in tools/coast/diffraction.py.
const edgeVert = /* glsl */ `
varying vec2 p;
varying vec3 light;
uniform vec2 slope;
uniform vec2 scale;
uniform vec2 shift;
uniform sampler2D amount;
uniform float brightness;
uniform vec3 incident;
void main(){
 p=position.xy;
 float cover=texture2D(amount,vec2(.5)).b;
 light=incident*(brightness*cover);
 vec2 q=slope+.128*mat2(.9887711,-.1494381,.1494381,.9887711)*p;
 gl_Position=vec4(q*scale-shift,0.,1.);
}
`;
const edgeFrag = /* glsl */ `
uniform sampler2D lobe;
varying vec2 p;
varying vec3 light;
vec3 dir(vec2 xy){
 vec3 pwr=texture2D(lobe,max(vec2(.001953125),abs(xy))).rgb;
 return (exp2(pwr*12.)-1.)/256.;
}
void main(){
 vec2 side=vec2(-p.y,p.x)*.044;
 vec3 c=dir(p)*.458+.271*(dir(p+side)+dir(p-side));
 float r=length(p);
 gl_FragColor=vec4(c*light*(1.-smoothstep(.586,.997,r)),0.);
}
`;

function bundle() {
  const items = paths();
  const design = trace(focus());
  const stop = design.pupils.find((p) => p.stop);
  const fNumber = (design.b * stop.a) / (2 * stop.extent);
  const geometry = new T.InstancedBufferGeometry();
  const quad = new T.PlaneGeometry(2, 2);
  geometry.setAttribute('position', quad.getAttribute('position'));
  geometry.setIndex(quad.index);
  geometry.instanceCount = items.length;
  const attribute = (name, size, get) => {
    const values = new Float32Array(items.length * size);
    items.forEach((p, i) => values.set(get(p), size * i));
    geometry.setAttribute(name, new T.InstancedBufferAttribute(values, size));
  };
  attribute('shape', 4, (p) => {
    const { at, extent } = p.frames[0];
    return [at, extent, p.range, 0.0025 + 0.062 * extent + Math.abs(at) * 0.00464];
  });
  attribute('reflected', 3, (p) => {
    // The first-order image is convolved with the solar disc. Limit
    // the few near-focused paths for gameplay when crossing the sun.
    const { at, extent } = p.frames[0];
    const footprint = extent * extent + (at * 0.00464) ** 2;
    const gain = (4 * fNumber * fNumber * p.gain * extent * extent) / footprint;
    const power = p.loss.map((v, k) => v * gain * [2.58, 1.61, 0.873][k]);
    const compress = 1 / (1 + Math.max(...power) / 0.204);
    return power.map((v) => v * compress);
  });
  for (let k = 0; k < 4; k++)
    attribute('rim' + k, 4, (p) => {
      const get = (i) => {
        const h = p.frames[i];
        return h ? [h.at, h.stop ? -h.extent : h.extent] : [0, 1000];
      };
      return [...get(2 * k), ...get(2 * k + 1)];
    });
  return geometry;
}

const u = (value) => ({ value });
const vector = () => u(new T.Vector2());
const storage = () => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false });
export class LensFlare {
  constructor(film, factory) {
    this.film = film;
    this.active = false;
    this.vector = new T.Vector3();
    this.mask = [storage(), storage()];
    this.lit = 0;
    this.strength = 0.287;
    this.apodization = 0.233;
    this.aperture = factory(aperture);
    this.aperture.uniforms = {
      source: u(film.frame.texture),
      depth: u(film.frame.depthTexture),
      suspended: u(null),
      last: u(null),
      retention: u(0),
      dust: u(0),
      origin: vector(),
      radius: u(new Float32Array(4)),
    };
    const glass = new T.ShaderMaterial({
      vertexShader: lensVertex,
      fragmentShader: lensFragment,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      premultipliedAlpha: true,
      blending: T.AdditiveBlending,
      uniforms: {
        slope: vector(),
        scale: vector(),
        shift: vector(),
        strength: u(0),
        amount: u(null),
      },
    });
    this.ghosts = new T.Mesh(bundle(), glass);
    this.ghosts.frustumCulled = false;
    const blades = new T.ShaderMaterial({
      vertexShader: edgeVert,
      fragmentShader: edgeFrag,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      premultipliedAlpha: true,
      blending: T.AdditiveBlending,
      uniforms: { ...glass.uniforms, lobe: u(null), brightness: u(0), incident: u(new T.Vector3()) },
    });
    this.blades = new T.Mesh(new T.PlaneGeometry(2, 2), blades);
    this.blades.frustumCulled = false;
  }
  draw(cam, target, dt, light, settings, radiance = this.film.frame) {
    const { film, vector, aperture, mask, ghosts } = this;
    const { renderer, quad, eye, finish } = film;
    const strength = this.strength * (settings.flare ?? 1);
    const prev = this.active;
    this.active = false;
    if (!light || strength <= 0 || !settings.bloom) return;
    vector.copy(light.sun.value).transformDirection(cam.matrixWorldInverse);
    if (vector.z >= -0.61) return;
    const e = cam.projectionMatrix.elements;
    const u = ghosts.material.uniforms;
    const { x, y } = u.slope.value.set(vector.x, vector.y).multiplyScalar(-1 / vector.z);
    const uv = aperture.uniforms;
    u.scale.value.set(e[0], e[5]);
    u.shift.value.set(e[8], e[9]);
    const origin = uv.origin.value
      .copy(u.slope.value)
      .multiply(u.scale.value)
      .sub(u.shift.value)
      .multiplyScalar(0.5);
    const edge = Math.max(Math.abs(origin.x), Math.abs(origin.y));
    if (edge >= 0.5) return;
    this.active = true;
    const oblique = Math.min(1, (-vector.z - 0.61) / 0.219);
    const fade = Math.min(1, (0.5 - edge) * 24) * oblique * oblique * (3 - 2 * oblique);
    const radius = (0.5 * 0.00464) / -vector.z;
    // Jacobian of perspective projection on the light's tangent plane.
    const alpha = 1 / (1 - 1 / vector.z);
    const R = uv.radius.value;
    R[0] = radius * e[0] * (1 + alpha * x * x);
    R[1] = radius * e[5] * alpha * x * y;
    R[2] = radius * e[0] * alpha * x * y;
    R[3] = radius * e[5] * (1 + alpha * y * y);
    origin.addScalar(0.5);
    const jitter = film.indirect.uniforms;
    origin.x -= jitter.shift.value.x / film.frame.width;
    origin.y -= jitter.shift.value.y / film.frame.height;
    uv.source.value = radiance.texture;
    uv.suspended.value = finish.uniforms.suspended.value;
    uv.dust.value = finish.uniforms.mist.value;
    uv.last.value = mask[this.lit].texture;
    uv.retention.value = prev && !film.cut && dt > 0 ? Math.exp(-dt / 0.041) : 0;
    this.lit = 1 - this.lit;
    quad.material = aperture;
    renderer.setRenderTarget(mask[this.lit]);
    renderer.render(quad, eye);
    u.amount.value = mask[this.lit].texture;
    u.strength.value = (strength * fade) / Math.max(0.001, settings.bloom);
    renderer.setRenderTarget(target);
    const clear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.render(ghosts, eye);
    const disc = this.blades.material.uniforms;
    if (disc.lobe.value && this.apodization > 0) {
      disc.brightness.value = (this.apodization * fade * (settings.flare ?? 1)) / settings.bloom;
      disc.incident.value.copy(light.sunColor.value);
      renderer.render(this.blades, eye);
    }
    renderer.autoClear = clear;
  }
}
