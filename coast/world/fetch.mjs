// Fetch on the bay. The inflated cat, printed panels, bridle and toy
// share one draw. The same world pose is used for the mirrors and sun.
import { kiteField } from './fair.mjs';
import * as T from '../vendor/engine.mjs';
import { texture, unit } from '../view/stage.mjs';
import { lighting } from '../view/light.mjs';
import { eachView, shaderPair } from '../view/instances.mjs';
import { kitePattern, hems, tabs } from './aircells.mjs';
import { hitch, bollard, kiteAt, cord, tailDirection, ropeLength } from './windline.mjs';

const vertex = /*glsl*/ `
attribute vec4 grain;
attribute float part;
uniform vec4 breeze;
uniform mat4 hawser;
uniform mat4 toy[${tabs + 1}];
uniform vec3 sag;
uniform mat4 stream[${hems + 1}];
#ifndef SHADOW
varying vec3 wp,axis;
varying vec4 twill;
varying vec2 dye;
varying float id;
#endif
void main(){
 vec3 p=position,n=normal;
 #ifndef SHADOW
 dye=uv;
 id=part;
 twill=grain;
 #endif
 if(part<.5){
   // Pressure ripples travel aft. Use local coordinates, shared along
   // the print seams. The face and bridle tabs have a second layer.
   vec3 flow=vec3(2.187,.952,.733);
   vec3 crosswind=vec3(-.373,2.164,1.927);
   float pulse=dot(flow,p)-breeze.x*3.336+.517*(breeze.y-6.);
   float beat=dot(crosswind,p)-breeze.x*2.176;
   float a=.021*clamp(grain.w,0.,1.);
   p+=a*n*(sin(pulse)+.653*sin(beat)+.136*(breeze.w-25.));
   vec3 slope=a*(cos(pulse)*flow+.653*cos(beat)*crosswind);
   n=normalize(n-slope+n*dot(n,slope));
 }
 if(part>.5&&part<1.5){
    float s=clamp(p.x-19.,0.,${hems}.);
    int a=min(${hems - 1},int(s));
    mat4 spine=stream[a]*(1.-s+float(a))+stream[a+1]*(s-float(a));
    p=(spine*vec4(0.,p.yz,1.)).xyz;
    n=mat3(spine)*n;
 }
 if(part>1.5&&part<2.5){
   float u=p.x/${ropeLength}.;
   p=(hawser*vec4(p,1.)).xyz+4.*u*(1.-u)*sag;
   n=mat3(hawser)*n;
 }
 if(part>3.5&&part<4.5){
    float s=clamp(-p.y,0.,${tabs}.);
    int a=min(${tabs - 1},int(s));
    mat4 curve=toy[a]*(1.-s+float(a))+toy[a+1]*(s-float(a));
    p=(curve*vec4(p.x,s+p.y,p.z,1.)).xyz;
    n=mat3(curve)*n;
 }
 vec4 world=modelMatrix*vec4(p,1.);
 #ifndef SHADOW
 wp=world.xyz;axis=mat3(modelMatrix)*n;
 #endif
 gl_Position=projectionMatrix*viewMatrix*world;
}
`;
const fragment = /*glsl*/ `
#ifdef SHADOW
void main(){gl_FragColor=vec4(1.);}
#else
${lighting}
uniform sampler2D bolt;
varying vec3 wp,axis;
varying vec4 twill;
varying vec2 dye;
varying float id;
void main(){
 vec3 n=normalize(axis);
 vec3 v=normalize(cameraPosition-wp);
 vec2 st=twill.xy;
 vec2 w=fwidth(st);
 vec2 seam=abs(fract(st+.5)-.5);
 vec2 stitch=1.-smoothstep(vec2(.003)-w*.62,vec2(.005)+w*.62,seam);
 stitch*=1.-smoothstep(vec2(.017),vec2(.083),w);
 vec3 ink=texture2D(bolt,dye).rgb;
 if(id>.5&&id<1.5){
   float k=twill.y*.125;
   float turn=twill.x*1.256637;
   float x=k+.0067*sin(2.*turn-k*35.);
   float wv=clamp(fwidth(x),.001,.056);
   // More dark than light towards the end. Keep the black tip.
   float r=(x-.112)*7.64+.463*x*x;
   float f=abs(fract(r+.5)-.5);
   float t=1.-smoothstep(.171+.223*k-wv*3.,.171+.223*k+wv*3.,f);
   float d=max(t,smoothstep(.903-wv,.919+wv,k));
   ink=mix(ink,mix(vec3(.382,.254,.141),vec3(.163,.105,.072),k),d);
 }
 vec2 rip=st*31.;
 vec2 grid=1.-smoothstep(vec2(.043),vec2(.095),abs(fract(rip+.5)-.5));
 grid*=1.-smoothstep(vec2(.095),vec2(.47),31.*w);
 float warp=twill.w*max(stitch.x,stitch.y);
 float weave=max(grid.x,grid.y)*twill.w;
 vec3 pigment=pow(ink,vec3(2.2))*(1.-.284*warp-.067*weave-.084*shower);
 float nl=dot(sun,n),nv=abs(dot(n,v));
 float shade=visibility(wp,n);
 float ao=twill.z;
 vec3 light=ambient(n)*ao;
 vec3 band=sunColor*shade*(.108+.738*max(0.,nl));
 vec3 wrap=sunColor*(.087+.307*max(0.,-nl))*mix(.63,1.,shade)*ao;
 vec3 c=pigment*(light+band+wrap);
 c+=ggx(vec3(.029+.013*weave),.589-.154*shower+.039*warp,n,v)*sunColor*max(0.,nl)*shade;
 c+=.066*pow5(1.-nv)*ambient(vec3(0.,1.,0.));
 gl_FragColor=vec4(atmosphere(c,wp),0.);
}
#endif
`;

export function placeKite(matrix, state, centre) {
  const { sin, cos } = Math;
  const a = state.yaw,
    b = state.pitch,
    c = state.roll;
  const x = cos(a),
    z = sin(a),
    f = cos(b),
    s = sin(b),
    r = cos(c),
    l = sin(c);
  matrix.set(
    x * f,
    x * s * r - z * l,
    -z * r - x * s * l,
    0,
    -s,
    f * r,
    -f * l,
    0,
    z * f,
    z * s * r + x * l,
    x * r - z * s * l,
    0,
    0,
    0,
    0,
    1,
  );
  const m = matrix.elements;
  for (let i = 0; i < 3; i++) m[12 + i] = centre.getComponent(i) - hitch[0] * m[i] - hitch[1] * m[4 + i];
  return matrix;
}
const tangent = new T.Vector3(),
  up = new T.Vector3(),
  right = new T.Vector3(),
  origin = new T.Vector3();
const former = new T.Vector3(),
  bend = new T.Quaternion();
export function wave(t, speed, frames) {
  origin.set(19, 0.61, 0);
  for (let i = 0; i <= hems; i++) {
    if (i) origin.addScaledVector(tailDirection((i - 0.5) / hems, t, speed, tangent), 1);
    tailDirection(i / hems, t, speed, tangent);
    // Parallel-transport the seam. A basis rebuilt against world
    // up would turn the last ring inside out as the hook passes vertical.
    if (i === 0) right.set(-tangent.z, 0, tangent.x).normalize();
    else right.applyQuaternion(bend.setFromUnitVectors(former, tangent));
    former.copy(tangent);
    up.crossVectors(right, tangent);
    frames[i].makeBasis(tangent, up, right).setPosition(origin);
  }
}

export function flutter(t, state, frames) {
  origin.set(...hitch);
  const angle = state.yaw - state.heading;
  for (let i = 0; i <= tabs; i++) {
    const u = i / tabs;
    const g = t - (u * 8.6) / state.speed;
    const drift = -angle + 0.473 * Math.sin(3.412 * g + 0.351) + 0.255 * Math.sin(5.56 * g);
    const lift =
      0.814 - 0.072 * (state.speed - 6.3) + 0.481 * (1 - u) ** 3 + (0.183 + 0.22 * u) * Math.sin(4.137 * g);
    tangent.set(Math.cos(lift) * Math.cos(drift), -Math.sin(lift), Math.cos(lift) * Math.sin(drift));
    if (i) origin.addScaledVector(tangent, 0.545);
    right.set(-Math.sin(drift), 0, Math.cos(drift));
    right.applyAxisAngle(tangent, 0.288 * Math.sin(g * 5.41) + 0.172 * Math.cos(g * 8.22));
    tangent.negate();
    up.crossVectors(tangent, right);
    frames[i].makeBasis(up, tangent, right).setPosition(origin);
  }
}

export function fly(stage, post, bolt) {
  const toy = unit(Array.from({ length: tabs + 1 }, () => new T.Matrix4()));
  const hawser = unit(new T.Matrix4()),
    sag = unit(new T.Vector3());
  const inverse = new T.Matrix4(),
    base = new T.Vector3(...hitch);
  const axis = new T.Vector3(),
    tangent = new T.Vector3(),
    cross = new T.Vector3();
  const stream = unit(Array.from({ length: hems + 1 }, () => new T.Matrix4()));
  const breeze = unit(new T.Vector4());
  const { material, shadow } = shaderPair({
    uniforms: { ...stage.uniforms, bolt: unit(bolt), breeze, stream, hawser, sag, toy },
    vertexShader: vertex,
    fragmentShader: fragment,
    side: T.DoubleSide,
  });
  const geometry = kitePattern(),
    mesh = new T.Mesh(geometry, material);
  mesh.name = 'Fetch · Presidio';
  mesh.matrixAutoUpdate = false;
  mesh.layers.set(2);
  mesh.layers.enable(5);
  mesh.frustumCulled = false;
  const bounds = new T.Sphere(new T.Vector3(), 60);
  (stage.shadowPrograms ??= new Map()).set(shadow, mesh);
  const state = {},
    pivot = new T.Vector3();
  stage.scene.add(mesh);
  stage.prepare.push((dt, time) => {
    const t = time - 10;
    kiteAt(t, state);
    cord(pivot, post, state, 1);
    placeKite(mesh.matrix, state, pivot);
    mesh.matrixWorldNeedsUpdate = true;
    inverse.copy(mesh.matrix).invert();
    axis.subVectors(post, pivot).normalize();
    cross.set(-axis.z, 0, axis.x).normalize();
    tangent.crossVectors(cross, axis);
    sag.value.copy(tangent).transformDirection(inverse).multiplyScalar(-state.sag);
    hawser.value.makeBasis(axis.multiplyScalar(state.chord / ropeLength), tangent, cross);
    hawser.value.premultiply(inverse).setPosition(base);
    wave(t, state.speed, stream.value);
    flutter(t, state, toy.value);
    breeze.value.set(t, state.speed, state.roll, state.pressure);
    bounds.center.set(-4, -5, 0).applyMatrix4(mesh.matrix);
  });
  eachView(stage, (view) => {
    const d = stage.origin.distanceTo(bounds.center);
    mesh.visible = !view.wide && d < 1550 && view.volume.intersectsSphere(bounds);
    if (!mesh.visible) return;
    mesh.material = view.light ? shadow : material;
    const k =
      view.probe || view.mirror || view.light || view.bay
        ? 2
        : d < 218 * view.detail
          ? 0
          : d < 560 * view.detail
            ? 1
            : 2;
    geometry.setDrawRange(...geometry.userData.ranges[k]);
  });
  return { mesh, pivot, post, bounds, state };
}

export const loadCloth = (compact) => texture('kite.webp', false, 4, compact);
export function kite(stage, land, ink) {
  const [x, z] = bollard;
  const post = new T.Vector3(x, land.at(x, z) + 1.098, z);
  const main = fly(stage, post, ink);
  main.fair = kiteField(stage, land, post);
  return main;
}
