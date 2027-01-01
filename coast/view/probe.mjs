import * as T from '../vendor/engine.mjs';
import { deform } from './creases.mjs';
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

const feed = /* glsl */ `
uniform sampler2D viewFeed;
uniform sampler2D spray;
uniform float hazy;
vec3 picture(vec2 uv) {
  vec3 c=texture2D(viewFeed,uv).rgb;
  if(hazy>.5){
    vec4 cloud=texture2D(spray,uv);
    c=c*(1.-.652*cloud.a)+.652*cloud.rgb;
  }
  return c*vec3(.812,.853,.879)+vec3(.009,.011,.015);
}
`;
const displayVertex = /* glsl */ `
varying vec2 t;
void main(){t=uv;gl_Position=projectionMatrix*(modelViewMatrix*vec4(position,1.));}
`;
const displayFragment = /* glsl */ `
${feed}
varying vec2 t;
void main(){
  vec3 c=picture(vec2(1.-t.x,t.y));
  float edge=smoothstep(.37,.5,max(abs(t.x-.5),abs(t.y-.5)));
  gl_FragColor=vec4(c*(1.-edge*.21),1.);
}
`;
const convexVertex = /* glsl */ `
${deform}
varying vec3 incident;
varying vec3 silver;
varying float edge;
void main(){
  vec3 p=position,n=normal;
  wrinkle(p,n);
  vec4 point=modelMatrix*vec4(p,1.);
  incident=point.xyz-cameraPosition;
  silver=mat3(modelMatrix)*n;
  edge=uv.x;
  gl_Position=projectionMatrix*(modelViewMatrix*vec4(p,1.));
}
`;
const convexFragment = /* glsl */ `
${feed}
varying vec3 incident;
varying vec3 silver;
varying float edge;
uniform mat4 receiver;
void main(){
  vec3 ray=reflect(incident,normalize(silver));
  vec4 uv=receiver*vec4(ray,0.);
  vec2 at=.5+.5*uv.xy/max(uv.w,.00001);
  vec3 c=picture(clamp(at,0.,1.));
  float edgeShade=1.-.34*smoothstep(.89,1.015,edge);
  float margin=1.-smoothstep(.484,.524,max(abs(at.x-.5),abs(at.y-.5)));
  gl_FragColor=vec4(c*edgeShade*margin,1.);
}
`;

// Approximate the virtual camera by the paraxial image of the eye
// behind a convex spherical reflector. For a distant point the pixel
// lookup uses the exact reflected direction, including head movement.
export function imageDistance(radius, range) {
  return (radius * range) / (2 * range + radius);
}

class Feed {
  constructor(stage, model, surface) {
    const side = Boolean(surface);
    this.surface = surface ?? new T.Mesh(new T.PlaneGeometry(0.268, 0.06), model.paint);
    this.stage = stage;
    this.model = model;
    this.side = side;
    const width = side ? 288 : 592,
      height = 144;
    const eye = (this.eye = new T.PerspectiveCamera(
      side ? 27.8 : 19,
      width / height,
      side ? 0.486 : 0.27,
      1300,
    ));
    for (const i of [1, 2, 3]) eye.layers.enable(i);
    this.target = new T.WebGLRenderTarget(width, height, {
      depthTexture: new T.DepthTexture(width, height, T.UnsignedIntType),
      type: stage.film.float ? T.HalfFloatType : T.UnsignedByteType,
    });
    this.haze = new T.WebGLRenderTarget(1, 1, { type: this.target.texture.type, depthBuffer: false });
    this.mist = new T.WebGLRenderTarget(1, 1, { type: this.target.texture.type, depthBuffer: false });
    this.material = new T.ShaderMaterial({
      uniforms: {
        ...model.uniforms,
        receiver: unit(new T.Matrix4()),
        viewFeed: unit(this.target.texture),
        spray: unit(null),
        hazy: unit(0),
      },
      vertexShader: side ? convexVertex : displayVertex,
      fragmentShader: side ? convexFragment : displayFragment,
    });
    this.point = V();
    this.n = V();
    this.axis = V();
    if (side) {
      // The crown is the centre of the radial chart, where uv.x=0.
      // This obtains the actual left and right aim from the baked car.
      const { uv, position, normal } = surface.geometry.attributes;
      let i = 0;
      while (i < uv.count && uv.getX(i) > 0.014) i++;
      if (i === uv.count) throw Error('Missing wing mirror pivot');
      this.origin = V().fromBufferAttribute(position, i);
      this.normal = V().fromBufferAttribute(normal, i).normalize();
    } else {
      this.surface.position.set(0.01, 1.192, -0.1026);
      model.car.add(this.surface);
    }
    this.last = -100;
    this.activate(false);
  }
  activate(active) {
    const { surface } = this;
    surface.visible = active || this.side;
    // Layer 4 is visible only to the driver. External views keep a
    // physical silver surface in the ordinary reflection pass.
    surface.layers.set(active ? 4 : 2);
    surface.renderOrder = active ? -8 : -3;
    surface.material = active ? this.material : this.model.paint;
  }
  aim() {
    const { stage, eye, model, axis, point } = this;
    const car = model.car.matrixWorld;
    eye.up.set(0, 1, 0).transformDirection(car);
    if (this.side) {
      point.copy(this.origin).applyMatrix4(car);
      this.n.copy(this.normal).transformDirection(car);
      axis.subVectors(point, stage.camera.position);
      const dist = imageDistance(0.812, axis.length());
      axis.normalize().reflect(this.n);
      eye.position.copy(point).addScaledVector(axis, -dist);
      eye.lookAt(point);
    } else {
      eye.position.set(0.01, 1.18, 1.68).applyMatrix4(car);
      eye.lookAt(point.set(0.01, 1.101, 4.8).applyMatrix4(car));
    }
  }
  capture(frustum, interval) {
    const { stage, model, surface, eye, target } = this;
    surface.updateWorldMatrix(false, false);
    if (!frustum.intersectsObject(surface)) {
      this.last = -100;
      return;
    }
    if (!stage.film.cut && stage.count - this.last < interval) return;
    this.last = stage.count;
    this.aim();
    const c = model.car,
      wasVisible = c.visible;
    // The central roof camera sits within the rear bodywork. The
    // exterior views include the player's own rear wheel arch.
    if (!this.side) c.visible = false;
    stage.uniforms.lightPass.value = 2;
    stage.renderer.setRenderTarget(target);
    stage.renderer.render(stage.scene, eye);
    c.visible = wasVisible;
    stage.uniforms.lightPass.value = 0;
    const weather = stage.film.weather?.draw(eye, target, this.mist);
    const u = this.material.uniforms;
    u.receiver.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
    u.viewFeed.value =
      stage.film.indirect?.airlight.reflect(eye, stage.uniforms, target, this.haze) ?? target.texture;
    u.spray.value = weather ?? null;
    u.hazy.value = weather ? 1 : 0;
  }
  dispose() {
    this.activate(false);
    this.target.dispose();
    this.mist.dispose();
    this.haze.dispose();
    this.material.dispose();
    if (!this.side) {
      this.surface.removeFromParent();
      this.surface.geometry.dispose();
    }
  }
}

export class Mirror {
  constructor(probe, model) {
    const stage = probe.stage;
    this.model = model;
    this.stage = stage;
    this.frustum = new T.Frustum();
    this.matrix = new T.Matrix4();
    this.main = new Feed(stage, model);
    this.feeds = [
      this.main,
      new Feed(stage, model, model.nodes.LeftMirror),
      new Feed(stage, model, model.nodes.RightMirror),
    ];
    this.surface = this.main.surface;
    stage.camera.layers.enable(4);
    probe.mirror = this;
  }
  set visible(value) {
    if (value === this.visible) return;
    for (const f of this.feeds) {
      f.activate(value);
      f.last = -100;
    }
  }
  get visible() {
    return this.surface.visible;
  }
  capture() {
    const { stage, model } = this;
    const { camera } = stage;
    model.car.updateWorldMatrix(true, false);
    this.frustum.setFromProjectionMatrix(
      this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    const period = stage.quality === 'ultra' ? 1 : stage.quality === 'sport' ? 2 : 4;
    for (const f of this.feeds) f.capture(this.frustum, period);
  }
  dispose() {
    for (const f of this.feeds) f.dispose();
  }
}
