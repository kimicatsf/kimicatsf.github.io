// Short-range sky occlusion in view space. The map stores obscurance,
// camera depth and two slopes of the local reciprocal-depth plane. This
// last pair lets us filter along a road seen nearly edge-on without
// blurring a wheel, diffuser or kerb into the surface behind it.
import * as T from '../vendor/engine.mjs';
import { Airlight, inscatter } from './airlight.mjs';

const common = /*glsl*/ `
uniform sampler2D depthField;
uniform vec2 depthToDistance;
uniform vec2 dimensions;
uniform vec2 grid;
uniform float focus;
uniform vec2 shift;
varying vec2 st;
float metres(float raw){
 return depthToDistance.x/(1.-raw+depthToDistance.y);
}
float readZ(ivec2 p){
 return texelFetch(depthField,clamp(p,ivec2(0),ivec2(dimensions)-1),0).r;
}
vec2 middle(ivec2 p){
 return floor((vec2(p)+.5)*grid)+.5;
}
`;

const scan = /*glsl*/ `
${common}
uniform float phase;
uniform float spread;
uniform int sectors;
const float PI=3.14159265;

// Hardware depth is affine on a triangle. Choose the half-stencil
// whose two samples predict the depth at the centre, on each axis.
float slope(ivec2 p,ivec2 axis,float z){
 float lo=readZ(p-axis)-z;
 float hi=readZ(p+axis)-z;
 float r0=abs(2.*lo-(readZ(p-2*axis)-z));
 float r1=abs(2.*hi-(readZ(p+2*axis)-z));
 float result=r0<r1?lo:-hi;
 // A one-pixel wire or leaf may not have any adjacent valid plane.
 return abs(result)>.00043 && min(r0,r1)>.00019 ? 0. : result;
}

// Integral of (n dot direction) * sin(angle) from eye to the two
// limiting angles in this slice. The cosines already include range
// falloff towards the unoccluded surface tangent.
float arc(vec2 limits,float nv,float nt){
 vec2 height=sqrt(max(vec2(0.),1.-limits*limits));
 vec2 q=acos(clamp(limits,-1.,1.))-limits*height;
 return .5*(nv*dot(height,height)+nt*(q.x-q.y));
}
float horizon(ivec2 p,ivec2 off,float z,vec3 ray,vec3 view,vec3 n,float edge,float invRadius){
 ivec2 dest=p+off;
 float sampleZ=metres(readZ(dest));
 vec3 d=ray*(sampleZ-z)+vec3(vec2(dest-p)*(sampleZ/focus),0.);
 float r2=dot(d,d);
 float invLength=inversesqrt(max(1.e-10,r2));
 float facing=dot(n,d)*invLength;
 float bias=.016+min(.078,z*z*.00000091*invLength);
 float weight=smoothstep(bias,bias+.104,facing)*
    (1.-smoothstep(.052,1.,r2*invRadius));
 return mix(edge,min(1.,dot(view,d)*invLength),weight);
}
void main(){
 ivec2 p=ivec2(middle(ivec2(gl_FragCoord.xy)));
 float raw=readZ(p);
 float z=metres(raw);
 if(z>119.){gl_FragColor=vec4(0.,min(500.,z),0.,0.);return;}
 vec2 slopeUV=vec2(slope(p,ivec2(1,0),raw),slope(p,ivec2(0,1),raw))/
    (1.-raw+depthToDistance.y);
 slopeUV=clamp(slopeUV,-.12,.12);
 vec3 ray=vec3((vec2(p)+.5-.5*dimensions+shift)/focus,-1.);
 vec3 view=normalize(-ray);
 vec2 xy=-slopeUV*focus;
 vec3 n=normalize(vec3(xy,1.+dot(ray.xy,xy)));
 float nv=max(.002,dot(n,view));
 float radius=spread*mix(.17,1.,smoothstep(.43,5.48,z))*mix(1.,1.77,smoothstep(8.,62.,z));
 float invRadius=1./(radius*radius);
 float reach=clamp(radius*focus/z,3.,124.);
 // Interleave the angular directions and the sample offsets. The
 // sequence rotates with the camera's subpixel sampling pattern.
 vec2 pixel=gl_FragCoord.xy;
 float rot=fract(52.982723*fract(dot(pixel,vec2(.06711056,.00583715)))+phase*.618034);
 float noise=fract(dot(pixel,vec2(.75487766,.56984029))+phase*.32471796);
 float received=0.,openSky=0.;
 for(int i=0;i<sectors;i++){
   float theta=(float(i)+rot)*PI/float(sectors);
   vec2 dir=vec2(cos(theta),sin(theta));
   vec3 axis=vec3(dir,0.);
   vec3 tangent=normalize(axis-view*dot(axis,view));
   float nt=dot(n,tangent);
   float sn=nt*inversesqrt(nv*nv+nt*nt);
   vec2 limit=vec2(-sn,sn);
   float jitter=fract(noise+.4134*float(i));
   for(int j=0;j<4;j++){
     float f=(float(j)+.22+.742*jitter)*.25;
     float r=1.685+(reach-1.685)*f*f;
     ivec2 off=ivec2(floor(r*dir+.5));
     limit.x=max(limit.x,horizon(p, off,z,ray,view,n,-sn,invRadius));
     limit.y=max(limit.y,horizon(p,-off,z,ray,view,n, sn,invRadius));
   }
   received+=arc(limit,nv,nt);
   openSky+=nv+nt*asin(clamp(sn,-1.,1.));
 }
 float amount=clamp(1.-received/openSky,0.,1.)*(1.-smoothstep(53.,118.,z));
 gl_FragColor=vec4(amount,z,slopeUV);
}
`;

const filter = /*glsl*/ `
${common}
uniform sampler2D buffer;
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);
 vec4 here=texelFetch(buffer,p,0);
 if(here.g>118.){gl_FragColor=here;return;}
 vec2 at=middle(p);
 float cutoff=.027+here.g*.0075;
 float sum=here.x,w=1.;
 for(int y=-1;y<=1;y++){
   for(int x=-1;x<=1;x++){
     if(x==0&&y==0)continue;
     ivec2 c=p+ivec2(x,y);
     vec4 tap=texelFetch(buffer,clamp(c,ivec2(0),textureSize(buffer,0)-1),0);
     vec2 v=middle(c)-at;
     float d=here.y-tap.y;
     // Require agreement in both directions to avoid a sawtooth
     // at silhouette edges where a plane is trustworthy on one side.
     float error=max(abs(d-dot(v,here.zw)*tap.y),abs(d-dot(v,tap.zw)*here.y));
     float a=(x*y==0?.765:.484)*(1.-smoothstep(.15,1.,error/cutoff));
     sum+=a*tap.x;
     w+=a;
   }
 }
 gl_FragColor=vec4(sum/w,here.yzw);
}
`;

const apply = /*glsl*/ `
${common}
${inscatter}
uniform sampler2D buffer;
uniform sampler2D source;
uniform float intensity;
uniform float inspect;
float luma(vec3 v){return dot(vec3(.2126,.7152,.0722),v);}
float evaluate(float z){
 if(z>118.)return 0.;
 ivec2 size=textureSize(buffer,0);
 vec2 uv=st*vec2(size)-.5;
 ivec2 base=ivec2(floor(uv));
 vec2 k=fract(uv);
 float sum=0.,w=0.;
 float cutoff=.016+z*.0048;
 for(int y=0;y<2;y++){
   for(int x=0;x<2;x++){
     ivec2 p=clamp(base+ivec2(x,y),ivec2(0),size-1);
     vec4 tap=texelFetch(buffer,p,0);
     vec2 gap=gl_FragCoord.xy-middle(p);
     float error=(tap.y-z)-dot(gap,tap.zw)*z;
     float a=(x>0?k.x:1.-k.x)*(y>0?k.y:1.-k.y);
     a*=1.-smoothstep(.14,1.,abs(error)/cutoff);
     sum+=tap.x*a;
     w+=a;
   }
 }
 return sum/max(w,.225);
}
void main(){
 vec4 sample0=texture2D(source,st);
 // On wet frames negative alpha is road coverage for the reflection
 // pass. Carry only the positive vehicle mask into motion filtering.
 sample0.a=max(0.,sample0.a);
 float z=metres(readZ(ivec2(gl_FragCoord.xy)));
 float occlusion=evaluate(z);
 if(inspect>.5){gl_FragColor=vec4(vec3(1.-occlusion),sample0.a);return;}
 // The forward image contains reflections and direct sources as well
 // as skylight. Keep rear lamps, sun glints and bright paint luminous.
 float lum=luma(sample0.rgb);
 vec3 bounce=sample0.rgb/(sample0.rgb+.36);
 float coverage=1.-.83*smoothstep(.144,.834,lum);
 coverage*=mix(1.,.645,sample0.a);
 float blocked=min(.882,occlusion*intensity*coverage);
 vec3 ambient=1.-blocked*(1.-.412*bounce);
 gl_FragColor=vec4(openAir(sample0.rgb*ambient,z),sample0.a);
}
`;

const value = (v) => ({ value: v });
const buffer = () =>
  new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    depthBuffer: false,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
  });
export class Indirect {
  constructor(film, material) {
    this.film = film;
    this.airlight = new Airlight(film, material);
    this.raw = buffer();
    this.soft = buffer();
    this.output = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false });
    this.enabled = false;
    this.uniforms = {
      ...this.airlight.output,
      grid: value(new T.Vector2()),
      dimensions: value(new T.Vector2()),
      shift: value(new T.Vector2()),
      depthField: value(film.frame.depthTexture),
      depthToDistance: value(new T.Vector2()),
      focus: value(0),
      spread: value(1.36),
      intensity: value(1.04),
      inspect: value(0),
      sectors: value(3),
      phase: value(0),
      buffer: value(null),
      source: value(film.frame.texture),
    };
    this.stages = [scan, filter, apply].map((text) => {
      const shader = material(text);
      shader.uniforms = this.uniforms;
      return shader;
    });
  }
  resize(w, h, quality) {
    this.enabled = quality !== 'lite' && this.film.float;
    this.airlight.resize(w, h, quality, this.enabled);
    const scale = quality === 'ultra' ? 0.5 : 0.438;
    const width = this.enabled ? Math.ceil(w * scale) : 1,
      height = this.enabled ? Math.ceil(h * scale) : 1;
    this.raw.setSize(width, height);
    this.soft.setSize(width, height);
    this.output.setSize(this.enabled ? w : 1, this.enabled ? h : 1);
    this.uniforms.dimensions.value.set(w, h);
    this.uniforms.grid.value.set(w / width, h / height);
    this.uniforms.sectors.value = quality === 'ultra' ? 3 : 2;
  }
  lens(cam) {
    const e = cam.projectionMatrix.elements;
    this.uniforms.shift.value.set(e[8], e[9]).multiply(this.uniforms.dimensions.value).multiplyScalar(0.5);
  }
  draw(cam, lighting) {
    const { renderer, quad, eye, frame, temporal } = this.film;
    const u = this.uniforms;
    if (!this.enabled || u.intensity.value <= 0) return frame;
    this.airlight.draw(cam, lighting);
    u.phase.value = temporal.active ? temporal.index : 0;
    u.depthToDistance.value.set(cam.near * cam.far, cam.near).multiplyScalar(1 / (cam.far - cam.near));
    u.focus.value = cam.projectionMatrix.elements[5] * frame.height * 0.5;
    quad.material = this.stages[0];
    renderer.setRenderTarget(this.raw);
    renderer.render(quad, eye);
    quad.material = this.stages[1];
    u.buffer.value = this.raw.texture;
    renderer.setRenderTarget(this.soft);
    renderer.render(quad, eye);
    quad.material = this.stages[2];
    u.buffer.value = this.soft.texture;
    renderer.setRenderTarget(this.output);
    renderer.render(quad, eye);
    return this.output;
  }
}
