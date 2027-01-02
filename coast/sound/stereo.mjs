import { media, binary } from '../view/media.mjs';
import { Snapshot } from './snapshot.mjs';
import { Motor } from './kernel.mjs';
import { Stream, workletSource } from './stream.mjs';
import { switchSound } from './switches.mjs';

async function samples() {
  // A missing optional ambience bank must not silence the powertrain.
  const [response, bank] = await Promise.all([
    fetch(media('audio.wasm')),
    binary('ambience.bin').catch(() => null),
  ]);
  if (!response.ok) throw Error('Cannot load audio');
  const module = await WebAssembly.compile(await response.arrayBuffer());
  return { module, bank };
}

async function liveNode(ctx, data, fail) {
  // A file: document can have an opaque origin. Inline the three closed
  // definitions so an offline worklet has no URL to fetch across origins.
  const src = 'data:text/javascript;charset=utf-8,' + encodeURIComponent(workletSource());
  await ctx.audioWorklet.addModule(src);
  const node = new AudioWorkletNode(ctx, 'coast-field', {
    numberOfInputs: 0,
    numberOfOutputs: 1,
    outputChannelCount: [2],
    processorOptions: data,
  });
  node.onprocessorerror = fail;
  return node;
}

function localNode(ctx, { module, bank }) {
  const stream = new Stream(new Motor(module, ctx.sampleRate, bank));
  const node = ctx.createScriptProcessor(1024, 0, 2);
  node.onaudioprocess = (event) => {
    const b = event.outputBuffer;
    stream.play(b.getChannelData(0), b.getChannelData(1));
  };
  return { node, stream };
}

export function soundView(venue, options = {}, extra = {}) {
  const { stage } = venue;
  return {
    seat: options.seat,
    back: options.back,
    look: options.look,
    ambient: options.ambient,
    effects: options.effects,
    engine: options.engine,
    terrain: venue.terrain,
    climate: stage.conditions,
    camera: stage.camera,
    bells: stage.bells,
    flock: venue.gulls.flock,
    ...extra,
  };
}

// Separate the audio graph from the simulation. The page calls wake
// directly in the activation event, even if the assets are still loading.
export class Stereo {
  constructor(warn = () => {}) {
    this.snapshot = new Snapshot();
    this.seen = new WeakSet();
    this.warn = warn;
    this.volume = 0.77;
    this.buffers = new Map();
    this.kind = 'idle';
    this.muted = false;
    this.silent = false;
    this.playing = false;
    this.error = false;
    this.disposed = false;
  }
  preload() {
    this.data ??= samples().catch(() => null);
    return this.data;
  }
  fail() {
    if (this.disposed) return;
    this.kind = 'off';
    if (!this.error) this.warn();
    this.error = true;
  }
  wake() {
    if (this.disposed || this.muted || this.error) return;
    this.silent = false;
    try {
      if (!this.ctx) {
        const Device = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Device) return this.fail();
        let ctx;
        try {
          ctx = new Device({ latencyHint: 'interactive', sampleRate: 48000 });
        } catch {
          ctx = new Device();
        }
        this.ctx = ctx;
        const gain = (this.gain = ctx.createGain());
        gain.gain.value = this.volume;
        gain.connect(ctx.destination);
        this.ready = this.connect(ctx).catch(() => this.fail());
      }
      const ctx = this.ctx;
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      this.adjust();
    } catch {
      this.fail();
    }
    return this.ready;
  }
  async connect(ctx) {
    this.kind = 'loading';
    const data = await this.preload();
    if (!data) return this.fail();
    if (this.disposed) return;
    const fallback = () => {
      if (this.disposed || this.kind === 'buffer') return;
      try {
        if (this.node) {
          this.node.onprocessorerror = null;
          this.node.disconnect();
          this.node.port?.close();
        }
        const result = localNode(ctx, data);
        this.node = result.node;
        this.output = (msg) => result.stream.read(msg);
        this.node.connect(this.gain);
        this.kind = 'buffer';
      } catch {
        this.output = null;
        this.fail();
      }
    };
    if (!ctx.audioWorklet || !globalThis.AudioWorkletNode) return fallback();
    try {
      const node = await liveNode(ctx, data, fallback);
      if (this.disposed || this.kind === 'buffer') {
        node.port.close();
        return;
      }
      this.node = node;
      this.output = (msg) => node.port.postMessage(msg);
      node.connect(this.gain);
      this.kind = 'worklet';
    } catch {
      fallback();
    }
  }
  adjust() {
    if (this.gain && !this.disposed) {
      const on = !(this.muted || this.silent);
      this.gain.gain.setTargetAtTime(on ? this.volume : 0, this.ctx.currentTime, 0.012);
    }
  }
  set(volume, muted = false) {
    this.volume = Math.max(0, Math.min(volume, 1));
    this.muted = muted;
    if (!volume || muted) this.pause();
    this.adjust();
  }
  attach(session) {
    this.session = session;
    this.reset();
    if (this.seen.has(session)) return;
    this.seen.add(session);
    session.stepHooks.push((r) => {
      if (this.session === session && !this.disposed) this.snapshot.tick(r);
    });
    session.resetHooks.push(() => {
      if (this.session === session) this.reset();
    });
  }
  reset() {
    this.snapshot.reset();
    this.output?.(0);
    this.ratio = null;
    this.playing = false;
  }
  pause() {
    if (this.playing) this.output?.(null);
    this.playing = false;
  }
  hide() {
    this.silent = true;
    this.pause();
    this.adjust();
    if (this.ctx?.state === 'running') this.ctx.suspend().catch(() => {});
  }
  update(view) {
    if (!this.session) return;
    if (!this.output || this.silent || this.muted || !this.volume || this.ctx.state !== 'running') {
      this.snapshot.clear();
      return;
    }
    this.playing = true;
    const ratio = view.slow ?? 1;
    if (ratio !== this.ratio || this.lastOutput !== this.output) {
      this.output(ratio);
      this.ratio = ratio;
      this.lastOutput = this.output;
    }
    this.output(this.snapshot.take(this.session.race, view));
  }
  prepare(which, channels) {
    if (!this.ctx || this.disposed || this.buffers.has(which)) return;
    const clip = this.ctx.createBuffer(channels.length, channels[0].length, this.ctx.sampleRate);
    channels.forEach((x, i) => clip.copyToChannel(x, i));
    this.buffers.set(which, clip);
  }
  cue(which) {
    const ctx = this.ctx;
    if (!ctx || this.disposed || this.muted || this.silent || !this.volume) return;
    if (which === 'purr') {
      this.purr ??= binary('purr.bin')
        .then((bytes) => {
          const x = new Float32Array(bytes.length);
          for (let i = 0; i < x.length; i++) {
            const k = (bytes[i] - 128) / 127;
            x[i] = k * Math.abs(k);
          }
          const clip = ctx.createBuffer(1, x.length, 24000);
          clip.copyToChannel(x, 0);
          return clip;
        })
        .catch(() => null);
      const when = ctx.currentTime;
      this.purr.then((b) => {
        if (!b || ctx.currentTime - when > 0.8 || this.disposed || this.muted || this.silent) return;
        if (ctx.currentTime < this.purring) return;
        this.purring = ctx.currentTime + b.duration - 0.075;
        this.emit(b);
      });
      return;
    }
    if (!this.buffers.has(which)) {
      const x = switchSound(which, ctx.sampleRate);
      if (!x) return;
      this.prepare(which, [x]);
    }
    this.emit(this.buffers.get(which));
  }
  emit(buffer) {
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.gain);
    source.start();
  }
  dispose() {
    this.disposed = true;
    this.session = null;
    this.output = null;
    if (this.node) {
      this.node.disconnect();
      this.node.port?.close();
      if (this.kind === 'buffer') this.node.onaudioprocess = null;
    }
    this.ctx?.close().catch(() => {});
  }
}
