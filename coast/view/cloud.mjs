import * as T from '../vendor/engine.mjs';
import { layers, unit } from './stage.mjs';
import { Stream } from './instances.mjs';
import { extinction, Veil, variation } from './veil.mjs';
import { projectors } from './projectors.mjs';
import { lighting } from './light.mjs';
import { Eddies } from './emission.mjs';

export async function loadClouds(compact = false) {
  const maps = await Promise.all(
    ['density.webp', 'centroid.webp'].map((file) => layers(file, 8, false, compact)),
  );
  for (const t of maps) {
    t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
    t.anisotropy = 1;
  }
  return maps;
}

const common = /*glsl*/ `
varying vec2 cloudUV;
varying vec4 drop;
varying vec3 localLight;
varying vec3 world;
varying vec3 sight;
varying vec2 shape;
`;

const vertexShader = /* glsl */ `
uniform vec3 sun;
attribute vec4 place;
attribute vec4 swirl;
${common}
void main(){
  float a=swirl.x;
  vec2 h=vec2(cos(a),sin(a));
  mat2 orient=mat2(h,vec2(-h.y,h.x));
  vec2 p=orient*(position.xy*place.w);
  vec4 centre=viewMatrix*vec4(place.xyz,1.);
  world=place.xyz+vec3(p,0.)*mat3(viewMatrix);
  gl_Position=projectionMatrix*(centre+vec4(p,0.,0.));
  cloudUV=uv;
  drop=vec4(swirl.yzw,-centre.z);
  vec3 l=mat3(viewMatrix)*sun;
  localLight=vec3(l.xy*orient,l.z);
  shape=vec2(place.w,place.y);
  sight=vec3(0.,0.,1.)*mat3(viewMatrix);
}
`;

const fragmentShader = /* glsl */ `
${lighting}
${projectors}
${extinction}
uniform highp sampler3D fleck;
uniform highp sampler2DArray densityMap;
uniform highp sampler2DArray centreMap;
uniform highp sampler2D groundDepth;
uniform vec4 screen;
${common}
vec3 cell(highp sampler2DArray atlas){
  float frame=floor(drop.x);
  vec3 a=texture(atlas,vec3(cloudUV,frame)).rgb;
  vec3 b=texture(atlas,vec3(cloudUV,frame+1.)).rgb;
  return mix(a,b,fract(drop.x));
}
void main(){
  vec3 lr=cell(densityMap);
  if(lr.y<.024)discard;
  vec3 ud=cell(centreMap);
  float tau=-log(max(.011,1.-lr.y*lr.y))/.55;
  float shift=(ud.y-.5)*shape.x*.8125;
  float thickness=shape.x*(.068+.092*sat(tau));
  vec3 point=world+shift*sight;
  float z=drop.w-shift;
  float depth=texture2D(groundDepth,gl_FragCoord.xy*screen.xy).r;
  float solid=screen.z/max(.0001,1.-screen.w*depth);
  float truncation=smoothstep(-thickness,thickness,solid-z);
  vec3 wind=(point-vec3(1.69,.69,-.793)*clockSeconds)/48.;
  float shred=texture(fleck,wind*1.55).r+.47*texture(fleck,wind*4.4).r;
  float detail=clamp(1.+(shred-.735)*1.59,.063,1.85);
  float opacity=1.-exp(-tau*drop.y*truncation*detail);
  if(opacity<.00048)discard;

  // Six directional light responses per voxel column. Front and rear
  // integrate in closed form since these rays follow the view axis.
  float tr=exp(-tau);
  vec3 response=vec3(localLight.x>0.?lr.r:lr.b,localLight.y>0.?ud.r:ud.b,
       localLight.z>0.?(.5+.5*tr):tau*tr/max(.0001,1.-tr));
  float scattered=dot(localLight*localLight,response);
  float sunlit=visibility(point,sun);
  float mu=dot(normalize(point-cameraPosition),sun);
  // Direct forward scattering and a diffuse contribution from the sky.
  float phase=.54+.31*max(0.,-mu)+.52*pow(max(0.,mu),2.)+1.115*pow(max(0.,mu),7.);
  // Negative values describe water, from clear to silty. In the
  // positive half of the range the same attribute is smoke vs dust.
  bool wet=drop.z<0.;
  vec3 pigment=wet?mix(vec3(.979,.99,1.),vec3(.619,.463,.347),-drop.z-1.):
                     mix(vec3(.65,.49,.339),vec3(.605,.641,.679),drop.z);
  float upLight=mix(.66,1.,ud.r);
  float blocking=occluded(point);
  float height=clamp((point.y-shape.y)/shape.x*2.8+.52,.0,1.);
  float fill=(.67+.33*exp(-.861*blocking))*(.651+.77*height);
  vec3 ambientAir=vec3(.263,.307,.385)*upLight*fill*skyFill;
  float through=.082+.918*exp(-.87*blocking);
  vec3 energy=ambientAir+sunColor*(phase*sunlit*(.034+.379*scattered)*through);
  if(wet)energy+=skyFill*(.153+.034*height);
  if(skyLight.y>.5||wet){
    vec3 spill=runningLights(point,vec3(0.,1.,0.),.012);
    energy+=spill*(wet?.173+.286*tr:.088+.104*tr)*through;
  }
  vec3 color=atmosphere(energy*pigment,point);
  gl_FragColor=vec4(color,opacity);
}
`;

export class Clouds {
  constructor(stage, maps) {
    this.stage = stage;
    this.scene = new T.Scene();
    this.eddies = new Eddies();
    this.clearColor = new T.Color();
    this.time = 0;
    this.following = true;
    this.raster = new T.WebGLRenderTarget(1, 1, {
      type: stage.film.float ? T.HalfFloatType : T.UnsignedByteType,
      depthBuffer: false,
    });
    const uniforms = (this.uniforms = {
      ...stage.uniforms,
      fleck: unit(variation()),
      densityMap: unit(maps[0]),
      centreMap: unit(maps[1]),
      screen: unit(new T.Vector4()),
      groundDepth: unit(null),
    });
    const mat = new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: T.NormalBlending,
    });
    this.stream = new Stream(
      this,
      'Sea breeze',
      new T.PlaneGeometry(1, 1),
      mat,
      null,
      2300,
      ['place', 'swirl'],
      false,
    );
    stage.film.weather = this;
    this.veil = new Veil(stage.uniforms);
    stage.prepare.push(() => {
      const field = this.eddies.develop(this.time);
      if (stage.quality === 'lite') stage.uniforms.casting.value = 0;
      else this.veil.update(field, stage.uniforms.sun.value, stage.origin, stage.view);
    });
  }
  draw(cam, frame, r = this.raster) {
    const { stage, stream, uniforms } = this;
    const { volumes: view, renderer } = stage;
    const list = this.eddies.project(view, this.following, view.detail);
    stream.count = list.length;
    for (let i = 0; i < list.length; i++) {
      const e = list[i],
        k = i * 4;
      stream.place[k] = e.cx;
      stream.place[k + 1] = e.cy;
      stream.place[k + 2] = e.cz;
      stream.place[k + 3] = e.radius;
      stream.swirl[k] = e.turn;
      stream.swirl[k + 1] = e.cell;
      stream.swirl[k + 2] = e.strength;
      stream.swirl[k + 3] = e.water > 0.31 ? -1 - e.mud : e.smoke;
    }
    stream.flush(false);
    if (!list.length) return null;
    const divisor = stage.quality === 'lite' ? 3 : 2;
    r.setSize(Math.ceil(frame.width / divisor), Math.ceil(frame.height / divisor));
    uniforms.screen.value.set(1 / r.width, 1 / r.height, cam.near, 1 - cam.near / cam.far);
    uniforms.groundDepth.value = frame.depthTexture;
    const alpha = renderer.getClearAlpha();
    renderer.getClearColor(this.clearColor);
    renderer.setRenderTarget(r);
    renderer.setClearColor(0, 0);
    renderer.render(this.scene, cam);
    renderer.setClearColor(this.clearColor, alpha);
    return r.texture;
  }
}
