// A pair of amber columns at every station between the two anchorages.
// Continue with separate rows along the arch and the Lincoln approach.
import { ANCHOR, TOWER, FAR, END, cableY, deckY, cableZ } from './span.mjs';
const pitch = (END - ANCHOR) / 64;
export const deckPosts = Array.from({ length: 74 }, (_, i) => ANCHOR + (i - 9.5) * pitch);
export const cableMarkers = Array.from({ length: 16 }, (_, i) => {
  const t = ANCHOR + (((i % 8) + 0.5) * (END - ANCHOR)) / 8;
  return [t, cableY(t) + 0.84, i >= 8 ? cableZ : -cableZ];
});
export const navalLights = [];
for (const sign of [-1, 1]) {
  for (let i = 0; i < 4; i++) {
    const t = 0.5 * (TOWER + FAR);
    navalLights.push([t, deckY(t) - 11.5 - i * 1.535, sign * 12.516, i === 3 ? 'green' : 'white']);
  }
}
export const pierLights = [];
for (let i = 0; i < 4; i++) {
  const t = i * 0.5 * Math.PI;
  pierLights.push([TOWER + 26.374 * Math.cos(t), 5.937, 26.374 * Math.sin(t), 'red']);
  if (i !== 0) pierLights.push([FAR + 26.374 * Math.cos(t), 5.937, 26.374 * Math.sin(t), 'red']);
}
export const crossingLamps = /*glsl*/ `
// Horizontal lighting profiles of a pair of asymmetric reflectors. The
// width along the deck is greater than the width across the sidewalk.
float sodium(vec2 r){
 vec2 uv=vec2(dot(r,gate.zw),dot(r,vec2(-gate.w,gate.z)));
 float interval=(uv.x-${ANCHOR})/${pitch};
 float dt=abs(fract(interval)-.5)*${pitch};
 vec2 s=uv.y-vec2(-8.59,8.59);
 vec2 levels=exp(-.0082*s*s);
 return (levels.x+levels.y)*(.113+exp(-.0081*dt*dt)+.492*exp(-.0024*dt*dt));
}
vec3 bridgeLighting(vec3 p,vec3 base,vec3 n,float style){
 if(skyLight.y<.5||p.y<9.)return vec3(0.);
 vec2 r=p.xz-gate.xy;
 float t=dot(r,gate.zw),z=abs(dot(r,vec2(-gate.w,gate.z)));
 if(z>24.||t< -239.||t>${END + 5})return vec3(0.);
 vec3 warm=vec3(1.,.515,.139);
 if(abs(style-19.)<.5||abs(style-20.)<.5){
   return warm*base*sodium(r)*(.461+.513*max(0.,n.y));
 }
 float d=min(abs(t-${TOWER}),abs(t-${FAR}));
 vec3 fill=vec3(0.);
 if(d<10.66&&style<8.5&&p.y>14.72){
   float h=p.y-76.3;
   // Spot heads at deck height rake the flutes of the tower. Below
   // the deck another row hits both diagonal braces at a shallower angle.
   float height=abs(h);
   float pier=17.1-.01285*p.y;
   float aim=max(0.,abs(z-pier)-2.71);
   float cone=1./(1.+aim*aim/(5.1+height*.911));
   float envelope=h>0.?smoothstep(-.9,4.9,h)*exp(-height*.0164):
     smoothstep(3.4,12.3,height)*exp(-height*.0219);
   float facing=dot(n.xz,gate.zw);
   float uplight=smoothstep(14.72,18.78,p.y);
   float rear=.083+.199*min(height/99.,1.);
   float rim=abs(dot(n.xz,vec2(-gate.w,gate.z)));
   float raking=rear+.743*abs(facing)+.189*rim+.754*max(0.,-sign(h)*n.y);
   float dis=abs(z-pier);
   float fall=dis-min(1.824,1.91*floor(dis/1.91+.5));
   float width=.39+height*.071;
   float spot=exp(-(fall*fall)/(width*width));
   raking*=uplight*(.496+.707*spot);
   fill+=base*vec3(1.,2.068,.652)*envelope*(.106+2.228*cone)*raking;
 }
 float y=77.77-2.77*pow(abs(t-${(TOWER + FAR) / 2.0})/640.,2.);
 float pole=smoothstep(-2.51,-.12,p.y-y)*(1.-smoothstep(6.4,9.2,p.y-y));
 if(pole>.0)fill+=base*sodium(r)*warm*.209*pole;
 return fill;
}
`;
