// Also used by offline capture. The worklet module can be installed from
// the local single-file edition without fetching any additional scripts.
export class Motor {
  constructor(module, sampleRate, bank) {
    const api = (this.api = new WebAssembly.Instance(module).exports);
    this.rate = sampleRate;
    this.max = api.stride();
    const mem = api.memory.buffer;
    this.state = new Float32Array(mem, api.inputs(), api.size());
    this.left = new Float32Array(mem, api.outputs(), this.max);
    this.right = new Float32Array(mem, api.outputs() + this.max * 4, this.max);
    if (bank) {
      if (bank.length !== api.samples()) throw Error('Damaged ambient samples');
      const samples = new Float32Array(mem, api.bank(), bank.length);
      for (let i = 0; i < bank.length; i++) {
        const x = (bank[i] - 128) / 127;
        samples[i] = x * Math.abs(x);
      }
    }
    api.reset(sampleRate);
  }
  play(l, r, from = 0, to = l.length) {
    for (let i = from; i < to; i += this.max) {
      const n = Math.min(this.max, to - i);
      this.api.render(n);
      for (let j = 0; j < n; j++) {
        l[i + j] = this.left[j];
        r[i + j] = this.right[j];
      }
    }
  }
}
