// Render the first frame at print size before exporting optimized
// startup images. Run from the repository root with CHANNEL=chrome.
import { visit } from './browser.mjs';
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const destination = fileURLToPath(new URL('../../coast/art/', import.meta.url));
mkdirSync(destination, { recursive: true });
const formats = [
  ['bay', 2880, 1620, 1920],
  ['wide', 2880, 1296, 1920],
  ['laptop', 2304, 1728, 1600],
  ['book', 1440, 1740, 1040],
  ['mobile', 1170, 2340, 852],
];
const html = '<!doctype html><meta charset="utf-8"><title>No. 77</title><canvas></canvas>';
await visit(
  async (page) => {
    await page.evaluate(async () => {
      const [{ Venue }, { Exhibit }, { Circuit }] = await Promise.all([
        import('/coast/view/venue.mjs'),
        import('/coast/view/exhibit.mjs'),
        import('/coast/core/ground.mjs'),
      ]);
      const road = new Circuit(),
        car = new Exhibit(road);
      const venue = new Venue(document.querySelector('canvas'), road, 'ultra');
      await venue.load();
      venue.attach(car.session);
      const { stage } = venue;
      stage.climate('fog');
      window.printCover = (w, h) => {
        stage.resize(w, h, 1, true);
        const options = { director: car, stack: w / h < 1.06 };
        for (let i = 0; i < 23; i++) venue.render(1 / 60, 1, options);
        return stage.renderer.domElement.toDataURL('image/png').split(',')[1];
      };
    });
    for (const [name, w, h, out] of formats) {
      if (process.env.ONLY && process.env.ONLY !== name) continue;
      const bytes = Buffer.from(await page.evaluate(([w, h]) => window.printCover(w, h), [w, h]), 'base64');
      const path = resolve(destination, name + '.webp');
      if (process.env.PROOFS) writeFileSync(resolve(process.env.PROOFS, name + '.png'), bytes);
      execFileSync(
        process.env.FFMPEG || 'ffmpeg',
        [
          '-hide_banner',
          '-loglevel',
          'error',
          '-y',
          '-i',
          'pipe:0',
          '-vf',
          'scale=' + out + ':-2:flags=lanczos+accurate_rnd',
          '-c:v',
          'libwebp',
          '-compression_level',
          '6',
          '-quality',
          '91',
          '-pix_fmt',
          'yuv420p',
          path,
        ],
        { input: bytes },
      );
      console.log('Wrote', path);
    }
  },
  { html },
);
