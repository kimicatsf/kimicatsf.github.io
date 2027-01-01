// Check the actual browser decode, lighting and visible parallax.
// Run with CHANNEL=chrome or BROWSER=webkit / BROWSER=firefox.
import assert from 'node:assert/strict';
import { visit } from './browser.mjs';

for (const compact of [false, true]) {
  const downloads = [];
  await visit(
    async (page) => {
      page.on('request', (r) => downloads.push(new URL(r.url()).pathname));
      const report = await page.evaluate(async (compact) => {
        const { Circuit } = await import('/coast/core/ground.mjs');
        const { Venue } = await import('/coast/view/venue.mjs');
        const road = new Circuit();
        const venue = new Venue(document.querySelector('canvas'), road, compact ? 'lite' : 'ultra', compact);
        await venue.load();
        const { stage: s, floor } = venue;
        const { image } = floor.uniforms.surfaceSheets.value;
        const { width: w, data } = image;
        // Check the sign and orientation against independent normal scans.
        // In a right-handed tangent plane normals oppose increasing height.
        const fit = [];
        for (let layer = 0; layer < 2; layer++) {
          const shape = [];
          for (const step of [4, 4 * w]) {
            const first = w * w * 4 * layer;
            let ab = 0,
              aa = 0,
              bb = 0;
            for (let j = 3; j < w - 3; j += 3)
              for (let i = 3; i < w - 3; i += 3) {
                const k = first + 4 * (j * w + i);
                const l = data[k] * 0.299 + data[k + 1] * 0.587 + data[k + 2] * 0.114;
                const a = data[k + (step === 4 ? 0 : 2)] - l;
                const b = data[k + 3 - 2 * step] - data[k + 3 + 2 * step];
                ab += a * b;
                aa += a * a;
                bb += b * b;
              }
            shape.push(+(ab / Math.max(1, Math.sqrt(aa * bb))).toFixed(3));
          }
          fit.push(shape);
        }
        const gl = s.renderer.getContext();
        const detail = s.uniforms.aggregateDetail,
          primary = detail.value;
        const cam = s.camera;
        s.resize(innerWidth, innerHeight, 1, true);
        s.sun(1.41, 0.477);
        const a = road.at(3649, 1.18),
          b = road.at(3665, 1.18);
        cam.position.set(a.px, a.h + 0.362, a.pz);
        cam.lookAt(b.px, b.h - 0.948, b.pz);
        cam.rotateY(0.41);
        cam.rotateX(-0.465);
        cam.fov = 53;
        cam.updateProjectionMatrix();
        const picture = (level) => {
          s.film.cut = true;
          detail.value = level;
          for (let i = 0; i < 6; i++) s.draw(1 / 60, 5);
          const h = Math.floor(innerHeight * 0.63);
          const output = new Uint8Array(innerWidth * h * 4);
          gl.readPixels(0, 0, innerWidth, h, gl.RGBA, gl.UNSIGNED_BYTE, output);
          return output;
        };
        picture(0);
        const off = picture(0),
          on = picture(primary);
        let changed = 0,
          total = 0;
        for (let i = 0; i < on.length; i += 4) {
          const delta =
            Math.abs(on[i] - off[i]) + Math.abs(on[i + 1] - off[i + 1]) + Math.abs(on[i + 2] - off[i + 2]);
          if (delta > 24) changed++;
          total += delta;
        }
        s.setQuality('lite');
        const low = detail.value;
        s.setQuality('ultra');
        return {
          fit,
          primary,
          low,
          restored: detail.value,
          w,
          layers: image.depth,
          changed: +((changed * 4) / on.length).toFixed(4),
          mad: +((total * 4) / (3 * on.length)).toFixed(3),
          error: gl.getError(),
        };
      }, compact);
      console.log(compact ? 'compact' : 'full', report);
      assert.equal(report.error, 0);
      assert.equal(report.w, compact ? 512 : 1024);
      assert.equal(report.layers, 3);
      assert.equal(report.primary, compact ? 0 : 1);
      assert.equal(report.low, 0);
      assert.equal(report.restored, report.primary);
      assert.equal(
        downloads.some((path) => path.endsWith('/heights.webp')),
        !compact,
      );
      if (compact)
        assert.deepEqual(report.fit, [
          [0, 0],
          [0, 0],
        ]);
      else {
        assert.ok(report.fit.flat().every((x) => x > 0.23));
        assert.ok(report.changed > 0.06);
      }
    },
    { html: '<canvas></canvas>', width: 960, height: 540 },
  );
}
