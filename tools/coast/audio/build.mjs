// A freestanding module. Zig provides a portable LLVM WebAssembly target.
// ZIG=/path/to/zig or run in a venv with ziglang 0.14.1.
import { FRONT, REAR } from '../../../coast/core/formula.mjs';
import { pickups } from './pickups.mjs';
import { rainBands } from '../storm.mjs';
import { TEETH, PINION, GEARS } from '../../../coast/core/power.mjs';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, rmSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const decimal = (n) => n.toFixed(9) + 'f';
const rows = (data) => data.map((b) => '{' + b.map(decimal).join(',') + '}').join(',');
const dir = fileURLToPath(new URL('.', import.meta.url));
const binary = new URL('../../../coast/media/audio.wasm', import.meta.url);
const tmp = mkdtempSync(join(tmpdir(), 'kimidsp-'));
try {
  const dest = join(tmp, 'audio.wasm');
  const exec = process.env.ZIG ? [process.env.ZIG] : [process.env.PYTHON || 'python', '-m', 'ziglang'];
  const status = spawnSync(
    exec.shift(),
    [
      ...exec,
      'cc',
      '-target',
      'wasm32-freestanding',
      '-nostdlib',
      '-fno-exceptions',
      '-fno-rtti',
      '-ffp-contract=off',
      '-std=c++17',
      '-DPICKUPS=' + rows(pickups()),
      '-DRAIN_BANDS=' + rows(rainBands()),
      '-DFRONT_ROLL=' + decimal(FRONT.roll),
      '-DREAR_ROLL=' + decimal(REAR.roll),
      '-DOUTPUT_TEETH=' + TEETH.join(','),
      '-DFINAL_PINION=' + PINION,
      '-DRATIO_MAGNITUDES=' + GEARS.map((n) => decimal(Math.abs(n))).join(','),
      '-O3',
      '-mbulk-memory',
      '-Wall',
      '-Wextra',
      '-Werror',
      '-Wl,--no-entry',
      '-Wl,--export-memory',
      '-Wl,--strip-all',
      'mix.cpp',
      '-o',
      dest,
    ],
    { cwd: dir, stdio: 'inherit' },
  );
  if (status.status !== 0) throw status.error ?? Error('Compile with Zig 0.14.1');
  const bytes = readFileSync(dest);
  const mod = new WebAssembly.Module(bytes);
  if (WebAssembly.Module.imports(mod).length) throw Error('Realtime DSP cannot depend on the host');
  if (process.argv.includes('--check')) {
    if (!bytes.equals(readFileSync(binary))) throw Error('Rebuild coast/media/audio.wasm');
  } else writeFileSync(binary, bytes);
  console.log(`AudioWorklet DSP · ${bytes.length} bytes, no imports`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
