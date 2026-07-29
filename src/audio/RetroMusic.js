import { getSelectedMusic } from '../state.js';

/**
 * Garage + race background music:
 * - procedural synthwave (offline)
 * - optional SomaFM internet radio streams (HTMLAudioElement, no CORS required)
 */
export class RetroMusic {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.synthBus = null;
    this.started = false;
    this.enabled = true;
    this.muted = localStorage.getItem('neon-pass-mute') === '1';
    this.mode = 'off';
    this.intensity = 0.52;
    this._nodes = [];
    this._raf = 0;
    this._chord = 0;
    this._lastStep = -1;
    this._audioEl = null;
    this._streamIndex = 0;
    this._streamUrls = [];
    this._wantPlay = false;
    this._radioToken = 0;
    this._activeMusicId = null;
  }

  isMuted() {
    return this.muted;
  }

  setMuted(muted) {
    this.muted = !!muted;
    this._applyGain();
  }

  setIntensity(v) {
    this.intensity = Math.max(0, Math.min(1, v));
    this._applyGain();
  }

  async ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.ctx.destination);

    this.synthBus = this.ctx.createGain();
    this.synthBus.gain.value = 1;
    this.synthBus.connect(this.master);

    this._buildSynth();
    this._applyGain();
  }

  _radioVolume() {
    return this.muted ? 0 : Math.min(1, 0.55 * this.intensity);
  }

  _applyGain() {
    if (this.master && this.ctx) {
      const now = this.ctx.currentTime;
      const target =
        this.muted || !this._wantPlay || this.mode === 'off' || this.mode === 'radio'
          ? 0
          : 0.22 * this.intensity;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(target, now, 0.08);
    }
    if (this._audioEl) {
      this._audioEl.muted = false;
      this._audioEl.volume = this._radioVolume();
    }
  }

  _buildSynth() {
    const ctx = this.ctx;

    this.padGain = ctx.createGain();
    this.padGain.gain.value = 0.18;
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 900;
    padFilter.Q.value = 0.6;
    this.padGain.connect(padFilter);
    padFilter.connect(this.synthBus);

    this.padOsc = [];
    for (let i = 0; i < 3; i++) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = 110;
      const g = ctx.createGain();
      g.gain.value = 0.22;
      o.connect(g);
      g.connect(this.padGain);
      o.start();
      this.padOsc.push({ o, g });
      this._nodes.push(o, g);
    }

    this.bass = ctx.createOscillator();
    this.bass.type = 'triangle';
    this.bass.frequency.value = 55;
    this.bassGain = ctx.createGain();
    this.bassGain.gain.value = 0;
    const bassFilter = ctx.createBiquadFilter();
    bassFilter.type = 'lowpass';
    bassFilter.frequency.value = 280;
    this.bass.connect(this.bassGain);
    this.bassGain.connect(bassFilter);
    bassFilter.connect(this.synthBus);
    this.bass.start();
    this._nodes.push(this.bass, this.bassGain, bassFilter);

    this.arp = ctx.createOscillator();
    this.arp.type = 'square';
    this.arp.frequency.value = 220;
    this.arpGain = ctx.createGain();
    this.arpGain.gain.value = 0;
    const arpFilter = ctx.createBiquadFilter();
    arpFilter.type = 'bandpass';
    arpFilter.frequency.value = 1200;
    arpFilter.Q.value = 1.2;
    this.arp.connect(arpFilter);
    arpFilter.connect(this.arpGain);
    this.arpGain.connect(this.synthBus);
    this.arp.start();
    this._nodes.push(this.arp, this.arpGain, arpFilter);

    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuf = noiseBuf;
  }

  _pulseDrum(kind) {
    if (!this.ctx || this.mode !== 'synth') return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const g = ctx.createGain();
    const f = ctx.createBiquadFilter();
    if (kind === 'kick') {
      f.type = 'lowpass';
      f.frequency.value = 120;
      g.gain.value = 0.45;
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    } else {
      f.type = 'highpass';
      f.frequency.value = 5000;
      g.gain.value = 0.08;
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
    }
    src.connect(f);
    f.connect(g);
    g.connect(this.synthBus);
    src.start();
    src.stop(ctx.currentTime + 0.2);
  }

  async start() {
    this._wantPlay = true;
    await this.ensure();
    await this.applySelection(getSelectedMusic());
    if (!this.started) {
      this.started = true;
      this._tick();
    }
  }

  /** True once music was started and should keep going across UI / race. */
  isActive() {
    return !!this._wantPlay;
  }

  stop() {
    this._wantPlay = false;
    this._activeMusicId = null;
    this._stopRadio();
    this._applyGain();
  }

  async applySelection(entry) {
    if (!entry) entry = getSelectedMusic();
    const mode = entry.mode || 'off';
    const id = entry.id;

    // Keep the same station/synth playing when switching tabs or entering race
    if (id === this._activeMusicId && this._wantPlay) {
      if (mode === 'radio') {
        if (this._audioEl && !this._audioEl.paused) {
          this._applyGain();
          return;
        }
        // Same station, but autoplay was blocked / stream dropped — resume once
        this._applyGain();
        await this._startRadio();
        return;
      }
      if (mode === 'synth' && this.mode === 'synth') {
        this._applyGain();
        return;
      }
      if (mode === 'off' && this.mode === 'off') {
        this._applyGain();
        return;
      }
    }

    this._activeMusicId = id;
    this.mode = mode;

    if (mode === 'radio') {
      this._streamUrls = entry.streamUrls || [];
      this._streamIndex = 0;
      this._applyGain();
      if (this._wantPlay) await this._startRadio();
      else this._stopRadio();
    } else {
      this._stopRadio();
      this._applyGain();
      if (mode === 'synth' && this.ctx) this._setChord(0);
    }
  }

  _stopRadio() {
    this._radioToken += 1;
    const el = this._audioEl;
    this._audioEl = null;
    if (!el) return;
    el.onerror = null;
    el.onstalled = null;
    try {
      el.pause();
    } catch {
      /* */
    }
    try {
      el.removeAttribute('src');
      el.load();
    } catch {
      /* */
    }
  }

  async _startRadio() {
    if (!this._streamUrls.length || !this._wantPlay || this.mode !== 'radio') return;

    this._stopRadio();
    const token = this._radioToken;
    const urls = this._streamUrls;
    const maxTries = urls.length * 2;

    for (let attempt = 0; attempt < maxTries; attempt++) {
      if (token !== this._radioToken || !this._wantPlay || this.mode !== 'radio') return;

      const url = urls[attempt % urls.length];
      const el = new Audio();
      // Do NOT set crossOrigin — SomaFM playback works without WebAudio routing,
      // and CORS mode can silently break the element in some browsers.
      el.preload = 'auto';
      el.loop = false;
      el.muted = false;
      el.volume = this._radioVolume();
      el.src = url;
      this._audioEl = el;

      const failed = await new Promise((resolve) => {
        let settled = false;
        const fail = () => {
          if (settled) return;
          settled = true;
          resolve(true);
        };
        const ok = () => {
          if (settled) return;
          settled = true;
          resolve(false);
        };

        el.addEventListener('playing', ok, { once: true });
        el.addEventListener('error', fail, { once: true });
        // Icecast can take a moment; don't treat stall as hard fail immediately
        window.setTimeout(() => {
          if (!settled && el.readyState >= 2) ok();
        }, 4000);

        el.play().then(() => {
          // play() resolved — wait for playing or give it a beat
          window.setTimeout(() => {
            if (!settled && !el.paused) ok();
          }, 800);
        }).catch(fail);
      });

      if (token !== this._radioToken) return;

      if (!failed && this._audioEl === el && !el.paused) {
        this._streamIndex = attempt % urls.length;
        this._applyGain();
        return;
      }

      // try next mirror
      if (this._audioEl === el) {
        this._audioEl = null;
        try {
          el.pause();
          el.removeAttribute('src');
          el.load();
        } catch {
          /* */
        }
      }
    }
  }

  _setChord(i) {
    const chords = [
      [220.0, 261.63, 329.63],
      [174.61, 220.0, 349.23],
      [130.81, 164.81, 196.0],
      [196.0, 246.94, 293.66],
    ];
    const c = chords[i % chords.length];
    this._chord = i % chords.length;
    if (!this.padOsc || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.padOsc.forEach((p, idx) => {
      p.o.frequency.setTargetAtTime(c[idx], now, 0.12);
    });
    this.bass.frequency.setTargetAtTime(c[0] / 2, now, 0.08);
  }

  _tick = () => {
    this._raf = requestAnimationFrame(this._tick);
    if (!this.ctx || !this._wantPlay || this.mode !== 'synth' || this.muted) return;

    const bpm = 108;
    const stepDur = 60 / bpm / 2;
    const t = this.ctx.currentTime;
    const step = Math.floor(t / stepDur);

    if (step === this._lastStep) return;
    this._lastStep = step;

    if (step % 16 === 0) this._setChord(this._chord + 1);

    const arpScale = [0, 3, 7, 12, 7, 3, 0, -5];
    const base = this.padOsc?.[0]?.o.frequency.value || 220;
    const semi = arpScale[step % arpScale.length];
    const freq = base * Math.pow(2, semi / 12);
    this.arp.frequency.setTargetAtTime(freq, t, 0.01);
    this.arpGain.gain.cancelScheduledValues(t);
    this.arpGain.gain.setValueAtTime(0.05, t);
    this.arpGain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

    if (step % 2 === 0) {
      this.bassGain.gain.cancelScheduledValues(t);
      this.bassGain.gain.setValueAtTime(0.28, t);
      this.bassGain.gain.exponentialRampToValueAtTime(0.04, t + 0.22);
      this._pulseDrum('kick');
    }
    if (step % 2 === 1) this._pulseDrum('hat');
  };

  dispose() {
    cancelAnimationFrame(this._raf);
    this._stopRadio();
    this._nodes.forEach((n) => {
      try {
        n.stop?.();
      } catch {
        /* */
      }
      try {
        n.disconnect?.();
      } catch {
        /* */
      }
    });
    this._nodes = [];
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
