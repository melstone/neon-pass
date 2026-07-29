/**
 * High-rev race-car / open-wheel style engine scream (procedural Web Audio).
 */
export class EngineAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.engineGain = null;
    this.screamFilter = null;
    this.midFilter = null;
    this.osc1 = null;
    this.osc2 = null;
    this.osc3 = null;
    this.noiseSrc = null;
    this.noiseGain = null;
    this.whine = null;
    this.pulse = null;
    this.started = false;
    this.enabled = true;
    this.muted = localStorage.getItem('neon-pass-mute') === '1';
    this._nodes = [];
  }

  isMuted() {
    return this.muted;
  }

  setMuted(muted) {
    this.muted = !!muted;
    localStorage.setItem('neon-pass-mute', this.muted ? '1' : '0');
    if (this.master && this.ctx) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.85, now, 0.05);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  async ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      return;
    }

    const Ctx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new Ctx();

    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.85;
    this.master.connect(this.ctx.destination);

    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.003;
    comp.release.value = 0.12;
    comp.connect(this.master);

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineGain.connect(comp);

    // Upper band — capped so it stays aggressive, not squeaky
    this.screamFilter = this.ctx.createBiquadFilter();
    this.screamFilter.type = 'bandpass';
    this.screamFilter.frequency.value = 900;
    this.screamFilter.Q.value = 0.9;
    this.screamFilter.connect(this.engineGain);

    // Mid aggression
    this.midFilter = this.ctx.createBiquadFilter();
    this.midFilter.type = 'lowpass';
    this.midFilter.frequency.value = 900;
    this.midFilter.Q.value = 0.7;
    const midGain = this.ctx.createGain();
    midGain.gain.value = 0.7;
    this.midFilter.connect(midGain);
    midGain.connect(this.engineGain);

    const makeOsc = (type, freq, gainVal, dest) => {
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.value = gainVal;
      osc.connect(g);
      g.connect(dest);
      return osc;
    };

    // Layered mid/high stack — race feel without piercing whistle
    this.osc1 = makeOsc('sawtooth', 140, 0.1, this.screamFilter);
    this.osc2 = makeOsc('triangle', 280, 0.07, this.screamFilter);
    this.osc3 = makeOsc('triangle', 210, 0.16, this.midFilter);

    // Soft overtone (kept quiet)
    this.whine = this.ctx.createOscillator();
    this.whine.type = 'sine';
    this.whine.frequency.value = 600;
    const whineGain = this.ctx.createGain();
    whineGain.gain.value = 0.025;
    const whineBP = this.ctx.createBiquadFilter();
    whineBP.type = 'bandpass';
    whineBP.frequency.value = 1100;
    whineBP.Q.value = 1.6;
    this.whine.connect(whineGain);
    whineGain.connect(whineBP);
    whineBP.connect(this.engineGain);

    // Exhaust / induction noise
    const bufferSize = this.ctx.sampleRate * 1.5;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    this.noiseSrc = this.ctx.createBufferSource();
    this.noiseSrc.buffer = buffer;
    this.noiseSrc.loop = true;

    const noiseBP = this.ctx.createBiquadFilter();
    noiseBP.type = 'bandpass';
    noiseBP.frequency.value = 700;
    noiseBP.Q.value = 0.7;

    this.noiseGain = this.ctx.createGain();
    this.noiseGain.gain.value = 0.1;

    this.noiseSrc.connect(noiseBP);
    noiseBP.connect(this.noiseGain);
    this.noiseGain.connect(this.engineGain);

    // Fast cylinder / gear pulse into scream Q-ish energy via mid gain
    this.pulse = this.ctx.createOscillator();
    this.pulse.type = 'sine';
    this.pulse.frequency.value = 18;
    const pulseGain = this.ctx.createGain();
    pulseGain.gain.value = 0.04;
    this.pulse.connect(pulseGain);
    pulseGain.connect(midGain.gain);

    this.osc1.start();
    this.osc2.start();
    this.osc3.start();
    this.whine.start();
    this.noiseSrc.start();
    this.pulse.start();
    this.started = true;
    this._nodes = [this.osc1, this.osc2, this.osc3, this.whine, this.noiseSrc, this.pulse];

    if (this.ctx.state === 'suspended') await this.ctx.resume();
  }

  start() {
    this.enabled = true;
    this.ensure().catch(() => {});
  }

  stop() {
    this.enabled = false;
    if (!this.ctx || !this.engineGain) return;
    const now = this.ctx.currentTime;
    this.engineGain.gain.cancelScheduledValues(now);
    this.engineGain.gain.setTargetAtTime(0, now, 0.08);
  }

  /**
   * @param {{ speedNorm: number, throttle: number, brake: number, gear: number }} p
   */
  update(p) {
    if (!this.enabled || !this.started || !this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});

    const speed = Math.max(0, Math.min(1, p.speedNorm ?? 0));
    const throttle = Math.max(0, Math.min(1, p.throttle ?? 0.5));
    const brake = Math.max(0, Math.min(1, p.brake ?? 0));
    const gear = Math.max(1, p.gear ?? 1);

    // Race-car curve — higher than street, but not piercing whistle range
    const rpm = 0.2 + speed * 0.55 + throttle * 0.35 - brake * 0.12;
    const rpmC = Math.max(0.15, Math.min(1, rpm));
    const gearShift = 1 + (gear - 1) * 0.03;
    const base = (95 + rpmC * 420) * gearShift;

    const now = this.ctx.currentTime;
    const t = 0.055;
    this.osc1.frequency.setTargetAtTime(base, now, t);
    this.osc2.frequency.setTargetAtTime(base * 2.0, now, t);
    this.osc3.frequency.setTargetAtTime(base * 1.34, now, t);
    this.whine.frequency.setTargetAtTime(base * 2.4 + 120, now, t);
    this.screamFilter.frequency.setTargetAtTime(550 + rpmC * 900 + throttle * 180, now, 0.07);
    this.midFilter.frequency.setTargetAtTime(500 + rpmC * 700, now, 0.08);
    this.pulse.frequency.setTargetAtTime(10 + rpmC * 22, now, 0.1);

    const load = 0.25 + throttle * 0.5 + speed * 0.25 - brake * 0.2;
    const vol = Math.max(0.06, Math.min(0.4, 0.1 + load * 0.28));
    this.engineGain.gain.setTargetAtTime(this.muted ? 0 : vol, now, 0.06);

    if (this.noiseGain) {
      this.noiseGain.gain.setTargetAtTime(0.07 + throttle * 0.09 + speed * 0.05, now, 0.09);
    }
  }

  dispose() {
    try {
      this._nodes.forEach((n) => n.stop?.());
      this.ctx?.close();
    } catch {
      /* ignore */
    }
    this.ctx = null;
    this.started = false;
    this._nodes = [];
  }
}
