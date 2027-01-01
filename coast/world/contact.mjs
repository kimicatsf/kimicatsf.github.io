import * as T from '../vendor/engine.mjs';

export function groundContact() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    vertexShader: /*glsl*/ `
     attribute vec4 finish;
     varying vec4 shade;
     void main(){
       float d=distance(cameraPosition,position);
       shade=vec4(uv,finish.x*(1.-smoothstep(80.,127.,d)),finish.y);
       gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
     }
   `,
    fragmentShader: /*glsl*/ `
     varying vec4 shade;
     void main(){
       vec2 d=abs(shade.xy);
       float edge=mix(dot(d,d),max(d.x,d.y),shade.w);
       float amount=1.-smoothstep(.045,1.,edge);
       gl_FragColor=vec4(.004,.003,.003,shade.z*amount*amount);
     }
   `,
  });
}
