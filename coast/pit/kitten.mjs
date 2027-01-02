// Small studio for the pit wall. The model is articulated in its own
// millimetre space, then placed on the worktop by the scene.
import { daylight } from './daylight.mjs';
import * as T from '../vendor/engine.mjs';
import { velvet } from './velvet.mjs';
import { sculpt } from './cast.mjs';

const deform = /*glsl*/ `
attribute vec4 mark;
attribute float ambient;
attribute vec3 comb;
varying vec3 strand;
varying float ao;
uniform mat4 joints[12];
uniform vec2 sweep;
uniform float pixel;
varying vec3 wp,n,rest;
varying vec2 st;
varying float area;
void main(){
 mat4 bone=joints[int(mark.y)]*(1.-mark.w/255.)+joints[int(mark.z)]*(mark.w/255.);
 vec3 point=position;
 if(mark.x>5.5&&mark.x<8.5){
   float reach=uv.y*uv.y;
   point+=vec3(-sign(point.x)*4.*sweep.x,4.6*sweep.y,14.*sweep.x)*reach;
 }
 vec4 p=bone*vec4(point,1.);
 rest=position;
 wp=(modelMatrix*p).xyz;
 n=mat3(modelMatrix)*mat3(bone)*normalize(normal);
 st=uv; area=mark.x; ao=ambient;
 strand=mat3(modelMatrix)*mat3(bone)*comb;
 if(area>5.5&&area<9.5){
   #ifdef HULL
   gl_Position=vec4(2.,2.,2.,1.);
   return;
   #endif
   vec3 view=cameraPosition-wp;
   vec3 side=cross(n,view);
   side*=inversesqrt(max(.000001,dot(side,side)));
   float scale=length(view)*2.*pixel/projectionMatrix[1][1];
   float mm=area<6.5?.222:area<7.5?.153:area<8.5?.119:.087;
   float width=max(mm,scale*(area<6.5?.67:area<8.5?.427:.217));
   wp+=side*width*(uv.x*2.-1.)*(1.-.918*uv.y);
 }
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}
`;

const shade = /*glsl*/ `
uniform vec2 aim;
uniform float dilation,focus;
varying vec3 strand;
${daylight}
uniform sampler2D coat;
uniform float squint;
varying float ao;
varying vec3 wp,n,rest;
varying vec2 st;
varying float area;
vec3 white=vec3(1.,.965,.897);
vec3 umber=vec3(.196,.141,.106);
vec3 seafoam=vec3(.647,.812,.741);
float mask(float d){float w=max(.0001,fwidth(d))*.58;return 1.-smoothstep(-w,w,d);}
float spot(vec2 p,vec2 at,float radius){return mask(length(p-at)-radius);}
// Project the upper and lower lids onto the dome of the cornea.
// Both arcs approach the same smile, with the top travelling further.
vec3 eye(float signX,vec2 coord,vec3 v,vec3 N,vec3 base){
 vec2 p=coord;
 float a=p.x, lift=.192*a-.034*a*a;
 p.x*=signX;
 float y=p.y;
 float w=mix(1.,.961,squint);
 float rad=sqrt(max(.0001,1.-a*a/(w*w)));
 float crease=(-.133+.221*a*a);
 float open=1.-squint;
 float center=(1.-open)*crease+.047*open*rad;
 float halfHeight=max(.057,.937*open);
 float top=halfHeight*rad+center;
 // The gradient approximation is inaccurate on narrow ellipses.
 // Walk along the ellipse to find the closest point as he blinks.
 vec2 radius=vec2(w,halfHeight),q0=abs(vec2(a,y-center));
 vec2 uv=normalize(q0/radius+vec2(.00001));
 for(int i=0;i<3;i++){
   vec2 c=uv*radius;
   vec2 d=q0-c;
   vec2 tangent=vec2(-uv.y,uv.x)*radius;
   float stepSize=clamp(dot(d,tangent)/max(.00001,dot(tangent,tangent)+dot(d,c)),-.3,.3);
   uv=normalize(max(vec2(0.),uv+stepSize*vec2(-uv.y,uv.x)));
 }
 float sdf=length(uv*radius-q0)*sign(1.-length(q0/radius));
 float line=-length(vec2(max(0.,abs(a)-w+.026),y-crease));
 float shut=smoothstep(.84,.997,squint);
 float inside=mix(sdf,line,shut);
 float thick=mix(.078,.052,shut)*(1.+.238*y);
 float ring=mask(-inside-thick);
 float soot=exp(-max(0.,-inside-thick)*9.5);
 vec3 lid=base*mix(vec3(1.),vec3(.616,.487,.392),soot);
 vec3 outline=mix(umber*.706,umber,clamp(.5-.5*y,0.,1.));
 vec3 surface=mix(lid,outline,ring);
 vec2 t=vec2(p.x,y+lift)-aim*vec2(.87,.677)+vec2(.084*focus*signX,0.);
 float q=length(t*vec2(1.038,.97));
 vec3 c=mix(vec3(.234,.142,.085),seafoam,mask(q-.965));
 float pupilRadius=.762+.081*dilation;
 float pupil=mask(length((t+vec2(0.,-.166))*vec2(1.169-.103*dilation,.995))-pupilRadius);
 vec3 dark=mix(vec3(.121,.077,.065),vec3(.177,.128,.093),clamp(-y+.31,0.,1.));
 c=mix(c,dark,pupil);
 // Corneal reflection and occlusion under the top lid.
 c*=1.-.24*exp(-max(0.,top-y)*5.9)-.29*exp(-max(0.,inside)*12.);
 float glass=pow(1.-max(0.,dot(v,N)),4.);
 c+=vec3(.267,.361,.407)*glass;
 float glint=smoothstep(.421,.574,N.y-.089*N.x);
 c=mix(c,vec3(.638,.728,.766),glint*.154);
 c+=vec3(.116,.075,.018)*exp(-abs(t.y+.824)*14.)*smoothstep(-.12,.12,inside);
 vec3 milk=vec3(1.,.982,.927);
 float shines=spot(t,vec2(-.235,.342),.197)+spot(t,vec2(.081,.064),.069);
 c=mix(c,milk,shines);
 return mix(surface,c,mask(.067-inside));
}

vec3 pink(vec2 p,vec3 v,vec3 N,vec3 key){
 float a=abs(p.x*2.-1.);
 float b=p.y;
 float edge=smoothstep(.811,1.,a)+smoothstep(.884,1.,b)+1.-smoothstep(.0,.14,b);
 float line=1.-smoothstep(.0,.067,a);
 float opening=1.-smoothstep(.10,.218,length(vec2(a-.71,(b-.571-.243*(a-.675))*1.56)));
 vec3 c=mix(vec3(.938,.58,.586),vec3(.997,.718,.694),.27+.24*b);
 c=mix(c,vec3(.45,.194,.138),clamp(.616*edge+.471*line*(1.-smoothstep(.2,.69,b))+.919*opening,0.,1.));
 float sparkle=dot(N,normalize(v+key));
 float pore=fract(91.167*fract(dot(floor(p*vec2(121.,52.)),vec2(.3239,.17291))));
 float fleck=pow(max(0.,sparkle),15.+pore*16.);
 c+=.249*fleck+.028*pore;
 return c;
}

void main(){
 vec3 normal=normalize(n);
 vec3 v=normalize(cameraPosition-wp);
 vec3 key=window;
 float visibility=fromWindow(wp,normal);
 vec3 light=lightAt(normal,visibility);
 vec3 fibre=texture2D(coat,st).rgb;
 vec3 dir=strand*inversesqrt(max(.001,dot(strand,strand)));
 vec3 c=wrapLight(fibre,normal,v,ao,dir,visibility);
 if(area<.5&&rest.z>26.){
   float x=(abs(rest.x)-21.64)/11.21;
   vec2 p=vec2(x,(rest.y+.763-1.87*x+.35*x*x)/10.54);
   if(dot(p,p)<1.69)c=eye(sign(rest.x),p,v,normal,c);
 }
 if(area>2.5 && area<3.5)c=pink(st,v,normal,key)*sqrt(light*.853);
 if(area>3.5&&area<5.5)c=(area<4.5?umber:vec3(.271,.161,.129))*sqrt(light*.82);
 if(area>2.5&&area<5.5)c*=mix(vec3(.54,.383,.311),vec3(1.),ao);
 if(area>5.5 && area<9.5){
    vec3 ivory=mix(vec3(.889,.792,.697),white,.715+.245*st.y);
    float dark=area<6.5?.523:area<7.5?.077:.013;
    vec3 root=area>7.5?vec3(.717,.632,.526):umber*.75;
    c=mix(root,ivory,smoothstep(dark*.11,dark+.28,st.y));
    if(area>8.5)c*=vec3(.949,.908,.876);
 }
 if(area>14.5 && area<15.5){
  c=vec3(.719,.444,.383)*sqrt(light)*(.64+.36*ao);
  c+=.22*pow(max(0.,dot(normal,normalize(key+v))),18.);
 }
 gl_FragColor=vec4(c,1.);
}
`;
const unit = (value) => ({ value });

export async function kitten(density = 2.41, compact = false) {
  const { geometry, atlas } = await sculpt(compact);
  const uniforms = {
    dilation: unit(0),
    focus: unit(0),
    joints: unit(Array.from({ length: 12 }, () => new T.Matrix4())),
    coat: unit(atlas),
    aim: unit(new T.Vector2(-0.14, 0.164)),
    squint: unit(0),
    sweep: unit(new T.Vector2()),
    pixel: unit(1 / 920),
    settings: unit(new T.Vector3(0.119, 1, 0.328)),
  };
  const material = new T.ShaderMaterial({ uniforms, vertexShader: deform, fragmentShader: shade });
  const actor = new T.Mesh(geometry, material);
  actor.frustumCulled = false;
  const hair = velvet(geometry, uniforms, density);
  actor.add(hair);
  return { actor, uniforms, hair };
}
