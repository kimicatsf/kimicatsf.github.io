// Run on real WebGL 2 contexts. Measure the renderer in an empty room
// before comparing moving scenes with changing light and reflections.
import { build } from 'esbuild';
import { chromium, firefox, webkit } from 'playwright';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const js = await build({
  stdin: {
    contents: `export * as T from '../../coast/vendor/engine.mjs';
 export {makeModel} from '../../coast/view/paint.mjs';
 export {Cluster} from '../../coast/view/cabin.mjs';
 export {Lens} from '../../coast/view/camera.mjs';
 export {Circuit} from '../../coast/core/ground.mjs';
 export {makeCar,place} from '../../coast/core/rig.mjs';
 export {pose} from '../../coast/view/vehicle.mjs';
 export {Film} from '../../coast/view/post.mjs';
 export {shell} from '../../coast/view/airlight.mjs';
 export {localLights,readLamps} from '../../coast/view/lanterns.mjs';
 export {Headlights,projectors,projector} from '../../coast/view/projectors.mjs';
 export {banks} from '../../coast/view/marine.mjs';`,
    resolveDir: fileURLToPath(new URL('.', import.meta.url)),
  },
  write: false,
  bundle: true,
  format: 'iife',
  define: { 'import.meta.url': JSON.stringify(import.meta.url) },
  globalName: 'coast',
  target: 'es2022',
  minify: true,
});
function room([w, h, quality]) {
  const { T, Film } = window.coast;
  const renderer = new T.WebGLRenderer({ antialias: false });
  renderer.setSize(w, h);
  const film = new Film(renderer);
  if (!film.float) {
    renderer.dispose();
    return null;
  }
  film.resize(w, h, 0, 0.81, quality);
  const lens = new T.PerspectiveCamera(53, w / h, 0.11, 7000);
  lens.position.set(0, 1.48, 1.1);
  lens.lookAt(0, 0, -2.2);
  lens.updateMatrixWorld();
  const scene = new T.Scene();
  const finish = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide });
  const ground = new T.Mesh(new T.PlaneGeometry(120, 120), finish);
  ground.rotation.x = -Math.PI * 0.5;
  const wall = new T.Mesh(new T.PlaneGeometry(120, 30), finish);
  wall.position.set(0, 15, -3);
  scene.add(ground, wall);
  const bytes = new Uint8Array(w * h * 4),
    target = new T.WebGLRenderTarget(w, h, { depthBuffer: false });
  const copy = new T.ShaderMaterial({
    uniforms: { source: { value: null } },
    vertexShader: 'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:
      'uniform sampler2D source;varying vec2 st;void main(){gl_FragColor=texture2D(source,st);}',
  });
  const render = () => {
    renderer.setRenderTarget(film.frame);
    renderer.render(scene, lens);
    film.indirect.lens(lens);
    const q = film.indirect.draw(lens);
    copy.uniforms.source.value = q.texture;
    film.quad.material = copy;
    renderer.setRenderTarget(target);
    renderer.render(film.quad, film.eye);
    renderer.readRenderTargetPixels(target, 0, 0, w, h, bytes);
  };
  // A horizontal strip of samples on the ground at a known distance
  // from the skirting. Measure each using several subpixel rotations.
  function scan(distance) {
    const ndc = new T.Vector3(0, 0, -3 + distance).project(lens);
    const y = Math.floor((0.5 + 0.5 * ndc.y) * h);
    const start = Math.floor(0.18 * w),
      end = w - start;
    let sum = 0;
    for (let x = start; x < end; x++) sum += bytes[4 * (y * w + x)];
    return 1 - sum / ((end - start) * 255);
  }
  film.indirect.uniforms.inspect.value = 1;
  const read = (present) => {
    wall.visible = present;
    const results = [0, 0, 0, 0];
    for (let j = 0; j < 8; j++) {
      film.temporal.index = j;
      render();
      [0.045, 0.182, 0.52, 1.33].forEach((d, k) => (results[k] += scan(d) * 0.125));
    }
    return results.map((v) => +v.toFixed(5));
  };
  const plane = read(false),
    joint = read(true);
  // Use a vertical screen at the 42 m shell, then move the screen
  // to the eye and beyond the last shell. The homogeneous medium has
  // an analytic single-scattering solution along this particular ray.
  const air = film.indirect.airlight;
  const constant = new T.Data3DTexture(new Uint8Array([128]), 1, 1, 1);
  constant.format = T.RedFormat;
  constant.needsUpdate = true;
  air.local.turbulence.value = constant;
  air.local.aerosol.value = 0.004;
  const v = (value) => ({ value });
  const depth = new T.DepthTexture(8, 8, T.UnsignedIntType);
  depth.compareFunction = T.LessEqualCompare;
  const map = new T.WebGLRenderTarget(8, 8, { depthTexture: depth });
  const sunEye = new T.OrthographicCamera(-128, 128, 128, -128, 0.1, 512);
  const shadow = v(sunEye.projectionMatrix);
  const lighting = {
    clockSeconds: v(0),
    skyLight: v(new T.Vector3(0, 0, 1)),
    skyDrift: v(new T.Vector3(0, 0, 3000)),
    sunbreaks: v(null),
    sun: v(new T.Vector3(0, 0, 1)),
    sunColor: v(new T.Vector3(1, 1, 1)),
    veil: v(constant),
    windBasis: v(new T.Matrix4()),
    casting: v(0),
    sunNear: v(depth),
    sunFar: v(depth),
    sunWide: v(depth),
    nearMatrix: shadow,
    farMatrix: shadow,
    wideMatrix: shadow,
  };
  const screen = new T.Mesh(new T.PlaneGeometry(256, 256), finish);
  lens.position.set(0, -20, 0);
  lens.lookAt(0, -20, -1);
  lens.updateMatrixWorld();
  air.field.setSize(11, 11);
  const unpack = (x) => (x < 1024 ? x / 2 ** 24 : 2 ** ((x >> 10) - 15) * (1 + (x % 1024) / 1024));
  function readAir(range, gain = 1) {
    screen.position.z = -range;
    renderer.setRenderTarget(map);
    renderer.render(screen, sunEye);
    air.draw(lens, lighting);
    const sample = [];
    for (let i = 0; i < 2; i++) {
      const data = new Uint16Array(4);
      renderer.readRenderTargetPixels(air.field, 5, 5, 1, 1, data, undefined, i);
      sample.push(...Array.from(data, unpack));
    }
    const sigma = air.local.aerosol.value * 1.183 * (1 + 0.96 * (128 / 255 - 0.5));
    const expected = window.coast.shell.map((z) => gain * (1 - Math.exp(-sigma * Math.min(z, range))));
    return +Math.max(...expected.map((k, i) => Math.abs(k - sample[i]))).toFixed(6);
  }
  const airError = [readAir(0.11), readAir(42), readAir(451)];
  // A clear field transmits full sun. The packed edge of a thick cloud
  // still gets 25.1% of its direct light from the wider lobe of the sky.
  const blank = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  blank.needsUpdate = true;
  lighting.skyLight.value.x = 1;
  lighting.sun.value.set(0.8, 0.6, 0);
  lighting.sunbreaks.value = blank;
  const cloudy = readAir(451, 0.251);
  lighting.skyLight.value.x = 0;
  lighting.sun.value.set(0, 0, 1);
  airError.push(cloudy);
  // Ensure a uniform scene has no net gain from the optical spread.
  // Then keep the colour fixed and block the sun with an opaque plane.
  const sky = new T.ShaderMaterial({
    vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: 'void main(){gl_FragColor=vec4(48.,1.,.03125,1.);}',
    depthTest: true,
    depthWrite: false,
  });
  lighting.sun.value.set(0.051, 0.131, -1).normalize();
  const samplePixel = (target, x = 0, y = 0) => {
    const data = new Uint16Array(4);
    renderer.readRenderTargetPixels(target, x, y, 1, 1, data);
    return Array.from(data, unpack);
  };
  film.indirect.lens(lens);
  const { flare } = film;
  const solar = [];
  let fieldError = 0;
  for (let frame = 0; frame < 4; frame++) {
    sky.depthWrite = frame > 0;
    film.quad.material = sky;
    renderer.setRenderTarget(film.frame);
    renderer.render(film.quad, film.eye);
    const image = film.scatter.apply(film.frame);
    const flat = samplePixel(image, image.width >> 1, image.height >> 1);
    for (const [i, value] of [48, 1, 0.03125].entries()) {
      fieldError = Math.max(fieldError, Math.abs(flat[i] / value - 1));
    }
    film.cut = frame === 0 || frame === 3;
    flare.draw(lens, image, 1 / 60, lighting, { bloom: 0.04 });
    const [value, , disc] = samplePixel(flare.mask[flare.lit]);
    solar.push(+Math.max(value, disc).toFixed(5));
  }
  const fixed = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  fixed.needsUpdate = true;
  // A ray inside a constant bank should integrate to 1-exp(-sigma*d).
  // Check all four render attachments, then point up into clear air.
  const weather = {
    ...lighting,
    cloudChart: v(fixed),
    gate: v(new T.Vector4(630, 0, 0, -1)),
    stratus: v(new T.Vector3(0.0032, 164, -399)),
  };
  const bank = air.marine;
  bank.target.setSize(11, 11);
  const traverse = (y) => {
    lens.position.y = y;
    lens.lookAt(0, y, -1);
    lens.updateMatrixWorld();
    air.draw(lens, weather);
    return Array.from({ length: 4 }, (_, k) => {
      const values = new Uint16Array(4);
      renderer.readRenderTargetPixels(bank.target, 5, 5, 1, 1, values, undefined, k);
      return Array.from(values, unpack);
    }).flat();
  };
  const lit = traverse(40),
    empty = traverse(420);
  const bankError = +Math.max(
    ...lit.slice(0, 6).map((a, i) => Math.abs(a + Math.exp(-0.0032 * (window.coast.banks[i] - 86)) - 1)),
  ).toFixed(6);
  const consistent =
    lit[8] > 0 &&
    empty.every((v) => v === 0) &&
    lit.every((v, i) => v >= 0 && v <= 1 && (i % 8 === 0 || v >= lit[i - 1]) && (i < 8 || v <= lit[i - 8]));
  // Check independent sources, a completely blacked-out beam behind a
  // wall and a partial shadow on a road target 22 m ahead.
  const { Headlights, projectors, projector } = window.coast;
  const rows = () => Array.from({ length: 8 }, () => new T.Vector4());
  const sources = {
    skyLight: v(new T.Vector3(0, 1, 0)),
    bodies: v(1),
    footprint: v(rows()),
    optics: v(rows()),
    beams: v(rows()),
  };
  sources.footprint.value[0].set(0, 0, 1, 0);
  sources.optics.value[0].set(1, 1, 1, 1);
  sources.beams.value[0].set(0.617, 0, 1, 1);
  const dark = new T.Scene(),
    stage = {
      scene: dark,
      depthMat: new T.MeshDepthMaterial({ side: T.DoubleSide }),
      origin: new T.Vector3(),
      auxiliary: [],
      renderer,
      quality,
      uniforms: sources,
    };
  const beams = new Headlights(stage);
  const gate = new T.Mesh(new T.PlaneGeometry(6, 3), finish);
  gate.rotation.y = Math.PI / 2;
  gate.layers.set(projector.layer);
  dark.add(gate);
  const plate = new T.ShaderMaterial({
    uniforms: sources,
    vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:
      projectors +
      '\n void main(){ vec3 c=runningLights(vec3(22.,0.,0.),vec3(0.,1.,0.),0.);gl_FragColor=vec4(c,1.);}',
  });
  const reading = (z, left = 1, right = 1) => {
    gate.position.set(12, 1, z);
    sources.optics.value[0].set(left, right, 1, 1);
    beams.draw();
    film.quad.material = plate;
    renderer.setRenderTarget(film.frame);
    renderer.render(film.quad, film.eye);
    return samplePixel(film.frame, 3, 3)[0];
  };
  const power = [reading(16), reading(16, 0), reading(16, 1, 0), reading(0), reading(3), reading(-3)];
  // A single overhead lamp on the boundary of four tiles.
  // Shift a car in and out of the shadow ray. Then place a ceiling
  // between the lamp and the asphalt and compare again.
  const { localLights, readLamps } = window.coast;
  const end = 2048 * 4 * 129;
  const chart = new Uint8Array(end + 1024);
  chart.set([192, 0, 1, 1]);
  chart.set([48, 0, 48, 192, 48, 0, 48, 72, 255, 143, 71, 128, 128, 49, 0, 5], 16);
  for (const i of [47, 48]) for (const j of [47, 48]) chart[8192 + 16 * (i + 256 * j)] = 1;
  chart.fill(255, end);
  const table = readLamps(chart);
  const street = new T.ShaderMaterial({
    uniforms: { ...sources, lampBook: v(table) },
    vertexShader: plate.vertexShader,
    fragmentShader: `#define ROAD_RECEIVER
    uniform vec3 skyLight;
    float pow5(float x){return x*x*x*x*x;}
    ${localLights}
    ${projectors}
    void main(){
      vec3 c=lanterns(vec3(0.),vec3(0.,1.,0.),vec3(1.,0.,0.),vec3(1.),vec3(0.),.73);
      float t=carTransmission(vec3(0.,0.,-2.),normalize(vec3(0.,1.,1.73)),12.,.026);
      gl_FragColor=vec4(c.r,c.g,t,1.);
    }`,
  });
  const surface = () => {
    film.quad.material = street;
    renderer.setRenderTarget(film.frame);
    renderer.render(film.quad, film.eye);
    return samplePixel(film.frame, 4, 3).slice(0, 3);
  };
  sources.footprint.value[0].x = 5;
  const open = surface();
  sources.footprint.value[0].x = 0;
  const covered = surface();
  sources.bodies.value = 0;
  table.image.data.fill(25, 2048 * 4 * 160);
  table.needsUpdate = true;
  const roof = surface();
  sources.skyLight.value.y = 0;
  const unlit = surface();
  const streetError = Math.max(
    Math.abs(open[0] - ((1 - 0.25 ** 2) ** 2 * 36) / (36 + 0.664)),
    Math.abs(open[1] / open[0] - 143 / 255),
    Math.abs(open[2] - 1),
    Math.abs(covered[0] / open[0] - 0.072),
    Math.abs(covered[2] - 0.072),
    Math.abs(roof[0] / open[0] - 0.041),
    Math.abs(unlit[0]),
  );
  // A sharp waterline in green and parallel black/white bars in red.
  // Pull through the focal plane. White balance and flat fields must
  // survive the stops, including on displays with an odd pixel count.
  const testChart = new T.ShaderMaterial({
    uniforms: { d: { value: 0 } },
    vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `
      uniform float d;
      void main(){
       float x=floor(gl_FragCoord.x);
       gl_FragDepth=d;
       gl_FragColor=vec4(mod(floor(x/3.),2.),step(.5,x/${w}.),.4,1.);
      }`,
  });
  lens.fov = 29;
  lens.updateProjectionMatrix();
  const study = [];
  for (const z of [2.19, 4.38, 470]) {
    film.quad.material = testChart;
    testChart.uniforms.d.value = (lens.far / (lens.far - lens.near)) * (1 - lens.near / z);
    renderer.setRenderTarget(film.frame);
    renderer.render(film.quad, film.eye);
    const radius = 4;
    const sensor = 0.054 * Math.min(w / h, 1);
    const f = lens.projectionMatrix.elements[0] * sensor * 0.5;
    const stop = (film.indirect.raw.width * f * f) / (sensor * 2 * radius * (4.38 - f));
    const shot = film.aperture.apply(lens, film.frame, 4.38, stop);
    copy.uniforms.source.value = shot.texture;
    film.quad.material = copy;
    renderer.setRenderTarget(target);
    renderer.render(film.quad, film.eye);
    renderer.readRenderTargetPixels(target, 0, 0, w, h, bytes);
    let contrast = 0,
      error = 0,
      cnt = 0,
      mid = 0;
    for (let y = 11; y < h - 11; y += 5)
      for (let x = 11; x < w - 11; x++) {
        const j = 4 * (x + y * w);
        cnt++;
        contrast += Math.abs(bytes[j] / 127.5 - 1);
        error = Math.max(error, Math.abs(bytes[j + 2] - 102));
        if (Math.abs(x - w * 0.5) < 0.999) mid += Math.min(bytes[j + 1], 255 - bytes[j + 1]) / 255;
      }
    study.push([+(contrast / cnt).toFixed(4), error, +((mid * 5) / h).toFixed(4)]);
  }
  assertIdle();
  function assertIdle() {
    const direct = film.aperture.apply(lens, film.frame, 0, 0);
    if (direct !== film.frame || film.aperture.front.width !== 1) throw Error('Idle focus pass');
  }
  const clean = renderer.getContext().getError() === 0;
  renderer.dispose();
  return {
    plane,
    joint,
    airError,
    fieldError,
    solar,
    bankError,
    consistent,
    power,
    streetError,
    study,
    clean,
  };
}
// Keep the instrument screen in front of its protective housing for
// the whole lap. Coordinate cancellation once blanked the display on
// the way to the hairpin, leaving correct readings in stationary shots.
async function gauges(base64) {
  const { T, makeModel, Cluster, Lens, Circuit, makeCar, place, pose } = window.coast;
  const bytes = Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0));
  const loader = new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder);
  const { scene } = await loader.parseAsync(bytes.buffer, '');
  scene.updateMatrixWorld();
  const shell = scene.getObjectByName('Cabin');
  const panels = { Cabin: shell.geometry.applyMatrix4(shell.matrixWorld) };
  const size = 212;
  const renderer = new T.WebGLRenderer();
  const pixels = new Uint8Array(size * size * 4);
  const target = new T.WebGLRenderTarget(size, size);
  const camera = new T.PerspectiveCamera(57, 864 / 412, 0.028, 4000);
  camera.layers.enable(2);
  camera.layers.enable(4);
  const stage = { scene: new T.Scene(), maps: {}, uniforms: {}, film: {}, camera };
  const road = new Circuit(),
    car = makeCar(),
    lens = new Lens(stage, road);
  const model = makeModel(stage, { panels });
  const meter = new Cluster(model);
  // Isolate the rectangle containing the digits from the wheel, arms,
  // edge of the mask and steering-column boot.
  meter.screen.material.fragmentShader =
    'varying vec2 t;void main(){if(max(abs(t.x-.50)*1.19,abs(t.y-.5))>.31)discard;gl_FragColor=vec4(0.,1.,0.,1.);}';
  model.cabin.fragmentShader = 'void main(){gl_FragColor=vec4(1.,0.,0.,1.);}';
  renderer.setRenderTarget(target);
  function count(present) {
    model.nodes.Cabin.visible = present;
    renderer.render(stage.scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels);
    let n = 0;
    for (let j = 1; j < pixels.length; j += 4) if (pixels[j] > 127) n++;
    return n;
  }
  let coverage = 1;
  for (let i = 0; i <= 64; i++) {
    const station = i === 0 ? (250 * road.length) / 720 : (road.length * (i - 1)) / 64;
    place(car, road, station, 0, 0, 0);
    pose(model, car);
    lens.reset();
    lens.drive(car, 'driver', 0, 1 / 60);
    const all = count(false);
    if (all < 300) throw Error('Screen hidden');
    coverage = Math.min(coverage, count(true) / all);
  }
  renderer.dispose();
  return coverage;
}
for (const type of [chromium, firefox, webkit]) {
  const options =
    type === chromium
      ? { channel: process.env.CHANNEL || undefined, args: ['--enable-gpu', '--ignore-gpu-blocklist'] }
      : {};
  const browser = await type.launch(options);
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 1700));
    });
    await page.addScriptTag({ content: js.outputFiles[0].text });
    for (const asset of ['formula', 'compact/formula']) {
      const glb = readFileSync(new URL('../../coast/media/' + asset + '.glb', import.meta.url));
      const visible = await page.evaluate(gauges, glb.toString('base64'));
      assert.deepEqual(errors, []);
      console.log(type.name(), asset, 'instrument coverage', visible);
      assert.ok(visible > 0.994);
    }
    for (const dims of [
      [960, 540, 'ultra'],
      [727, 433, 'sport'],
      [411, 806, 'ultra'],
    ]) {
      const result = await page.evaluate(room, dims);
      console.log(type.name(), dims.join(' '), result);
      assert.deepEqual(errors, []);
      if (!result) continue;
      assert.ok(result.clean);
      for (const [i, [contrast, error, mid]] of result.study.entries()) {
        assert.ok(error <= 1);
        if (i === 1) assert.ok(contrast > 0.998 && mid < 0.001);
        else assert.ok(contrast < 0.36 && mid > 0.31);
      }
      assert.ok(result.streetError < 0.002);
      assert.ok(Math.max(...result.airError) < 0.001);
      assert.ok(result.fieldError < 0.008);
      assert.equal(result.solar[0], 1);
      assert.ok(result.solar[1] < 0.058 && result.solar[2] < 0.004);
      assert.equal(result.solar[3], 0);
      assert.ok(result.bankError < 0.001);
      assert.ok(result.consistent);
      const [pair, left, right, dark, one, two] = result.power;
      assert.ok(pair > 0.1 && left > 0 && right > 0 && dark < 0.001);
      assert.ok(Math.abs(left + right - pair) < 0.002);
      assert.ok(Math.abs(one + two - pair) < 0.009);
      assert.ok(one > 0 && two > 0);
      const { plane, joint } = result;
      assert.ok(Math.max(...plane) < 0.012);
      assert.ok(joint[0] > 0.22 && joint[0] < 0.57);
      assert.ok(joint[0] > joint[1] && joint[1] > joint[2] && joint[2] > joint[3]);
      assert.ok(joint[3] < 0.02);
    }
  } finally {
    await browser.close();
  }
}
