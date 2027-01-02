import * as T from '../vendor/engine.mjs';
import { media, binary } from './media.mjs';
import { farStep } from './schedule.mjs';
import { plate } from './residency.mjs';
import { readLamps } from './lanterns.mjs';
import { air } from './light.mjs';
import { setSky, advectSky } from './weather.mjs';
import { Headlights } from './projectors.mjs';
import { Film } from './post.mjs';

export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const unit = (value) => ({ value });
export { media };

export async function texture(file, repeat = true, aniso = 4, compact = false) {
  const t = await new T.TextureLoader().loadAsync(media(plate(file, compact)));
  t.wrapS = T.RepeatWrapping;
  if (repeat) t.wrapT = T.RepeatWrapping;
  t.colorSpace = T.NoColorSpace;
  t.anisotropy = aniso;
  return t;
}

export async function layers(file, across = 4, flip = true, compact = false) {
  const { image } = await new T.TextureLoader().loadAsync(media(plate(file, compact)));
  const w = image.width / across,
    count = (image.height / w) * across;
  return tiles(w, count, flip, 4, (ctx, i) =>
    ctx.drawImage(image, (i % across) * w, Math.floor(i / across) * w, w, w, 0, 0, w, w),
  );
}

// Keep each material in a separate mip chain while sharing a single
// sampler. The three road sheets have equal dimensions in both art tiers.
export function roadLayers(maps) {
  const names = ['asphalt', 'gravel', 'traces'];
  const source = names.map((k) => maps[k].image);
  const w = source[0].width;
  if (!w || source.some((i) => i.width !== w || i.height !== w)) throw Error('Incompatible road maps');
  const stack = maps.heights?.image;
  if (stack && (stack.width !== w || stack.height !== w * 2)) throw Error('Incompatible road heights');
  const array = tiles(
    w,
    source.length,
    true,
    maps.asphalt.anisotropy,
    (ctx, i) => ctx.drawImage(source[i], 0, 0),
    stack,
  );
  if (stack) names.push('heights');
  for (const k of names) {
    maps[k].dispose();
    delete maps[k];
  }
  return array;
}
function tiles(w, count, flip, aniso, draw, stack) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = w;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (flip) {
    ctx.translate(0, w);
    ctx.scale(1, -1);
  }
  const pixels = new Uint8Array(w * w * 4 * count);
  for (let i = 0; i < count; i++) {
    ctx.clearRect(0, 0, w, w);
    draw(ctx, i);
    const offset = w * w * i * 4;
    pixels.set(ctx.getImageData(0, 0, w, w).data, offset);
    // Read two opaque plates independently. Passing non-colour height
    // through premultiplied alpha would destroy normals at low values.
    if (stack && i < 2) {
      ctx.drawImage(stack, 0, i * w, w, w, 0, 0, w, w);
      const h = ctx.getImageData(0, 0, w, w).data;
      for (let j = 0; j < h.length; j += 4) pixels[offset + j + 3] = h[j];
    }
  }
  const t = new T.DataArrayTexture(pixels, w, w, count);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = aniso;
  // Only these immutable atlases use this upload path. Rain, tread
  // marks, timing and other writable maps keep their CPU-side data.
  t.onUpdate = (map) => {
    map.image.data = null;
    map.onUpdate = null;
  };
  t.needsUpdate = true;
  return t;
}

export const DETAIL = {
  lite: {
    near: 1024,
    far: 512,
    wide: 1024,
    samples: 0,
    aa: 0.94,
    startRatio: 1.16,
    ratio: 1.35,
    cap: 1.1e6,
    probe: 96,
    glow: 0,
  },
  sport: {
    near: 1536,
    far: 1024,
    wide: 1536,
    samples: 0,
    aa: 0.94,
    ratio: 1.35,
    cap: 2.1e6,
    probe: 160,
    glow: 0.034,
  },
  ultra: {
    near: 2048,
    far: 1536,
    wide: 2304,
    samples: 4,
    aa: 0.81,
    ratio: 1.65,
    cap: 3.7e6,
    probe: 256,
    glow: 0.036,
  },
};

// MAX_SAMPLES is a device limit, not a promise about the formats of
// this particular framebuffer. Asking for 2 on a 4-only implementation
// can also allocate 4, blowing the live budget. Query once per context.
// Without a common count, render a single sample plus temporal AA.
export function frameSamples(gl, hdr, limit) {
  if (limit < 2) return [];
  const counts = (format) => gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES);
  const colors = counts(hdr ? gl.RGBA16F : gl.RGBA8);
  const depths = counts(gl.DEPTH_COMPONENT24);
  return [4, 2].filter((n) => n <= limit && colors?.includes(n) && depths?.includes(n));
}

// Preserve native resolution. Four coverage samples are useful for
// small canvases and final frames. For large interactive views, free
// some bandwidth and retain more of the reprojected subpixel detail.
export function sampling(q, width, height, exact, counts) {
  const interactive = !exact && width * height >= 1500000;
  const limit = Math.min(q.samples, interactive ? 2 : 4);
  const samples = counts.find((n) => n <= limit) ?? 0;
  // Let small displays stabilise fences and lettering over time. The
  // two half-float history images stay under 18 MiB in Lite, including
  // rounding at the aspect-ratio limit. Large exact readbacks opt out.
  const temporal = q.aa > 0 && (q !== DETAIL.lite || width * height <= 1.15e6);
  const aa = !temporal ? 0 : samples >= 4 ? 0.81 : samples >= 2 ? 0.884 : 0.94;
  return { samples, aa };
}

function newCascade(size, span, reach, all = false) {
  const cam = new T.OrthographicCamera(-span / 2, span / 2, span / 2, -span / 2, 0.1, reach * 2);
  const depth = new T.DepthTexture(size, size, T.UnsignedIntType);
  depth.compareFunction = T.LessEqualCompare;
  depth.minFilter = depth.magFilter = T.LinearFilter;
  const buffer = new T.WebGLRenderTarget(size, size, { depthTexture: depth, format: T.RedFormat });
  cam.layers.enable(6);
  if (all) cam.layers.enable(2);
  return { cam, span, reach, buffer, matrix: new T.Matrix4(), center: V(), last: V(1e6, 0, 0) };
}

function skyDome(uniforms) {
  const mat = new T.ShaderMaterial({
    uniforms,
    depthWrite: false,
    side: T.BackSide,
    vertexShader: `
      varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position.z=gl_Position.w*.9999999;
      }
    `,
    fragmentShader: `
      ${air}
      uniform sampler2D cloudChart;
      varying vec3 direction;
      // Lower scud below the captured sky. Sample in metres at a
      // finite altitude with the same prevailing wind as the road.
      vec3 deck(vec3 d,vec3 background){
        vec2 p=cameraPosition.xz+(634.-cameraPosition.y)*d.xz/max(.041,d.y);
        vec2 a=p-skyDrift.xy*1.51;
        float b=textureLod(cloudChart,a*.000281+vec2(.255,.235),.94).r;
        float c=textureLod(cloudChart,(p-1.69*skyDrift.xy).yx*.000947,1.19).r;
        float e=textureLod(cloudChart,(a-skyDrift.xy*.284)*.00352,1.76).r;
        float mass=b+.43*(c-.46)+.18*(e-.5);
        float veil=smoothstep(.119,.777,mass);
        vec3 base=vec3(.371,.424,.511)*skyFill*(.913-.724*veil);
        float high=smoothstep(.012,.321,d.y);
        float blend=(.16+.758*veil)*smoothstep(.009,.156,d.y);
        base+=horizon(max(dot(d,sun),0.))*(1.-high)*.167;
        return mix(background,base,blend);
      }
      void main(){
        vec3 d=normalize(direction);
        vec3 c=sky(d);
        if(shower>.5&&d.y>.009)c=deck(d,c);
        c=mix(hazeColor(d),c,smoothstep(-.10,-.01,d.y));
        gl_FragColor=vec4(c,0.);
      }
    `,
  });
  const mesh = new T.Mesh(new T.SphereGeometry(1, 26, 12), mat);
  mesh.layers.set(1);
  mesh.renderOrder = 1000;
  mesh.frustumCulled = false;
  return mesh;
}

// Scene layers. 0 static casters. 1 sky and other non-casters. 2 moving
// casters. 3 glass and lights. 4 cockpit instruments, 5 bay silhouettes.
// The car's reflection probe skips close trim (6 cast, 7 unshadowed).
export class Stage {
  constructor(canvas, quality = 'sport', compact = quality === 'lite') {
    this.compact = compact;
    const renderer = (this.renderer = new T.WebGLRenderer({
      canvas,
      powerPreference: 'high-performance',
      alpha: false,
      antialias: false,
      stencil: false,
      preserveDrawingBuffer: false,
    }));
    renderer.setPixelRatio(1);
    renderer.autoClear = true;
    renderer.info.autoReset = false;
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(50, 1, 0.11, 7000);
    for (const i of [1, 2, 3, 6, 7]) this.camera.layers.enable(i);
    this.film = new Film(renderer);
    this.coverage = frameSamples(renderer.getContext(), this.film.float, renderer.capabilities.maxSamples);
    this.fx = { exposure: 1.02, blur: 0.76, bloom: 0, fade: 1 };
    this.origin = V();
    this.view = V();
    this.depthMat = new T.MeshDepthMaterial({ side: T.DoubleSide });
    this.depthMat.colorWrite = false;
    this.maps = {};
    this.conditions = 'sunrise';
    this.uniforms = {
      sun: unit(V()),
      sunColor: unit(V(2.58, 1.61, 0.873)),
      clockSeconds: unit(0),
      skyMap: unit(null),
      shower: unit(0),
      skyDrift: unit(V(606, 293, 6200)),
      skyLight: unit(V(0, 0, 1)),
      skyFill: unit(V(1, 1, 1)),
      sunbreaks: unit(null),
      skyCoord: unit(new T.Vector2()),
      gate: unit(new T.Vector4(0, 0, 0, 0)),
      stratus: unit(new T.Vector3(0.00426, 106, 318)),
      cloudChart: unit(null),
      lampBook: unit(null),
      airDensity: unit(0.000461),
      lightPass: unit(0),
      aggregateDetail: unit(0),
      veil: unit(null),
      windBasis: unit(new T.Matrix4()),
      casting: unit(0),
      footprint: unit(Array.from({ length: 8 }, () => new T.Vector4())),
      clearances: unit(Array.from({ length: 8 }, () => new T.Vector4(0, 0, 0, 0))),
      optics: unit(Array.from({ length: 8 }, () => new T.Vector4(1, 1, 1, 1))),
      beams: unit(Array.from({ length: 8 }, () => new T.Vector4())),
      bodies: unit(0),
      shadowScale: unit(new T.Vector4()),
      nearMatrix: unit(null),
      farMatrix: unit(null),
      sunNear: unit(null),
      sunFar: unit(null),
      wideMatrix: unit(null),
      sunWide: unit(null),
      wideStep: unit(0),
    };
    this.staticCascades = [];
    this.sun(-0.565, 0.202);
    this.setQuality(quality);
    this.prepare = [];
    this.auxiliary = [];
    this.headlights = new Headlights(this);
    this.count = 0;
  }
  rain(value) {
    if (!!value === !!this.shower) return;
    this.shower = !!value;
    this.uniforms.shower.value = value ? 1 : 0;
    setSky(this, this.conditions);
  }
  climate(key) {
    setSky(this, key);
  }
  sun(azimuth, elevation) {
    const u = this.uniforms;
    u.sun.value.set(
      Math.cos(azimuth) * Math.cos(elevation),
      Math.sin(elevation),
      Math.sin(azimuth) * Math.cos(elevation),
    );
    // Map the captured solar direction to the directional light.
    const a = elevation / (Math.PI / 2),
      day = u.skyLight.value.x > 0.5,
      b = (day ? 47.8564453125 : 12.92) / 90;
    u.skyCoord.value.set(
      (day ? 0.5950927734375 : 0.6372) - azimuth / (Math.PI * 2),
      (b * (1 - a)) / (a * (1 - b)),
    );
    if (this.far) this.far.last.x = 1e6;
    if (this.wide) this.wide.last.x = 1e6;
    for (const map of this.staticCascades) map.last.x = 1e6;
  }
  async load() {
    const keys = [
      'lamps',
      'brush',
      'expressions',
      'stratus',
      'corona',
      'pacific',
      'tide',
      'sunbreaks',
      'asphalt',
      'gravel',
      'scree',
      'wear',
      'traces',
      'recce',
    ];
    if (!this.compact) keys.push('heights');
    await Promise.all(
      keys.map(async (k) => {
        if (k === 'expressions') {
          this.maps[k] = await layers('expressions.webp', 5);
          return;
        }
        if (k === 'lamps') {
          this.uniforms.lampBook.value = readLamps(await binary('lamps.bin'));
          return;
        }
        const sky = k === 'pacific' || k === 'tide' || k === 'sunbreaks' || k === 'corona';
        this.maps[k] = await texture(k + '.webp', !sky, sky || k === 'stratus' ? 1 : 8, this.compact);
      }),
    );
    this.maps.sunbreaks.wrapS = T.ClampToEdgeWrapping;
    this.uniforms.sunbreaks.value = this.maps.sunbreaks;
    this.maps.corona.wrapS = T.ClampToEdgeWrapping;
    this.film.flare.blades.material.uniforms.lobe.value = this.maps.corona;
    this.uniforms.cloudChart.value = this.maps.stratus;
    this.uniforms.skyMap.value = this.maps.pacific;
    this.sky = skyDome(this.uniforms);
    this.sky.layers.enable(5);
    this.scene.add(this.sky);
    return this;
  }
  setQuality(key, reapply = true) {
    this.quality = key;
    const q = DETAIL[key],
      u = this.uniforms;
    u.aggregateDetail.value = this.compact || key === 'lite' ? 0 : key === 'ultra' ? 1 : 0.64;
    this.near?.buffer.dispose();
    this.far?.buffer.dispose();
    this.wide?.buffer.dispose();
    // Even the nearest map includes tall ridges toward the sun. A short
    // depth interval would let light through the back of the mountain.
    this.near = newCascade(q.near, 74, 806, key !== 'lite');
    // The mobile sun map has 72 mm texels. Avoid resolving the cabin,
    // lettering, brake rotors and tread inside a seven-centimetre shadow.
    if (key === 'lite') this.near.cam.layers.enable(12);
    this.far = newCascade(q.far, 366, 867);
    this.wide = newCascade(q.wide, 2160, 1792);
    u.sunWide.value = this.wide.buffer.depthTexture;
    u.wideMatrix.value = this.wide.matrix;
    u.wideStep.value = this.wide.span / q.wide;
    u.nearMatrix.value = this.near.matrix;
    u.farMatrix.value = this.far.matrix;
    u.sunNear.value = this.near.buffer.depthTexture;
    u.sunFar.value = this.far.buffer.depthTexture;
    u.shadowScale.value.set(1 / q.near, 1 / q.far, this.near.span / q.near, this.far.span / q.far);
    this.fx.bloom = q.glow;
    this.film.cut = true;
    if (reapply && this.viewport) this.resize(...this.viewport);
  }
  resize(w, h, ratio = 1, exact = false) {
    const q = DETAIL[this.quality];
    this.viewport = [w, h, ratio, exact];
    const scale = exact ? 1 : Math.min(ratio, q.ratio, Math.sqrt(q.cap / (w * h)));
    const width = Math.max(2, Math.round(w * scale)),
      height = Math.max(2, Math.round(h * scale));
    this.renderer.setSize(width, height, false);
    const { samples, aa } = sampling(q, width, height, exact, this.coverage);
    this.film.resize(width, height, samples, aa, this.quality);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  backdrop(layer, point, span, reach, size) {
    const c = newCascade(size, span, reach);
    c.cam.layers.set(layer);
    c.anchor = point;
    this.staticCascades.push(c);
    return c;
  }
  shadows(c, distance, threshold) {
    const { cam, buffer, center, last, span, reach } = c;
    const sun = this.uniforms.sun.value;
    // One stationary projection covers the entire coast. Rebuild only for
    // a lighting or resolution change, not a camera cut.
    if (c.anchor) center.copy(c.anchor);
    else if (c === this.wide) center.set(548, 55, 295);
    else center.copy(this.origin).addScaledVector(this.view, distance);
    if (
      (c.anchor || c === this.wide || !this.film.cut) &&
      center.distanceToSquared(last) < threshold * threshold
    )
      return;
    last.copy(center);
    // Snap in the two axes of the light image. Shadows then remain still
    // as the camera moves by less than one shadow texel.
    cam.position.copy(sun).multiplyScalar(reach);
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld();
    center.applyMatrix4(cam.matrixWorldInverse);
    const texel = span / buffer.width;
    center.x = Math.round(center.x / texel) * texel;
    center.y = Math.round(center.y / texel) * texel;
    center.applyMatrix4(cam.matrixWorld);
    cam.position.copy(center).addScaledVector(sun, reach);
    cam.updateMatrixWorld();
    c.matrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.renderer.setRenderTarget(buffer);
    this.renderer.render(this.scene, cam);
  }
  draw(dt, time) {
    const { camera, renderer, scene } = this;
    this.uniforms.clockSeconds.value = time;
    advectSky(this.uniforms.skyDrift.value, this.conditions, time);
    renderer.info.reset();
    camera.updateMatrixWorld();
    camera.getWorldDirection(this.view);
    this.view.y = 0;
    this.view.normalize();
    this.origin.copy(camera.position);
    for (const update of this.prepare) update(dt, time);
    scene.overrideMaterial = this.depthMat;
    for (const c of this.staticCascades) this.shadows(c, 0, 1);
    this.shadows(this.wide, 0, 1);
    this.shadows(this.near, 17, 0);
    this.shadows(this.far, 89, farStep(this.count, this.quality));
    scene.overrideMaterial = null;
    for (const draw of this.auxiliary) draw(dt, time);
    this.reflect?.(dt);
    renderer.setRenderTarget(this.film.frame);
    if (this.film.fine.enabled) camera.layers.disable(10);
    else camera.layers.enable(10);
    this.film.temporal.offset(camera);
    renderer.render(scene, camera);
    this.film.draw(camera, dt, this.fx, this.uniforms);
    this.count++;
  }
}
