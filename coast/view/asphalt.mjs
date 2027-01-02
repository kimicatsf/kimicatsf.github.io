import * as T from '../vendor/engine.mjs';
import { finish } from './build.mjs';
import { aggregate } from './aggregate.mjs';
import { patches } from './relief.mjs';
import { roadDetail } from './ribbon.mjs';
import { Reflections, roadRain, wetTar } from './rain.mjs';
import { bed, Ruts } from './loam.mjs';
import { contactPrint, Imprint } from './imprint.mjs';
import { extinction } from './veil.mjs';
import { lighting } from './light.mjs';
import { roadLayers, unit } from './stage.mjs';
import { projector } from './projectors.mjs';
import { boundary, occlusion } from '../world/kerbside.mjs';
import { START } from '../core/route.mjs';
import { fluorescent, wash } from '../world/underpass.mjs';
import { METRICS as BODY } from '../core/formula.mjs';
import { JIG } from '../core/cell.mjs';
import { clamp } from '../core/math.mjs';

const vertex = /* glsl */ `
${roadRain}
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
  info.x*=8.;tangent.z*=20.;
  wear.x*=8.; wear.w*=96.;
  rainNow(wear,uv);
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}
`;

const fragment = /* glsl */ `
#define ROAD_RECEIVER
${lighting}
${extinction}
${contactPrint}
uniform highp sampler2DArray surfaceSheets;
uniform sampler2D coarse;
uniform sampler2D patina;
uniform float startStation;
uniform float lapLength;
varying float moisture;
uniform float showGuide;
uniform float roadMask;
uniform float ownSpeed;
${fluorescent}
${wash}
// A tight lobe matches each tire. Two wider integrals approximate the
// footprint of the floorpan blocking diffuse light from the sky. A tire
// loses its contact shadow as it rises away from a crest.
uniform vec4 clearances[8];
uniform float tailLight[8];
uniform float activePipes;
float contactOcclusion(vec2 p) {
  float amount=0.;
  for(int i=0;i<8;i++){
    if(i>=bodies)break;
    vec4 f=footprint[i];
    vec2 d=p-f.xy;
    if(dot(d,d)>18.)continue;
    float u=dot(d,f.zw),t=dot(d,vec2(-f.w,f.z)),v=abs(t);
    vec4 heights=clearances[i];
    vec2 axle=mix(heights.zw,heights.xy,smoothstep(-${BODY.back},${BODY.front},u));
    float h=mix(axle.x,axle.y,smoothstep(-.777,.777,t));
    // The floor ends before the open front suspension. Continue the
    // shadow under the tapering crash cone and the front wing only.
    float taper=smoothstep(.398,1.13,u);
    vec2 edge=max(vec2(abs(u+.419)-1.141,v-.579),vec2(0.));
    vec2 nose=max(vec2(abs(u-1.477)-.987,v-mix(.231,.081,taper)),vec2(0.));
    vec2 wing=max(vec2(abs(u-2.407)-.174,v-.737),vec2(0.));
    float front=exp(-21.*dot(nose,nose)-5.*h);
    float vane=exp(-32.*dot(wing,wing)-7.*h);
    float bell=(.519*exp(-9.6*dot(edge,edge)-4.6*h)+.348*exp(-1.93*dot(edge,edge)-1.534*h));
    bell=1.-(1.-bell)*(1.-.511*front)*(1.-.57*vane);
    float delta=u>.0?u-${BODY.front}:u+${BODY.back};
    vec2 hub=vec2(delta*.78,v-(u>.0?${JIG.front.x}:${JIG.rear.x}));
    float tread=.974*exp(-52.*dot(hub,hub)-21.*h);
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

// Box-filter the paint across a projected pixel. Even a pair of thin
// parallel lines has finite total coverage when it reaches the horizon.
float stripe(float x,float radius,float pixel){
  float q=max(.0001,pixel);
  return clamp(.5+(radius-abs(x))/q,.0,min(1.,2.*radius/q));
}
// Integral of a repeated 0/1 square wave. Reduce phase first so the
// near wheel camera can resolve millimetres at the far end of a lap.
float oddBand(float t,float span){
  float r=max(.0001,span)*.5;
  float x=mod(t,2.);
  return sat(.5+.25*(abs(mod(x+r,2.)-1.)-abs(mod(x-r,2.)-1.))/r);
}
float window(float s,float a,float b,float fade){
  return smoothstep(a,a+fade,s)*(1.-smoothstep(b-fade,b,s));
}
vec3 unpackSurface(vec3 p){
  float l=dot(p,vec3(.299,.587,.114));
  return vec3((p.rb-l)*1.88,l-.50);
}
${bed}
${aggregate}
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
  vec2 t=normalize(tangent.xy);
  vec3 n=normalize(nrm);
  vec3 side=normalize(cross(vec3(t.x,0.,t.y),n));
  vec3 along=cross(n,side);
  vec3 chips=unpackSurface(texture2D(coarse,wp.xz*.456).rgb);
  float frost=sat(sides+sand*(.21*(1.-wear.z)+.58*chipLine));
  float localLight,pockets;
  vec2 offsetXZ;
  vec3 detail=grains(p,sand,frost,verge,offset,side,along,n,v,range,localLight,pockets,offsetXZ);
  float y=mix(detail.z,chips.z,frost);
  float chipsInTar=smoothstep(.71,.95,abs(y)*2.+blotch*.28+.4)*.4;
  vec2 slopes=detail.xy*mix(.88,1.02,sand);
  // Road scans follow the ribbon. The scree, sampled in world XZ,
  // contributes a gradient in that same space even at a hairpin.
  vec3 rock=vec3(chips.x,0.,chips.y);
  vec3 nm=mix(side*slopes.x+along*slopes.y,rock-n*dot(n,rock),frost);
  vec2 fine=breakup*.115+sand*scrape*.13;
  nm=normalize(n+nm+side*fine.x+along*fine.y);

  // Several passes along the braking line, feathered at the edges, then
  // a continuous sheen on each rubbered-in track. Leave quiet tarmac too.
  float groove=d-wear.x+blotch*.19+.075*sin(.13*s);
  float central=1.-smoothstep(.85,3.6,abs(groove));
  float zone=clamp(wear.y,0.,1.);
  float wheel=abs(groove)-.813;
  float track=1.-smoothstep(0.,.57+dd,abs(wheel));
  float skips=texture2D(patina,vec2(d*1.7,s*.041)).g;
  float practiced=texture(surfaceSheets,vec3(.5+groove*.101,roadDist*47.,2.)).r;
  practiced*=1.-smoothstep(3.24,4.95,abs(groove));
  practiced*=sat(.56+zone*1.12+.19*sin(s*.082)+macro.g*.61);
  float split=texture(surfaceSheets,vec3((wp.xz+offset*.48)*.084,2.)).g;
  float cracks=sat(split*1.26)*sat(.24-smoothstep(.75,1.,zone)*.13+.27*kerb-blotch*1.61+.24*breakup.g);
  float black=(.08+.23*zone)*central+(.026+.165*zone)*track*(.28+skips*.85);
  black+=practiced*(.71+zone*.51+scrape.y)*(.57+.41*zone);
  float joint=stripe(abs(d+offset)-halfRoad*.50,.018,dd*1.13)*.37;
  joint+=stripe(s-47.*floor((s+6.)/47.)-30.+.17*d,.012,ds*1.13)*.22;
  float seam=stripe(abs(d)-.026,.027,dd)*.13;
  vec3 tar=vec3(.096,.094,.099)*(1.+blotch*.87+y*1.16-joint-seam-.69*cracks);
  tar+=vec3(.018,.011,.004)*smoothstep(.01,.15,macro.g);
  tar*=1.-min(.66,black);
  float rough=clamp(.77-.163*central-.044*track+.41*y+blotch*.36-.09*practiced+.17*cracks,.404,.95);

  // The old highway runs through the city and the cypress forest. The
  // start complex and the fort use racing paint and the gravel has none.
  float highway=max(window(s,12.,729.,23.),window(s,1570.,3189.,32.));
  float gold=stripe(a-.102,.051,dd*1.12)*highway;
  float shift=y*.028+stones.x*.021+breakup.r*.016;
  float line=stripe(edge+.28+shift,.083,dd*1.18);
  float shoulder=stripe(edge+.55+shift*.72,.025,dd)*(1.-highway);
  float bars=stripe(mod(s+3.49,9.)-4.5,1.5,ds+.049);
  float dash=mix(bars,1./3.,smoothstep(2.,6.,ds))*stripe(a-halfRoad*.55,.064,dd)*highway;
  float prime=clamp(line+shoulder*.73+dash*.76,0.,1.);
  float wearOff=chipsInTar+.5*smoothstep(.17,.39,-stones.y+.64*scrape.y);
  float scuff=clamp(.91+blotch*.64+y*.78-wearOff-(.45+zone*.37)*black-cracks*1.28,.055,1.);
  vec3 ink=vec3(.75,.708,.577);
  float start=s-startStation;
  if(abs(start+16.)<52.){
    float event=stripe(start,.23,ds);
    float squares=oddBand((d+.19)*3.2,dd*3.7);
    float rows=oddBand((start+1.19)*3.2,ds*3.7);
    float check=mix(squares,1.-squares,rows);
    float tape=stripe(start+.7225,.4675,ds*1.16+.018);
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

  float varied=oddBand(s/2.05,ds*.562);
  vec3 curb=mix(vec3(.058,.246,.208),vec3(.82,.775,.633),varied);
  float rumble=kerb*stripe(edge+shift*1.1-.565,.579,.054+1.11*dd);
  float notch=mod(s+1.025,2.05)-1.025;
  float skip=texture(surfaceSheets,vec3(edge*.31+.32,s*.028,2.)).r;
  curb*=clamp(.94+1.72*y+blotch-skip*.53-.46*stripe(notch+shift,.018,ds)-.79*cracks-.34*wearOff-.54*black,.064,1.47);
  curb*=mix(.69,1.,smoothstep(.02,.37,edge));
  tar=mix(tar,curb,rumble);
  rough=mix(rough,.68,rumble);
  vec3 base=mix(tar,vec3(.182,.128,.082)*max(.24,1.+1.79*y+blotch*1.53+.72*breakup.g),sides);
  rough=mix(rough,.89,sides);
  float optical=occluded(wp);
  float shade=visibility(wp,n)*exp(-.74*optical)*localLight;
  float ao=mix(1.,.83,smoothstep(.57,1.,sides))*pockets;
  ao*=.84+.16*exp(-.67*optical);
  ao*=1.-.14*cracks*(1.-sand);
  // Fade the tossed grit over the joins. UV coordinates go through
  // station zero on the way back to asphalt.
  if(s>strip.x||s<56.){
    Grit g=hardPack(p,macro,breakup,scrape,stones,chips,edge,sides,y,zone,wearOff,dd);
    float shoulderDust=s<56.?1.-smoothstep(0.,51.,s):smoothstep(strip.x,strip.x+16.,s);
    float castOff=sat(.37+.612*stones.x+breakup.y*.74+.62*macro.x+.36*scrape.y+.43*g.packing);
    float carry=shoulderDust*shoulderDust*castOff*(s<56.?.846:.62);
    float dirt=max(carry,sand);
    base=mix(base,g.earth,dirt);
    rough=mix(rough,g.rough,dirt);
    ao*=mix(1.,g.occluded,dirt);
    nm=normalize(nm+side*(g.rim*dirt));
  }
  // Small grooves carry a little dirt away from the unpaved section.
  // A sliding tire can print a dark band on top of existing paint.
  if(range<147.&&sand<.999&&lightPass<.5){
    float dry=readMarks(s,d)*(1.-smoothstep(77.,147.,range))*(1.-sand);
    float deposit=max(0.,dry);
    float dust=max(0.,-dry);
    float teeth=clamp(1.04+.52*y+.75*scrape.x+.44*stones.x,.47,1.16);
    float stripe=sat(deposit*teeth);
    base=mix(base,vec3(.017,.014,.015)*(.92+breakup.x*.7),stripe*.92);
    base=mix(base,vec3(.239,.162,.095),sat(dust*(teeth+.97*stones.y+.433*blotch)));
    rough=mix(rough,.473,.75*deposit);
    rough=mix(rough,.92,dust);
  }
  // A second grain at sand scale. Follow the same displaced point.
  // The additional normal lives in world XZ so the stones never rotate
  // when the surface banks or a patch of clay replaces the bitumen.
  vec2 mx=dFdx(wp.xz),my=dFdy(wp.xz);
  float pixelSpan=sqrt(max(dot(mx,mx),dot(my,my)));
  float grit=sat(max(sand,sides));
  float magnify=(1.-smoothstep(.0021,.008,pixelSpan))*(1.-smoothstep(2.7,7.,range));
  if(magnify>.002&&lightPass<.5){
    vec2 highPoint=wp.xz+offsetXZ;
    vec3 clast=unpackSurface(textureGrad(coarse,highPoint*2.33,mx*2.33,my*2.33).rgb);
    const mat2 turn=mat2(.8,.6,-.6,.8);
    vec3 fleck=unpackSurface(textureGrad(surfaceSheets,vec3(turn*highPoint*4.87,0.),turn*mx*4.87,turn*my*4.87).rgb);
    vec2 slope=clast.xy*.557+fleck.xy*turn*.879;
    vec3 shard=vec3(slope.x,0.,slope.y);
    float salt=clast.z*(.57+.32*grit)+fleck.z*1.37;
    float grainShade=clamp(1.+salt,.49,1.82);
    base*=mix(1.,grainShade,magnify);
    ao*=1.-.3*smoothstep(.147,.271,-salt)*magnify;
    rough=clamp(rough+.193*salt*magnify,.27,.99);
    nm=normalize(nm+(shard-n*dot(shard,n))*magnify);
  }
  // Diffuse contact and gravel accumulation at the base of the wall.
  // The true edge is wider than the paint at the pit wall and hairpin.
  float clearance=tangent.z-a;
  float grime=1.-smoothstep(.005,.47,clearance+.18*blotch);
  float footing=(1.-smoothstep(.0,1.27,clearance))*tangent.w;
  ao*=(1.-footing*.95);
  base*=1.-grime*(.054+.35*tangent.w);
  ${wetTar}
  vec3 outCol=groundLight(max(base,vec3(.004)),rough,ao,nm,v,shade);
  float indoor=boreCover(s);
  float spill=smoothstep(-7.,4.,boreMargin(s));
  if(spill>.001){
    vec3 interior=coverLight(base,max(.296,rough*.68),vec3(.044),ao,nm,v,vec3(s,d,.0),along,wp);
    outCol=mix(outCol,interior,indoor);
    if(skyLight.y<.5)outCol+=base*ao*movingLights(wp,nm)*spill;
  }
  if(skyLight.y>.5&&range<211.){
    outCol+=ao*lanterns(wp,nm,v,base,vec3(.026),max(.39,rough*.83))*(1.-smoothstep(135.,210.,range));
    float beads=(1.-sand)*sat((prime+gold)*scuff)*.057;
    outCol+=base*ao*runningLights(wp,nm,beads)*mix(1.,.653,sand);
  }
  if(activePipes>.0&&range<98.){
    for(int i=0;i<8;i++){
      if(i>=bodies)break;
      if(tailLight[i]<=.01)continue;
      vec4 f=footprint[i];
      vec2 dp=wp.xz-f.xy+f.zw*${0.277 - JIG.exhaust[1]};
      float dist=dot(dp,dp);
      if(dist<4.){
        float intensity=tailLight[i]*.343/pow(.227+dist,1.5);
        outCol+=base*vec3(1.,.277,.049)*intensity;
      }
    }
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
  gl_FragColor=vec4(atmosphere(outCol,wp),roadMask);
}
`;

// Keep the tapered gravel approaches watertight. At the junction to
// a regular section, extra vertices converge onto the old subdivision.
const lane = [0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 0.97, 1];
const apron = [0.13, 0.45, 0.84, 1.14, 1.48];
function sampleRow(f, distances, fine, join) {
  const center = (distances.length - 1) / 2;
  distances[center] = 0;
  for (const sign of [-1, 1]) {
    let id = center;
    const limit = sign < 0 ? f.left : f.right;
    let previous = 0;
    for (let i = 0; i < lane.length; i++) {
      const a = f.half * lane[i];
      if (fine && i < 6)
        for (let j = 1; j < 3; j++)
          distances[(id += sign)] = sign * (join ? a : previous + ((a - previous) * j) / 3);
      distances[(id += sign)] = sign * a;
      previous = a;
    }
    for (const e of apron) distances[(id += sign)] = sign * (f.half + e);
    const far = limit - 0.08;
    const last = f.half + apron.at(-1);
    if (fine)
      for (let j = 1; j < 5; j++)
        distances[(id += sign)] = sign * (join ? far : last + ((far - last) * j) / 5);
    distances[(id += sign)] = sign * far;
    distances[(id += sign)] = sign * (limit + 0.3);
  }
}
function section(road, line, profile, from, to, fine, start, end, compact) {
  const n = Math.ceil((to - from) / (fine ? 0.436 : 0.78));
  const columns = fine ? 63 : 31;
  const patch = patches(road, from, to, n, columns, compact);
  const vertices = patch.count;
  const position = new Float32Array(3 * vertices);
  const uv = new Float32Array(2 * vertices);
  const normal = new Int16Array(3 * vertices);
  const survey = new Uint16Array(4 * vertices);
  const rubber = new Int16Array(4 * vertices);
  const axis = new Int16Array(4 * vertices);
  const indices = patch.detail;
  const row = new Float64Array(columns);
  const linePoint = {},
    advice = {},
    f = {};
  const sn = (v) => Math.round(v * 32767);
  const un = (v) => Math.round(v * 65535);
  for (const { s, x, start: offset } of patch.rows) {
    road.frame(s, f);
    sampleRow(f, row, fine, (s === from && start) || (s === to && end));
    line.at(s, linePoint);
    profile.at(s, advice);
    const braking = clamp(Math.abs(linePoint.k) * 46 + Math.max(0, -advice.accel) * 0.11, 0, 1);
    const left = road.kerbScale(f.s, -1),
      right = road.kerbScale(f.s, 1);
    const leftShade = occlusion(boundary(f.s, -1)),
      rightShade = occlusion(boundary(f.s, 1));
    for (let j = 0; j < x.length; j++) {
      const u = x[j],
        q = u | 0;
      const d = u === q ? row[q] : row[q] + (row[q + 1] - row[q]) * (u - q);
      const at = offset + j;
      // Every sample along a row shares the same transported frame.
      const point = f;
      point.d = d;
      position[at * 3] = f.x - f.fz * d;
      position[at * 3 + 1] = road.surface(point, d, point);
      position[at * 3 + 2] = f.z + f.fx * d;
      road.normal(point);
      normal[at * 3] = sn(point.nx);
      normal[at * 3 + 1] = sn(point.ny);
      normal[at * 3 + 2] = sn(point.nz);
      uv[at * 2] = s;
      uv[at * 2 + 1] = d;
      const k = at * 4;
      axis[k] = sn(f.fx);
      axis[k + 1] = sn(f.fz);
      axis[k + 2] = sn((d < 0 ? f.left : f.right) / 20);
      axis[k + 3] = sn(d < 0 ? leftShade : rightShade);
      survey[k] = un(f.half / 8);
      survey[k + 1] = un(d < 0 ? left : right);
      survey[k + 2] = un(point.gravel);
      survey[k + 3] = un(point.shoulder);
      rubber[k] = sn(linePoint.d / 8);
      rubber[k + 1] = sn(braking);
      rubber[k + 2] = sn(point.rut);
      rubber[k + 3] = sn(advice.speed / 96);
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
  ])
    g.setAttribute(key, new T.BufferAttribute(values, size, !(values instanceof Float32Array)));
  g.setIndex(new T.BufferAttribute(indices, 1));
  g.userData = { columns, intervals: n, remap: patch.remap, regular: patch.regular };
  g.computeBoundingSphere();
  return g;
}

export const pavement = (road, profile, compact = false) => finish(layRoad(road, profile, compact));
export function* layRoad(road, profile, compact = false) {
  const n = Math.ceil(road.length / 115);
  const dense = (i) => i === 0 || (road.length * (i + 1)) / n > road.gravel - 24;
  const parts = [];
  for (let i = 0; i < n; i++) {
    parts.push(
      section(
        road,
        profile.line,
        profile,
        (road.length * i) / n,
        (road.length * (i + 1)) / n,
        dense(i),
        !dense((i + n - 1) % n),
        !dense((i + 1) % n),
        compact,
      ),
    );
    yield;
  }
  return parts;
}

export function pave(stage, road, profile, parts = pavement(road, profile, stage.compact)) {
  const { maps } = stage;
  const ruts = new Ruts(road);
  const imprint = new Imprint(road, stage.compact);
  const uniforms = {
    ...stage.uniforms,
    surfaceSheets: unit((maps.surfaceSheets ??= roadLayers(maps))),
    coarse: unit(maps.scree),
    patina: unit(maps.wear),
    recce: unit(maps.recce),
    cleared: unit(ruts.map),
    roots: unit(ruts.cover),
    strip: unit(ruts.layout),
    marks: unit(imprint.map),
    printLayout: unit(imprint.layout),
    startStation: unit(START),
    lapLength: unit(road.length),
    showGuide: unit(0),
    ownSpeed: unit(0),
    activePipes: unit(0),
    tailLight: unit(new Float32Array(8)),
    footprint: stage.uniforms.footprint,
  };
  const rain = new Reflections(stage, uniforms, vertex);
  const material = new T.ShaderMaterial({
    defines: stage.compact ? { SIMPLE_STONES: 1 } : {},
    uniforms,
    vertexShader: vertex,
    fragmentShader: fragment,
  });
  const root = new T.Group();
  for (const geometry of parts) {
    const mesh = new T.Mesh(geometry, material);
    mesh.renderOrder = -1;
    mesh.layers.set(1);
    mesh.layers.enable(projector.layer);
    root.add(mesh);
  }
  roadDetail(stage, root, rain);
  stage.scene.add(root);
  return { material, root, uniforms, ruts, imprint, rain };
}
