import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mix, sat } from '../../../coast/core/math.mjs';

export function bakeVisibility(groups, rays, extra = new Float32Array(0)) {
  if (!rays) return;
  const cache = mkdtempSync(join(tmpdir(), 'coast-visibility-'));
  try {
    const target = join(cache, 'bake');
    execFileSync(process.env.CXX || 'c++', [
      '-std=c++20',
      '-O3',
      '-pthread',
      fileURLToPath(new URL('visibility.cpp', import.meta.url)),
      '-o',
      target,
    ]);
    let count = 0,
      faces = 0;
    for (const b of groups) {
      count += b.p.length / 3;
      if (!b.flags.transparent) faces += b.indices.length / 3;
    }
    const positions = new Float32Array(count * 3);
    const indices = new Uint32Array(faces * 3);
    const samples = new Float32Array(count * 6 + extra.length);
    let first = 0,
      base = 0;
    for (const b of groups) {
      positions.set(b.p, first * 3);
      const n = b.p.length / 3;
      // Move corner samples a short way inside each face. Otherwise a bolt
      // at a corner can darken an entire broad sheet of sunlit metal.
      const weights = new Uint8Array(n);
      const delta = new Float32Array(b.p.length);
      for (let i = 0; i < b.indices.length; i++) {
        const j = b.indices[i],
          k = b.indices[i - (i % 3) + ((i + 1) % 3)],
          l = b.indices[i - (i % 3) + ((i + 2) % 3)];
        if (!b.flags.transparent) indices[base++] = j + first;
        weights[j]++;
        for (let c = 0; c < 3; c++)
          delta[j * 3 + c] += (b.p[k * 3 + c] + b.p[l * 3 + c] - 2 * b.p[j * 3 + c]) / 3;
      }
      for (let i = 0; i < n; i++) {
        const inv = 1 / Math.max(1, weights[i]);
        const u = (i + first) * 6;
        const length = inv * Math.hypot(delta[i * 3], delta[i * 3 + 1], delta[i * 3 + 2]);
        const t = inv * mix(0.19, 0.056, sat(length / 5));
        for (let c = 0; c < 3; c++) {
          samples[u + c] = b.p[3 * i + c] + delta[i * 3 + c] * t;
          samples[u + c + 3] = b.n[3 * i + c];
        }
      }
      first += n;
    }
    samples.set(extra, count * 6);
    const input = Buffer.concat(
      [new Uint32Array([count, faces, samples.length / 6]), positions, indices, samples].map((a) =>
        Buffer.from(a.buffer, a.byteOffset, a.byteLength),
      ),
    );
    const bytes = execFileSync(target, [String(rays)], { input, maxBuffer: samples.length + 16384 });
    if (bytes.length !== samples.length / 6) throw Error('Missing visibility samples');
    let j = 0;
    for (const b of groups) {
      // Smooth only corners meeting on the same plane. A hard outward
      // crease has two different sky hemispheres and must remain split.
      let shared;
      const at = (i) =>
        [b.p[i], b.p[i + 1], b.p[i + 2], b.n[i], b.n[i + 1], b.n[i + 2]]
          .map((v) => Math.round(v * 1000))
          .join('/');
      if (b.flags.smooth) {
        shared = new Map();
        for (let k = 0; k < b.p.length; k += 3) {
          const key = at(k),
            m = bytes[j + k / 3];
          let v = shared.get(key);
          if (!v) {
            v = [0, 0, 0];
            shared.set(key, v);
          }
          v[0] += m;
          v[1]++;
          v[2] = Math.max(v[2], m);
        }
      }
      for (let i = 8; i < b.ink.length; i += 9) {
        let value = bytes[j++];
        if (shared) {
          const [sum, n, hi] = shared.get(at((i - 8) / 3));
          value = mix(sum / n, hi, 0.29);
        }
        value = mix(1, value / 255, b.flags.ambient ?? 0.88);
        b.ink[i] = Math.round(b.ink[i] * (0.115 + 0.885 * value ** 1.25));
      }
    }
    return bytes.subarray(count);
  } finally {
    rmSync(cache, { recursive: true, force: true });
  }
}
