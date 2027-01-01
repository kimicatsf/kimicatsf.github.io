import { Motor } from './kernel.mjs';

// Single producer. All WebAssembly memory stays on the rendering thread.
// This transport is also used by the fallback on older embedded browsers.
export class Stream {
  constructor(motor) {
    this.motor = motor;
    this.next = new Float32Array(motor.state.length);
    this.ratio = 1;
    this.phase = 0;
    this.left = new Float32Array(2048);
    this.right = new Float32Array(2048);
    this.l0 = this.r0 = this.l1 = this.r1 = 0;
    this.fade = 1 / (0.014 * motor.rate);
    this.level = 0;
    this.life = 0;
    this.age = Math.round(0.253 * motor.rate);
    this.clear = false;
    this.wait = false;
  }
  read(msg) {
    if (msg == null || msg === 0) {
      this.life = 0;
      this.wait = false;
      if (msg === 0) this.clear = true;
      return;
    }
    if (msg === 1 || msg === 2 || msg === 4) {
      if (msg !== this.ratio) {
        this.ratio = msg;
        this.phase = 0;
      }
      return;
    }
    if (msg.length !== this.next.length) return;
    if (this.clear) {
      this.next.set(msg);
      this.wait = true;
    } else {
      this.motor.state.set(msg);
      this.life = this.age;
    }
  }
  // Slow the entire mix by an integer ratio. Generating fewer samples
  // per audio quantum preserves the simulated Doppler shift and the
  // physical lengths of echoes. Interpolate across block edges too.
  render(l, r) {
    const { motor, ratio, left, right } = this;
    if (ratio === 1) {
      motor.play(l, r);
      this.l1 = l[l.length - 1];
      this.r1 = r[r.length - 1];
      return;
    }
    let { phase, l0, l1, r0, r1 } = this;
    for (let k = 0; k < l.length; k += left.length) {
      const n = Math.min(left.length, l.length - k);
      const count = Math.ceil((phase + n) / ratio) - Number(phase > 0);
      if (count) motor.play(left, right, 0, count);
      let j = 0;
      for (let i = 0; i < n; i++) {
        if (!phase) {
          l0 = l1;
          r0 = r1;
          l1 = left[j];
          r1 = right[j++];
        }
        const u = (phase + 1) / ratio;
        l[k + i] = l0 + (l1 - l0) * u;
        r[k + i] = r0 + (r1 - r0) * u;
        phase = (phase + 1) % ratio;
      }
    }
    this.l0 = l0;
    this.l1 = l1;
    this.r0 = r0;
    this.r1 = r1;
    this.phase = phase;
  }
  play(l, r) {
    if (this.level === 0) {
      if (this.wait) {
        this.motor.api.reset(this.motor.rate);
        this.l0 = this.l1 = this.r0 = this.r1 = this.phase = 0;
        this.motor.state.set(this.next);
        this.clear = this.wait = false;
        this.life = this.age;
      }
      if (!this.life) {
        l.fill(0);
        r.fill(0);
        return;
      }
    }
    this.render(l, r);
    // A lost producer, including a suspended tab, must never leave an
    // engine at full throttle. Also ramp on an ordinary pause or reset.
    if (this.level < 1 || this.life < l.length) {
      let a = this.level;
      for (let i = 0; i < l.length; i++) {
        a = i < this.life ? Math.min(1, a + this.fade) : Math.max(0, a - this.fade);
        const k = a * a * (3 - 2 * a);
        l[i] *= k;
        r[i] *= k;
      }
      this.level = a;
    }
    this.life = Math.max(0, this.life - l.length);
  }
}

// Everything below runs inside the worklet global scope. Stringifying
// these three closed definitions supports an offline page with no server.
/* global AudioWorkletProcessor, sampleRate, registerProcessor */
function install(Synth, Voice) {
  class Processor extends AudioWorkletProcessor {
    constructor(options) {
      super();
      const { module, bank } = options.processorOptions;
      const stream = (this.stream = new Voice(new Synth(module, sampleRate, bank)));
      this.port.onmessage = (event) => stream.read(event.data);
    }
    process(inputs, outputs) {
      const channels = outputs[0];
      if (channels?.length === 2) this.stream.play(channels[0], channels[1]);
      return true;
    }
  }
  registerProcessor('coast-field', Processor);
}

export const workletSource = () => `(${install})(${Motor},${Stream})`;
