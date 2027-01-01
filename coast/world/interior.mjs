// First intersect a small rectangular room to bound the ray. The
// capture lens sat 2.4 m outside. Reproject the ray into that camera,
// looking for the first crossing of a foreground depth discontinuity.
// Distant, grazing and secondary views only need the analytic box.
export const roomView = /* glsl */ `
uniform highp sampler2DArray rooms;
vec2 projectRoom(vec2 p,vec2 slope,float z){
  return .5+(p+slope*z)/(1.+z/2.4);
}
float roomGap(vec2 p,vec2 slope,float z,float layer,float lod){
  float encoded=textureLod(rooms,vec3(projectRoom(p,slope,z),layer),lod).a;
  return clamp((encoded*255.-56.)*(5.2/199.),0.,5.2)-z;
}
vec3 roomLight(vec2 uv,vec2 footprint,float layer,vec3 n,vec3 v,float range){
  float front=max(.055,dot(n,v));
  vec2 p=uv-.5;
  vec3 right=normalize(cross(vec3(0.,1.,0.),n));
  vec2 slope=vec2(dot(-v,right),-v.y)/(vec2(4.8,4.)*front);
  vec2 rim=(.5-sign(slope)*p)/max(vec2(.0001),abs(slope));
  float farZ=clamp(min(rim.x,rim.y),0.,5.2);
  float depth=farZ;
  float lod=clamp(log2(max(.001,max(footprint.x,footprint.y)*243.)),0.,7.);
  float estimate=max(lod,1.77);
  float nearby=(1.-smoothstep(51.,81.,range))*smoothstep(.22,.38,front);
  if(lightPass<.5&&nearby>.001){
    float stride=farZ/7.;
    float low=0.;
    float high=farZ;
    for(int i=1;i<=7;i++){
      float z=float(i)*stride;
      if(roomGap(p,slope,z,layer,estimate)<=0.){
        high=z;
        break;
      }
      low=z;
    }
    for(int i=0;i<4;i++){
      float mid=(low+high)*.5;
      if(roomGap(p,slope,mid,layer,estimate)>0.)low=mid;
      else high=mid;
    }
    depth=mix(depth,high,nearby*.83);
  }
  vec2 sampleUV=projectRoom(p,slope,depth);
  vec3 lit=textureLod(rooms,vec3(sampleUV,layer),lod).rgb;
  vec3 room=pow(lit,vec3(2.2));
  float light=smoothstep(.83,.998,min(room.g,room.r));
  return room*(.327+.49*light);
}
`;
