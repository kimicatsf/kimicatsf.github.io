// The skyline is far enough away that a window can be narrower than a
// pixel. Integrate the repeating glass and spandrel bands over the pixel
// footprint. The towers themselves, setbacks and silhouettes are meshes.
import * as T from '../vendor/engine.mjs';
import { air } from '../view/light.mjs';
import { unit, V } from '../view/stage.mjs';

const skyline = /* glsl */ `
${air}
uniform highp sampler2DShadow bulk;
uniform mat4 cover;
uniform float stepSize;
uniform float lightPass;
varying vec3 wp;
varying vec4 plane;
varying vec4 albedo;
varying vec4 props;
varying vec2 st;
vec2 integral(vec2 x,vec2 w) {
  return floor(x)*w+min(fract(x),w);
}
float panes(vec2 x,vec2 dc,vec2 width){
  vec2 a=x+.5*width;
  vec2 b=(integral(a+.5*dc,width)-integral(a-.5*dc,width))/dc;
  return b.x*b.y;
}
float screenSun(vec3 n) {
  vec3 p=wp+stepSize*(.96*n+.67*sun);
  vec3 coord=(cover*vec4(p,1.)).xyz*.5+.5;
  vec2 edge=min(coord.xy,1.-coord.xy);
  return mix(1.,texture(bulk,coord),smoothstep(0.,.04,min(edge.x,edge.y)));
}

void main(){
  if(lightPass>2.5 && wp.y<0.)discard;
  vec3 n=normalize(plane.xyz), v=normalize(cameraPosition-wp);
  float face=sat(dot(n,v)),nl=sat(dot(n,sun));
  float ao=plane.w, style=props.x;
  float shade=screenSun(n)*overhead(wp,sun);
  float high=smoothstep(0.,147.,wp.y);
  vec3 bounce=mix(vec3(.163,.162,.194),vec3(.304,.39,.583),.48*high+.37*sat(n.y+.21));
  vec3 beam=sunColor*nl*shade;
  vec3 wall=albedo.rgb*(ao*bounce*skyFill+beam);
  vec2 d = max(fwidth(st),vec2(.0001));
  vec3 c=wall;
  if(style>10.5 && abs(n.y)<.66){
    vec2 spacing=vec2(2.74,3.98);
    vec2 size=vec2(.816,.65);
    float layer=.25;
    if(style<11.5) {spacing=vec2(1.85,4.31);size=vec2(.938,.827);layer=.9;}
    else if(style<12.5) {spacing=vec2(2.04,3.82);size=vec2(.583,.66);layer=.19;}
    else if(style<13.5) {spacing=vec2(3.34,4.16);size=vec2(.646,.894);layer=.43;}
    else if(style<14.5) {spacing=vec2(3.92,4.13);size=vec2(.83,.61);}
    else if(style<15.5) {spacing=vec2(2.86,3.51);size=vec2(.636,.57);layer=.115;}
    else if(style<16.5) {spacing=vec2(3.68,3.15);size=vec2(.477,.52);layer=.071;}
    else if(style<17.5) {spacing=vec2(1.13,2.07);size=vec2(.826,.55);layer=.5;}
    else {spacing=vec2(1.48,4.27);size=vec2(.97,.858);layer=.84;}
    vec2 grid=st/spacing;
    vec2 freq=d/spacing;
    float ink=panes(grid,freq,size);
    float frames=panes(grid,freq,min(size+.128,vec2(1.)));
    float rand=noise12(floor(grid+.5)+albedo.xy*13.);
    float detail=1.-smoothstep(.5,1.97,max(freq.x,freq.y));
    float office=mix(.48,rand,detail);
    float row=noise12(vec2(albedo.z*17.8,floor(grid.y+.5)));
    vec3 r=reflect(-v,n);
    vec3 skyColor=skyRadiance(r,1.78);
    float ground=mix(.54,.86,smoothstep(0.,193.,wp.y));
    vec3 glass=mix(vec3(.019,.028,.039),skyColor*vec3(.216,.31,.382),sat(.29+layer*.56+pow5(1.-face)));
    glass*=ao*ground*(.72+office*.31+row*.25);
    glass+=vec3(1.,.786,.629)*shade*(2.71*pow(max(0.,dot(r,sun)),126.)+.331*pow(max(0.,dot(r,sun)),18.));
    glass+=.033*wall;
    glass+=vec3(1.,.619,.37)*smoothstep(.915,1.,rand)*detail*(.15+.27*row);
    c=mix(wall*(1.-.22*frames),glass,ink);
    if(style==17.) c+=vec3(.26,.235,.189)*(.71+.29*ink);
  }
  c+=albedo.rgb*props.w;
  vec3 col=atmosphere(c,wp);
  gl_FragColor=vec4(col,0.);
}
`;
export function cityAcrossBay(stage, vertexShader) {
  const layer = stage.backdrop(8, V(608, 101, 1874), 2400, 3150, stage.quality === 'lite' ? 1024 : 1536);
  return new T.ShaderMaterial({
    vertexShader,
    fragmentShader: skyline,
    uniforms: {
      ...stage.uniforms,
      bulk: unit(layer.buffer.depthTexture),
      cover: unit(layer.matrix),
      stepSize: unit(layer.span / layer.buffer.width),
    },
  });
}
