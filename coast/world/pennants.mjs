// Lightweight cloth in a shared coastal wind. A travelling fold starts at
// the luff and grows toward the fly. Shorten the horizontal span by the
// integrated slope of that fold, keeping the apparent fabric length stable.
import * as T from '../vendor/engine.mjs';
import { Stream, shaderPair } from '../view/instances.mjs';
import { lighting } from '../view/light.mjs';
import { unit } from '../view/stage.mjs';

const vertex = /*glsl*/ `
attribute vec4 place;
attribute vec4 direction;
attribute vec4 spread;
uniform float clockSeconds;
varying vec3 wp;
varying vec3 axis;
varying vec3 fiber;
varying vec2 kind;

vec3 sail(float s,float t,float wave,float gust){
  float p=10.41*s-.742*t-wave;
  float a=.21+.315*s;
  float ripple=sin(p);
  float bi=2.13*p+.65*s+.489*wave+t*1.23;
  // First-order sine integral and second-order projected arc.
  float across=.055*a*(sin(-.742*t-wave)-ripple);
  across+=s*(.027*sin(p)+.0098*sin(bi)+.071*gust+.012*(t-.5));
  float slope=.206+.316*s;
  float along=s*(1.-.041*s-.117*slope*slope);
  float drop=-.081*s*s+.021*s*sin(p+2.17)+.036*s*gust;
  drop+=.011*sin(4.21*t)*sin(3.14159*s);
  return vec3(along,drop-t*spread.y/spread.x,across);
}
void main(){
 vec3 pole=normalize(direction.xyz);
 float extent=direction.w;
 float small=spread.x<.85?1.:.47;
 float time=clockSeconds;
 float phase=spread.w;
 float gust=sin(2.17*time-.128*place.x+phase*.14)*.751+.26*sin(time*3.5-.46*place.y);
 float a=.28+.168*gust+.089*sin(time*.419+phase);
 vec3 wind=vec3(cos(a),0.,sin(a));
 // A marshal's flag is swung across a horizontal staff. The free edge
 // hangs under its own weight and trails the change of direction.
 if(place.w>16.5&&place.w<19.5){
   float t=6.97*time+phase;
   vec3 tangent=normalize(vec3(pole.z,0.,-pole.x));
   wind=.317*wind+vec3(0.,-1.+.329*sin(t-.37),0.)+tangent*(.55*sin(t-.763)+.17*cos(2.*t));
   gust+=.87*cos(t);
 }
 vec3 across=normalize(cross(wind,pole)),f=normalize(cross(pole,across));
 float wave=(8.77+5.916*small)*time+phase+.712*gust;
 vec3 point;
 kind=vec2(place.w,position.z);
 if(position.z<.5){
    vec3 v=sail(uv.x,1.-uv.y,wave,gust);
    point=place.xyz+pole*(extent-.038*spread.y)+(v.x*f+v.y*pole+v.z*across)*spread.x;
    #ifndef SHADOW
      vec3 q=sail(uv.x+.007,1.-uv.y,wave,gust);
      vec3 w=sail(uv.x,.993-uv.y,wave,gust);
      vec3 n=normalize(cross(q-v,w-v));
      axis=n.x*f+n.y*pole+n.z*across;
    #endif
 }else{
    axis=position.x*f+position.y*across;
    point=place.xyz+pole*(uv.y*extent)+axis*spread.z;
 }
 fiber=vec3(uv,small);
 wp=point;
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`;

const fragment = /*glsl*/ `
#ifndef SHADOW
${lighting}
uniform highp sampler2DArray emblems;
uniform sampler2D cloth;
varying vec3 wp;
varying vec3 axis;
varying vec3 fiber;
varying vec2 kind;
#endif
void main(){
 #ifndef SHADOW
 vec3 n=normalize(axis)*(gl_FrontFacing?1.:-1.);
 float shade=visibility(wp,n);
 vec3 sunward=sunColor*shade;
 vec3 c;
 if(kind.y>.5){
    c=groundLight(vec3(.407,.366,.308),.41,.894,n,normalize(cameraPosition-wp),shade);
 }else{
    float printId=kind.x;
    vec2 st=vec2(gl_FrontFacing?fiber.x:1.-fiber.x,fiber.y);
    vec3 tint;
    if(printId<15.5){
      vec2 pos=clamp(st,.004,.996);
      vec3 raw=texture(emblems,vec3(pos,printId)).rgb;
      tint=pow(raw,vec3(2.2));
    }else if(printId>19.5){
      // International signal flags. The hoist stays yellow when
      // looking at Kilo across the back of the fabric.
      vec3 sea=vec3(.011,.074,.366),sunflower=vec3(1.,.671,.018);
      vec2 f=abs(fiber.xy-.5);
      float aa=max(.001,.56*fwidth(fiber.x));
      if(printId<20.5)tint=mix(sunflower,sea,smoothstep(.5-aa,.5+aa,fiber.x));
      else if(printId<21.5)tint=mix(vec3(.009),sunflower,smoothstep(.271-aa,.271+aa,length(f)));
      else tint=mix(vec3(.946,.943,.871),sea,smoothstep(.079-aa,.079+aa,abs(f.x-f.y)));
    }else if(printId>17.5){
      tint=printId<18.5?vec3(1.,.704,.009):vec3(.016,.62,.13);
    }else{
      vec2 count=printId>16.5?vec2(5.,6.):vec2(8.,5.);
      float checks=mod(floor(st.x*count.x)+floor(st.y*count.y),2.);
      tint=mix(vec3(.018,.014,.014),vec3(.844,.829,.739),checks);
    }
    vec2 margin=min(st,1.-st);
    float w=max(.0025,fwidth(st.x));
    float hem=1.-smoothstep(.012-w,.012+w,min(margin.x,margin.y*.661));
    float weave=texture2D(cloth,st*vec2(3.417,2.184)).r-.64;
    tint*=1.+weave*.51;
    tint=mix(tint,vec3(.788,.732,.58),.532*hem);
    float cosine=dot(n,sun);
    c=tint*(ambient(n)*.926+sunward*(max(0.,cosine)+.443*max(0.,-cosine)+.108));
    c+=sunward*vec3(.018,.017,.014);
    if(printId>17.5)c+=tint*.361;
 }
 gl_FragColor=vec4(atmosphere(c,wp),0.);
 #else
 gl_FragColor=vec4(1.);
 #endif
}`;
function shape(cols, rows) {
  const g = new T.BufferGeometry(),
    points = [],
    coord = [],
    tris = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const a = j * (cols + 1) + i,
        b = a + cols + 1;
      points.push(0, 0, 0);
      coord.push(i / cols, j / rows);
      if (i < cols && j < rows) tris.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const start = points.length / 3;
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const p = [Math.cos(angle), Math.sin(angle), 1];
    points.push(...p, ...p);
    coord.push(0, -0.069, 0, 1.011);
    const a = start + i * 2,
      b = start + ((i + 1) % 8) * 2;
    tris.push(a, a + 1, b, b, a + 1, b + 1);
  }
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(coord, 2));
  g.setIndex(tris);
  return g;
}

export class Pennants {
  constructor(stage, paper, capacity = 384) {
    const { material, shadow } = shaderPair({
      uniforms: { ...stage.uniforms, emblems: unit(paper), cloth: unit(stage.maps.wear) },
      side: T.DoubleSide,
      vertexShader: vertex,
      fragmentShader: fragment,
    });
    const make = (label, m, n) =>
      new Stream(
        stage,
        label,
        shape(m, n),
        material,
        shadow,
        capacity,
        ['place', 'direction', 'spread'],
        false,
      );
    this.large = make('Flags', 27, 12);
    this.small = make('Pennants', 10, 5);
  }
  add(x, y, z, s, t, u, id, pole, width, height, radius, phase) {
    const batch = width > 1 ? this.large : this.small;
    const i = batch.count++ * 4;
    batch.place[i] = x;
    batch.place[i + 1] = y;
    batch.place[i + 2] = z;
    batch.place[i + 3] = id;
    batch.direction[i] = s;
    batch.direction[i + 1] = t;
    batch.direction[i + 2] = u;
    batch.direction[i + 3] = pole;
    batch.spread[i] = width;
    batch.spread[i + 1] = height;
    batch.spread[i + 2] = radius;
    batch.spread[i + 3] = phase;
  }
  flush(light) {
    this.large.flush(light);
    this.small.flush(light);
  }
}
