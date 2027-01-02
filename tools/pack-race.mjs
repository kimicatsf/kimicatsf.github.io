// Build a double-clickable copy for offline play. The website doesn't use this file.
// Usage: node tools/pack-race.mjs <new-output-file.html>
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const dest = process.argv[2];
if (!dest || extname(dest) !== '.html') throw new Error('Choose a new .html file for the offline copy');
const root = fileURLToPath(new URL('../', import.meta.url));
const file = (path) => readFileSync(resolve(root, path), 'utf8');
const mime = { '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };
function data(path) {
  const name = path.split('?')[0];
  const type = mime[extname(name)];
  if (!type) throw new Error('Unsupported inline file ' + name);
  return 'data:' + type + ';base64,' + readFileSync(resolve(root, name)).toString('base64');
}
function css(path) {
  return file(path).replace(
    /url\(["']([^"']+)["']\)/g,
    (_, url) => 'url("' + data(resolve(root, dirname(path), url)) + '")'
  );
}
function game(name) {
  const page = file(name);
  const body = page
    .match(/<body[^>]*>([^]*?)<\/body>/)[1]
    .replace(/src="(assets\/.+?)"/g, (_, path) => 'src="' + data(path) + '"')
    .replaceAll('href="index.html"', 'href="https://kimicatsf.com/"')
    .replaceAll('href="race-classic.html"', 'href="#classic"')
    .replaceAll('href="race.html"', 'href="#grand-prix"');
  const scripts = Array.from(page.matchAll(/<script src="([^"?]+)(?:\?[^"]*)?" defer>/g), (m) => m[1]);
  if (!scripts.length) throw new Error('Missing scripts in ' + name);
  const source = scripts
    .map(file)
    .join('\n;\n')
    .replace(
      /(["'])((?:gp\/audio|assets)\/[-.\w]+\.(?:mp3|svg))\1/g,
      (_, quote, path) => quote + data(path) + quote
    )
    .replace(/<\/script/gi, '<\\/script');
  return { body, source };
}
const modern = game('race-arcade.html'),
  classic = game('race-classic.html');
const licenses = ['gp/vendor/THREE-LICENSE.txt', 'assets/DMSans-OFL.txt', 'assets/Fraunces-OFL.txt']
  .map((path) => path + '\n' + file(path))
  .join('\n\n');
// A UTF-8 signature also covers file: navigation in WebKit, which can
// otherwise decode the multi-megabyte document as Windows-1252.
const result =
  '\uFEFF' +
  [
    '<!doctype html><html lang="en"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
    '<meta name="theme-color" content="#fff6e5"><meta name="robots" content="noindex">',
    '<title>Kimi Grand Prix · San Francisco</title>',
    '<link rel="icon" href="' + data('assets/favicon.png') + '">',
    '<style>' + css('style.css') + '</style>',
    '<style id="gp-sheet">' + css('gp/gp.css') + '</style>',
    '<script type="text/plain" id="licenses">' + licenses + '</script>',
    '</head><body class="gp" data-phase="loading">',
    modern.body,
    '<template id="old-race"><style>' + css('race.css') + '</style>',
    classic.body,
    '</template>',
    '<script>',
    'window.addEventListener("hashchange",()=>location.reload());',
    'if(location.hash==="#classic"){',
    'document.title="Kimi · Classic race";document.getElementById("gp-sheet").remove();',
    'document.body.className="inner racing";delete document.body.dataset.phase;',
    'document.body.replaceChildren(document.getElementById("old-race").content.cloneNode(true));',
    classic.source,
    '}else{',
    modern.source,
    '}',
    '</script></body></html>',
  ].join('\n');
writeFileSync(dest, result, { flag: 'wx' });
console.log('Wrote ' + dest + ' (' + Buffer.byteLength(result) + ' bytes)');
