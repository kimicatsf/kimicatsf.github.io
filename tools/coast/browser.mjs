// Reproducible local renderer. Serve the checked-out files to one test
// browser, with no listener or external network access.
import { chromium, firefox, webkit } from 'playwright';
import { readFile } from 'node:fs/promises';
import { dirname, resolve, sep, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const origin = 'http://127.0.0.1:8437';
const mime = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
  '.json': 'application/json',
};

export async function visit(run, options = {}) {
  const {
    type = process.env.BROWSER || 'chromium',
    file = 'race.html',
    html,
    init,
    width = 1280,
    height = 720,
    context = {},
    route,
  } = options;
  const engine = { chromium, firefox, webkit }[type];
  const browser = await engine.launch(
    engine === chromium
      ? {
          channel: process.env.CHANNEL || undefined,
          args: [
            '--enable-gpu',
            '--ignore-gpu-blocklist',
            '--disable-renderer-backgrounding',
            '--disable-background-timer-throttling',
            '--disable-backgrounding-occluded-windows',
          ],
        }
      : {},
  );
  try {
    const page = await browser.newPage({ viewport: { width, height }, ...context });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.stack || e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 1600));
      if (process.env.DEBUG) console.log(m.type(), m.text().slice(0, 480));
    });
    await page.route('**/*', async (request) => {
      const url = new URL(request.request().url());
      if (url.origin !== origin) return request.abort();
      // Let the browser serve its own recordings and native video icons.
      if (url.protocol === 'blob:') return request.continue();
      const path = resolve(root, '.' + decodeURIComponent(url.pathname));
      if (!path.startsWith(root + sep)) return request.abort();
      if (html && url.pathname === '/frame.html')
        return request.fulfill({ contentType: 'text/html', body: html });
      if (route && (await route(request, url))) return;
      try {
        const body = await readFile(path);
        return request.fulfill({ contentType: mime[extname(path)] || 'application/octet-stream', body });
      } catch {
        return request.fulfill({ status: 404, body: 'Missing file' });
      }
    });
    if (init) await page.addInitScript(init);
    await page.goto(origin + '/' + (html ? 'frame.html' : file));
    const result = await run(page, errors);
    if (errors.length) throw Error(errors.join('\n').slice(0, 3000));
    return result;
  } finally {
    await browser.close();
  }
}
