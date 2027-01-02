// Spectator rigs run in a shared vertex program. Resolve attention and
// gesture once for a visible ticket, then reuse that pose across the light,
// car reflections, mirror and main camera within this frame.
import * as T from '../vendor/engine.mjs';
import { dress, atWork, reach } from './engineers.mjs';
import { wave, CHEQUERED, YELLOW } from '../core/flags.mjs';
import { Pennants } from './pennants.mjs';
import { lighting } from '../view/light.mjs';
import { eachView, Stream, shaderPair } from '../view/instances.mjs';
import { clamp, randomStream, smooth, mix, TAU } from '../core/math.mjs';

const vertex = /*glsl*/ `
uniform float clockSeconds;
attribute vec4 place;
attribute vec4 wardrobe;
attribute vec4 jacket;
attribute vec4 coat;
attribute vec4 look;
attribute vec4 rightPaw;
attribute vec4 leftPaw;
attribute vec4 axisAO;
attribute vec4 finish;
attribute vec4 surface;
varying vec3 wp;
varying vec4 axis;
centroid varying vec4 base;
centroid varying vec3 fiber;
centroid varying vec3 muzzle;
mat2 rot(float a){float c=cos(a), s=sin(a);return mat2(c,s,-s,c);}
void main(){
  vec3 v=position;
  vec3 n=axisAO.xyz*2.-1.;
  float joint=floor(surface.x*255.+.5);
  float variant=floor(surface.z*255.+.5);
  if(variant>.5){
    bool hide=variant>=9.?wardrobe.z!=2.-variant:variant==8.?wardrobe.z<=-6.:variant==7.?wardrobe.z!=-3.:variant==6.?wardrobe.z!=-4.:variant==5.?wardrobe.z!=-1.:
      variant==4.?((wardrobe.z>1.5||wardrobe.z<0.)&&wardrobe.z!=-6.):wardrobe.x!=variant;
    if(hide){
      gl_Position=vec4(2.,2.,2.,1.);
      return;
    }
  }
  float slot=floor(surface.y*255.+.5);
  // The eye lenses follow an upward arc as they close. Keep a narrow
  // sable edge at full blink, with the catchlights tucked under the lid.
  float drawing=floor(.5*wardrobe.w);
  float blink=wardrobe.w-2.*drawing;
  bool face=joint==2.&&variant==0.&&drawing>.5;
  bool smoothHead=slot==14.;
  bool printed=face&&(slot==1.||smoothHead);
  if(face&&!printed&&slot<10.&&slot!=5.){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  if(smoothHead)slot=1.;
  bool lens=joint==2.&&variant==0.&&slot>5.5&&slot<9.5;
  if(lens&&blink>.0){
    float u=(abs(v.z)-.093)/.044;
    float shut=1.141-.011*u*u;
    v.y=mix(v.y,shut,blink*.948);
    v.x-=blink*(.006+.033*abs(v.y-shut));
  }
  if(slot>10.5&&slot<13.5){
    // Each pinna turns on its own hinge and springs back. Leave room
    // for a headset. The head turn supplies the phase for each side.
    float signZ=sign(v.z);
    float t=clockSeconds*(1.6+.27*signZ)+wardrobe.y*13.+look.x*signZ;
    float f=smoothstep(.78,1.,cos(t))*(.109*sin(t*4.)+.072);
    float k=f*smoothstep(1.224,1.33,v.y);
    mat2 turn=rot(k*signZ);
    vec2 tip=vec2(1.22,.144*signZ);
    v.yz=turn*(v.yz-tip)+tip;
    n.yz=turn*n.yz;
    slot=slot==11.?1.:0.;
  }
  if(joint==0.&&(slot==1.||slot==5.)&&v.x>.114){
    float swing=.46*smoothstep(.113,.64,v.x);
    float t=clockSeconds*2.496+11.98*wardrobe.y;
    float reach=sin(t-v.x*1.7)+.169*sin(t*2.57);
    mat2 wag=rot(reach*swing);
    v.xz=wag*(v.xz-vec2(.114,0.))+vec2(.114,0.);
    n.xz=wag*n.xz;
  }
  float width=1.+.09*(wardrobe.y-.5);
  float size=1.-.108*(wardrobe.y-.5);
  if(joint>.5){
    if(joint>2.5){
      bool right=joint>4.5;
      vec4 act=right?rightPaw:leftPaw;
      float side=right?1.:-1.;
      v-=vec3(-.023,.881,side*.197);
      if(joint>(right?5.5:3.5)){
        mat2 bend=rot(-act.y);
        v.xy=bend*(v.xy+vec2(.232,.0))-vec2(.232,.0);
        n.xy=bend*n.xy;
      }
      mat2 lift=rot(-act.x);
      mat2 inward=rot(side*act.z);
      mat2 roll=rot(side*act.w);
      v.xy=lift*v.xy;n.xy=lift*n.xy;
      v.xz=inward*v.xz;n.xz=inward*n.xz;
      v.yz=roll*v.yz;n.yz=roll*n.yz;
      v+=vec3(-.023,.881,side*.197);
    }else if(joint>1.5){
      if(variant!=6.){
        v.z*=width;
        v.y=1.124+(v.y-1.124)*size;
      }
      vec3 pivot=vec3(0.,1.07,0.);
      mat2 turn=rot(-look.x);
      mat2 nod=rot(look.y);
      v-=pivot;
      v.xy=nod*v.xy;n.xy=nod*n.xy;
      v.xz=turn*v.xz;n.xz=turn*n.xz;
      v+=pivot;
    }
    mat2 tilt=rot(look.z);
    mat2 sway=rot(look.w);
    v.y-=.474;
    v.xy=tilt*v.xy; n.xy=tilt*n.xy;
    v.yz=sway*v.yz; n.yz=sway*n.yz;
    v.y+=.474;
  }
  mat2 world=mat2(place.w,coat.w,-coat.w,place.w);
  v.xz=world*v.xz;
  n.xz=world*n.xz;
  v.y-=.464;
  float baseHeight=wardrobe.z<0.?.754*jacket.w:.464;
  wp=v*jacket.w+place.xyz+vec3(.0,baseHeight,.0);
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
  #ifndef SHADOW
    float nap=joint==2.&&(slot==1.||slot==5.)?1.:0.;
    fiber=vec3(nap>.5?uv:position.xy*5.29+position.zy*3.32,nap);
    vec3 c=finish.rgb*finish.rgb;
    vec3 wool=jacket.rgb;
    vec3 fur=coat.rgb;
    if(slot>.5&&slot<1.5){
      if(joint==2.){
        float chin=1.-smoothstep(1.078,1.15,position.y);
        float cheek=1.-smoothstep(.005,.19,abs(position.z));
        float cream=smoothstep(.077,.17,-position.x)*(.57+.43*cheek)*(.021+.979*chin);
        float ruff=1.-smoothstep(1.012,1.07,position.y);
        fur=mix(fur,vec3(1.,.964,.921),max(cream,.86*ruff));
      }
      c*=fur;
    }
    else if(slot>1.5&&slot<2.5){
      if(joint==1.&&wardrobe.z>2.5){
        float band=step(.605,position.y)*step(position.y,.704);
        wool=mix(wool,vec3(.77,.677,.56),band*.87);
      }
      if(wardrobe.z<=-6.&&joint>2.5&&wardrobe.y<.29)wool=vec3(.87,.75,.62);
      c*=wool;
    }
    else if(slot>2.5&&slot<3.5)c*=mix(vec3(.85,.755,.641),vec3(.088,.062,.038),smoothstep(.27,.85,dot(wool,vec3(.75))));
    else if(slot>3.5&&slot<4.5)c*=mix(fur,vec3(1.),.589);
    else if(slot>4.5&&slot<5.5)c*=mix(vec3(1.),fur,.37);
    else if(slot>6.5&&slot<7.5)c*=vec3(.91,1.,1.)*(1.-.24*smoothstep(1.108,1.18,position.y));
    if(wardrobe.z<=-6.&&joint<.5&&slot<.5&&position.y>-.09){
      vec3 denim=mix(vec3(.044,.071,.107),vec3(.32,.209,.118),step(.808,wardrobe.y));
      c=wardrobe.y<.236?c:denim*(.61+dot(c,vec3(2.93)));
    }
    if(lens){
      c=mix(c,vec3(.038,.022,.014),smoothstep(.53,.90,blink));
      if(blink>.82)slot=0.;
    }
    muzzle=position-vec3(-.041,1.124,0.);
    if(printed){
      fiber.z=smoothHead?-2.:-1.;
      slot=13.+drawing+.5*blink;
    }
    axis=vec4(n,axisAO.w);
    base=vec4(c,slot);
  #endif
}`;
const fragment = /*glsl*/ `
#ifndef SHADOW
${lighting}
varying vec3 wp;
varying vec4 axis;
centroid varying vec4 base;
centroid varying vec3 fiber;
centroid varying vec3 muzzle;
uniform sampler2D cloth;
uniform sampler2D brush;
uniform highp sampler2DArray expressions;
#endif
void main(){
 #ifndef SHADOW
 vec3 n=normalize(axis.xyz);
 vec3 v=normalize(cameraPosition-wp);
 float shaded=visibility(wp,n);
 float ao=clamp(axis.w,0.,1.);
 float slot=base.w;
 vec2 tuftDx=dFdx(fiber.xy),tuftDy=dFdy(fiber.xy);
 float sunward=max(0.,dot(n,sun));
 // A pixel centre can be outside a subpixel triangle at MSAA edges.
 // Interpolate on the covered portion and bound the albedo before
 // computing fabric transmission, which takes its square root.
 vec3 clothColour=clamp(base.rgb,0.,1.);
 // The drawing stays attached to the moving skull. Use the face
 // plane for the eyes and the angular chart for the crown and stripes.
 vec2 across=muzzle.zy;
 vec2 dx=dFdx(across),dy=dFdy(across);
 float aa=max(.0004,.5*(abs(dx.y)+abs(dy.y)));
 float eyeLight=0.,glint=0.;
 if(fiber.z<-.5){
   if(fiber.z< -1.5){
     vec2 hairs=textureGrad(expressions,vec3(fiber.xy,2.),tuftDx,tuftDy).rg;
     clothColour=mix(clothColour,vec3(.591,.365,.189),hairs.y);
     clothColour=mix(clothColour,vec3(.187,.090,.042),hairs.x);
   }
   float layer=floor(slot+.125)-14.;
   float blink=clamp((slot-14.-layer)*2.,0.,1.);
   bool micro=layer<.5;
   float u=(abs(across.x)-(micro?.069:.095))/(micro?.052:.044);
   float line=(micro?.028:.017)-.011*u*u;
   float edge=1.-smoothstep(.91,1.12,abs(u));
   float lift=across.y-line;
   float opening=max(.132,1.-.94*blink);
   vec2 lookup=across;
   lookup.y=line+lift/opening;
   // Keep the thin dark outline of the iris through the last mip.
   // Fade the highlight as it gets smaller than one display pixel.
   float tiny=smoothstep(.008,.029,max(length(dx),length(dy)));
   float detail=.79-.18*tiny;
   vec2 scale=vec2(1.,1./opening)*detail/.43;
   vec3 eye=textureGrad(expressions,vec3(.5+lookup/.43,layer),dx*scale,dy*scale).rgb;
   vec3 details=textureGrad(expressions,vec3(.5+across/.43,layer+3.),dx*detail/.43,dy*detail/.43).rgb;
   float shut=smoothstep(.63,.95,blink);
   float stroke=1.-smoothstep(.002-aa,.004+aa,abs(lift));
   eye*=1.-smoothstep(.105,.122,abs(lookup.y));
   eye=mix(eye,vec3(edge*stroke,0.,0.),shut);
   float front=smoothstep(.037,.108,-muzzle.x);
   eye.r+=(.48*eye.g+.66*eye.b)*tiny;
   eye.gb*=vec2(1.-.48*tiny,1.-.66*tiny);
   vec3 mask=(eye+details)*front;
   float nose=details.b*front;
   glint=eye.b*front;
   eyeLight=mask.g;
   float fur=clamp(1.-dot(mask,vec3(1.)),0.,1.);
   clothColour=fur*clothColour+vec3(.038,.020,.011)*mask.r+
               vec3(.419,.659,.55)*mask.g+vec3(1.,.93,.79)*glint+vec3(.879,.404,.465)*nose;
   slot=1.;
 }
 vec3 light=ambient(n)*ao*1.04+sunColor*sunward*shaded;
 vec3 c=clothColour*light;
 float rim=pow5(1.-abs(dot(v,n)));
 if(lightPass<.5){
   if(slot>5.5){
     if(slot<9.5){
       c=clothColour*(.61*light+ao*vec3(.363,.445,.518));
       c+=ggx(vec3(.005),.457,n,v)*sunColor*sunward*shaded;
       c+=ambient(n)*(.023+rim*.24);
     }else{
       c+=ggx(vec3(.043),.244,n,v)*sunColor*sunward*shaded;
       c+=ambient(n)*(.065+rim*.22);
     }
     if(slot>7.5&&slot<8.5)c+=vec3(1.1);
     if(slot>9.5){
       vec3 r=reflect(-v,n);
       c+=skyRadiance(r,3.)*mix(.039,.006,smoothstep(.06,.32,r.y)*.3)+vec3(.0,.023,.031);
     }
   }else if(abs(fiber.z)>.5){
     vec3 fibreLight=vec3(.977,1.012,1.081)*mix(light,ambient(n)*ao+.47,.279);
     float pile=1.-smoothstep(3.2,8.4,length(cameraPosition-wp));
     if(pile>.002&&fiber.z>0.){
        vec2 uv=fiber.xy;
        float nap=textureGrad(brush,uv,tuftDx,tuftDy).r-.5;
        float under=textureGrad(brush,uv*.353+.35,tuftDx*.353,tuftDy*.353).r-.5;
        fibreLight*=1.+pile*(.583*nap+.231*under);
     }
     c=clothColour*fibreLight;
     c+=sqrt(clothColour)*(.042+.25*rim)*(.461*ambient(n)+.402*sunColor*shaded)*ao;
   }else{
     float weave=textureGrad(cloth,fiber.xy,tuftDx,tuftDy).r-.69;
     c*=1.+weave*.245;
     c+=sunColor*shaded*(.13+.87*rim)*.071*sqrt(clothColour)*(.27+.73*sunward);
   }
 }
 c+=vec3(.977,1.011,1.028)*(1.15*glint+.126*eyeLight);
 // Fill from the light passing through the linen roof.
 c+=clothColour*vec3(.079,.061,.045)*ao;
 c+=ao*lanterns(wp,n,v,clothColour,vec3(.026),slot>5.5?.434:.804);
 gl_FragColor=vec4(atmosphere(c,wp),0.);
 #else
 gl_FragColor=vec4(1.);
 #endif
}`;
// One Snow Bengal family in warm and cool daylight, with more variety
// in the scarves than the markings. The first six are the club colours.
const shades = [
  'ecd2ac',
  'f2dfba',
  'e4ba98',
  'efd9bb',
  'ddd0be',
  'd7b08d',
  'f4e2c9',
  'f3cfaa',
  'd8bd9f',
  'e8c6a0',
  'dac5aa',
  'f6d5ae',
  'e3c9ab',
  'f9e8c1',
  'eccba7',
];
const fans = [
  '32241b',
  'fff6e5',
  'a5cfbd',
  'efa2af',
  'f0b650',
  '785337',
  'a5cfbd',
  'fff6e5',
  'dfa0a7',
  'a5cfbd',
  '78a99a',
  '855c4a',
  'f0b650',
  '3a3730',
  'eb9273',
  '76ab97',
  'efabaf',
  'c59a6f',
  '475652',
  '997663',
  'eedad2',
  'c57a68',
  'eeafa2',
  '362826',
  '626047',
  'faf1dc',
  '4a3c36',
  'f5e4dc',
  '657477',
];
const colors = (hues) => hues.map((hex) => new T.Color('#' + hex));
const furColors = colors(shades),
  shirts = colors(fans);

function spectator(site, rng) {
  const [x, y, z, yaw] = site;
  const pick = (table) => table[Math.floor(rng() * table.length)];
  const a = yaw + 0.184 * (rng() - 0.5);
  const style = rng();
  const age = rng();
  const height = age < 0.14 ? 0.721 + rng() * 0.127 : 0.92 + 0.148 * rng();
  const temperament = Math.floor(rng() * 6);
  const choice = rng(),
    hat = choice < 0.162 ? 1 : choice < 0.275 ? 2 : choice < 0.346 ? 3 : 0;
  return {
    banner: choice > 0.956 ? [15, 7, 16, 7, 15, 16, 7, 1][Math.floor(8 * style)] : -1,
    x,
    y,
    z,
    cos: Math.cos(a),
    sin: Math.sin(a),
    height,
    jersey: pick(shirts),
    fur: pick(furColors),
    style,
    wardrobe: [hat, rng(), Math.floor(rng() * 4), 0],
    offset: rng() * TAU,
    tempo: 4.658 + 3.36 * rng(),
    pace: 0.523 + 1.218 * rng(),
    side: rng() > 0.523 ? 1 : -1,
    temperament,
    focus: rng() > 0.141 ? 0 : 1 + Math.floor(rng() * 5),
    angle: (rng() - 0.5) * 0.554,
    noise: 0.827 + rng() * 0.378,
    frame: -1,
    look: new Float32Array(4),
    right: new Float32Array(4),
    left: new Float32Array(4),
  };
}

// Visitors sharing a table sit in the same fixed sockets used by
// the seat geometry. Their cups sit below the palms. A barista waves
// from behind each counter, while spectators face the approaching cars.
function visitor(p, zone) {
  p.zone = zone;
  p.banner = -1;
  if (zone === 2) {
    p.height = 0.832 + 0.147 * p.style;
    p.wardrobe[0] = 0;
  }
  if (zone <= 2) return p;
  const press = zone === 4 && p.style < 0.0321;
  const hat = p.wardrobe[0];
  dress(p, press ? 4 : 6, -1);
  if (!press) {
    p.wardrobe[0] = zone === 3 ? 1 : hat;
    p.wardrobe[2] = -6 - Math.floor((p.offset / TAU) * 4);
    p.height =
      zone === 3 ? 0.973 + p.style * 0.062 : p.style < 0.21 ? 0.731 + p.style : 0.865 + p.style * 0.212;
    if (zone >= 4 && p.style > 0.849)
      p.banner = [7, 15, 1, 16][(p.side > 0 ? 2 : 0) + Number(p.temperament % 2)];
  }
  if (zone >= 7) {
    p.poster = zone - 7;
    p.banner = -1;
    p.height = 0.981 + 0.041 * p.style;
    p.wardrobe[0] = p.style < 0.75 ? 1 : 0;
  }
  return p;
}

// Keep both pads on the two timber grips. The flexible movement
// comes from the hips, so the rigid sign sees the same tilt.
function holdSign(p, beat, idle, activity) {
  const rise = 0.027 * idle + 0.054 * activity * beat;
  p.look[2] = 0.026 + rise;
  p.look[3] = 0.062 * idle + 0.109 * beat * activity;
  for (const side of [-1, 1]) reach(p, side, -0.343, 0.876 + side * 0.041, 0.246 * side);
}
function seatedAtTable(p, idle, beat, activity) {
  const eyes = p.look;
  eyes[0] *= 0.619;
  eyes[1] = 0.095 + 0.116 * idle - 0.113 * activity;
  eyes[2] = 0.067 + 0.036 * idle;
  eyes[3] = 0.028 * idle;
  const y = 0.464 + 0.403 / p.height;
  for (const s of [-1, 1]) {
    const lifting = s === p.side ? smooth(-0.016, 0.753, idle + activity * 0.273) : 0;
    reach(
      p,
      s,
      -0.367 + 0.143 * lifting,
      y + 0.058 + 0.246 * lifting + 0.024 * beat,
      s * (0.117 + 0.046 * idle),
    );
  }
}

function arm(target, sign, cat, time, openness, activity, clap, phase) {
  const up = cat.temperament;
  const rest = -1.06 + 0.21 * cat.style;
  let angle = rest,
    bend = 1.034 - 0.351 * cat.style,
    swivel = 0.135,
    roll = 0.026;
  if (up === 0 || up === 5) {
    // With both pads facing the middle, the clapping angle is measured
    // across the body independently of the shoulder's upward swing.
    angle = -0.441 + 0.074 * phase;
    bend = 1.09;
    swivel = 0.054 + 0.308 * clap;
    roll = 0;
  } else if (up === 2 || up === 3 || cat.side === sign) {
    const beats = sign === cat.side ? phase : Math.sin(cat.tempo * time + 1.57 + cat.offset);
    angle = up === 2 ? 0.756 + 0.151 * beats : 1.082 + 0.292 * beats;
    bend = up === 2 ? 0.658 + 0.31 * beats : 0.445 + 0.208 * beats;
    swivel = -0.131 - 0.111 * openness;
    roll = 0.03 + 0.165 * beats;
  } else if (up === 4) {
    angle = -0.353 + 0.055 * phase;
    bend = 0.651 + 0.171 * phase;
    swivel = 0.101;
  }
  target[0] = mix(rest, angle, activity);
  target[1] = mix(1.043 + 0.037 * phase, bend, activity);
  target[2] = mix(0.214, swivel, activity);
  target[3] = roll * activity;
}

export function poseFan(cat, t, fleet, count) {
  const { x, z, angle, offset, tempo, pace, focus } = cat;
  let target = angle,
    activity = 0,
    down = 0.112;
  if (count) {
    const car = fleet[focus % count];
    const dx = car.x - x,
      dz = car.y - z;
    const d2 = dx * dx + dz * dz;
    const range = smooth(142 * 142, 36 * 36, d2);
    const lateral = dz * cat.cos - dx * cat.sin;
    const dist = -(dx * cat.cos + dz * cat.sin);
    const bearing = Math.atan2(lateral, Math.max(dist, 6.1));
    target = mix(angle, clamp(bearing, -0.91, 0.91), range * 0.79);
    down += 0.099 * range;
    activity = smooth(82 * 82, 16 * 16, d2);
  }
  const idle = Math.sin(t * pace + offset),
    beat = Math.sin(t * tempo + offset);
  const listen = Math.sin(t * (0.43 + 0.257 * pace) + offset * 0.442);
  const energy = smooth(
    -0.09,
    0.429,
    0.27 * idle + 0.73 * listen + 0.45 * activity + (cat.style - 0.5) * 0.641,
  );
  const clap = smooth(-0.89, 0.894, Math.cos(2.06 * t * tempo + offset));
  cat.wardrobe[3] = smooth(0.059, 0.004, Math.abs(Math.sin(offset + t * (0.648 + 0.344 * pace))));
  const eyes = cat.look;
  eyes[0] = target + 0.109 * idle + 0.131 * listen;
  eyes[1] = down + 0.094 * idle - 0.083 * energy + energy * beat * 0.036;
  eyes[2] = -0.078 + 0.083 * listen + 0.091 * energy * beat;
  eyes[3] = 0.035 * idle + 0.068 * beat * energy;
  arm(cat.left, -1, cat, t, idle, energy, clap, beat);
  arm(cat.right, 1, cat, t, idle, energy, clap, beat);
  if (cat.zone === 2) seatedAtTable(cat, idle, beat, activity);
  if (cat.poster != null) holdSign(cat, beat, idle, activity);
  if (cat.job) atWork(cat, t, idle, beat, activity);
  if (cat.banner >= 0) holdFlag(cat, t, beat);
}

// Project the cheek-to-cheek width in the working resolution. The
// ear and nose rigs, eye spacing and markings stay in local coordinates.
export function faceWidth(p, focus, eye) {
  const y = p.y + (p.wardrobe[2] < 0 ? 1.414 * p.height : 0.464 + 0.66 * p.height);
  const depth = -(eye[2] * p.x + eye[6] * y + eye[10] * p.z + eye[14]);
  return (0.422 * p.height * (1 + 0.09 * (p.wardrobe[1] - 0.5)) * focus) / Math.max(0.1, depth);
}
export function portrait(px) {
  return px < 48 ? 1 : px < 96 ? 2 : 0;
}

function copyFan(batch, p, drawing = 0) {
  const i = batch.count++ * 4;
  batch.place[i] = p.x;
  batch.place[i + 1] = p.y;
  batch.place[i + 2] = p.z;
  batch.place[i + 3] = p.cos;
  batch.coat[i] = p.fur.r;
  batch.coat[i + 1] = p.fur.g;
  batch.coat[i + 2] = p.fur.b;
  batch.coat[i + 3] = p.sin;
  batch.jacket[i] = p.jersey.r;
  batch.jacket[i + 1] = p.jersey.g;
  batch.jacket[i + 2] = p.jersey.b;
  batch.jacket[i + 3] = p.height;
  batch.wardrobe.set(p.wardrobe, i);
  // Eyelid travel occupies [0,1]. The next two intervals select the
  // micro and small drawings with no extra per-ticket buffer.
  batch.wardrobe[i + 3] += 2 * drawing;
  batch.look.set(p.look, i);
  batch.leftPaw.set(p.left, i);
  batch.rightPaw.set(p.right, i);
}

export class Crowd {
  constructor(stage, figures, paper, sites = figures[0].flags.poles) {
    this.flags = new Pennants(stage, paper);
    this.poles = sites;
    const rng = randomStream(747739);
    this.sections = [];
    const { material, shadow } = shaderPair({
      uniforms: {
        ...stage.uniforms,
        cloth: { value: stage.maps.wear },
        brush: { value: stage.maps.brush },
        expressions: { value: stage.maps.expressions },
      },
      vertexShader: vertex,
      fragmentShader: fragment,
    });
    this.batches = [];
    this.crew = [];
    this.posters = [];
    this.headwear = [];
    this.assigned = 0;
    const seats = figures[0].flags.seats;
    this.total = 0;
    const { crews, quay = [] } = figures[0].flags;
    const sections = [...seats, ...crews, ...quay];
    for (const [index, section] of sections.entries()) {
      const district = index >= seats.length + crews.length;
      const attendees = section.map((s) => {
        const p = spectator(s, rng);
        if (district) return visitor(p, s[4]);
        if (s[6]) {
          p.post = s[6];
          p.side = p.post.side;
        }
        return s.length > 4 ? dress(p, s[4], s[5]) : p;
      });
      if (attendees[0].job) this.assigned += attendees.length;
      else this.total += attendees.length;
      const { x, y, z } = attendees[Math.floor(attendees.length * 0.5)];
      let radius = 0;
      for (const p of attendees) radius = Math.max(radius, Math.hypot(p.x - x, p.y - y, p.z - z) + 2);
      if (attendees[0].post) radius += 2.8;
      this.sections.push({ x, y, z, radius, attendees });
    }
    for (const { g, flags, name } of figures) {
      const [x, y, z] = flags.origin;
      g.translate(-x, -y, -z);
      const staff = flags.rig === 'crew';
      const board = flags.rig === 'placard';
      const hats = flags.rig === 'headwear';
      let count = staff ? this.assigned : this.total;
      if (hats || board)
        count = this.sections.reduce(
          (n, s) =>
            n +
            s.attendees.filter((p) => (hats ? p.wardrobe[0] === flags.level + 1 : p.poster === flags.level))
              .length,
          0,
        );
      const batch = new Stream(
        stage,
        name,
        g,
        material,
        shadow,
        count,
        ['place', 'coat', 'jacket', 'look', 'wardrobe', 'leftPaw', 'rightPaw'],
        false,
      );
      const set = board ? this.posters : hats ? this.headwear : staff ? this.crew : this.batches;
      set[flags.level] = batch;
    }
    this.levels = this.batches.map(() => 0);
    eachView(stage, (view) => this.draw(view));
  }
  draw(view) {
    const { position, main, near, detail, stage } = view;
    const u = stage.uniforms;
    const k = main ? detail * clamp(0.396 / Math.tan((view.camera.fov * Math.PI) / 360), 0.74, 3.8) : detail;
    const focus = main ? stage.film.frame.height * view.camera.projectionMatrix.elements[5] * 0.5 : 0;
    const eye = view.camera.matrixWorldInverse.elements;
    const high = main ? k * 7.98 : 0;
    const med = main ? k * 23.52 : near ? k * 9.76 : 0;
    const low = main ? k * 51.78 : near ? k * 22.69 : view.mirror ? 12 : 0;
    // Drop headwear once the whole face measures about two pixels.
    const hats = near && stage.quality !== 'lite' ? 48 : view.mirror ? 41 : 0;
    const far = main ? 339 : near ? 98 : view.far ? 121 : view.probe ? 44 : view.mirror ? 173 : 0;
    if (far > 0)
      for (const p of this.poles) {
        if (view.sees(p.x, p.y + p.pole * 0.5, p.z, p.pole * 0.94))
          this.flags.add(p.x, p.y, p.z, 0, 1, 0, p.design, p.pole, p.w, p.h, p.d, p.phase);
      }
    if (far > 0)
      for (const block of this.sections) {
        const { x, y, z, radius } = block;
        if (!view.sees(x, y, z, radius)) continue;
        if ((x - position.x) ** 2 + (y - position.y) ** 2 + (z - position.z) ** 2 > (far + radius) ** 2)
          continue;
        for (const p of block.attendees) {
          if (!view.sees(p.x, p.y + 0.897, p.z, p.post ? 3.9 : p.poster != null ? 2.317 : 0.984)) continue;
          const d = Math.sqrt(
            (p.x - position.x) ** 2 + (p.y + 0.807 - position.y) ** 2 + (p.z - position.z) ** 2,
          );
          if (d > far * p.noise) continue;
          const q = d * p.noise * (p.job && !p.zone ? 0.64 : 1);
          const which = q < high ? 0 : q < med ? 1 : q < low ? 2 : 3;
          if (stage.count !== p.frame) {
            if (p.post) {
              const signal = wave(this.race, p.post);
              p.banner = signal === 0 ? -1 : signal === CHEQUERED ? 17 : signal === YELLOW ? 18 : 19;
            }
            poseFan(p, u.clockSeconds.value, u.footprint.value, u.bodies.value);
            p.frame = stage.count;
          }
          const width = main ? faceWidth(p, focus, eye) : 0;
          const drawing = portrait(width);
          let mesh = drawing ? which : Math.min(which, 1);
          // Keep full silhouettes through the near desktop shadow and
          // the closest part of the mirrors. In the mobile cascade the
          // whole skull fits within six texels at most viewing angles.
          if (mesh === 3 && (main ? width < 8 : near ? stage.quality === 'lite' : !view.mirror || d > 21))
            mesh = 4;
          copyFan((p.job ? this.crew : this.batches)[mesh], p, drawing);
          if (mesh >= 2 && p.wardrobe[0] && (main ? width >= 2 : d < hats))
            copyFan(this.headwear[p.wardrobe[0] - 1], p);
          if (p.poster != null) copyFan(this.posters[p.poster], p);
          if (p.banner >= 0 && (p.post || d < (main ? 128 : 72))) {
            const a = p.pennant;
            if (p.post) {
              const low = p.post.h < 2;
              this.flags.add(
                a[0],
                a[1],
                a[2],
                a[3],
                a[4],
                a[5],
                p.banner,
                2.36,
                low ? 0.837 : 1.013,
                low ? 1.052 : 1.17,
                0.021,
                p.offset,
              );
            } else
              this.flags.add(a[0], a[1], a[2], a[3], 1, a[4], p.banner, 0.702, 0.49, 0.304, 0.009, p.offset);
          }
        }
      }
    this.flags.flush(view.light);
    for (const batch of this.headwear) batch.flush(view.light);
    for (const batch of this.posters) batch.flush(view.light);
    for (let i = 0; i < this.batches.length; i++) {
      if (main) this.levels[i] = this.batches[i].count;
      this.batches[i].flush(view.light);
      this.crew[i].flush(view.light);
    }
  }
}

// Follow the elbow and shoulder rotations to the centre of the paw.
// Compute the attachment for the little hand flag without skin readback.
export function wrist(p, sign, point) {
  const q = sign > 0 ? p.right : p.left;
  const co = Math.cos,
    si = Math.sin;
  const x = -0.232 * co(q[0]) - 0.246 * co(q[0] + q[1]);
  const y = 0.232 * si(q[0]) + 0.246 * si(q[0] + q[1]);
  const a = sign * q[2],
    b = sign * q[3];
  const z = si(a) * x;
  const x1 = co(a) * x - 0.023;
  const y1 = co(b) * y - si(b) * z + 0.407;
  const z1 = si(b) * y + co(b) * z + 0.197 * sign;
  const e = p.look[2],
    t = p.look[3];
  const x2 = x1 * co(e) - y1 * si(e),
    y2 = x1 * si(e) + y1 * co(e);
  const z2 = y2 * si(t) + z1 * co(t);
  point[0] = p.x + (x2 * p.cos - z2 * p.sin) * p.height;
  point[1] = p.y + (p.job ? 0.754 * p.height : 0.464) + (y2 * co(t) - z1 * si(t) + 0.01) * p.height;
  point[2] = p.z + (x2 * p.sin + z2 * p.cos) * p.height;
  return point;
}

function holdFlag(p, time, beat) {
  const q = p.side > 0 ? p.right : p.left;
  if (p.post) {
    const phase = 6.97 * time + p.offset;
    const swing = Math.sin(phase),
      turn = Math.cos(phase);
    // Keep signal cloth clear of cars passing the foot of the wall.
    const high = p.post.h > 2;
    q[0] = high ? 0.194 + 0.314 * swing : p.post.h ? 0.326 + 0.223 * swing : 0.627 + 0.173 * swing;
    q[1] = 0.412 - 0.069 * turn;
    q[2] = -0.136 - 0.084 * turn;
    q[3] = 0.079 * turn;
    const point = wrist(p, p.side, (p.pennant ??= new Float32Array(6)));
    const lead = Math.sin(phase - 0.324);
    const pitch = high ? 0.222 + 0.365 * lead : p.post.h ? 0.58 + 0.194 * lead : 0.896 + 0.146 * lead;
    const yaw = Math.atan2(p.sin, p.cos) + p.side * (0.167 - 0.213 * turn);
    const flat = -Math.cos(pitch);
    point[3] = flat * Math.cos(yaw);
    point[4] = Math.sin(pitch);
    point[5] = flat * Math.sin(yaw);
    return;
  }
  q[0] = 0.612 + 0.27 * beat;
  q[1] = 0.635 - 0.116 * beat;
  q[2] = 0.127;
  q[3] = 0.131 * Math.cos(time * p.tempo + p.offset);
  const point = wrist(p, p.side, (p.pennant ??= new Float32Array(5)));
  const tilt = 0.31 * Math.sin(time * (p.tempo * 0.547) + p.offset);
  point[3] = -0.337 * p.cos - tilt * p.sin;
  point[4] = -0.337 * p.sin + tilt * p.cos;
}
