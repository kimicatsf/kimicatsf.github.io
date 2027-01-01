import * as T from '../vendor/engine.mjs';
import { unit, media } from '../view/stage.mjs';
import { lighting } from '../view/light.mjs';
import { district } from './parcels.mjs';

const vertex = /* glsl */ `
attribute vec4 axisAO;
attribute vec4 finish;
attribute vec4 surface;
varying vec3 wp;
varying vec4 plane;
varying vec4 albedo;
varying vec4 props;
varying vec2 st;
void main(){
  wp=position;
  plane=vec4(axisAO.xyz*2.-1.,axisAO.w);
  albedo=vec4(pow(finish.xyz,vec3(2.2)),finish.a);
  props=vec4(floor(surface.x*255.+.5),surface.yz,exp2(6.*surface.w)-1.);
  st=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}
`;

const fragment = /* glsl */ `
${lighting}
uniform highp sampler2DArray substrates;
uniform sampler2D weather;
varying vec3 wp;
varying vec4 plane;
varying vec4 albedo;
varying vec4 props;
varying vec2 st;

vec3 perturb(vec3 n,vec2 detail){
  vec3 a=dFdx(wp),b=dFdy(wp);
  vec2 s=dFdx(st),t=dFdy(st);
  vec3 f=cross(b,n),g=cross(n,a);
  vec3 u=f*s.x+g*t.x;
  vec3 v=f*s.y+g*t.y;
  float inv=inversesqrt(max(1.e-18,max(dot(u,u),dot(v,v))));
  return normalize(n+(u*detail.x+v*detail.y)*inv);
}

void main(){
  if(lightPass>2.5&&wp.y<0.)discard;
  vec3 n=normalize(plane.xyz),v=normalize(cameraPosition-wp);
  float ao=plane.w;
  float style=props.x;
  float r=props.y;
  float metal=props.z;
  float energy=props.w;
  float range=distance(wp,cameraPosition);
  vec3 base=albedo.rgb;
  float intensity=albedo.w;
  vec3 nm=n;
  float shade=visibility(wp,n);
  float surface=1.-smoothstep(110.,273.,range);
  float variation=0.;
  if(lightPass<.5&&surface*intensity>.001){
    vec3 p=wp*.104;
    vec2 aging=texture2D(weather,vec2(p.x-p.z*.43+p.y*.32,p.z+p.y)).rg-vec2(.735,.645);
    variation=intensity*(aging.x*.66+aging.y*.54);
    if(style>.5&&style<8.5){
      vec3 data=texture(substrates,vec3(st,style-1.)).rgb;
      float delta=dot(data,vec3(.299,.587,.114));
      vec2 map=1.88*(data.rb-delta);
      float bumps=style<1.5?.64:1.18;
      nm=perturb(n,map*bumps*surface*intensity);
      variation+=intensity*(delta-.5)*1.61;
      r=clamp(r-(delta-.5)*intensity*.31,.155,1.);
    }
    base*=max(.13,1.+variation*surface);
    if(wp.y<2.15){
      float damp=1.-smoothstep(.61,1.83,wp.y+variation*.39);
      base*=1.-damp*.57;
      r=mix(r,.27,damp);
    }
  }
  vec3 c=diffuse(base,ao,nm,shade)*(1.-metal*.78);
  if(lightPass<.5||style>8.5){
    vec3 spec=mix(vec3(.036),base,metal);
    float facing=sat(dot(v,nm));
    vec3 f=mix(spec,vec3(1.),pow5(1.-facing));
    vec3 light=ggx(spec,r,nm,v)*max(0.,dot(nm,sun));
    c+=light*sunColor*shade*mix(.45,1.,sat(metal+.7-r));
    if(style>8.5&&style<9.5) {
      vec3 axis=reflect(-v,nm);
      vec3 image=skyRadiance(axis,1.+r*6.);
      image=mix(vec3(.09,.12,.14),image,smoothstep(-.08,.24,axis.y));
      c+=image*mix(vec3(.095),f,.77)*ao;
    }else{
      c+=ambient(nm)*f*ao*mix(1.,.087,r);
    }
  }
  if(style>9.5&&style<10.5)energy*=smoothstep(.66,.76,sin(3.81*clockSeconds));
  c+=energy*albedo.rgb;
  gl_FragColor=vec4(atmosphere(c,wp),0.);
}
`;

export async function substrates() {
  const { image } = await new T.TextureLoader().loadAsync(media('buildings.webp'));
  const w = image.width / 4;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = w;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.translate(0, w);
  ctx.scale(1, -1);
  const pixels = new Uint8Array(w * w * 4 * 8);
  for (let i = 0; i < 8; i++) {
    ctx.drawImage(image, (i % 4) * w, (i >> 2) * w, w, w, 0, 0, w, w);
    pixels.set(ctx.getImageData(0, 0, w, w).data, w * w * i * 4);
  }
  const t = new T.DataArrayTexture(pixels, w, w, 8);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

export class City {
  constructor(stage, maps) {
    this.stage = stage;
    this.material = new T.ShaderMaterial({
      uniforms: { ...stage.uniforms, substrates: unit(maps), weather: unit(stage.maps.wear) },
      vertexShader: vertex,
      fragmentShader: fragment,
    });
    this.detail = [];
    this.root = new T.Group();
    this.root.name = 'San Francisco';
    stage.scene.add(this.root);
    stage.prepare.push(() => {
      const quality = stage.quality === 'ultra' ? 1 : stage.quality === 'lite' ? 1.6 : 1.22;
      for (const { mesh, bounds, from, to, scale } of this.detail) {
        const distance =
          Math.max(0, bounds.center.distanceTo(stage.origin) - bounds.radius) * (scale ? quality : 1);
        mesh.visible = distance >= from && distance < to;
      }
    });
  }
  add(groups) {
    for (const { name, flags, g } of groups) {
      const { cast = true, water = false, probe = true, from = 0, to = Infinity, scale = true } = flags;
      const mesh = new T.Mesh(g, this.material);
      mesh.matrixAutoUpdate = false;
      mesh.name = name;
      mesh.layers.set(probe ? (cast ? 0 : 1) : cast ? 6 : 7);
      if (water) mesh.layers.enable(5);
      this.root.add(mesh);
      if (to < Infinity || from > 0) this.detail.push({ mesh, bounds: g.boundingSphere, from, to, scale });
    }
    return this;
  }
  async load(file) {
    return this.add(await district(file));
  }
}
