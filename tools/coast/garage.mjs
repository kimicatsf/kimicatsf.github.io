// Rebuild the player car and both levels of detail for other drivers.
import { JIG } from '../../coast/core/cell.mjs';
import { METRICS } from '../../coast/core/formula.mjs';
import { visorRamp } from './iridium.mjs';
import { tailor } from './tailor.mjs';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('.', import.meta.url));
const target = resolve(dir, '../../coast');
const out = mkdtempSync(join(tmpdir(), 'coast-forge-'));
const blender = process.env.BLENDER || 'blender';
const stdio = 'inherit';
const rays = process.env.RAYS ?? '256';
const check = process.argv.includes('--check');
function output(name, data) {
  const file = join(target, name);
  if (!check) {
    writeFileSync(file, data);
    return;
  }
  if (!readFileSync(file).equals(Buffer.from(data)))
    throw Error(name + ' differs from the build. Check Blender, gltfpack and the ray count.');
  console.log('Reproduced', name);
}
const main = join(out, 'formula.glb');

try {
  const spec = join(out, 'jig.json');
  writeFileSync(spec, JSON.stringify({ ...JIG, car: METRICS }));
  execFileSync(
    blender,
    [
      '-b',
      '--factory-startup',
      '-t',
      process.env.THREADS || '10',
      '--python-exit-code',
      '1',
      '--python',
      join(dir, 'studio/forge.py'),
      '--',
      main,
      '--spec',
      spec,
      '--rays',
      rays,
      '--rivals',
      ...(process.env.BLEND_FILE ? ['--blend', resolve(process.env.BLEND_FILE)] : []),
    ],
    { stdio },
  );
  await tailor(main, join(out, 'compact.glb'));
  for (const [name, factor, tolerance] of [
    ['compact'],
    ['formula'],
    ['grid', '0.235', '0.005'],
    ['distant', '0.069', '0.015'],
  ]) {
    // TEXCOORD_1 is a lookup key. Preserving floats avoids collapsing
    // the key when TEXCOORD_0 is unused on a particular mesh.
    const args = ['-kn', '-kv', '-vpf', '-vtf', '-vp', '16', '-vn', '12', '-vt', '14', '-cc', '-ce', 'ext'];
    if (factor) args.push('-si', factor, '-se', tolerance);
    execFileSync(
      join(dir, 'node_modules/.bin/gltfpack'),
      [...args, '-i', join(out, name + '.glb'), '-o', join(out, name + '-ready.glb')],
      { stdio },
    );
  }
  for (const name of ['formula', 'grid', 'distant'])
    output('media/' + name + '.glb', readFileSync(join(out, name + '-ready.glb')));
  output('media/compact/formula.glb', readFileSync(join(out, 'compact-ready.glb')));
  const json = readFileSync(join(out, 'formula.json'), 'utf8');
  const palette = JSON.parse(json);
  output(
    'view/swatches.mjs',
    '// Generated from finish.py by the Blender export.\nexport const FINISH = ' +
      JSON.stringify(palette) +
      ';\n// Spectral reflectance calculated by iridium.mjs.\nexport const VISOR = ' +
      JSON.stringify(visorRamp()) +
      ';\n',
  );
} finally {
  rmSync(out, { recursive: true, force: true });
}
