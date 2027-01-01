import * as T from '../vendor/engine.mjs';
import { eachView, fixedBounds } from '../view/instances.mjs';
import { lineWork } from '../view/fine.mjs';
import { unit } from '../view/stage.mjs';
import { air, lighting } from '../view/light.mjs';
import { projector } from '../view/projectors.mjs';
import { wash } from './underpass.mjs';
import { kerbMeshes } from './rail-geometry.mjs';

const vertex = /* glsl */ `
attribute vec4 normalAO;
attribute vec4 surface;
varying vec3 wp;
varying vec4 mode;
varying vec4 frame;
varying vec2 st;
void main(){
  wp=position;
  frame=vec4(normalAO.xyz*2.-1.,normalAO.w);
  mode=vec4(pow(surface.rgb,vec3(2.2)),floor(surface.w*255.+.5));
  st=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}`;

const fragment = /* glsl */ `
#define ROAD_RECEIVER
${lighting}
${wash}
uniform sampler2D weather;
uniform sampler2D grit;
varying vec3 wp;
varying vec4 mode;
varying vec4 frame;
varying vec2 st;

float joint(float u,float cut,float footprint){
  float d=abs(fract(u+.5)-.5);
  float w=max(footprint,.0001);
  return (1.-smoothstep(cut-w,cut+w,d))*min(1.,cut*2./w);
}
void main(){
  vec3 n=normalize(frame.xyz)*(gl_FrontFacing?1.:-1.);
  vec3 view=normalize(cameraPosition-wp);
  vec3 color=mode.rgb;
  float kind=mode.w;
  float ao=frame.w;
  float shade=visibility(wp,n);
  if(lightPass>.5){
    vec3 shadePass=diffuse(color,ao,n,shade);
    if(skyLight.y>.5&&distance(wp,cameraPosition)<136.)shadePass+=color*ao*runningLights(wp,n,0.);
    shadePass+=ao*lanterns(wp,n,view,color,vec3(.021),.56);
    gl_FragColor=vec4(atmosphere(shadePass,wp),0.);
    return;
  }
  float s=st.x,h=st.y;
  vec2 fw=fwidth(st);
  float r=.72;
  float metal=.025;
  float glint=0.;
  vec3 surface=n;
  vec2 terrain=wp.xz;
  vec2 world=vec2(terrain.x+.683*terrain.y,wp.y+.21*terrain.y);
  vec2 broad=texture2D(weather,world*.119).rg-vec2(.735,.645);
  vec2 pores=texture2D(grit,(terrain+wp.y*vec2(.52,.93))*.63).rg-.5;
  float dirt=broad.r*.44+broad.g*.6;
  vec3 base=color;
  if(kind<.5||kind>6.5){
    // Precast panels have a dark bottom band of deposited rubber, a
    // casting seam, two recessed lifting holes and salt weathering.
    float j=joint(s,.004,fw.x)*.65;
    float buff=smoothstep(.24,.44,abs(fract(s)-.5));
    float mark=1.-smoothstep(.13,.46,h+dirt*.58);
    color*=max(.18,1.+.86*dirt+.43*pores.x-.42*mark-.04*buff-j-.27*joint(s+.009,.0014,fw.x));
    float hole=joint(s+.224,.005,fw.x)+joint(s-.224,.005,fw.x);
    hole*=1.-smoothstep(.011,.023+fw.y,abs(h-.83));
    color*=1.-.91*sat(hole);
    surface=normalize(n+vec3(broad.r,pores.y*.33,broad.g)*.126);
    r=.86;
    if(kind<.5){
      float course=h*3.47;
      float grout=joint(course,.017,fw.y*3.47)+joint(4.*s+floor(course)*.5,.008,fw.x*4.);
      color*=1.-.26*sat(grout);
      color*=.87+.163*noise12(vec2(floor(4.*s+floor(course)*.5),floor(course)));
    }
  }else if(kind<1.5){
    r=clamp(.36+.48*dirt,.27,.7);
    metal=.68;
    float p=min(abs(fract(s)-.5),.5);
    float lip=joint(s,.005,fw.x);
    float bolt=joint(s,.012,fw.x);
    float recess=joint((h-.093)*3.115-.526,.087,fw.y*3.115);
    float wear=sat(.94+dirt+pores.x*.22);
    color*=max(.14,wear-.48*lip-.24*(1.-smoothstep(0.,.11,p))*dirt);
    color=mix(color,vec3(.112,.074,.045),sat(-dirt*3.-.29)*.47);
    color*=1.-.64*bolt*recess;
    glint+=joint(s+.003,.005,fw.x)*recess*.21;
    surface=normalize(n+.058*vec3(broad.r,pores.x,broad.y));
  }else if(kind<2.5||kind>5.5){
    r=.49;metal=.37;
    color*=1.+dirt+.21*pores.x;
  }else if(kind<3.5){
    float j=joint(s,.009,fw.x);
    color*=max(.19,.93+.72*dirt+pores.y*.39-.41*j-.39*joint(s,.025,fw.x));
    r=.5;
    float scuff=(1.-smoothstep(.26,.72,abs(h-.39)+.79*dirt))*.37;
    color=mix(color,vec3(.04,.034,.038),scuff);
  }else if(kind<4.5){
    vec3 grain=texture2D(weather,vec2(s*.114,h*1.7)).rgb-.64;
    color*=max(.27,.83+grain.r+grain.g*.54+.89*dirt+.34*pores.x-.692*joint(s,.005,fw.x));
    r=.86;
  }else{
    // Raised amber and red reflectors.
    glint=.083+2.45*pow(sat(dot(n,view)),6.)*(.24+.76*max(0.,dot(sun,view)))*shade;
    r=.24;
  }
  vec3 c=diffuse(color,ao,surface,shade)*(1.-metal*.72);
  vec3 f0=mix(vec3(.033),max(base,vec3(.004)),metal);
  vec3 direct=ggx(f0,r,surface,view)*sunColor*max(0.,dot(sun,surface))*shade;
  c+=min(direct,vec3(3.1,2.6,1.9));
  if(metal>.12){
    vec3 rv=reflect(-view,surface);
    vec3 reflected=mix(vec3(.103,.079,.067),skyRadiance(rv,3.3),smoothstep(-.29,.48,rv.y));
    float f=pow5(1.-sat(dot(n,view)));
    c+=reflected*mix(f0,vec3(1.),f)*ao*mix(.93,.21,r)*(.49+.48*shade);
  }
  if(kind>7.5){
    float cover=smoothstep(0.,4.,min(s,50.-s));
    vec3 lamps=mix(vec3(.101,.134,.163),vec3(.176,.135,.091),smoothstep(-.2,.2,n.z));
    c=mix(c,(lamps+movingLights(wp,n))*color*ao,cover);
  }
  if(skyLight.y>.5&&kind<7.5&&distance(wp,cameraPosition)<193.){
    float reflector=kind>4.5&&kind<5.5?3.12:.035;
    c+=color*ao*runningLights(wp,surface,reflector);
    c+=ao*lanterns(wp,surface,view,color*(1.-metal*.739),f0,r);
    glint*=.19;
  }
  c+=glint*base;
  gl_FragColor=vec4(atmosphere(c,wp),0.);
}`;

const meshFragment = /* glsl */ `
${air}
varying vec3 wp;
varying vec4 frame;
varying vec2 st;
// Coverage of a repeated strand averaged over its sampling footprint.
// At distance the mesh fades to just the opacity of the steel area.
float strand(float x,float width){
  float d=abs(fract(x+.5)-.5);
  float aa=max(.0001,fwidth(x));
  float a=max(0.,min(d+aa*.5,width)-max(d-aa*.5,-width))/aa;
  return mix(a,2.*width,smoothstep(.4,1.15,aa));
}
void shadeLine(){
  float a=strand((st.x+.66*st.y)*9.7,.017);
  float b=strand((st.x-.66*st.y)*9.7,.017);
  float cable=strand(st.y*1.658+.17,.012);
  float plate=strand(st.y*1.658+.205,.004);
  float alpha=sat(a+b+cable+.75*plate);
  vec3 n=normalize(frame.xyz);
  float shine=abs(dot(n,sun));
  float gap=distance(cameraPosition,wp);
  vec3 strandColor=skyFill*mix(vec3(.058,.053,.052),vec3(.43,.34,.245),shine*(.68+.28*cable));
  gl_FragColor=vec4(atmosphere(strandColor,wp),alpha*.86*(1.-smoothstep(88.,324.,gap)));
}`;
export function rails(stage, road) {
  const group = new T.Group();
  group.name = 'Rails and catch fencing';
  const material = new T.ShaderMaterial({
    uniforms: { ...stage.uniforms, weather: unit(stage.maps.wear), grit: unit(stage.maps.scree) },
    vertexShader: vertex,
    fragmentShader: fragment,
    side: T.DoubleSide,
  });
  const mesh = lineWork(stage, vertex, meshFragment);
  const tiles = kerbMeshes(road, true).map(({ metal, weave }) => {
    const edge = new T.Mesh(metal, material);
    edge.renderOrder = -2;
    edge.matrixAutoUpdate = false;
    edge.layers.enable(projector.layer);
    group.add(edge);
    fixedBounds(stage, edge);
    const fence = weave ? mesh(weave) : null;
    if (fence) {
      fence.matrixAutoUpdate = false;
      group.add(fence);
    }
    return { edge, fence, center: metal.boundingSphere.center };
  });
  stage.scene.add(group);
  eachView(stage, (view) => {
    if (!view.camera.layers.test(tiles[0].edge.layers)) return;
    const low = view.projector && stage.quality === 'lite';
    for (const { edge } of tiles) {
      const g = edge.geometry;
      const { faces, shadow } = g.userData;
      if (low && shadow) g.setDrawRange(faces, shadow);
      else g.setDrawRange(0, faces);
    }
  });
  stage.prepare.push(() => {
    const limit = stage.quality === 'lite' ? 392 : stage.quality === 'sport' ? 628 : 846;
    for (const { edge, fence, center } of tiles) {
      const d = center.distanceTo(stage.origin);
      edge.visible = d < limit;
      if (fence) fence.visible = d < 365;
    }
  });
  return group;
}
