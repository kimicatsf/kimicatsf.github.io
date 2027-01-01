import * as T from '../vendor/engine.mjs';

// A thin lens. In the far field the disc grows toward the radius at
// infinity. In the foreground it grows with inverse distance. Depth
// comes from WebGL's actual perspective transform, including each shot's
// near clip. Positive radii are behind focus. All dimensions in metres.
export function aperture(focus, stop, image, sensor, near, far, pixels) {
  const radius = (0.5 * pixels * image * image) / (sensor * stop * Math.max(0.01, focus - image));
  return { radius, shift: radius * (1 - focus / far), spread: radius * focus * (1 / near - 1 / far) };
}

const optical = /*glsl*/ `
uniform sampler2D sceneMap;
uniform sampler2D depthField;
uniform vec2 projection;
uniform vec2 size;
uniform vec2 grid;
uniform float limit;
varying vec2 st;
float blurAt(ivec2 p){
 float d=texelFetch(depthField,clamp(p,ivec2(0),ivec2(size)-1),0).r;
 return clamp(projection.x-projection.y*(1.-d),-limit,limit);
}
`;
const reduce =
  optical +
  /*glsl*/ `
vec4 point(ivec2 p){
 p=clamp(p,ivec2(0),ivec2(size)-1);
 return vec4(texelFetch(sceneMap,p,0).rgb,blurAt(p));
}
void main(){
 ivec2 p=ivec2(floor(st*size-0.5));
 vec4 a=point(p),b=point(p+ivec2(1,0)),c=point(p+ivec2(0,1)),d=point(p+ivec2(1,1));
 vec4 r=vec4(a.a,b.a,c.a,d.a);
 vec4 weights=vec4(1.);
 float r0=min(min(a.a,b.a),min(c.a,d.a)),r1=max(max(a.a,b.a),max(c.a,d.a));
 // Never prefilter in-focus paint into water or sky. Keep the layer
 // with the larger disc for this sample. The full pass still has all
 // four sharp colors to recover a thin foreground feature.
 float ref=abs(r0)>abs(r1)?r0:r1;
 weights=1.-smoothstep(.12,.81,abs(r-vec4(ref)));
 weights/=dot(weights,vec4(1.));
 gl_FragColor=a*weights.x+b*weights.y+c*weights.z+d*weights.w;
}
`;
const halfGrid = /*glsl*/ `
uniform sampler2D reduced;
uniform vec2 grid;
varying vec2 st;
vec4 tap(ivec2 p){
 return texelFetch(reduced,clamp(p,ivec2(0),ivec2(grid)-1),0);
}
`;

// Bound the support of foreground occluders. A 4 x 4 tile stores
// its largest foreground radius. Two neighbouring tiles cover the
// largest permitted radius on either side of any pixel.
const support =
  halfGrid +
  /*glsl*/ `
void main(){
 ivec2 lo=ivec2(gl_FragCoord.xy)*4;
 float radius=0.;
 for(int j=0;j<4;j++)for(int i=0;i<4;i++)radius=max(radius,-tap(lo+ivec2(i,j)).a);
 gl_FragColor=vec4(radius,0.,0.,1.);
}
`;
// A seven-bladed iris, rounded toward the outside. The angle of
// the iris stays fixed when temporal samples move. Sampling in a
// sunflower pattern avoids seven bright radial spokes on the lamps.
const disc =
  halfGrid +
  /*glsl*/ `
uniform float circular;
float iris(vec2 dir){
 float c=dir.x;
 // cos(7a)
 float k=c*((64.*c*c-112.)*c*c*c*c+56.*c*c-7.);
 return 1.-circular*(k+1.);
}
float noise(vec2 a){return fract(52.98272*fract(dot(a,vec2(.06711056,.00583715))));}
mat2 turn(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
const mat2 sunflower=mat2(-.737368878,.675490294,-.675490294,-.737368878);
`;
const backdrop =
  disc +
  /*glsl*/ `
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);
 vec4 center=tap(p);
 float radius=max(0.,center.a);
 if(radius<.41){
   gl_FragColor=vec4(0.);
   return;
 }
 // Fit the sample count to the projected pupil. Out-of-focus points
 // contribute only when their own aperture reaches the centre.
 float n=clamp(ceil(3.9*radius*radius),9.,57.);
 vec2 d=turn(noise(vec2(p))*6.283185)*vec2(1.,0.);
 vec3 color=center.rgb;
 float total=1.;
 for(int i=1;i<57;i++){
   if(float(i)>=n)break;
   float dist=radius*sqrt((float(i)+.14)/n);
   ivec2 offset=ivec2(round(d*dist*iris(d)));
   vec4 s=tap(p+offset);
   float m=smoothstep(-.46,.47,s.a-dist);
   // A smaller disc covers fewer pixels, each has greater weight.
   float q=(radius+.6)/(max(.46,s.a)+.6);
   m*=clamp(q*q,.34,3.71);
   color+=s.rgb*m;
   total+=m;
   d=sunflower*d;
 }
 gl_FragColor=vec4(color/total,center.a);
}
`;

const foreground =
  disc +
  /*glsl*/ `
uniform sampler2D tiles;
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy),base=p/4;
 float reach=0.;
 ivec2 end=textureSize(tiles,0)-1;
 // Dilation uses distance to the nearest texel in each tile, so a
 // large blurred bonnet does not set the cost for a whole picture.
 for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){
   ivec2 k=clamp(base+ivec2(i,j),ivec2(0),end);
   vec2 v=max(abs(vec2(p-4*k)-1.5)-1.5,vec2(0.));
   float r=texelFetch(tiles,k,0).x;
   if(dot(v,v)<(r+.4)*(r+.4))reach=max(reach,r);
 }
 if(reach<.42){
   gl_FragColor=vec4(0.);
   return;
 }
 vec4 center=tap(p);
 vec3 color=vec3(0.);
 float total=0.;
 float n=clamp(ceil(3.7*reach*reach),9.,53.);
 vec2 d=turn(noise(vec2(p))*6.283185)*vec2(1.,0.);
 for(int i=0;i<53;i++){
  if(float(i)>=n)break;
  float dist=reach*sqrt((float(i)+.49)/n);
  ivec2 offset=ivec2(round(d*dist*iris(d)));
  vec4 s=tap(p+offset);
  float r=-s.a;
  float w=smoothstep(-.36,.36,r-dist)*smoothstep(.35,.88,r);
  float q=(reach+.52)/(max(.43,r)+.52);
  w*=min(q*q,8.);
  color+=s.rgb*w;
  total+=w;
  d=sunflower*d;
 }
 float a=min(1.,total/n*1.076);
 // Near silhouettes spill a little color over focused objects.
 // Small fractional coverage is kept premultiplied for upsampling.
 gl_FragColor=vec4(color*(a/max(.001,total)),a);
}
`;

const develop =
  optical +
  /*glsl*/ `
uniform sampler2D background;
uniform sampler2D occluders;
vec3 smallDisc(vec3 center){
 vec2 uv=.63/size;
 return .2*(center+texture2D(sceneMap,st+uv).rgb+texture2D(sceneMap,st-uv).rgb
     +texture2D(sceneMap,st+vec2(-uv.x,uv.y)).rgb+texture2D(sceneMap,st+vec2(uv.x,-uv.y)).rgb);
}
void main(){
 vec4 image=texture2D(sceneMap,st);
 float r=blurAt(ivec2(gl_FragCoord.xy));
 vec3 color=image.rgb;
 vec4 front=texture2D(occluders,st);
 if(r>.21||r<-.21)color=mix(color,smallDisc(color),smoothstep(.24,.82,abs(r)));
 if(r>.6 || (r<-.61&&front.a<.985)){
  // Bilinear reconstruction with a validity test per corner. Never
  // upsample an invalid black sample across a focused outline.
  vec2 z=st*grid-.5,t=fract(z);
  ivec2 p=ivec2(floor(z));
  vec3 sum=vec3(0.);
  float w=0.;
  for(int i=0;i<4;i++){
   ivec2 k=ivec2(i%2,i/2);
   vec4 s=texelFetch(background,clamp(p+k,ivec2(0),ivec2(grid)-1),0);
   vec2 m=1.-abs(t-vec2(k));
   float weight=m.x*m.y*step(.3,s.a);
   if(r>.0)weight/=1.+abs(s.a-r);
   sum+=s.rgb*weight;
   w+=weight;
  }
  if(w>.0001)color=mix(color,sum/w,smoothstep(.61,1.26,abs(r))*smoothstep(.0001,.024,w));
 }
 // Reconstruct partial coverage without darkening highlights or
 // casting more light than an equivalent unblurred background.
 float coverage=clamp(front.a,0.,1.);
 float a=mix(coverage,smoothstep(.024,.988,coverage),.37);
 color=mix(color,front.rgb/max(.0001,coverage),a);
 gl_FragColor=vec4(color,image.a);
}
`;

const value = (v) => ({ value: v });
const store = () => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false });
export class Aperture {
  constructor(film, material) {
    this.film = film;
    this.tiles = store();
    this.front = store();
    const { raw, soft } = film.indirect;
    const u = (this.uniforms = {
      sceneMap: value(null),
      depthField: value(film.frame.depthTexture),
      projection: value(new T.Vector2()),
      size: value(new T.Vector2()),
      grid: value(new T.Vector2()),
      circular: value(0.024),
      limit: value(8),
      reduced: value(raw.texture),
      tiles: value(this.tiles.texture),
      background: value(soft.texture),
      occluders: value(this.front.texture),
    });
    this.passes = [reduce, support, backdrop, foreground, develop].map((text) => {
      const pass = material(text);
      pass.uniforms = u;
      return pass;
    });
  }
  idle() {
    this.front.setSize(1, 1);
    this.tiles.setSize(1, 1);
  }
  apply(cam, frame, focus, stop) {
    const { renderer, quad, eye, indirect } = this.film;
    if (!indirect.enabled || !stop || !(focus > 0) || frame === indirect.output) {
      this.idle();
      return frame;
    }
    // The indirect lighting output is spent once temporal AA has
    // consumed it. Reuse its three targets, keeping the history sharp.
    const { raw, soft, output } = indirect;
    const { width: w, height: h } = frame;
    const sensor = 0.054 * Math.min(1, w / h);
    const focal = sensor * cam.projectionMatrix.elements[0] * 0.5;
    const opt = aperture(focus, stop, focal, sensor, cam.near, cam.far, raw.width);
    const u = this.uniforms;
    u.projection.value.set(opt.shift, opt.spread);
    u.size.value.set(w, h);
    u.grid.value.set(raw.width, raw.height);
    u.sceneMap.value = frame.texture;
    u.circular.value = Math.min(0.039, 0.011 + stop * 0.003);
    u.limit.value = Math.min(8, 0.009 * Math.max(raw.width, raw.height));
    this.front.setSize(raw.width, raw.height);
    this.tiles.setSize(Math.ceil(raw.width / 4), Math.ceil(raw.height / 4));
    const targets = [raw, this.tiles, soft, this.front, output];
    for (let i = 0; i < targets.length; i++) {
      quad.material = this.passes[i];
      renderer.setRenderTarget(targets[i]);
      renderer.render(quad, eye);
    }
    return output;
  }
}
