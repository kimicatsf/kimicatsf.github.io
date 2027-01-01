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
  'leaves',
  'letterpress',
  'meadow',
  'pacific',
  'pit',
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
