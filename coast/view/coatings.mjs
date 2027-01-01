// Substrate detail is band-limited in object space. Pinstripes, grille
// openings and the thread pattern should disappear before they shimmer.
export const coatings = /* glsl */ `
uniform sampler2D surfaceGrain;
uniform sampler2D detailPrint;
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
  vec4 ink=texture2D(detailPrint,vec2(cut.x/1024.,1.-cut.y/512.));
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
