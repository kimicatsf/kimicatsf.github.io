import * as T from '../vendor/engine.mjs';
import { clamp } from '../core/math.mjs';

// Accumulate the changing optical image before the display curve. On
// hardware without a floating-point colour buffer blend display samples.
// The arithmetic mean does not depend on how quickly the computer draws.
export class Plate {
  constructor(film) {
    this.film = film;
    const { finish } = film;
    const options = {
      vertexShader: finish.vertexShader,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    };
    this.buffer = new T.WebGLRenderTarget(1, 1, { depthBuffer: false, type: film.frame.texture.type });
    this.count = 0;
    this.integrate = new T.ShaderMaterial({
      ...options,
      uniforms: { ...finish.uniforms, fraction: { value: 1 } },
      defines: film.float ? { STILL: 1, PHOTOMETRIC: 1 } : { STILL: 1 },
      fragmentShader: finish.fragmentShader,
      transparent: true,
      blending: T.NormalBlending,
    });
    this.copy = film.float
      ? null
      : new T.ShaderMaterial({
          ...options,
          uniforms: { picture: { value: this.buffer.texture } },
          fragmentShader:
            'uniform sampler2D picture;varying vec2 st;void main(){gl_FragColor=vec4(texture2D(picture,st).rgb,1.);}',
        });
    this.tiny = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
    this.pixel = new Uint8Array(4);
    this.probe = new T.ShaderMaterial({
      ...options,
      uniforms: {
        at: { value: new T.Vector2() },
        clip: { value: new T.Vector2() },
        depthField: finish.uniforms.depthField,
      },
      fragmentShader: meter,
    });
  }
  open() {
    const { film } = this;
    this.count = 0;
    this.buffer.setSize(film.frame.width, film.frame.height);
    film.plate = this;
  }
  add({ renderer: r, eye, quad }) {
    const previous = r.autoClear;
    try {
      r.setRenderTarget(this.buffer);
      r.autoClear = this.count === 0;
      quad.material = this.integrate;
      this.integrate.uniforms.fraction.value = 1 / ++this.count;
      r.render(quad, eye);
    } finally {
      r.autoClear = previous;
      r.setRenderTarget(null);
    }
  }
  present() {
    const { renderer: r, quad, eye, finish } = this.film;
    const u = finish.uniforms;
    r.setRenderTarget(null);
    if (this.copy) quad.material = this.copy;
    else {
      // Weather, bloom and the aperture already contributed their light.
      u.shutter.value = u.mist.value = u.bloom.value = 0;
      u.source.value = this.buffer.texture;
      quad.material = finish;
    }
    r.render(quad, eye);
  }
  close() {
    if (this.film.plate === this) this.film.plate = null;
    this.film.quad.material = this.film.finish;
  }
  idle() {
    this.close();
    this.buffer.setSize(1, 1);
  }
  read(camera, x, y) {
    const { renderer: r, quad, eye } = this.film;
    const u = this.probe.uniforms;
    u.at.value.set(clamp(x, 0, 1), 1 - clamp(y, 0, 1));
    u.clip.value.set(camera.near, camera.far);
    const prior = quad.material;
    try {
      r.setRenderTarget(this.tiny);
      quad.material = this.probe;
      r.render(quad, eye);
      r.readRenderTargetPixels(this.tiny, 0, 0, 1, 1, this.pixel);
    } finally {
      quad.material = prior;
      r.setRenderTarget(null);
    }
    const n = this.pixel[0] * 256 + this.pixel[1];
    return 2 ** ((18 * n) / 65535 - 5);
  }
}

// The depth tap is from the sharp image. Return two ordinary bytes of
// log focus distance on any WebGL 2 implementation, including mobile.
const meter = /*glsl*/ `
uniform sampler2D depthField;
uniform vec2 at;
uniform vec2 clip;
void main(){
   float depth=texture2D(depthField,at).r;
   float d=clip.x/(1.-depth+depth*(clip.x/clip.y));
   float code=floor(clamp((log2(d)+5.)/18.,0.,1.)*65535.+.5);
   gl_FragColor=vec4(floor(code/256.),mod(code,256.),0.,255.)/255.;
}
`;
