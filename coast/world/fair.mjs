// Six deltas, one per finish. The big soft kite makes seven.
// Solved in world space before rendering so a rewind, photo or any
// of the three views of the bay finds each line in the same place.
import * as T from '../vendor/engine.mjs';
import { FINISHES } from '../core/club.mjs';
import { onshore } from '../core/aero.mjs';
import { unit } from '../view/stage.mjs';
import { eachView, shaderPair } from '../view/instances.mjs';
import { lighting } from '../view/light.mjs';

const { cos, sin, hypot, atan2 } = Math;
// Easting, northing in course axes, line (m), wing span (m), paint.
export const flights = [
  [535, -73, 50, 6.98, 3],
  [580, -69, 59, 7.874, 1],
  [624, -80, 51, 7.06, 4],
  [666, -65, 68, 8.326, 2],
  [721, 6, 62, 8.605, 5],
  [784, 9, 42, 6.177, 0],
];
const count = flights.length;
const flow = {};
const nose = new T.Vector3(),
  normal = new T.Vector3(),
  port = new T.Vector3();
export function delta(index, post, t, pose, belly) {
  const [a, b, len, span] = flights[index];
  let u = 0,
    v = 0;
  for (let j = 0; j < 6; j++) {
    onshore(a + 0.46 * len, b + 0.135 * len, t - 0.426 * j, 1.1, flow);
    u += flow.x;
    v += flow.z;
  }
  const speed = hypot(u, v) / 6;
  const p = index * 2.39996;
  const swing = 0.107 * sin(0.916 * t + p) + 0.067 * sin(0.321 * t + 2.1 * p);
  const heading = atan2(v, u) + swing;
  const climb = 1.005 + (speed - 6.12) * 0.035 + 0.08 * cos(0.563 * t - p) - 3.15 * swing * swing;
  const sag = (0.00194 * len * len) / (speed * span);
  const chord = len - (8 * sag * sag) / (3 * len);
  const x = cos(heading),
    z = sin(heading);
  const dx = cos(climb),
    dy = sin(climb);
  // Save the vector from the tight chord to the line at midspan.
  belly.set(x * dy * sag, -dx * sag, z * dy * sag);
  const pitch = climb - 0.148 + 0.06 * sin(t * 1.245 + p);
  const roll = 2.617 * swing + 0.136 * cos(1.927 * t + p);
  const yaw = heading - 0.47 * swing;
  const c = cos(yaw),
    s = sin(yaw);
  normal.set(c * cos(pitch), sin(pitch), s * cos(pitch));
  port.set(-s, 0, c).applyAxisAngle(normal, roll);
  nose.crossVectors(port, normal);
  pose.makeBasis(normal.multiplyScalar(span), nose.multiplyScalar(span), port.multiplyScalar(span));
  return pose.setPosition(post.x + x * dx * chord, post.y + dy * chord, post.z + z * dx * chord);
}

// Each mirrored half develops from a point on the nose. The leading
// edge lies along a spar, the foot has a shallow scallop and a length
// of contrasting fabric returns underneath to form a triangular keel.
function wing(side, u, v) {
  const arch = u * (1 - u),
    bias = 0.041 * u + 0.013 * sin(Math.PI * u);
  return [
    0.109 + v * (bias + 0.168 * arch),
    0.244 - v * (0.46 + 0.086 * u - 0.054 * arch),
    0.5 * u * v * side,
  ];
}

class Sailcloth {
  positions = [];
  tint = [];
  kind = [];
  faces = [];
  point(p, ink, type = 0, s = 0, edge = 0) {
    this.positions.push(...p);
    this.tint.push(ink.r, ink.g, ink.b);
    this.kind.push(this.id, type, s, edge);
    return this.positions.length / 3 - 1;
  }
  quad(a, b, c, d) {
    this.faces.push(a, b, c, a, c, d);
  }
  // A sleeved spar, cord or the head of a driven post.
  rod(a, b, r, ink, type = 0, segments = 5) {
    const d = new T.Vector3().subVectors(b, a).normalize();
    const x = new T.Vector3(...(Math.abs(d.y) < 0.84 ? [0, 1, 0] : [0, 0, 1])).cross(d).normalize();
    const y = new T.Vector3().crossVectors(x, d);
    const k = this.positions.length / 3;
    const w = new T.Vector3();
    for (let i = 0; i < segments; i++) {
      const angle = (i * 2 * Math.PI) / segments;
      w.copy(x)
        .multiplyScalar(cos(angle) * r)
        .addScaledVector(y, sin(angle) * r);
      for (const p of [a, b]) this.point([p.x + w.x, p.y + w.y, p.z + w.z], ink, type);
      const j = 2 * ((i + 1) % segments) + k;
      this.quad(k + 2 * i, k + 2 * i + 1, j + 1, j);
      if (i > 0 && i + 1 < segments) this.faces.push(k, k + 2 * i, j, k + 1, j + 1, k + 2 * i + 1);
    }
  }
  wing(id) {
    this.id = id;
    const inks = FINISHES[flights[id][4]].palette.map((x) => new T.Color(parseInt(x, 16)));
    const [paint, dark, light, accent] = inks;
    const v = (p) => new T.Vector3(...p);
    const tip = v(wing(1, 0, 0)),
      stern = v(wing(1, 0, 1));
    this.rod(tip, stern, 0.0033, dark);
    const cross = (side) => v(wing(side, 1, 0.614));
    this.rod(cross(-1), cross(1), 0.0031, dark);
    for (const hand of [-1, 1]) {
      const pennon = (u, t, ink) => this.point(wing(hand, u, t), ink, 0, u, t);
      const widths = [0, 0.126, 0.24, 0.32, 0.36, 0.473, 0.623, 0.747, 0.83, 0.965, 1];
      const ink = [dark, accent, light, dark, paint, paint, paint, light, paint, dark];
      for (let j = 0; j < ink.length; j++) {
        for (const [l, r, tone] of [
          [0, 0.922, ink[j]],
          [0.922, 1, hand === 1 ? dark : accent],
        ]) {
          const a = widths[j],
            b = widths[j + 1];
          this.quad(pennon(a, l, tone), pennon(a, r, tone), pennon(b, r, tone), pennon(b, l, tone));
        }
      }
      const end = wing(hand, 1, 1);
      this.rod(tip, v(end), 0.0032, dark);
      // Two light streamers, one from each wing tip. A crease runs
      // along the middle of each, opening as it leaves the sleeve.
      for (let i = 0; i < 22; i++) {
        const tab = i < 2 || i === 18 ? light : i === 19 ? dark : hand < 0 ? accent : paint;
        for (const a of [-1, 0]) {
          const k = (u, w) => this.point(end, tab, 1, u / 22, w);
          this.quad(k(i, a), k(i + 1, a), k(i + 1, a + 1), k(i, a + 1));
        }
      }
    }
    const swivel = new T.Vector3(0, 0, 0);
    this.faces.push(
      this.point([0.109, 0.197, 0], light),
      this.point([0.109, -0.156, 0], light),
      this.point([0, 0, 0], light),
    );
    this.rod(swivel, v([0.109, 0.197, 0]), 0.004, dark);
    this.rod(swivel, v([0.109, -0.156, 0]), 0.004, accent);
  }
  tether(id) {
    this.id = id;
    const ink = new T.Color(0x926132);
    // Slim square section around the chord. The last ring is centred
    // on the swivel. Distant views omit the lines altogether.
    const p = (u, k) => this.point([cos(k * Math.PI * 0.5), 0, sin(k * Math.PI * 0.5)], ink, 2, u * 0.125);
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 4; j++) this.quad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1));
    }
  }
  tie(point, hero) {
    this.id = 0;
    const c = hero ? 1 : 0.713;
    const p = (x, y, z) => new T.Vector3(point.x + c * x, point.y + c * y, point.z + c * z);
    const pole = (a, b, r, tone, n = 10) => this.rod(p(0, a, 0), p(0, b, 0), c * r, new T.Color(tone), 3, n);
    pole(-2.16, -0.622, 0.328, 0xb8a288);
    pole(-0.622, -0.538, 0.277, 0x51352a);
    pole(-0.538, 0.077, 0.122, 0x56524d);
    pole(-0.364, -0.093, 0.139, 0xdba05b);
    pole(-0.063, 0.046, 0.207, 0x403533);
    pole(0.046, 0.089, 0.157, 0xffb04d);
    // Cross-bar and cleat holding the winding.
    const steel = new T.Color(0x5b5046);
    this.rod(p(0, -0.424, -0.342), p(0, -0.424, 0.342), c * 0.055, steel, 3);
    for (const sign of [-1, 1])
      this.rod(p(0, -0.05, sign * 0.142), p(0, 0.031, sign * 0.312), c * 0.041, steel, 3);
  }
  cut(posts, centre) {
    for (let i = 0; i < count; i++) this.wing(i);
    const wings = this.faces.length;
    for (let i = 0; i < count; i++) this.tether(i);
    const bridles = this.faces.length;
    this.tie(centre, true);
    for (const p of posts) this.tie(p, false);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('tint', new T.Float32BufferAttribute(this.tint, 3));
    g.setAttribute('sheet', new T.Float32BufferAttribute(this.kind, 4));
    g.setIndex(this.faces);
    g.userData.limits = [this.faces.length, bridles, wings];
    return g;
  }
}

const vertex = /*glsl*/ `
attribute vec4 sheet;
attribute vec3 tint;
uniform mat4 frames[${count}];
uniform vec3 posts[${count}],belly[${count}];
uniform float clockSeconds;
#ifndef SHADOW
varying vec3 wp,ink;
varying float metal;
#endif
void main(){
 int id=int(sheet.x);
 mat4 basis=frames[id];
 float s=sheet.z;
 vec3 p=(basis*vec4(position,1.)).xyz;
 if(sheet.y>.5&&sheet.y<1.5){
   float signZ=sign(position.z);
   float side=sheet.w;
   float phase=2.39996*sheet.x+.775*signZ;
   float len=length(basis[0].xyz);
   float time=clockSeconds-10.;
   float wave=12.95*s-4.916*time+phase;
   vec3 lift=vec3(0.,1.,0.);
   vec3 travel=normalize(vec3(basis[0].xyz)*vec3(1.,0.,1.));
   vec3 crosswind=vec3(-travel.z,0.,travel.x);
   float span=side*(.018+.019*s);
   float flap=.55*cos(wave-.274)*span;
   float crease=span*.32*side;
   float sideward=s*(.229*signZ+.166*sin(time*1.396+phase)+.068*sin(wave));
   p+=len*(travel*s*(1.369-.212*s+.041*cos(wave+1.42))+
      lift*(s*(-.367-.665*s+.096*sin(wave+1.417))+flap+crease)+
      crosswind*(sideward+span));
 }else if(sheet.y>1.5&&sheet.y<2.5){
   p=mix(posts[id],basis[3].xyz,s)+4.*s*(1.-s)*belly[id]+position*.019;
 }else if(sheet.y>2.5){
   p=position;
 }
 #ifndef SHADOW
 wp=p;ink=tint;
 metal=step(2.5,sheet.y);
 #endif
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
`;
const fragment = /*glsl*/ `
#ifdef SHADOW
void main(){gl_FragColor=vec4(1.);}
#else
${lighting}
varying vec3 wp,ink;
varying float metal;
void main(){
 vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));
 float nl=dot(n,sun);
 float vis=visibility(wp,n);
 vec3 c=ink*(ambient(n)+sunColor*vis*(.123+.767*max(nl,0.)+.364*max(-nl,0.)));
 if(metal>.5)c=groundLight(ink,.471,.714,n,normalize(cameraPosition-wp),vis);
 gl_FragColor=vec4(atmosphere(c,wp),0.);
}
#endif
`;

export function kiteField(stage, terrain, centre) {
  const posts = flights.map(([x, z]) => new T.Vector3(x, terrain.at(x, z) + 0.896, z));
  const frames = flights.map(() => new T.Matrix4());
  const belly = flights.map(() => new T.Vector3());
  const geometry = new Sailcloth().cut(posts, centre);
  const { material, shadow } = shaderPair({
    uniforms: { ...stage.uniforms, posts: unit(posts), frames: unit(frames), belly: unit(belly) },
    vertexShader: vertex,
    fragmentShader: fragment,
    side: T.DoubleSide,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.name = 'Seven over the Presidio';
  mesh.layers.set(2);
  mesh.layers.enable(5);
  mesh.frustumCulled = false;
  (stage.shadowPrograms ??= new Map()).set(shadow, mesh);
  const bounds = new T.Sphere(new T.Vector3(678, 47, -22), 187);
  stage.scene.add(mesh);
  let t = 0,
    ready = false;
  stage.prepare.push((dt, time) => {
    t = time - 10;
    ready = false;
  });
  eachView(stage, (view) => {
    const d = stage.origin.distanceTo(bounds.center);
    mesh.visible = !view.wide && d < 1420 && view.volume.intersectsSphere(bounds);
    if (!mesh.visible) return;
    if (!ready) {
      for (let i = 0; i < count; i++) delta(i, posts[i], t, frames[i], belly[i]);
      ready = true;
    }
    mesh.material = view.light ? shadow : material;
    const details = d - 100;
    const limit =
      view.light || view.probe || view.mirror || view.bay
        ? 2
        : details < 123 * view.detail
          ? 0
          : details < 328 * view.detail
            ? 1
            : 2;
    geometry.setDrawRange(0, geometry.userData.limits[limit]);
  });
  return { mesh, posts, frames, belly };
}
