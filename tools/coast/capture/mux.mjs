// This small adapter and Mediabunny are bundled separately from the
// driving code. The browser imports them only when a driver opens Clips.
import {
  AudioBufferSource,
  BufferTarget,
  CanvasSource,
  EncodedAudioPacketSource,
  EncodedPacket,
  Mp4OutputFormat,
  Output,
  WebMOutputFormat,
  canEncodeAudio,
  canEncodeVideo,
} from 'mediabunny';

const stereo = { numberOfChannels: 2, sampleRate: 48000, bitrate: 192000 };
const formats = [
  { ext: 'mp4', type: 'video/mp4', picture: 'avc', audio: 'aac' },
  { ext: 'webm', type: 'video/webm', picture: 'vp9', audio: 'opus' },
  { ext: 'webm', type: 'video/webm', picture: 'vp8', audio: 'opus' },
];
export async function available({ width, height, bitrate, fps }, sound, webm = false) {
  if (!globalThis.VideoEncoder || !globalThis.VideoFrame) return null;
  for (const kind of formats) {
    if (webm && kind.ext !== 'webm') continue;
    try {
      if (sound && (!globalThis.AudioEncoder || !(await canEncodeAudio(kind.audio, stereo)))) continue;
      if (await canEncodeVideo(kind.picture, { width, height, bitrate, frameRate: fps })) return kind;
    } catch {
      /* Check the next container on this device. */
    }
  }
  return null;
}
// A browser can encode Opus but lack a decoder for the round-trip
// priming probe. Opus carries its own sample offset (RFC 7845 §5.1).
// Count whole packets from that offset. Some encoders have already
// subtracted it from all timestamps after the first and others have not.
async function opus(bank, samples) {
  const packets = [];
  let failed;
  const enc = new AudioEncoder({
    output: (chunk, metadata) => packets.push([EncodedPacket.fromEncodedChunk(chunk), metadata]),
    error: (err) => {
      failed = err;
    },
  });
  try {
    enc.configure({ codec: 'opus', ...stereo });
    const hz = stereo.sampleRate;
    for (let t = 0; t < samples.length; t += hz / 4) {
      const n = Math.min(hz / 4, samples.length - t);
      const data = new Float32Array(n * 2);
      for (let ch = 0; ch < 2; ch++) data.set(samples.getChannelData(ch).subarray(t, t + n), n * ch);
      const piece = new AudioData({
        format: 'f32-planar',
        numberOfFrames: n,
        numberOfChannels: 2,
        sampleRate: hz,
        timestamp: Math.round((t * 1e6) / hz),
        data,
      });
      try {
        enc.encode(piece);
      } finally {
        piece.close();
      }
    }
    await enc.flush();
    if (failed) throw failed;
    const head = packets[0]?.[1]?.decoderConfig?.description;
    if (!head) throw Error('Opus identification missing');
    const bytes = new Uint8Array(head.buffer ?? head, head.byteOffset ?? 0, head.byteLength);
    if (bytes.length < 19 || new TextDecoder().decode(bytes.subarray(0, 8)) !== 'OpusHead')
      throw Error('Invalid Opus header');
    let at = -(bytes[10] + 256 * bytes[11]);
    for (const [packet, metadata] of packets) {
      const count = Math.round(packet.duration * hz);
      if (!count) throw Error('Unknown Opus frame duration');
      await bank.add(packet.clone({ timestamp: at / hz, duration: count / hz }), metadata);
      at += count;
    }
    if (at < samples.length - 960) throw Error('Incomplete sound');
  } finally {
    if (enc.state !== 'closed') enc.close();
  }
}
export function movie(screen, spec, kind, sound) {
  const { fps, bitrate, frames } = spec;
  const mp4 = kind.ext === 'mp4',
    target = new BufferTarget();
  const output = new Output({
    format: mp4 ? new Mp4OutputFormat({ fastStart: 'in-memory' }) : new WebMOutputFormat(),
    target,
  });
  const stamps = [];
  const video = new CanvasSource(screen, {
    codec: kind.picture,
    bitrate,
    keyFrameInterval: 1.5,
    latencyMode: 'quality',
    onEncodedPacket(packet) {
      stamps.push(Math.round(packet.timestamp * fps));
    },
  });
  output.addVideoTrack(video, { frameRate: fps });
  const bank = sound
    ? mp4
      ? new AudioBufferSource({ codec: kind.audio, bitrate: stereo.bitrate })
      : new EncodedAudioPacketSource('opus')
    : null;
  if (bank) output.addAudioTrack(bank);
  let closed = false;
  return {
    start: () => output.start(),
    frame: (i, key) => video.add(i / fps, 1 / fps, key ? { keyFrame: true } : undefined),
    async finish(samples) {
      video.close();
      if (bank) {
        if (mp4) await bank.add(samples);
        else await opus(bank, samples);
        bank.close();
      }
      await output.finalize();
      closed = true;
      if (
        stamps.length !== frames ||
        stamps.sort((a, b) => a - b).some((s, i) => s !== i) ||
        !target.buffer?.byteLength
      )
        throw Error('An encoded frame was dropped');
      return new Blob([target.buffer], { type: kind.type });
    },
    async cancel() {
      if (closed) return;
      closed = true;
      try {
        await output.cancel();
      } catch {
        /* The encoder has already closed. */
      }
    },
  };
}
