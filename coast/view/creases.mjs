import * as T from '../vendor/engine.mjs';
import { JIG } from '../core/cell.mjs';
import { CAPACITY } from '../core/scars.mjs';
import { smooth } from '../core/math.mjs';
import { FIELD } from '../core/field.mjs';

const competitor = FIELD.map(({ colors }) => new T.Color('#' + colors[0]));
const barrier = ['#554e49', '#211e1b', '#76513b', '#726e68'].map((hex) => new T.Color(hex));
const columns = () => ({ value: new Float32Array(4 * CAPACITY) });
export function scarUniforms() {
  return {
    bulbs: { value: new T.Vector4(1, 1, 1, 1) },
    cuts: { value: 0 },
    crush: columns(),
    shoulder: columns(),
    residue: columns(),
  };
}
function exposure(d, x, z, h) {
  const dx = x - d.x,
    dz = z - d.z;
  const s = (dz * d.nx - dx * d.nz) / (0.178 + d.radius * 1.125);
  const l = (dx * d.nx + dz * d.nz) / (0.238 + 1.127 * d.depth);
  const y = (h - d.height) / 0.251;
  const near = 1 - smooth(0.037, 1.76, s * s + l * l + y * y);
  return smooth(0.015, 0.068, d.depth * near);
}
export function impressions(u, scars, playerPaint = competitor[0]) {
  const lamp = u.bulbs.value.set(1, 1, 1, 1);
  const n = (u.cuts.value = scars?.length || 0);
  for (let i = 0; i < n; i++) {
    const d = scars[i],
      j = 4 * i;
    const a = u.crush.value,
      b = u.shoulder.value,
      c = u.residue.value;
    a[j] = d.x;
    a[j + 1] = d.height;
    a[j + 2] = d.z;
    a[j + 3] = d.depth;
    b[j] = d.nx;
    b[j + 1] = d.nz;
    b[j + 2] = d.radius;
    b[j + 3] = d.drag;
    const color = d.peer < 0 ? barrier[-1 - d.peer] : d.peer === 0 ? playerPaint : competitor[d.peer];
    color.toArray(c, j);
    for (let k = 0; k < 4; k++) {
      const [x, y, h] = k < 2 ? JIG.headlamp : JIG.taillamp;
      const broken = exposure(d, k % 2 ? x : -x, -y, h);
      lamp.setComponent(k, Math.min(lamp.getComponent(k), 1 - 0.968 * broken));
    }
    c[j + 3] = d.peer === -4 ? -d.ink : d.ink;
  }
}
const patch = /*glsl*/ `
const int LIMIT=${CAPACITY};
uniform int cuts;
uniform vec4 crush[LIMIT];
uniform vec4 shoulder[LIMIT];
`;

export const deform = /*glsl*/ `
${patch}
// A smooth displacement field in the rest frame. The tyre, upright
// and steering assembly use separate origins. The decorative strips,
// lenses and grille share the exact same deformation as their backing.
void wrinkle(inout vec3 p, inout vec3 n) {
 if(cuts==0 || (abs(p.x)<.46&&abs(p.z)<.71))return;
 vec3 offset=vec3(0.),tilt=vec3(0.);
 for(int i=0;i<LIMIT;i++){
   if(i>=cuts) break;
   vec4 a=crush[i],b=shoulder[i];
   if(a.w<.001) continue;
   vec3 dp=p-a.xyz;
   vec3 N=vec3(b.x,0.,b.y), T=vec3(-b.y,0.,b.x);
   float l=dot(dp,N),s=dot(dp,T),h=dp.y;
   vec3 r=vec3(.188+1.14*b.z,.212+a.w*1.64,.286+1.75*a.w);
   vec3 inv=1./(r*r);
   vec3 local=vec3(s,h,l);
   vec3 u=inv*local;
   float d=dot(local,u);
   if(d>3.74) continue;
   float amp=max(0.,1.-d*.268);
   // Two pressure ridges, one narrower than the other. Their slopes
   // are the analytic derivatives of the same rounded crease field.
   vec2 seam=vec2(s+.32*h-.081*l-.158,s-.42*h+.194*l+.364);
   vec2 x=seam*vec2(8.7,12.);
   vec2 w=1./(1.+x*x);
   vec2 dw=-2.*x*w*w*vec2(8.7,12.);
   float fold=.19*w.x-.109*w.y;
   float depth=a.w*amp*amp;
   vec3 grad=.19*dw.x*vec3(1.,.32,-.081)-.109*dw.y*vec3(1.,-.42,.194);
   vec3 slope=grad*depth - u*(1.072*a.w*amp*(1.+fold));
   offset+=N*depth*(1.+fold);
   tilt-=dot(n,N)*(T*slope.x+vec3(0.,slope.y,0.)+N*slope.z);
   // The leading edge curls upward. Collapse follows the spars and
   // fades before it reaches the open-wheel suspension.
   if(p.z< -1.81){
     float tip=smoothstep(1.93,2.62,-p.z);
     float twist=clamp(.34+.216*b.y+.663*b.x*s,.06,1.03);
     float curl=depth*tip*twist;
     offset.y+=curl;
     tilt+=N*(.38*curl*n.y)+T*(.31*curl*sign(s)*n.z);
   }else if(p.z>1.66){
     float lift=smoothstep(.343,.876,p.y);
     float twist=clamp(.519+.729*b.x*s,.12,.774);
     offset.y-=lift*twist*depth;
     tilt.y-=lift*twist*depth;
   }
 }
 p+=offset*min(1.,.207/max(.001,length(offset)));
 n=normalize(n+tilt*min(1.,.783/max(.001,length(tilt))));
}
`;

export const abrade = /*glsl*/ `
#ifndef ROTARY
${patch}
uniform vec4 residue[LIMIT];
float glassLines(vec3 p,float aa) {
 if(aa>.004)return 0.;
 // Short branching fissures close to the outer mounting screw.
 bool rear=p.z>0.;
 vec2 q=vec2(abs(p.x),p.y)-(rear?vec2(${JIG.taillamp[0]},${JIG.taillamp[2]}):vec2(${JIG.headlamp[0]},${JIG.headlamp[2]}));
 q.y+=.14*q.x+.002*abs(fract(q.x*58.)-.5);
 q.x+=.003*abs(fract(q.y*93.)-.5)+.0048*abs(fract(q.y*36.)-.5);
 float r=length(q);
 if(r>.084)return 0.;
 float a=atan(q.y,q.x+.000001);
 float bend=a+.083*sin(3.*a+1.77)+.026*sin(7.*a)+.048*abs(fract(r*43.)-.5);
 float spokes=abs(fract(bend*1.11408)-.5)*r*.91;
 float radial=r+.005*abs(fract(a*1.90986+r*9.)-.5);
 float ring=min(abs(radial-.028),abs(radial-.042)+.003*smoothstep(.015,.034,q.y));
 float d=min(spokes,ring+.009*smoothstep(.082,.131,r));
 return (1.-smoothstep(.00019,.00058+aa,d))*(1.-smoothstep(.045,.214,r))/
        (1.+aa*873.);
}
// Scratches follow the relative tangential speed at contact. The wall
// moves backwards across a sliding car. A perpendicular impact leaves
// a broad crushed patch and practically no parallel scoring.
float scratches(vec3 p,float m,float aa,inout vec3 base,inout float rough,inout float metal,inout vec3 n) {
 if(cuts==0 || hubState.x>0. || (abs(p.x)<.51&&abs(p.z)<1.22) || p.y>1.01)return 0.;
 float reach=0.;
 vec4 transfer=vec4(0.);
 vec2 st=vec2(0.);
 float steel=0.,sliding=0.;
 for(int i=0;i<LIMIT;i++){
   if(i>=cuts)break;
   vec4 a=crush[i],b=shoulder[i];
   vec3 d=p-a.xyz;
   float l=dot(d.xz,b.xy),s=dot(d.xz,vec2(-b.y,b.x));
   float h=d.y-.025*s;
   float part=clamp(s*b.w/max(.0001,b.w*b.w),0.,1.);
   float lateral=(s-b.w*part)/(.04+.74*b.z);
   float deep=l/(.166+.85*a.w+.12*part);
   float tail=1.-.337*part;
   bool rails=residue[i].w<0.;
   float height=rails?(abs(h)-.0895)/(.055+.15*a.w):h/(.072+.11*min(1.,b.z));
   float metric=lateral*lateral+deep*deep+height*height;
   float ink=abs(residue[i].w);
   float score=tail*(1.-smoothstep(.044,2.35,metric))*ink;
   if(score>reach){
     reach=score;
     transfer=residue[i];
     st=vec2(s+.58*l,h+.032*l);
     steel=rails?1.:0.;
     sliding=smoothstep(.027,.463,abs(b.w));
   }
 }
 if(reach<.007)return 0.;
 vec2 uv=st;
 uv.y+=.004*sin(uv.x*21.+uv.y*5.);
 // Two ranges of stretched grain break up the base coat. Subpixel
 // scratches resolve to the mean exposed primer in distant views.
 vec2 stretch=vec2(.058,.769);
 vec2 broad=textureLod(surfaceGrain,uv*stretch,clamp(log2(aa*1040.),0.,7.)).rg-vec2(.731,.641);
 vec2 grain=textureLod(surfaceGrain,uv*vec2(.83,2.6),clamp(log2(aa*2178.),0.,8.)).rg-vec2(.733,.641);
 float streak=broad.r+1.05*broad.g;
 float gouge=mix(.58,1.,sliding);
 float wear=reach*(.745+.159*sliding+gouge*2.09*streak+1.48*grain.r+.69*grain.g);
 float scuff=smoothstep(.133,.316,wear);
 float strip=smoothstep(.591,.714,wear+.82*grain.r);
 float dig=smoothstep(.901,1.016,wear+grain.g*.53);
 bool paint=m<=3.||m==22.||m==23.||m>=40.||m==27.;
 vec3 substrate=paint?vec3(.114,.105,.103):vec3(.039,.032,.03);
 vec3 primer=mix(substrate,vec3(.014,.013,.012),.65+grain.g);
 vec3 rub=mix(transfer.rgb,vec3(.034,.029,.027),clamp(.32+1.21*streak,.09,.84));
 vec3 scrape=mix(rub,primer,strip);
 base=mix(base,scrape,scuff*(.59+.319*strip)*clamp(.93+1.28*grain.g,.5,1.));
 float bare=dig*(paint?.91:.46)*(.52+.48*steel);
 base=mix(base,vec3(.33,.31,.296),bare);
 metal=mix(metal,.12+.71*bare,scuff);
 rough=mix(rough,.826-.31*bare,scuff);
 n=normalize(n+vec3(0.,1.,0.)*(streak*.48+grain.g*.83)*scuff);
 return scuff;
}
#endif
`;
