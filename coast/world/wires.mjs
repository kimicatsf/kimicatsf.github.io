import * as T from '../vendor/engine.mjs';
import { unit } from '../view/stage.mjs';
import { air } from '../view/light.mjs';

// A distant steel rope can be a small fraction of a pixel wide. Drawing
// it as a cylinder then leaves a different pattern of gaps each frame.
// Project a strip around its centre and integrate the actual rope width
// over a pixel. This also works for tram power lines and boat rigging.
const vertex = /* glsl */ `
${air}
uniform vec2 size;
attribute vec4 other;
attribute vec4 pigment;
attribute float end;
varying vec3 light;
varying vec2 across;
void main(){
  vec4 a=projectionMatrix*viewMatrix*vec4(position,1.);
  vec4 b=projectionMatrix*viewMatrix*vec4(other.xyz,1.);
  vec2 v=(b.xy*a.w-a.xy*b.w)*size;
  vec2 perp=vec2(-v.y,v.x)/max(.00001,length(v));
  float halfWidth=.25*pigment.a*projectionMatrix[1][1]*size.y/max(.05,a.w);
  float offset=halfWidth+1.45;
  a.xy+=perp*(other.w*2.*offset)*a.w/size;
  across=vec2(end*other.w*offset,halfWidth);
  light=atmosphere(pigment.rgb,position);
  gl_Position=a;
}`;
const fragment = /* glsl */ `
varying vec3 light;
varying vec2 across;
void main(){
  float u=across.x,h=across.y;
  float pixel=max(.04,length(vec2(dFdx(u),dFdy(u))));
  float a=max(.0,min(u+pixel*.5,h)-max(u-pixel*.5,-h))/pixel;
  gl_FragColor=vec4(light,min(1.,a));
}`;

export class Wires {
  constructor() {
    this.positions = [];
    this.other = [];
    this.pigment = [];
    this.indices = [];
  }
  segment(a, b, width, rgb) {
    const start = this.positions.length / 3;
    this.positions.push(...a, ...a, ...b, ...b);
    this.other.push(...b, -1, ...b, 1, ...a, 1, ...a, -1);
    // Keep the interpolation sign consistent across a quad. The projected
    // normal itself flips at the second endpoint as the direction swaps.
    for (let i = 0; i < 4; i++) this.pigment.push(...rgb, width);
    this.indices.push(start, start + 2, start + 1, start + 2, start + 3, start + 1);
    return this;
  }
  build(stage, name, water = false) {
    if (!this.indices.length) return;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('other', new T.Float32BufferAttribute(this.other, 4));
    g.setAttribute('pigment', new T.Float32BufferAttribute(this.pigment, 4));
    const n = this.positions.length / 3;
    g.setAttribute(
      'end',
      new T.Float32BufferAttribute(
        Array.from({ length: n }, (_, i) => (i % 4 < 2 ? 1 : -1)),
        1,
      ),
    );
    g.setIndex(this.indices);
    const size = new T.Vector2();
    const mat = new T.ShaderMaterial({
      uniforms: { ...stage.uniforms, size: unit(size) },
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    });
    mat.forceSinglePass = true;
    const mesh = new T.Mesh(g, mat);
    mesh.layers.set(7);
    if (water) mesh.layers.enable(5);
    mesh.name = name;
    mesh.matrixAutoUpdate = false;
    stage.scene.add(mesh);
    stage.prepare.push(() => size.set(stage.film.frame.width, stage.film.frame.height));
    return mesh;
  }
}
