import * as T from '../vendor/engine.mjs';

// A little of every ray spreads outward. The input is already in linear
// light. A flat field must remain just as bright after scattering.
const down = /* glsl */ `
uniform sampler2D source;
uniform vec2 stepUV;
varying vec2 st;
void main(){
 // The four bilinear samples form a separable [1 3 3 1] filter.
 // This attenuates energy above the Nyquist limit before decimation.
 vec2 a=stepUV*.75;
 vec2 b=vec2(-a.x,a.y);
 vec3 c=texture2D(source,st-a).rgb+texture2D(source,st+a).rgb;
 c+=texture2D(source,st-b).rgb+texture2D(source,st+b).rgb;
 gl_FragColor=vec4(c*.25,1.);
}
`;

const up = /* glsl */ `
uniform sampler2D base;
uniform sampler2D source;
uniform vec2 stepUV;
uniform float share;
varying vec2 st;
void main(){
 vec2 a=stepUV*.972;
 vec2 b=vec2(-a.x,a.y);
 vec3 coarse=texture2D(source,st).rgb*4.;
 coarse+=texture2D(source,st-a).rgb+texture2D(source,st+a).rgb;
 coarse+=texture2D(source,st-b).rgb+texture2D(source,st+b).rgb;
 vec2 x=vec2(a.x,0.),y=vec2(0.,a.y);
 coarse+=2.*(texture2D(source,st-x).rgb+texture2D(source,st+x).rgb);
 coarse+=2.*(texture2D(source,st-y).rgb+texture2D(source,st+y).rgb);
 gl_FragColor=vec4(mix(texture2D(base,st).rgb,coarse*(1./16.),share),1.);
}
`;

const unit = (value) => ({ value });
const make = () => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false });
export const shares = [0.739, 0.681, 0.659, 0.623, 0.58, 0.478];

export class Scatter {
  constructor(film, factory) {
    this.film = film;
    this.inward = Array.from({ length: shares.length + 1 }, make);
    this.outward = shares.map(make);
    this.down = factory(down);
    this.up = factory(up);
    this.down.uniforms = { source: unit(null), stepUV: unit(new T.Vector2()) };
    this.up.uniforms = { ...this.down.uniforms, base: unit(null), share: unit(0) };
    this.count = 0;
  }
  resize(w, h, quality) {
    const { inward, outward, film } = this;
    this.count =
      quality === 'lite' || !film.float
        ? 0
        : Math.max(2, Math.min(inward.length, Math.round(Math.log2(Math.min(w, h) / 9))));
    for (let i = 0; i < inward.length; i++) {
      w = i < this.count ? Math.ceil(w / 2) : 1;
      h = i < this.count ? Math.ceil(h / 2) : 1;
      inward[i].setSize(w, h);
      outward[i]?.setSize(i + 1 < this.count ? w : 1, i + 1 < this.count ? h : 1);
    }
  }
  apply(frame) {
    const { inward, outward, down, up, count } = this;
    const { renderer, quad, eye } = this.film;
    const u = up.uniforms;
    const levels = count * 2 - 1;
    for (let i = 0; i < levels; i++) {
      const small = i < count;
      const k = small ? i : levels - 1 - i;
      const target = small ? inward[k] : outward[k];
      quad.material = small ? down : up;
      u.source.value = frame.texture;
      u.stepUV.value.set(1 / frame.width, 1 / frame.height);
      if (!small) {
        u.base.value = inward[k].texture;
        u.share.value = shares[k];
      }
      renderer.setRenderTarget(target);
      renderer.render(quad, eye);
      frame = target;
    }
    return frame;
  }
}
