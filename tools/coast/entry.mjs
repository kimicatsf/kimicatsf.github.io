import { existsSync, realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// A direct command can pass through a directory link, notably /tmp on
// macOS. Node resolves import.meta.url even when argv keeps the alias.
// Respect imported modules on older Node versions without meta.main.
export function isEntry(meta) {
  if (typeof meta.main === 'boolean') return meta.main;
  const script = process.argv[1];
  if (!script || !existsSync(script)) return false;
  return meta.url === pathToFileURL(script).href || meta.url === pathToFileURL(realpathSync(script)).href;
}
