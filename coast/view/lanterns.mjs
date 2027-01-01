import * as T from '../vendor/engine.mjs';

// Eight-metre world cells -> short light lists -> local shadow tiles.
// Store only one distance per texel in transit. On upload, pack adjacent
// distances into the four channels for a single filtered comparison.
const width = 2048;
const table = width * 4 * 129;
export function readLamps(bytes) {
  if (bytes.length < table || bytes[3] !== 1) throw Error('Invalid lamp book');
  const height = bytes[0] + 256 * bytes[1];
  if (height < 160 || height > width) throw Error('Invalid lamp atlas size');
  const data = new Uint8Array(width * height * 4);
  data.set(bytes.subarray(0, table));
  let at = table;
  for (let i = 1; i <= bytes[2]; i++) {
    const id = 16 * i;
    const size = 32 << (bytes[id + 14] >> 6);
    const x = 32 * (bytes[id + 14] & 63),
      y = 32 * bytes[id + 15];
    if (x + size > width || y < 160 || y + size > height) throw Error('Invalid lamp tile');
    for (let j = 0; j < size; j++) {
      let k = ((y + j) * width + x) * 4;
      let next = at + (j + 1 === size ? 0 : size);
      for (let u = 0; u < size; u++, at++, next++) {
        const dx = u + 1 === size ? 0 : 1;
        data[k++] = bytes[at];
        data[k++] = bytes[at + dx];
        data[k++] = bytes[next];
        data[k++] = bytes[next + dx];
      }
    }
  }
  if (at !== bytes.length) throw Error('Missing light samples');
  const book = new T.DataTexture(data, width, height, T.RGBAFormat);
  book.needsUpdate = true;
  return book;
}

export const localLights = /* glsl */ `
uniform highp sampler2D lampBook;
#ifdef ROAD_RECEIVER
float carTransmission(vec3 p,vec3 dir,float extent,float spread);
#endif
float litFrom(vec3 q,vec3 n,float radius,float reach,vec2 address){
  int a=int(address.x*255.+.5);
  ivec2 corner=ivec2(a&63,int(address.y*255.+.5))*32;
  float size=float(32<<(a>>6));
  // The solid angle of a texel varies across the octahedron. Use the
  // local radius to displace the receiver along its geometric normal.
  float bias=reach*.0035+radius*(1.36/size);
  vec3 st=(q+n*bias*1.38).xzy;
  st.xy/=max(.0001,dot(abs(st),vec3(1.)));
  if(st.z>0.) st.xy=(1.-abs(st.yx))*mix(vec2(-1.),vec2(1.),step(vec2(0.),st.xy));
  vec2 uv=clamp((st.xy*.5+.5)*size-.5,vec2(0.),vec2(size-1.));
  vec4 depth=texelFetch(lampBook,corner+ivec2(uv),0)*reach;
  vec4 hit=smoothstep(vec4(radius-bias*2.46),vec4(radius-bias*.46),depth);
  vec2 f=fract(uv);
  vec2 v=mix(hit.xz,hit.yw,f.x);
  return mix(v.x,v.y,f.y);
}
vec3 lanterns(vec3 p,vec3 n,vec3 v,vec3 albedo,vec3 f0,float r){
  if(skyLight.y<.5)return vec3(0.);
  vec2 grid=floor((p.xz+384.)/8.);
  if(min(grid.x,grid.y)<0.||max(grid.x,grid.y)>=256.)return vec3(0.);
  int key=int(grid.y)*256+int(grid.x);
  ivec2 loc=ivec2(4*(key&511),1+(key>>9));
  vec3 c=vec3(0.);
  ivec4 group=ivec4(0);
  for(int i=0;i<16;i++){
    if((i&3)==0)group=ivec4(texelFetch(lampBook,loc+ivec2(i>>2,0),0)*255.+.5);
    int slot=group[i&3]*4;
    if(slot==0)break;
    vec4 a=texelFetch(lampBook,ivec2(slot,0),0);
    vec4 b=texelFetch(lampBook,ivec2(slot+1,0),0);
    vec2 factor=vec2(2040.,7.96875);
    vec3 from=vec3(dot(a.xy,factor),dot(a.zw,factor),dot(b.xy,factor))-384.;
    vec3 q=p-from;
    float d2=dot(q,q);
    float reach=b.z*63.75;
    float u=d2/(reach*reach);
    if(u>=1.||dot(q,n)>=0.)continue;
    float d=sqrt(max(.0001,d2));
    vec3 l=-q/d;
    vec4 fit=texelFetch(lampBook,ivec2(slot+2,0),0);
    vec4 cone=texelFetch(lampBook,ivec2(slot+3,0),0);
    vec2 axis=vec2(fit.w,cone.x)*2.-1.;
    float aim=dot(vec3(axis,-sqrt(max(0.,1.-dot(axis,axis)))),-l.xzy);
    float edge=cone.y*2.-1.;
    if(aim<edge)continue;
    float mask=smoothstep(edge,min(1.,edge+.546),aim);
    float intensity=b.w*21.25*(1.-u*u);
    float irradiance=mask*intensity*intensity/(.664+d2);
    irradiance*=.041+.959*litFrom(q,n,d,reach,cone.zw);
    #ifdef ROAD_RECEIVER
    if(irradiance>.008)irradiance*=carTransmission(p,l,d,.41/max(2.,d));
    #endif
    float nl=max(0.,dot(n,l));
    vec3 h=normalize(l+v);
    float nh=max(0.,dot(n,h));
    float nv=max(.06,dot(n,v));
    float vdh=max(0.,dot(v,h));
    float m2=clamp(r*r+.078/max(1.,d),.032,1.);
    float a2=m2*m2;
    float denom=nh*nh*(a2-1.)+1.;
    float brdf=.5*a2/max(.0000001,denom*denom*
       (nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2)));
    vec3 spec=min(vec3(12.),mix(f0,vec3(1.),pow5(1.-vdh))*brdf);
    c+=fit.rgb*irradiance*nl*(albedo+spec);
  }
  return c;
}
`;
