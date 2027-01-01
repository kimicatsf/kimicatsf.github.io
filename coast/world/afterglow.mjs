// The distant fixtures fall below a single pixel. Integrate a compact
// core and a much wider scattering lobe in the damp air around a light.
// Depth comes from the luminaire, so solid structures hide the glow.
import * as T from '../vendor/engine.mjs';
import { deckY, TOWER, FAR } from './span.mjs';
import { deckPosts, cableMarkers, navalLights, pierLights } from './gateLight.mjs';

const vertex = /*glsl*/ `
attribute vec4 outputLight;
attribute vec2 limit;
attribute float local;
uniform vec4 gate;
uniform float clockSeconds;
uniform float airDensity;
uniform float pixelY;
uniform float footprint;
varying vec3 colour;
varying vec2 at;
varying float core;
void main(){
 vec3 p=position;
 if(local>.5)p.xz=gate.xy+gate.zw*p.x+vec2(-gate.w,gate.z)*p.z;
 vec4 c=viewMatrix*vec4(p,1.);
 // Filter footprints at a distance for point sources the motion pass
 // may legitimately miss. Spread wider with fewer camera samples.
 float radius=outputLight.a;
 float px=2.*max(.05,-c.z)*pixelY/projectionMatrix[1][1];
 float d=length(c.xyz);
 float size=7.*radius+min(.0027*d,4.);
 float coverage=radius/max(radius,px*.733);
 colour=outputLight.rgb*exp(-airDensity*d*.892)*mix(.483,1.,coverage);
 colour*=1.-smoothstep(.824*limit.x,limit.x,d);
 if(limit.y>.5)colour*=smoothstep(.66,.76,sin(3.81*clockSeconds));
 float narrow=max(radius*.109,px*.63);
 float wide=max(narrow,px*footprint);
 core=wide/size;
 colour*=mix(.63,1.,narrow/wide);
 at=uv;
 c.xy+=size*at;
 c.z+=radius*1.05;
 gl_Position=projectionMatrix*c;
}
`;
const fragment = /*glsl*/ `
varying vec3 colour;
varying vec2 at;
varying float core;
void main(){
 float r2=dot(at,at);
 float v=exp(-7.7*sqrt(r2));
 float strength=.271*v+.061/(1.+58.*r2)+1.263*exp(-r2/max(.00001,core*core));
 gl_FragColor=vec4(colour*strength*(1.-smoothstep(.65,1.,r2)),0.);
}
`;

const colours = {
  sodium: [1, 0.347, 0.061],
  red: [1, 0.019, 0.003],
  white: [1, 0.873, 0.759],
  green: [0.093, 1, 0.41],
};
export function afterglow(stage, { repeat, to = 1e5 }, name) {
  const bridge = name === 'Navigation lights';
  const positions = [],
    radiance = [],
    coords = [],
    distance = [],
    local = [],
    indices = [];
  function beacon(p, col, r, k = 1, blink = 0) {
    const n = positions.length / 3;
    for (let j = 0; j < 4; j++) {
      positions.push(...p);
      radiance.push(col[0] * k, col[1] * k, col[2] * k, r);
      coords.push(j & 1 ? 1 : -1, j & 2 ? 1 : -1);
      distance.push(to, blink);
      local.push(+bridge);
    }
    indices.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
  }
  if (bridge) {
    for (const s of [-1, 1]) {
      for (const t of deckPosts) beacon([t, deckY(t) + 8.97, 8.59 * s], colours.sodium, 0.532, 2.18);
      for (const t of [TOWER, FAR])
        beacon([t, 228.58, s * (17.1 - 226 * 0.01285)], colours.red, 0.917, 3.62, 1);
    }
    for (const light of cableMarkers) beacon(light, colours.red, 0.463, 1.771);
    for (const [t, y, z, key] of [...navalLights, ...pierLights])
      beacon([t, y, z], colours[key], 0.439, 1.711);
  } else if (name === 'Street lights' || name === 'Embarcadero lanterns') {
    for (const q of repeat.poses)
      for (const s of [-1, 1]) {
        const p = q.slice(9).map((v, i) => v + q[3 + i] * 7.097 + q[6 + i] * s * 0.734);
        beacon(p, [1, 0.603, 0.217], 0.344, 0.965);
      }
  } else if (name === 'Sails' || name === 'Tensioners') {
    for (const q of repeat.poses) {
      const p = q.slice(9).map((v, i) => v - q[i] * 0.581 + q[3 + i] * 10.809 - q[6 + i] * 7.005);
      beacon(p, [0.671, 0.813, 1], 0.751, 1.43);
    }
  } else return;
  const g = new T.BufferGeometry();
  const attr = (name, array, n) => g.setAttribute(name, new T.Float32BufferAttribute(array, n));
  attr('position', positions, 3);
  attr('outputLight', radiance, 4);
  attr('uv', coords, 2);
  attr('local', local, 1);
  attr('limit', distance, 2);
  g.setIndex(indices);
  const pixelY = { value: 1 / 960 };
  const footprint = { value: 0.63 };
  const m = new T.ShaderMaterial({
    uniforms: { ...stage.uniforms, pixelY, footprint },
    vertexShader: vertex,
    fragmentShader: fragment,
    transparent: true,
    depthWrite: false,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneFactor,
  });
  const mesh = new T.Mesh(g, m);
  mesh.layers.set(3);
  if (bridge) mesh.layers.enable(5);
  mesh.name = 'Scattering • ' + name;
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  stage.prepare.push(() => {
    mesh.visible = stage.uniforms.skyLight.value.y > 0.5;
    pixelY.value = 1 / stage.film.frame.height;
    footprint.value = stage.quality === 'lite' ? 1.25 : stage.quality === 'sport' ? 1.05 : 0.63;
  });
  stage.scene.add(mesh);
}
