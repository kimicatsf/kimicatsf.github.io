import { staging } from './seats.mjs';
import { windowSeat } from './portraits.mjs';
// First intersect a small rectangular room to bound the ray. The
// capture lens sat 2.4 m outside. Reproject the ray into that camera,
// looking for the first crossing of a foreground depth discontinuity.
// Distant, grazing and secondary views only need the analytic box.
export const roomView = /* glsl */ `
uniform highp sampler2DArray rooms;
${windowSeat}
vec2 projectRoom(vec2 p,vec2 slope,float z){
  return .5+(p+slope*z)/(1.+z/2.4);
}
float roomGap(vec2 p,vec2 slope,float z,float layer,float lod){
  float encoded=textureLod(rooms,vec3(projectRoom(p,slope,z),layer),lod).a;
  return clamp((encoded*255.-56.)*(5.2/199.),0.,5.2)-z;
}
// Each quadrant is an orthographic capture of one group of props.
// Empty space reveals the next group or the room's five real walls.
// WebP may retain chroma in transparent texels. Bound the contribution
// by coverage before adding bright lamps to the darker walls.
vec3 over(vec4 fg,vec3 bg){return min(fg.rgb,vec3(fg.a))+(1.-fg.a)*bg;}
vec4 furniture(vec2 p,vec2 slope,float room,float id,float z,float lod,bool bay){
  vec2 st=p+slope*z;
  if(bay&&id==1.&&st.y>.07)return vec4(0.);
  if(max(abs(st.x),abs(st.y))>.5)return vec4(0.);
  vec2 tile=vec2(mod(id,2.),1.-floor(id*.5));
  float border=.0052*exp2(lod);
  vec2 coord=(tile+clamp(st+.5,border,1.-border))*.5;
  return textureLod(rooms,vec3(coord,room+16.),lod);
}
vec4 sill(vec2 p,vec2 slope,float layer,float lod){
  // Look down onto the worktop. The narrow strip above the potted
  // plants is the second projection, with all contact shadows intact.
  if(slope.y>=-.0001)return vec4(0.);
  float z=((.934-2.)*.25-p.y)/slope.y;
  vec2 st=vec2(p.x+slope.x*z+.5,(z+2.5)*.25);
  if(z<.22||z>1.363||st.x<0.||st.x>1.)return vec4(0.);
  float border=.0052*exp2(lod);
  vec2 coord=(vec2(1.)+clamp(st,border,1.-border))*.5;
  return textureLod(rooms,vec3(coord,layer+16.),lod);
}
const vec4 planes[16]=vec4[16](
  ${staging.map((row) => `vec4(${row.join(',')})`).join(',\n  ')}
);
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
    depth=mix(depth,high,nearby);
  }
  vec2 sampleUV=projectRoom(p,slope,depth);
  vec3 lit=textureLod(rooms,vec3(sampleUV,layer),lod).rgb;
  if(lightPass<.5 && range<125. && front>.126){
    vec4 z=planes[clamp(int(layer+.5),0,15)];
    float lodProps=clamp(lod-.8,0.,4.);
    vec3 composed=over(furniture(p,slope,layer,3.,z.w,lodProps,false),lit);
    composed=over(furniture(p,slope,layer,2.,z.z,lodProps,false),composed);
    // The visitor shares the depth of the nearest table or pillow. Its
    // silhouette occludes that surface. Sills and drapes remain in front.
    vec4 fur=portrait(p,slope,layer,footprint,depth,range,front);
    bool bay=abs(z.x-.22)<.01;
    if(bay)composed=over(sill(p,slope,layer,lodProps),composed);
    else if(layer>.5)composed=over(fur,composed);
    composed=over(furniture(p,slope,layer,1.,z.y,lodProps,bay),composed);
    if(layer<.5 || bay)composed=over(fur,composed);
    composed=over(furniture(p,slope,layer,0.,z.x,lodProps,false),composed);
    float t=(1.-smoothstep(81.,125.,range))*smoothstep(.126,.34,front);
    lit=mix(lit,composed,t);
  }
  vec3 room=pow(lit,vec3(2.2));
  float light=smoothstep(.83,.998,min(room.g,room.r));
  return room*(.327+.49*light);
}
`;
