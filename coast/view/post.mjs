import * as T from '../vendor/engine.mjs';
import { Indirect } from './occlusion.mjs';
import { Temporal } from './temporal.mjs';

// The car is tagged in alpha so its body and instruments stay sharp in a
// chase shot. Reproject scenery using its depth and the previous camera.
// All tone and transfer functions are applied after the light effects.
const display = /* glsl */ `
uniform sampler2D source;
uniform sampler2D depthField;
uniform sampler2D suspended;
uniform float mist;
uniform sampler2D light;
uniform mat4 lastFromHere;
uniform vec2 pixel;
uniform float shutter;
uniform float exposure;
uniform float bloom;
uniform float noiseTime;
uniform float fade;
uniform float aspectRatio;
uniform float grade;
varying vec2 st;

float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float noise(vec2 p){return fract(52.982723*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 speedBlur(vec4 base) {
  if(shutter<.004 || base.a>.95)return base.rgb;
  float z=texture2D(depthField,st).r;
  vec4 last=lastFromHere*vec4(vec3(st,z)*2.-1.,1.);
  vec2 velocity=(last.xy/max(.01,last.w)-(st*2.-1.))*.5*shutter;
  float n=length(velocity/pixel);
  if(n<.65)return base.rgb;
  velocity*=min(1.,42./n);
  vec3 c=base.rgb;
  float w=1.;
  // A passing white kerb or spark can traverse 40 pixels in one exposure.
  // Add taps with speed to preserve the streak at the edge of the frame.
  float jitter=noise(gl_FragCoord.xy)-.5;
  float samples=clamp(ceil(.638*n+1.),5.,26.);
  for(int i=0;i<26;i++){
    if(float(i)>=samples)break;
    float t=(float(i)+.5+.604*jitter)/samples;
    vec4 p=texture2D(source,clamp(st+velocity*(t-.5),pixel,1.-pixel));
    float k=(1.-p.a)*smoothstep(.0,.22,min(t+.07,1.2-t));
    c+=p.rgb*k;
    w+=k;
  }
  return mix(base.rgb,c/w,(1.-base.a)*smoothstep(.65,2.,n));
}
vec3 mapFilm(vec3 linear) {
  // Soft shoulder with a neutral highlight rolloff. A little cyan in
  // skylit shadows separates the road from the late sun.
  vec3 x=max(vec3(0.),linear*exposure);
  float lum=luma(x);
  x=mix(vec3(lum),x,1.072);
  x*=mix(vec3(.965,1.01,1.044),vec3(1.025,1.004,.974),smoothstep(.015,.44,lum));
  x=max(x,vec3(0.));
  vec3 y=(x*(1.64*x+.12))/(x*(1.61*x+.61)+.128);
  float hi=max(x.r,max(x.g,x.b));
  float level=(hi*(1.64*hi+.12))/(hi*(1.61*hi+.61)+.128);
  vec3 preserved=x*(level/max(.00001,hi));
  vec3 color=mix(y,preserved,.32*(1.-smoothstep(1.55,5.,lum)));
  return mix(color,vec3(luma(color)),.12*smoothstep(1.8,9.,lum));
}
vec3 encodeSRGB(vec3 x){
  return mix(12.92*x,1.055*pow(max(x,vec3(0.)),vec3(.41666667))-.055,step(vec3(.0031308),x));
}
void main(){
  vec4 sample0=texture2D(source,st);
  vec3 rgb=speedBlur(sample0);
  if(bloom>.0001)rgb+=texture2D(light,st).rgb*bloom;
  if(mist>.0){
    vec4 cloud=texture2D(suspended,st);
    // Bound visual extinction from a whole pack for the driver. External
    // replay cameras retain the full optical depth of the dust.
    if(mist>1.5){
      float y=luma(cloud.rgb)/max(.02,cloud.a);
      float limit=mix(.612,.392,smoothstep(.14,.621,y));
      float a=limit*(1.-exp(-cloud.a/limit));
      cloud*=a/max(.0001,cloud.a);
    }
    rgb=rgb*(1.-cloud.a)+cloud.rgb;
  }
  vec2 pos=st-.5;
  float r=dot(pos,pos);
  vec3 mapped=mapFilm(rgb*(1.-r*.47));
  vec3 outColor=encodeSRGB(mapped);
  float grain=(noise(gl_FragCoord.xy+noiseTime)-.5)*.005;
  outColor+=grain;
  gl_FragColor=vec4(outColor*fade,1.);
}
`;
const filter = /* glsl */ `
uniform sampler2D source;
uniform vec2 stepUV;
uniform float extract;
varying vec2 st;
vec3 sampleLight(vec2 uv){
  vec3 p=texture2D(source,uv).rgb;
  if(extract>.5){
    float peak=max(p.r,max(p.g,p.b));
    p*=max(0.,peak-.89)/max(peak,.001);
    p=min(p,vec3(6.));
  }
  return p;
}
void main(){
  vec2 s=stepUV;
  vec3 c=sampleLight(st)*4.;
  c+=sampleLight(st+vec2(s.x,s.y))+sampleLight(st+vec2(-s.x,s.y));
  c+=sampleLight(st+vec2(s.x,-s.y))+sampleLight(st-vec2(s.x,s.y));
  c+=(sampleLight(st+vec2(s.x,0.))+sampleLight(st-vec2(s.x,0.)))*2.;
  c+=(sampleLight(st+vec2(0.,s.y))+sampleLight(st-vec2(0.,s.y)))*2.;
  gl_FragColor=vec4(c/16.,1.);
}
`;

const vert = /* glsl */ `
varying vec2 st;
void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}
`;

const material = (fragmentShader) =>
  new T.ShaderMaterial({
    vertexShader: vert,
    fragmentShader,
    depthWrite: false,
    depthTest: false,
    blending: T.NoBlending,
    toneMapped: false,
    uniforms: {},
  });
const unit = (value) => ({ value });

export class Film {
  constructor(renderer) {
    this.renderer = renderer;
    this.float =
      renderer.extensions.has('EXT_color_buffer_float') ||
      renderer.extensions.has('EXT_color_buffer_half_float');
    const type = this.float ? T.HalfFloatType : T.UnsignedByteType;
    this.frame = new T.WebGLRenderTarget(1, 1, {
      type,
      depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    });
    this.glow = [0, 1].map(() => new T.WebGLRenderTarget(1, 1, { type, depthBuffer: false }));
    this.finish = material(display);
    this.soften = material(filter);
    this.finish.uniforms = {
      source: unit(this.frame.texture),
      depthField: unit(this.frame.depthTexture),
      suspended: unit(null),
      mist: unit(0),
      lastFromHere: unit(new T.Matrix4()),
      shutter: unit(0),
      pixel: unit(new T.Vector2()),
      exposure: unit(1),
      bloom: unit(0.062),
      light: unit(this.glow[0].texture),
      noiseTime: unit(0),
      aspectRatio: unit(1),
      fade: unit(1),
      grade: unit(0),
    };
    this.soften.uniforms = { source: unit(null), stepUV: unit(new T.Vector2()), extract: unit(0) };
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.finish);
    this.quad.frustumCulled = false;
    this.eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.current = new T.Matrix4();
    this.history = new T.Matrix4();
    this.inverse = new T.Matrix4();
    this.actors = [];
    this.temporal = new Temporal(this, material);
    this.indirect = new Indirect(this, material);
    this.cut = true;
  }
  resize(w, h, msaa, aa = 0, quality = 'lite') {
    this.indirect.resize(w, h, quality);
    this.temporal.resize(w, h, aa);
    const r = this.frame;
    if (r.samples !== msaa) {
      r.dispose();
      r.samples = msaa;
    }
    r.setSize(w, h);
    for (const buf of this.glow) buf.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
    this.finish.uniforms.pixel.value.set(1 / w, 1 / h);
    this.finish.uniforms.aspectRatio.value = w / h;
    this.cut = true;
  }
  draw(cam, dt, options, lighting) {
    this.indirect.lens(cam);
    this.temporal.restore(cam);
    const { renderer: r, glow: g, finish, soften, quad, eye } = this;
    const u = finish.uniforms;
    const useBloom = options.bloom && this.float;
    this.current.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.inverse.copy(this.current).invert();
    u.lastFromHere.value.multiplyMatrices(this.history, this.inverse);
    u.shutter.value =
      this.cut || !options.blur ? 0 : Math.min(1.35, 0.0087 / Math.max(dt, 0.0001)) * options.blur;
    u.exposure.value = options.exposure * (1 + (options.adaptation || 0) * 0.493);
    u.bloom.value = useBloom ? options.bloom : 0;
    u.fade.value = options.fade;
    u.noiseTime.value = (u.noiseTime.value + 1) % 173;
    const clouds = this.weather?.draw(cam, this.frame);
    u.suspended.value = clouds ?? null;
    u.mist.value = clouds ? (this.weather.following ? 2 : 1) : 0;
    const radiance = this.indirect.draw(cam, lighting);
    const f = this.temporal.integrate(dt, radiance);
    u.source.value = f.texture;
    if (dt >= 0) {
      this.history.copy(this.current);
      this.cut = false;
    }
    if (useBloom) {
      quad.material = soften;
      for (let i = 0; i < 3; i++) {
        const src = i ? g[1 - (i % 2)] : f,
          buf = g[i % 2];
        const d = [1.12, 1.37, 2.55][i];
        soften.uniforms.source.value = src.texture;
        soften.uniforms.stepUV.value.set(d / src.width, d / src.height);
        soften.uniforms.extract.value = i === 0 ? 1 : 0;
        r.setRenderTarget(buf);
        r.render(quad, eye);
      }
    }
    r.setRenderTarget(null);
    quad.material = finish;
    r.render(quad, eye);
  }
}
