// The recce map carries the previous practice lines. cleared is the live
// tire field, sampled at the same texel centres as the grip calculation.
import * as T from '../vendor/engine.mjs';
import { ACROSS, ROWS, RUN_IN, SX, SY } from '../core/sweep.mjs';

export class Ruts {
  constructor(road) {
    const texture = (this.map = new T.DataTexture(new Uint8Array(ROWS * ACROSS), ACROSS, ROWS, T.RedFormat));
    texture.minFilter = T.LinearMipmapLinearFilter;
    texture.magFilter = T.LinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 2;
    texture.needsUpdate = true;
    this.layout = new T.Vector3(road.gravel - RUN_IN, SX / ACROSS, SY / ROWS);
    const cover = (this.cover = new T.DataTexture(new Uint8Array(ROWS * ACROSS), ACROSS, ROWS, T.RedFormat));
    cover.minFilter = T.LinearMipmapLinearFilter;
    cover.magFilter = T.LinearFilter;
    cover.generateMipmaps = true;
    cover.needsUpdate = true;
    this.field = null;
    this.revision = -1;
  }
  print(s, d, r, k) {
    const cx = d * SX + ACROSS / 2 - 0.5,
      cy = (s - this.layout.x) * SY - 0.5;
    const rx = r * SX,
      ry = r * SY;
    const data = this.cover.image.data;
    for (let j = Math.max(0, Math.ceil(cy - ry)); j <= Math.min(ROWS - 1, cy + ry); j++)
      for (let i = Math.max(0, Math.ceil(cx - rx)); i <= Math.min(ACROSS - 1, cx + rx); i++) {
        const m = 1 - ((i - cx) / rx) ** 2 - ((j - cy) / ry) ** 2;
        const at = j * ACROSS + i;
        if (m > 0) data[at] += Math.round((255 - data[at]) * k * m * m);
      }
  }
  sync(field) {
    if (this.field === field && this.revision === field.revision) return;
    this.field = field;
    this.revision = field.revision;
    field.copy(this.map.image.data);
    this.map.needsUpdate = true;
  }
}

export const bed = /*glsl*/ `
uniform sampler2D recce;
uniform sampler2D cleared;
uniform sampler2D roots;
uniform vec3 strip;
struct Grit{
  vec3 earth;
  float occluded;
  float rim;
  float rough;
  float packing;
};
Grit hardPack(vec2 p,vec2 macro,vec2 breakup, vec2 scrape, vec2 stones,vec3 chips,
       float edge,float side,float stain,float zone,float wearOff,float dd){
  float s=p.y,d=p.x;
  vec2 coordinates=vec2(.5+p.x*strip.y,(s+step(s,lapLength*.5)*lapLength-strip.x)*strip.z);
  float scatterY=chips.z;
  vec2 small=texture2D(patina,wp.xz*.473).rg-vec2(.735,.645);
  vec3 lumps=unpackSurface(texture2D(coarse,wp.xz*.155+vec2(.72,.31)).rgb);
  // Sideways disturbance of a few centimetres, preserving the driven line.
  float roughen=.074*stones.x+.219*small.y+.097*breakup.x;
  vec2 earlier=coordinates+vec2(roughen*strip.y,0.);
  vec3 tracks=texture2D(recce,earlier).rgb;
  float fresh=texture2D(cleared,coordinates).r;
  float swath=max(0.,tracks.r-.031);
  float crust=max(0.,tracks.g-.035);
  float lip=tracks.b-.502;
  float bend=sat(.212+.714*zone+.39*breakup.x+.518*macro.y);
  float amount=sat(.557+2.12*macro.x+.738*scrape.y+1.321*breakup.x);
  float solids=sat(.819+2.04*macro.y-1.141*breakup.x);
  float clearedPath=swath*(.264+.403*bend+.247*amount);
  float path=sat(clearedPath+.978*fresh*(1.-.419*clearedPath));
  // Older maintenance vehicles run through the central depressions.
  float turn=s/lapLength;
  float wander=.63*sin(turn*194.77874)+.35*sin(turn*81.68141);
  float lay=d-wander;
  float trail=texture(surfaceSheets,vec3(.5+.107*lay,turn*227.,2.)).b*(1.-smoothstep(2.74,4.09,abs(lay)));
  float channel=abs(abs(lay+roughen)-1.05);
  float twin=1.-smoothstep(.07,.42+dd,channel);
  float rut=(wear.z*.118+.237*twin+.52*trail)*sat(.553+.249*sin(turn*87.9646)+.973*macro.y);
  float packed=sat(.911*path+rut*.841);
  float loose=sat(1.42*crust+.441*wearOff);
  float scallop=clamp((.54*macro.x+.692*breakup.y+small.x*.25)*2.19,-.57,.57);
  float scatter=smoothstep(-3.16,-.022,edge+scallop);
  float chalk=sat(.311+loose*.74-.375*packed+.52*scatter);
  float speckle=mix(stain,lumps.z*.76+scatterY*.379,chalk);
  float shattered=smoothstep(.098,.409,lumps.z+.784*scatterY)*chalk;
  float dry=sat(.45+macro.y*2.376+breakup.x*1.31+scrape.x*1.09);
  vec3 clay=mix(vec3(.309,.181,.109),vec3(.567,.348,.173),dry);
  clay+=vec3(.08,.064,.038)*macro.y;
  float brown=sat(.42+.617*path+1.15*scrape.y+.873*macro.x);
  vec3 soil=mix(vec3(.132,.067,.039),vec3(.211,.112,.061),1.-brown);
  vec3 stonesColor=mix(vec3(.195,.134,.083),vec3(.261,.19,.122),dry);
  vec3 earth=mix(clay,soil,sat(packed*1.29));
  earth*=clamp(1.-.28*packed*(.393+amount)-.293*loose+.194*chalk+.19*scrape.y,.292,1.24);
  earth*=sat(1.-.21*scatter);
  earth=mix(earth,stonesColor,sat(side));
  float seed=clamp(1.+(2.27-.47*packed)*speckle+.663*small.y+.55*scrape.x+.574*breakup.x,.135,1.941);
  earth*=seed;
  earth=mix(earth,vec3(.603,.51,.379)*(.701+lumps.z*.472),.633*shattered*(1.-.49*packed));
  float scar=sat((.228+.32*solids)*path+.19*rut);
  float cover=texture2D(roots,coordinates).r;
  earth*=mix(vec3(1.),vec3(.461,.602,.387),cover);
  float shade=1.-.201*loose-.157*twin*amount-.085*scatter;
  Grit ret;
  ret.earth=earth;
  ret.occluded=shade*(1.-.441*cover);
  ret.rim=lip*(.121+.071*solids);
  ret.rough=clamp(.904+speckle*.247-.28*scar-.051*packed,.53,.98);
  ret.packing=packed;
  return ret;
}
`;
