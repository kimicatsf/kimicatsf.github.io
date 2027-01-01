import { lighting } from '../view/light.mjs';
import { naturalRock } from './earth.mjs';

export const stoneVertex = /* glsl */ `
attribute vec4 axisAO;
attribute vec4 finish;
attribute vec4 surface;
attribute vec4 center;
attribute vec4 basisX;
attribute vec4 basisY;
attribute vec4 basisZ;
attribute vec4 pigment;
varying vec3 wp;
varying vec4 plane;
varying vec4 info;
varying vec4 weathering;
varying vec4 lamina;
varying vec2 tc;
varying float skirt;
void main(){
 mat3 basis=mat3(basisX.xyz,basisY.xyz,basisZ.xyz);
 vec3 offset=basis*position;
 wp=center.xyz+offset;
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
 #ifndef SHADOW
 vec3 dir=(axisAO.xyz*2.-1.)/vec3(dot(basisX.xyz,basisX.xyz),dot(basisY.xyz,basisY.xyz),dot(basisZ.xyz,basisZ.xyz));
 plane=vec4(normalize(basis*dir),axisAO.w);
 info=vec4(pow(finish.xyz,vec3(2.2))*pigment.xyz,finish.w);
 weathering=vec4(center.w,basisX.w,basisY.w,basisZ.w);
 lamina=vec4(position*vec3(length(basisX.xyz),length(basisY.xyz),length(basisZ.xyz)),pigment.w);
 tc=uv;
 skirt=surface.r;
 #endif
}
`;

export const stoneFragment = /* glsl */ `
#ifdef SHADOW
void main(){gl_FragColor=vec4(1.);}
#else
${lighting}
${naturalRock}
varying vec3 wp;
varying vec4 plane;
varying vec4 info;
varying vec4 weathering;
varying vec4 lamina;
varying vec2 tc;
varying float skirt;
uniform highp sampler2DArray facets;
uniform sampler2D surveyMap;
uniform vec4 surveyUv;
float altitude(vec2 p){
 vec2 rg=texture2D(surveyMap,(p-surveyUv.xy)*surveyUv.zw).rg;
 return dot(rg,vec2(2040.,7.96875))-64.;
}
vec3 bumpNormal(vec3 n,vec2 map){
 vec3 dx=dFdx(wp),dy=dFdy(wp);
 vec2 du=dFdx(tc),dv=dFdy(tc);
 vec3 a=cross(dy,n),b=cross(n,dx);
 vec3 s=a*du.x+b*dv.x;
 vec3 t=a*du.y+b*dv.y;
 float scale=inversesqrt(max(1.e-17,max(dot(s,s),dot(t,t))));
 return normalize(n+(s*map.x+t*map.y)*scale);
}
void main(){
 if(lightPass>2.5&&wp.y<0.)discard;
 vec3 n=normalize(plane.xyz);
 vec3 v=normalize(cameraPosition-wp);
 float ao=plane.w;
 float d=length(wp-cameraPosition);
 float shade=visibility(wp,n);
 float lithology=weathering.y;
 float lichen=weathering.z;
 float power=weathering.w;
 float seed=lamina.w;
 vec3 base=info.xyz;
 float damp=1.-smoothstep(.081,1.29,wp.y);
 float roughness=clamp(info.w,.501,1.);
 vec3 bump=n;
 if(lightPass<.5){
   float contact=wp.y-altitude(wp.xz);
   float attached=1.-smoothstep(.02,1.07,contact);
   ao*=1.-attached*.71;
   shade*=1.-attached*.27;
   vec3 stone=roughMap(texture(facets,vec3(tc,weathering.x)).rgb);
   float fill=smoothstep(.0,.17,skirt);
   stone*=1.-fill;
   ao=mix(ao,.81,fill);
   base=mix(base,vec3(.163,.134,.113),fill);
   float nearWeight=1.-smoothstep(36.,177.,d);
   vec3 minerals=roughMap(texture2D(grassMap,(wp.xz+vec2(.32,-.76)*wp.y)*.157).rgb);
   float factor=1.+power*1.46*stone.z+.532*minerals.z;
   damp=1.-smoothstep(.123,1.26,wp.y+.26*minerals.y+.41*stone.z);
   if(nearWeight>.003){
     vec4 s=rockSurface(wp,n,.531);
     // Inclined bands and fine bedding at two scales. Keep them in
     // specimen space so individual fallen blocks have different dips.
     float fold=lamina.y+.34*lamina.x+.21*lamina.z+.15*sin(lamina.x*2.61+seed);
     float strata=sin(fold*5.31+minerals.x*4.+seed);
     float key=fold+.12*minerals.z+.05*strata;
     float layer=sin(21.31*key)+.41*sin(66.*key+11.*s.w);
     float iron=smoothstep(.127,.884,strata);
     float cut=1.-smoothstep(.09,.18+fwidth(key),abs(fract(1.31*key)-.5));
     factor+=nearWeight*((.83+1.14*fill)*s.w+lithology*(.114*layer-.23*cut));
     vec3 cov=mix(vec3(.78,.84,.94),vec3(1.22,.962,.728),iron);
     base*=mix(vec3(1.),cov,lithology*nearWeight);
     vec3 moss=vec3(.166,.171,.064)*(.96+.72*minerals.z);
     base=mix(base,moss,lichen*nearWeight*smoothstep(.21,.54,minerals.y+.52*s.w+.31*n.y));
     bump=bumpNormal(n,stone.xy*power);
     bump=normalize(mix(bump,n,fill));
     bump=normalize(bump+s.xyz*(.634*nearWeight));
   }
   base*=clamp(factor,.177,2.06);
   base*=mix(vec3(1.),vec3(.55,.493,.4),attached*.71);
 }
 base*=1.-.693*damp;
 float glint=mix(roughness,.278,damp*.938);
 vec3 c=groundLight(base,glint,ao,bump,v,shade);
 gl_FragColor=vec4(atmosphere(c,wp),0.);
}
#endif
`;
