import * as T from '../vendor/engine.mjs';
import { V, unit } from '../view/stage.mjs';
import { lighting } from '../view/light.mjs';
import { WEST, NORTH, STEP, COLS, ROWS } from './height.mjs';
import { chop, littoral } from './swell.mjs';
import { TAU } from '../core/math.mjs';
import { seaFunction } from './seaway.mjs';
import { breeze, wash } from './regatta.mjs';
import { ferries, whitewater } from './shipping.mjs';

const vertex = /* glsl */ `
uniform float clockSeconds;
varying vec3 wp;
varying vec3 sea;
varying float surf;
${seaFunction}
void main(){
  vec3 p=(modelMatrix*vec4(position,1.)).xyz;
  vec2 slope=vec2(0.);
  float reach=1.-smoothstep(160.,920.,length(position.xz));
  float openSea=displace(p,slope,reach);
  wp=p;
  sea=vec3(-slope.x,1.,-slope.y);
  surf=openSea;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
`;

const fragment = /* glsl */ `
${lighting}
${whitewater}
${breeze}
uniform sampler2D swells;
uniform sampler2D shoreline;
uniform vec4 chart;
uniform mat4 bayView;
uniform sampler2D reflection;
uniform float usesReflection;
varying vec3 wp;
varying vec3 sea;
varying float surf;
void main(){
  vec3 view=normalize(cameraPosition-wp);
  float range=distance(wp,cameraPosition);
  vec2 p=wp.xz;
  vec2 address=(p-chart.xy)*chart.zw;
  vec4 shore=texture2D(shoreline,address);
  float outer=max(abs(address.x-.5),abs(address.y-.5));
  shore=mix(shore,vec4(1.,1.,.5,.5),smoothstep(.484,.499,outer));
  float depth=shore.r*27.;
  float bank=shore.g*100.;
  float nearShore=1.-smoothstep(8.,42.,bank);
  float shallow=1.-smoothstep(.1,16.,depth);
  vec2 advect=clockSeconds*vec2(1.47,.482);
  mat2 twist=mat2(.92388,.38268,-.38268,.92388);
  vec4 a=texture2D(swells,(p-advect*1.47)*.024)-.5;
  vec4 b=texture2D(swells,(twist*p-advect*.716)*.081)-.5;
  vec4 c=texture2D(swells,(p*twist-advect*.43)*.255)-.5;
  float breaker=(bank+clockSeconds*1.92)*.776+1.44*a.z+1.1*b.z+.38*sin(p.x*.3);
  vec2 wake=(shore.ba-.5)*2.*nearShore*cos(breaker)*.091;
  // Keep the long fetch of the bay visible after the short ripple
  // octaves have averaged to zero at a grazing viewing angle.
  float fetch=smoothstep(98.,546.,range)*(1.-smoothstep(1340.,3970.,range));
  vec2 run=textureLod(swells,(p*twist-advect*2.1)*.00371,1.95+smoothstep(440.,1106.,range)).xy-.5;
  vec2 water=(a.xy*.38+b.yx*.282+c.xy*.2)*(.64+.41*surf+nearShore*.31)+wake+fetch*.274*run;
  vec3 trail=vec3(0.);
  vec3 wavelets=vec3(a.z,b.z,c.z);
  track(p,passageA,spread.x,wavelets,water,trail);
  track(p,passageB,spread.y,wavelets,water,trail);
  trimWake(p,range,wavelets,water,trail);
  vec3 n=normalize(sea+vec3(water.x,0.,water.y));
  float nv=sat(dot(n,view));
  vec3 r=reflect(-view,n);
  vec3 skyCol=skyRadiance(normalize(vec3(r.x,max(.067,r.y),r.z)),2.1);
  float fresnel=.025+.91*pow5(1.-nv);
  vec3 reflected=skyCol;
  if(usesReflection>.5 && lightPass<.1){
    vec4 proj=bayView*vec4(wp.x,0.,wp.z,1.);
    vec2 dest=proj.xy/max(.1,proj.w)*.5+.5;
    vec2 perturb=(n.xz*vec2(.098,.186)+water.yx*.037)*smoothstep(0.,.23,nv);
    perturb+=fetch*run*vec2(.037,.194);
    dest+=perturb;
    float fade=max(abs(dest.x-.5),abs(dest.y-.5));
    vec3 image=texture2D(reflection,dest).rgb;
    reflected=mix(skyCol,min(image,vec3(2.8)),(.88-.212*fetch)*(1.-smoothstep(.417,.492,fade)));
  }
  vec3 deep=vec3(.006,.046,.084);
  vec3 turquoise=vec3(.018,.186,.19);
  vec3 liquid=mix(deep,turquoise,sat(.19+.13*surf+.69*shallow+.09*a.z));
  float crest=wp.y+.37*a.z+.21*b.z;
  float shade=visibility(wp,vec3(0.,1.,0.));
  float bright=sat(.31+dot(n,sun)*1.15+.29*crest);
  liquid*=(.49+bright*shade)*mix(vec3(1.),vec3(.197,.252,.376),skyLight.y);
  vec3 result=mix(liquid,reflected,fresnel*.46);
  float white=max(0.,sin(breaker))*(.3+.32*surf);
  float froth=sat(nearShore*(.15+white+shallow*.18+.86*(a.z+b.z)+.42*c.z));
  float line=1.-smoothstep(.315,3.21+2.1*b.z,bank);
  float foam=sat(froth*froth*(.51+.21*surf)+line*.87+.6*smoothstep(.48,.77,crest+.33*b.z));
  foam*=sat(1.+b.w*.61+c.w*.36);
  vec3 shine=ggx(vec3(.025),.177+.09*smoothstep(100.,550.,range),n,view)*
    max(dot(n,sun),0.)*sunColor*shade;
  result+=min(shine*(1.-.98*smoothstep(670.,3800.,range))*.96,vec3(8.,7.,4.));
  vec3 bubbles=diffuse(vec3(.82,.88,.873),1.,n,shade);
  result=mix(result,vec3(.026,.228,.216)*skyFill,sat(.68*trail.y));
  result=mix(result,bubbles,sat(foam+trail.x));
  result*=1.-.52*sat(trail.z);
  gl_FragColor=vec4(mix(result,atmosphere(result,wp),.67),0.);
}
`;
// A camera-centred disk concentrates vertices near the spectator.
function disk() {
  const angles = 160,
    rings = 97,
    p = [0, 0, 0],
    ix = [];
  for (let j = 0; j < rings; j++) {
    const r = 2 + 1.51 * j + 0.0202 * j * j + 0.0000011 * j ** 4 + 0.00000000000086 * j ** 8;
    for (let i = 0; i < angles; i++) {
      const a = (i / angles) * TAU,
        k = 1 + j * angles + i,
        n = 1 + j * angles + ((i + 1) % angles);
      p.push(r * Math.cos(a), 0, r * Math.sin(a));
      if (!j) ix.push(0, n, k);
      else ix.push(k - angles, n - angles, k, k, n - angles, n);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  return g;
}
function map(p, w, h, repeat = false) {
  const t = new T.DataTexture(p, w, h, T.RGBAFormat);
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.anisotropy = repeat ? 4 : 1;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

// Auxiliary layer 5 contains the broad silhouettes that show on the bay.
// The water never sees itself. Screen distortion is evaluated independently
// of the mirrored camera, from the current surface normal.
class BayMirror {
  constructor(stage, uniforms) {
    this.stage = stage;
    this.lens = new T.PerspectiveCamera();
    this.lens.layers.set(5);
    this.u = uniforms;
    this.target = new T.WebGLRenderTarget(16, 16, {
      depthTexture: new T.DepthTexture(16, 16, T.UnsignedIntType),
      type: stage.film.float ? T.HalfFloatType : T.UnsignedByteType,
    });
    this.haze = new T.WebGLRenderTarget(1, 1, { type: this.target.texture.type, depthBuffer: false });
    this.u.reflection.value = this.target.texture;
    this.direction = V();
    this.last = -1e6;
    this.up = V();
  }
  draw() {
    const { stage, lens, target, u, direction } = this;
    const { camera, renderer, scene, quality } = stage;
    if (quality === 'lite' || camera.position.y < 0.2) {
      u.usesReflection.value = 0;
      return;
    }
    const gap = quality === 'ultra' ? 2 : 5;
    if (stage.count - this.last < gap && !stage.film.cut) return;
    this.last = stage.count;
    const w = quality === 'ultra' ? 608 : 352;
    const h = Math.round(w / camera.aspect);
    target.setSize(w, h);
    lens.position.copy(camera.position);
    lens.position.y *= -1;
    lens.up.copy(this.up.set(0, 1, 0).applyQuaternion(camera.quaternion));
    lens.up.y *= -1;
    camera.getWorldDirection(direction);
    direction.y *= -1;
    lens.lookAt(direction.add(lens.position));
    lens.near = 0.91;
    lens.far = 6700;
    lens.aspect = camera.aspect;
    lens.fov = Math.min(148, camera.fov * 1.18);
    lens.updateProjectionMatrix();
    lens.updateMatrixWorld();
    u.bayView.value.multiplyMatrices(lens.projectionMatrix, lens.matrixWorldInverse);
    u.usesReflection.value = 1;
    stage.uniforms.lightPass.value = 3;
    renderer.setRenderTarget(target);
    renderer.render(scene, lens);
    stage.uniforms.lightPass.value = 0;
    u.reflection.value = stage.film.indirect.airlight.reflect(lens, stage.uniforms, target, this.haze);
  }
}
export function pacific(stage, terrain) {
  const uniforms = {
    ...stage.uniforms,
    ...ferries(stage).uniforms,
    ...wash(stage),
    swells: unit(map(chop(), 256, 256, true)),
    shoreline: unit(map(littoral(terrain), COLS, ROWS)),
    chart: unit(new T.Vector4(WEST - STEP / 2, NORTH - STEP / 2, 1 / (COLS * STEP), 1 / (ROWS * STEP))),
    reflection: unit(null),
    usesReflection: unit(0),
    bayView: unit(new T.Matrix4()),
  };
  const material = new T.ShaderMaterial({ uniforms, vertexShader: vertex, fragmentShader: fragment });
  const mesh = new T.Mesh(disk(), material);
  mesh.layers.set(1);
  mesh.frustumCulled = false;
  mesh.name = 'The bay';
  mesh.renderOrder = 12;
  stage.scene.add(mesh);
  const mirror = new BayMirror(stage, uniforms);
  stage.prepare.push(() => {
    mesh.position.set(
      Math.round(stage.camera.position.x / 8) * 8,
      0,
      Math.round(stage.camera.position.z / 8) * 8,
    );
  });
  stage.auxiliary.push(() => mirror.draw());
  return mesh;
}
