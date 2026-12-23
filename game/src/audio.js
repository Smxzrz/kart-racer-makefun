// All sound is synthesised with WebAudio: a puttering engine whose pitch follows
// speed, item jingles, boost whooshes, countdown beeps and a little sunset bassline.
// Nothing loads from the network; audio starts on the first click or key press.

export class KartAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.musicTimer = 0;
    this.noteIndex = 0;
  }

  ensureStarted() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    // Engine: two detuned saws through a lowpass, pitch set every frame.
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    const sub = this.ctx.createOscillator();
    sub.type = 'square';
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter);
    sub.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    sub.start();
    this.subOsc = sub;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  updateEngine(speedPct, racing, dt) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const freq = 55 + speedPct * 165;
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
    this.subOsc.frequency.setTargetAtTime(freq / 2, t, 0.05);
    this.engineGain.gain.setTargetAtTime(racing ? 0.05 + speedPct * 0.05 : 0, t, 0.1);
    if (racing && !this.muted) this.updateMusic(dt);
  }

  // A lazy four-chord sunset loop: bass note plus a soft pluck on the off-beat.
  updateMusic(dt) {
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 0.42;
    const roots = [110, 87.3, 130.8, 98]; // A2 F2 C3 G2
    const bar = Math.floor(this.noteIndex / 8) % 4;
    const step = this.noteIndex % 8;
    this.noteIndex++;
    if (step % 2 === 0) this.tone(roots[bar], 0.34, 'triangle', 0.16);
    if (step === 3 || step === 6) this.tone(roots[bar] * 3, 0.22, 'sine', 0.07);
    if (step === 7) this.tone(roots[bar] * 4, 0.18, 'sine', 0.05);
  }

  tone(freq, seconds, type = 'sine', volume = 0.15, delay = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + seconds);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  noise(seconds, volume = 0.12, filterFreq = 1600) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * seconds, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(t);
  }

  /** Play the sound for a race event string emitted by the simulation. */
  playEvent(event) {
    if (!this.ctx || this.muted) return;
    switch (event) {
      case 'countBeep': this.tone(440, 0.16, 'square', 0.12); break;
      case 'countGo': this.tone(880, 0.45, 'square', 0.16); this.noise(0.4, 0.06, 2400); break;
      case 'itemPickup': [660, 880, 1320].forEach((f, i) => this.tone(f, 0.12, 'sine', 0.14, i * 0.06)); break;
      case 'itemReady': this.tone(1046, 0.18, 'triangle', 0.16); break;
      case 'boost': case 'padBoost': case 'driftBoost': case 'driftBoostBig': case 'tailwind':
        this.noise(0.55, 0.16, 900); this.tone(220, 0.5, 'sawtooth', 0.06, 0, 660); break;
      case 'shield': this.tone(520, 0.3, 'sine', 0.14, 0, 780); break;
      case 'shieldPop': this.noise(0.25, 0.14, 3000); this.tone(900, 0.2, 'sine', 0.1, 0, 300); break;
      case 'slick': this.tone(300, 0.25, 'sine', 0.1, 0, 120); break;
      case 'buoy': this.tone(500, 0.4, 'triangle', 0.12, 0, 1200); break;
      case 'playerSpin': this.tone(700, 0.7, 'square', 0.1, 0, 140); this.noise(0.5, 0.1, 700); break;
      case 'rivalSpin': this.tone(600, 0.3, 'square', 0.05, 0, 200); break;
      case 'bump': this.noise(0.15, 0.16, 400); this.tone(90, 0.15, 'sine', 0.18); break;
      case 'driftStart': this.noise(0.35, 0.07, 2000); break;
      case 'lap': [523, 659, 784].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.15, i * 0.09)); break;
      case 'finalLap': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.16, i * 0.1)); break;
      case 'finish':
        [523, 659, 784, 1046, 784, 1046].forEach((f, i) => this.tone(f, 0.32, 'triangle', 0.17, i * 0.16));
        break;
      case 'shortcut': [784, 1046].forEach((f, i) => this.tone(f, 0.14, 'sine', 0.13, i * 0.07)); break;
      case 'click': this.tone(700, 0.07, 'triangle', 0.1); break;
      default: break;
    }
  }
}
