// Wires may cover less than one pixel. Writing a solid depth for them
// would put the sky on the wire. Applying the sky's depth to the wire
// can instead make its nearest end disappear in the fog beyond. Shade
// each thin layer at its own depth, after volumetrics, before temporal AA.
import * as T from '../vendor/engine.mjs';
import { inscatter } from './airlight.mjs';

const coating = /* glsl */ `
uniform sampler2D depthField;
uniform vec2 dimensions;
uniform float focus;
uniform vec2 shift;
${inscatter}
void main(){
  float z=texelFetch(depthField,ivec2(gl_FragCoord.xy),0).r;
  shadeLine();
  if(gl_FragCoord.z>z+.0000000596)discard;
  gl_FragColor.rgb=openAir(gl_FragColor.rgb,1./gl_FragCoord.w);
}
`;

export function lineWork(stage, vertexShader, fragment, values = stage.uniforms) {
  const { film } = stage;
  const { indirect } = film;
  const base = {
    vertexShader,
    depthWrite: false,
    side: T.DoubleSide,
    transparent: true,
    // Destination alpha identifies the moving chassis.
    blending: T.CustomBlending,
    blendSrc: T.SrcAlphaFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneFactor,
  };
  const early = new T.ShaderMaterial({
    ...base,
    uniforms: values,
    fragmentShader: fragment + '\nvoid main(){ shadeLine(); }',
  });
  const late = new T.ShaderMaterial({
    ...base,
    depthTest: false,
    uniforms: { ...values, ...indirect.uniforms },
    fragmentShader: fragment + coating,
  });
  early.forceSinglePass = late.forceSinglePass = true;
  return (geometry) => {
    const backup = new T.Mesh(geometry, early);
    const detail = new T.Mesh(geometry, late);
    backup.matrixAutoUpdate = detail.matrixAutoUpdate = false;
    // Layer 10 is visible to the normal camera only in the absence of
    // the separate indirect-light pass. Planar reflections use layer 5.
    backup.layers.set(10);
    film.fine.list.push({ backup, detail });
    film.fine.scene.add(detail);
    return backup;
  };
}

export class Fine {
  constructor(film) {
    this.scene = new T.Scene();
    this.film = film;
    this.list = [];
  }
  get enabled() {
    const { indirect } = this.film;
    return this.list.length > 0 && indirect.enabled && indirect.uniforms.intensity.value > 0;
  }
  draw(cam) {
    const { film } = this;
    const { renderer, temporal } = film;
    for (const p of this.list) p.detail.visible = p.backup.visible;
    const clear = renderer.autoClear;
    renderer.autoClear = false;
    temporal.offset(cam);
    renderer.setRenderTarget(film.indirect.output);
    renderer.render(this.scene, cam);
    temporal.restore(cam);
    renderer.autoClear = clear;
  }
}
