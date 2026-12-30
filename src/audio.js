export class GameAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
    this.engine = null;
    this.started = false;
  }

  async unlock() {
    if (this.started) {
      if (this.ctx?.state === 'suspended') await this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.7;
    this.master.connect(this.ctx.destination);

    this.engine = this.makeEngine();
    this.wind = this.makeNoise(0.0, 800);
    this.nitro = this.makeNoise(0.0, 1800);
    this.started = true;
    if (this.ctx.state === 'suspended') await this.ctx.resume();
  }

  makeEngine() {
    const ctx = this.ctx;
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const oscC = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscB.type = 'square';
    oscC.type = 'triangle';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    oscA.connect(filter);
    oscB.connect(filter);
    oscC.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    oscA.start();
    oscB.start();
    oscC.start();
    return { oscA, oscB, oscC, filter, gain };
  }

  makeNoise(vol, freq) {
    const ctx = this.ctx;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start();
    return { gain, filter };
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.setTargetAtTime(muted ? 0 : 0.7, this.ctx.currentTime, 0.03);
  }

  update({ speed, throttle, nitro, racing }) {
    if (!this.started || !this.engine) return;
    const t = this.ctx.currentTime;
    const rpm = 70 + speed * 7.5 + throttle * 40;
    this.engine.oscA.frequency.setTargetAtTime(rpm, t, 0.05);
    this.engine.oscB.frequency.setTargetAtTime(rpm * 0.5, t, 0.05);
    this.engine.oscC.frequency.setTargetAtTime(rpm * 1.5, t, 0.05);
    this.engine.filter.frequency.setTargetAtTime(500 + speed * 18 + throttle * 400, t, 0.08);
    const eg = racing ? 0.045 + throttle * 0.05 + Math.min(speed, 50) * 0.0012 : 0.012;
    this.engine.gain.gain.setTargetAtTime(eg, t, 0.08);
    this.wind.gain.gain.setTargetAtTime(racing ? Math.min(0.08, speed * 0.0016) : 0, t, 0.1);
    this.nitro.gain.gain.setTargetAtTime(nitro ? 0.09 : 0, t, 0.05);
  }

  blip(freq = 520, dur = 0.08, type = 'square') {
    if (!this.started || this.muted) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.value = 0.05;
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g);
    g.connect(this.master);
    o.start();
    o.stop(ctx.currentTime + dur);
  }

  thud() {
    this.blip(90, 0.18, 'sawtooth');
  }

  suspend() {
    this.ctx?.suspend();
  }

  resume() {
    this.ctx?.resume();
  }
}
