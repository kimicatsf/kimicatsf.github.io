// Four San Francisco light studies. Each has a rain exposure with the
// same sun direction and clock, and a lower, denser marine layer.
// The ambient triplet is a multiplier on the hemispherical irradiance.
// All angles in radians. The fog banks are in metres from the low tide line.
export const SKY_ELEVATION = (47.8564453125 * Math.PI) / 180;
export const conditions = {
  sunrise: {
    name: 'First light',
    time: '07:07',
    direction: [-0.553, 0.198],
    source: [2.58, 1.61, 0.873],
    sky: 'pacific',
    fill: [1, 1, 1],
    exposure: 1.02,
    haze: 0.000461,
    stratus: [0.00426, 106, 318],
    polar: [0.143, 0.18, 0.262],
    aerosol: 0.000706,
    shafts: 0.299,
    look: [0, 0, 1],
    altitude: 6200,
  },
  day: {
    name: 'High sun',
    time: '14:46',
    direction: [2.312, SKY_ELEVATION],
    source: [2.97, 2.835, 2.637],
    sky: 'tide',
    fill: [1.364, 1.474, 1.516],
    exposure: 0.674,
    haze: 0.000346,
    stratus: [0.00171, 56, 819],
    polar: [0.342, 0.431, 0.579],
    aerosol: 0.000438,
    shafts: 0.237,
    look: [1, 0, 1.18],
    altitude: 2971,
  },
  fog: {
    name: 'Golden Gate fog',
    time: '06:38',
    direction: [-0.942, 0.112],
    source: [2.72, 1.461, 0.691],
    sky: 'pacific',
    fill: [0.944, 0.996, 1.147],
    exposure: 1.055,
    haze: 0.000508,
    stratus: [0.028, 153, 191],
    polar: [0.069, 0.08142, 0.1035],
    aerosol: 0.000822,
    shafts: 0.298,
    look: [0, 0, 1],
    altitude: 6130,
  },
  dusk: {
    name: 'Blue hour',
    time: '20:12',
    direction: [-2.726, 0.063],
    source: [0.248, 0.122, 0.086],
    sky: 'pacific',
    fill: [0.163, 0.23, 0.341],
    exposure: 1.413,
    haze: 0.000312,
    stratus: [0.00924, 93, 342],
    polar: [0.052, 0.079, 0.142],
    aerosol: 0.000681,
    shafts: 0.198,
    look: [0, 1, 0],
    altitude: 6390,
  },
};
export function setSky(stage, key) {
  const state = conditions[key];
  if (!Object.hasOwn(conditions, key)) throw Error('Unknown sky ' + key);
  const u = stage.uniforms;
  const air = stage.film.indirect.airlight;
  stage.conditions = key;
  stage.fx.exposure = state.exposure;
  u.skyMap.value = stage.maps[state.sky];
  u.skyLight.value.set(...state.look);
  u.skyFill.value.set(...state.fill);
  u.sunColor.value.set(...state.source);
  u.airDensity.value = state.haze;
  u.stratus.value.set(...state.stratus);
  air.marine.uniforms.polar.value.set(...state.polar);
  air.local.aerosol.value = state.aerosol;
  air.strength = state.shafts;
  if (stage.shower) {
    // Soften the direct source without losing the warm horizon behind
    // the cloud. Use a separate exposure for artificial light at dusk.
    const dusk = key === 'dusk',
      noon = key === 'day';
    stage.fx.exposure *= dusk ? 0.964 : noon ? 1.18 : 1.11;
    u.skyLight.value.z *= 0.039;
    u.skyFill.value.multiplyScalar(dusk ? 0.933 : noon ? 0.759 : 0.836);
    u.sunColor.value.multiplyScalar(dusk ? 0.491 : noon ? 0.14 : 0.219);
    u.airDensity.value += dusk ? 0.000468 : 0.000893;
    u.stratus.value.x += dusk ? 0.0064 : 0.0097;
    u.stratus.value.y += 34;
    u.stratus.value.z *= 0.821;
    air.local.aerosol.value *= 1.82;
    air.strength *= 0.258;
  }
  stage.sun(...state.direction);
  advectSky(u.skyDrift.value, key, u.clockSeconds.value);
  stage.film.cut = true;
}

// A bounded periodic displacement keeps the unfolded shadow field under
// the course in long free drives. The first lap follows the marine wind.
// No accumulation from the framerate, recording or replay seek interval.
export function advectSky(target, key, t) {
  const theta = t * 0.00431;
  const f = Math.sin(theta) / 0.00431;
  const cross = (1 - Math.cos(theta)) / 0.00431;
  const x = 606 + 4.58 * f - 1.31 * cross;
  const z = 293 + 1.31 * f + 4.58 * cross;
  return target.set(x, z, conditions[key].altitude);
}

// The point p projects along the sun onto the same plane as the sky
// behind it. The map axes are azimuthal and radial at the captured sun.
export const highLayer = /*glsl*/ `
uniform vec3 skyDrift;
uniform float shower;
uniform vec3 skyLight;
uniform vec3 skyFill;
uniform sampler2D sunbreaks;
float overhead(vec3 p,vec3 dir){
 if(skyLight.x<.5)return 1.;
 vec2 axis=normalize(dir.xz);
 vec2 d=p.xz-skyDrift.xy-p.y*dir.xz/dir.y;
 vec2 uv=vec2(dot(d,vec2(-axis.y,axis.x)),dot(d,axis))/(skyDrift.z*2.65)+.5;
 float k=textureLod(sunbreaks,uv,.73).r;
 float edge=max(abs(uv.x-.5),abs(uv.y-.5));
 return mix(.251+.749*k,1.,smoothstep(.438,.494,edge));
}
`;
