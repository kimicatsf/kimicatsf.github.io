import * as T from '../vendor/engine.mjs';
import { unit, layers } from '../view/stage.mjs';
import { projectors } from '../view/projectors.mjs';
import { afterglow } from './afterglow.mjs';
import { crossingLamps } from './gateLight.mjs';
import { lighting } from '../view/light.mjs';
import { Scoreboard } from './board.mjs';
import { eachView, fixedBounds } from '../view/instances.mjs';
import { Fittings } from './fittings.mjs';
import { service } from './transit.mjs';
import { Crossing, striping } from './commuters.mjs';
import { aircraft } from './flyover.mjs';
import { vessel } from './shipping.mjs';
import { yacht } from './regatta.mjs';
import { observation } from './wheel.mjs';
import { wind } from './leaves.mjs';
import { roomView } from './interior.mjs';
import { groundContact } from './contact.mjs';
import { cityAcrossBay } from './windows.mjs';

const vertex = /* glsl */ `
attribute vec4 axisAO;
attribute vec4 finish;
attribute vec4 surface;
uniform float lampPixel;
uniform float clockSeconds;
${wind}
varying vec3 wp;
varying vec4 plane;
varying vec4 albedo;
varying vec4 props;
varying vec2 st;
void main(){
  wp=position;
  plane=vec4(axisAO.xyz*2.-1.,axisAO.w);
  #ifdef MOVING_PART
    mat4 localToWorld=modelMatrix;
    #ifdef USE_INSTANCING
      localToWorld*=instanceMatrix;
    #endif
    wp=(localToWorld*vec4(position,1.)).xyz;
    plane.xyz=mat3(localToWorld)*plane.xyz;
  #endif
  albedo=vec4(pow(finish.xyz,vec3(2.2)),finish.a);
  props=vec4(floor(surface.x*255.+.5),surface.yz,exp2(6.*surface.w)-1.);
  #ifdef USE_INSTANCING_COLOR
    if(props.x==20.)albedo.rgb*=instanceColor;
  #endif
  #ifdef MOVING_PART
    // Keep the roots pinned to the soil. Share the meadow's wind field,
    // including the clock used when the player scrubs through a replay.
    if(props.x>67.5&&props.x<72.5){
      float h=max(0.,position.y-albedo.a);
      wp=sway(wp,clockSeconds,.82*h*h,dot(wp.xz,vec2(.23,.53)));
    }
  #endif
  st=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
  // On a single-sample display the deck fixtures flicker violently
  // when their solid globe is smaller than a pixel. Hand the energy
  // over to the filtered point source that shares its position.
  if(props.x<.5&&props.w>8.2&&wp.y>54.){
    float span=gl_Position.w*lampPixel/projectionMatrix[1][1];
    props.w*=mix(1.,.011,smoothstep(.079,.244,span));
  }
}
`;

const fragment = /* glsl */ `
${lighting}
${projectors}
${roomView}
${striping}
${crossingLamps}
uniform highp sampler2DArray substrates;
uniform highp sampler2DArray paper;
uniform highp sampler2DArray petals;
uniform sampler2D weather;
uniform float startSignal;
uniform sampler2D classification;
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
  vec2 footprint=fwidth(st);
  vec2 tile=st;
  bool plant=style>67.5&&style<72.5;
  if(plant){
    intensity=0.;
    if(style<71.5){
      // Filter coverage, relief and the disk separately. The map edge
      // contributes no black fringe at the tips of the daisy rays.
      vec3 sampleInk=texture(petals,vec3(st,style-68.)).rgb;
      float density=sampleInk.r;
      vec2 tone=sampleInk.gb/max(.075,density);
      float relief=tone.x;
      float petalsAA=smoothstep(.023,.21,max(footprint.x,footprint.y));
      float lit=style<69.5?1.37:1.49;
      base=mix(base,vec3(1.,.391,.021),tone.y);
      base*=max(.22,lit*relief);
      vec3 x=dFdx(wp),y=dFdy(wp);
      vec3 a=cross(y,n),b=cross(n,x);
      float origin=dot(x,a);
      float scale=(style<69.5?.0017:.00076)*sign(origin)/max(1e-11,abs(origin));
      vec3 slope=(a*dFdx(relief)+b*dFdy(relief))*scale;
      nm=normalize(n-(1.-petalsAA)*clamp(slope,vec3(-.42),vec3(.42)));
      float elasticity=style>68.5&&style<69.5?.21:.27;
      if(density<mix(.43,elasticity,petalsAA))discard;
    }
  }
  // The four painted walls borrow the plank and render maps of the
  // houses beneath. Blend pigment before the weather and normal map,
  // including on a reflected pass. See scene/veranda.mjs for dimensions.
  if(style>63.5&&style<67.5){
    vec4 ink=texture(paper,vec3(st,style-48.));
    // Keep unpainted fragments on the wall itself, including its
    // baked occlusion. No rectangular decal shadow under the brushwork.
    if(ink.a<.12)discard;
    base=mix(base,pow(ink.rgb,vec3(2.2)),ink.a);
    if(style<66.5){
      tile=(st*5.68+vec2(-1.293,3.42))/2.719;
      style=4.;
    }else{
      tile=(st*4.76+vec2(-2.38,4.56))/3.18;
      style=7.;
    }
  }
  if(lightPass<.5&&surface*intensity>.001){
    vec3 p=wp*.104;
    vec2 aging=texture2D(weather,vec2(p.x-p.z*.43+p.y*.32,p.z+p.y)).rg-vec2(.735,.645);
    variation=intensity*(aging.x*.66+aging.y*.54);
    if(style>.5&&style<8.5){
      vec3 data=texture(substrates,vec3(tile,style-1.)).rgb;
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
  if(style>18.5&&style<19.5){
    vec2 uv=vec2(dot(wp.xz,gate.zw),dot(wp.xz,vec2(-gate.w,gate.z)));
    float lamp=0.;
    base=roadway(wp,fwidth(uv),base,shade,lamp);
    energy+=lamp*1.61;
  }
  if(style>10.5&&style<15.5){
    float activeLamp=step(style-10.,startSignal);
    float screenSize=max(footprint.x,footprint.y);
    float grid=length(fract(st*9.5)-.5);
    float leds=mix(1.65*(1.-smoothstep(.312,.479,grid))+.077,1.,smoothstep(.018,.108,screenSize));
    base*=.054+.07*leds;
    energy*=activeLamp*leds*(1.-dot(st,st)*.44);
  }
  if(style>47.5&&style<63.5){
    vec3 printColour=texture(paper,vec3(st,style-48.)).rgb;
    base*=pow(printColour,vec3(2.2));
    if(lightPass<.5 && range<162.){
      vec2 q=vec2(dot(wp,cross(vec3(0.,1.,0.),n)),wp.y)*.41;
      float grain=texture(substrates,vec3(q,6.)).g-.5;
      float scuff=smoothstep(.112,.34,grain+variation*.21);
      base=mix(base*(1.+.88*grain*intensity),vec3(.44,.336,.257),intensity*scuff*.31);
    }
  }
  vec3 c=diffuse(base,ao,nm,shade)*(1.-metal*.78);
  if(plant){
    float glow=style>69.5&&style<71.5?.47:.225;
    c+=base*glow*(.52*ambient(-nm)*ao+shade*sunColor*max(0.,-dot(nm,sun)));
  }
  if(lightPass<.5||style>8.5){
    vec3 spec=mix(vec3(.036),base,metal);
    float facing=sat(dot(v,nm));
    vec3 f=mix(spec,vec3(1.),pow5(1.-facing));
    vec3 light=ggx(spec,r,nm,v)*max(0.,dot(nm,sun));
    c+=light*sunColor*shade*mix(.45,1.,sat(metal+.7-r));
    if((style>8.5&&style<9.5)||(style>23.5&&style<39.5)) {
      vec3 axis=reflect(-v,nm);
      vec3 image=skyRadiance(axis,1.+r*6.);
      image=mix(vec3(.09,.12,.14),image,smoothstep(-.08,.24,axis.y));
      if(style>23.5){
        vec3 inside=roomLight(st,footprint,style-24.,n,v,range);
        c+=inside*(.58+.42*ao)*(1.-f)*mix(.32,1.,smoothstep(.11,.67,facing));
        c+=image*mix(vec3(.215),f,.68)*ao;
      }else c+=image*mix(vec3(.095),f,.77)*ao;
    }else{
      c+=ambient(nm)*f*ao*mix(1.,.087,r);
    }
  }
  if(style>9.5&&style<10.5)energy*=smoothstep(.66,.76,sin(3.81*clockSeconds));
  // Point Bonita uses an occulting white light with a four-second
  // period. Ease the shutter at both ends like a distant filament.
  if(style>17.5&&style<18.5){
    float brightness=smoothstep(-.748,-.641,cos(clockSeconds*1.570796327));
    energy*=brightness*(.14+.86*exp(-abs(v.y)*4.4));
    c+=skyRadiance(reflect(-v,nm),1.6)*(.231+.051*metal);
  }
  // Textile canopy. Fraction of the sunlight scattered through the sail
  // gives the shaded seats their warm linen skylight.
  if(style>16.5&&style<17.5){
    float through=max(0.,dot(-n,sun));
    c+=base*sunColor*(.086+.43*through);
  }
  if(style>15.5&&style<16.5){
    vec2 dim=vec2(32.,80.);
    vec2 d=footprint*dim;
    float diode=1.-smoothstep(.377,.511,length(fract(st*dim)-.5));
    float resolved=1.-smoothstep(.119,.544,max(d.x,d.y));
    c+=texture2D(classification,st).rgb*mix(2.615,4.1*diode,resolved);
  }
  if(style>20.5&&style<21.5)energy*=skyLight.y;
  if(skyLight.y>.5&&range<225.){
    float weight=(1.-smoothstep(162.,225.,range))*mix(ao,1.,.36);
    c+=weight*lanterns(wp,nm,v,base*(1.-metal*.788),mix(vec3(.029),base,metal),r);
  }
  if(skyLight.y>.5&&range<154.){
    float returnAmount=style>47.5&&!plant?.091:.01;
    c+=base*ao*runningLights(wp,nm,returnAmount)*(.559-.24*metal);
  }
  if(skyLight.y>.5)c+=bridgeLighting(wp,base,nm,style)*(.535+.465*ao);
  if(style<.5&&energy>1.36)energy*=mix(.68,1.791,skyLight.y);
  c+=energy*(style>47.5?base:albedo.rgb);
  gl_FragColor=vec4(atmosphere(c,wp),0.);
}
`;

export async function substrates(compact = false) {
  const [tiles, rooms, paper, petals] = await Promise.all([
    layers('buildings.webp', 4, true, compact),
    layers('rooms.webp', 4, true, compact),
    layers('letterpress.webp', 4, true, compact),
    layers('petals.webp', 4, true, compact),
  ]);
  rooms.wrapS = rooms.wrapT = T.ClampToEdgeWrapping;
  rooms.anisotropy = 1;
  paper.wrapS = paper.wrapT = T.ClampToEdgeWrapping;
  petals.wrapS = petals.wrapT = T.ClampToEdgeWrapping;
  return { tiles, rooms, paper, petals };
}

export class City {
  constructor(stage, maps, sheet) {
    this.stage = stage;
    this.sheet = sheet;
    this.signal = unit(0);
    this.board = new Scoreboard();
    this.contact = groundContact();
    this.material = new T.ShaderMaterial({
      uniforms: {
        ...stage.uniforms,
        substrates: unit(maps.tiles),
        startSignal: this.signal,
        lampPixel: unit(0),
        classification: unit(this.board.texture),
        rooms: unit(maps.rooms),
        paper: unit(maps.paper),
        petals: unit(maps.petals),
        movers: unit(null),
        weather: unit(stage.maps.wear),
      },
      vertexShader: vertex,
      fragmentShader: fragment,
    });
    this.moving = new T.ShaderMaterial({
      uniforms: this.material.uniforms,
      defines: { MOVING_PART: 1 },
      vertexShader: vertex,
      fragmentShader: fragment,
    });
    this.detail = [];
    this.sets = [];
    this.leg = -1;
    this.flight = -Infinity;
    this.parks = [];
    this.root = new T.Group();
    this.root.name = 'San Francisco';
    stage.scene.add(this.root);
    eachView(stage, (view) => {
      for (const set of this.sets) {
        if (set.mesh.layers.test(view.camera.layers)) set.select(stage.origin, this.quality, this.leg, view);
      }
      this.crossing?.select(view);
    });
    stage.prepare.push(() => {
      const quality = (this.quality = stage.quality === 'ultra' ? 1 : stage.quality === 'lite' ? 1.6 : 1.22);
      this.material.uniforms.lampPixel.value =
        quality > 1 ? (2 * stage.uniforms.skyLight.value.y) / stage.film.frame.height : 0;
      for (const { mesh, bounds, from, to, scale } of this.detail) {
        const distance =
          Math.max(0, bounds.center.distanceTo(stage.origin) - bounds.radius) * (scale ? quality : 1);
        mesh.visible = distance >= from && distance < to;
      }
    });
  }
  add(groups) {
    for (const { name, flags, g } of groups) {
      afterglow(this.stage, flags, name);
      if (flags.parks?.length) this.parks.push({ name, trees: flags.parks });
      const { cast = true, water = false, probe = true, from = 0, to = Infinity, scale = true } = flags;
      if (flags.horizon && !this.horizon) this.horizon = cityAcrossBay(this.stage, vertex, this.sheet);
      const bounds = flags.ride ? g.boundingSphere.clone() : g.boundingSphere;
      const set = flags.repeat ? new Fittings(g, this.moving, flags) : null;
      if (flags.commuters && !this.crossing) {
        this.crossing = new Crossing(this.stage);
        this.material.uniforms.movers.value = this.crossing.map;
      }
      const mesh = flags.aircraft
        ? aircraft(this, g, flags.aircraft)
        : set
          ? set.mesh
          : flags.commuters
            ? this.crossing.fleet(g, this.moving, flags.commuters)
            : flags.sail
              ? yacht(this.stage, g, flags.sail, this.material.uniforms)
              : flags.ship
                ? vessel(this.stage, g, this.moving, flags.ship)
                : flags.shuttle
                  ? service(this.stage, g, this.moving, flags.shuttle)
                  : flags.ride
                    ? observation(this.stage, g, this.moving, flags.ride)
                    : new T.Mesh(
                        g,
                        flags.contact ? this.contact : flags.horizon ? this.horizon : this.material,
                      );
      mesh.matrixAutoUpdate = false;
      mesh.name = name;
      mesh.layers.set(probe ? (cast ? 0 : 1) : cast ? 6 : 7);
      if (flags.commuters) mesh.layers.set(2);
      if (flags.contact) {
        mesh.layers.set(3);
        mesh.renderOrder = -3;
      }
      if (water) mesh.layers.enable(5);
      if (flags.horizon && flags.shade !== false) mesh.layers.enable(8);
      this.root.add(mesh);
      if (
        !set &&
        !flags.commuters &&
        !flags.sail &&
        !flags.ship &&
        !flags.shuttle &&
        !flags.ride &&
        !flags.aircraft
      )
        fixedBounds(this.stage, mesh);
      if (set) this.sets.push(set);
      else if (to < Infinity || from > 0) this.detail.push({ mesh, bounds, from, to, scale });
    }
    return this;
  }
}
