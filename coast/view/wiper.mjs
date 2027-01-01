import * as T from '../vendor/engine.mjs';
import { clamp, mix } from '../core/math.mjs';
import { PARK, TRAVEL, PIVOT, actuation, SECTORS } from '../core/windscreen.mjs';
import { lighting } from './light.mjs';
import { V, unit } from './stage.mjs';

// The exporter preserves one rectangular parameter grid on the front
// pane, even when the triangles and vertices have been reordered. Each
// row narrows toward the roof. The blade travels in metres across this
// surface, not at constant texture radius.
export class Windscreen {
  constructor(g) {
    const { position, normal, uv } = g.attributes;
    const groups = new Map();
    for (let i = 0; i < uv.count; i++) {
      const v = uv.getY(i);
      if (uv.getX(i) < 0.005) continue;
      if (!groups.has(v)) groups.set(v, []);
      groups.get(v).push({ p: V().fromBufferAttribute(position, i), n: V().fromBufferAttribute(normal, i) });
    }
    const keys = [...groups.keys()].sort((a, b) => a - b);
    this.grid = keys.map((k) => groups.get(k).sort((a, b) => a.p.x - b.p.x));
    this.origin = keys[0];
    this.scale = (keys.length - 1) / (keys.at(-1) - this.origin);
    this.last = this.grid[0].length - 1;
    this.p = V();
    this.n = V();
    this.x = V();
    this.y = V();
    this.a = V();
    this.b = V();
  }
  sample(x, v) {
    const { p, n, grid, last, x: X, y: Y } = this;
    const row = clamp((v - this.origin) * this.scale, 0, grid.length - 1);
    const j = Math.min(row | 0, grid.length - 2),
      t = row - j;
    const lower = grid[j],
      upper = grid[j + 1];
    const width = mix(lower[last].p.x, upper[last].p.x, t);
    const col = clamp((0.5 + (0.5 * x) / width) * last, 0, last);
    const i = Math.min(col | 0, last - 1);
    const a = lower[i],
      b = lower[i + 1],
      c = upper[i + 1],
      d = upper[i];
    // Solve for x at fixed row across a slightly trapezoidal patch.
    X.subVectors(b.p, a.p).lerp(Y.subVectors(c.p, d.p), t);
    const r = clamp((x - mix(a.p.x, d.p.x, t)) / X.x, 0, 1);
    p.copy(a.p).lerp(b.p, r).lerp(Y.copy(d.p).lerp(c.p, r), t);
    n.copy(a.n).lerp(b.n, r).lerp(Y.copy(d.n).lerp(c.n, r), t).normalize();
    X.addScaledVector(n, -X.dot(n)).normalize();
    Y.crossVectors(X, n);
  }
  frame(radius, offset, cs, sn) {
    this.sample(
      PIVOT.x + radius * cs - offset * sn,
      PIVOT.bottom + (PIVOT.y + radius * sn + offset * cs) / PIVOT.height,
    );
    this.a.copy(this.x).multiplyScalar(cs).addScaledVector(this.y, sn);
    this.b.crossVectors(this.a, this.n);
    return this;
  }
}

export class Blade {
  constructor(wiper, glass) {
    this.screen = new Windscreen(glass);
    // Never deform the source mesh. A replay can be open with a second
    // instance of the same car paused on the other side of the stroke.
    const geo = (this.geometry = wiper.clone());
    const { position: p, normal: packed, uv } = geo.attributes;
    const n = new T.Float32BufferAttribute(3 * p.count, 3);
    geo.setAttribute('normal', n);
    p.setUsage(T.DynamicDrawUsage);
    n.setUsage(T.DynamicDrawUsage);
    const rest = (this.rest = new Float32Array(6 * uv.count));
    const q = V();
    for (let i = 0; i < uv.count; i++) {
      const f = this.screen.frame(uv.getX(i) - 0.1, uv.getY(i) - 0.1, Math.cos(PARK), Math.sin(PARK));
      const j = i * 6;
      rest[j] = q.fromBufferAttribute(p, i).sub(f.p).dot(f.n);
      rest[j + 4] = q.dot(f.a);
      rest[j + 5] = q.dot(f.b);
      q.fromBufferAttribute(packed, i).normalize();
      n.setXYZ(i, q.x, q.y, q.z);
      rest[j + 1] = q.dot(f.a);
      rest[j + 2] = q.dot(f.b);
      rest[j + 3] = q.dot(f.n);
    }
    this.q = q;
    this.theta = PARK;
  }
  move(theta) {
    if (this.theta === theta) return;
    this.theta = theta;
    const { position: p, normal: n, uv } = this.geometry.attributes;
    const { q, rest } = this;
    const cs = Math.cos(theta),
      sn = Math.sin(theta);
    for (let i = 0; i < uv.count; i++) {
      const f = this.screen.frame(uv.getX(i) - 0.1, uv.getY(i) - 0.1, cs, sn);
      const j = i * 6;
      q.copy(f.p)
        .addScaledVector(f.n, rest[j])
        .addScaledVector(f.a, rest[j + 4])
        .addScaledVector(f.b, rest[j + 5]);
      p.setXYZ(i, q.x, q.y, q.z);
      q.copy(f.a)
        .multiplyScalar(rest[j + 1])
        .addScaledVector(f.b, rest[j + 2])
        .addScaledVector(f.n, rest[j + 3]);
      n.setXYZ(i, q.x, q.y, q.z);
    }
    n.needsUpdate = p.needsUpdate = true;
  }
}

const vertex = /* glsl */ `
varying vec3 world;
varying vec3 axis;
varying vec2 polar;
varying vec2 chart;
varying vec3 dashRay;
void main() {
  world=(modelMatrix*vec4(position,1.)).xyz;
  axis=mat3(modelMatrix)*normal;
  vec3 ray=transpose(mat3(modelMatrix))*(world-cameraPosition);
  vec3 reflected=reflect(ray,normalize(normal));
  // Project a soft reflection of the instrument hood back to the driver.
  dashRay=vec3(position.xz*reflected.y+reflected.xz*(.9755-position.y),reflected.y);
  chart=uv;
  polar=vec2(position.x-(${PIVOT.x}),(uv.y-${PIVOT.bottom})*${PIVOT.height}-${PIVOT.y});
  gl_Position=projectionMatrix*(modelViewMatrix*vec4(position,1.));
}
`;
const fragment = /* glsl */ `
${lighting}
varying vec3 world;
varying vec3 axis;
varying vec2 polar;
varying vec2 chart;
varying vec3 dashRay;
uniform sampler2D grainMap;
uniform vec4 residue; // unwiped old and new dust, washed field, fringe, phase
uniform vec4 stroke;  // angle, water front, previous load, time since last wash


// Droplet birth times are indexed by collected rain, not wall time.
// Compare that time against the actual last crossing at this angle.
// A drop outside the swept area survives another trip of the blade.
uniform vec4 deposition;
uniform vec4 clearTime[${SECTORS / 4}];
#ifdef REFRACTION
uniform sampler2D background;
uniform sampler2D depthField;
uniform vec2 unitPixel;
#endif
float pass(float angle){
  float x=clamp((angle-${PARK})/${TRAVEL},0.,1.)*${SECTORS - 1}.;
  int a=int(floor(x)),b=min(a+1,${SECTORS - 1});
  float t0=clearTime[a/4][a%4],t1=clearTime[b/4][b%4];
  return mix(t0,t1,fract(x));
}
vec4 globe(vec2 at,float time,float available,float aa,float flow){
  vec2 cell=floor(at);
  vec3 noise=fract(cell.xyx*vec3(.09115,.03792,.14721));
  noise+=dot(noise,noise.yzx+18.161);
  vec3 seed=fract((noise.xxy+noise.yzz)*noise.zyx);
  float period=1.21+seed.y*1.476;
  float cycle=time/period+seed.x;
  float age=fract(cycle);
  float born=age*period;
  float exist=smoothstep(0.,.029,available-born);
  float t=floor(cycle);
  float size=fract(seed.z+fract(t*.37453));
  vec2 center=.238+.524*fract(seed.zy+vec2(.48367,.22137)*t);
  float radius=.059+.128*size*size;
  vec2 local=fract(at)-center;
  // Pin the smallest beads. Larger drops run up a sloped windshield
  // at speed or slide toward the cowl when the car comes to a stop.
  float mobile=smoothstep(.36,.99,size);
  float run=mobile*age*age*(flow*1.63-.688);
  local.y-=run*.224;
  local.x+=run*(seed.x-.5)*.146;
  local.y*=1.-.285*abs(run);
  float d=length(local);
  float edge=min(.193,aa);
  float cover=exist*(1.-smoothstep(radius-edge,radius+edge,d))*min(1.,radius/max(.01,aa));
  cover*=smoothstep(0.,.021,age)*(1.-smoothstep(.659,1.,age));
  return vec4(local/(radius+edge*.384),cover,radius);
}
vec4 rainGlass(vec2 polar,float aa,float arc,float theta,float phase,vec3 sunlit){
  float total=deposition.x;
  float flow=deposition.y;
  float water=max(0.,total-arc*pass(theta));
  vec4 a=globe(polar*27.4,total,water,aa*27.4,flow);
  vec4 b=globe(polar*56.72+vec2(7.39,4.28),total,water,aa*56.72,flow);
  vec4 c=globe(polar*135.344,total,water,aa*135.344,flow);
  vec4 drop=a.z>b.z?a:b;
  if(c.z>drop.z)drop=c;
  float visible=drop.z;
  // Meniscus on the leading side of the blade. Fine channels left by
  // the rubber decay in the short time after each pass.
  float ahead=phase<.527?1.:-1.;
  float slope=(theta-stroke.x)*length(polar)*ahead;
  float front=arc*step(0.,slope)*(1.-smoothstep(.003,.013,slope))*(1.-step(.999,phase));
  float rings=texture2D(grainMap,vec2(length(polar)*2.2,theta*.041)).g;
  float traces=arc*(1.-smoothstep(.0,.384,water))*(.003+.15*abs(rings-.61));
  vec2 n=drop.xy;
  float rim=smoothstep(.48,1.,length(n));
  vec2 shift=n*(.0176+.22*drop.w)*(1.+rim*.68);
  float point=sat(1.-length((n-vec2(-.239,-.482))*3.21));
  float gleam=.015+.228*rim+.317*point+.138*max(0.,-n.y);
  vec3 light=vec3(.161,.188,.24)+skyFill*.41+sunlit*.334;
  float veil=traces+.104*front+deposition.z*.057*smoothstep(.012,.823,water);
  vec3 air=(veil+gleam*visible)*light;
  #ifdef REFRACTION
    float opacity=visible*(.714+.158*rim);
    if(opacity>.002){
       vec2 st=gl_FragCoord.xy*unitPixel;
       vec2 offset=shift*vec2(-unitPixel.x/unitPixel.y,1.);
       vec3 bent=textureLod(background,st+offset,0.).rgb;
       vec3 penumbra=textureLod(background,st+offset*.547,0.).rgb;
       air+=min(vec3(3.),mix(bent,penumbra,.268))*(1.-.615*rim)*opacity;
    }
  #else
    float opacity=visible*(.193+.182*rim);
  #endif
  return vec4(air,min(.951,opacity+veil));
}

float drops(vec2 p,float load,float aa,out vec2 shape) {
  vec2 cell=floor(p);
  float size=noise12(cell+vec2(21.04,2.051));
  vec2 local=fract(p)-.5+.528*(vec2(noise12(cell),noise12(cell+vec2(4.27,7.98)))-.5);
  float r=.038+.095*size*size;
  shape=local/(r+aa);
  float level=smoothstep(0.,.1,load-noise12(cell+vec2(.352,13.682)));
  return level*(1.-smoothstep(r-aa,r+aa,length(local)))*min(1.,r/max(aa,.01));
}

void main() {
  #ifdef REFRACTION
    float z=texelFetch(depthField,ivec2(gl_FragCoord.xy),0).r;
    if(gl_FragCoord.z>z+.000000178+.51*fwidth(gl_FragCoord.z))discard;
  #endif
  if(chart.x<.004)discard;
  // A graduated ceramic frit under the screen seal.
  float border=min(.4655-abs(chart.x-.5),.67*(.454-abs(chart.y-.499)));
  float fade=1.-smoothstep(.0035,.016,border);
  vec2 row=vec2(chart.x*246.,chart.y*167.);
  float scale=clamp(fwidth(row.y)*.42,.063,.39);
  float spacing=length(fract(row)-.5);
  float dots=1.-smoothstep(fade*.431-scale,fade*.431+scale,spacing);
  float frit=mix(1.,fade*dots,smoothstep(.0012,.0027,border));

  float r=length(polar);
  float theta=atan(polar.y,polar.x);
  float aa=clamp(length(fwidth(polar))*.43,.00042,.0045);
  float gap=min(theta-${PARK},${PARK + TRAVEL}-theta)*r;
  float edge=min(gap,min(r-.078,.628-r));
  float arc=smoothstep(-aa*1.6,aa*1.7,edge);
  float crossed=smoothstep(-aa,aa,(stroke.x-theta)*r);
  float activeWash=1.-step(1.,residue.w);
  float outbound=1.-step(.524,residue.w);
  float swept=mix(1.,crossed,outbound)*activeWash;
  float dust=mix(residue.z,mix(residue.x,residue.y,swept),arc);
  float mist=outbound*activeWash*(1.-crossed)*arc*smoothstep(-.026,.033,(stroke.y-theta)*r);
  float damp=arc*smoothstep(0.,.069,stroke.w)*(1.-smoothstep(.95,2.1,stroke.w))*mix(1.,swept,activeWash);
  damp*=1.-.84*(1.-crossed)*(1.-outbound)*activeWash;
  mist*=1.-shower;
  damp*=1.-shower;
  float old=stroke.z*smoothstep(0.,.22,stroke.w);

  // Two spatial scales of fines and an arc-shaped lip of dirt. Keep
  // individual flecks attached to the physical glass under head motion.
  vec2 tex=texture2D(grainMap,polar*.813).rg;
  vec2 fines=texture2D(grainMap,polar*2.54).rg;
  float lip=old*(1.-smoothstep(.001,.011,abs(edge+.003)))*(1.-arc);
  vec2 d;
  float sand=drops(polar*82.,dust*.41,aa*82.,d);
  float clod=drops(polar*25.,dust*.173,aa*25.,d);
  vec2 bead;
  float water=drops(polar*113.,mist+damp*.17,aa*113.,bead);
  vec2 streak=vec2(r*1.366,theta*.042);
  float rings=texture2D(grainMap,streak).g;
  float glisten=max(0.,rings-.605)*arc;
  float coverage=clamp(.06+.18*(tex.g-.597)+.095*(fines.g-.594),.024,.142);
  float grit=dust*coverage+lip*(.027+.238*fines.g)+.23*sand+.184*clod;
  grit+=glisten*(old*.061+mist*.23+damp*.26);

  vec3 n=normalize(axis);
  vec3 dir=normalize(world-cameraPosition);
  float daylight=visibility(world,n);
  float glare=pow(max(0.,dot(dir,sun)),26.)*daylight;
  vec3 dry=vec3(.131,.086,.047)+daylight*vec3(.185,.108,.054);
  vec2 top=abs(dashRay.xy/min(-.01,dashRay.z)-vec2(-.327,-.417));
  float hood=1.-smoothstep(-.008,.011,max(top.x-.201,top.y-.091));
  float fresnel=.013+.085*pow5(1.-sat(dot(dir,n)));
  vec3 interior=vec3(.024,.023,.023)+hood*vec3(.129,.099,.072)*daylight;
  float film=water*.28+mist*.044;
  vec3 col=fresnel*interior+dry*grit+film*vec3(.18,.214,.236);
  col+=vec3(1.,.693,.365)*glare*(.035+grit*.72+.415*film+glisten*(.11+.46*damp));
  col+=vec3(.83,.922,1.)*water*(.26+.41*daylight)*sat(.5-.44*bead.x+.65*bead.y);
  float alpha=min(.625,fresnel+grit+film);
  if(shower>.5&&deposition.x>0.){
    vec4 glass=rainGlass(polar,aa,arc,theta,residue.w,sunColor*daylight);
    col=glass.rgb+(1.-glass.a)*col;
    alpha+=glass.a*(1.-alpha);
  }
  gl_FragColor=mix(vec4(col,alpha),vec4(.003,.004,.005,1.),frit);
}
`;

export class Washer {
  constructor(stage, model) {
    const { Wiper: w, Glass: g } = model.nodes;
    this.blade = new Blade(w.geometry, g.geometry);
    w.geometry = this.blade.geometry;
    w.frustumCulled = false;
    const uniforms = {
      ...stage.uniforms,
      grainMap: unit(stage.maps.wear),
      residue: unit(new T.Vector4()),
      stroke: unit(new T.Vector4()),
      deposition: unit(new T.Vector4()),
      clearTime: unit(new Float32Array(SECTORS)),
      background: unit(stage.film.frame.texture),
      depthField: unit(stage.film.frame.depthTexture),
      unitPixel: unit(new T.Vector2()),
    };
    const material = new T.ShaderMaterial({
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      side: T.BackSide,
      uniforms,
      vertexShader: vertex,
      fragmentShader: fragment,
    });
    const pane = (this.pane = new T.Mesh(g.geometry, material));
    pane.layers.set(4);
    pane.renderOrder = 9;
    pane.visible = false;
    model.car.add(pane);
    this.stage = stage;
    this.scene = new T.Scene();
    const late = new T.ShaderMaterial({
      defines: { REFRACTION: 1 },
      uniforms,
      vertexShader: vertex,
      fragmentShader: fragment,
      side: T.BackSide,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      blendSrcAlpha: T.ZeroFactor,
      blendDstAlpha: T.OneFactor,
    });
    this.lens = new T.Mesh(g.geometry, late);
    this.lens.frustumCulled = false;
    this.lens.matrixAutoUpdate = false;
    this.scene.add(this.lens);
    stage.film.glass = this;
  }
  update(p, cockpit, reduced = false) {
    const phase = p && !reduced ? p.phase : 1;
    const theta = actuation(phase);
    this.blade.move(theta);
    const { indirect } = this.stage.film;
    const visible = cockpit && !reduced && !!p;
    this.lens.visible = !!(visible && p.wipe && indirect.enabled && indirect.uniforms.intensity.value > 0);
    this.pane.visible = visible && !this.lens.visible;
    if (!visible) return;
    const u = this.pane.material.uniforms;
    const front = actuation(Math.min(0.524, phase + 0.084));
    u.residue.value.set(p.grime, p.clean, p.edge, phase);
    u.stroke.value.set(theta, front, p.previous, p.since);
    u.deposition.value.set(p.total || 0, p.flow || 0, p.mist || 0, p.rain || 0);
    if (p.wipe) u.clearTime.value.set(p.wipe);
  }
  draw(cam, target) {
    if (!this.lens.visible) return;
    const { renderer, film } = this.stage;
    if (target === film.frame) return;
    this.lens.matrix.copy(this.pane.parent.matrixWorld);
    this.lens.matrixWorldNeedsUpdate = true;
    this.lens.material.uniforms.unitPixel.value.set(1 / target.width, 1 / target.height);
    const clear = renderer.autoClear;
    renderer.autoClear = false;
    film.temporal.offset(cam);
    renderer.setRenderTarget(target);
    renderer.render(this.scene, cam);
    film.temporal.restore(cam);
    renderer.autoClear = clear;
  }
  dispose() {
    if (this.stage.film.glass === this) this.stage.film.glass = null;
    this.lens.material.dispose();
    this.pane.removeFromParent();
    this.pane.material.dispose();
    this.blade.geometry.dispose();
  }
}
