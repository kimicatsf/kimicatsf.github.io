import * as T from '../vendor/engine.mjs';
import { highLayer } from './weather.mjs';
import { Marine, marine } from './marine.mjs';
import { extinction, variation } from './veil.mjs';

// Cumulative inscattering measured along a low-resolution bundle of
// camera rays. The integral is stored at eight depths, not just at the
// nearest surface. A thin fence in front of a tree still samples the
// correct amount of illuminated air on both sides of each wire.
export const shell = [5, 13, 25, 42, 65, 98, 145, 212];
const lo = shell
  .slice(0, 4)
  .map((n) => n.toFixed(1))
  .join(',');
const hi = shell
  .slice(4)
  .map((n) => n.toFixed(1))
  .join(',');
const intervals = /*glsl*/ `
const vec4 inner=vec4(${lo});
const vec4 outer=vec4(${hi});
`;

const trace = /*glsl*/ `
${extinction}
${intervals}
${highLayer}
uniform vec3 sun;
varying vec2 st;
layout(location=1) out highp vec4 further;
uniform highp sampler2DShadow sunNear;
uniform highp sampler2DShadow sunFar;
uniform highp sampler2DShadow sunWide;
uniform mat4 nearMatrix;
uniform mat4 farMatrix;
uniform mat4 wideMatrix;
uniform highp sampler3D turbulence;
uniform mat4 eyeToWorld;
uniform vec3 origin;
uniform vec2 span;
uniform vec2 principal;
uniform int steps;
uniform float clockSeconds;
uniform float phase;
uniform float aerosol;

float direct(vec3 p){
 vec3 a=(nearMatrix*vec4(p,1.)).xyz;
 if(max(abs(a.x),abs(a.y))<.996)return texture(sunNear,.5*a+.5);
 vec3 b=(farMatrix*vec4(p,1.)).xyz;
 if(max(abs(b.x),abs(b.y))<.996)return texture(sunFar,.5*b+.5);
 vec3 c=(wideMatrix*vec4(p,1.)).xyz;
 if(max(abs(c.x),abs(c.y))<.996)return texture(sunWide,.5*c+.5);
 return 1.;
}

void main(){
 vec3 ray=normalize(mat3(eyeToWorld)*vec3((st*2.-1.+principal)*span,-1.));
 vec2 screen=gl_FragCoord.xy;
 float noise=fract(52.982723*fract(dot(screen,vec2(.06711056,.00583715)))+.618034*phase);
 float start=0.,pass=1.,scatter=0.;
 vec4 a=vec4(0.),b=vec4(0.);
 vec3 breeze=vec3(4.58,.064,1.314)*clockSeconds;
 for(int layer=0;layer<8;layer++){
   float end=layer<4?inner[layer]:outer[layer-4];
   float through=end-start;
   float advance=through/float(steps);
   vec3 p=origin+ray*(start+advance*(.093+.814*noise));
   vec3 march=ray*advance;
   // Density changes at a larger spatial scale than a moving shadow.
   // A marine layer drifts across the low spots from the west.
   vec3 mid=origin+(start+.5*through)*ray;
   float air=1.-smoothstep(1.,108.,mid.y);
   vec3 uv=(mid-breeze)*vec3(.00063,.0013,.00063);
   float change=texture(turbulence,uv).r-.5;
   float moisture=clamp((1.+.96*change)*(.422+.761*air),.159,1.78);
   float transmit=exp(-through*moisture*aerosol);
   float lit=0.;
   for(int i=0;i<steps;i++){
     float sunward=direct(p);
     if(casting>.5&&start<65.&&sunward>.001)sunward*=exp(-.82*occluded(p));
     lit+=sunward;
     p+=march;
   }
   scatter+=pass*(1.-transmit)*lit*overhead(mid,sun)/float(steps);
   pass*=transmit;
   if(layer<4)a[layer]=scatter;
   else b[layer-4]=scatter;
   start=end;
   noise=fract(noise+.381966);
 }
 gl_FragColor=a;
 further=b;
}`;

// Angles use an outgoing ray from eye to scene and a vector from the
// world to the sun. Positive g gives the narrow forward peak.
export const inscatter = /*glsl*/ `
${intervals}
uniform sampler2D airNear;
uniform sampler2D airFar;
uniform vec3 lightEye;
uniform vec3 incident;
uniform float shaft;
float phaseHG(float x,float g){
 float f=1.+g*g-2.*g*x;
 return .07957747*(1.-g*g)*inversesqrt(f*f*f);
}
float optical(vec2 uv,float distance){
 vec4 t=texture2D(airNear,uv);
 vec4 w=vec4(distance);
 vec4 base=vec4(0.,inner.xyz);
 vec4 weight=clamp((w-base)/(inner-base),0.,1.);
 float amount=dot(t-vec4(0.,t.xyz),weight);
 if(distance>inner.w){
   vec4 r=texture2D(airFar,uv);
   vec4 join=vec4(inner.w,outer.xyz);
   vec4 farWeight=clamp((w-join)/(outer-join),0.,1.);
   amount+=dot(r-vec4(t.w,r.xyz),farWeight);
 }
 return amount;
}
${marine}
vec3 openAir(vec3 c,float depth){
 if(shaft<=0.)return c;
 vec3 v=vec3((gl_FragCoord.xy-.5*dimensions+shift)/focus,-1.);
 float d=depth*length(v);
 if(d<.95)return c;
 float cosine=clamp(dot(normalize(v),lightEye),-1.,1.);
 float hg=.225*phaseHG(cosine,.378)+.775*phaseHG(cosine,.747);
 float depthLit=optical(gl_FragCoord.xy/dimensions,d)*smoothstep(.95,5.54,d);
 // A broad shoulder increases separation where a sunlit patch of
 // air borders deep shade. The underlying atmosphere handles skylight
 // extending beyond the last sample.
 float energy=depthLit*shaft;
 return marineLight(c,d,cosine)*exp(-energy*.4)+incident*(energy*hg);
}
`;

const relay = /*glsl*/ `
uniform vec2 dimensions;
uniform float focus;
uniform vec2 shift;
uniform vec2 span;
uniform vec2 principal;
uniform vec2 depthToDistance;
uniform sampler2D image;
uniform sampler2D depthField;
varying vec2 st;
${inscatter}
void main(){
  vec3 ray=vec3((st*2.-1.+principal)*span,-1.);
  float z=texture2D(depthField,st).r;
  float d=depthToDistance.x/(1.-z+depthToDistance.y);
  float lengthM=z>.9999999?3100.:d*length(ray);
  vec4 c=texture2D(image,st);
  float cosine=clamp(dot(normalize(ray),lightEye),-1.,1.);
  gl_FragColor=vec4(marineLight(c.rgb,lengthM,cosine),c.a);
}`;

const unit = (value) => ({ value });
export class Airlight {
  constructor(film, factory) {
    this.film = film;
    this.field = new T.WebGLRenderTarget(1, 1, { count: 2, type: T.HalfFloatType, depthBuffer: false });
    this.shader = factory(trace);
    this.marine = new Marine(this, factory);
    this.output = {
      ...this.marine.uniforms,
      airNear: unit(this.field.textures[0]),
      airFar: unit(this.field.textures[1]),
      lightEye: unit(new T.Vector3()),
      incident: unit(new T.Vector3()),
      shaft: unit(0),
    };
    this.local = {
      turbulence: unit(null),
      steps: unit(6),
      origin: unit(new T.Vector3()),
      eyeToWorld: unit(new T.Matrix4()),
      span: unit(new T.Vector2()),
      principal: unit(new T.Vector2()),
      phase: unit(0),
      aerosol: unit(0.000706),
    };
    this.remote = new Marine(this, factory);
    this.bridge = factory(relay);
    this.bridge.uniforms = {
      ...this.output,
      ...this.remote.uniforms,
      polar: this.marine.uniforms.polar,
      span: this.local.span,
      principal: this.local.principal,
      dimensions: unit(new T.Vector2()),
      depthToDistance: unit(new T.Vector2()),
      image: unit(null),
      depthField: unit(null),
    };
    this.strength = 0.299;
  }
  resize(w, h, quality, enabled) {
    const high = quality === 'ultra',
      spacing = high ? 5.1 : 7.4;
    this.field.setSize(enabled ? Math.ceil(w / spacing) : 1, enabled ? Math.ceil(h / spacing) : 1);
    this.local.steps.value = high ? 7 : 4;
    this.marine.resize(w, h, quality, enabled);
    // Shared by all three rear cameras and the bay's reflection.
    this.remote.target.setSize(enabled ? (high ? 155 : 96) : 1, enabled ? (high ? 89 : 54) : 1);
    this.remote.slices.value = high ? 6 : 4;
  }
  orient(cam, lighting) {
    const { weather, temporal } = this.film;
    const { local, output } = this;
    if (!local.turbulence.value) local.turbulence.value = weather?.uniforms.fleck.value ?? variation();
    local.origin.value.setFromMatrixPosition(cam.matrixWorld);
    local.eyeToWorld.value.copy(cam.matrixWorld);
    const e = cam.projectionMatrix.elements;
    local.span.value.set(1 / e[0], 1 / e[5]);
    local.principal.value.set(e[8], e[9]);
    local.phase.value = temporal.active ? temporal.index : 0;
    output.lightEye.value.copy(lighting.sun.value).transformDirection(cam.matrixWorldInverse);
    output.incident.value.copy(lighting.sunColor.value);
  }
  reflect(cam, lighting, frame, output) {
    const { film, bridge, remote } = this;
    if (!film.indirect.enabled || !lighting.gate.value.w || lighting.stratus.value.x <= 0)
      return frame.texture;
    this.orient(cam, lighting);
    this.local.phase.value = 0;
    remote.draw(lighting);
    const { width, height } = frame;
    output.setSize(width, height);
    const u = bridge.uniforms;
    u.dimensions.value.set(width, height);
    u.image.value = frame.texture;
    u.depthField.value = frame.depthTexture;
    u.depthToDistance.value.set(cam.near * cam.far, cam.near).multiplyScalar(1 / (cam.far - cam.near));
    film.quad.material = bridge;
    film.renderer.setRenderTarget(output);
    film.renderer.render(film.quad, film.eye);
    return output.texture;
  }
  bind(lighting) {
    if (this.light === lighting) return;
    this.light = lighting;
    Object.assign(this.shader.uniforms, lighting, this.local);
    this.marine.bind(lighting);
    this.remote.bind(lighting);
  }
  draw(cam, lighting) {
    const { renderer, quad, eye } = this.film;
    const { field, shader, output } = this;
    output.shaft.value = 0;
    output.layerOn.value = 0;
    if (!lighting || this.strength <= 0) return;
    this.bind(lighting);
    this.orient(cam, lighting);
    output.shaft.value = this.strength;
    quad.material = shader;
    renderer.setRenderTarget(field);
    renderer.render(quad, eye);
    this.marine.draw(lighting);
  }
}
