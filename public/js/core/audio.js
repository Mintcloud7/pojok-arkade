// Satu AudioContext tunggal dipakai bersama oleh hub dan modul game.
export class AudioManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.menuGain = null;
    this.muted = false;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.85;
      this.masterGain.connect(this.ctx.destination);

      this.menuGain = this.ctx.createGain();
      this.menuGain.gain.value = 0.45;
      this.menuGain.connect(this.masterGain);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock() {
    return this.ensureContext();
  }

  isMuted() {
    return this.muted;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.02);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  playTone({ type = 'triangle', freqStart = 440, freqEnd = 440, duration = 0.09, volume = 0.25, delay = 0 }) {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;

    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, start);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), start + duration);
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain);
    gain.connect(this.menuGain);

    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  playTick() {
    this.playTone({ type: 'triangle', freqStart: 620, freqEnd: 460, duration: 0.055, volume: 0.22 });
  }

  playWhoosh() {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;

    const duration = 0.19;
    const start = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, start);
    filter.frequency.exponentialRampToValueAtTime(1600, start + duration);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.24, start + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.menuGain);

    src.start(start);
    src.stop(start + duration + 0.02);
    this.playTone({ type: 'sine', freqStart: 360, freqEnd: 720, duration: 0.14, volume: 0.16 });
  }

  playJoinFanfare() {
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      this.playTone({
        type: 'triangle',
        freqStart: freq,
        freqEnd: freq,
        duration: 0.14,
        volume: 0.22,
        delay: i * 0.065
      });
    });
  }

  playReady() {
    this.playTone({ type: 'sine', freqStart: 587.33, freqEnd: 880, duration: 0.12, volume: 0.2 });
  }

  playCheer() {
    if (!this.ensureContext()) return;
    [659.25, 880].forEach((freq, idx) => {
      this.playTone({
        type: 'triangle',
        freqStart: freq,
        freqEnd: freq * 1.06,
        duration: 0.08,
        volume: 0.14,
        delay: idx * 0.055
      });
    });
  }

  playResult() {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((freq, i) => {
      this.playTone({
        type: 'triangle',
        freqStart: freq,
        freqEnd: freq,
        duration: 0.2,
        volume: 0.24,
        delay: i * 0.08
      });
    });
  }

  // Setiap modul game mendapat bus audio terpisah agar bisa diputus tuntas saat destroy().
  createGameBus() {
    const ctx = this.ensureContext();
    if (!ctx) {
      return {
        ctx: null,
        sfxGain: null,
        musicGain: null,
        isMuted: () => this.muted,
        disconnect: () => {}
      };
    }

    const sfxGain = ctx.createGain();
    sfxGain.gain.value = 0.72;
    sfxGain.connect(this.masterGain);

    const musicGain = ctx.createGain();
    musicGain.gain.value = 0.17;
    musicGain.connect(this.masterGain);

    return {
      ctx,
      sfxGain,
      musicGain,
      isMuted: () => this.muted,
      disconnect: () => {
        try {
          sfxGain.disconnect();
        } catch {
          // Abaikan jika node sudah terputus.
        }
        try {
          musicGain.disconnect();
        } catch {
          // Abaikan jika node sudah terputus.
        }
      }
    };
  }
}
