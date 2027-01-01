import { smooth } from '../core/math.mjs';
import { Vector3, Quaternion, ShaderMaterial, Mesh, PlaneGeometry, DoubleSide } from '../vendor/engine.mjs';

// The reference point is the pinch between thumb and index on the left.
// In the model's local frame +Y is up and -Z is straight ahead.
export const pinch = new Vector3(-0.096, 0.039, -0.012);
const stud = new Vector3(-0.164, -0.011, -0.067);
const target = new Vector3(),
  start = new Vector3(),
  q = new Quaternion();
const rx = new Vector3(1, 0, 0);

export function pull({ nodes, uniforms }, phase) {
  const { Steering, Hands, Helmet } = nodes;
  const { grasp } = uniforms;
  Hands.position.copy(Steering.position);
  Hands.rotation.copy(Steering.rotation);
  Hands.userData.pull = 0;
  if (phase >= 1 || phase <= 0) return;
  const extend = smooth(0.086, 0.382, phase) * smooth(0.892, 0.507, phase);
  const release = smooth(0.0, 0.141, phase) * smooth(1, 0.834, phase);
  const letGo = smooth(0.056, 0.157, phase) * smooth(0.943, 0.82, phase);
  const pluck = smooth(0.411, 0.637, phase) * smooth(0.935, 0.728, phase);
  const graspPin = smooth(0.336, 0.413, phase) * smooth(0.728, 0.646, phase);
  grasp.value.x =
    release * smooth(0.455, 0.209, phase) * smooth(0.494, 0.272, phase) +
    release * smooth(0.664, 0.869, phase) -
    graspPin;
  Hands.userData.pull = extend;
  start.copy(pinch).applyQuaternion(Hands.quaternion).add(Hands.position);
  // Release the grip and draw back before reaching up through the gap
  // between the rim and the left tube of the halo.
  start.z += letGo * 0.087;
  start.y += letGo * 0.016;
  start.x -= release * 0.022;
  target.copy(stud).applyQuaternion(Helmet.quaternion).add(Helmet.position);
  target.x -= pluck * 0.048;
  target.y += 0.008 * pluck;
  target.z -= pluck * 0.098;
  start.lerp(target, extend);
  start.y += extend * (1 - extend) * 0.135;
  start.x -= extend * (1 - extend) * 0.037;
  q.setFromAxisAngle(rx, 1.53 - 0.51 * pluck);
  Hands.quaternion.slerp(q, extend);
  Hands.position.copy(pinch).applyQuaternion(Hands.quaternion).negate().add(start);
}

// Thin acetate shown on the outside of the helmet. It stays registered
// to the unpeeled arc. Freed film curves in the slipstream between the
// moving release point and the left thumb, then folds into the glove.
const peelVertex = /* glsl */ `
uniform float phase;
uniform mat4 lid;
uniform vec3 fingers;
varying vec3 wp;
varying vec2 sheet;

vec3 wrapAt(float s,float h){
  float a=(s-.5)*2.41;
  float height=.054-.019*a*a;
  float y=h*height-.009-.008*a*a;
  vec3 p=vec3(.156*sin(a),y,.009-.177*cos(a)+.27*y);
  return (lid*vec4(p,1.)).xyz;
}
void main(){
  float h=uv.y-.5;
  float sweep=smoothstep(.411,.676,phase);
  float fold=smoothstep(.658,.775,phase);
  float s=max(sweep,uv.x);
  vec3 at=wrapAt(s,h);
  if(uv.x<=sweep){
    float f=uv.x/max(.0001,sweep);
    vec3 grasp=fingers+vec3(.004,.018*h,0.);
    float a=(s-.5)*2.41;
    vec3 bow=mat3(lid)*vec3(.38*sin(a),.026*h,-.35-.052*cos(a));
    vec3 release=mix(at,grasp+vec3(-.041,h*.045,-.089),fold);
    at=mix(grasp,release,f);
    float bulge=4.*f*(1.-f);
    at+=bow*bulge*(.092+.171*sweep)*(1.-.9*fold);
    at.y+=sweep*bulge*(.021*h+.009*sin(14.*f-41.*phase));
    at.z+=h*bulge*sweep*.038;
  }
  wp=(modelMatrix*vec4(at,1.)).xyz;
  sheet=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(at,1.);
}
`;
const peelFragment = /* glsl */ `
uniform vec3 sun;
uniform vec3 sunColor;
uniform float phase;
varying vec3 wp;
varying vec2 sheet;
void main(){
  vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));
  vec3 v=normalize(cameraPosition-wp);
  float fresnel=pow(max(0.,1.-abs(dot(n,v))),3.);
  float rim=1.-smoothstep(.0,.039,min(sheet.y,1.-sheet.y));
  float tab=1.-smoothstep(.026,.063,sheet.x);
  float shine=pow(max(0.,dot(sun,reflect(-v,n))),55.);
  vec3 tint=mix(vec3(.52,.75,.89),vec3(.58,.83,.71),tab);
  float reveal=smoothstep(.36,.467,phase)*(1.-smoothstep(.696,.768,phase));
  float freeEdge=smoothstep(.411,.676,phase)-sheet.x;
  float lift=smoothstep(-.037,.065,freeEdge);
  float alpha=(.157+.375*fresnel+.195*rim+.25*tab)*reveal*(.206+.794*lift);
  gl_FragColor=vec4(tint*(.72+.26*sunColor)+2.*shine*sunColor,alpha);
}
`;

export class Strip {
  constructor(stage, model) {
    this.model = model;
    this.material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      uniforms: {
        sun: stage.uniforms.sun,
        sunColor: stage.uniforms.sunColor,
        lid: { value: model.nodes.Helmet.matrix },
        phase: { value: 0 },
        fingers: { value: new Vector3() },
      },
      vertexShader: peelVertex,
      fragmentShader: peelFragment,
    });
    this.material.forceSinglePass = true;
    this.mesh = new Mesh(new PlaneGeometry(1, 1, 48, 4), this.material);
    this.mesh.layers.set(3);
    this.mesh.renderOrder = 6;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    model.car.add(this.mesh);
  }
  update(phase) {
    this.mesh.visible = phase > 0.36 && phase < 0.768;
    if (!this.mesh.visible) return;
    const { Hands, Helmet } = this.model.nodes;
    Hands.updateMatrix();
    Helmet.updateMatrix();
    const u = this.material.uniforms;
    u.fingers.value.copy(pinch).applyMatrix4(Hands.matrix);
    u.phase.value = phase;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
