'use strict';

/**
 * SoundFX — Hybrid Studio-Recorded CC0 Audio Samples (bundled offline in /sfx/)
 * + Web Audio API Tabletop SFX & Master DynamicsCompressor.
 * CC0 Firearm/Impact Audio Sources: OpenGameArt & Kenney.nl (public domain).
 */
class SoundFX {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuf = null;
    this.muted = false;
    this.eng = null;
    this.samples = new Map();
    this.loadingStarted = false;
  }

  _ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 16;
      comp.ratio.value = 5;
      comp.attack.value = 0.003;
      comp.release.value = 0.14;

      const outGain = this.ctx.createGain();
      outGain.gain.value = 0.92;
      comp.connect(outGain);
      outGain.connect(this.ctx.destination);
      this.master = comp;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.loadingStarted) {
      this._preloadSamples(this.ctx);
    }
    return this.ctx;
  }

  _preloadSamples(ctx) {
    this.loadingStarted = true;
    const files = {
      pistol:  '/sfx/shot-pistol-1.mp3',
      smg1:    '/sfx/shot-smg-1.mp3',
      smg2:    '/sfx/shot-smg-2.mp3',
      shotgun: '/sfx/shot-shotgun-1.mp3',
      rocket:  '/sfx/shot-rpg-1.mp3',
      sniper:  '/sfx/shot-sniper-1.mp3',
      cannon:  '/sfx/shot-cannon-1.mp3',
      hit:     '/sfx/impact-metal-1.mp3',
      wall:    '/sfx/impact-brick-1.mp3',
      water:   '/sfx/impact-water-1.mp3',
      pickup:  '/sfx/reload-rifle.mp3'
    };
    for (const [key, url] of Object.entries(files)) {
      fetch(url)
        .then(r => (r.ok ? r.arrayBuffer() : null))
        .then(buf => (buf ? ctx.decodeAudioData(buf.slice(0)) : null))
        .then(audioBuf => { if (audioBuf) this.samples.set(key, audioBuf); })
        .catch(() => {});
    }
  }

  _playSample(key, gainVal = 0.7, pan = 0, rate = 1.0, rateJitter = 0.05) {
    const ctx = this._ensure();
    if (!ctx) return false;
    const buf = this.samples.get(key);
    if (!buf) return false;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const jitter = 1 + (Math.random() - 0.5) * 2 * rateJitter;
    src.playbackRate.value = Math.max(0.4, Math.min(2.0, rate * jitter));

    const g = ctx.createGain();
    g.gain.value = Math.max(0.01, Math.min(1.4, gainVal));
    src.connect(g);
    this._out(ctx, g, pan);
    src.start(ctx.currentTime);
    return true;
  }

  _getNoiseBuffer(ctx) {
    if (!this.noiseBuf || this.noiseBuf.sampleRate !== ctx.sampleRate) {
      const len = ctx.sampleRate * 2;
      this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        d[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.42) * 1.35));
      }
    }
    return this.noiseBuf;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.engine(-1);
    return this.muted;
  }

  _out(ctx, node, pan = 0) {
    const dest = this.master || ctx.destination;
    if (!ctx.createStereoPanner || Math.abs(pan) < 0.02) {
      node.connect(dest);
      return;
    }
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-0.85, Math.min(0.85, pan));
    node.connect(p);
    p.connect(dest);
  }

  _tone(freq, duration, type = 'sine', gainVal = 0.14, delay = 0, freqEnd = null) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    this._out(ctx, gain, 0);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  // ---- Tabletop Games SFX (Words, Fruits, Cards) ----
  cardFlip() { this._tone(420, 0.06, 'triangle', 0.09, 0, 620); }
  cardPlace() {
    this._tone(210, 0.08, 'triangle', 0.16, 0, 120);
    this._tone(540, 0.05, 'sine', 0.08, 0.015, 440);
  }
  buzzerSlap() {
    this._tone(330, 0.07, 'square', 0.08, 0, 480);
    this._tone(660, 0.11, 'triangle', 0.12, 0.04, 780);
  }
  tick(urgent = false) { this._tone(urgent ? 880 : 620, 0.045, 'sine', urgent ? 0.11 : 0.06, 0); }
  timeoutBuzzer() {
    this._tone(175, 0.38, 'sawtooth', 0.14, 0, 155);
    this._tone(182, 0.38, 'sawtooth', 0.12, 0, 160);
  }
  challengeWhistle() {
    this._tone(740, 0.12, 'triangle', 0.14, 0, 960);
    this._tone(960, 0.18, 'triangle', 0.14, 0.13, 720);
  }
  errorShake() { this._tone(200, 0.12, 'sawtooth', 0.09, 0, 140); }
  cardTap() { this._tone(480, 0.045, 'triangle', 0.09, 0, 360); }
  yourTurn() {
    this._tone(587.33, 0.11, 'triangle', 0.13, 0);
    this._tone(880.0, 0.18, 'triangle', 0.13, 0.09);
  }
  drawPenalty() {
    this._tone(280, 0.11, 'sawtooth', 0.11, 0, 210);
    this._tone(210, 0.16, 'sawtooth', 0.11, 0.11, 150);
  }
  skipPass() {
    this._tone(360, 0.09, 'triangle', 0.11, 0, 680);
    this._tone(680, 0.08, 'sine', 0.08, 0.06, 480);
  }
  wildSuit() {
    this._tone(523.25, 0.09, 'triangle', 0.11, 0);
    this._tone(659.25, 0.09, 'triangle', 0.11, 0.06);
    this._tone(783.99, 0.14, 'triangle', 0.12, 0.12);
  }
  autoDraw() { this._tone(240, 0.09, 'triangle', 0.1, 0, 165); }

  // ---- Synth Fallbacks & Sub-Bass Layer Helpers ----
  _burst(opts) {
    const ctx = this._ensure();
    if (!ctx) return;
    const {
      dur = 0.15, fStart = 1800, fEnd = 220, gain = 0.3,
      pan = 0, type = 'lowpass', q = 1.0, delay = 0, attack = 0.004
    } = opts;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this._getNoiseBuffer(ctx);
    const offset = Math.random() * 1.1;

    const flt = ctx.createBiquadFilter();
    flt.type = type;
    flt.Q.value = q;
    flt.frequency.setValueAtTime(Math.max(40, fStart), now);
    flt.frequency.exponentialRampToValueAtTime(Math.max(40, fEnd), now + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, gain), now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(flt);
    flt.connect(g);
    this._out(ctx, g, pan);
    src.start(now, offset, dur + 0.03);
  }

  _punch(opts) {
    const ctx = this._ensure();
    if (!ctx) return;
    const {
      fStart = 150, fEnd = 40, dur = 0.16, gain = 0.32,
      pan = 0, type = 'sine', delay = 0, attack = 0.003
    } = opts;
    const now = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, fStart), now);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), now + dur);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, gain), now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    o.connect(g);
    this._out(ctx, g, pan);
    o.start(now);
    o.stop(now + dur + 0.02);
  }

  // ---- Real Studio-Recorded CC0 Tank & Weapon Audio (with instant synth fallback!) ----
  battle(name, v = 1, pan = 0) {
    const vol = Math.max(0.08, Math.min(1.0, v));
    switch (name) {
      case 'pistol':
        if (!this._playSample('pistol', 0.65 * vol, pan, 0.92, 0.06)) {
          this._burst({ dur: 0.11, fStart: 2200, fEnd: 320, gain: 0.34 * vol, pan, type: 'bandpass' });
          this._punch({ fStart: 165, fEnd: 46, dur: 0.14, gain: 0.38 * vol, pan });
        }
        break;

      case 'smg': {
        const take = Math.random() < 0.5 ? 'smg1' : 'smg2';
        if (!this._playSample(take, 0.48 * vol, pan, 1.04, 0.06)) {
          this._burst({ dur: 0.055, fStart: 2800, fEnd: 750, gain: 0.24 * vol, pan, type: 'bandpass' });
          this._punch({ fStart: 195, fEnd: 72, dur: 0.05, gain: 0.22 * vol, pan, type: 'triangle' });
        }
        break;
      }

      case 'shotgun':
        if (!this._playSample('shotgun', 0.85 * vol, pan, 0.96, 0.05)) {
          this._burst({ dur: 0.26, fStart: 2400, fEnd: 240, gain: 0.52 * vol, pan, type: 'lowpass' });
          this._punch({ fStart: 125, fEnd: 34, dur: 0.24, gain: 0.5 * vol, pan });
        }
        break;

      case 'rocket':
        if (!this._playSample('rocket', 0.82 * vol, pan, 1.0, 0.05)) {
          this._punch({ fStart: 140, fEnd: 44, dur: 0.16, gain: 0.36 * vol, pan });
          this._burst({ dur: 0.38, fStart: 520, fEnd: 1750, gain: 0.28 * vol, pan, type: 'bandpass' });
        }
        break;

      case 'sniper':
        if (!this._playSample('sniper', 0.88 * vol, pan, 1.0, 0.04)) {
          this._burst({ dur: 0.07, fStart: 5400, fEnd: 1600, gain: 0.44 * vol, pan, type: 'highpass' });
          this._punch({ fStart: 230, fEnd: 38, dur: 0.26, gain: 0.48 * vol, pan });
        }
        break;

      case 'boom':
        // Real cannon blast pitched down for massive tank explosion + sub-bass shockwave!
        this._playSample('cannon', 0.95 * vol, pan, 0.72, 0.08);
        this._punch({ fStart: 88, fEnd: 22, dur: 0.52, gain: 0.55 * vol, pan });
        break;

      case 'hit':
        if (!this._playSample('hit', 0.62 * vol, pan, 1.0, 0.09)) {
          this._burst({ dur: 0.085, fStart: 1850, fEnd: 650, gain: 0.24 * vol, pan, type: 'bandpass', q: 3.5 });
        }
        break;

      case 'wall':
        if (!this._playSample('wall', 0.55 * vol, pan, 0.95, 0.08)) {
          this._burst({ dur: 0.1, fStart: 780, fEnd: 140, gain: 0.22 * vol, pan, type: 'lowpass' });
        }
        break;

      case 'water':
        this._playSample('water', 0.42 * vol, pan, 1.05, 0.12);
        break;

      case 'dash':
        this._burst({ dur: 0.22, fStart: 420, fEnd: 1850, gain: 0.2 * vol, pan, type: 'bandpass', q: 1.4, attack: 0.025 });
        break;

      case 'pickup':
        if (!this._playSample('pickup', 0.65 * vol, pan, 1.05, 0.04)) {
          this._punch({ fStart: 520, fEnd: 920, dur: 0.1, gain: 0.15 * vol, pan, type: 'triangle' });
        }
        break;

      case 'cryo':
        this._burst({ dur: 0.16, fStart: 4200, fEnd: 1100, gain: 0.24 * vol, pan, type: 'bandpass', q: 3.0 });
        this._punch({ fStart: 980, fEnd: 420, dur: 0.15, gain: 0.2 * vol, pan, type: 'triangle' });
        break;

      case 'freeze':
        this._burst({ dur: 0.36, fStart: 5200, fEnd: 900, gain: 0.32 * vol, pan, type: 'bandpass', q: 2.2 });
        this._punch({ fStart: 1320, fEnd: 380, dur: 0.28, gain: 0.22 * vol, pan, type: 'sine' });
        break;

      case 'mine':
        this._playSample('pickup', 0.45 * vol, pan, 0.72, 0.04);
        this._punch({ fStart: 320, fEnd: 640, dur: 0.09, gain: 0.16 * vol, pan, type: 'triangle', delay: 0.04 });
        break;

      case 'flag_take':
        this._tone(587.33, 0.1, 'triangle', 0.15 * vol, 0);
        this._tone(880.0, 0.16, 'triangle', 0.16 * vol, 0.08);
        break;

      case 'flag_return':
        this._tone(523.25, 0.1, 'triangle', 0.14 * vol, 0);
        this._tone(659.25, 0.14, 'triangle', 0.15 * vol, 0.08);
        break;

      case 'flag_score':
        this._tone(523.25, 0.12, 'triangle', 0.16 * vol, 0);
        this._tone(659.25, 0.12, 'triangle', 0.16 * vol, 0.09);
        this._tone(783.99, 0.14, 'triangle', 0.17 * vol, 0.18);
        this._tone(1046.5, 0.28, 'triangle', 0.18 * vol, 0.27);
        break;

      default:
        break;
    }
  }

  // Gentle muffled engine rumble ONLY when moving (silent at rest so it never annoys!)
  engine(ratio) {
    if (ratio <= 0.08 || this.muted) {
      if (this.eng) {
        try {
          this.eng.g.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
          if (ratio < 0) {
            const { o1, o2 } = this.eng;
            setTimeout(() => { try { o1.stop(); o2.stop(); } catch (_) {} }, 120);
            this.eng = null;
          }
        } catch (_) {}
      }
      return;
    }
    const ctx = this._ensure();
    if (!ctx) return;
    if (!this.eng) {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o1.type = 'triangle';
      o2.type = 'sine';
      f.type = 'lowpass';
      f.frequency.value = 105;
      g.gain.value = 0.0001;
      o1.connect(f); o2.connect(f); f.connect(g);
      this._out(ctx, g, 0);
      o1.start(); o2.start();
      this.eng = { o1, o2, f, g };
    }
    const r = Math.min(1, ratio);
    const now = ctx.currentTime;
    this.eng.o1.frequency.setTargetAtTime(38 + r * 26, now, 0.1);
    this.eng.o2.frequency.setTargetAtTime(57 + r * 38, now, 0.1);
    this.eng.g.gain.setTargetAtTime(0.012 + r * 0.018, now, 0.1);
  }

  winFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this._tone(n, 0.24, 'triangle', 0.14, idx * 0.11);
    });
  }
}

window.soundFX = new SoundFX();
