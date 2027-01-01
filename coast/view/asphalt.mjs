import * as T from '../vendor/engine.mjs';
import { lighting } from './light.mjs';
import { unit } from './stage.mjs';
import { START } from '../core/route.mjs';
import { clamp } from '../core/math.mjs';

const vertex = /* glsl */ `
attribute vec4 survey;
attribute vec4 rubber;
attribute vec2 axis;
varying vec3 wp;
varying vec3 nrm;
varying vec2 ribbon;
varying vec4 info;
varying vec4 wear;
varying vec2 tangent;
void main(){
  wp=position;nrm=normal;ribbon=uv;info=survey;wear=rubber;tangent=axis;
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}
`;

const fragment = /* glsl */ `
${lighting}
uniform sampler2D bitumen;
uniform sampler2D stone;
uniform sampler2D coarse;
uniform sampler2D patina;
uniform float startStation;
uniform float lapLength;
uniform float showGuide;
uniform float ownSpeed;
uniform vec4 footprint[8];
uniform int bodies;
float contactOcclusion(vec2 p) {
  float amount=0.;
  for(int i=0;i<8;i++){
    if(i>=bodies)break;
    vec4 f=footprint[i];
    vec2 d=p-f.xy;
    if(dot(d,d)>13.)continue;
    float u=dot(d,f.zw),v=abs(dot(d,vec2(-f.w,f.z)));
    vec2 edge=max(vec2(abs(u+.04)-1.46,v-.51),vec2(0.));
    vec2 hub=vec2((abs(u+.0835)-1.2875)*.82,v-.81);
    float bell=.76*exp(-4.*dot(edge,edge));
    float tread=.95*exp(-32.*dot(hub,hub));
    amount=max(amount,1.-(1.-bell)*(1.-tread));
  }
  return 1.-amount;
}
varying vec3 wp;
varying vec3 nrm;
varying vec2 ribbon;
varying vec4 info;
varying vec4 wear;
varying vec2 tangent;

// Width-aware paint coverage avoids buzzing at the horizon.
float stripe(float x,float width,float aa){
  return 1.-smoothstep(max(0.,width-aa),width+aa,abs(x));
}
float window(float s,float a,float b,float fade){
  return smoothstep(a,a+fade,s)*(1.-smoothstep(b-fade,b,s));
}
vec3 unpackSurface(vec3 p){
  float l=dot(p,vec3(.299,.587,.114));
  return vec3((p.rb-l)*1.88,l-.50);
}
void main(){
  float s=ribbon.x, d=ribbon.y, a=abs(d);
  float halfRoad=info.x, edge=a-halfRoad,kerb=info.y, loose=info.z, verge=info.w;
  float roadDist=s/ lapLength;
  float ds=abs(dFdx(s))+abs(dFdy(s))+.0001;
  float dd=abs(dFdx(d))+abs(dFdy(d))+.0001;
  vec2 p=vec2(d,s);
  vec3 v=normalize(cameraPosition-wp);
  float range=distance(cameraPosition,wp);
  vec2 macro=texture2D(patina,wp.xz*.034).rg-.5;
  vec2 breakup=texture2D(patina,wp.xz*.117).rg-.5;
  float blotch=macro.r*.69+breakup.g*.25;
  float sand=clamp(loose+loose*(1.-loose)*(macro.g*2.7+breakup.r*3.3),0.,1.);
  float sides=clamp(verge+verge*(1.-verge)*(macro.r*2.6+breakup.g*3.7),0.,1.);
  float offset=sin(s*.027)*.22+.48*sin(s*.009);
  vec3 road=unpackSurface(texture2D(bitumen,p*.242+offset*.04).rgb);
  vec3 grain=unpackSurface(texture2D(stone,vec2(d*.415,roadDist*1707.)).rgb);
  vec3 chips=unpackSurface(texture2D(coarse,wp.xz*.311).rgb);
  float frost=sat(sides+.24*sand*(1.-wear.z));
  vec3 detail=mix(mix(road,grain,sand),chips,frost);
  float y=detail.z;
  float chipsInTar=smoothstep(.71,.95,abs(y)*2.+blotch*.28+.4)*.4;
  vec2 t=normalize(tangent);
  vec3 n=normalize(nrm);
  vec3 side=normalize(cross(vec3(t.x,0.,t.y),n));
  vec3 along=cross(n,side);
  vec2 slopes=detail.xy*mix(.54,.86,max(sand,sides));
  vec3 nm=normalize(n+side*slopes.x+along*slopes.y);

  // Several passes along the braking line, feathered at the edges, then
  // a continuous sheen on each rubbered-in track. Leave quiet tarmac too.
  float groove=d-wear.x+blotch*.44;
  float central=1.-smoothstep(.85,3.6,abs(groove));
  float zone=clamp(wear.y,0.,1.);
  float wheel=abs(groove)-.813;
  float track=stripe(wheel,.18,.39+dd);
  float skips=texture2D(patina,vec2(d*1.7,s*.041)).g;
  float black=(.15+.28*zone)*central+(.09+.20*zone)*track*(.6+skips*.85);
  float joint=stripe(abs(d+offset)-halfRoad*.50,.018,dd*.65)*.37;
  joint+=stripe(s-47.*floor((s+6.)/47.)-30.+.17*d,.012,ds*.8)*.22;
  float seam=stripe(abs(d)-.026,.027,dd)*.13;
  vec3 tar=vec3(.089,.087,.091)*(1.+blotch*.73+y*.86-joint-seam);
  tar*=1.-min(.66,black);
  float rough=clamp(.72-.23*central-.09*track+.29*y+blotch*.15,.31,.92);

  // The old highway runs through the city and the cypress forest. The
  // start complex and the fort use racing paint and the gravel has none.
  float highway=max(window(s,12.,729.,23.),window(s,1570.,3189.,32.));
  float gold=stripe(a-.102,.051,dd*.72)*highway;
  float line=stripe(edge+.28,.083,dd*.78);
  float shoulder=stripe(edge+.55,.025,dd)*(1.-highway);
  float dash=window(mod(s+.49,9.),0.,3.,min(1.48,.05+ds))*stripe(a-halfRoad*.55,.064,dd)*highway;
  float prime=clamp(line+shoulder*.73+dash*.76,0.,1.);
  float scuff=clamp(.83+blotch*.3+y*.54-chipsInTar-(.35+zone*.22)*black,.12,1.);
  vec3 ink=vec3(.75,.708,.577);
  float start=s-startStation;
  if(abs(start+16.)<52.){
    float event=stripe(start,.23,ds);
    float check=mod(floor((d+.19)*3.2)+floor((start+1.19)*3.2),2.);
    float tape=window(start,-1.19,-.255,min(.24,.045+ds))*(1.-smoothstep(.3,1.9,ds));
    tar=mix(tar,mix(vec3(.017),ink,check),tape*scuff);
    float lane=start+(d>0.?9.:3.);
    float box=mod(lane+7.5,12.)-7.5;
    float lip=abs(a-2.18);
    float lineUp=stripe(box,.064,ds)*(1.-smoothstep(1.21-dd,1.21+dd,lip))+
      stripe(lip-1.15,.06,dd)*window(box,-1.31,.095,min(.34,.075+ds));
    float yellow=stripe(lip-1.09,.034,dd)*window(box,-3.59,-2.29,min(.32,.06+ds));
    float gridActive=window(lane,-58.5,2.,.69);
    gold=max(gold,yellow*gridActive);
    prime=max(prime,max(event,lineUp*gridActive));
  }
  tar=mix(tar,vec3(.797,.391,.055),gold*scuff);
  tar=mix(tar,ink,sat(prime*scuff));
  rough=mix(rough,.53,sat(gold+prime)*scuff);

  float stripeIdx=floor(s/2.05);
  float varied=mod(stripeIdx,2.);
  vec3 curb=mix(vec3(.058,.246,.208),vec3(.82,.775,.633),varied);
  float rumble=kerb*window(edge,-.04,1.17,.095+dd);
  float notch=mod(s+1.025,2.05)-1.025;
  curb*=clamp(1.+1.4*y+blotch-.45*stripe(notch,.018,ds),.13,1.5);
  curb*=mix(.69,1.,smoothstep(.02,.37,edge));
  tar=mix(tar,curb,rumble);
  rough=mix(rough,.68,rumble);
  float ruts=wear.z*.26+.19*central+.105*track;
  vec3 earth=mix(vec3(.22,.12,.065),vec3(.535,.316,.152),clamp(.33+macro.g*1.45+breakup.g*.47,0.,1.));
  earth*=clamp(1.+1.26*y-.61*ruts+.05*skips,.22,1.95);
  vec3 base=mix(tar,earth,sand);
  base=mix(base,vec3(.205,.142,.089)*max(.24,1.+1.34*y+blotch*.96),sides);
  rough=mix(rough,.89,max(sand,sides));
  float shade=visibility(wp,n);
  float ao=mix(1.,.78,max(0.,smoothstep(.57,1.,sides)));
  vec3 outCol=groundLight(max(base,vec3(.004)),rough,ao,nm,v,shade)*contactOcclusion(wp.xz);
  if(showGuide>.001){
    float hint=window(range,7.,99.,16.)*stripe(d-wear.x,.23,dd+.035);
    float chevron=window(mod(s+.74*abs(d-wear.x),3.),0.,.82,.17);
    float need=ownSpeed-wear.w;
    vec3 guide=mix(vec3(.078,.66,.57),vec3(1.,.53,.11),smoothstep(-8.,-3.,need));
    guide=mix(guide,vec3(1.,.075,.024),smoothstep(-3.,.3,need));
    outCol=mix(outCol,guide,hint*chevron*.83*showGuide);
  }
  gl_FragColor=vec4(atmosphere(outCol,wp),0.);
}
`;

function section(road, line, profile, from, to) {
  const position = [],
    normal = [],
    uv = [],
    survey = [],
    rubber = [],
    axis = [],
    indices = [];
  const n = Math.ceil((to - from) / 0.78),
    point = {},
    linePoint = {},
    advice = {};
  const row = [];
  let columns = 0;
  for (let i = 0; i <= n; i++) {
    const s = from + (to - from) * (i / n);
    const f = road.frame(s),
      half = f.half;
    const apron = [0.13, 0.45, 0.84, 1.14, 1.48];
    const positive = [0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 0.97, 1]
      .map((d) => half * d)
      .concat(apron.map((e) => half + e));
    row.length = 0;
    row.push(-f.left - 0.3, -f.left + 0.08);
    for (let j = positive.length - 1; j >= 0; j--) row.push(-positive[j]);
    row.push(0, ...positive, f.right - 0.08, f.right + 0.3);
    line.at(s, linePoint);
    profile.at(s, advice);
    const wear = clamp(Math.abs(linePoint.k) * 46 + Math.max(0, -advice.accel) * 0.11, 0, 1);
    const left = road.kerbScale(f.s, -1),
      right = road.kerbScale(f.s, 1);
    columns = row.length;
    for (let j = 0; j < columns; j++) {
      const d = row[j];
      road.normal(road.at(s, d, point));
      position.push(point.px, point.h, point.pz);
      normal.push(point.nx, point.ny, point.nz);
      uv.push(s, d);
      axis.push(f.fx, f.fz);
      survey.push(half, d < 0 ? left : right, point.gravel, point.shoulder);
      rubber.push(linePoint.d, wear, point.rut, advice.speed);
      if (i > 0 && j > 0) {
        const b = i * columns + j,
          a = b - columns;
        indices.push(a - 1, a, b - 1, a, b, b - 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  for (const [key, values, size] of [
    ['position', position, 3],
    ['normal', normal, 3],
    ['uv', uv, 2],
    ['axis', axis, 2],
    ['survey', survey, 4],
    ['rubber', rubber, 4],
  ]) {
    g.setAttribute(key, new T.Float32BufferAttribute(values, size));
  }
  g.setIndex(indices);
  g.computeBoundingSphere();
  return g;
}

export function pave(stage, road, profile) {
  const { maps } = stage;
  const uniforms = {
    ...stage.uniforms,
    bitumen: unit(maps.asphalt),
    stone: unit(maps.gravel),
    coarse: unit(maps.scree),
    patina: unit(maps.wear),
    startStation: unit(START),
    lapLength: unit(road.length),
    showGuide: unit(0),
    ownSpeed: unit(0),
    footprint: unit(Array.from({ length: 8 }, () => new T.Vector4())),
    bodies: unit(0),
  };
  const material = new T.ShaderMaterial({ uniforms, vertexShader: vertex, fragmentShader: fragment });
  const root = new T.Group();
  const n = Math.ceil(road.length / 115);
  for (let i = 0; i < n; i++) {
    const geometry = section(road, profile.line, profile, (road.length * i) / n, (road.length * (i + 1)) / n);
    const mesh = new T.Mesh(geometry, material);
    mesh.layers.set(1);
    root.add(mesh);
  }
  stage.scene.add(root);
  return { material, root, uniforms };
}
