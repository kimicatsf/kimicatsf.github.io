import * as T from '../vendor/engine.mjs';
import { fragment as paint } from './paint.mjs';
import { casing } from './casing.mjs';
import { eachView } from './instances.mjs';
import { unit, V } from './stage.mjs';
import { clamp } from '../core/math.mjs';

// Each tile is a short exposure of one wheel, including the fixed caliper.
// Rotate the actual geometry about the axle, sharing the lighting, material
// and reflection probe. Project each sample into a disjoint part of a small
// render target. No frame history or random wheel speeds are needed.
const sample = /*glsl*/ `
${casing}
attribute vec2 uv1;
uniform vec4 area;
uniform vec4 slots;
uniform float turn;
uniform float pixel;
varying vec3 wp;
varying vec3 norm;
varying vec3 pos;
varying vec4 finish;
void main(){
  float i=float(gl_InstanceID);
  // A short, deterministic shutter with stratified taps. Subpixel
  // offsets reduce crawl on vent holes and the thin machined edges.
  float a=((i+.5+.54*(fract(i*.414213562+.37)-.5))/slots.w-.5)*turn;
  vec3 p=position,n=normal;
  mat2 spin=mat2(cos(a),sin(a),-sin(a),cos(a));
  p.yz=spin*p.yz;
  n.yz=spin*n.yz;
  wp=(modelMatrix*vec4(p,1.)).xyz;
  norm=mat3(modelMatrix)*n;
  casingAt(wp,norm);
  pos=position;
  finish=vec4(uv,uv1);
  vec4 clip=projectionMatrix*viewMatrix*vec4(wp,1.);
  float j=i+slots.x;
  vec2 tile=vec2(mod(j,slots.y),floor(j/slots.y));
  vec2 center=(tile+.5)*(2./slots.y)-1.;
  center.y+=slots.z;
  clip.xy=(clip.xy-area.xy*clip.w)*area.zw+center*clip.w;
  vec2 sub=fract(vec2(.754877666,.56984029)*(i+.5))-.5;
  clip.xy+=sub*pixel*clip.w;
  gl_Position=clip;
}
`;
const resolveVS = /*glsl*/ `
${casing}
uniform mat4 steady;
varying vec4 screen;
void main(){
 vec4 w=modelMatrix*vec4(position,1.);
 vec3 p=w.xyz, n=vec3(0.);
 casingAt(p,n);
 w.xyz=p;
 screen=steady*w;
 gl_Position=projectionMatrix*viewMatrix*w;
}
`;
const resolveFS = /*glsl*/ `
uniform vec4 area;
uniform vec4 slots;
uniform sampler2D film;
varying vec4 screen;
void main(){
  vec2 uv=(screen.xy/screen.w-area.xy)*area.zw*.5;
  uv+=vec2(.5/slots.y,.5/slots.y+.5*slots.z);
  vec3 sum=vec3(0.);
  float row=1./slots.y;
  float first=slots.x;
  float column=mod(first,slots.y);
  vec2 st=uv+vec2(column,floor(first/slots.y))*row;
  for(int i=0;i<32;i++){
    if(float(i)>=slots.w)break;
    vec4 tap=texture2D(film,st);
    sum+=(exp2(7.*tap.rgb)-1.)*.125+vec3(.0045,.004,.0036)*(1.-tap.a);
    column+=1.;
    st.x+=row;
    if(column>=slots.y){
      column=0.;
      st.x=uv.x;
      st.y+=row;
    }
  }
  gl_FragColor=vec4(sum/slots.w,1.);
}
`;

const { min, ceil, abs, sqrt } = Math;
const tileSizes = [320, 240, 192, 160, 120, 96, 80, 60, 48, 40, 32, 24, 20, 16];
const nearest = (a, b) => b.span - a.span;

// Pack samples in descending order, sharing incomplete rows between
// wheels of similar sizes. Once full, the smallest wheels use the usual
// single sample. Limit work when many opponents are on screen.
export function layout(list, width, sport) {
  list.sort(nearest);
  let row = 0,
    slot = 0,
    last = 0,
    triangles = 0,
    accepted = 0;
  for (const job of list) {
    const maxSize = min(sport ? 174 : 346, job.span * 1.296);
    const frames = clamp(ceil(3.05 + job.arc * min(28, job.span * 0.277)), 4, sport ? 14 : 28);
    if (triangles + frames * job.cost > (sport ? 354000 : 1320000)) continue;
    for (const size of tileSizes) {
      if (size > maxSize || size > width || !Number.isInteger(width / size)) continue;
      const cols = width / size;
      const top = last === size ? row : row + (last ? ceil(slot / (width / last)) * last : 0);
      const index = last === size ? slot : 0;
      if (top + ceil((index + frames) / cols) * size > width) continue;
      job.side = size;
      job.slot = index;
      job.top = top;
      job.frames = frames;
      job.active = true;
      last = size;
      slot = index + frames;
      row = top;
      triangles += job.cost * frames;
      accepted++;
      break;
    }
  }
  return accepted;
}

const viewPoint = V(),
  direction = V();
// Include the broadest outside rim and lateral tire deflection. The
// bound follows the axle rather than using a square patch per car.
export function footprint(job, eye, frame, shutter) {
  const { rim, spec } = job.hub;
  const radius = spec ? Math.hypot(spec.free, 0.5 * spec.width + 0.025) + 0.011 : 0.373;
  const m = rim.matrixWorld;
  const p = viewPoint.setFromMatrixPosition(m).applyMatrix4(eye.matrixWorldInverse);
  const d = -p.z;
  if (d < 0.43 || d > 47) return false;
  const axis = direction.setFromMatrixColumn(m, 0).transformDirection(eye.matrixWorldInverse);
  if (-axis.dot(p) < 0.103 + min(0.08, 0.009 * d)) return false;
  const P = eye.projectionMatrix.elements;
  const t = 1 / (d * d - radius * radius);
  const r = P[5] * radius * sqrt(t * (1 + (p.x * p.x + p.y * p.y) * t));
  const x = P[0] * p.x * d * t - P[8],
    y = P[5] * p.y * d * t - P[9];
  if (abs(x) > 1 + r / eye.aspect || abs(y) > 1 + r) return false;
  const span = r * frame.height;
  const arc = min(1.86, abs(job.hub.speed) * shutter);
  if (span < 15 || span * arc < 2.9) return false;
  job.x = x;
  job.y = y;
  job.span = span + 4;
  job.arc = arc;
  return true;
}

function drawObject(scene, mesh, uniforms) {
  const g = new T.InstancedBufferGeometry();
  for (const [name, v] of Object.entries(mesh.geometry.attributes)) g.setAttribute(name, v);
  g.setIndex(mesh.geometry.index);
  const shader = new T.ShaderMaterial({
    uniforms,
    defines: { ROTARY: 1 },
    vertexShader: sample,
    fragmentShader: paint,
  });
  const model = new T.Mesh(g, shader);
  model.frustumCulled = false;
  model.matrixAutoUpdate = false;
  model.visible = false;
  scene.add(model);
  return model;
}

// A recessed backing fills the negative space behind the spokes. It
// receives the integrated colour only in the main view. Nothing is added
// in front of the real tire, rotor or caliper.
function plate() {
  const g = new T.BufferGeometry();
  const points = [-0.084, 0, 0],
    index = [];
  for (let i = 0; i < 44; i++) {
    const t = (i * 2 * Math.PI) / 44;
    points.push(-0.084, Math.cos(t) * 0.173, Math.sin(t) * 0.173);
    index.push(0, i + 1, ((i + 1) % 44) + 1);
  }
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  g.setIndex(index);
  return g;
}

class Job {
  constructor(capture, model, hub, cap) {
    this.hub = hub;
    this.model = model;
    this.active = false;
    this.cost = (hub.rim.geometry.index.count + hub.caliper.geometry.index.count) / 3;
    this.stamp = unit(new T.Vector4());
    this.slots = unit(new T.Vector4());
    this.turn = unit(0);
    const setup = { slots: this.slots, area: this.stamp, pixel: capture.pixel };
    const panel = { ...model.uniforms, ...setup };
    this.wheel = drawObject(capture.scene, hub.rim, { ...panel, turn: this.turn });
    this.brake = drawObject(capture.scene, hub.caliper, { ...panel, turn: unit(0) });
    this.resolve = new T.ShaderMaterial({
      uniforms: { ...panel, film: unit(capture.buffer.texture), steady: unit(capture.steady) },
      vertexShader: resolveVS,
      fragmentShader: resolveFS,
    });
    this.backing = new T.Mesh(cap, this.resolve);
    this.backing.layers.set(9);
    this.backing.position.x = -0.5 * (hub.spec.width - 0.238);
    this.backing.visible = false;
    hub.upright.add(this.backing);
  }
  show(main) {
    const on = main && this.active;
    this.hub.rim.material = this.hub.caliper.material = on ? this.resolve : this.model.paint;
    this.backing.visible = on;
  }
  schedule(frame, width) {
    const { hub } = this;
    const scale = this.side / (width * this.span);
    this.stamp.value.set(this.x, this.y, frame.width * scale, frame.height * scale);
    this.slots.value.set(this.slot, width / this.side, (2 * this.top) / width, this.frames);
    this.turn.value = this.arc;
    this.wheel.visible = this.brake.visible = true;
    this.wheel.matrix.copy(hub.rim.matrixWorld);
    this.brake.matrix.copy(hub.caliper.matrixWorld);
    this.wheel.matrixWorldNeedsUpdate = true;
    this.brake.matrixWorldNeedsUpdate = true;
    this.wheel.geometry.instanceCount = this.brake.geometry.instanceCount = this.frames;
  }
  dispose() {
    for (const obj of [this.wheel, this.brake]) {
      obj.material.dispose();
      obj.geometry.dispose();
    }
    this.resolve.dispose();
    this.backing.removeFromParent();
  }
}

export class Rotary {
  constructor(stage, models) {
    this.stage = stage;
    this.jobs = [];
    this.list = [];
    this.scene = new T.Scene();
    this.pixel = unit(0);
    this.buffer = new T.WebGLRenderTarget(1, 1);
    this.clear = new T.Color();
    this.steady = new T.Matrix4();
    this.plate = plate();
    stage.camera.layers.enable(9);
    for (const model of models)
      for (const hub of model.hubs) {
        this.jobs.push(new Job(this, model, hub, this.plate));
      }
    stage.auxiliary.push(() => this.capture());
    eachView(stage, (v) => {
      for (const job of this.jobs) job.show(v.main);
    });
  }
  capture() {
    const { stage, list } = this;
    const { renderer, camera, film } = stage;
    const sport = stage.quality === 'sport';
    const width = sport ? 960 : 1920;
    const shutter = stage.quality === 'lite' ? 0 : clamp(stage.fx.blur * 0.01094, 0, 0.013);
    list.length = 0;
    for (const job of this.jobs) {
      job.active = job.wheel.visible = job.brake.visible = false;
      if (!shutter || !job.model.car.visible || !job.hub.upright.visible) continue;
      if (footprint(job, camera, film.frame, shutter)) list.push(job);
    }
    if (!list.length || !layout(list, width, sport)) return;
    this.pixel.value = 2 / width;
    this.buffer.setSize(width, width);
    this.steady.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    for (const job of list) if (job.active) job.schedule(film.frame, width);
    const a = renderer.getClearAlpha();
    renderer.getClearColor(this.clear);
    renderer.setRenderTarget(this.buffer);
    renderer.setClearColor(0, 0);
    renderer.render(this.scene, camera);
    renderer.setClearColor(this.clear, a);
  }
  dispose() {
    this.buffer.dispose();
    for (const job of this.jobs) job.dispose();
    this.plate.dispose();
  }
}
