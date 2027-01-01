import * as T from '../vendor/engine.mjs';
import { smooth } from '../core/math.mjs';
import { unit } from '../view/stage.mjs';
import { lighting } from '../view/light.mjs';
import { PORTALS, RADIUS, RISE, SPRING, LIGHT_D, LIGHT_H, pitch, fluorescent, wash } from './underpass.mjs';

const vertex = /* glsl */ `
attribute vec4 lane;
attribute vec4 course;
varying vec3 wp;
varying vec3 norm;
varying vec4 local;
varying vec4 strip;
void main(){
 wp=position;
 norm=normal;
 local=lane;
 strip=course;
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}
`;
const fragment = /* glsl */ `
${lighting}
${fluorescent}
${wash}
varying vec3 wp;
varying vec3 norm;
varying vec4 local;
varying vec4 strip;
uniform sampler2D wear;
uniform highp sampler2DArray lining;
float slot(float x,float halfWidth,float aa){
  float m=abs(fract(x+.5)-.5);
  return min(1.,halfWidth/max(.00001,aa))*(1.-smoothstep(max(0.,halfWidth-aa),halfWidth+aa,m));
}
void main(){
 vec3 axis=normalize(strip.xyz);
 vec3 n=normalize(norm);
 vec3 v=normalize(cameraPosition-wp);
 float s=local.x,d=local.y,h=local.z,a=abs(d);
 float y=abs(local.w);
 float kind=strip.w;
 float margin=boreMargin(s);
 float inside=boreCover(s);
 vec2 p=vec2(s-2425.,y);
 vec2 fw=max(vec2(.00001),fwidth(p)*.53);
 float r=.64;
 float metal=0.;
 float ao=1.;
 vec3 base=vec3(.264,.227,.186);
 vec3 glow=vec3(.0);
 float damp=1.-smoothstep(.14,1.041,h);
 vec2 ageing=texture2D(wear,p*vec2(.111,.184)).rg-vec2(.735,.645);
 vec2 fine=texture2D(wear,p*vec2(1.31,.088)).rg-vec2(.735,.645);
 float leak=ageing.r+fine.r*.493+ageing.g*.629;
 vec3 tangent=normalize(cross(axis,n));
 vec3 nm=n;
 if(kind<.5){
  float vertical=1.-smoothstep(3.61,3.64,h);
  float width=.368, height=.187;
  vec2 uv=vec2(p.x/width,p.y/height);
  vec2 cell=floor(uv);
  float edge=max(slot(uv.x,.009,fw.x/width),slot(uv.y,.016,fw.y/height));
  float panel=slot(p.x/3.8,.0036,fw.x/3.8);
  float stain=leak+.042*noise12(cell);
  float dirt=.11+.45*damp+.28*smoothstep(2.13,3.59,h)*vertical;
  float row=smoothstep(1.67,1.71,h)*(1.-smoothstep(2.021,2.077,h));
  float stripe=(1.-smoothstep(.042,.072,abs(h-2.213)));
  vec3 tile=mix(vec3(.586,.555,.481),vec3(.042,.207,.161),sat(row+stripe));
  vec3 ceiling=vec3(.374,.401,.421);
  base=mix(ceiling,tile,vertical);
  base*=clamp(1.07-dirt-.44*edge-.42*panel+.92*stain,.131,1.49);
  float darkRib=slot(p.x/19.,.0042,fw.x/19.);
  base*=1.-.49*darkRib;
  float roundness=sin(fract(uv.x)*6.28318);
  float aa=1.-smoothstep(.12,.57,max(fw.x/width,fw.y/height));
  nm=normalize(n+axis*(.023*aa*roundness+.033*fine.g)+tangent*(.018*aa*sin(uv.y*6.28318)+.07*ageing.g));
  r=clamp(.377+.184*edge+.516*stain+.166*damp,.18,.83);
  ao=.54+.37*smoothstep(.04,1.63,h);
  float shadow=1.-smoothstep(.18,1.74,distance(vec2(a,h),fluorescentCentre));
  ao*=1.-.34*shadow;
 }else if(kind<1.5){
   vec3 concrete=texture(lining,vec3(p*.462,0.)).rgb;
   float l=dot(concrete,vec3(.299,.587,.114));
   float panel=slot(p.x/3.8,.002,fw.x/3.8);
   base=vec3(.184,.166,.146)*max(.18,1.+1.38*(l-.5)+.84*leak-.46*panel);
   nm=normalize(n+axis*(concrete.r-l)+tangent*(concrete.b-l));
   ao=.6+.17*smoothstep(.41,2.,${RADIUS}-a);
   r=.76;
 }else if(kind<2.5){
   metal=.62;
   base=vec3(.199,.221,.214)*(.89+leak);
   r=.376;
 }else if(kind<3.5){
   float k=(s-2425.)/fixturePitch;
   float link=slot(k,.012,fw.x/fixturePitch);
   base=vec3(.046,.058,.064)*(1.+leak);
   ao=.61;
   metal=.42;
   r=.384;
   base=mix(base,vec3(.325),link);
 }else if(kind<4.5){
   float row=min(slot(p.y*4.,.07,fw.y*4.),.633);
   float f=fluorescentLid(s,fw.x);
   base=vec3(.151,.162,.167);
   glow=fluorescentColor(d)*f*(1.-.433*row)*9.61;
 }else{
   base=vec3(.353,.043,.023)*(.78+.31*leak);
   r=.421; metal=.18;
 }
 vec3 c=vec3(0.);
 if(inside<.998)c=groundLight(base,r,ao,nm,v,visibility(wp,n));
 if(inside>.001){
   vec3 inner=coverLight(base*(1.-.63*metal),r,mix(vec3(.037),base,metal),ao,nm,v,local.xyz,axis,wp);
   if(kind<2.5)inner+=movingLights(wp,nm)*base*ao;
   // Diffuse fill on the glazed vault immediately above the lamps.
   float range=distance(vec2(a,h),fluorescentCentre);
   float bounce=.22/(.59+range*range*.27);
   inner+=base*ao*fluorescentColor(d)*bounce;
   c=mix(c,inner,inside);
 }
 vec3 air=atmosphere(c+glow,wp);
 gl_FragColor=vec4(mix(air,c+glow,inside*.713),0.);
}
`;

// Each adjacent pair of profile points generates a band. Keep the
// lighting frame in track coordinates at every bend and grade change.
export function vaultProfile() {
  const runs = [];
  for (const side of [-1, 1]) {
    function band(kind, a, b, n, m = n) {
      runs.push({
        kind,
        a: [a[0] * side, a[1], side * (a[2] ?? a[1])],
        b: [b[0] * side, b[1], side * (b[2] ?? b[1])],
        n: [n[0] * side, n[1]],
        m: [m[0] * side, m[1]],
      });
    }
    const inward = [-1, 0],
      up = [0, 1];
    band(1, [9.04, -0.61], [9.04, 0.128], inward);
    band(1, [9.04, 0.128, 9.04], [RADIUS, 0.128, RADIUS], up);
    band(0, [RADIUS, -0.86], [RADIUS, SPRING], inward);
    const count = 24;
    let last = [RADIUS, SPRING, SPRING],
      slope = inward;
    for (let j = 1; j <= count; j++) {
      const a = (j * Math.PI * 0.5) / count,
        c = Math.cos(a),
        s = Math.sin(a);
      const d = RADIUS * c,
        h = SPRING + RISE * s;
      const p = [d, h, last[2] + Math.hypot(d - last[0], h - last[1])];
      const l = Math.hypot(c / RADIUS, s / RISE);
      const n = [-c / (RADIUS * l), -s / (RISE * l)];
      band(0, last, p, slope, n);
      last = p;
      slope = n;
    }
    function duct(kind, d, h, r, depth, angle) {
      const c = Math.cos(angle),
        s = Math.sin(angle);
      const at = (u, v) => [d + c * u + s * v, h - s * u + c * v, u + 0.5];
      const low = [-s, -c];
      band(kind, at(-r, 0), at(r, 0), low);
      band(kind, at(-r, 0), at(-r, depth), [-c, s]);
      band(kind, at(r, 0), at(r, depth), [c, -s]);
      band(kind, at(-r, depth), at(r, depth), [s, c]);
    }
    duct(3, LIGHT_D, LIGHT_H, 0.416, 0.286, 0.674);
    const dx = Math.cos(0.674),
      dy = -Math.sin(0.674);
    for (const shift of [-0.181, 0.181]) {
      const p = (t) => [
        LIGHT_D + dx * (t + shift) + 0.065 * dy,
        LIGHT_H + dy * (t + shift) - 0.065 * dx,
        t + 0.238,
      ];
      band(4, p(-0.142), p(0.142), [dy, -dx]);
      band(2, p(0.143), [p(0.143)[0] - 0.065 * dy, p(0.143)[1] + 0.065 * dx, 0.421], [dx, dy]);
      band(2, p(-0.143), [p(-0.143)[0] - 0.065 * dy, p(-0.143)[1] + 0.065 * dx, 0.06], [-dx, -dy]);
    }
    duct(3, 11.029, 3.502, 0.146, 0.117, 0.012);
    duct(3, 10.921, 4.023, 0.198, 0.174, 0.094);
    function pipe(kind, d, h, r) {
      for (let i = 0; i < 8; i++) {
        const u = (i * Math.PI) / 4,
          v = ((i + 1) * Math.PI) / 4;
        const a = (t) => [Math.cos(t), Math.sin(t)];
        const p = (t) => [d + r * Math.cos(t), h + r * Math.sin(t), t * r];
        band(kind, p(u), p(v), a(u), a(v));
      }
    }
    pipe(side === -1 ? 5 : 2, 11.018, 2.956, 0.087);
    pipe(2, 10.943, 3.747, 0.064);
  }
  return runs;
}

export function tunnel(stage, road, maps) {
  const material = new T.ShaderMaterial({
    uniforms: { ...stage.uniforms, wear: unit(stage.maps.wear), lining: unit(maps.tiles) },
    vertexShader: vertex,
    fragmentShader: fragment,
    side: T.DoubleSide,
  });
  const root = new T.Group();
  root.name = 'Oscar Tunnel';
  const runs = vaultProfile();
  const [start, end] = PORTALS;
  const n = Math.round((end - start) / pitch) * 4;
  const pos = [],
    norm = [],
    local = [],
    course = [],
    ix = [];
  for (let i = 0; i <= n; i++) {
    const s = start + ((end - start) * i) / n;
    const f = road.frame(s);
    const sideX = -f.fz,
      sideZ = f.fx;
    const k = pos.length / 3;
    for (const b of runs) {
      for (let j = 0; j < 2; j++) {
        let [d, h, y] = j === 0 ? b.a : b.b;
        if (b.kind === 1) {
          const sign = Math.sign(d);
          const curb = sign * (sign < 0 ? f.left : f.right);
          if (Math.abs(d) < RADIUS - 0.1) d = curb + sign * 0.221;
          h += f.bank * curb;
          if (Math.abs(y) > 4) y = d;
        }
        const [a, u] = j === 0 ? b.n : b.m;
        pos.push(f.x + sideX * d, f.y + h, f.z + sideZ * d);
        const dy = f.dy / (1 - d * f.k);
        norm.push(a * sideX - u * dy * f.fx, u, a * sideZ - u * dy * f.fz);
        local.push(s, d, h, y);
        course.push(f.fx, dy, f.fz, b.kind);
      }
    }
    if (i) {
      for (let j = 0; j < runs.length; j++) {
        const a = k + j * 2,
          b = a - runs.length * 2;
        ix.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setIndex(ix);
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(norm, 3));
  g.setAttribute('lane', new T.Float32BufferAttribute(local, 4));
  g.setAttribute('course', new T.Float32BufferAttribute(course, 4));
  g.computeBoundingSphere();
  const mesh = new T.Mesh(g, material);
  root.add(mesh);
  stage.scene.add(root);
  // Mild exposure adaptation, limited in range and disabled above
  // the roof. Camera cuts set it directly for deterministic seeking.
  let value = 0;
  const hint = {};
  stage.prepare.push((dt) => {
    const { x, y, z } = stage.origin;
    let target = 0;
    if (x > 459 && x < 699 && z > 401 && z < 519) {
      const f = road.project(x, z, 2520 + 578 - x, hint);
      if (Math.abs(f.d) < RADIUS + 0.3 && y < f.y + SPRING + RISE + 0.6) {
        target = smooth(-0.6, 18, Math.min(f.s - start, end - f.s));
      }
    }
    const rate = value > target ? 7.31 : 3.74;
    value = stage.film.cut ? target : value + (target - value) * (1 - Math.exp(-dt * rate));
    stage.fx.adaptation = value;
  });
  return root;
}
