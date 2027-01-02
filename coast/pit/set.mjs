// Use the car's current livery and the sky already on the circuit.
// The pass photographs that scene just once per size or change of
// weather. The cat, flight case and foil then have the GPU to themselves.
import * as T from '../vendor/engine.mjs';
import { kitten } from './kitten.mjs';
import { Poses } from './pose.mjs';
import { Motion } from './motion.mjs';
import { PitShadow } from './shade.mjs';
import { worktop } from './worktop.mjs';
import { crinkle } from './crinkle.mjs';
import { rattle } from './rattle.mjs';
import { CoatBudget } from './levels.mjs';

const plateShader = /*glsl*/ `
varying vec2 t;
void main(){t=uv;gl_Position=vec4(position.xy,0.,1.);}
`;
function pass(uniforms, fragmentShader) {
  const shader = new T.ShaderMaterial({
    uniforms,
    fragmentShader,
    vertexShader: plateShader,
    depthTest: false,
    depthWrite: false,
    blending: T.NoBlending,
  });
  const plane = new T.Mesh(new T.PlaneGeometry(2, 2), shader);
  plane.frustumCulled = false;
  return plane;
}

const blur = /*glsl*/ `
uniform sampler2D view;
uniform vec2 scale;
varying vec2 t;
void main(){
  vec3 sum=vec3(0.);
  float weight=0.;
  vec2 direction=vec2(.9816,.1908);
  for(int i=0;i<52;i++){
    vec2 d=direction*sqrt((float(i)+.5)/52.);
    vec3 c=texture2D(view,t+d*scale).rgb;
    float hot=dot(c,vec3(.27,.57,.16));
    float w=1.+.944*smoothstep(.67,.994,hot);
    sum+=c*c*w;weight+=w;
    direction=mat2(-.73737,.67549,-.67549,-.73737)*direction;
  }
  gl_FragColor=vec4(sqrt(sum/weight),1.);
}
`;
const scenery = /*glsl*/ `
uniform sampler2D view;
uniform vec2 offset;
varying vec2 t;
void main(){
 vec2 st=.5+(t-.5)*.948+offset;
 vec3 c=texture2D(view,st).rgb;
 gl_FragColor=vec4(mix(c,vec3(.19,.125,.103),.132),1.);
}
`;
const print = /*glsl*/ `
uniform sampler2D view;
uniform vec2 centre;
varying vec2 t;
void main(){
 vec3 c=texture2D(view,t).rgb;
 float e=dot(t-centre,t-centre);
 c*=1.-min(.32,.362*e);
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5;
 gl_FragColor=vec4(c+grain*.009,1.);
}
`;

function coverage(r) {
  const g = r.getContext();
  const samples = (type) => g.getInternalformatParameter(g.RENDERBUFFER, type, g.SAMPLES);
  const colors = samples(g.RGBA8),
    depth = samples(g.DEPTH_COMPONENT24);
  return [4, 2].find((k) => colors.includes(k) && depth.includes(k)) ?? 0;
}

export class PitSet {
  static async create(renderer, compact) {
    const [kit, plate] = await Promise.all([
      kitten(compact ? 0.917 : 2.42, compact),
      new T.TextureLoader().loadAsync('assets/kimi-77.svg'),
    ]);
    return new PitSet(renderer, compact, kit, plate);
  }
  constructor(renderer, compact, kit, plate) {
    this.r = renderer;
    this.kit = kit;
    this.plate = plate;
    this.compact = compact;
    this.poses = new Poses(kit.uniforms);
    this.motion = new Motion();
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(20, 1, 20, 3000);
    this.shadow = new PitShadow(renderer, compact);
    this.ball = crinkle();
    this.case = worktop(this.shadow, this.poses, this.ball, plate);
    this.shadow.setup(kit, this.ball, this.case);
    this.lamps = this.case.material.uniforms.lights;
    this.scene.add(this.case, this.ball, kit.actor);
    this.screen = new T.WebGLRenderTarget(1, 1, { samples: coverage(renderer) });
    this.base = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
    this.still = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
    this.blur = pass({ view: { value: this.base.texture }, scale: { value: new T.Vector2() } }, blur);
    this.back = pass({ view: { value: this.still.texture }, offset: { value: new T.Vector2() } }, scenery);
    this.back.renderOrder = -10;
    this.scene.add(this.back);
    this.print = pass(
      { view: { value: this.screen.texture }, centre: { value: new T.Vector2(0.5, 0.5) } },
      print,
    );
    this.shot = new T.Vector3();
    this.center = new T.Vector3();
    this.resolution = 1;
    this.ROOT = { x: 0.5, y: 0.5, w: 1, h: 1 };
  }

  // Warm both directions before starting a timed round. A browser can
  // allow graphics while declining Web Audio. The trial still runs.
  warm(audio) {
    if (!audio.ctx || audio.disposed) return false;
    if (audio.buffers.has('roll-left')) return true;
    try {
      const [l, r] = rattle(audio.ctx.sampleRate);
      audio.prepare('roll-right', [l, r]);
      audio.prepare('roll-left', [r, l]);
      return true;
    } catch {
      return false;
    }
  }

  monitor(budget) {
    this.load = new CoatBudget(budget, this.compact);
  }

  sample(now, full, game) {
    const resolution = this.load.sample(now, full, game, this.kit);
    if (resolution !== null && resolution !== this.resolution) {
      this.resolution = resolution;
      this.frame(this.projected);
    }
  }

  capture(stage) {
    const { r, base, still, blur } = this;
    const { width, height } = r.domElement;
    const cap = Math.min(1, 856 / Math.max(width, height));
    const w = Math.max(1, Math.round(width * cap)),
      h = Math.max(1, Math.round(height * cap));
    base.setSize(w, h);
    still.setSize(w, h);
    const radius = 0.026 * Math.min(w, h);
    blur.material.uniforms.scale.value.set(radius / w, radius / h);
    r.setRenderTarget(base);
    r.render(stage.film.quad, stage.film.eye);
    r.setRenderTarget(still);
    r.render(blur, this.camera);
    r.setRenderTarget(null);
  }
  frame(box = this.ROOT) {
    const { width, height } = this.r.domElement;
    const cap =
      this.resolution *
      Math.min(1, Math.sqrt((this.compact ? 940000 : 2480000) / Math.max(1, width * height)));
    const w = Math.max(1, Math.round(width * cap)),
      h = Math.max(1, Math.round(height * cap));
    this.screen.setSize(w, h);
    this.kit.uniforms.pixel.value = 1 / h;
    const a = w / h;
    // On wide screens the left plunger must clear the timer, including
    // when the cursor takes the camera all the way across the bench.
    const safe = box.x > 0.56 ? 381 : 316;
    const full = Math.max(276 / Math.max(0.177, box.h), safe / Math.max(0.179, a * box.w));
    this.camera.aspect = a;
    this.camera.fov = (Math.atan(full / (2 * 707)) * 360) / Math.PI;
    this.camera.updateProjectionMatrix();
    const m = this.camera.projectionMatrix;
    m.elements[8] = 1 - 2 * box.x;
    m.elements[9] = 2 * box.y - 1;
    this.camera.projectionMatrixInverse.copy(m).invert();
    this.print.material.uniforms.centre.value.set(box.x, 1 - box.y);
    this.center.set(0, -28, 71);
    this.camera.position.set(-16, 104, 766);
    this.camera.lookAt(this.center);
    this.camera.updateMatrixWorld();
    this.projected = box;
  }
  project(p) {
    const q = this.shot.copy(p).project(this.camera);
    return { x: 0.5 + 0.5 * q.x, y: 0.5 - 0.5 * q.y };
  }
  draw(now, game, reduced) {
    const { r, motion, poses, ball, camera, screen } = this;
    const state = motion.track(now, game, reduced, poses, ball);
    this.lamps.value = game.lights;
    this.case.material.uniforms.press.value = motion.toy.pressed;
    const up = 1 - state.aimed;
    const drift = reduced ? 0 : up * (0.11 * motion.h + 0.033 * Math.cos(motion.clock * 0.473));
    const pitch = 0.182 - (reduced ? 0 : 0.024 * motion.k);
    const d = 707 * Math.cos(pitch);
    camera.position.set(d * Math.sin(drift), 707 * Math.sin(pitch), d * Math.cos(drift)).add(this.center);
    camera.lookAt(this.center);
    this.back.material.uniforms.offset.value.set(-drift * 0.111, (pitch - 0.182) * 0.364);
    r.info.reset();
    this.shadow.draw(this.scene);
    r.setRenderTarget(screen);
    r.render(this.scene, camera);
    r.setRenderTarget(null);
    r.render(this.print, camera);
    return state;
  }
  dispose() {
    for (const mesh of [
      this.kit.actor,
      this.kit.hair,
      this.case,
      this.ball,
      this.blur,
      this.back,
      this.print,
    ]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.plate.dispose();
    this.kit.uniforms.coat.value.dispose();
    this.screen.dispose();
    this.base.dispose();
    this.still.dispose();
    this.shadow.dispose();
  }
}
