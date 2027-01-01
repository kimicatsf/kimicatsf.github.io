import { clamp } from '../core/math.mjs';
import { FRONT, REAR } from '../core/formula.mjs';

// Offset the visible tread by a fraction of a centimetre longitudinally,
// more laterally. These approximate casing stiffnesses affect appearance
// only. The brush deflection and force budget are solved in core/tire.
export function loadPatch(planes, shifts, c, w, i) {
  const a = w.ground;
  const n = i * 4;
  const nx = a.nx,
    ny = a.ny,
    nz = a.nz;
  const up = c.U.x * nx + c.U.y * ny + c.U.z * nz;
  // Same support construction as the unsprung mass integrator. Distances
  // are local to the hub, avoiding large world-coordinate dot products.
  const spec = i < 2 ? FRONT : REAR;
  const radius = w.radius ?? spec.roll;
  const outer = w.freeRadius ?? spec.free;
  const height = radius * up + (w.hub.y - radius * c.U.y - a.h) * ny;
  planes[n] = nx;
  planes[n + 1] = ny;
  planes[n + 2] = nz;
  planes[n + 3] = clamp(height, outer - 0.054, outer + 0.2);
  const lateral = clamp(w.fy / 228000, -0.025, 0.025);
  const longitudinal = clamp(w.fx / 594000, -0.011, 0.011);
  const cos = Math.cos(w.steer),
    sin = Math.sin(w.steer);
  const f = longitudinal * cos - lateral * sin,
    r = lateral * cos + longitudinal * sin;
  shifts[n] = f * c.F.x + r * c.R.x;
  shifts[n + 1] = f * c.F.y + r * c.R.y;
  shifts[n + 2] = f * c.F.z + r * c.R.z;
  shifts[n + 3] = clamp(outer - height, 0, 0.034);
}

export const casing = /*glsl*/ `
uniform mat4 patches;
uniform mat4 flex;
uniform vec4 wheels;
uniform vec4 padTrack;
uniform vec4 rotor;
uniform vec4 treadGrit;
varying vec3 hubState;

// All parts of an upright share the hub as their local origin. The
// chassis, crew and glazing use the ordinary rigid transform.
int hubIndex(){
  vec2 d=modelMatrix[3].xz-wheels.xy;
  vec2 f=wheels.zw;
  float fore=dot(f,d);
  float side=dot(vec2(-f.y,f.x),d);
  if(abs(fore)<.98||abs(side)<.45||abs(fore)>1.81||abs(side)>1.1)return -1;
  return (fore>0.?0:2)+(side>0.?1:0);
}
void casingAt(inout vec3 p,inout vec3 n){
  int wheel=hubIndex();
  hubState=vec3(0.);
  if(wheel<0) return;
  hubState=vec3(padTrack[wheel],rotor[wheel],treadGrit[wheel]);
  float radius=length(position.yz);
  if(radius<.183)return;
  float treadR=wheel<2?${FRONT.free}:${REAR.free};
  vec4 ground=patches[wheel];
  vec4 shift=flex[wheel];
  if(shift.w<=.00001)return;
  float gap=dot(p-modelMatrix[3].xyz,ground.xyz)+ground.w;
  if(gap>.206)return;
  vec3 axle=modelMatrix[0].xyz;
  float softness=smoothstep(.184,treadR-.016,radius);
  float wall=softness*(1.-smoothstep(treadR-.038,treadR-.002,radius));
  float squash=1.-smoothstep(-.012,.203,gap);
  float shoulder=wall*shift.w*sign(position.x)*.83;
  vec3 push=(shift.xyz*softness+axle*shoulder)*squash;
  float delta=dot(push,ground.xyz);
  p+=push-ground.xyz*(delta+min(0.,gap+.0013));
  float t=1.-smoothstep(-.003,.011,gap);
  float tread=clamp(dot(n,-ground.xyz),0.,1.);
  n=mix(n,-ground.xyz,t*tread);
}
`;
