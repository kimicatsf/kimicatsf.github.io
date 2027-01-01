import * as T from '../vendor/engine.mjs';
import { V, unit } from '../view/stage.mjs';
import { passAt, PROPELLER_RPM } from '../core/airshow.mjs';

// Two-blade propeller at a long shutter angle. The mean occlusion
// falls with radius. Attenuate the first two harmonics so the blades
// don't appear to sweep backwards at 60 frames/s.
const vertex = /*glsl*/ `
varying vec2 plane;
void main(){
  plane=position.xy;
  gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(2.446,1.262*plane,1.);
}
`;
const fragment = /*glsl*/ `
varying vec2 plane;
uniform float phase;
uniform float propLight;
void main(){
  float q=length(plane);
  if(q<.106||q>=1.)discard;
  float a=atan(plane.y,plane.x)-phase;
  float width=.137+.049*smoothstep(.18,.51,q)-.091*smoothstep(.65,1.,q);
  float blur=width/(3.141593*q)*(.996+.148*cos(2.*a)-.053*cos(4.*a));
  vec3 tip=vec3(1.,.504,.06)*propLight;
  gl_FragColor=vec4(mix(vec3(.044,.051,.057)*propLight,tip,smoothstep(.90,.927,q)),blur);
}
`;
const f = V(),
  u = V(),
  r = V();
export function attitude(m, p) {
  f.set(p.vx, p.vy, p.vz).normalize();
  r.set(-p.vz, 0, p.vx).normalize().applyAxisAngle(f, -p.bank);
  u.crossVectors(r, f);
  f.applyAxisAngle(r, 0.042);
  u.crossVectors(r, f);
  return m.makeBasis(f, u, r).setPosition(p.x, p.y, p.z);
}
export function aircraft(city, geometry, { origin }) {
  const { stage } = city;
  geometry.translate(...origin.map((x) => -x));
  const plane = new T.Mesh(geometry, city.moving);
  const phase = unit(0),
    propLight = unit(1);
  const prop = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: { phase, propLight },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
    }),
  );
  prop.name = 'Radial · propeller';
  prop.geometry.boundingSphere = new T.Sphere(V(2.446, 0, 0), 1.27);
  prop.layers.set(1);
  plane.add(prop);
  const pose = {};
  stage.prepare.push(() => {
    const t = city.flight;
    plane.visible = t >= -19 && t < 59;
    if (!plane.visible) return;
    attitude(plane.matrix, passAt(t, pose));
    plane.matrixWorldNeedsUpdate = true;
    phase.value = (t * ((2 * Math.PI * PROPELLER_RPM) / 60)) % (2 * Math.PI);
    propLight.value = 0.85 - 0.65 * stage.uniforms.skyLight.value.y;
  });
  return plane;
}
