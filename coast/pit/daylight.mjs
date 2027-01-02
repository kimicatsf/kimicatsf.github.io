// Warm light through a garage window, blue sky, bounce from the bench.
// Work in approximately linear light. The pit pass outputs directly
// to the display like the race's custom tone mapper.
export const daylight = /*glsl*/ `
const vec3 window=vec3(-.745,.473,.469);
const vec3 sky=vec3(.612,.436,-.661);
#ifdef PIT_SHADOW
uniform highp sampler2DShadow occluders;
uniform highp mat4 apron;
uniform float texel;
vec3 depthCoord(vec3 P,vec3 N) {
 vec3 q=P+(1.06*N+window*.633)*texel*452.;
 return (apron*vec4(q,1.)).xyz*.5+.5;
}
float fromWindow(vec3 P,vec3 N){
 vec3 v=depthCoord(P,N);
 #ifdef FUR
 return texture(occluders,v);
 #else
 vec2 u=texel*vec2(.824,.419);
 vec2 w=vec2(-u.y,u.x);
 vec4 light=vec4(texture(occluders,v+vec3(u,0.)),texture(occluders,v-vec3(u,0.)),
    texture(occluders,v+vec3(w,0.)),texture(occluders,v-vec3(w,0.)));
 return dot(light,vec4(.25));
 #endif
}
#else
float fromWindow(vec3 P,vec3 N){return 1.;}
#endif

vec3 bounce(vec3 N) {
 float amount=.5+.5*N.y;
 return mix(vec3(.379,.257,.226),vec3(.447,.57,.821),amount);
}
vec3 lightAt(vec3 N,float shade){
 float dotK=dot(N,window);
 float key=smoothstep(-.41,.92,dotK);
 float sidelight=pow(max(0.,dot(N,sky)),2.);
 return bounce(N)+key*shade*vec3(.819,.696,.503)+sidelight*vec3(1.,.862,.589);
}
vec3 wrapLight(vec3 c,vec3 N,vec3 V,float ambient,vec3 T,float shade){
 vec3 block=mix(vec3(.34,.204,.168),vec3(1.),ambient);
 float rim=1.-max(0.,dot(N,V));
 vec3 key=lightAt(N,shade);
 vec3 lit=c*sqrt(key*.91)*block;
 float edge=pow(rim,3.);
 // The pale sheen on the tips survives at grazing angles.
 float sheen=pow(1.-min(1.,abs(dot(T,normalize(window+V)))),3.);
 float catchSky=pow(max(0.,dot(N,sky)),2.);
 float catchSun=shade*max(0.,dot(N,window));
 vec3 glint=vec3(.996,.825,.636)*catchSun+vec3(.788,.911,1.)*catchSky;
 lit+=(.055*sheen+.149*rim*rim)*glint*block;
 lit+=edge*.099*vec3(1.,.886,.812);
 // Compress only the last part of a highlight, keeping Milk warm.
 vec3 peak=max(vec3(0.),lit-.847);
 return min(lit,vec3(.847))+peak/(1.+5.63*peak);
}
`;
