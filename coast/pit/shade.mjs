import * as T from '../vendor/engine.mjs';

// A single small orthographic view covers the moving contact points.
// Only skin, foil and bumpers cast into it. Testing each strand
// separately would produce subpixel glints as Kimi turns.
export class PitShadow {
  constructor(renderer, low) {
    this.renderer = renderer;
    const edge = low ? 512 : 1024;
    const span = 452;
    const depth = new T.DepthTexture(edge, edge, T.UnsignedIntType);
    depth.compareFunction = T.LessEqualCompare;
    depth.minFilter = depth.magFilter = T.LinearFilter;
    this.buffer = new T.WebGLRenderTarget(edge, edge, { depthTexture: depth, format: T.RedFormat });
    const cam = (this.camera = new T.OrthographicCamera(-span / 2, span / 2, span / 2, -span / 2, 1, 860));
    cam.layers.set(2);
    const center = new T.Vector3(0, -22, 62);
    cam.position.set(-0.745, 0.473, 0.469).multiplyScalar(424).add(center);
    cam.lookAt(center);
    cam.updateMatrixWorld();
    const matrix = new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.uniforms = { apron: { value: matrix }, occluders: { value: depth }, texel: { value: 1 / edge } };
    this.cover = new T.MeshDepthMaterial({ side: T.DoubleSide });
    this.cover.colorWrite = false;
  }
  setup(kit, ball, bench) {
    this.bench = bench;
    this.kit = kit;
    this.ball = ball;
    for (const obj of [kit.actor, kit.hair, ball]) {
      const m = obj.material;
      Object.assign(m.uniforms, this.uniforms);
      m.defines.PIT_SHADOW = 1;
      m.needsUpdate = true;
    }
    bench.layers.enable(2);
    this.blocks = new T.ShaderMaterial({
      uniforms: { press: bench.material.uniforms.press },
      vertexShader: bench.material.vertexShader,
      fragmentShader: 'void main(){gl_FragColor=vec4(0.);}',
      colorWrite: false,
    });
    kit.actor.layers.enable(2);
    ball.layers.enable(2);
    this.skin = new T.ShaderMaterial({
      defines: { HULL: 1 },
      uniforms: kit.uniforms,
      vertexShader: kit.actor.material.vertexShader,
      fragmentShader: 'void main(){gl_FragColor=vec4(0.);}',
      side: T.DoubleSide,
      colorWrite: false,
    });
  }
  draw(scene) {
    const {
      renderer: r,
      kit: { actor },
      ball,
      bench,
    } = this;
    const { start, count } = bench.geometry.userData.stops;
    const material = bench.material;
    bench.geometry.setDrawRange(start, count);
    bench.material = this.blocks;
    const stored = actor.material,
      coating = ball.material;
    actor.material = this.skin;
    ball.material = this.cover;
    r.setRenderTarget(this.buffer);
    try {
      r.render(scene, this.camera);
    } finally {
      bench.material = material;
      bench.geometry.setDrawRange(0, Infinity);
      actor.material = stored;
      ball.material = coating;
      r.setRenderTarget(null);
    }
  }
  dispose() {
    this.buffer.dispose();
    this.cover.dispose();
    this.skin?.dispose();
    this.blocks?.dispose();
  }
}
