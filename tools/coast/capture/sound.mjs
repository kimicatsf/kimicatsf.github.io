// Render the identical input vectors at 48 kHz through the shipped DSP.
// 800 stereo samples per video frame. The recorder sets no wall clock.
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { Motor } from '../../../coast/sound/kernel.mjs';
import { WORDS } from '../../../coast/sound/snapshot.mjs';
import { fps } from './recorder.mjs';
const sampleRate = 48000,
  period = sampleRate / fps;
const source = (name) => readFileSync(new URL('../../../coast/media/' + name, import.meta.url));

export function mix(input) {
  const bytes = readFileSync(input);
  if (bytes.byteLength % (WORDS * 4)) throw Error('Invalid sound buffer');
  const packets = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
  const instance = new WebAssembly.Module(source('audio.wasm'));
  const motor = new Motor(instance, sampleRate, gunzipSync(source('ambience.bin')));
  if (motor.state.length !== WORDS) throw Error('Mismatched engine');
  const l = new Float32Array(period),
    r = new Float32Array(period);
  const out = new Float32Array((period * 2 * packets.length) / WORDS);
  for (let i = 0, a = 0; i < packets.length; i += WORDS) {
    motor.state.set(packets.subarray(i, i + WORDS));
    motor.play(l, r);
    for (let n = 0; n < period; n++) {
      out[a++] = l[n];
      out[a++] = r[n];
    }
  }
  return out;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [file, dest] = process.argv.slice(2);
  const data = mix(file);
  const count = data.length / (period * 2);
  let peak = 0;
  for (const x of data) peak = Math.max(peak, Math.abs(x));
  if (!Number.isFinite(peak) || !peak) throw Error('Missing or invalid samples');
  console.log(count, 'frames, seconds', count / fps, 'peak', peak.toFixed(5));
  writeFileSync(dest, Buffer.from(data.buffer));
}
