import * as T from '../vendor/engine.mjs';
import { projectors } from '../view/projectors.mjs';
import { lighting } from '../view/light.mjs';
import { unit } from '../view/stage.mjs';
import { Stream, eachView, shaderPair } from '../view/instances.mjs';
import { leafLighting, wind } from './leaves.mjs';
import { deposit, Aggregate } from './chips.mjs';
import { sowField, STRIDE } from './habitat.mjs';
import { randomStream, mix, TAU } from '../core/math.mjs';

// Near and far sprays share the same central fronds. Only the outer
// whorls fade down with distance. Their branches open toward the sky
// and bend along the bias of the prevailing wind.
function clump(bush, near) {
  const positions = [],
    uv = [],
    indices = [],
    tip = [];
  const random = randomStream(bush ? 1957 : 1995);
  const R = (a, b) => mix(a, b, random());
  function spray(yaw, scale, height, radial, reach, bend, turn, centre = false) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    const k0 = positions.length / 3;
    const pieces = near && !centre ? 2 : 1;
    for (let row = 0; row <= pieces; row++) {
      const t = row / pieces;
      const axis = t * turn;
      const vx = Math.cos(yaw + axis) * scale,
        vz = Math.sin(yaw + axis) * scale;
      const extent = radial + reach * t;
      const base = height * t + bend * t * (1 - t);
      for (let j = 0; j < 2; j++) {
        const side = j - 0.5;
        positions.push(side * vx - s * extent, base, side * vz + c * extent);
        uv.push(j, t);
        tip.push(centre ? 0 : 1, bush ? 1 : 0);
      }
      if (row) {
        const k = k0 + row * 2;
        indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
      }
    }
  }
  if (bush) {
    for (let j = 0; j < 3; j++) {
      spray((j * Math.PI) / 3, 0.853 + j * 0.026, 1 - j * 0.049, 0.012, 0.071, 0.024, 0.122, true);
    }
    if (near) {
      for (let j = 0; j < 8; j++) {
        const a = (j * TAU) / 8 + R(-0.12, 0.12);
        spray(
          a,
          R(0.417, 0.677),
          R(0.401, 0.893),
          R(0, 0.043),
          R(0.29, 0.428),
          R(0.34, 0.724),
          R(-0.37, 0.33),
        );
      }
      for (let j = 0; j < 4; j++) {
        spray(
          (j * TAU) / 4 + 0.161,
          R(0.421, 0.58),
          R(0.71, 1.09),
          0.018,
          R(0.14, 0.28),
          R(0.163, 0.391),
          R(-0.19, 0.21),
        );
      }
    }
  } else {
    for (let j = 0; j < 2; j++) spray(j * 1.619, 1 - j * 0.147, 1 - 0.1 * j, 0, 0.084, 0.016, -0.087, true);
    if (near) {
      for (let j = 0; j < 3; j++) {
        spray(
          (j * TAU) / 3 + 0.71,
          R(0.68, 0.97),
          R(0.526, 0.953),
          R(0.016, 0.094),
          R(0.19, 0.311),
          R(0.122, 0.316),
          R(-0.21, 0.24),
        );
      }
    }
  }
  // A few blades outside the alpha cards keep the outline thin in
  // close views, even when a mip level merges neighbouring leaves.
  if (!bush && near) {
    for (let j = 0; j < 13; j++) {
      const k = positions.length / 3;
      const yaw = j * 2.39996;
      const c = Math.cos(yaw),
        s = Math.sin(yaw);
      const r = R(0.021, 0.287),
        reach = R(0.071, 0.412),
        rise = R(0.49, 1.13),
        lean = R(-0.084, 0.041);
      const width = R(0.005, 0.014),
        tone = R(0.42, 0.913);
      const dir = R(-1.1, 1.1) + yaw;
      function blade(t, side) {
        const span = r + t * t * reach;
        const bias = side * width * (1 - t * 0.97);
        positions.push(
          c * span + Math.sin(dir) * bias + t * lean,
          rise * (t + 0.634 * t * (1 - t)),
          s * span - Math.cos(dir) * bias,
        );
        tip.push(2, tone);
        uv.push(side > 0 ? 0.71 : 0.15, t);
      }
      blade(0, 1);
      blade(0, -1);
      blade(0.41, 1);
      blade(0.41, -1);
      blade(0.755, 1);
      blade(0.755, -1);
      blade(1, 0);
      indices.push(
        k,
        k + 1,
        k + 2,
        k + 2,
        k + 1,
        k + 3,
        k + 2,
        k + 3,
        k + 4,
        k + 4,
        k + 3,
        k + 5,
        k + 4,
        k + 5,
        k + 6,
      );
    }
  }
  const g = new T.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setAttribute('whorl', new T.Float32BufferAttribute(tip, 2));
  return g;
}
const vertexShader = /* glsl */ `
${wind}
uniform float clockSeconds;
uniform sampler2D pathTexture;
uniform vec3 pathFrame;
attribute vec4 place;
attribute vec4 turns;
attribute vec4 tuning;
attribute vec2 whorl;
varying vec3 wp;
varying vec4 fibre;
varying vec4 params;
varying vec4 ink;
void main(){
 bool shoulder=place.w>31.5;
 float species=shoulder?place.w-32.:place.w;
 vec2 slope=shoulder?vec2(0.):tuning.xy;
 float vigor=turns.w;
 float amount=tuning.w;
 float ht=turns.z;
 float unfold=whorl.x>.5?min(1.,amount):1.;
 if(whorl.x>1.5&&(species<11.5||species>13.5))unfold=0.;
 vec2 off=mat2(turns.x,turns.y,-turns.y,turns.x)*position.xz;
 if(shoulder){
   vec2 st=vec2(.5+tuning.x*pathFrame.y,(tuning.y-pathFrame.x)*pathFrame.z);
   float press=smoothstep(.026,.306,textureLod(pathTexture,st,0.).r);
   ht*=1.-press*.841;
   off+=position.y*press*turns.xy*.43;
 }
 float rise=dot(slope,off)*mix(1.,.46,uv.y);
 float t=position.y;
 float scale=smoothstep(0.,1.,amount+1.);
 float sky=unfold*(t*ht+rise);
 if(species>11.5&&species<13.5){
    sky-=.057*ht;
    off*=mix(1.28,.874,t);
 }
 vec3 current=vec3(unfold*off.x,sky,unfold*off.y);
 wp=place.xyz+current*scale;
 float w=whorl.y>.5?.53:1.28;
 float windward=ht*min(t*t,.97)*w*smoothstep(-.9,.36,amount);
 wp.xz+=vec2(.167,.053)*windward;
 wp.xz+=t*t*ht*vec2(.037*sin(place.z*1.71),.093*cos(place.x*2.16));
 wp=sway(wp,clockSeconds,windward,place.x*.23+place.z*.53+t);
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
 params=vec4(uv,species,scale);
 if(whorl.x>1.5)params.x=-whorl.y;
 #ifndef SHADOW
 vec2 radial=off/(max(.031,length(turns.xy)));
 float handed=sign(.52+turns.y);
 vec3 n=vec3(radial.x-.17*slope.x,.214+.572*t,radial.y-.17*slope.y);
 n.xz+=vec2(turns.y,-turns.x)*(.16*handed/max(.01,length(turns.xy)));
 fibre=vec4(normalize(n),t);
 vec3 base;
 if(species<8.5)base=mix(vec3(.022,.056,.023),vec3(.089,.112,.039),vigor);
 else if(species<9.5)base=mix(vec3(.064,.115,.072),vec3(.176,.182,.096),vigor);
 else if(species<10.5)base=mix(vec3(.031,.102,.022),vec3(.121,.156,.03),vigor);
 else if(species<11.5)base=mix(vec3(.123,.142,.07),vec3(.214,.179,.083),vigor);
 else if(species<12.5)base=mix(vec3(.053,.101,.026),vec3(.29,.192,.079),vigor*vigor);
 else if(species<13.5)base=mix(vec3(.084,.124,.031),vec3(.33,.213,.087),vigor);
 else if(species<14.5)base=mix(vec3(.066,.139,.044),vec3(.177,.173,.054),vigor);
 else base=mix(vec3(.042,.114,.029),vec3(.134,.169,.061),vigor);
 ink=vec4(base*tuning.z,tuning.z);
 #endif
}
`;

const fragmentShader = /* glsl */ `
${lighting}
${projectors}
${leafLighting}
uniform highp sampler2DArray sprays;
varying vec3 wp;
varying vec4 fibre;
varying vec4 params;
varying vec4 ink;
void main(){
 float species=params.z;
 float d=distance(cameraPosition,wp);
 vec3 detail=texture(sprays,params.xyz,-.463).rgb;
 if(params.x<0.)detail=vec3(-params.x,1.,.07);
 float threshold=mix(.487,.247,smoothstep(7.,113.,d));
 float tip=smoothstep(.38,.93,params.y);
 if(detail.g<threshold+.53*(1.-params.w))discard;
 #ifdef SHADOW
 gl_FragColor=vec4(1.);
 #else
 float u=detail.b/detail.g;
 float l=detail.r/detail.g;
 float flower=smoothstep(.674,.891,u);
 float bare=smoothstep(.227,.43,u)*(1.-flower);
 vec3 rgb=ink.rgb;
 if(species>11.5&&species<13.5){
   rgb*=mix(vec3(.54,.566,.39),vec3(1.064,1.049,.99),params.y);
 }
 vec3 stem=vec3(.119,.079,.039)*ink.w;
 vec3 petals=species<11.5?vec3(.892,.784,.506):species<14.5?vec3(1.,.295,.009):vec3(.254,.133,.536);
 rgb=mix(rgb,stem,bare);
 rgb=mix(rgb,petals,flower);
 rgb*=clamp(l*2.067-.263,.196,1.627);
 float h=sat(fibre.w);
 vec3 n=normalize(fibre.xyz+vec3(l-.54,.107*flower,.128-.187*l));
 float ao=sat(.19+.78*h+.29*(l-.5));
 float shade=visibility(wp,n);
 vec3 v=normalize(cameraPosition-wp);
 float weight=mix(.473,.903,tip)*(1.-.54*bare);
 vec3 c=foliage(rgb,n,v,ao,shade*(.39+.74*h),weight);
 if(skyLight.y>.5)c+=rgb*ao*runningLights(wp,n,.0)*.817;
 c+=ao*lanterns(wp,n,v,rgb,vec3(.021),.73);
 gl_FragColor=vec4(atmosphere(c,wp),0.);
 #endif
}
`;

function send(batch, l, i, amount) {
  const k = batch.count++ * 4;
  const p = batch.place,
    t = batch.turns,
    u = batch.tuning;
  p[k] = l[i];
  p[k + 1] = l[i + 1];
  p[k + 2] = l[i + 2];
  p[k + 3] = l[i + 3];
  t[k] = l[i + 4];
  t[k + 1] = l[i + 5];
  t[k + 2] = l[i + 6];
  t[k + 3] = l[i + 7];
  u[k] = l[i + 8];
  u[k + 1] = l[i + 9];
  u[k + 2] = l[i + 10];
  u[k + 3] = amount;
}

export function* plant(stage, road, terrain, trees, ruts) {
  const survey = yield* sowField(road, terrain, stage.groundPrint);
  const verge = ruts ? yield* deposit(road, ruts) : null;
  return new Meadow(stage, trees, ruts, survey, verge);
}
export class Meadow {
  constructor(stage, { sprays }, ruts, { cells, counts }, verge) {
    this.counts = counts;
    this.bins = cells;
    if (ruts) {
      const { cuttings, stones, roots, flakes } = verge;
      cells.push(...cuttings);
      this.chips = new Aggregate(stage, stones, ruts);
      this.roadside = { roots, flakes };
    }
    const uniforms = {
      ...stage.uniforms,
      sprays: unit(sprays),
      pathTexture: unit(ruts?.map ?? null),
      pathFrame: unit(ruts?.layout ?? new T.Vector3()),
    };
    const { material, shadow } = shaderPair({ uniforms, side: T.DoubleSide, vertexShader, fragmentShader });
    this.groups = [0, 1, 2, 3].map(
      (i) =>
        new Stream(
          stage,
          'Coastal meadow ' + i,
          clump(i > 1, i % 2),
          material,
          shadow,
          i < 2 ? 19456 : 8704,
          undefined,
          false,
        ),
    );
    eachView(stage, (v) => this.select(v));
  }
  select(v) {
    const { position, main, near, far, mirror, detail } = v;
    const level = main ? detail : near ? 0.82 * detail : far ? 0.59 * detail : mirror ? 0.327 * detail : 0;
    if (level > 0) {
      const { x, y, z } = position;
      for (const b of this.bins) {
        const bush = b.group === 2;
        if (!bush && (far || level < 0.283)) continue;
        const dx = b.x - x,
          dy = b.y - y,
          dz = b.z - z;
        const farRange = (bush ? 382 : b.group === 1 ? 104 : 94) * level + b.r;
        if (dx * dx + dy * dy + dz * dz > farRange * farRange) continue;
        if (!v.sees(b.x, b.y, b.z, b.r)) continue;
        const l = b.items;
        const outer = bush ? 243 : b.group === 1 ? 84 : 71;
        const inner = bush ? 69 : b.group === 1 ? 43 : 33;
        for (let i = 0; i < l.length; i += STRIDE) {
          const px = l[i],
            py = l[i + 1],
            pz = l[i + 2],
            h = l[i + 6];
          const a = px - x,
            c = pz - z,
            f = py - y;
          const limit =
            level *
            Math.min(bush ? 1.56 : 1.24, (bush ? 0.46 : 0.64) + (bush ? 0.47 : 0.711) * h) *
            l[i + 11];
          const range2 = a * a + c * c + f * f;
          const end = outer * limit;
          if (range2 > end * end || !v.sees(px, py + h * 0.52, pz, h * 1.36 + 0.26)) continue;
          const d = Math.sqrt(range2) / limit;
          const fade =
            d < inner
              ? Math.min(1, (inner - d) / (0.36 * inner))
              : Math.min(0, (outer - d) / (0.36 * outer) - 1);
          const pair = bush ? 2 : 0;
          const batch = this.groups[pair + (fade > 0 && main ? 1 : 0)];
          if (batch.count < batch.capacity) send(batch, l, i, fade);
        }
      }
    }
    for (const group of this.groups) group.flush(v.light);
  }
}
