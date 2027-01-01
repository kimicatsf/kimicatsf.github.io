import { readShade } from './shade.mjs';
import { projectors } from '../view/projectors.mjs';
import { lighting } from '../view/light.mjs';

export const earthVertex = /* glsl */ `
attribute vec4 hillside;
varying vec3 wp;
varying vec3 slope;
varying vec4 mixField;
void main(){
  wp=position;
  slope=normal*2.-1.;
  mixField=hillside;
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}
`;

export const naturalRock = /* glsl */ `
uniform sampler2D strataMap;
uniform sampler2D grassMap;
uniform sampler2D pebbles;
vec3 roughMap(vec3 p){
  float l=dot(p,vec3(.299,.587,.114));
  return vec3((p.rb-l)*1.88,l-.50);
}
vec3 triWeight(vec3 n){
  vec3 a=n*n;
  a*=a;
  return a/max(.0001,a.x+a.y+a.z);
}
vec4 rockSurface(vec3 p,vec3 n,float scale) {
  vec3 w=triWeight(n);
  vec3 uv=p*scale;
  // A small dip in the bedding planes carries across the projections.
  uv.y+=.18*uv.x+.093*uv.z;
  vec3 ax=roughMap(texture2D(strataMap,uv.zy).rgb);
  vec3 ay=roughMap(texture2D(strataMap,uv.xz).rgb);
  vec3 az=roughMap(texture2D(strataMap,uv.xy).rgb);
  vec3 perturb=vec3(0.,ax.y,ax.x)*w.x+vec3(ay.x,0.,ay.y)*w.y+vec3(az.xy,0.)*w.z;
  return vec4(perturb,dot(w,vec3(ax.z,ay.z,az.z)));
}
vec3 rocks(vec3 p,vec3 n,vec3 v,float moisture,float cavity,vec4 r,float shade){
  vec3 mineral=roughMap(texture2D(grassMap,(p.xz+p.y*vec2(.19,.67))*.046).rgb);
  vec3 clay=mix(vec3(.139,.116,.096),vec3(.231,.153,.084),
    sat(.45+.72*mineral.y+moisture*.4));
  vec3 streak=roughMap(texture2D(grassMap,vec2(p.x+.52*p.z,p.y-.16*p.x)*.129).rgb);
  float washed=smoothstep(.151,.671,.51*streak.y+.86*mineral.x+.59*n.y);
  clay=mix(clay,vec3(.084,.097,.091),washed*.86);
  vec3 color=clay*max(.12,1.+2.53*r.w+.76*mineral.z+.91*streak.z);
  float dark=1.-smoothstep(.21,2.+mineral.y,p.y);
  color*=1.-.66*dark;
  vec3 bump=normalize(n+r.xyz*.87);
  return groundLight(max(vec3(.011),color),.89-dark*.52,cavity,bump,v,shade);
}
`;

export const earthFragment = /* glsl */ `
${lighting}
${projectors}
${naturalRock}
${readShade}
varying vec3 wp;
varying vec3 slope;
varying vec4 mixField;
void main(){
  if(lightPass>2.5&&wp.y<0.)discard;
  vec3 n=normalize(slope);
  vec3 v=normalize(cameraPosition-wp);
  float shade=visibility(wp,n);
  // The contact print is projected vertically. A cliff can rise
  // unsheltered many metres above the stone at its foot.
  float contact=rootShade(wp)*smoothstep(.03,.691,n.y);
  float ao=mixField.x*(1.-.92*contact);
  shade*=1.-.72*contact;
  float dry=mixField.y;
  float bare=mixField.z;
  float verge=mixField.w;
  vec3 l=roughMap(texture2D(grassMap,wp.xz*.008).rgb);
  vec3 m=roughMap(texture2D(grassMap,(wp.xz+.3*wp.y)*.035).rgb);
  float drought=sat(.67*dry+.23+.71*l.x+.56*m.x-.34*l.y);
  float cliff=1.-smoothstep(.66,.911,n.y+.116*l.y+.117*m.z);
  cliff=max(cliff,1.-smoothstep(.41,4.+l.y,wp.y));
  vec3 vegetation=mix(vec3(.063,.081,.032),vec3(.295,.209,.089),drought);
  vegetation=mix(vegetation,vec3(.052,.038,.017),.83*contact);
  vegetation*=max(.43,1.+.64*l.z+.74*m.z-.63*m.y);
  vec3 c;
  if(lightPass>.5){
    vec3 col=mix(vegetation,vec3(.146,.114,.086),cliff);
    c=diffuse(col,ao,n,shade);
  }else{
    vec3 f=roughMap(texture2D(grassMap,wp.xz*.182).rgb);
    vec3 s=roughMap(texture2D(pebbles,wp.xz*.303).rgb);
    float exposed=smoothstep(.43,1.,bare+.69*f.y+.76*m.y+.55*l.y);
    exposed=max(exposed,sat(verge+.11*s.z));
    vec3 stone=vec3(.181,.134,.085)*max(.3,1.+s.z*.94);
    vec3 earth=mix(vegetation*max(.4,1.+f.z*1.37),stone,exposed);
    vec3 surface=normalize(n+vec3(s.x,0.,s.y)*(.41+.37*exposed));
    vec3 grass=groundLight(earth,.92,ao,surface,v,shade);
    c=grass;
    if(cliff>.01){
      vec4 r=rockSurface(wp,n,.092);
      vec4 chips=rockSurface(wp,n,.327);
      r.xyz+=.42*chips.xyz;
      r.w+=.31*chips.w;
      c=mix(grass,rocks(wp,n,v,bare,ao,r,shade),cliff);
    }
  }
  if(skyLight.y>.5&&distance(wp,cameraPosition)<158.)c+=vegetation*ao*runningLights(wp,n,.0);
  if(distance(wp,cameraPosition)<162.) c+=ao*lanterns(wp,n,v,vegetation,vec3(.018),.886);
  gl_FragColor=vec4(atmosphere(c,wp),0.);
}
`;
