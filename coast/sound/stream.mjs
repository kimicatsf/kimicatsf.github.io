import { Motor } from './kernel.mjs';

// Single producer. All WebAssembly memory stays on the rendering thread.
// This transport is also used by the fallback on older embedded browsers.
export class Stream {
  constructor(motor) {
    this.motor = motor;
    this.next = new Float32Array(motor.state.length);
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
    if (msg.length !== this.next.length) return;
    if (this.clear) {
      this.next.set(msg);
      this.wait = true;
    } else {
      this.motor.state.set(msg);
      this.life = this.age;
    }
  }
  play(l, r) {
    if (this.level === 0) {
      if (this.wait) {
        this.motor.api.reset(this.motor.rate);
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
    this.motor.play(l, r);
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
