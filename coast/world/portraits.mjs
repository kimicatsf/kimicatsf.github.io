import { seats } from './seats.mjs';
const poses = seats
  .map(([layer, ...p], i) => `if(abs(layer-${layer}.)<.5){plate=${32 + i}.;return vec4(${p.join(',')});}`)
  .join('\n  ');

export const windowSeat = /*glsl*/ `
vec4 chair(float layer,out float plate){
  ${poses}
  plate=-1.;
  return vec4(0.);
}
vec4 tileAt(float r,vec2 xy,float plate,float lod){
  if(max(abs(xy.x),abs(xy.y))>.495)return vec4(0.);
  vec2 tile=vec2(mod(r,4.),3.-floor(r*.25));
  float halfS=.497-.00625*exp2(lod);
  return textureLod(rooms,vec3((tile+.5+clamp(xy,-halfS,halfS))*.25,plate),lod);
}
vec4 angleAt(vec2 view,vec3 rel,vec3 d,float plate,float lod){
  // Each view is orthographic with a common world-space origin.
  vec2 a=(view-vec2(2.,1.))*vec2(.523598776,.383972436);
  vec2 sx=sin(a),cx=cos(a);
  vec3 n=vec3(sx.x*cx.y,-cx.x*cx.y,sx.y);
  vec3 side=vec3(cx.x,sx.x,0.);
  vec3 up=cross(n,side);
  // Approximate the oval of the face on the incident ray. Project
  // each of the four surrounding cameras through that same point.
  vec3 centre=vec3(0.,-.101,.017);
  vec3 pivot=rel-d*dot(rel-centre,d);
  float radius=length(pivot-centre);
  float front=.128*(1.-smoothstep(.024,.20,radius));
  vec3 q=pivot-d*front;
  vec2 uv=vec2(dot(q,side),dot(q,up));
  return tileAt(view.y*5.+view.x,uv,plate,lod);
}

vec4 portrait(vec2 p,vec2 slope,float layer,vec2 footprint,float depth,float range,float front){
  float plate;
  vec4 seat=chair(layer,plate);
  if(plate<0.)return vec4(0.);
  vec3 d=normalize(vec3(slope.x*4.8,1.,slope.y*4.));
  vec3 start=vec3(p.x*4.8,0.,p.y*4.+2.);
  vec3 rel=(start-seat.xyz)/seat.w;
  float along=-dot(rel,d);
  rel+=along*d;
  if(dot(rel,rel)>.248||along<0.)return vec4(0.);
  if(depth+seat.w*.47<seat.y)return vec4(0.);
  if(seat.y<1. && start.z+.22*d.z/d.y<.935)return vec4(0.);
  float lod=clamp(log2(max(.001,max(footprint.x*384.,footprint.y*320.)/seat.w)),0.,2.55);
  vec2 sampleAngles=vec2(atan(-d.x,d.y),asin(-d.z));
  vec2 st=clamp(sampleAngles/vec2(.523598776,.383972436)+vec2(2.,1.),vec2(0.),vec2(3.99999,1.99999));
  vec2 low=floor(st),f=fract(st);
  f=f*f*(3.-2.*f);
  vec4 a=mix(angleAt(low,rel,d,plate,lod),angleAt(low+vec2(1.,0.),rel,d,plate,lod),f.x);
  vec4 b=mix(angleAt(low+vec2(0.,1.),rel,d,plate,lod),angleAt(low+1.,rel,d,plate,lod),f.x);
  vec4 ink=mix(a,b,f.y);
  float fade=(1.-smoothstep(65.,98.,range))*smoothstep(.19,.34,front);
  return ink*fade;
}
`;
