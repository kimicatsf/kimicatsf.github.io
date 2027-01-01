import * as T from '../vendor/engine.mjs';
import { DETAIL, unit, V } from './stage.mjs';

// A rolling cube of linear radiance tied to the player's position. Reflect
// the track, barriers and sky, but exclude the reflective bodies themselves.
// On cuts initialise all directions, then spread updates over six frames.
export class Probe {
  constructor(stage) {
    this.stage = stage;
    this.center = V();
    this.last = V(1e7, 0, 0);
    this.next = 0;
    this.cells = [0, 4, 1, 5, 2, 3];
    this.uniforms = {
      surroundings: unit(null),
      liveReflection: unit(0),
    };
    Object.assign(stage.uniforms, this.uniforms);
    this.configure();
    stage.reflect = (dt) => this.update(dt);
  }
  configure() {
    const { stage } = this,
      size = DETAIL[stage.quality].probe;
    this.size = size;
    this.target?.dispose();
    this.target = new T.WebGLCubeRenderTarget(size, {
      type: stage.film.float ? T.HalfFloatType : T.UnsignedByteType,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
      magFilter: T.LinearFilter,
    });
    this.lens = new T.CubeCamera(0.44, 4000, this.target);
    this.lens.layers.enable(1);
    this.uniforms.surroundings.value = this.target.texture;
    this.uniforms.liveReflection.value = stage.quality === 'lite' ? 0.7 : 0.97;
    this.last.x = 1e7;
  }
  update(dt) {
    const { stage } = this,
      { scene, renderer } = stage;
    if (this.size !== DETAIL[stage.quality].probe) this.configure();
    const { target, lens, center } = this;
    lens.position.copy(center);
    stage.uniforms.lightPass.value = 1;
    if (stage.film.cut || this.last.distanceToSquared(center) > 100) {
      lens.update(renderer, scene);
    } else if (dt > 0 && (stage.quality !== 'lite' || stage.count % 3 === 0)) {
      lens.updateMatrixWorld();
      const side = this.cells[this.next];
      this.next = (this.next + 1) % 6;
      renderer.setRenderTarget(target, side);
      renderer.render(scene, lens.children[side]);
    }
    this.last.copy(center);
    stage.uniforms.lightPass.value = 0;
    if (this.mirror?.visible) this.mirror.capture();
  }
  dispose() {
    this.target.dispose();
    this.stage.reflect = null;
  }
}

// The mirror is a real additional camera. Only the main camera sees the
// surface, so the rear image never samples its own render target.
export class Mirror {
  constructor(probe, model) {
    const stage = probe.stage;
    this.model = model;
    this.stage = stage;
    this.eye = new T.PerspectiveCamera(19, 4.14, 0.27, 1300);
    this.eye.layers.enable(1);
    this.eye.layers.enable(2);
    this.eye.layers.enable(3);
    this.target = new T.WebGLRenderTarget(512, 124, {
      depthTexture: new T.DepthTexture(512, 124, T.UnsignedIntType),
      type: stage.film.float ? T.HalfFloatType : T.UnsignedByteType,
    });
    const material = new T.ShaderMaterial({
      uniforms: { viewFeed: unit(this.target.texture), spray: unit(null), hazy: unit(0) },
      vertexShader: `varying vec2 t;
        void main(){t=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D viewFeed;
        uniform sampler2D spray;
        uniform float hazy;
        varying vec2 t;
        void main(){
          vec2 uv=vec2(1.-t.x,t.y);
          vec3 c=texture2D(viewFeed,uv).rgb;
          if(hazy>.5){
            vec4 cloud=texture2D(spray,uv);
            c=c*(1.-.652*cloud.a)+.652*cloud.rgb;
          }
          float edge=smoothstep(.37,.5,max(abs(t.x-.5),abs(t.y-.5)));
          gl_FragColor=vec4(c*vec3(.78,.83,.86)*(1.-edge*.21)+vec3(.014,.017,.021),1.);
        }`,
    });
    this.surface = new T.Mesh(new T.PlaneGeometry(0.268, 0.06), material);
    this.surface.position.set(0.01, 1.192, -0.1026);
    this.surface.layers.set(4);
    stage.camera.layers.enable(4);
    model.car.add(this.surface);
    this.visible = false;
    this.v = V();
    this.last = 0;
    probe.mirror = this;
  }
  set visible(value) {
    this.surface.visible = value;
  }
  get visible() {
    return this.surface.visible;
  }
  capture() {
    const { stage, eye, model } = this;
    if (
      !stage.film.cut &&
      stage.count - this.last < (stage.quality === 'ultra' ? 1 : stage.quality === 'sport' ? 2 : 4)
    )
      return;
    this.last = stage.count;
    const c = model.car;
    c.updateWorldMatrix(true, false);
    eye.position.set(0.01, 1.18, 1.68).applyMatrix4(c.matrixWorld);
    eye.up.set(0, 1, 0).transformDirection(c.matrixWorld);
    eye.lookAt(this.v.set(0.01, 1.101, 4.8).applyMatrix4(c.matrixWorld));
    const wasVisible = c.visible;
    c.visible = false;
    stage.uniforms.lightPass.value = 2;
    stage.renderer.setRenderTarget(this.target);
    stage.renderer.render(stage.scene, eye);
    c.visible = wasVisible;
    stage.uniforms.lightPass.value = 0;
    const weather = stage.film.weather?.draw(eye, this.target);
    const u = this.surface.material.uniforms;
    u.spray.value = weather ?? null;
    u.hazy.value = weather ? 1 : 0;
  }
  dispose() {
    this.target.dispose();
    this.surface.geometry.dispose();
    this.surface.material.dispose();
    this.surface.removeFromParent();
  }
}
