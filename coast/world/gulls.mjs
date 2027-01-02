import * as T from '../vendor/engine.mjs';
import { G, TAU, clamp, smooth, randomStream } from '../core/math.mjs';
import { roosts } from '../core/roosts.mjs';
import { cap, boundary } from './kerbside.mjs';
import { eachView, Stream, shaderPair } from '../view/instances.mjs';
import { lighting } from '../view/light.mjs';
import { plumage } from './plumage.mjs';

// Camber in gliding flight is steered by flexing the elbows. On each
// recovery stroke the primaries lag the inner panel and sweep back.
// At launch the outer wing uncovers the white band on the secondaries.
const vertex = /*glsl*/ `
attribute vec3 folded;
attribute vec4 plume;
attribute vec4 place;
attribute vec4 axes;
attribute vec4 cycle;
attribute vec4 joints;
attribute vec4 posture;
varying vec3 wp;
centroid varying vec3 albedo;
varying vec3 norm;
varying float flight;
mat2 rot(float angle){
 float c=cos(angle),s=sin(angle);
 return mat2(c,s,-s,c);
}
vec3 wing(vec3 p){
 float side=sign(p.z);
 float span=abs(p.z)-.043;
 float arm=min(span,.149);
 float fore=clamp(span-.149,0.,.157);
 float hand=max(0.,span-.306);
 float third=hand/.371;
 float fold=cycle.x;
 float upstroke=cycle.y;
 vec2 inner=rot(joints.x)*vec2(arm,0.);
 vec2 mid=rot(joints.y)*vec2(fore,0.);
 vec2 tip=rot(joints.z-.078*third)*vec2(hand,0.);
 float slip=upstroke*third*third;
 vec2 fan=rot(-.58*slip)*vec2(tip.x,p.x);
 vec2 wrist=vec2(inner.x+mid.x+fan.x,inner.y+mid.y+tip.y);
 float twist=(upstroke*.77+cycle.z*.28)*smoothstep(.14,.506,span);
 float chord=p.x-.082+.079*third;
 vec2 blade=rot(twist)*vec2(chord,p.y-.034);
 vec3 point=vec3(fan.y+blade.x-chord,.034+wrist.y+blade.y,side*(.043+wrist.x));
 return mix(folded,point,fold);
}
void main(){
 vec3 p=position;
 float part=plume.w,open=cycle.x,lift=cycle.w;
 vec3 n=normal;
 flight=0.;
 if(part>4.5){
   p=wing(p);
   flight=1.+open;
 }else if(part>3.5){
   p.z*=mix(1.239,.651,lift)+.16*cycle.y;
   p.xy=rot(joints.w)*(p.xy-vec2(-.111,.013))+vec2(-.111,.013);
   n.xy=rot(joints.w)*n.xy;
 }else if(part>2.5){
   // Pin the toes to the ledge through the crouch. They swing back
   // as the body clears the ledge and point aft in cruising flight.
   float knee=1.-smoothstep(-.126,-.054,p.y);
   float toe=1.-smoothstep(-.196,-.178,p.y);
   vec2 foot=p.xy;
   foot.x-=.46*posture.y*sin(3.14*knee);
   foot.y+=posture.y*knee;
   mat2 perch=rot((posture.x-axes.z)*knee);
   foot=perch*foot;
   vec2 stored=vec2(-.016,-.046)+rot(-1.94)*(p.xy-vec2(-.016,-.046));
   stored=mix(stored,vec2(-.17-p.x*.814,-.012+abs(p.y+.202)),toe);
   p.xy=mix(foot,stored,lift);
   n.xy=mix(perch*n.xy,rot(-1.94)*n.xy,lift);
   p.z*=1.-.387*lift;
 }else if(part>.5){
   float rest=1.-lift;
   vec3 pivot=vec3(.191,.074,0.);
   mat2 tilt=rot(-.048-.027*open-.52*axes.z);
   mat2 turn=rot(axes.w);
   vec3 shoulder=vec3(-.061,.034,0.)*rest;
   if(part>1.5){
     vec3 arm=p-pivot;
     arm.xy=tilt*arm.xy;n.xy=tilt*n.xy;
     arm.xz=turn*arm.xz;n.xz=turn*n.xz;
     p=pivot+arm+shoulder;
   }else{
     // Change from the forward-reaching neck to a folded S. Reorient
     // each cross section normal to its own centreline under the skull.
     float m=clamp((p.x-.085)/.108,0.,1.);
     float cy=.021+.053*m,rx=p.y-cy;
     vec2 center=vec2(p.x,cy)+shoulder.xy*m;
     mat2 turnUp=rot(rest*smoothstep(.0,.34,m)*1.289);
     p.xy=center+turnUp*vec2(0.,rx);
     n.xy=turnUp*n.xy;
   }
 }
 mat2 bank=rot(axes.y),pitch=rot(axes.z),yaw=rot(axes.x);
 p.zy=bank*p.zy;n.zy=bank*n.zy;
 p.xy=pitch*p.xy;n.xy=pitch*n.xy;
 p.xz=yaw*p.xz;n.xz=yaw*n.xz;
 wp=p*place.w+place.xyz;
 norm=n;
 albedo=plume.rgb*plume.rgb;
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`;
const fragment = /*glsl*/ `
#ifndef SHADOW
${lighting}
varying vec3 wp;
centroid varying vec3 albedo;
varying vec3 norm;
varying float flight;
#endif
void main(){
 #ifndef SHADOW
 vec3 dp=cross(dFdx(wp),dFdy(wp));
 vec3 n=normalize(flight>.51&&dot(dp,dp)>1.e-20?dp:norm);
 // Tiny feather triangles need a covered sample for transmission.
 vec3 base=clamp(albedo,0.,1.);
 float lit=visibility(wp,n);
 float transmission=0.;
 if(flight>.51){
   if(!gl_FrontFacing)base=mix(base,vec3(.734,.741,.702),smoothstep(.013,.088,base.r)*smoothstep(1.37,1.78,flight));
   transmission=max(0.,-dot(n,sun))*.258;
 }
 vec3 c=diffuse(base,.96,n,lit)+sunColor*lit*(.017+transmission)*sqrt(base);
 gl_FragColor=vec4(atmosphere(c,wp),0.);
 #else
 gl_FragColor=vec4(1.);
 #endif
}`;

// The two groups are anchored to the very same rail profile as the
// collider. The first few metres are nearly parallel to the road, then a
// coordinated bank takes them out to sea. The trajectory is evaluated
// from the takeoff timestamp so reversing a replay is exact.
export function ledges(road) {
  const rng = randomStream(771961);
  return roosts.flatMap((stations, group) =>
    stations.map((s, j) => {
      const profile = boundary(s, -1);
      const { x, y, z, az, bank: grade } = cap(road, s, -1, profile.timber ? 0.084 : 0.217);
      const scale = 0.896 + rng() * 0.092;
      return {
        group,
        s,
        home: [x, y + 0.205 * scale, z],
        az,
        grade,
        scale,
        wait: 0.18 + 0.046 * (stations.length - j) + 0.081 * rng(),
        phase: TAU * rng(),
        rate: 3.119 + 0.324 * rng(),
        radius: 29.5 + 2.82 * j + 1.47 * rng(),
        cruise: 10.67 + j * 0.373 + rng() * 0.27,
        clearance: 2.23 + 0.425 * j + 0.45 * rng(),
        veer: 0.053 + 0.092 * rng(),
        turn: 1.027 + 0.1 * rng() - 0.026 * j,
      };
    }),
  );
}
function stroke(p, t, power, wave, gust) {
  const lift = Math.cos(wave);
  p.upstroke = power * Math.max(0, -Math.sin(wave));
  p.press = power * Math.sin(wave);
  const b = power * (0.144 + 0.714 * lift);
  p.upper = 0.092 + gust * 0.122 + b;
  p.forearm = 0.14 + gust * 0.136 + power * (0.099 + 0.788 * Math.cos(wave - 0.099));
  p.hand = -0.254 - 0.185 * gust + power * (0.232 + 1.046 * Math.cos(wave - 0.544));
  p.fan =
    0.018 +
    0.107 * (1 - p.lift) +
    0.074 * power * Math.cos(wave - 0.36) +
    0.018 * Math.sin(1.48 * t + p.phase);
}
export function departure(p, t, start = Infinity) {
  const { home, wait, phase, cruise, veer, radius, az } = p;
  const age = t - start - wait;
  if (age > 88) return false;
  const u = Math.max(0, age);
  const crouch = smooth(-0.176, -0.064, age) * (1 - smooth(-0.064, 0.0, age));
  const open = (p.open = smooth(-0.134, 0.04, age));
  p.lift = smooth(0.061, 0.72, u);
  p.look =
    (0.684 * Math.sin(t * 1.59 + phase) * Math.cos(t * 0.453 + phase) + 0.362 * Math.cos(3.33 * t + phase)) *
      (1 - smooth(-0.24, 0.03, age)) +
    0.039 * Math.sin(t * 2.74);
  const v0 = 2.265,
    waitForSpeed = 0.798;
  const v = cruise - (cruise - v0) * Math.exp(-u / waitForSpeed);
  const d = cruise * u - (cruise - v0) * waitForSpeed * (1 - Math.exp(-u / waitForSpeed));
  const a = Math.min(d / radius, p.turn);
  const end = Math.max(0, d - radius * p.turn);
  const along = radius * Math.sin(a) + end * Math.cos(a);
  const aside = radius * (1 - Math.cos(a)) + end * Math.sin(a);
  const heading = az - veer;
  p.x = home[0] + along * Math.cos(heading) + aside * Math.sin(heading);
  p.z = home[2] + along * Math.sin(heading) - aside * Math.cos(heading);
  const climb = p.clearance * (1 - Math.exp((-u * 4.07) / p.clearance));
  const crest = 0.69 * Math.sin(phase + u * 0.81) + 1.28 * Math.sin(u * 0.53);
  const cruiseHeight = smooth(0.72, 5.28, u);
  const launch = 1 - smooth(1.33, 2.86, u);
  const power = launch + (1 - launch) * smooth(0.736, 0.961, Math.sin(1.757 * u + phase)) * 0.744;
  const wave = TAU * (p.rate * u + 0.34 * (1 - Math.exp(-u * 1.98)));
  p.crouch = 0.042 * crouch;
  p.y =
    home[1] -
    p.crouch * p.scale +
    climb +
    cruiseHeight * (2.01 + crest) +
    power * 0.014 * Math.sin(wave) * p.lift;
  p.yaw = az - veer * open - a;
  p.bank =
    Math.atan2(v * v, G * radius) * smooth(0.013, 0.669, u) * smooth(-4, 6, radius * p.turn - d) +
    open * 0.031 * Math.sin(phase + t * 1.532);
  p.pitch =
    0.113 * (1 - open) -
    0.23 * crouch +
    open * (0.024 + 0.342 * Math.exp(-u * 1.552) + 0.034 * power * Math.sin(wave));
  stroke(p, t, power, wave, 0.16 + 0.124 * Math.sin(t * 2.35 + phase));
  return true;
}

function writePose(b, p) {
  const i = 4 * b.count++;
  b.place[i] = p.x;
  b.place[i + 1] = p.y;
  b.place[i + 2] = p.z;
  b.place[i + 3] = p.scale;
  b.axes[i] = p.yaw;
  b.axes[i + 1] = p.bank;
  b.axes[i + 2] = p.pitch;
  b.axes[i + 3] = p.look;
  b.cycle[i] = p.open;
  b.cycle[i + 1] = p.upstroke;
  b.cycle[i + 2] = p.press;
  b.cycle[i + 3] = p.lift;
  b.joints[i] = p.upper;
  b.joints[i + 1] = p.forearm;
  b.joints[i + 2] = p.hand;
  b.joints[i + 3] = p.fan;
  b.posture[i] = p.grade;
  b.posture[i + 1] = p.crouch;
}
// Orbits in rising air. The centre drifts with the breeze. Each bird
// has a separate radius and component of its airspeed into the wind.
const thermals = [
  // centre x,z, lower height, inner radius, direction, time, radial bearings
  [1276, -87, 23.6, 21, -1, 13, [1.484, 1.662, 1.99, 2.316, 3.227, 0.734]],
  [808, 517, 40.3, 20, 1, 35, [3.991, 5.263, 5.4, 5.768, 6.06, 2.38, 1.21]],
  [-253, 521, 72.7, 19, -1, 61, [0.076, 2.091, 2.517]],
  [-231, 102, 52.3, 32, 1, 79, [0.01, 0.117, 0.358, 0.498, 3.36]],
  [556, -72, 58.7, 29, -1, 103, [2.159, 1.776, 0.197, 0.069]],
];
export function watch() {
  const rng = randomStream(363270);
  return thermals.flatMap(([cx, cz, base, radius, sign, epoch, offset], site) =>
    offset.map((a, j) => {
      const r = radius + 4.254 * j;
      return {
        cx,
        cz,
        r,
        base: base + 1.57 * j,
        site,
        epoch,
        spin: ((10.48 + 0.91 * rng()) * sign) / r,
        offset: a,
        scale: 0.86 + 0.138 * rng(),
        rate: 2.984 + 0.308 * rng(),
        phase: rng() * TAU,
        grade: 0,
        crouch: 0,
        open: 1,
        lift: 1,
      };
    }),
  );
}
export function glide(p, t) {
  const { cx, cz, r, base, site, phase, offset, spin, epoch } = p;
  const b = t - epoch;
  const drift = 0.12 * b + site;
  const q = b * spin + offset;
  const angle = q + 0.198 * Math.sign(spin) * Math.cos(q - 0.28);
  const speed = spin * (1 - 0.198 * Math.sign(spin) * Math.sin(q - 0.28));
  const x = Math.cos(angle),
    z = Math.sin(angle);
  const pulse = 0.637 * b + phase;
  p.x = cx + r * x + 8 * Math.sin(drift);
  p.z = cz + r * z + 4 * Math.cos(drift);
  p.y = base + 2.32 * Math.sin(pulse) + 1.34 * x;
  const up = 2.32 * 0.637 * Math.cos(pulse) - 1.34 * z * speed;
  // In the frame of the air. Ornithological scale and posture only,
  // the lift is a prescribed curve on the gust, not a fluid solve.
  const vx = -r * z * speed + 0.96 * Math.cos(drift) - 2.66;
  const vz = r * x * speed - 0.48 * Math.sin(drift) - 0.764;
  const v = Math.hypot(vx, vz);
  p.yaw = Math.atan2(vz, vx);
  p.look = -0.137 * Math.sign(spin) + 0.086 * Math.cos(2.45 * t + phase);
  p.pitch = 0.026 + Math.atan2(up, v);
  p.bank = -Math.atan2(v * speed, G) + 0.035 * Math.cos(pulse * 3.42);
  const flutter = smooth(0.703, 0.943, Math.cos(pulse + 0.613)) * 0.682;
  stroke(p, t, flutter, p.rate * TAU * t + phase, 0.344 + 0.27 * Math.sin(pulse * 2.946));
  return true;
}
export class WesternGulls {
  constructor(stage, road) {
    this.flock = [...ledges(road), ...watch()];
    this.starts = [];
    this.time = 0;
    const { material, shadow } = shaderPair({
      uniforms: stage.uniforms,
      vertexShader: vertex,
      fragmentShader: fragment,
      side: T.DoubleSide,
    });
    this.meshes = [0, 1, 2].map(
      (level) =>
        new Stream(stage, 'Western gulls', plumage(level), material, shadow, this.flock.length, [
          'place',
          'axes',
          'cycle',
          'joints',
          'posture',
        ]),
    );
    stage.prepare.push(() => {
      for (const p of this.flock)
        p.live = p.site == null ? departure(p, this.time, this.starts[p.group]) : glide(p, this.time);
    });
    eachView(stage, (v) => this.draw(v));
  }
  draw(view) {
    const k = view.detail * clamp(0.39 / Math.tan((view.camera.fov * Math.PI) / 360), 0.72, 6.5);
    const high = view.main ? 12.33 * k : 0;
    const med = view.main ? 45.21 * k : view.near ? 24 : 0;
    const far = view.main ? 448 : view.near ? 93 : view.mirror ? 261 : view.bay ? 357 : 0;
    if (far)
      for (const p of this.flock) {
        if (!p.live || !view.sees(p.x, p.y, p.z, 0.83)) continue;
        const d = Math.hypot(p.x - view.position.x, p.y - view.position.y, p.z - view.position.z);
        if (d >= far) continue;
        writePose(this.meshes[d < high ? 0 : d < med ? 1 : 2], p);
      }
    for (const m of this.meshes) m.flush(view.light);
  }
}
