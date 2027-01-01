// Substrate detail is band-limited in object space. Pinstripes, grille
// openings and the thread pattern should disappear before they shimmer.
export const coatings = /* glsl */ `
uniform sampler2D surfaceGrain;
uniform sampler2D detailPrint;
// Spherical caps embedded in the clear coat. Use local coordinates
// across the panel seams, and damp the slope when the droplet is
// smaller than the footprint of a pixel. No sampler or UV set needed.
#ifndef INNER
uniform mat4 modelMatrix;
float beading(vec3 p,float aa,inout vec3 n){
 float resolved=1.-smoothstep(.00139,.00634,aa);
 if(resolved<.001)return 0.;
 vec3 q=p*vec3(83.8,74.13,78.5)+vec3(.741,.138,.55);
 vec3 cell=floor(q);
 vec3 h=fract(cell*vec3(.13917,.10307,.17313));
 h+=dot(h.zxy,h+31.321);
 vec3 seed=fract((h+ h.zxy)*h.yzx);
 vec3 delta=fract(q)-.27-.46*seed;
 float radius=.107+.169*fract(dot(seed,vec3(3.262,8.21,7.63)));
 float span=length(delta);
 float coverage=(1.-smoothstep(radius-.051,radius+.036,span))*resolved;
 vec3 v=mat3(modelMatrix)*delta;
 vec3 tangent=v-dot(v,n)*n;
 float rim=smoothstep(.043,.205,span);
 n=normalize(n+tangent*((5.69+.89*rim)*coverage));
 return coverage*(.56+.44*rim);
}
#endif
float hexHole(vec2 v,float aa) {
  vec2 span=vec2(1.,1.73205);
  vec2 a=mod(v,span)-.5*span;
  vec2 b=mod(v-.5*span,span)-.5*span;
  vec2 p=abs(dot(a,a)<dot(b,b)?a:b);
  float d=max(p.x,dot(p,vec2(.5,.866025)));
  return 1.-smoothstep(.375-aa,.375+aa,d);
}
float filament(vec3 p,float aa) {
  vec2 uv=vec2(p.x-p.z*.716,p.y+p.z*.48);
  vec2 v=mat2(.866,.5,-.5,.866)*uv*220.;
  vec2 t=fract(v);
  float stitch=step(2.,mod(floor(v.x)-floor(v.y),4.));
  float weave=cos(2.*PI*(stitch>.5?t.x:t.y));
  return (1.-smoothstep(.00038,.00175,aa))*(stitch-.53+.34*weave);
}
// Belt coordinates are independent of the panel underneath. The long
// direction measures metres of webbing as it bends over the wearer.
void webbing(vec2 uv,float aa,inout vec3 base,inout float rough) {
  if(uv.y<=.0)return;
  float across=min(uv.x,1.-uv.x)*.05;
  float rib=sin(uv.y*2.*PI/.0036)*cos(uv.x*PI*23.);
  float w=1.-smoothstep(.00068,.00183,aa);
  float edge=1.-smoothstep(.0021-aa,.0031+aa,across);
  float stripe=1.-smoothstep(.0005-aa,.00088+aa,abs(across-.0057));
  float stitch=smoothstep(-.58,.21,cos(uv.y*2.*PI/.0062));
  base*=.874+.12*rib*w-.397*edge-.30*stripe;
  base+=vec3(.138,.127,.11)*mix(.56,stitch,w)*stripe;
  rough=clamp(.766+.07*rib*w-.116*stripe,.53,.95);
}
vec3 sleeve(vec2 uv) {
  float u=uv.x;
  vec3 cloth=mix(vec3(.013,.01,.012),trim,.44);
  float band=abs(u-.831);
  vec3 color=mix(contrast,cloth,smoothstep(.039,.044,band));
  color=mix(enamel,color,smoothstep(.007,.011,abs(u-.764)));
  float seam=smoothstep(.966,1.,cos((uv.y+.04)*PI*2.));
  float stitch=smoothstep(.32,.76,sin(u*369.));
  color=mix(color,vec3(.207,.159,.118),seam*stitch*.51);
  vec2 tag=(vec2(uv.y,u)-vec2(.75,.831))/vec2(.283,-.063)+.5;
  vec2 cut=vec2(0.,405.)+clamp(tag,0.,1.)*vec2(482.,101.);
  vec4 ink=texture2D(detailPrint,vec2(cut.x/1024.,1.-cut.y/1024.));
  if(all(lessThan(abs(tag-.5),vec2(.5))))color=mix(color,vec3(.011,.009,.008),ink.a*.96);
  return color;
}
float dirtMask(vec3 p,float aa) {

  float behind=smoothstep(-.72,-.24,p.z);
  float rear=smoothstep(1.18,1.9,p.z);
  float quarter=smoothstep(.48,.89,abs(p.x));
  float height=.25+.124*quarter*(behind+.57)+.209*rear;
  float trail=.38+.38*quarter+.26*rear;
  vec2 uv=vec2(p.z+.91*p.x,p.y-.12*p.z);
  vec3 dirt=texture2D(surfaceGrain,uv*.61).rgb;
  vec2 fine=texture2D(surfaceGrain,uv*vec2(3.1,5.1)).rg;
  float noise=.73*(dirt.g-.64)+.38*(fine.r-.74);
  float film=(1.-smoothstep(-.18,.33+noise,p.y-height))*trail;
  float flecks=smoothstep(.157,.28,(fine.g-.63)*.66+noise);
  return sat(.035*rear+film*(.45+noise*1.73)+flecks*(film+.129));
}
`;
