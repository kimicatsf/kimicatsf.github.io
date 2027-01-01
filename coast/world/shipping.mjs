import * as T from '../vendor/engine.mjs';
import { V, unit } from '../view/stage.mjs';
import { G } from '../core/math.mjs';
import { Passage, passages, seaLevel, wakeSlope } from './seaway.mjs';

const center = V(),
  ahead = V(),
  starboard = V(),
  up = V();
export const HULL = 40.2,
  DEMI = 4.17;
const DELTA = 36,
  SAMPLES = 7;

// Estimate heave and trim from a least-squares plane on 18 support
// points. The two narrow hulls can see different parts of the same swell.
// Averaging along the waterline suppresses short waves under a long hull.
export function floatVessel(matrix, q, t, speed, eye) {
  const { x, z, fx, fz, k } = q;
  const distance = Math.hypot(x - eye.x, z - eye.z);
  let height = 0,
    rise = 0,
    heel = 0,
    span = 0;
  for (let i = -4; i <= 4; i++) {
    const u = i * 4.28;
    const a = x + u * fx,
      b = z + u * fz;
    const left = seaLevel(a + DEMI * fz, b - DEMI * fx, t, distance);
    const right = seaLevel(a - DEMI * fz, b + DEMI * fx, t, distance);
    height += left + right;
    rise += (left + right) * u;
    span += 2 * u * u;
    heel += right - left;
  }
  // A small outward heel on a displacement vessel in a steady turn.
  const bank = (0.64 * heel) / (18 * DEMI) + (0.318 * speed * speed * k) / G;
  ahead.set(fx, rise / span + 0.0027, fz).normalize();
  starboard.set(-fz, bank, fx);
  up.crossVectors(starboard, ahead).normalize();
  starboard.crossVectors(ahead, up);
  return matrix.makeBasis(ahead, up, starboard).setPosition(x, height / 18, z);
}

function ferry(route) {
  return {
    route: new Passage(route),
    wake: new Float32Array(4 * SAMPLES),
    matrix: new T.Matrix4(),
    state: {},
    probe: {},
    distance: 0,
  };
}

const ships = new WeakMap();
export function ferries(stage) {
  if (ships.has(stage)) return ships.get(stage);
  const fleet = passages.map(ferry);
  const shape = new T.Vector2(...passages.map((p) => wakeSlope(p.speed, HULL)));
  const uniforms = { passageA: unit(fleet[0].wake), passageB: unit(fleet[1].wake), spread: unit(shape) };
  const update = (_, time) => {
    for (const ship of fleet) {
      const { route, state, matrix, wake, probe } = ship;
      route.at(time, 0, state);
      floatVessel(matrix, state, time, route.speed, stage.origin);
      ship.distance = center.setFromMatrixPosition(matrix).distanceTo(stage.origin);
      for (let i = 0; i < SAMPLES; i++) {
        const p = i ? route.at(time, i * DELTA, probe) : state;
        wake[4 * i] = p.x;
        wake[4 * i + 1] = p.z;
        wake[4 * i + 2] = p.fx;
        wake[4 * i + 3] = p.fz;
      }
    }
  };
  stage.prepare.push(update);
  update(0, 0);
  const crossing = { fleet, uniforms };
  ships.set(stage, crossing);
  return crossing;
}

export function vessel(stage, g, material, { origin, id, detail }) {
  const { fleet } = ferries(stage);
  g.translate(-origin[0], -origin[1], -origin[2]);
  const all = id == null ? fleet : [fleet[id]];
  const mesh = new T.InstancedMesh(g, material, all.length);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.boundingSphere = new T.Sphere();
  const limit = detail ? 546 : 3130;
  stage.prepare.push(() => {
    mesh.count = 0;
    for (const ship of all) {
      if (ship.distance > limit) continue;
      mesh.setMatrixAt(mesh.count++, ship.matrix);
    }
    mesh.visible = mesh.count > 0;
    if (mesh.visible) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  });
  return mesh;
}

// The water shader follows six 36 m chords through a ship's actual
// passage, not a triangle tied to the transom. In each interval recover
// the curve with endpoint tangents and measure the lateral coordinate.
export const whitewater = /*glsl*/ `
uniform vec4 passageA[7];
uniform vec4 passageB[7];
uniform vec2 spread;
void track(vec2 p,vec4 course[7],float slope,vec3 noise,inout vec2 water,inout vec3 trail){
  vec2 s=p-course[0].xy;
  if(dot(s,s)>60900.)return;
  float nearest=dot(s,s);
  int index=0;
  for(int i=1;i<7;i++){
    vec2 r=p-course[i].xy;
    float dd=dot(r,r);
    if(dd<nearest){nearest=dd;index=i;}
  }
  vec4 f=course[index];
  float proj=-dot(p-f.xy,f.zw);
  int first=clamp(index-(proj<0.?1:0),0,5);
  vec4 a=course[first],b=course[first+1];
  float q=clamp(float(index-first)+proj/36.,0.,1.);
  float m=1.-q;
  vec2 w=mix(a.xy,b.xy,q*q*(3.-2.*q))-36.*m*q*(m*a.zw-q*b.zw);
  vec2 forward=normalize(mix(a.zw,b.zw,q));
  vec2 aside=vec2(-forward.y,forward.x);
  float x=(float(first)+q)*36.-dot(p-w,forward);
  float y=dot(p-w,aside);
  float edge=abs(y);
  float bow=x+19.8,stern=x-18.;
  float outer=bow*slope;
  if(bow< -3. || x>215. || edge>outer+18.)return;
  float fade=1.-smoothstep(outer+7.,outer+17.99,edge);
  float wash=smoothstep(-1.2,4.,bow)*(1.-smoothstep(91.,215.,x))*fade;
  float swirl=noise.x*1.4+noise.y*.83+noise.z*.38;
  float lateral=edge-4.17;
  float across=lateral+swirl*(.75+smoothstep(4.,128.,x)*3.39);
  float f0=across-bow*slope;
  float f1=across-stern*slope;
  float arm=exp(-abs(f0)*.552);
  float secondary=exp(-abs(f1)*.5)*smoothstep(.2,12.,stern);
  float angle=dot(p-w,aside)<0.?-1.:1.;
  // Diverging fronts and a narrow curl shed from each of the twin bows.
  float phase=.568*x+.871*across+.68*noise.z;
  float ridges=(.46+.54*sin(phase))*(arm+secondary);
  float curl=exp(-abs(across-.14*bow)*1.127)*(1.-smoothstep(35.,84.,bow));
  float shoal=exp(-abs(across-.091*bow)*.739)*(1.-smoothstep(58.,162.,bow));
  float washWidth=.98+sqrt(max(0.,stern))*.344;
  float jets=(1.-smoothstep(.52*washWidth,washWidth*1.48,abs(across)))*
      smoothstep(-1.,6.,stern)*(1.-smoothstep(35.,217.,stern));
  float churn=wash*(.78*curl+.32*shoal+.92*jets);
  float peel=wash*(.52*max(0.,ridges)+.41*arm+.084*secondary);
  float spray=clamp(.85+noise.x*1.13+noise.z*1.16+noise.y*.83,.062,1.94);
  water+=aside*angle*wash*(.105*ridges-.061*(arm+secondary)+.068*curl)
     +noise.xy*churn*.31 + forward*(noise.z*churn*.34+.048*wash*ridges);
  float stain=smoothstep(-22.,-15.,x)*(1.-smoothstep(18.,26.,x))*(1.-smoothstep(4.,8.,edge));
  trail+=vec3(churn*spray+peel*spray*.53,churn+peel*.72,stain);
}
`;
