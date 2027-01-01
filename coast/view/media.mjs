export const media = (name) =>
  globalThis.COAST_MEDIA?.[name] ?? new URL('../media/' + name, import.meta.url).href;

// Compressed bytes are part of the asset so embedded and HTTP builds
// exercise the same decoder and the same corruption checks.
export async function binary(file) {
  const raw = await fetch(media(file));
  if (!raw.ok) throw new Error('Cannot load ' + file);
  const stream = raw.body.pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
