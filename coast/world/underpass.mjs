// Geometry and photometry use the same two continuous rows of lamps.
// The longitudinal coordinate follows the closed centreline. The local
// cross-section is lateral distance and height above the crown in metres.
import { projectors } from '../view/projectors.mjs';
import { PORTALS } from '../core/bore.mjs';
export { PORTALS, RADIUS, RISE, SPRING } from '../core/bore.mjs';
export const LIGHT_D = 8.24,
  LIGHT_H = 7.43;
export const pitch = (PORTALS[1] - PORTALS[0]) / 30;
export const fluorescent = /* glsl */ `
const vec2 fluorescentCentre=vec2(${LIGHT_D},${LIGHT_H});
const float fixturePitch=${pitch};
float boreMargin(float s){
 return min(s-${PORTALS[0]}.,${PORTALS[1]}.-s);
}
float boreCover(float s){
 return smoothstep(-1.46,14.6,boreMargin(s));
}
float fluorescentLid(float s,float halfWidth){
 // A short gap between diffusers. Integrate the seam over the
 // estimated pixel footprint to keep its apparent brightness steady.
 float u=abs(fract((s-${PORTALS[0]}.)/fixturePitch+.5)-.5)*fixturePitch;
 float spread=clamp(halfWidth,.001,1.1);
 return 1.-(1.-smoothstep(max(0.,.122-spread),.122+spread,u))*min(1.,.126/spread);
}
vec3 fluorescentColor(float side) {
 return side<0.?vec3(.717,.887,.981):vec3(1.,.764,.506);
}
// Angular irradiance from two long diffusers. Account for the width
// when the reflection passes close to the tube, and carry the reflected
// ray along the grade to sample the seams in the light fitting.
vec3 coverLight(vec3 base,float rough,vec3 specular,float ao,vec3 n,vec3 v,
                vec3 lane,vec3 along,vec3 world){
 vec3 side=normalize(vec3(-along.z,0.,along.x));
 vec3 vertical=cross(side,along);
 vec3 r=reflect(-v,n);
 vec2 rz=vec2(dot(side,r),dot(vertical,r));
 vec2 nz=vec2(dot(n,side),dot(n,vertical));
 float projected=length(rz);
 vec2 dir=rz/max(.0001,projected);
 float sky=sat(.5+.5*n.y);
 vec3 indirect=mix(vec3(.041,.039,.036),vec3(.064,.074,.091),sky);
 vec3 lit=base*ao*indirect;
 float fresnel=pow5(1.-sat(dot(n,v)));
 vec3 spec=mix(specular,vec3(1.),fresnel*.874);
 float gloss=rough*rough;
 float flicker=.973+.027*cos((lane.x-${PORTALS[0]}.)*(2.*PI/fixturePitch));
 for(int j=0;j<2;j++){
   float signZ=j==0?-1.:1.;
   vec2 delta=fluorescentCentre*vec2(signZ,1.)-lane.yz;
   float d=max(.31,length(delta));
   vec2 a=delta/d;
   vec3 source=fluorescentColor(signZ);
   #ifdef ROAD_RECEIVER
    vec3 ray=a.x*side+a.y*vertical;
    // The length of the fluorescent strip softens cast shadows.
    source*=.14+.86*carTransmission(world,ray,d,.397);
   #endif
   float scatter=sat(.21-a.y*.63+a.x*signZ*.28);
   float nl=sat(dot(nz,a));
   lit+=base*source*ao*flicker*(.371+scatter*.75)*(nl+.142)*(1.58/(d+1.27));
   float spread=.024+.45*gloss+.18/d;
   float dx=dot(dir,vec2(-a.y,a.x))/spread;
   float alongRay=dot(dir,a);
   float dist=d/max(.066,projected);
   float u=lane.x+dist*dot(r,along);
   float focus=1./(1.+dx*dx);
   float gate=fluorescentLid(u,max(.001,gloss*dist*.23))*smoothstep(-.2,2.1,boreMargin(u));
   float energy=gate*focus*focus*smoothstep(.21,.92,alongRay)*smoothstep(.0,.09,projected);
   lit+=spec*source*ao*energy*(.41+.42*smoothstep(.08,.63,projected))*(3.6/max(.23,dist*spread));
 }
 return lit;
}
`;

export const wash = /* glsl */ `
${projectors}
// Projector cut-off and soft paired spots. The chassis heading and
// pitch come from the interpolated pose, so the beam follows heave,
// dive, reverse turns and drifting across the side wall.
vec3 movingLights(vec3 p,vec3 n) {
 if(skyLight.y>.5)return runningLights(p,n,0.);
 vec3 light=vec3(0.);
 for(int i=0;i<8;i++){
  if(i>=bodies)break;
  vec4 f=footprint[i],b=beams[i];
  vec2 offset=p.xz-f.xy;
  float len2=dot(offset,offset);
  if(len2>2500.||len2<3.15)continue;
  float x=dot(offset,f.zw);
  float z=dot(offset,vec2(-f.w,f.z));
  float y=p.y-b.x-x*b.y;
  float edge=abs(abs(z)-.764);
  if(x>1.78){
    float t=x-1.72;
    float cover=(1.-smoothstep(-.096,.059,(y-.163)/max(t,1.8)))*(1.-smoothstep(23.,48.,t));
    float lateral=edge/(.61+.229*t);
    float vertical=(y+.062*t)/(.56+t*.105);
    float cone=exp(-lateral*lateral*.76-vertical*vertical)*cover*smoothstep(.1,1.42,t);
    float beam=cone*(.296+.92*sat(dot(n.xz,-f.zw)))*16.8/(6.+.147*t*t);
    float spread=.38+.13*t;
    float lamp=mix(optics[i].x,optics[i].y,smoothstep(-spread,spread,z));
    light+=vec3(.724,.84,1.)*beam*b.z*lamp;
  }else if(x<-1.95&&len2<64.){
    float halo=(.23+1.91*b.w)*smoothstep(1.95,2.37,-x);
    float t=x+2.16;
    float tail=mix(optics[i].z,optics[i].w,smoothstep(-.58,.58,z));
    light+=vec3(1.,.016,.003)*halo*tail*exp(-1.79*edge*edge-.31*t*t-1.36*y*y);
  }
 }
 return light;
}
`;
