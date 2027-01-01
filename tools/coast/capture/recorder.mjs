// Capture the browser's WebGL image and its transparent instruments, on
// one timebase. VideoEncoder can finish frames out of order. Keep packet
// order, and test its timestamps for holes and duplicates before muxing.
// This recorder is for development. No encoder ships with the website.
import { Snapshot } from '../../../coast/sound/snapshot.mjs';
import { soundView } from '../../../coast/sound/stereo.mjs';

export const fps = 60;
export const stamp = (i) => Math.round((i * 1e6) / fps);

function collapse(blocks) {
  const size = blocks.reduce((n, b) => n + b.byteLength, 0);
  const out = new Uint8Array(size);
  let k = 0;
  for (const b of blocks) {
    out.set(b, k);
    k += b.byteLength;
  }
  blocks.length = 0;
  if (out.toBase64) return out.toBase64();
  let string = '';
  for (let i = 0; i < size; i += 16384) string += String.fromCharCode(...out.subarray(i, i + 16384));
  return btoa(string);
}

export class Recorder {
  constructor(g, width, height) {
    this.g = g;
    const screen = (this.screen = document.createElement('canvas'));
    screen.width = width;
    screen.height = height;
    this.ctx = screen.getContext('2d', { alpha: false });
    this.mic = new Snapshot();
    this.time = [];
    this.audio = [];
    this.video = [];
    this.count = 0;
  }
  async open(bitrate = 56000000, hardwareAcceleration = 'no-preference') {
    const { width, height } = this.screen;
    const config = {
      codec: width * height <= 1920 * 1080 ? 'avc1.64002a' : 'avc1.640034',
      width,
      height,
      bitrate,
      framerate: fps,
      latencyMode: 'quality',
      hardwareAcceleration,
      avc: { format: 'annexb' },
    };
    const support = await VideoEncoder.isConfigSupported(config);
    if (!support.supported) throw Error('Unsupported video format');
    this.codec = new VideoEncoder({
      output: (chunk, meta) => {
        if (meta?.decoderConfig) this.format = meta.decoderConfig.colorSpace;
        const packet = new Uint8Array(chunk.byteLength);
        chunk.copyTo(packet);
        this.video.push(packet);
        this.time.push(chunk.timestamp);
      },
      error: (e) => (this.error = e),
    });
    this.codec.configure(config);
    return support.config;
  }
  listen(session) {
    this.attached = session;
    this.mic.reset();
    session.stepHooks.push((r) => {
      if (this.attached === session) this.mic.tick(r);
    });
    session.resetHooks.push(() => {
      if (this.attached === session) this.mic.reset();
    });
  }
  async capture(options = {}, layer) {
    const { codec, ctx, screen, g } = this;
    const { session: s, drive: d, dom } = g;
    const { width: w, height: h } = screen;
    ctx.drawImage(dom.view, 0, 0, w, h);
    if (options.hud) ctx.drawImage(dom.instruments, 0, 0, w, h);
    if (layer) layer(ctx, w, h, this.count);
    const view = soundView(d.venue, g.p, {
      back: g.controls.back,
      look: g.controls.look,
      external: !!d.venue.shot?.external,
      ...options.sound,
    });
    const state = this.mic.take(s.race, view);
    this.audio.push(new Uint8Array(state.buffer).slice());
    const i = this.count++;
    const frame = new VideoFrame(screen, { timestamp: stamp(i), duration: stamp(i + 1) - stamp(i) });
    codec.encode(frame, { keyFrame: !!options.key || i % (fps * 2) === 0 });
    frame.close();
    if (codec.encodeQueueSize > 13) {
      await Promise.race([
        new Promise((resolve) => codec.addEventListener('dequeue', resolve, { once: true })),
        new Promise((resolve) => setTimeout(resolve, 265)),
      ]);
    }
    if (this.error) throw this.error;
  }
  async pull(last = false) {
    if (last) {
      await this.codec.flush();
      if (this.error) throw this.error;
      this.codec.close();
      this.attached = null;
      if (
        this.count !== this.time.length ||
        [...this.time].sort((a, b) => a - b).some((v, i) => v !== stamp(i))
      )
        throw Error('A frame is missing');
    }
    return {
      picture: collapse(this.video),
      audio: collapse(this.audio),
      frame: this.count,
      packets: this.time.length,
      color: this.format,
      ordered: last ? this.time.every((t, i) => t === stamp(i)) : undefined,
    };
  }
}
