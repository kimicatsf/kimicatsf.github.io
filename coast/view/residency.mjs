// The low-memory version begins at the first mip. Keep the whole
// instrument panel sharp and the optical lookup at full precision.
// Every atlas keeps the same grid, UVs and number of array layers.
export const COMPACT = [
  'asphalt',
  'bark',
  'buildings',
  'canopy',
  'centroid',
  'density',
  'facets',
  'gravel',
  'kite',
  'leaves',
  'letterpress',
  'meadow',
  'pacific',
  'petals',
  'pit',
  'pit/hide',
  'recce',
  'rooms',
  'scree',
  'strata',
  'stratus',
  'sunbreaks',
  'tide',
  'traces',
  'wear',
  'wraps',
];
const plates = new Set(COMPACT.map((k) => k + '.webp'));
export function plate(name, compact) {
  return compact && plates.has(name) ? 'compact/' + name : name;
}

function uploaded() {
  this.array = null;
}

// The track, curbs, rails and buildings are surveyed once. The driver,
// timing and camera collision code have their own surface and bounds.
// These meshes share one WebGL renderer for photos, mirrors and driving.
// Retain vertex counts and bounds, but release the CPU copy of each
// immutable buffer only when its own upload has completed.
export function staticGeometry(records) {
  for (const { mesh } of records) {
    const g = mesh.geometry;
    if (g.isInstancedBufferGeometry || mesh.isInstancedMesh) continue;
    if (!g.boundingSphere) g.computeBoundingSphere();
    if (!g.boundingBox) g.computeBoundingBox();
    g.index?.onUpload(uploaded);
    for (const a of Object.values(g.attributes))
      (a.isInterleavedBufferAttribute ? a.data : a).onUpload(uploaded);
  }
}
