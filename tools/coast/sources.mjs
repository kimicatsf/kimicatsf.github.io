// Run only when rebuilding the textures. The game never requests these
// sources. The project keeps the derived files at coast/media/.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

if (!process.argv[2]) throw new Error('Pass a directory for the cached source art');
const cache = resolve(process.argv[2]);
await mkdir(cache, { recursive: true });
const sources = JSON.parse(await readFile(new URL('./sources.json', import.meta.url), 'utf8'));
for (const { key, url, digest } of sources) {
  const file = join(cache, key);
  const verify = (bytes) => createHash('sha256').update(bytes).digest('hex') === digest;
  try {
    if (verify(await readFile(file))) continue;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const bytes = execFileSync(
    'curl',
    [
      '-fsSL',
      '--retry',
      '3',
      '-A',
      'KimiCoast/1.0 (https://github.com/kimicatsf/kimicatsf.github.io; 3D race art development)',
      url,
    ],
    { maxBuffer: 128 * 1024 * 1024 },
  );
  if (!verify(bytes)) throw new Error('Source asset changed on the server, review ' + key);
  await writeFile(file, bytes);
  console.log(key);
}
