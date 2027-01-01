// Run on real WebGL 2 contexts. Measure the renderer in an empty room
// before comparing moving scenes with changing light and reflections.
import { build } from 'esbuild';
import { chromium, firefox, webkit } from 'playwright';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const js = await build({
  stdin: {
    contents: `export * as T from '../../coast/vendor/engine.mjs';
 export {Film} from '../../coast/view/post.mjs';`,
    resolveDir: fileURLToPath(new URL('.', import.meta.url)),
  },
  write: false,
  bundle: true,
  format: 'iife',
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
  const clean = renderer.getContext().getError() === 0;
  renderer.dispose();
  return { plane, joint, clean };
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
