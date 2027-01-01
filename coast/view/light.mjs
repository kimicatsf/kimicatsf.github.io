// Shared light transport for the sky, terrain, road and painted bodywork.
// Scene shaders return linear radiance. The display transform runs once.
import { localLights } from './lanterns.mjs';
import { highLayer } from './weather.mjs';
export const air = /* glsl */ `
${highLayer}
uniform vec3 sun;
uniform vec3 sunColor;
uniform sampler2D skyMap;
uniform vec2 skyCoord;
uniform float airDensity;
uniform float clockSeconds;
const float PI=3.141592654;
float sat(float t){ return clamp(t,0.,1.); }
float pow5(float x){ float s=x*x; return s*s*x; }
float luma(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
float noise12(vec2 v){
  vec3 p = fract(v.xyx * vec3(.1031,.11369,.13787));
  p += dot(p,p.yzx+19.19);
  return fract((p.x+p.y)*p.z);
}
vec3 horizon(float scatter) {
  float glow=scatter*scatter*scatter;
  vec3 morning=vec3(.338,.426,.555)+glow*vec3(.57,.22,-.07)+pow(glow,5.)*vec3(1.98,.57,-.094);
  vec3 daytime=vec3(.716,.903,1.113)+glow*vec3(.376,.318,.233);
  vec3 dusk=vec3(.079,.099,.187)+glow*vec3(.112,.033,.026)+pow(glow,5.)*vec3(.522,.119,.035);
  vec3 c=mix(mix(morning,daytime,skyLight.x),dusk,skyLight.y);
  return mix(c,mix(2.*c/(vec3(2.5)+c),vec3(.72,.848,.963)*luma(c)*.75,.406),shower);
}
vec3 skyRadiance(vec3 d,float lod) {
  float r=length(d-sun);
  vec3 q=d;
  // Translation across the upper deck. Keep the residual morning
  // glow anchored as the less strongly lit clouds drift past.
  float strength=mix(smoothstep(.071,.431,r)*.537,1.,skyLight.x);
  vec2 move=cameraPosition.xz-skyDrift.xy;
  vec2 shift=move*max(0.,d.y)-d.xz*cameraPosition.y;
  q.xz+=shift*(strength/skyDrift.z);
  q=normalize(q);
  float v=asin(clamp(q.y,0.,1.))*(2./PI);
  v=(v*skyCoord.y)/(1.+(skyCoord.y-1.)*v);
  float u=atan(q.z,q.x)/(2.*PI)+skyCoord.x;
  vec3 p=textureLod(skyMap,vec2(u,v),lod).rgb;
  vec3 c=(exp2(7.*p)-1.)*.125;
  float cosine=max(dot(sun,d),0.);
  if(skyLight.x>.5){
    c*=vec3(.937,1.046,1.148);
    c+=vec3(1.53,1.414,1.14)*exp(-r*14.);
  }else{
    // The morning capture includes a broad halo. Replace its clipped
    // centre before drawing the solar disc and tracing our lens.
    vec3 surrounding=vec3(1.83,1.886,1.741)*(1.+clamp((sun.y-d.y)*5.,-.322,.316));
    c=mix(surrounding,c,smoothstep(.035,.092,r));
    c*=mix(vec3(1.38,1.57,1.88),vec3(2.54,1.65,.88),pow(cosine,3.));
    c*=mix(vec3(.88,.97,1.04),vec3(1.24,.93,.62),pow(cosine,7.));
    if(skyLight.y>.5){
      c*=mix(vec3(.054,.083,.172),vec3(.185,.142,.237),pow(cosine,7.));
      c*=1.-.615*smoothstep(.06,.4,d.y);
    }
  }
  if(shower>.5){
    float light=luma(c);
    vec3 deck=vec3(.746,.865,.972)*skyFill*.328;
    float altitude=smoothstep(.013,.729,d.y);
    // Retain a break in the cloud at the lower edge.
    vec3 scattering=mix(c,vec3(.73,.875,.985)*light,.32+.28*altitude);
    c=mix(.71*scattering/(1.+.39*light),deck,.197+.176*altitude);
  }
  c=mix(horizon(cosine),c,smoothstep(-.018,mix(.185,.103,skyLight.x),d.y));
  return min(c,vec3(18.));
}
vec3 sky(vec3 d){
  vec3 c=skyRadiance(d,0.);
  float r=length(d-sun);
  float disc=47.*(1.-smoothstep(.004,.00532,r))+.00195/(r*r+.00039);
  vec3 hue=mix(vec3(1.,.811,.552),vec3(1.,.979,.953),skyLight.x);
  return c+hue*disc*skyLight.z*overhead(cameraPosition,sun);
}
vec3 hazeColor(vec3 dir) {
  return horizon(max(dot(dir,sun),0.));
}
vec3 atmosphere(vec3 col,vec3 point) {
  vec3 dp=point-cameraPosition;
  float len=max(.05,length(dp));
  vec3 d=dp/len;
  float z=.5*(point.y+cameraPosition.y);
  float layer=mix(1.23,.52,smoothstep(3.,116.,z));
  float air=airDensity*len*layer;
  float a=1.-exp(-air*(.451+.42*smoothstep(.035,1.83,air)));
  return mix(col,hazeColor(d)*mix(.62,1.,smoothstep(0.,2.,air)),sat(a));
}
`;

export const lighting = /* glsl */ `
${air}
${localLights}
uniform highp sampler2DShadow sunNear;
uniform highp sampler2DShadow sunFar;
uniform mat4 nearMatrix;
uniform mat4 farMatrix;
uniform vec4 shadowScale;
uniform highp sampler2DShadow sunWide;
uniform mat4 wideMatrix;
uniform float wideStep;
uniform float lightPass;
float pcf(highp sampler2DShadow field,vec3 coord,float texel) {
  vec2 v=vec2(.92388,.38268)*texel;
  vec2 u=vec2(-v.y,v.x);
  float shade=texture(field,coord)*2.;
  shade+=texture(field,coord+vec3(v*1.25,0.));
  shade+=texture(field,coord-vec3(v*1.25,0.));
  shade+=texture(field,coord+vec3(u*1.25,0.));
  shade+=texture(field,coord-vec3(u*1.25,0.));
  shade+=texture(field,coord+vec3(.88*(u+v),0.));
  shade+=texture(field,coord-vec3(.88*(u+v),0.));
  shade+=texture(field,coord+vec3(.88*(u-v),0.));
  shade+=texture(field,coord-vec3(.88*(u-v),0.));
  return shade*.1;
}
float mapEdge(vec3 p) {
  vec3 edge=abs(p*2.-1.);
  return 1.-smoothstep(.84,.997,max(max(edge.x,edge.y),edge.z));
}
float distantLight(vec3 p,vec3 n){
  vec3 q=(wideMatrix*vec4(p+(n*1.256+sun*.69)*wideStep,1.)).xyz*.5+.5;
  return mix(1.,texture(sunWide,q),mapEdge(q));
}
float visibility(vec3 p,vec3 n) {
  float cloudLight=overhead(p,sun);
  if(lightPass>.5)return cloudLight;
  float slope=1.-max(dot(n,sun),.0);
  vec3 nearP=(nearMatrix*vec4(p+(n*sqrt(slope)*2.38+sun*.54)*shadowScale.z,1.)).xyz*.5+.5;
  float a=mapEdge(nearP);
  float value=1.;
  if(a>.001)value=pcf(sunNear,nearP,shadowScale.x);
  if(a>.999)return value*cloudLight;
  vec3 farP=(farMatrix*vec4(p+(n*sqrt(slope)*1.32+sun*.55)*shadowScale.w,1.)).xyz*.5+.5;
  float b=mapEdge(farP);
  float distant=b<.999?distantLight(p,n):1.;
  if(b>.001)distant=mix(distant,pcf(sunFar,farP,shadowScale.y),b);
  return mix(distant,value,a)*cloudLight;
}
vec3 ambient(vec3 n) {
  // Cool open sky and warm bounce from the landscape.
  vec3 fill=mix(vec3(.146,.114,.092),vec3(.364,.46,.611),sat(n.y*.51+.49));
  return (fill+vec3(.083,.068,.04)*max(0.,dot(n,sun)))*skyFill;
}
vec3 ggx(vec3 f0,float roughness,vec3 n,vec3 v) {
  vec3 h=normalize(sun+v);
  float nh=max(dot(n,h),0.),vh=max(dot(v,h),0.);
  float nl=max(dot(n,sun),0.),nv=max(dot(n,v),.001);
  float a=max(.0028,roughness*roughness),a2=a*a;
  float k=nh*nh*(a2-1.)+1.;
  float d=a2/(k*k);
  float vis=.5/max(.0001,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
  return min(vec3(35.),mix(f0,vec3(1.),pow5(1.-vh))*(vis*d));
}
vec3 diffuse(vec3 base,float ao,vec3 n,float sunVis) {
  return base*(ambient(n)*ao+max(dot(n,sun),0.)*sunVis*sunColor);
}
vec3 groundLight(vec3 base,float roughness,float ao,vec3 n,vec3 v,float sunVis) {
  float nl=max(dot(n,sun),0.);
  float nv=max(dot(n,v),0.);
  vec3 c=diffuse(base,ao,n,sunVis);
  vec3 f0=vec3(.035);
  c+=sunColor*(nl*sunVis)*ggx(f0,roughness,n,v)*mix(.45,.92,nv);
  float fresnel=.036+.24*pow5(1.-nv);
  c+=ambient(vec3(0.,1.,0.))*fresnel*ao*(1.-.81*roughness);
  return c;
}
`;
