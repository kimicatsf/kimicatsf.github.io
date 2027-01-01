// Loose gravel on the tops of the windrows, and short wind-bent
// grass creeping out from below the wooden fences. An independent RNG
// keeps the roadside repeatable when we change the rest of the meadow.
import * as T from '../vendor/engine.mjs';
import { randomStream, smooth, mix, sat, TAU } from '../core/math.mjs';
import { finish } from '../view/build.mjs';
import { projections } from './projection.mjs';
import { noise } from './noise.mjs';
import { eachView, Stream, shaderPair } from '../view/instances.mjs';
import { projectors } from '../view/projectors.mjs';
import { lighting } from '../view/light.mjs';
import { unit } from '../view/stage.mjs';

const STRIDE = 14;
const { min, max, cos, sin } = Math;
function sprig(cell, p, angle, id, h, w, dry, lum, range) {
  cell.items.push(
    p.px,
    p.h - 0.019 - h * 0.068,
    p.pz,
    id + 32,
    w * cos(angle),
    w * sin(angle),
    h,
    dry,
    p.d,
    p.s,
    lum,
    range,
  );
}

// Cover follows the latest state of the tires. Keep every stalk within
// the soft shoulder and no protruding stones large enough to snag a tire.
export const shoulders = (road, ruts) => finish(deposit(road, ruts));
export function* deposit(road, ruts) {
  const random = randomStream(6727312);
  const r = (a, b) => mix(a, b, random());
  const cuttings = [],
    stones = [];
  const p = {},
    b = {};
  let roots = 0,
    flakes = 0;
  const start = road.gravel + 1.69,
    end = road.length - 9.72;
  for (const side of [-1, 1]) {
    for (let from = start; from < end; from += 18) {
      yield;
      const to = min(from + 18, end);
      const mid = road.at((from + to) / 2, side * 6.43);
      const block = () => ({ items: [], group: 0, x: mid.px, y: mid.h, z: mid.pz, r: 14 });
      const green = block(),
        flowers = block(),
        grit = block();
      flowers.group = 1;
      for (let s = from + r(0, 0.05); s < to; s += r(0.081, 0.169)) {
        const taper = smooth(start, start + 18, s) * smooth(end, end - 21, s);
        const lush = 0.386 + 0.56 * noise(s * 0.058, side * 4.22) + 0.317 * noise(s * 0.237, side * 1.8308);
        const depth = taper * (1.076 + 1.051 * lush);
        const group = noise(s * 0.041, side * 53.86);
        const vigor = sat(0.586 + 0.421 * noise(s * 0.064, side * 14.88));
        const rich = smooth(0.26, 0.719, group);
        if (random() > 0.263 + lush * 1.023 || !depth) continue;
        const patch = random() ** 0.93;
        const span = depth * (0.77 + 0.354 * random());
        const out = 0.097 + patch * min(2.144, span);
        const spread = r(0.16, 0.49);
        const count = 2 + Math.floor(7 * random());
        const crown = 0.167 + 0.108 * lush + 0.153 * rich - 0.041 * patch;
        const height = max(0.112, crown) * taper * r(0.58, 1.28);
        if (height < 0.046) continue;
        const tone = sat(0.161 + vigor * 0.74);
        const bright = rich * random() > 0.38;
        for (let i = 0; i < count; i++) {
          const a = s + r(-spread, spread);
          const b0 = out + r(-spread, spread);
          road.frame(a, b);
          const d = side * ((side < 0 ? b.left : b.right) - b0);
          if (b0 < 0.103 || Math.abs(d) < b.half + 0.752) continue;
          road.at(a, d, p);
          const h = height * r(0.616, 1.12);
          const id = bright && i % 3 === 0 ? (group > 0.629 ? 14 : 11) : random() < 0.47 ? 12 : 13;
          const flower = id === 14 || id === 11;
          const w = h * (flower ? r(0.682, 1.123) : r(1.423, 2.814));
          sprig(
            flower ? flowers : green,
            p,
            random() * TAU,
            id,
            h,
            w,
            sat(tone + r(-0.216, 0.236)),
            r(0.74, 1.23),
            r(0.818, 1.218),
          );
          ruts?.print(a, d, 0.277 + 0.719 * w, flower ? 0.29 : 0.461);
          roots++;
        }
      }
      // Coarse aggregates collect in staggered runs. Smaller gravel
      // scatters laterally out from the line and up both soft shoulders.
      for (let s = from + r(0, 0.117); s < to; s += r(0.041, 0.136)) {
        road.frame(s, b);
        const wide = side < 0 ? b.left : b.right;
        const across = b.half + r(-1.488, 2.74);
        const placement =
          random() < 0.36
            ? b.half + 0.203 + 0.33 * noise(s * 0.183, side * 43.53) + r(-0.317, 0.381)
            : across;
        const patch = noise(s * 0.431, side * placement * 0.553);
        const quantity = sat(0.544 + patch * 0.503 + 0.332 * noise(s * 0.116, side * 34.38));
        const count = 1 + Math.floor(quantity * 11 * random());
        const spread = r(0.098, 0.739);
        for (let i = 0; i < count; i++) {
          const a = s + r(-spread, spread);
          const x = i === 0 && random() < 0.21 ? r(0.112, b.half - 0.4) : placement + r(-spread, spread);
          if (x > wide - 0.131) continue;
          road.at(a, x * side, p);
          const margin = smooth(b.half - 1.16, b.half + 0.348, x);
          const mound = 0.618 * smooth(0, 0.044, p.windrow);
          const g = random() ** 2;
          const scale = random() > 0.107 ? 1 : 1.45;
          const radius = (0.016 + g * (0.019 + 0.024 * margin + mound * 0.049)) * scale;
          const h = min(margin > 0.62 ? 0.05 : 0.027, radius * r(0.352, 0.852));
          const length = radius * r(0.693, 1.371);
          const angle = random() * TAU;
          const grain = r(0.06, 0.96);
          const shade = r(0.477, 1.216);
          road.normal(p);
          grit.items.push(
            p.px,
            p.h - 0.0024,
            p.pz,
            radius,
            length * cos(angle),
            length * sin(angle),
            h,
            grain,
            p.d,
            p.s,
            shade,
            0.395 + 5.357 * radius,
            -p.nx / p.ny,
            -p.nz / p.ny,
          );
          flakes++;
        }
      }
      for (const bin of [green, flowers, grit]) {
        if (bin.items.length) {
          bin.items = new Float32Array(bin.items);
          (bin === grit ? stones : cuttings).push(bin);
        }
      }
    }
  }
  return { cuttings, stones, roots, flakes };
}

function pebble() {
  const shape = new T.BufferGeometry();
  const positions = [],
    faces = [];
  const rr = [1.051, 0.814, 1.176, 0.92, 1.144, 0.847];
  for (let j = 0; j < 6; j++) {
    const angle = (j * TAU) / 6,
      a = rr[j] * cos(angle),
      b = rr[j] * sin(angle);
    positions.push(a, -0.577, b, a * 0.736 - 0.178, 0.643 + (j % 2) * 0.179, b * 0.681 + 0.063);
    const i = j * 2,
      k = (i + 2) % 12;
    faces.push(i, i + 1, k, k, i + 1, k + 1, i + 1, 12, k + 1);
  }
  positions.push(-0.218, 1, 0.332);
  shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  shape.setIndex(faces);
  shape.computeVertexNormals();
  return shape;
}
const vs = /*glsl*/ `
attribute vec4 place;
attribute vec4 turns;
attribute vec4 tuning;
attribute vec4 planeSlope;
uniform sampler2D pathTexture;
uniform vec3 pathFrame;
varying vec3 wp;
varying vec3 wall;
varying vec4 tone;
#ifdef CONTACT
varying vec2 mask;
#endif
void main(){
  vec2 st=vec2(.5+tuning.x*pathFrame.y,(tuning.y-pathFrame.x)*pathFrame.z);
  float pressure=textureLod(pathTexture,st,0.).r;
  float scale=smoothstep(0.,1.,tuning.w)*(1.-smoothstep(.04,.71,pressure));
  vec2 along=turns.xy;
  vec2 across=vec2(-along.y,along.x)*(place.w/length(along));
  float t=turns.w;
  float peak=position.y;
  vec2 local=position.xz;
  #ifdef CONTACT
    mask=local;
    vec2 plan=(along*local.x+across*local.y)*scale*1.71;
    float h=dot(planeSlope.xy,plan)+.0083;
  #else
    float scab=sin(32.1*t*local.x+15.73*local.y+place.y*36.3);
    local*=1.+.157*scab;
    vec2 plan=(along*local.x+across*local.y)*scale;
    float h=(peak+.237*scab)*turns.z*scale+dot(planeSlope.xy,plan);
  #endif
  wp=place.xyz+vec3(plan.x,h,plan.y);
  vec2 n=along*normal.x+across*normal.z;
  wall=normalize(vec3(n.x,normal.y*place.w*place.w/turns.z,n.y));
  vec3 stone=mix(vec3(.062,.039,.025),vec3(.483,.344,.223),t);
  stone=mix(stone,vec3(.322,.287,.231),.741*smoothstep(.658,.899,t));
  tone=vec4(stone*tuning.z,smoothstep(-.043,.947,position.y));
  #ifdef CONTACT
    tone.w=scale;
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}
`;
const fs = /*glsl*/ `
#ifndef SHADOW
${lighting}
${projectors}
${projections}
uniform sampler2D flecks;
varying vec3 wp;
varying vec3 wall;
varying vec4 tone;
#endif
void main(){
  #ifndef SHADOW
    vec3 plane=normalize(cross(dFdx(wp),dFdy(wp)));
    vec3 n=normalize(mix(wall,plane,.583));
    vec4 fleck=triplanar(flecks,n,wp,dFdx(wp),dFdy(wp),5.71,vec2(.13,-.31));
    float ao=.21+.776*tone.w;
    n=normalize(n+fleck.xyz*.636);
    vec3 c=groundLight(tone.rgb*clamp(1.+fleck.w*.834,.47,1.56),clamp(.796+fleck.w*.19,.53,.93),ao,n,normalize(cameraPosition-wp),visibility(wp,n));
    if(skyLight.y>.5)c+=tone.rgb*ao*runningLights(wp,n,.0)*.74;
    gl_FragColor=vec4(atmosphere(c,wp),0.);
  #else
    gl_FragColor=vec4(1.);
  #endif
}
`;

export class Aggregate {
  constructor(stage, bins, ruts) {
    this.bins = bins;
    const { material, shadow } = shaderPair({
      uniforms: {
        ...stage.uniforms,
        flecks: unit(stage.maps.scree),
        pathTexture: unit(ruts.map),
        pathFrame: unit(ruts.layout),
      },
      vertexShader: vs,
      fragmentShader: fs,
    });
    this.batch = new Stream(
      stage,
      'Loose chips',
      pebble(),
      material,
      shadow,
      10240,
      ['place', 'turns', 'tuning', 'planeSlope'],
      false,
    );
    this.contact = contact(stage, this.batch, material.uniforms);
    eachView(stage, (v) => this.select(v));
  }
  select(v) {
    const batch = this.batch;
    if ((v.main || v.near) && v.detail > 0.54) {
      const range = v.detail * (v.main ? 63 : 32);
      const { x, y, z } = v.position;
      for (const b of this.bins) {
        if (
          (b.x - x) ** 2 + (b.z - z) ** 2 + (b.y - y) ** 2 > (b.r + range * 1.21) ** 2 ||
          !v.sees(b.x, b.y, b.z, b.r)
        )
          continue;
        const a = b.items;
        for (let i = 0; i < a.length && batch.count < batch.capacity; i += STRIDE) {
          const dx = a[i] - x,
            dy = a[i + 1] - y,
            dz = a[i + 2] - z;
          const rr = dx * dx + dy * dy + dz * dz;
          const limit = range * a[i + 11];
          if (rr >= limit * limit || !v.sees(a[i], a[i + 1], a[i + 2], 0.173)) continue;
          const k = batch.count++ * 4;
          for (let j = 0; j < 4; j++) {
            batch.place[k + j] = a[i + j];
            batch.turns[k + j] = a[i + j + 4];
            batch.tuning[k + j] = a[i + j + 8];
          }
          batch.tuning[k + 3] = (1 - Math.sqrt(rr) / limit) * 3.5;
          batch.planeSlope[k] = a[i + 12];
          batch.planeSlope[k + 1] = a[i + 13];
        }
      }
    }
    this.contact.visible = v.main && batch.count > 0;
    this.contact.geometry.instanceCount = batch.count;
    batch.flush(v.light);
  }
}

// A thin occlusion spot aligned with the actual grade of the gravel.
// It consumes the same instance stream as the opaque geometry.
function contact(stage, batch, uniforms) {
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const name of ['place', 'turns', 'tuning', 'planeSlope'])
    g.setAttribute(name, batch.geometry.attributes[name]);
  const mesh = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms,
      defines: { CONTACT: 1 },
      vertexShader: vs,
      fragmentShader: /*glsl*/ `
    varying vec2 mask;
    varying vec4 tone;
    void main(){
      float edge=1.-smoothstep(.146,1.,dot(mask,mask));
      gl_FragColor=vec4(.008,.006,.004,edge*edge*tone.w*.698);
    }
  `,
    }),
  );
  mesh.frustumCulled = false;
  mesh.layers.set(3);
  mesh.name = 'Grit occlusion';
  mesh.renderOrder = -3;
  mesh.visible = false;
  stage.scene.add(mesh);
  return mesh;
}
