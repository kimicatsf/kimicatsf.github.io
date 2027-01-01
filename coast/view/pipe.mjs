import * as T from '../vendor/engine.mjs';
import { JIG } from '../core/cell.mjs';
import { unit } from './stage.mjs';
import { variation } from './veil.mjs';

// Integrate emissivity within a small volume at the Inconel bell.
// Milliseconds follow the torque interruption, including in slow replay.
const vertexShader = /*glsl*/ `
varying vec3 hit;
varying vec3 ray;
void main(){
 hit=position;
 vec3 origin=-(modelViewMatrix[3].xyz*mat3(modelViewMatrix));
 ray=position-origin;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`;
const fragmentShader = /*glsl*/ `
uniform highp sampler3D eddy;
uniform float phase;
uniform float exhaust;
varying vec3 hit;
varying vec3 ray;

vec3 jet(vec3 p){
 float t=phase;
 float heat=min(1.,exhaust*(.811+.304*sin(t*2.1)));
 float reach=.039+.336*heat;
 float z=p.z/reach;
 if(z<-.071||z>1.)return vec3(0.);
 float spread=smoothstep(.0,.34,z);
 vec3 q=p*vec3(16.,16.,11.)+vec3(2.28*t,0.,-t*4.3);
 float large=texture(eddy,q/48.).r-.5;
 float small=texture(eddy,(q*3.27+large+.8*t)/48.).r-.5;
 float fire=texture(eddy,(q*6.59+small)/48.).r-.5;
 float tumble=large+.57*small+.27*fire;
 float radius=.058+spread*(.014+.041*heat);
 vec2 center=vec2(.0,.032*z*z+.009*spread);
 center+=spread*vec2(.086*large,.091*tumble);
 float r=length(p.xy-center)/radius;
 float gas=clamp(.933-r*r-z*.916+spread*tumble*1.87,0.,1.);
 gas*=mix(1.,smoothstep(-.39,.28,fire+.96*small+.52*large),spread);
 float glow=exp(-r*r*1.37)*max(.0,.76-.89*z);
 vec3 tint=mix(vec3(.222,.227,.621),vec3(1.,.198,.014),smoothstep(-.01,.29,z));
 tint+=vec3(.25,.36,.28)*gas*gas;
 return (gas*tint+.038*vec3(1.,.22,.051)*glow)*smoothstep(-.069,-.014,z);
}

void main(){
 vec3 dir=normalize(ray);
 vec3 end=vec3(.252,.192,.282)*sign(dir)+vec3(0.,0.,.24);
 vec3 travel=(end-hit)/dir;
 float distance=min(travel.x,min(travel.y,travel.z));
 float stepLength=distance/21.;
 float jitter=fract(52.982*(fract(dot(gl_FragCoord.xy,vec2(.06711,.005837)))));
 vec3 q=hit+dir*stepLength*jitter;
 vec3 light=vec3(0.);
 for(int i=0;i<21;i++){
   light+=jet(q);
   q+=dir*stepLength;
 }
 vec3 radiance=light*(125.*stepLength*exhaust);
 float opacity=1.-exp(-.86*dot(radiance,vec3(.67,.33,.425)));
 gl_FragColor=vec4(radiance,opacity);
}
`;
export class Exhaust {
  constructor(stage, models, ground) {
    const source = new T.BoxGeometry(0.504, 0.384, 0.564);
    source.translate(0, 0, 0.24);
    const volume = stage.film.weather?.uniforms.fleck ?? unit(variation());
    this.lights = ground.uniforms.tailLight;
    this.meshes = models.map((model) => {
      const program = new T.ShaderMaterial({
        uniforms: { exhaust: model.uniforms.exhaust, phase: unit(0), eddy: volume },
        vertexShader,
        fragmentShader,
        depthWrite: false,
        transparent: true,
        blending: T.NormalBlending,
        premultipliedAlpha: true,
      });
      const jet = new T.Mesh(source, program);
      jet.visible = false;
      jet.name = 'Tailpipe';
      jet.position.set(JIG.exhaust[0], JIG.exhaust[2], -JIG.exhaust[1]);
      jet.layers.set(3);
      jet.renderOrder = 5;
      model.car.add(jet);
      return jet;
    });
  }
  place(i, model, c, n) {
    const jet = this.meshes[i];
    const power = c.ghost ? 0 : model.uniforms.exhaust.value;
    jet.visible = power > 0.051 && model.visibleDistance < 84;
    jet.material.uniforms.phase.value =
      (0.106 - c.engine.shifting) * 37 + i * 0.418 + c.engine.shiftNumber * 1.117;
    this.lights.value[n] = power;
  }
}
