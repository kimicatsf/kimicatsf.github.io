import * as T from '../vendor/engine.mjs';
import { casework } from './casework.mjs';
import { daylight } from './daylight.mjs';
import { channel as guide } from './return.mjs';
import { TOY } from './pose.mjs';

const vertexShader = /*glsl*/ `
uniform float press;
attribute float kind;
varying vec3 P,N;
varying vec2 local;
varying float tag;
void main(){
 tag=mod(kind,20.);
 P=position;
 if(kind>=20.&&P.x*press>0.)P.x+=press;
 N=normal;
 local=uv;
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}
`;
const fragmentShader = /*glsl*/ `
${daylight}
varying vec3 P,N;
varying vec2 local;
varying float tag;
uniform vec3 paw[2],wrist[2],head,toy;
uniform float lights;
uniform sampler2D plate;
float hash(vec2 p){
 return fract(91.373*fract(dot(p,vec2(.1332,.2471))));
}
float sq(float x){return x*x;}
float mask(float d){float w=max(.0001,fwidth(d))*.61;return 1.-smoothstep(-w,w,d);}
float rounded(vec2 p,vec2 r,float f){
 vec2 q=abs(p)-r+f;
 return length(max(q,0.))+min(max(q.x,q.y),0.)-f;
}
vec3 room(vec3 r){
 float top=smoothstep(-.02,.167,r.y);
 vec3 c=mix(vec3(.141,.107,.091),vec3(.331,.326,.341),top);
 float aperture=smoothstep(.136,.176,-r.x)*(1.-smoothstep(.536,.727,abs(r.y)));
 float mask=1.-smoothstep(.096,.174,abs(r.z+.451));
 c+=aperture*(1.-.821*mask)*vec3(.812,.747,.674);
 c+=vec3(.766,.648,.489)*(1.-smoothstep(.026,.104,abs(r.y-.283)));
 c+=vec3(.277,.467,.401)*(1.-smoothstep(.055,.351,abs(r.y+.653)));
 c+=vec3(.19,.224,.239)*(1.-smoothstep(.054,.213,abs(r.z-.761)));
 return c;
}

// Irradiance lost to a nearby rounded form, in local bench coordinates.
float roundedShadow(vec3 d,float radius){
 float z=max(dot(d,d),.01);
 return min(.987,radius*radius*max(0.,d.y)*inversesqrt(z)/z);
}
float fingers(vec3 p,vec3 wrist){
 vec3 forearm=wrist+vec3(0.,1.9,-86.);
 vec3 m=(forearm-p)*vec3(.78,1.,1.);
 float t=clamp(dot(P-p,m)/dot(m,m),0.,1.);
 vec3 center=mix(p,forearm,t);
 vec3 d=center-P;
 d.x*=.821;
 return roundedShadow(d,15.);
}
float contact(){
 float body=roundedShadow(head-P,57.);
 float left=fingers(paw[0],wrist[0]),right=fingers(paw[1],wrist[1]);
 float ball=roundedShadow(toy-P,19.);
 float arms=(1.-.859*left)*(1.-.859*right);
 return arms*(1.-.526*body)*(1.-.913*ball);
}
// Analytic section through the two mat grooves. Same line, arc and
// straight as the ball. Filter the lips across a pixel when foreshortened.
float groove(vec2 p) {
  p=vec2(abs(p.x),p.y-${TOY.z.toFixed(1)});
  vec2 k=vec2(${guide.cosine},${guide.sine});
  vec2 c=vec2(${guide.endX},${guide.offset - guide.radius});
  if(dot(p,k)<${guide.start.toFixed(1)})return dot(p,vec2(-k.y,k.x));
  if(p.x<c.x)return length(p-c)-${guide.radius};
  return p.y-${guide.offset.toFixed(1)};
}
vec3 rubber(vec3 n,vec3 v,float light){
 vec3 seafoam=vec3(.568,.744,.686);
 vec2 p=P.xz;
 float edge=169.-p.y;
 float fine=hash(floor(p*3.26))-.5;
 float slit=mask(abs(edge-5.)-.61);
 float border=mask(abs(edge-8.)-.34);
 float trim=smoothstep(0.,3.,edge);
 vec2 cell=p*.229;
 float spot=length(fract(cell)-.5);
 float dimples=(1.-smoothstep(.21,.29,spot))*(1.-smoothstep(.36,.82,fwidth(spot)));
 float track=smoothstep(.21,.323,abs(fract(p.x/7.1)-.5));
 vec3 tint=seafoam*(.874+.073*trim+.056*fine-.046*dimples+.043*track*slit-.16*slit+.147*border);
 float g=groove(p);
 float under=abs(p.x)-${guide.stop + TOY.radius};
 float span=1.-smoothstep(8.,11.,under);
 float d=abs(g);
 float cut=mask(d-3.48);
 vec3 rail=mix(vec3(.15,.18,.15),vec3(.63,.478,.238),smoothstep(.91,2.64,d));
 rail=mix(rail,vec3(.969,.8,.54),mask(abs(d-2.19)-.619));
 rail*=1.-.124*smoothstep(-1.,1.,g);
 float lip=mask(abs(d-4.74)-.866);
 tint=mix(tint,rail,span*.873*cut);
 tint*=1.+.112*span*lip*sign(g);
 float hole=rounded(p-vec2(0.,${TOY.z.toFixed(1)}),vec2(7.,7.),7.);
 tint=mix(tint,vec3(.185,.154,.129),mask(hole));
 tint=mix(tint,vec3(.83,.641,.358),mask(abs(hole+2.)-.714));
 vec2 block=vec2(under-18.,p.y-${(TOY.z + guide.offset).toFixed(1)});
 float feet=rounded(block,vec2(14.,17.),.9);
 float cap=rounded(block-vec2(-11.,0.),vec2(8.,12.),1.5);
 float occ=1.-.697*exp(-max(0.,feet)*.39)-.27*exp(-max(0.,cap)*.098);
 float shade=contact()*clamp(occ,.22,1.);
 vec3 irr=lightAt(n,light);
 vec3 c=tint*sqrt(shade*irr);
 c+=pow(1.-max(0.,dot(n,v)),3.)*vec3(.132,.166,.159)*shade;
 return c;
}
vec3 signal(vec3 n,vec3 v,float i){
 bool activeBulb=lights>=i+.5&&i<5.;
 float r=length(local);
 vec2 cell=local*6.;
 float led=length(fract(cell+.5)-.5);
 float grid=1.-smoothstep(.156,.433,led);
 float glaze=pow(max(0.,dot(n,normalize(v+window))),42.);
 float edge=smoothstep(.72,1.,r);
 vec3 off=vec3(.096,.066,.056)+vec3(.069,.058,.046)*(.37+.33*local.y+.36*grid);
 vec3 stop=vec3(1.,.251,.212);
 vec3 t=activeBulb?stop*(1.16-.251*edge)+.107*grid:off*(1.-.51*edge);
 // Cream hook reflected in the glass at ten o'clock.
 vec2 arc=local-vec2(-.011,-.021);
 float rim=length(arc);
 vec2 a=normalize(arc+vec2(.0001,0.));
 vec2 f=a.y<.197?normalize(vec2(-1.,.17)):a.x>-.153?normalize(vec2(-.17,1.)):a;
 float mark=mask(length(arc-.574*f)-.071)*step(.24,a.y-a.x);
 t+=.074*glaze;
 t=mix(t,vec3(1.,.966,.878),mark*(activeBulb?.951:.173));
 return t;
}
void main(){
 vec3 n=normalize(N),v=normalize(cameraPosition-P);
 float light=fromWindow(P,n);
 vec3 r=reflect(-v,n);
 float key=dot(n,normalize(window+v));
 vec3 diffuse=lightAt(n,light);
 vec3 milk=vec3(1.,.965,.897);
 float satin=hash(floor(P.xy*vec2(.27,2.86)));
 float grain=hash(floor(P.xy*2.03));
 float alloy=.969+.066*satin;
 vec3 metal=alloy*(room(r)*.715+.168*sqrt(diffuse));
 metal+=.22*pow(max(0.,key),24.)*light;
 vec3 c=vec3(.15);
 if(tag<.5){
  c=rubber(n,v,light);
 }else if(tag<1.5){
  vec2 weave=sin((P.xy*vec2(2.81,5.04))*3.14159);
  c=vec3(.243,.179,.137)*sqrt(diffuse)*(.951+.097*grain+.031*weave.x*weave.y)+.091*metal;
  vec2 badge=(P.xy+vec2(152.,104.21))/vec2(36.2,18.53)+.5;
  if(all(lessThan(abs(badge-.5),vec2(.5)))){
    vec4 print=texture2D(plate,badge);
    c=mix(c,print.rgb*sqrt(diffuse),print.a);
  }
  float band=P.x-146.+.372*(P.y+104.);
  if(abs(band)<10.2){
   float stripe=clamp(floor((band+10.5)/7.),0.,2.);
   float opacity=mask(abs(band+7.-7.*stripe)-2.49);
   vec3 ink=stripe<.5?vec3(.941,.714,.314):stripe<1.5?vec3(.937,.635,.686):vec3(.647,.812,.741);
   c=mix(c,ink*sqrt(diffuse),opacity);
  }
  float occ=rounded(P.xy+vec2(0.,96.),vec2(72.,21.),3.);
  occ=min(occ,rounded(vec2(abs(P.x)-102.,P.y+117.),vec2(13.9,21.),3.));
  c*=.47+.53*smoothstep(-.7,3.48,occ);
 }else if(tag<2.5)c=metal;
 else if(tag<3.5)c=vec3(.073,.051,.044)*sqrt(diffuse)+.032*metal;
 else if(tag<4.5)c=vec3(.083,.056,.038)+.484*metal;
 else if(tag<5.5)c=metal*vec3(1.,.733,.408);
 else if(tag<6.5){
   float a=atan(local.y,local.x);
   float head=mask(length(local)-.39-.042*cos(6.*a));
   c=metal*(1.-.852*head);
 }else if(tag<7.5){
   c=vec3(.196,.141,.106)*sqrt(diffuse)+.068*metal;
   float ring=length(local*vec2(1.,1.75)+vec2(0.,.75));
   float slot=floor(P.x/25.74+.5)+2.;
   if(lights>=slot+.5)c+=vec3(.201,.029,.014)*exp(-5.6*abs(ring-.733));
 }else c=signal(n,v,floor(tag+.5)-8.);
 gl_FragColor=vec4(c,1.);
}
`;
export function worktop(shadow, poses, ball, plate) {
  const uniforms = {
    press: { value: 0 },
    ...shadow.uniforms,
    plate: { value: plate },
    paw: { value: poses.paws },
    wrist: { value: poses.wrists },
    head: { value: poses.head },
    toy: { value: ball.position },
    lights: { value: 0 },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    defines: { PIT_SHADOW: 1 },
  });
  return new T.Mesh(casework(), material);
}
