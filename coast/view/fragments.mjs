import * as T from '../vendor/engine.mjs';
import { FIELD } from '../core/field.mjs';
import { sat, smooth } from '../core/math.mjs';
import { eachView, Stream } from './instances.mjs';
import { GravelSpray } from './shingle.mjs';
import { lighting } from './light.mjs';
import { V, unit } from './stage.mjs';

const paint = FIELD.map((row) => new T.Color('#' + row.colors[0]));
const shardVertex = /*glsl*/ `
attribute vec4 place;
attribute vec4 turns;
uniform vec3 chip[8];
varying float fleck;
varying vec3 wp;
varying vec3 wn;
varying vec3 tint;
mat2 rotate(float c,float s){return mat2(c,s,-s,c);}
void main(){
 float r=turns.y;
 vec3 q=position;
 q*= .904+.162*sin(dot(q,vec3(12.,6.,9.))+r*43.);
 fleck=step(.5,turns.w);
 q*=mix(vec3(1.32,.65+.26*r,.91),vec3(1.31,.076,.72),fleck);
 q.yz=rotate(cos(turns.x),sin(turns.x))*q.yz;
 q.xz=rotate(cos(turns.z),sin(turns.z))*q.xz;
 wp=place.xyz+q*place.w;
 wn=normalize(q);
 tint=mix(vec3(.018,.013,.011),vec3(.211,.167,.144),r*r);
 tint=mix(tint,vec3(.364,.32,.272),smoothstep(.91,1.,r));
 if(fleck>.5)tint=chip[int(turns.w)-1];
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}
`;
const shardFragment = /*glsl*/ `
${lighting}
varying float fleck;
varying vec3 wp;
varying vec3 wn;
varying vec3 tint;
void main(){
 vec3 face=normalize(cross(dFdx(wp),dFdy(wp)));
 vec3 n=normalize(wn*.35+face);
 float light=visibility(wp,n);
 vec3 c=diffuse(tint,.73,n,light);
 if(fleck>.5)c+=ggx(vec3(.053),.27,n,normalize(cameraPosition-wp))*sunColor*max(dot(n,sun),0.)*light;
 gl_FragColor=vec4(c,.304);
}
`;

const emberVertex = /*glsl*/ `
uniform vec3 drift;
uniform float scan;
attribute vec4 place;
attribute vec4 surge;
varying vec2 st;
varying vec2 bright;
void main(){
 vec4 p=viewMatrix*vec4(place.xyz,1.);
 vec3 v=mat3(viewMatrix)*(surge.xyz-drift);
 vec2 along=v.xy-v.z*(p.xy/min(-.01,p.z));
 vec2 tangent=length(along)>.001?normalize(along):vec2(1.,0.);
 float stretch=min(.392,length(along)*.0051);
 float radius=max(place.w,-p.z*scan);
 float wide=radius*2.62;
 vec2 shoulder=vec2(-tangent.y,tangent.x);
 p.xy+=tangent*(position.x*(wide*2.+stretch)-.42*stretch)+shoulder*position.y*(wide*2.);
 st=uv;
 bright=vec2(surge.w,place.w/radius);
 gl_Position=projectionMatrix*p;
}
`;
const emberFragment = /*glsl*/ `
varying vec2 st;
varying vec2 bright;
void main(){
 float center=st.y-.5;
 float life=bright.x;
 float intensity=(.081+.92*st.x)*(1.-smoothstep(.78,1.,st.x))*smoothstep(0.,.13,st.x);
 float core=exp(-center*center*123.);
 float glow=exp(-center*center*21.);
 vec3 light=mix(vec3(3.7,.34,.028),vec3(12.,4.7,.69),life*life);
 vec3 c=(light*core+vec3(2.41,.27,.018)*glow)*life*bright.y*intensity;
 gl_FragColor=vec4(c,0.);
}
`;
export class Fragments {
  constructor(stage, road) {
    this.stage = stage;
    this.spray = new GravelSpray(road);
    const chips = new T.ShaderMaterial({
      uniforms: { ...stage.uniforms, chip: unit(paint) },
      vertexShader: shardVertex,
      fragmentShader: shardFragment,
    });
    this.stones = new Stream(
      stage,
      'Shale',
      new T.IcosahedronGeometry(1, 0),
      chips,
      null,
      4096,
      ['place', 'turns'],
      false,
    );
    const streak = new T.ShaderMaterial({
      uniforms: { drift: unit(V()), scan: unit(0) },
      vertexShader: emberVertex,
      fragmentShader: emberFragment,
      blending: T.AdditiveBlending,
      premultipliedAlpha: true,
      transparent: true,
      depthWrite: false,
    });
    this.drift = streak.uniforms.drift.value;
    this.sparks = new Stream(
      stage,
      'Hot particles',
      new T.PlaneGeometry(1, 1),
      streak,
      null,
      4096,
      ['place', 'surge'],
      false,
    );
    this.sparks.mesh.renderOrder = 6;
    this.last = V();
    this.time = 0;
    this.put = this.put.bind(this);
    stage.prepare.push((dt) => {
      const { film, camera } = stage;
      const d = this.drift.subVectors(camera.position, this.last);
      if (film.cut || dt < 0.001 || d.length() > 9) d.set(0, 0, 0);
      else d.multiplyScalar(1 / dt);
      this.last.copy(camera.position);
      streak.uniforms.scan.value = 1 / (film.frame.height * camera.projectionMatrix.elements[5]);
    });
    eachView(stage, (view) => {
      if (!view.main && !view.mirror) {
        this.sparks.mesh.visible = this.stones.mesh.visible = false;
        return;
      }
      this.view = view;
      this.spray.sample(this.time, this.put);
      this.sparks.flush(false);
      this.stones.flush(false);
    });
  }
  put(q, p, age, size, turn) {
    const { view } = this,
      { x, y, z } = q;
    const pos = view.camera.position;
    const d2 = (x - pos.x) ** 2 + (y - pos.y) ** 2 + (z - pos.z) ** 2;
    const reach = p.hot ? 92 : 17 + 1070 * p.radius;
    if (d2 > (reach * view.detail) ** 2 || d2 < 0.55 || !view.sees(x, y, z, 0.28)) return;
    const s = p.hot ? this.sparks : this.stones;
    const i = 4 * s.count++;
    s.place[i] = x;
    s.place[i + 1] = y;
    s.place[i + 2] = z;
    const mask =
      smooth(0.55, 2.5, d2) * smooth(reach ** 2, 0.52 * reach ** 2, d2 / (view.detail * view.detail));
    s.place[i + 3] = Math.max(0.000001, size * mask);
    if (p.hot) {
      s.surge[i] = q.vx;
      s.surge[i + 1] = q.vy;
      s.surge[i + 2] = q.vz;
      s.surge[i + 3] = sat(1 - age / p.limit);
    } else {
      s.turns[i] = turn;
      s.turns[i + 1] = p.seed;
      s.turns[i + 2] = turn * (1.42 + p.seed);
      s.turns[i + 3] = p.flake;
    }
  }
}
