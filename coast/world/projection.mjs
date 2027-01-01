// Signed tangent slopes from the scans, interpreted in the coordinate
// system in which each texture was projected. The projection's Jacobian
// also rotates the gradients of strata tilted by the bedding angle.
export const projections = /*glsl*/ `
vec3 roughMap(vec3 p){
  float l=dot(p,vec3(.299,.587,.114));
  return vec3((p.rb-l)*1.88,l-.50);
}
vec3 gradientSample(sampler2D sheet,vec2 uv,vec2 dx,vec2 dy){
  vec3 f=roughMap(textureGrad(sheet,uv,dx,dy).rgb);
  // Recover the two slopes from the tangent normal. Limit the effect of
  // compression noise in nearly vertical or unresolved microfacets.
  f.xy*=inversesqrt(max(.28,1.-dot(f.xy,f.xy)));
  return f;
}
vec3 tilted(vec3 p,vec2 dip){return vec3(p.x,p.y+dot(p.xz,dip),p.z);}
vec4 triplanar(sampler2D sheet,vec3 n,vec3 point,vec3 dx,vec3 dy,float scale,vec2 dip) {
  vec3 w=n*n;
  w*=w;
  w/=max(.0001,w.x+w.y+w.z);
  vec3 q=tilted(point,dip)*scale;
  vec3 a=tilted(dx,dip)*scale;
  vec3 b=tilted(dy,dip)*scale;
  vec3 x=gradientSample(sheet,q.zy,a.zy,b.zy);
  vec3 y=gradientSample(sheet,q.xz,a.xz,b.xz);
  vec3 z=gradientSample(sheet,q.xy,a.xy,b.xy);
  vec3 slope=vec3(0.,x.y,x.x)*w.x+vec3(y.x,0.,y.y)*w.y+vec3(z.xy,0.)*w.z;
  slope.xz+=slope.y*dip;
  return vec4(slope-n*dot(n,slope),dot(w,vec3(x.z,y.z,z.z)));
}
`;
