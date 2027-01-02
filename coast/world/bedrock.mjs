import { projectors } from '../view/projectors.mjs';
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
${projectors}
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
   float nearWeight=1.-smoothstep(43.,217.,d);
   vec3 joint=roughMap(texture2D(grassMap,(wp.xz+wp.y*vec2(.17,-.89))*.062).rgb);
   // Weathered faces share a wash of silty, pale ochre. Vary
   // mineral stains in world space across adjacent rock scans.
   float chalk=smoothstep(-.2,.35,joint.x+.71*joint.z+max(.0,n.y)*.218);
   float lum=dot(base,vec3(.287,.625,.088));
   base=mix(base,lum*vec3(1.13,1.034,.931),.218+.371*chalk);
   vec3 minerals=roughMap(texture2D(grassMap,(wp.xz+vec2(.32,-.76)*wp.y)*.157).rgb);
   float factor=1.+power*1.68*stone.z+.62*minerals.z+.93*joint.z;
   damp=1.-smoothstep(.123,1.26,wp.y+.26*minerals.y+.41*stone.z);
   vec3 dx=dFdx(wp),dy=dFdy(wp);
   vec3 scan=bumpNormal(n,stone.xy*power);
   // Inclined bands and fine bedding at two scales. Keep them in
   // specimen space so individual fallen blocks have different dips.
   float slope=.46+.47*sin(seed+1.44);
   float fold=lamina.y*.813+slope*lamina.x+.263*lamina.z;
   fold+=.281*sin(lamina.x*.653+seed)+.418*joint.y;
   float strata=sin(fold*1.964+minerals.x*3.41+seed);
   float key=fold+.22*minerals.z+.069*strata;
   float filterWidth=fwidth(key);
   if(nearWeight>.003){
     vec4 s=rockSurface(wp,n,.531,dx,dy);
     float layer=(sin(27.31*key)+.473*sin(63.*key+14.*s.w))*(1.-smoothstep(.017,.123,filterWidth));
     float iron=smoothstep(-.2,.941,strata);
     float crack=abs(fract(key*.893)-.5);
     float cut=(1.-smoothstep(.012,.042+filterWidth*.64,crack))*(1.-smoothstep(.12,.43,filterWidth));
     factor+=nearWeight*((1.57+1.21*fill)*s.w+lithology*(.093*layer-.437*cut));
     vec3 cov=mix(vec3(.909,.938,.986),vec3(1.152,1.,.884),iron);
     base*=mix(vec3(1.),cov,lithology*nearWeight);
     vec3 moss=vec3(.166,.171,.064)*(.96+.72*minerals.z);
     base=mix(base,moss,lichen*nearWeight*smoothstep(.21,.54,minerals.y+.52*s.w+.31*n.y));
     vec3 tilted=scan/max(.36,dot(n,scan))-n;
     bump=normalize(n+((1.-fill)*tilted+s.xyz*.94)*nearWeight);
   }
   base*=clamp(factor,.177,2.06);
   base*=mix(vec3(1.),vec3(.55,.493,.4),attached*.71);
 }
 base*=1.-.693*damp;
 float glint=mix(roughness,.278,damp*.938);
 vec3 c=groundLight(base,glint,ao,bump,v,shade);
 if(skyLight.y>.5&&d<163.)c+=base*ao*runningLights(wp,bump,.0)*.888;
 gl_FragColor=vec4(atmosphere(c,wp),0.);
}
#endif
`;
