class PcmTapProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buf = new Float32Array(4800);
    this.n = 0;
    this.recording = false;
    this.port.onmessage = (event) => {
      const msg = event.data;
      const cmd = typeof msg === 'string' ? msg : msg && msg.cmd;
      if (cmd === 'start') {
        this.recording = true;
        this.n = 0;
        return;
      }
      if (cmd === 'pause') {
        this.recording = false;
        return;
      }
      if (cmd === 'resume') {
        this.recording = true;
        return;
      }
      if (cmd === 'flush') {
        if (this.n > 0) {
          const copy = this.buf.slice(0, this.n);
          this.n = 0;
          this.port.postMessage(copy, [copy.buffer]);
        }
        this.port.postMessage({ flushed: msg && msg.id });
      }
    };
  }

  process(inputs) {
    if (!this.recording) return true;
    const channels = inputs[0];
    const first = channels && channels[0];
    if (!first || !first.length) return true;
    const frames = first.length;
    const mixed = new Float32Array(frames);
    const count = channels.length || 1;
    for (let c = 0; c < channels.length; c += 1) {
      const ch = channels[c];
      if (!ch) continue;
      for (let i = 0; i < frames; i += 1) mixed[i] += ch[i] || 0;
    }
    if (count > 1) {
      for (let i = 0; i < frames; i += 1) mixed[i] /= count;
    }
    let i = 0;
    while (i < mixed.length) {
      const space = this.buf.length - this.n;
      const take = Math.min(space, mixed.length - i);
      this.buf.set(mixed.subarray(i, i + take), this.n);
      this.n += take;
      i += take;
      if (this.n === this.buf.length) {
        const copy = this.buf.slice(0);
        this.port.postMessage(copy, [copy.buffer]);
        this.n = 0;
      }
    }
    return true;
  }
}

registerProcessor('pcm-tap', PcmTapProcessor);
