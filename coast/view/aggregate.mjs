// Relief below the contact patch's scale. UVs refer to the mean plane.
// The scan is a height field (brighter is higher), with its local mean
// at .4. Keep explicit gradients outside branches and the ray march.
export const aggregate = /* glsl */ `
#ifndef SIMPLE_STONES
uniform float aggregateDetail;
float elevation(vec2 uv,float layer,float mip) {
  return textureLod(surfaceSheets,vec3(uv,layer),mip).a;
}
vec2 stoneRelief(vec2 uv, float layer, vec3 eye, vec3 light, float mip,
                 float visible, out float shadow){
  vec2 ray = eye.xy / max(.145,eye.z);
  float span = mix(.00528*.25,.0144*.5,layer);
  ray *= span*visible;
  float steps = (aggregateDetail>.8?6.:4.) + floor((1.-sat(eye.z)) * (aggregateDetail>.8?5.:3.));
  vec2 base=uv+ray*.6;
  float above=1.-elevation(base,layer,mip);
  float height=1.;
  float stride=1./steps;
  // Stop at the first intersection, including cases where a stone
  // nearer the viewer completely hides the next one.
  for(int i=0;i<11;i++){
    float next=height-stride;
    float gap=next-elevation(uv+ray*(next-.4),layer,mip);
    if(gap<=.0||next<=.00001){
      float t=above/max(.00001,above-gap);
      float trial=height-stride*t;
      float distanceToBed=trial-elevation(uv+ray*(trial-.4),layer,mip);
      if(distanceToBed>.0){
        height=trial;
        above=distanceToBed;
      }else{
        next=trial;
        gap=distanceToBed;
      }
      height=mix(height,next,above/max(.00001,above-gap));
      break;
    }
    height=next;
    above=gap;
  }
  vec2 hit=uv+ray*(height-.4);
  // Four taps towards the sun, following the same height convention.
  // Sample increasingly broad footprints to approximate the penumbra.
  shadow=1.;
  if(aggregateDetail>.8&&light.z>.037&&light.z<.83){
    vec2 toward=span*light.xy/max(.087,light.z);
    float reach=min(.72,1.-height);
    float block=0.;
    for(int j=1;j<=4;j++){
      float f=float(j)*.25;
      float rise=reach*f*(.27+.73*f);
      float cliff=elevation(hit+toward*rise,layer,mip+.8*f)-height-rise;
      block=max(block,smoothstep(.013+.044*rise,.132+.194*rise,cliff));
    }
    shadow=1.-.84*block*visible*smoothstep(.037,.14,light.z)*(1.-smoothstep(.51,.83,light.z));
  }
  return hit;
}
#endif

vec3 grains(vec2 p,float sand,float frost,float verge,float offset,vec3 side,
            vec3 along,vec3 n,vec3 v,float range,out float localLight,out float pockets,out vec2 offsetXZ){
  // Integer repeat counts along s make both scans continuous at the line.
  vec2 tarUV=p*vec2(.25,1069./lapLength)+offset*.04;
  vec2 gritUV=p*vec2(.50,2138./lapLength);
  vec2 ax=dFdx(tarUV),ay=dFdy(tarUV);
  vec2 gx=dFdx(gritUV),gy=dFdy(gritUV);
  localLight=1.;pockets=1.;offsetXZ=vec2(0.);
  #ifndef SIMPLE_STONES
    if(aggregateDetail>.0&&lightPass<.5&&range<10.){
      float weight=(1.-smoothstep(.14,1.,moisture))*(1.-frost)*(1.-verge*.627);
      // Fade before one texel covers too little of a pixel or before
      // a shoulder takes over. Keep shallow chip relief in mixed areas.
      float gravel=step(.50,sand);
      float near=mix(4.,10.,gravel)*aggregateDetail;
      float mip=.5*log2(1048576.*max(dot(gx,gx),dot(gy,gy))+.00001)-1.+gravel;
      float amount=weight*(1.-smoothstep(near*.42,near,range))*(1.-smoothstep(.29,2.29,mip));
      amount*=smoothstep(.5,.95,abs(sand-.5)+.5);
      if(amount>.008){
        vec3 eye=vec3(dot(v,side),dot(v,along),dot(v,n));
        vec3 light=vec3(dot(sun,side),dot(sun,along),dot(sun,n));
        vec2 hit=stoneRelief(mix(tarUV,gritUV,gravel),gravel,eye,light,max(0.,mip-.473),amount,localLight);
        vec2 delta=(hit-mix(tarUV,gritUV,gravel))*mix(4.,2.,gravel);
        offsetXZ=side.xz*delta.x+along.xz*delta.y;
        if(gravel>.5)gritUV=hit;
        else tarUV=hit;
      }
    }
  #endif
  vec4 road=textureGrad(surfaceSheets,vec3(tarUV,0.),ax,ay);
  vec4 grain=textureGrad(surfaceSheets,vec3(gritUV,1.),gx,gy);
  #ifndef SIMPLE_STONES
    float h=mix(road.w,grain.w,sand);
    pockets=1.-(.28+.18*sand)*(1.-smoothstep(.078,.394,h))*(1.-frost);
  #endif
  return mix(unpackSurface(road.rgb),unpackSurface(grain.rgb)*vec3(1.,1.,1.98),sand);
}
`;
