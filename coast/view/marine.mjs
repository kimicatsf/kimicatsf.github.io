import { highLayer } from './weather.mjs';
import * as T from '../vendor/engine.mjs';

// At the Golden Gate, cooler air over the Pacific passes between two
// headlands. Model the low stratus at a different scale from the aerosol
// in the first 200 m. Extinction and sunlit fraction need separate depth
// distributions. They are shared by backlit, side-lit and shaded views.
export const banks = [195, 309, 474, 704, 1032, 1494, 2156, 3056];
const depths = /* glsl */ `
const vec4 bay=vec4(${banks
  .slice(0, 4)
  .map((v) => v.toFixed(1))
  .join(',')});
const vec4 ocean=vec4(${banks
  .slice(4)
  .map((v) => v.toFixed(1))
  .join(',')});
const float startRange=86.;
`;

const traverse = /* glsl */ `
${highLayer}
${depths}
varying vec2 st;
layout(location=1) out highp vec4 farCloud;
layout(location=2) out highp vec4 nearLight;
layout(location=3) out highp vec4 farLight;
uniform highp sampler3D turbulence;
uniform sampler2D cloudChart;
uniform vec3 stratus;
uniform vec4 gate;
uniform vec3 origin;
uniform mat4 eyeToWorld;
uniform vec2 span;
uniform vec2 principal;
uniform float clockSeconds;
uniform vec3 sun;
uniform mat4 wideMatrix;
uniform highp sampler2DShadow sunWide;
uniform float phase;
uniform int slices;

vec2 local(vec2 p){
 vec2 v=p-gate.xy;
 return vec2(dot(v,gate.zw),dot(v,vec2(-gate.w,gate.z)));
}

float marineLayer(vec3 p){
 vec2 a=local(p.xz);
 float channel=smoothstep(stratus.z,stratus.z+296.,a.x);
 channel*=(1.-smoothstep(1780.,2970.,a.x))*(1.-smoothstep(-340.,963.,a.y));
 float pacific=(1.-smoothstep(-1710.,-1270.,a.y))*(1.-smoothstep(590.,2103.,-a.x));
 return max(channel,pacific);
}

vec2 weather(vec3 p){
 // Two horizontal time scales, with shorter filaments lifting along
 // the top of the layer. Keep an open channel against the south bluff.
 float weather=marineLayer(p);
 if(weather<=.0)return vec2(0.);
 vec3 wind=vec3(4.58,0.,1.314)*clockSeconds;
 vec3 q=p-wind;
 float ceiling=textureLod(cloudChart,.000317*q.xz+vec2(.147,.316),.59).r;
 float eddy=textureLod(cloudChart,mat2(.43,.91,-.91,.43)*(p-1.238*wind).xz*.000987+vec2(.661,.027),1.6).r;
 float cap=weather*stratus.y*clamp(.633+1.34*(ceiling-.5)+.268*(eddy-.5),.02,1.23);
 float band=stratus.y*.207+7.;
 float depth=cap-p.y;
 if(depth<-band)return vec2(0.);
 vec3 curl=(q-vec3(.47,.168,.195)*clockSeconds)*vec3(.00076,.00117,.00074);
 float edge=texture(turbulence,curl+.17).r-.5;
 float fray=texture(turbulence,vec3(curl.yzx*2.52+edge*.14)).r-.5;
 float combined=depth+band*(edge*1.12+fray*.46);
 float m=smoothstep(-.226*band,.573*band,combined);
 float base=smoothstep(-11.,13.,p.y+4.+edge*18.);
 float fill=m*base*weather*smoothstep(.06,.57,ceiling);
 return vec2(fill,clamp(combined/max(1.,cap),.0,1.));
}

float cover(vec3 p,float lod){
 vec2 sampleAt=p.xz-vec2(4.58,1.314)*clockSeconds;
 float field=textureLod(cloudChart,.000317*sampleAt+vec2(.147,.316),lod).r;
 float top=marineLayer(p)*stratus.y*max(.04,.633+1.34*(field-.5));
 float rim=stratus.y*.108+4.92*lod;
 return smoothstep(-rim,rim,top-p.y)*smoothstep(.07,.572,field);
}

float illumination(vec3 p,vec2 f,float back){
 vec3 coord=(wideMatrix*vec4(p,1.)).xyz;
 float shadow=1.;
 if(max(abs(coord.x),abs(coord.y))<.999)shadow=texture(sunWide,coord*.5+.5);
 // Increase the footprint as the cone opens. The three exponential
 // terms approximate increasing orders of secondary scattering.
 float path=7.1*f.x+26.*cover(p+sun*18.,.62);
 path+=58.*cover(p+sun*58.,1.27);
 path+=112.*cover(p+sun*146.,2.21);
 path+=191.*cover(p+sun*284.,3.1);
 float optical=path*stratus.x;
 vec3 pass=exp(-optical*vec3(1.57,.629,.174));
 float energy=dot(pass,vec3(.662,.238,.1));
 float rim=1.-.513*(1.-back)*exp(-f.x*2.49);
 float indirect=1.-.48*smoothstep(.04,.912,f.y);
 return (.22+.78*shadow)*rim*energy*indirect*overhead(p,sun);
}

void main(){
 vec3 ray=normalize(mat3(eyeToWorld)*vec3((st*2.-1.+principal)*span,-1.));
 vec4 a=vec4(0.),b=vec4(0.),c=vec4(0.),d=vec4(0.);
 float path=startRange;
 float back=max(0.,dot(sun,ray));
 float opacity=0.,light=0.;
 float offset=fract(52.9827*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+.618034*phase);
 // Once the ray is above the inversion or under the waves no more fog
 // can contribute. Save the last cumulative sample in all outer shells.
 float limit=ray.y>0.?(stratus.y*1.6+14.-origin.y)/ray.y:(-11.-origin.y)/min(-.00001,ray.y);
 for(int k=0;k<8;k++){
    float last=k<4?bay[k]:ocean[k-4];
    if(path<limit&&opacity<.997){
       float stepSize=(last-path)/float(slices);
       float t=path+stepSize*(.136+.728*offset);
       for(int j=0;j<slices;j++){
          if(t>=limit||opacity>.997)break;
          vec3 p=origin+ray*t;
          t+=stepSize;
          if(p.y<0.)continue;
          vec2 f=weather(p);
          if(f.x<=.001)continue;
          float absorb=(1.-opacity)*(1.-exp(-f.x*stepSize*stratus.x));
          light+=absorb*illumination(p,f,back);
          opacity+=absorb;
       }
    }
    if(k<4){a[k]=opacity;c[k]=light;}
    else{b[k-4]=opacity;d[k-4]=light;}
    path=last;
    offset=fract(offset+.381966);
 }
 gl_FragColor=a;
 farCloud=b;
 nearLight=c;
 farLight=d;
}
`;

export const marine = /* glsl */ `
${depths}
uniform sampler2D innerBank;
uniform sampler2D outerBank;
uniform sampler2D brightNear;
uniform sampler2D brightFar;
uniform float layerOn;
uniform vec3 polar;
vec3 marineLight(vec3 c,float len,float angle){
 if(layerOn<.5||len<=startRange)return c;
 vec2 uv=gl_FragCoord.xy/dimensions;
 vec4 x=texture2D(innerBank,uv);
 vec4 y=texture2D(brightNear,uv);
 vec4 q=vec4(startRange,bay.xyz);
 vec4 w=clamp((len-q)/(bay-q),0.,1.);
 float opacity=dot(x-vec4(0.,x.xyz),w);
 float light=dot(y-vec4(0.,y.xyz),w);
 if(len>bay.w){
    vec4 a=texture2D(outerBank,uv);
    vec4 b=texture2D(brightFar,uv);
    q=vec4(bay.w,ocean.xyz);
    w=clamp((len-q)/(ocean-q),0.,1.);
    opacity+=dot(a-vec4(x.w,a.xyz),w);
    light+=dot(b-vec4(y.w,b.xyz),w);
 }
 float face=max(0.,angle);
 float forward=pow(face,4.);
 vec3 shade=polar*(1.+.397*forward);
 float white=.217+.292*face+.206*phaseHG(angle,.539)+.036*phaseHG(angle,.82);
 return mix(c,shade,opacity)+incident*(light*white);
}
`;

const unit = (value) => ({ value });
export class Marine {
  constructor(airlight, factory) {
    this.airlight = airlight;
    this.material = factory(traverse);
    const target = (this.target = new T.WebGLRenderTarget(1, 1, {
      count: 4,
      type: T.HalfFloatType,
      depthBuffer: false,
    }));
    this.uniforms = {
      innerBank: unit(target.textures[0]),
      outerBank: unit(target.textures[1]),
      brightNear: unit(target.textures[2]),
      brightFar: unit(target.textures[3]),
      polar: unit(new T.Vector3(0.143, 0.18, 0.262)),
      layerOn: unit(0),
    };
    this.slices = unit(7);
  }
  resize(w, h, quality, enabled) {
    const gap = quality === 'ultra' ? 4.46 : 6.34;
    this.slices.value = quality === 'ultra' ? 11 : 6;
    this.target.setSize(enabled ? Math.ceil(w / gap) : 1, enabled ? Math.ceil(h / gap) : 1);
  }
  bind(lighting) {
    if (this.source === lighting) return;
    Object.assign(this.material.uniforms, lighting, this.airlight.local, { slices: this.slices });
    this.source = lighting;
  }
  draw(lighting) {
    const { material, airlight, target, uniforms } = this;
    uniforms.layerOn.value = 0;
    if (!lighting?.gate?.value.w || !lighting.cloudChart.value || lighting.stratus.value.x <= 0) return;
    const { renderer, quad, eye } = airlight.film;
    this.bind(lighting);
    uniforms.layerOn.value = 1;
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(quad, eye);
  }
}
