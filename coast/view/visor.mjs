import * as T from '../vendor/engine.mjs';
import { Strip } from './pull.mjs';
import { unit } from './stage.mjs';

const vertex = /* glsl */ `
varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`;
const fragment = /* glsl */ `
varying vec2 vUv;
uniform vec4 deposits; // old film, fresh film, perimeter, pull progress
uniform vec4 runoff;   // arrival clock, flow speed, integrated shear, water
uniform vec2 coat;     // number of the previous film, water on the new one
uniform vec3 sunColor;
uniform float ratio;
#ifdef REFRACTION
uniform sampler2D sceneMap;
#endif

vec3 dice(vec2 xy) {
  vec3 p=fract(xy.xyx*vec3(.1031,.11369,.13787));
  p+=dot(p,p.yzx+19.19);
  return fract((p.xxy+p.yxx)*p.zyx);
}
// Each impact stays fixed on the visor until blown off or merged.
// Measure motion along a convex shell. In this chart the tangential
// wind pulls small streaks up and out from the stagnation point.
vec4 drops(vec2 q,float cells,float time,float flow,float bevel) {
  vec2 uv=q*cells;
  vec2 id=floor(uv);
  vec3 r=dice(id);
  float life=time*(.37+.85*r.x)+r.y;
  vec3 k=dice(id+floor(life)*4.37);
  vec2 p=fract(uv)-.5-(k.xy-.5)*.54;
  p.y*=1.-flow*(.16+.19*r.x);
  float size=(.06+.095*k.z)*smoothstep(.0,.06,fract(life))*(1.-smoothstep(.59,1.,fract(life)));
  float d=length(p);
  float feather=max(.032,bevel*cells);
  float a=(1.-smoothstep(max(0.,size-feather),size+feather,d))*smoothstep(.0,.04,size);
  return vec4(p/max(.03,size),a,r.z);
}

float dirt(vec2 q,float amount,float feather){
  vec2 cell=floor(q);
  vec3 seed=dice(cell);
  vec2 st=fract(q)-.5-(seed.xy-.5)*.54;
  float r=(.049+.162*seed.y*seed.y)*smoothstep(seed.z-.18,seed.z+.07,amount);
  float d=length(st)*(1.+.12*sin(st.x*47.+st.y*18.));
  return (1.-smoothstep(max(0.,r-feather),r+feather,d))*smoothstep(.0,.056,r);
}
void main(){
  vec2 uv=(vUv-.5)*vec2(ratio,1.);
  float zone=smoothstep(.136,.56,length(uv*vec2(.67,1.)));
  vec2 q=uv/(1.+.5*dot(uv,uv));
  float pixel=max(.0001,fwidth(q.y));
  float slide=smoothstep(.41,.722,deposits.w);
  // The tab releases at the left stud. A rounded crease sweeps through
  // the field of view, leaving the newly exposed film behind it.
  float edge=vUv.x+.21*uv.y+.16*uv.y*uv.y+.034*sin(7.*uv.y)-mix(-.29,1.35,slide);
  float fresh=1.-smoothstep(-.006,.006,edge);
  float frame=coat.x+fresh;
  float load=mix(deposits.x,deposits.y,fresh);
  float water=mix(runoff.w,coat.y,fresh);
  vec3 daylight=.37+.204*min(vec3(4.),sunColor);
  float alpha=0.;
  vec3 col=vec3(0.);
  if(load>.002 || deposits.z>.1) {
    vec2 spot=q+frame*vec2(4.73,2.57);
    float c=clamp(load+.12*deposits.z*zone*zone,0.,1.);
    float fleck=dirt(spot*48.,c,pixel*53.);
    float fine=dirt(spot*133.,c*.84,pixel*146.);
    float haze=.043*load+.023*deposits.z*zone;
    alpha=clamp(haze+(.36*fleck+.25*fine)*(.25+.75*zone),0.,.68);
    col=daylight*mix(vec3(.31,.184,.103),vec3(.072,.039,.022),.66*fleck+.21*fine)*alpha;
  }
  if(water>.004){
    vec2 wind=vec2(.97*q.x,.85*q.y+.142);
    float drift=runoff.z;
    // Two interleaved phases hide repetition at the wrap and let
    // different-sized beads shear at different speeds.
    float a=fract(drift), b=fract(drift+.5);
    vec4 r=drops(q-wind*(a-.5),21.,runoff.x*.51,runoff.y,pixel);
    vec4 s=drops(q-wind*(b-.5),26.,runoff.x*.68,runoff.y,pixel);
    float f=smoothstep(0.,.5,abs(a-.5));
    vec4 bead=r.z*(1.-f)>s.z*f?r:s;
    float wet=max(r.z*(1.-f),s.z*f);
    vec4 tiny=drops(q,57.,runoff.x,0.,pixel);
    if(tiny.z*.67>wet){wet=tiny.z*.67;bead=tiny;}
    vec2 n=bead.xy;
    float mask=wet*smoothstep(0.,.61,water)*(.20+.64*zone);
    float rim=smoothstep(.48,1.,dot(n,n));
    float key=max(0.,1.-7.*dot(n-vec2(-.29,.42),n-vec2(-.29,.42)));
    vec3 light=(key*key*.91+.14*max(-n.y,0.))*daylight;
    #ifdef REFRACTION
      vec2 shift=.021*n/vec2(ratio,1.);
      vec3 focus=texture2D(sceneMap,clamp(vUv-shift,.001,.999)).rgb;
      vec3 drop=light+focus*(.915-.384*rim);
    #else
      vec3 drop=light+vec3(.042,.051,.068)*(.94-.45*rim);
      mask*=.74;
    #endif
    col=col*(1.-mask)+drop*mask;
    alpha+=mask*(1.-alpha);
  }
  float curl=.137*(1.-smoothstep(.003,.037,abs(edge)))+.123*(1.-smoothstep(.001,.004,abs(edge)));
  col=col*(1.-curl)+curl*vec3(.56,.73,.8)*daylight;
  alpha+=curl*(1.-alpha);
  gl_FragColor=vec4(col,alpha);
}
`;

export class Visor {
  constructor(stage, model) {
    this.stage = stage;
    this.strip = new Strip(stage, model);
    this.surface = new T.PlaneGeometry(2, 2);
    this.scene = new T.Scene();
    const uniforms = (this.uniforms = {
      deposits: unit(new T.Vector4()),
      runoff: unit(new T.Vector4()),
      coat: unit(new T.Vector2()),
      ratio: unit(1),
      sunColor: stage.uniforms.sunColor,
      sceneMap: unit(stage.film.frame.texture),
    });
    const make = (refractive) => {
      const material = new T.ShaderMaterial({
        uniforms,
        defines: refractive ? { REFRACTION: 1 } : {},
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: T.CustomBlending,
        blendSrc: T.OneFactor,
        blendDst: T.OneMinusSrcAlphaFactor,
        blendSrcAlpha: T.ZeroFactor,
        blendDstAlpha: T.OneFactor,
      });
      const mesh = new T.Mesh(this.surface, material);
      mesh.frustumCulled = false;
      mesh.visible = false;
      return mesh;
    };
    this.pane = make(false);
    this.pane.layers.set(4);
    this.pane.renderOrder = 9;
    model.car.add(this.pane);
    this.lens = make(true);
    this.scene.add(this.lens);
    stage.film.visor = this;
  }
  update(p, cockpit, reduced = false) {
    this.strip.update(p && !cockpit && !reduced ? p.phase : 1);
    const { indirect } = this.stage.film;
    const visible = !!(
      cockpit &&
      !reduced &&
      p &&
      (p.grime > 0.002 || p.burden > 0.004 || p.phase < 1 || p.edge > 0.1)
    );
    this.lens.visible = !!(visible && indirect.enabled && indirect.uniforms.intensity.value > 0);
    this.pane.visible = visible && !this.lens.visible;
    if (!visible) return;
    const u = this.uniforms;
    const still = p.phase === 1;
    u.ratio.value = this.stage.camera.aspect;
    u.deposits.value.set(p.grime, still ? p.grime : p.clean, p.edge, p.phase);
    u.runoff.value.set(p.total, p.flow, p.travel, p.phase < 0.54 ? p.burden : p.lifted);
    u.coat.value.set(p.cycles - 1, !still && p.phase < 0.54 ? 0 : p.burden);
  }
  draw(cam, target) {
    if (!this.lens.visible) return;
    const { renderer, film } = this.stage;
    if (target === film.frame) return;
    const clear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(target);
    renderer.render(this.scene, cam);
    renderer.autoClear = clear;
  }
  dispose() {
    if (this.stage.film.visor === this) this.stage.film.visor = null;
    this.pane.removeFromParent();
    this.pane.material.dispose();
    this.lens.material.dispose();
    this.strip.dispose();
    this.surface.dispose();
  }
}
