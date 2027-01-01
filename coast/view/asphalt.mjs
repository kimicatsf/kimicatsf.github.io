import * as T from '../vendor/engine.mjs';
import { lighting } from './light.mjs';
import { unit } from './stage.mjs';
import { boundary, occlusion } from '../world/kerbside.mjs';
import { START } from '../core/route.mjs';
import { fluorescent, wash } from '../world/underpass.mjs';
import { clamp } from '../core/math.mjs';

const vertex = /* glsl */ `
attribute vec4 survey;
attribute vec4 rubber;
attribute vec4 axis;
varying vec3 wp;
varying vec3 nrm;
varying vec2 ribbon;
varying vec4 info;
varying vec4 wear;
varying vec4 tangent;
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
uniform sampler2D traces;
uniform float startStation;
uniform float lapLength;
uniform float showGuide;
uniform float ownSpeed;
${fluorescent}
${wash}
// A tight lobe matches each tire. Two wider integrals approximate the
// footprint of the floorpan blocking diffuse light from the sky. A tire
// loses its contact shadow as it rises away from a crest.
uniform vec4 clearances[8];
float contactOcclusion(vec2 p) {
  float amount=0.;
  for(int i=0;i<8;i++){
    if(i>=bodies)break;
    vec4 f=footprint[i];
    vec2 d=p-f.xy;
    if(dot(d,d)>18.)continue;
    float u=dot(d,f.zw),t=dot(d,vec2(-f.w,f.z)),v=abs(t);
    vec4 heights=clearances[i];
    vec2 axle=mix(heights.zw,heights.xy,smoothstep(-1.29,1.18,u));
    float h=mix(axle.x,axle.y,smoothstep(-.79,.79,t));
    float corner=smoothstep(.438,1.21,v);
    vec2 edge=max(vec2(abs(u+.027)-1.829+.227*corner,v-.659),vec2(0.));
    vec2 farEdge=max(vec2(abs(u+.04)-1.857+.253*corner,v-.603),vec2(0.));
    vec2 hub=vec2((abs(u+.0835)-1.2875)*.866,v-.81);
    float bell=.528*exp(-7.4*dot(edge,edge)-4.5*h)+.391*exp(-1.48*dot(farEdge,farEdge)-1.34*h);
    float tread=.98*exp(-39.*dot(hub,hub)-19.*h);
    amount=max(amount,1.-(1.-bell)*(1.-tread));
  }
  return 1.-amount;
}
varying vec3 wp;
varying vec3 nrm;
varying vec2 ribbon;
varying vec4 info;
varying vec4 wear;
varying vec4 tangent;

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
  vec2 mean=vec2(.735,.645);
  vec2 macro=texture2D(patina,wp.xz*.034).rg-mean;
  vec2 breakup=texture2D(patina,wp.xz*.117).rg-mean;
  vec2 stones=texture2D(coarse,wp.xz*.21).rg-.5;
  vec2 scrape=texture2D(patina,p*vec2(.63,.064)).rg-mean;
  float blotch=macro.r*.91+breakup.g*.47+.42*scrape.x;
  float sand=clamp(loose+loose*(1.-loose)*(macro.g*3.2+breakup.r*5.6+stones.x*3.),0.,1.);
  float border=macro.r*3.8+breakup.g*4.3+stones.y*2.68;
  float sides=clamp(verge+verge*(1.-verge)*border,0.,1.);
  float scatter=smoothstep(-1.+kerb*1.32,.99,edge+.78*blotch+.11*border);
  sides=max(sides,.32*scatter*sat(.42+.74*border));
  float chipLine=smoothstep(-3.,.71,edge+.46*border);
  sides=max(sides,sand*smoothstep(-1.15,.98,edge+.94*border)*.76);
  float offset=sin(s*.027)*.22+.48*sin(s*.009);
  vec3 road=unpackSurface(texture2D(bitumen,p*.242+offset*.04).rgb);
  vec3 grain=unpackSurface(texture2D(stone,vec2(d*.415,roadDist*1707.)).rgb);
  vec3 chips=unpackSurface(texture2D(coarse,wp.xz*.311).rgb);
  float frost=sat(sides+sand*(.42*(1.-wear.z)+.46*chipLine));
  vec3 detail=mix(mix(road,grain,sand),chips,frost);
  float y=detail.z;
  float chipsInTar=smoothstep(.71,.95,abs(y)*2.+blotch*.28+.4)*.4;
  vec2 t=normalize(tangent.xy);
  vec3 n=normalize(nrm);
  vec3 side=normalize(cross(vec3(t.x,0.,t.y),n));
  vec3 along=cross(n,side);
  vec2 slopes=detail.xy*mix(.88,1.02,max(sand,sides))+breakup*.115;
  slopes+=sand*scrape*.13;
  vec3 nm=normalize(n+side*slopes.x+along*slopes.y);

  // Several passes along the braking line, feathered at the edges, then
  // a continuous sheen on each rubbered-in track. Leave quiet tarmac too.
  float groove=d-wear.x+blotch*.19+.075*sin(.13*s);
  float central=1.-smoothstep(.85,3.6,abs(groove));
  float zone=clamp(wear.y,0.,1.);
  float wheel=abs(groove)-.813;
  float track=stripe(wheel,.18,.39+dd);
  float skips=texture2D(patina,vec2(d*1.7,s*.041)).g;
  float practiced=texture2D(traces,vec2(.5+groove*.101,roadDist*47.)).r;
  practiced*=1.-smoothstep(3.24,4.95,abs(groove));
  practiced*=sat(.56+zone*1.12+.19*sin(s*.082)+macro.g*.61);
  float split=texture2D(traces,(wp.xz+offset*.48)*.084).g;
  float cracks=sat(split*1.26)*sat(.24-smoothstep(.75,1.,zone)*.13+.27*kerb-blotch*1.61+.24*breakup.g);
  float black=(.08+.23*zone)*central+(.026+.165*zone)*track*(.28+skips*.85);
  black+=practiced*(.71+zone*.51+scrape.y)*(.57+.41*zone);
  float joint=stripe(abs(d+offset)-halfRoad*.50,.018,dd*.65)*.37;
  joint+=stripe(s-47.*floor((s+6.)/47.)-30.+.17*d,.012,ds*.8)*.22;
  float seam=stripe(abs(d)-.026,.027,dd)*.13;
  vec3 tar=vec3(.096,.094,.099)*(1.+blotch*.87+y*1.16-joint-seam-.69*cracks);
  tar+=vec3(.018,.011,.004)*smoothstep(.01,.15,macro.g);
  tar*=1.-min(.66,black);
  float rough=clamp(.77-.163*central-.044*track+.41*y+blotch*.36-.09*practiced+.17*cracks,.404,.95);

  // The old highway runs through the city and the cypress forest. The
  // start complex and the fort use racing paint and the gravel has none.
  float highway=max(window(s,12.,729.,23.),window(s,1570.,3189.,32.));
  float gold=stripe(a-.102,.051,dd*.72)*highway;
  float shift=y*.028+stones.x*.021+breakup.r*.016;
  float line=stripe(edge+.28+shift,.083,dd*.78);
  float shoulder=stripe(edge+.55+shift*.72,.025,dd)*(1.-highway);
  float dash=window(mod(s+.49,9.),0.,3.,min(1.48,.05+ds))*stripe(a-halfRoad*.55,.064,dd)*highway;
  float prime=clamp(line+shoulder*.73+dash*.76,0.,1.);
  float wearOff=chipsInTar+.5*smoothstep(.17,.39,-stones.y+.64*scrape.y);
  float scuff=clamp(.91+blotch*.64+y*.78-wearOff-(.45+zone*.37)*black-cracks*1.28,.055,1.);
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
  float rumble=kerb*window(edge+shift*1.1,-.04,1.17,.065+dd);
  float notch=mod(s+1.025,2.05)-1.025;
  float skip=texture2D(traces,vec2(edge*.31+.32,s*.028)).r;
  curb*=clamp(.94+1.72*y+blotch-skip*.53-.46*stripe(notch+shift,.018,ds)-.79*cracks-.34*wearOff-.54*black,.064,1.47);
  curb*=mix(.69,1.,smoothstep(.02,.37,edge));
  tar=mix(tar,curb,rumble);
  rough=mix(rough,.68,rumble);
  float wander=.63*sin(roadDist*194.77874)+.35*sin(roadDist*81.68141);
  float lay=d-wander;
  float trail=texture2D(traces,vec2(.5+.107*lay,roadDist*227.)).b*(1.-smoothstep(2.74,4.09,abs(lay)));
  float stack=1.-smoothstep(.08,.49,abs(abs(lay)-1.05)+scrape.x*.11);
  float tire=sat(.739+.24*sin(roadDist*87.9646)+.81*macro.g);
  float ruts=(wear.z*.157+.162*stack+.41*trail)*tire+.175*central+.166*track+.231*practiced;
  vec3 earth=mix(vec3(.216,.113,.056),vec3(.537,.316,.156),clamp(.545+macro.g*1.61+breakup.g*.91+.42*scrape.y,0.,1.));
  earth*=clamp(1.+1.99*y-.73*ruts+.06*skips-.17*chipLine+.78*scrape.x,.192,1.92);
  earth+=vec3(.034,.017,.007)*sat(1.-1.53*abs(lay));
  vec3 base=mix(tar,earth,sand);
  base=mix(base,vec3(.182,.128,.082)*max(.24,1.+1.79*y+blotch*1.53+.72*breakup.g),sides);
  rough=mix(rough,.89,max(sand,sides));
  float shade=visibility(wp,n);
  float ao=mix(1.,.83,smoothstep(.57,1.,sides));
  ao*=1.-sand*.084*stack*tire-.14*cracks*(1.-sand);
  // Diffuse contact and gravel accumulation at the base of the wall.
  // The true edge is wider than the paint at the pit wall and hairpin.
  float clearance=tangent.z-a;
  float grime=1.-smoothstep(.005,.47,clearance+.18*blotch);
  float footing=(1.-smoothstep(.0,1.27,clearance))*tangent.w;
  ao*=(1.-footing*.95);
  base*=1.-grime*(.054+.35*tangent.w);
  vec3 outCol=groundLight(max(base,vec3(.004)),rough,ao,nm,v,shade);
  float indoor=boreCover(s);
  float spill=smoothstep(-7.,4.,boreMargin(s));
  if(spill>.001){
    vec3 interior=coverLight(base,max(.296,rough*.68),vec3(.044),ao,nm,v,vec3(s,d,.0),along);
    outCol=mix(outCol,interior,indoor);
    outCol+=base*ao*movingLights(wp,nm)*spill;
  }
  outCol*=contactOcclusion(wp.xz);
  outCol*=1.-(1.-sand)*(.31*cracks+practiced*.21);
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
    const leftShade = occlusion(boundary(f.s, -1)),
      rightShade = occlusion(boundary(f.s, 1));
    columns = row.length;
    for (let j = 0; j < columns; j++) {
      const d = row[j];
      road.normal(road.at(s, d, point));
      position.push(point.px, point.h, point.pz);
      normal.push(point.nx, point.ny, point.nz);
      uv.push(s, d);
      axis.push(f.fx, f.fz, d < 0 ? f.left : f.right, d < 0 ? leftShade : rightShade);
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
    ['axis', axis, 4],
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
    traces: unit(maps.traces),
    startStation: unit(START),
    lapLength: unit(road.length),
    showGuide: unit(0),
    ownSpeed: unit(0),
    footprint: stage.uniforms.footprint,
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
