// Prime programs that would otherwise be compiled mid-corner. Three
// includes hidden objects but distinguishes geometry attributes in the
// program cache. A brake disc and its backing use the same resolve pass
// with different vertex layouts. Compile both before the first launch.
export async function warm(venue) {
  const { stage, fleet, clouds } = venue;
  const { renderer, camera, scene, film } = stage;
  const { indirect, scatter, aperture, flare, temporal, quad, eye } = film;
  const sky = indirect.airlight;
  // Three caches the sampler map at compilation. Set up the moving
  // fog, shadow and sun inputs before linking these full-screen passes.
  sky.bind(stage.uniforms);
  const passes = [temporal.resolve, ...aperture.passes];
  if (indirect.enabled)
    passes.push(...indirect.stages, sky.shader, sky.marine.material, sky.remote.material, sky.bridge);
  if (stage.quality !== 'lite') passes.push(scatter.down, scatter.up, flare.aperture);
  const jobs = [];
  const { rotary, mirror } = fleet;
  const job = rotary.jobs[0];
  const target = renderer.getRenderTarget(),
    previous = quad.material,
    mirrors = mirror.visible;
  const shadows = [];
  try {
    renderer.setRenderTarget(film.frame);
    for (const [shadow, mesh] of stage.shadowPrograms || []) {
      shadows.push([mesh, mesh.material]);
      mesh.material = [mesh.material, shadow];
    }
    if (stage.quality !== 'lite') {
      job.active = true;
      job.show(true);
      jobs.push(renderer.compileAsync(rotary.scene, camera));
      jobs.push(renderer.compileAsync(flare.blades, eye), renderer.compileAsync(flare.ghosts, eye));
    }
    mirror.visible = true;
    jobs.push(renderer.compileAsync(scene, camera), renderer.compileAsync(clouds.scene, camera));
    if (film.fine.enabled) jobs.push(renderer.compileAsync(film.fine.scene, camera));
    quad.material = passes;
    jobs.push(renderer.compileAsync(quad, eye));
    renderer.setRenderTarget(null);
    quad.material = film.finish;
    jobs.push(renderer.compileAsync(quad, eye));
  } finally {
    for (const [mesh, material] of shadows) mesh.material = material;
    job.active = false;
    job.show(false);
    mirror.visible = mirrors;
    quad.material = previous;
    renderer.setRenderTarget(target);
  }
  await Promise.all(jobs);
}
