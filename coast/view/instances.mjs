import * as T from '../vendor/engine.mjs';

// Distance to the farthest corner of this perspective near plane.
// Include off-axis and temporal shifts. The entire clipped pyramid must
// clear the ground before a ridge can hide what is behind it.
export function nearRadius(camera) {
  const m = camera.projectionMatrix.elements;
  const x = (1 + Math.abs(m[8])) / m[0],
    y = (1 + Math.abs(m[9])) / m[5];
  return camera.near * Math.sqrt(1 + x * x + y * y);
}

// The light cameras, reflected bay, wing mirror and driver's view all
// cover different parts of the course. Populate visible instances for
// each render after the camera matrices have been updated.
export class RenderView {
  constructor(stage) {
    this.stage = stage;
    this.volume = new T.Frustum();
    this.combined = new T.Matrix4();
    this.planes = this.volume.planes;
    this.listeners = [];
    this.fixed = [];
    this.hidden = [];
    this.eye = new T.Vector3();
    stage.scene.onAfterRender = () => {
      for (const mesh of this.hidden) mesh.visible = true;
      this.hidden.length = 0;
    };
    stage.scene.onBeforeRender = (_r, _s, camera) => this.begin(camera);
  }
  begin(camera) {
    const stage = this.stage;
    this.volume.setFromProjectionMatrix(
      this.combined.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    this.near = camera === stage.near.cam;
    this.far = camera === stage.far.cam;
    this.wide = camera === stage.wide.cam;
    this.light = this.near || this.far || this.wide;
    this.main = camera === stage.camera;
    this.projector = camera === stage.headlights?.camera;
    const p = stage.uniforms.lightPass.value;
    this.probe = p === 1;
    this.mirror = p === 2;
    this.bay = p === 3;
    this.detail = stage.quality === 'ultra' ? 1 : stage.quality === 'sport' ? 0.765 : 0.535;
    this.position = stage.origin;
    this.camera = camera;
    const sight = stage.sight;
    this.sight = null;
    if (sight && camera.isPerspectiveCamera && !this.bay && !this.projector) {
      const p = this.eye.setFromMatrixPosition(camera.matrixWorld);
      if (sight.set(p.x, p.y, p.z, nearRadius(camera), this.mirror || this.probe)) this.sight = sight;
    }
    for (const row of this.fixed) {
      const { mesh, box, x, y, z, rx, rz } = row;
      if (!mesh.visible || !mesh.layers.test(camera.layers)) continue;
      if (!this.volume.intersectsBox(box) || this.sight?.hidden(x, y, z, rx, rz)) {
        this.hidden.push(mesh);
        mesh.visible = false;
      }
    }
    for (const listen of this.listeners) listen(this);
  }
  sees(x, y, z, r) {
    for (let i = 0; i < 6; i++) {
      const p = this.planes[i],
        n = p.normal;
      if (x * n.x + y * n.y + z * n.z + p.constant < -r) return false;
    }
    return true;
  }
}

// Only for geometry authored in fixed world coordinates, including
// road sections and terrain patches. Restore visibility after every pass
// so the next shadow, reflection and mirror can make a fresh decision.
export function fixedBounds(stage, mesh) {
  if (!stage.volumes) stage.volumes = new RenderView(stage);
  const g = mesh.geometry;
  if (!g.boundingBox) g.computeBoundingBox();
  const box = g.boundingBox;
  const x = 0.5 * (box.min.x + box.max.x),
    z = 0.5 * (box.min.z + box.max.z);
  stage.volumes.fixed.push({ mesh, box, x, y: box.max.y, z, rx: box.max.x - x, rz: box.max.z - z });
}

export function eachView(stage, listen) {
  if (!stage.volumes) stage.volumes = new RenderView(stage);
  stage.volumes.listeners.push(listen);
}

// The source attributes and index are shared. The only uploads per view
// are the active prefixes of the per-instance fields.
export class Stream {
  constructor(
    stage,
    name,
    source,
    material,
    shadow,
    maxCount,
    fields = ['place', 'turns', 'tuning'],
    water = true,
  ) {
    this.stage = stage;
    this.material = material;
    this.shadow = shadow;
    this.capacity = maxCount;
    this.count = 0;
    const g = (this.geometry = new T.InstancedBufferGeometry());
    for (const [name, a] of Object.entries(source.attributes)) g.setAttribute(name, a);
    g.setIndex(source.index);
    this.streams = fields.map((name) => {
      const data = new Float32Array(4 * maxCount);
      const attr = new T.InstancedBufferAttribute(data, 4).setUsage(T.DynamicDrawUsage);
      g.setAttribute(name, attr);
      this[name] = data;
      return attr;
    });
    const mesh = (this.mesh = new T.Mesh(g, material));
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.visible = false;
    mesh.name = name;
    if (shadow) (stage.shadowPrograms ??= new Map()).set(shadow, mesh);
    mesh.layers.set(shadow ? 0 : 1);
    if (water) mesh.layers.enable(5);
    stage.scene.add(mesh);
  }
  flush(light) {
    const count = this.count;
    this.count = 0;
    this.mesh.visible = count > 0 && (!light || !!this.shadow);
    if (!this.mesh.visible) return;
    if (count > this.capacity) throw Error('Instance limit for ' + this.mesh.name);
    this.mesh.material = light ? this.shadow : this.material;
    this.geometry.instanceCount = count;
    for (const row of this.streams) {
      row.clearUpdateRanges();
      row.addUpdateRange(0, count * 4);
      row.needsUpdate = true;
    }
  }
}

export function shaderPair(parameters, depth = true) {
  const material = new T.ShaderMaterial(parameters);
  let shadow = null;
  if (depth) {
    shadow = new T.ShaderMaterial({
      ...parameters,
      defines: { ...parameters.defines, SHADOW: 1 },
      colorWrite: false,
    });
    shadow.allowOverride = false;
  }
  return { material, shadow };
}
