export { shiftPoints, shiftPoint } from '../core/power.mjs';

// Print coordinates on the 736 × 304 dash insert. Use the car's physical
// position to light a dot on top of the original print, even off the line.
export function dashboardPoint(x, z, to = {}) {
  to.x = 338.3 + 0.239 * x;
  to.y = 56.1 + 0.239 * z;
  return to;
}

export const flexGlove = /*glsl*/ `
uniform vec4 grasp;
// The two index fingers and middle fingers pull shifters independently.
// On the left hand two lower fingers share the rear brake paddle.
// Weight each sewn edge just like the leather underneath it.
void flexFingers(inout vec3 p,inout vec3 n,vec2 tag,float id){
 if(id<47.5 || id>51.5 || tag.y<.21)return;
 if(grasp.x!=.0 && p.x<.0){
    float release=max(grasp.x,0.);
    float hold=max(-grasp.x,0.);
    float a=smoothstep(.19,.96,tag.x);
    if(tag.y<.31){
      p+=a*(release*vec3(-.004,.012,.0)+hold*vec3(-.015,-.003,-.035));
    } else {
      float fold=smoothstep(.37,.9,tag.x);
      p+=vec3(-.053*fold,.0,-.044*fold*fold)*release;
    }
 }
 if(tag.y<.31)return;
 float side=sign(p.x);
 float pinch=tag.y>.79?(side>0.?grasp.y:grasp.z):(side<0.?grasp.w:0.);
 float f=pinch*smoothstep(.43,.944,tag.x);
 p.z+=.0072*f;
 p.x-=side*.002*f;
 float a=-side*.128*f;
 n.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*n.xz;
}
`;

export const cabinMaterial = /*glsl*/ `
uniform vec4 panel;
uniform vec2 routeDot;
vec3 switchboard(float id,vec2 uv){
 vec3 ink=vec3(0.);
 if(id==53.){
   float i=floor(8.*uv.x+.5)-1.;
   float fired=i<=4.?smoothstep(i-.23,i+.14,panel.x):i<5.5?panel.y:panel.z;
   vec3 hue=i<=1.?vec3(.031,1.,.371):i<3.5?vec3(1.,.473,.024):
     i<4.5?vec3(1.,.037,.006):i<5.5?vec3(1.,.21,.008):vec3(.13,.451,1.);
   if(i<4.5)hue=mix(hue,vec3(1.,.132,.077),panel.w);
   float aperture=1.-smoothstep(.74,1.,uv.y);
   ink=fired*aperture*(hue*(3.3+1.8*panel.w)+.51*pow(max(0.,1.-uv.y),3.));
 }
 if(id==54.){
   vec2 delta=vec2(uv.x,1.-uv.y)*vec2(1024.,512.)-routeDot;
   float r=length(delta);
   ink=vec3(.22,1.,.61)*(.63*exp(-r*r*.0023)+2.8*(1.-smoothstep(8.,12.,r)));
 }
 return ink;
}
void textile(float id,vec2 uv,vec3 p,float aa,inout vec3 base,inout float rough){
 vec2 axis=vec2(p.x+.579*p.z,p.y-.391*p.z);
 vec2 grain=texture2D(surfaceGrain,axis*4.95).rg-vec2(.717,.618);
 vec2 weave=texture2D(surfaceGrain,axis*.826).rg-vec2(.717,.618);
 float scatter=1.122*grain.x+.438*grain.y+.173*weave.y;
 float flock=id==55.?1.:.0;
 base*=clamp(1.+scatter+flock*.13,.54,1.63);
 rough=clamp(rough+grain.y*.146,.58,.98);
 if(id==47.&&uv.y>.01){
   // Pressed seam on the inward face of the continuous suede wrap.
   float seam=1.-smoothstep(.012,.027,abs(uv.y-.381));
   base*=1.-.54*seam;
 }
 if(id>47.5&&id<51.5){
   float stripe=(1.-smoothstep(.0003,.00165,aa))*cos((axis.x+axis.y*.396)*2530.);
   base*=1.+stripe*.121;
 }
}
`;
