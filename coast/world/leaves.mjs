import * as T from '../vendor/engine.mjs';
import { projectors } from '../view/projectors.mjs';
import { lighting } from '../view/light.mjs';
import { unit } from '../view/stage.mjs';
import { shaderPair } from '../view/instances.mjs';

export const wind = /*glsl*/ `
vec3 sway(vec3 p,float seconds,float wt,float wave){
  float a=sin(dot(p.xz,vec2(-.24,.17))+seconds*1.97);
  float b=sin(wave*2.37+dot(p,vec3(-.821,.541,.36))+seconds*3.27);
  float c=sin(dot(p.xz,vec2(-.095,.051))+seconds*.71);
  return p+wt*vec3(.063,.024,.034)*vec3(a+.51*b+.73*c,b+.23*a,a-b*.63+.58*c);
}
`;
export const dissolve = /*glsl*/ `
float stipple(){
 return fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
}
void transition(float coverage){
 if(coverage<1.){
   float p=stipple();
   if(coverage<0.?p<1.+coverage:p>=coverage)discard;
 }
}
`;
const shared = /*glsl*/ `
attribute vec4 place;
attribute vec4 turns;
attribute vec4 tuning;
uniform float clockSeconds;
varying vec3 wp;
varying vec4 ink;
varying vec4 shape;
varying vec3 st;
varying float amount;
vec2 rotateXZ(vec2 v){
 return mat2(turns.x,turns.y,-turns.y,turns.x)*(v*vec2(1.,sign(turns.w)));
}
`;
const treeVertex = /*glsl*/ `
${shared}
${wind}
attribute vec4 axisAO;
attribute vec4 retreat;
attribute vec4 finish;
attribute vec4 surface;
void main(){
 vec3 point=mix(position,retreat.xyz,tuning.w);
 vec3 offset=vec3(0.);
 offset.xz=rotateXZ(point.xz);
 offset.y=point.y*turns.z;
 float radial=length(point.xz);
 float hill=dot(offset.xz,tuning.yz);
 float depth=max(radial-.82,0.);
 offset.y+=(1.-smoothstep(.017,1.41,point.y))*(min(hill,.71*hill)-turns.z*(.096*depth*depth+.18*depth));
 wp=place.xyz+offset;
 wp=sway(wp,clockSeconds,surface.x*turns.z,offset.y*.21);
 vec3 n=axisAO.xyz*2.-1.;
 n.xz=rotateXZ(n.xz)/dot(turns.xy,turns.xy);
 n.y/=turns.z;
 shape=vec4(normalize(n),mix(axisAO.w,retreat.w,tuning.w));
 st=vec3(uv,floor(finish.w*255.+.5));
 float warm=abs(turns.w)-1.;
 ink=vec4(pow(finish.rgb,vec3(2.2))*place.w*vec3(1.+warm,1.,1.-warm*.51),surface.y);
 amount=tuning.x;
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}
`;
export const leafLighting = /*glsl*/ `
vec3 foliage(vec3 albedo,vec3 n,vec3 v,float ao,float light,float translucence){
 float nl=dot(n,sun);
 float behind=pow5(sat(dot(-v,sun)));
 float edge=pow5(1.-abs(dot(n,v)));
 vec3 tint=vec3(1.24,1.07,.67);
 vec3 scatter=translucence*tint*((.086+.426*behind)*(.23+.77*ao)+.216*sat(-nl));
 vec3 direct=sunColor*light*(.89*sat(nl)*(.51+.49*ao)+scatter);
 vec3 scatterFill=ambient(n)*(.915*ao+.064);
 vec3 sheen=vec3(.012,.016,.019)*ao*(.21+.79*edge);
 return albedo*(scatterFill+direct)+sheen*translucence;
}
`;
const treeFragment = /*glsl*/ `
${lighting}
${projectors}
${dissolve}
${leafLighting}
uniform highp sampler2DArray sprays;
uniform highp sampler2DArray bark;
varying vec3 wp;
varying vec4 ink;
varying vec4 shape;
varying vec3 st;
varying float amount;
vec3 perturb(vec3 n,vec2 detail){
  vec3 a=dFdx(wp),b=dFdy(wp);
  vec2 s=dFdx(st.xy),t=dFdy(st.xy);
  vec3 f=cross(b,n),g=cross(n,a);
  vec3 u=f*s.x+g*t.x;
  vec3 v=f*s.y+g*t.y;
  float inv=inversesqrt(max(1.e-18,max(dot(u,u),dot(v,v))));
  return normalize(n+(u*detail.x+v*detail.y)*inv);
}
void main(){
  transition(amount);
  vec3 profile=vec3(1.);
  bool leaf=st.z>3.5;
  if(leaf){
    profile=texture(sprays,vec3(st.xy,st.z-4.),-.694).rgb;
    float threshold=mix(.476,.341,smoothstep(18.,112.,distance(cameraPosition,wp)));
    if(profile.g<threshold)discard;
  }
  #ifdef SHADOW
   gl_FragColor=vec4(1.);
  #else
  vec3 v=normalize(cameraPosition-wp),n=normalize(shape.xyz);
  float ao=shape.w;
  vec3 tint=ink.xyz;
  float shade=visibility(wp,n);
  vec3 color;
  if(leaf){
   float vein=smoothstep(.159,.417,profile.b/profile.g);
   float l=clamp(profile.r/profile.g,0.,1.1);
   tint=mix(tint,vec3(.154,.101,.061),vein*.91);
   tint*=max(.095,-.541+2.593*l);
   ao*=mix(.46,1.,ink.w)*(.57+.61*l);
   shade*=sat(1.747*l-.311);
   color=foliage(tint,n,v,ao,shade,1.-.721*vein);
  }else{
   if(lightPass<.5){
    vec3 wood=texture(bark,st).rgb;
    float base=dot(wood,vec3(.299,.587,.114));
    tint*=max(.164,1.+(base-.5)*2.52);
    n=perturb(n,(wood.rb-base)*2.13);
   }
   color=diffuse(tint,ao,n,shade);
   color+=sunColor*ggx(vec3(.027),.82,n,v)*sat(dot(n,sun))*shade;
  }
  if(skyLight.y>.5&&distance(wp,cameraPosition)<132.)color+=tint*ao*runningLights(wp,n,.0)*.72;
  color+=ao*lanterns(wp,n,v,tint,vec3(.019),.716);
  gl_FragColor=vec4(atmosphere(color,wp),0.);
  #endif
}
`;

// Distant tree views are sampled relative to the specimen's original
// heading. The capture is cylindrical and remains vertical on hills.
const groveVertex = /*glsl*/ `
${shared}
uniform vec3 sun;
varying vec4 plane;
void main(){
  #ifdef SHADOW
    vec2 look=normalize(sun.xz);
  #else
    vec2 look=normalize(cameraPosition.xz-place.xz);
  #endif
  float d=sign(turns.w);
  vec2 local=vec2(dot(look,turns.xy),dot(look,vec2(-turns.y,turns.x))*d);
  float key=atan(local.y,local.x)*1.273239545+8.;
  vec2 right=vec2(look.y,-look.x);
  wp=place.xyz;
  wp.y+=position.y*tuning.z;
  wp.xz+=position.x*tuning.y*right*d;
  st=vec3(uv.x,1.-uv.y,tuning.w);
  plane=vec4(right*d,look);
  shape=vec4(mod(floor(key),8.),mod(floor(key)+1.,8.),smoothstep(.16,.84,fract(key)),tuning.y);
  float warm=abs(turns.w)-1.;
  ink=vec4(place.w*vec3(1.+warm,1.,1.-warm*.51),1.);
  amount=tuning.x;
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}
`;
const groveFragment = /*glsl*/ `
${lighting}
${projectors}
${dissolve}
${leafLighting}
uniform sampler2D canopy;
varying vec3 wp;
varying vec4 ink;
varying vec4 shape;
varying vec3 st;
varying vec4 plane;
varying float amount;
void main(){
  transition(amount);
  vec2 stride=vec2(.125,.0625);
  // Limit the footprint near cell boundaries. At the horizon the
  // mip filter should never average a tree with its neighbour.
  vec2 p=clamp(st.xy,.014,.986);
  vec2 dx=dFdx(st.xy)*stride*.78;
  vec2 dy=dFdy(st.xy)*stride*.78;
  float d=max(.001,max(length(dx*vec2(1408.,2816.)),length(dy*vec2(1408.,2816.))));
  dx*=min(1.,8./d);dy*=min(1.,8./d);
  vec2 a=(p+vec2(shape.x,st.z))*stride;
  vec2 b=(p+vec2(shape.y,st.z))*stride;
  vec2 lower=vec2(.0,.5);
  vec3 f0=textureGrad(canopy,a+lower,dx,dy).rgb;
  vec3 f1=textureGrad(canopy,b+lower,dx,dy).rgb;
  vec3 relief=mix(f0,f1,shape.z);
  float mask=relief.g;
  if(min(min(st.x,st.y),min(1.-st.x,1.-st.y))<.004)discard;
  if(mask<.385)discard;
  #ifdef SHADOW
    gl_FragColor=vec4(1.);
  #else
    vec3 tex=mix(textureGrad(canopy,a,dx,dy).rgb,textureGrad(canopy,b,dx,dy).rgb,shape.z)/mask;
    vec3 tint=ink.xyz*pow(clamp(tex,vec3(.042),vec3(.81)),vec3(2.2));
    vec2 tangent=clamp(2.*relief.rb/mask-1.,-1.,1.);
    vec3 n;
    n.y=tangent.y;
    n.xz=plane.xy*tangent.x+plane.zw*sqrt(max(.031,1.-dot(tangent,tangent)));
    n=normalize(n);
    vec3 v=normalize(cameraPosition-wp);
    float treeLight=.79-.273*smoothstep(.3,.82,p.y);
    float body=(1.-smoothstep(.37,.79,p.y))*shape.w;
    vec3 samplePoint=wp+v*(body*(.15+.24*tangent.x-.12*tangent.y));
    vec3 farP=(farMatrix*vec4(samplePoint+sun*.42,1.)).xyz*.5+.5;
    float zone=mapEdge(farP);
    float reach=zone>.001?texture(sunFar,farP):1.;
    if(zone<.999)reach=mix(distantLight(samplePoint,n),reach,zone);
    vec3 c=foliage(tint*vec3(.94,1.,1.02),n,v,.924,treeLight*(.071+.929*reach),.34);
    if(distance(wp,cameraPosition)<147.) c+=lanterns(wp,n,v,tint,vec3(.016),.77)*.72;
    gl_FragColor=vec4(atmosphere(c,wp),0.);
  #endif
}
`;

export function forestMaterials(stage, { sprays, bark, canopy }) {
  const uniforms = { ...stage.uniforms, sprays: unit(sprays), bark: unit(bark), canopy: unit(canopy) };
  return {
    specimen: shaderPair({
      side: T.DoubleSide,
      uniforms,
      vertexShader: treeVertex,
      fragmentShader: treeFragment,
    }),
    grove: shaderPair({
      side: T.DoubleSide,
      uniforms,
      vertexShader: groveVertex,
      fragmentShader: groveFragment,
    }),
  };
}
