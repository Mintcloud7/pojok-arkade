// Modul ES NEON DRIFT: refactor dari referensi neon-drift dengan Three.js 3D WebGL & kontrak POJOK ARKADE.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { getTrackById } from './tracks.js';

const GAME_CONFIG = {
  TOTAL_LAPS: 3,
  POINTS_BY_RANK: [10, 6, 3, 1],

  MAX_SPEED: 325,
  ACCELERATION: 380,
  NORMAL_GRIP: 13.5,
  DRIFT_GRIP: 6.2,
  DRIFT_DECEL: 14,
  TURN_SPEED: 2.55,
  STEER_RAMP_IN: 6.8,
  STEER_RAMP_OUT: 11.5,
  STEER_CURVE_EXP: 1.45,
  TRACK_FLOW_ASSIST: 0.22,
  DRIFT_BASE_TURN: 2.05,
  DRIFT_TIGHT_TURN: 3.35,
  DRIFT_WIDE_TURN: 0.52,
  DRIFT_VISUAL_SLIP: 0.44,
  DRIFT_EXIT_BOOST: 78,
  CORNER_SPEED_TRIM: 0.14,

  NITRO_DURATION: 2.2,
  NITRO_SPEED_MULT: 1.43,
  NITRO_ACCEL_BONUS: 420,
  NITRO_MIN_CHARGE: 20,
  NITRO_DRIFT_CHARGE_RATE: 54,
  NITRO_PASSIVE_CHARGE: 4,

  CAR_RADIUS: 15,
  WALL_SLOWDOWN: 0.88,
  WALL_ALIGN_ASSIST: 7.5,
  OFF_TRACK_RESPAWN_MULT: 2.1,
  SHIELD_DURATION: 5.0,
  OVERDRIVE_DURATION: 4.5,
  OVERDRIVE_SPEED_MULT: 1.28,
  EMP_RADIUS: 260,
  EMP_SLOW_DURATION: 1.65,
  BOOST_PAD_DURATION: 0.9,
  BOOST_PAD_SPEED_MULT: 1.38,
  ITEM_RESPAWN_TIME: 6.5,
  OIL_SPIN_DURATION: 1.05,
  OIL_LIFETIME: 15.0,
  FINISH_GRACE_SECONDS: 15
};

const TRAIL_MAX_POINTS = 34;
const SPARK_POOL_SIZE = 280;

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function damp(a, b, lambda, dt) {
  return a + (b - a) * (1 - Math.exp(-lambda * dt));
}

function wrapAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

function formatOrdinal(rank) {
  if (rank === 1) return '1ST';
  if (rank === 2) return '2ND';
  if (rank === 3) return '3RD';
  return `${rank}TH`;
}

function formatTime(sec) {
  if (!Number.isFinite(sec)) return 'DNF';
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  const whole = Math.floor(rem);
  const hundredths = Math.floor((rem - whole) * 100);
  const mm = mins > 0 ? `${mins}:` : '';
  const ss = mins > 0 ? String(whole).padStart(2, '0') : String(whole);
  return `${mm}${ss}.${String(hundredths).padStart(2, '0')}d`;
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Synthesizer audio memakai AudioContext tunggal dari hub agar bebas kebocoran node.
class NeonDriftAudio {
  constructor(audioBus) {
    this.bus = audioBus;
    this.paused = false;

    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.engineFilter = null;

    this.driftSource = null;
    this.driftGain = null;
    this.driftFilter = null;

    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmNextNoteTime = 0;
    this.bgmPlaying = false;

    this.setupContinuousNodes();
  }

  get ctx() {
    return this.bus?.ctx || null;
  }

  get muted() {
    return !this.bus || this.bus.isMuted();
  }

  setupContinuousNodes() {
    const ctx = this.ctx;
    if (!ctx || !this.bus.sfxGain) return;

    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 340;

    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0001;

    this.engineOsc1 = ctx.createOscillator();
    this.engineOsc1.type = 'sawtooth';
    this.engineOsc1.frequency.value = 68;

    this.engineOsc2 = ctx.createOscillator();
    this.engineOsc2.type = 'triangle';
    this.engineOsc2.frequency.value = 136;

    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.bus.sfxGain);

    this.engineOsc1.start();
    this.engineOsc2.start();

    const noiseLen = ctx.sampleRate * 2;
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }

    this.driftSource = ctx.createBufferSource();
    this.driftSource.buffer = noiseBuf;
    this.driftSource.loop = true;

    this.driftFilter = ctx.createBiquadFilter();
    this.driftFilter.type = 'bandpass';
    this.driftFilter.frequency.value = 1450;
    this.driftFilter.Q.value = 3.6;

    this.driftGain = ctx.createGain();
    this.driftGain.gain.value = 0.0001;

    this.driftSource.connect(this.driftFilter);
    this.driftFilter.connect(this.driftGain);
    this.driftGain.connect(this.bus.sfxGain);
    this.driftSource.start();
  }

  updateDriveAudio(active, speedRatio, driftIntensity) {
    const ctx = this.ctx;
    if (!ctx || !this.engineGain || !this.driftGain) return;
    const now = ctx.currentTime;
    if (!active || this.paused || this.muted) {
      this.engineGain.gain.setTargetAtTime(0.0001, now, 0.06);
      this.driftGain.gain.setTargetAtTime(0.0001, now, 0.05);
      return;
    }

    const clampedSpeed = clamp(speedRatio, 0, 1.5);
    const baseFreq = 62 + clampedSpeed * 128;
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.99, now, 0.04);
    this.engineFilter.frequency.setTargetAtTime(260 + clampedSpeed * 900, now, 0.05);
    this.engineGain.gain.setTargetAtTime(0.08 + clampedSpeed * 0.06, now, 0.06);

    const clampedDrift = clamp(driftIntensity, 0, 1);
    this.driftFilter.frequency.setTargetAtTime(1200 + clampedDrift * 850, now, 0.05);
    this.driftGain.gain.setTargetAtTime(clampedDrift > 0.05 ? clampedDrift * 0.16 : 0.0001, now, 0.04);
  }

  playCountdown(isGo) {
    const ctx = this.ctx;
    if (!ctx || !this.bus.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    const freqs = isGo ? [523.25, 659.25, 783.99] : [440];
    const dur = isGo ? 0.36 : 0.16;

    freqs.forEach((f) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isGo ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(f, now);

      gain.gain.setValueAtTime(0.18 / freqs.length, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(gain);
      gain.connect(this.bus.sfxGain);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    });
  }

  playNitro() {
    const ctx = this.ctx;
    if (!ctx || !this.bus.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.35);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(300, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.35);

    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.bus.sfxGain);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  playCollision(intensity = 0.6) {
    const ctx = this.ctx;
    if (!ctx || !this.bus.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    const clamped = clamp(intensity, 0.2, 1);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145 * clamped + 55, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.14);

    gain.gain.setValueAtTime(0.32 * clamped, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.bus.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playCheckpoint() {
    const ctx = this.ctx;
    if (!ctx || !this.bus.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.setValueAtTime(987.77, now + 0.055);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.bus.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  playPickup() {
    const ctx = this.ctx;
    if (!ctx || !this.bus.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    [587.33, 880].forEach((n, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n, now + idx * 0.05);
      gain.gain.setValueAtTime(0.16, now + idx * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.14);
      osc.connect(gain);
      gain.connect(this.bus.sfxGain);
      osc.start(now + idx * 0.05);
      osc.stop(now + idx * 0.05 + 0.16);
    });
  }

  playOilSpin() {
    const ctx = this.ctx;
    if (!ctx || !this.bus.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.linearRampToValueAtTime(120, now + 0.25);
    osc.frequency.linearRampToValueAtTime(240, now + 0.4);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(gain);
    gain.connect(this.bus.sfxGain);
    osc.start(now);
    osc.stop(now + 0.44);
  }

  playEmp() {
    const ctx = this.ctx;
    if (!ctx || !this.bus.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(860, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.42);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(gain);
    gain.connect(this.bus.sfxGain);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  playOverdrive() {
    const ctx = this.ctx;
    if (!ctx || !this.bus.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    [392.0, 523.25, 659.25, 783.99].forEach((freq, i) => {
      const t = now + i * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(this.bus.sfxGain);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  playFinish() {
    const ctx = this.ctx;
    if (!ctx || !this.bus.sfxGain || this.muted) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const start = now + i * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.18, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
      osc.connect(gain);
      gain.connect(this.bus.sfxGain);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  startBgm() {
    const ctx = this.ctx;
    if (!ctx || !this.bus.musicGain || this.bgmPlaying) return;
    this.bgmPlaying = true;
    this.bgmStep = 0;
    this.bgmNextNoteTime = ctx.currentTime + 0.08;

    const stepDur = 60 / 118 / 4;
    const bassNotes = [
      55.0, 55.0, 55.0, 55.0, 55.0, 55.0, 55.0, 55.0,
      43.65, 43.65, 43.65, 43.65, 43.65, 43.65, 43.65, 43.65,
      65.41, 65.41, 65.41, 65.41, 65.41, 65.41, 65.41, 65.41,
      49.0, 49.0, 49.0, 49.0, 49.0, 49.0, 49.0, 49.0
    ];
    const leadNotes = [
      440, 0, 523.25, 0, 659.25, 0, 523.25, 0,
      349.23, 0, 440, 0, 523.25, 0, 440, 0,
      523.25, 0, 659.25, 0, 783.99, 0, 659.25, 0,
      392.0, 0, 493.88, 0, 587.33, 0, 493.88, 0
    ];

    this.bgmTimer = window.setInterval(() => {
      const c = this.ctx;
      if (!c || c.state !== 'running' || this.paused || this.muted || !this.bus.musicGain) return;
      if (this.bgmNextNoteTime < c.currentTime - 0.15) {
        this.bgmNextNoteTime = c.currentTime + 0.04;
      }

      while (this.bgmNextNoteTime < c.currentTime + 0.14) {
        const step = this.bgmStep % 32;
        const time = this.bgmNextNoteTime;

        if (step % 2 === 0) {
          const osc = c.createOscillator();
          const filter = c.createBiquadFilter();
          const gain = c.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(bassNotes[step], time);
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(520, time);
          filter.frequency.exponentialRampToValueAtTime(140, time + stepDur * 1.8);
          gain.gain.setValueAtTime(0.24, time);
          gain.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 1.85);
          osc.connect(filter);
          filter.connect(gain);
          gain.connect(this.bus.musicGain);
          osc.start(time);
          osc.stop(time + stepDur * 1.9);
        }

        if (step % 4 === 0) {
          const kOsc = c.createOscillator();
          const kGain = c.createGain();
          kOsc.type = 'sine';
          kOsc.frequency.setValueAtTime(125, time);
          kOsc.frequency.exponentialRampToValueAtTime(38, time + 0.11);
          kGain.gain.setValueAtTime(0.35, time);
          kGain.gain.exponentialRampToValueAtTime(0.001, time + 0.13);
          kOsc.connect(kGain);
          kGain.connect(this.bus.musicGain);
          kOsc.start(time);
          kOsc.stop(time + 0.14);
        }

        if (step % 8 === 4) {
          const sOsc = c.createOscillator();
          const sGain = c.createGain();
          sOsc.type = 'triangle';
          sOsc.frequency.setValueAtTime(210, time);
          sOsc.frequency.exponentialRampToValueAtTime(95, time + 0.08);
          sGain.gain.setValueAtTime(0.18, time);
          sGain.gain.exponentialRampToValueAtTime(0.001, time + 0.1);
          sOsc.connect(sGain);
          sGain.connect(this.bus.musicGain);
          sOsc.start(time);
          sOsc.stop(time + 0.11);
        }

        const lead = leadNotes[step];
        if (lead > 0) {
          const lOsc = c.createOscillator();
          const lGain = c.createGain();
          lOsc.type = 'square';
          lOsc.frequency.setValueAtTime(lead, time);
          lGain.gain.setValueAtTime(0.07, time);
          lGain.gain.exponentialRampToValueAtTime(0.001, time + stepDur * 1.6);
          lOsc.connect(lGain);
          lGain.connect(this.bus.musicGain);
          lOsc.start(time);
          lOsc.stop(time + stepDur * 1.7);
        }

        this.bgmStep += 1;
        this.bgmNextNoteTime += stepDur;
      }
    }, 45);
  }

  pause() {
    this.paused = true;
    this.updateDriveAudio(false, 0, 0);
  }

  resume() {
    this.paused = false;
    if (this.ctx) {
      this.bgmNextNoteTime = this.ctx.currentTime + 0.08;
    }
  }

  destroy() {
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    this.bgmPlaying = false;

    const nodes = [
      this.engineOsc1,
      this.engineOsc2,
      this.driftSource,
      this.engineFilter,
      this.engineGain,
      this.driftFilter,
      this.driftGain
    ];
    for (const node of nodes) {
      if (!node) continue;
      if (typeof node.stop === 'function') {
        try {
          node.stop();
        } catch {
          // Node mungkin sudah berhenti.
        }
      }
      try {
        node.disconnect();
      } catch {
        // Abaikan jika sudah terputus.
      }
    }
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.driftSource = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.driftFilter = null;
    this.driftGain = null;
  }
}

// Engine renderer 3D Three.js dengan tekstur prosedural, bloom setengah resolusi, dan kualitas adaptif.
class Neon3DRenderer {
  constructor(canvasEl, perf) {
    this.canvas = canvasEl;
    this.perf = perf;

    const host = canvasEl.parentElement;
    this.viewportW = Math.max(320, host ? host.clientWidth : window.innerWidth);
    this.viewportH = Math.max(240, host ? host.clientHeight : Math.max(300, window.innerHeight - 62));

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070e1e);
    this.scene.fog = new THREE.FogExp2(0x070e1e, 0.00016);

    this.camera = new THREE.PerspectiveCamera(46, this.viewportW / Math.max(1, this.viewportH), 10, 14500);
    this.camera.position.set(0, 820, 520);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({
      canvas: canvasEl,
      antialias: true,
      powerPreference: 'high-performance'
    });

    const tier = perf ? perf.getTier() : 'high';
    this.useBloom = tier === 'high';
    this.currentDpr = this.computeDprForTier(tier);
    this.renderer.setPixelRatio(this.currentDpr);
    this.renderer.setSize(this.viewportW, this.viewportH, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;

    this.composer = null;
    this.bloomPass = null;
    this.headBeamTex = this.createHeadlightBeamTexture();
    this.setupPostProcessing();
    this.setupLightsAndFloor();

    this.trackGroup = new THREE.Group();
    this.scene.add(this.trackGroup);

    this.actorsGroup = new THREE.Group();
    this.scene.add(this.actorsGroup);

    this.itemMeshes = new Map();
    this.oilMeshes = new Map();
    this.empWaveMeshes = new Map();
    this.carVisuals = new Map();

    this._tmpColor = new THREE.Color();
    this._seenItems = new Set();
    this._seenOils = new Set();
    this._seenWaves = new Set();
    this._seenCars = new Set();

    this.setupSparkPool();
    this.builtTrackId = null;
  }

  computeDprForTier(tier) {
    const rawDpr = window.devicePixelRatio || 1;
    if (tier === 'low') return 1;
    if (tier === 'medium') return Math.min(rawDpr, 1.2);
    return Math.min(rawDpr, 1.5);
  }

  applyQuality(tier) {
    const nextDpr = this.computeDprForTier(tier);
    this.useBloom = tier === 'high';
    if (Math.abs(nextDpr - this.currentDpr) > 0.05) {
      this.currentDpr = nextDpr;
      this.renderer.setPixelRatio(this.currentDpr);
      if (this.composer) {
        this.composer.setPixelRatio(this.currentDpr);
      }
      this.resize(true);
    }
  }

  setupPostProcessing() {
    try {
      const bw = Math.max(256, Math.floor(this.viewportW * 0.5));
      const bh = Math.max(144, Math.floor(this.viewportH * 0.5));
      this.composer = new EffectComposer(this.renderer);
      this.composer.setPixelRatio(this.currentDpr);
      this.composer.setSize(this.viewportW, this.viewportH);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(bw, bh), 0.27, 0.30, 0.80);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    } catch {
      this.composer = null;
      this.bloomPass = null;
    }
  }

  createCityGroundTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#070b15';
    g.fillRect(0, 0, 512, 512);

    g.fillStyle = '#0b1122';
    for (let x = 24; x < 512; x += 128) {
      for (let y = 24; y < 512; y += 128) {
        g.fillRect(x, y, 88, 88);
      }
    }
    g.strokeStyle = 'rgba(56, 98, 170, 0.22)';
    g.lineWidth = 2;
    for (let i = 0; i <= 512; i += 128) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, 512);
      g.stroke();
      g.beginPath();
      g.moveTo(0, i);
      g.lineTo(512, i);
      g.stroke();
    }
    g.strokeStyle = 'rgba(0, 229, 255, 0.09)';
    g.lineWidth = 1;
    for (let i = 64; i < 512; i += 128) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i, 512);
      g.stroke();
      g.beginPath();
      g.moveTo(0, i);
      g.lineTo(512, i);
      g.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(52, 52);
    tex.anisotropy = 4;
    return tex;
  }

  createHeadlightBeamTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 64, 128, 64);
    grad.addColorStop(0, 'rgba(215, 244, 255, 0.34)');
    grad.addColorStop(0.55, 'rgba(150, 225, 255, 0.12)');
    grad.addColorStop(1, 'rgba(120, 210, 255, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, 48);
    g.lineTo(128, 10);
    g.lineTo(128, 118);
    g.lineTo(0, 80);
    g.closePath();
    g.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  createLightPoolTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
    grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.14)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  createSkyDomeTexture(horizonHex, accentHex) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const g = c.getContext('2d');

    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#02040a');
    grad.addColorStop(0.38, '#060c1c');
    grad.addColorStop(0.50, horizonHex || '#102447');
    grad.addColorStop(0.56, accentHex || '#00E5FF');
    grad.addColorStop(0.62, '#070d1c');
    grad.addColorStop(1.0, '#03050c');
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 256);

    g.fillStyle = 'rgba(4, 7, 16, 0.62)';
    g.fillRect(0, 122, 512, 30);

    for (let i = 0; i < 140; i += 1) {
      const sx = (i * 97 + 13) % 512;
      const sy = (i * 53 + 7) % 106;
      const r = i % 5 === 0 ? 1.4 : 0.8;
      g.fillStyle = i % 7 === 0 ? 'rgba(170, 225, 255, 0.8)' : 'rgba(235, 242, 255, 0.65)';
      g.fillRect(sx, sy, r, r);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  createCyberRoadTexture(accentHex, secondaryHex) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const g = c.getContext('2d');

    g.fillStyle = '#0f1524';
    g.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 1800; i += 1) {
      const x = (i * 73) % 512;
      const y = (i * 139) % 512;
      g.fillStyle = i % 3 === 0 ? 'rgba(140, 170, 225, 0.05)' : 'rgba(4, 7, 14, 0.25)';
      g.fillRect(x, y, 3, 6);
    }

    const sheenL = g.createLinearGradient(96, 0, 186, 0);
    sheenL.addColorStop(0, 'rgba(90, 140, 215, 0)');
    sheenL.addColorStop(0.5, 'rgba(90, 140, 215, 0.08)');
    sheenL.addColorStop(1, 'rgba(90, 140, 215, 0)');
    g.fillStyle = sheenL;
    g.fillRect(96, 0, 90, 512);

    const sheenR = g.createLinearGradient(326, 0, 416, 0);
    sheenR.addColorStop(0, 'rgba(90, 140, 215, 0)');
    sheenR.addColorStop(0.5, 'rgba(90, 140, 215, 0.08)');
    sheenR.addColorStop(1, 'rgba(90, 140, 215, 0)');
    g.fillStyle = sheenR;
    g.fillRect(326, 0, 90, 512);

    g.fillStyle = accentHex;
    g.globalAlpha = 0.55;
    g.fillRect(14, 0, 8, 512);
    g.fillStyle = secondaryHex;
    g.fillRect(490, 0, 8, 512);

    g.globalAlpha = 0.65;
    g.fillStyle = '#dce7ff';
    g.fillRect(28, 0, 4, 512);
    g.fillRect(480, 0, 4, 512);

    g.globalAlpha = 0.45;
    for (let y = 24; y < 512; y += 128) {
      g.fillRect(172, y, 4, 64);
      g.fillRect(336, y, 4, 64);
    }

    g.globalAlpha = 0.52;
    g.fillStyle = '#ffd866';
    for (let y = 16; y < 512; y += 96) {
      g.fillRect(251, y, 3, 52);
      g.fillRect(258, y, 3, 52);
    }

    g.globalAlpha = 0.16;
    g.fillStyle = '#03050a';
    g.fillRect(0, 0, 512, 3);
    g.fillRect(0, 256, 512, 3);
    g.globalAlpha = 1;

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }

  createBuildingTexture(accentHex, secondaryHex) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const g = c.getContext('2d');

    g.fillStyle = '#0b1020';
    g.fillRect(0, 0, 512, 512);

    g.fillStyle = '#111930';
    for (let x = 0; x < 512; x += 64) {
      g.fillRect(x, 0, 8, 512);
    }
    g.fillStyle = '#080c17';
    for (let y = 0; y < 512; y += 32) {
      g.fillRect(0, y, 512, 7);
    }

    const palette = ['#b8dcff', '#ffe2a8', '#8adfff', accentHex, secondaryHex];
    let seed = 17;
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967295;
    };

    for (let row = 0; row < 16; row += 1) {
      const floorLit = nextRand() > 0.22;
      for (let col = 0; col < 16; col += 1) {
        if (!floorLit && nextRand() > 0.25) continue;
        if (nextRand() < 0.42) continue;
        const wx = col * 32 + 10;
        const wy = row * 32 + 10;
        g.fillStyle = palette[Math.floor(nextRand() * palette.length)];
        g.globalAlpha = 0.45 + nextRand() * 0.48;
        g.fillRect(wx, wy, 18, 16);
      }
    }
    g.globalAlpha = 1;

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }

  createBillboardTexture(title, subtitle, primaryHex, bgHex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const g = c.getContext('2d');

    g.fillStyle = bgHex || '#090e1c';
    g.fillRect(0, 0, 256, 128);

    g.strokeStyle = primaryHex;
    g.lineWidth = 6;
    g.strokeRect(5, 5, 246, 118);

    g.fillStyle = primaryHex;
    g.fillRect(14, 16, 228, 6);
    g.fillRect(14, 106, 228, 6);

    g.font = '900 28px "Chakra Petch", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#f4f7ff';
    g.fillText(title, 128, 54);

    g.font = '700 16px "Chakra Petch", sans-serif';
    g.fillStyle = primaryHex;
    g.fillText(subtitle, 128, 86);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  setupLightsAndFloor() {
    const hemi = new THREE.HemisphereLight(0x88b4ff, 0x10182a, 0.92);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xdbeafe, 1.05);
    dir.position.set(420, 920, 320);
    this.scene.add(dir);

    const rim = new THREE.DirectionalLight(0xff6bc9, 0.42);
    rim.position.set(-520, 440, -480);
    this.scene.add(rim);

    this.floorTex = this.createCityGroundTexture();
    const floorGeo = new THREE.PlaneGeometry(24000, 24000);
    const floorMat = new THREE.MeshStandardMaterial({
      map: this.floorTex,
      roughness: 0.88,
      metalness: 0.12
    });
    this.floorMesh = new THREE.Mesh(floorGeo, floorMat);
    this.floorMesh.rotation.x = -Math.PI * 0.5;
    this.floorMesh.position.y = -1.5;
    this.floorMesh.renderOrder = 0;
    this.scene.add(this.floorMesh);
  }

  setupSparkPool() {
    this.sparkPositions = new Float32Array(SPARK_POOL_SIZE * 3);
    this.sparkColors = new Float32Array(SPARK_POOL_SIZE * 3);
    this.sparkGeo = new THREE.BufferGeometry();
    this.sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPositions, 3));
    this.sparkGeo.setAttribute('color', new THREE.BufferAttribute(this.sparkColors, 3));

    this.sparkMat = new THREE.PointsMaterial({
      size: 9,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.sparkPoints = new THREE.Points(this.sparkGeo, this.sparkMat);
    this.sparkPoints.frustumCulled = false;
    this.scene.add(this.sparkPoints);
  }

  resize(force = false) {
    const host = this.canvas.parentElement;
    const w = Math.max(320, host ? host.clientWidth : window.innerWidth);
    const h = Math.max(240, host ? host.clientHeight : Math.max(300, window.innerHeight - 62));
    if (!force && w === this.viewportW && h === this.viewportH) return;

    this.viewportW = w;
    this.viewportH = h;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(
        Math.max(256, Math.floor(w * 0.5)),
        Math.max(144, Math.floor(h * 0.5))
      );
    }
  }

  disposeObjectTree(rootObj) {
    rootObj.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m.map && m.map !== this.headBeamTex && m.map !== this.floorTex) m.map.dispose();
          if (m.emissiveMap && m.emissiveMap !== m.map && m.emissiveMap !== this.headBeamTex) m.emissiveMap.dispose();
          m.dispose();
        }
      }
    });
  }

  disposeGroup(group) {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      this.disposeObjectTree(child);
    }
  }

  createCheckeredTexture() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 256;
    const g = c.getContext('2d');
    const cols = 2;
    const rows = 10;
    const cw = c.width / cols;
    const ch = c.height / rows;
    for (let x = 0; x < cols; x += 1) {
      for (let y = 0; y < rows; y += 1) {
        g.fillStyle = (x + y) % 2 === 0 ? '#F3F6FF' : '#090D18';
        g.fillRect(x * cw, y * ch, cw, ch);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  buildWallStrip(samples, useLeft, accentHex) {
    const n = samples.length;
    const curbHeight = 10.5;
    const railHeight = 3.4;
    const wallThick = 6.2;
    const sidewalkWidth = 30;
    const sidewalkHeight = 2.6;

    const curbMat = new THREE.MeshStandardMaterial({
      color: 0x162035,
      roughness: 0.58,
      metalness: 0.42,
      side: THREE.DoubleSide
    });
    const sidewalkMat = new THREE.MeshStandardMaterial({
      color: 0x111728,
      roughness: 0.82,
      metalness: 0.18,
      side: THREE.DoubleSide
    });
    const neonMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(accentHex),
      emissive: new THREE.Color(accentHex),
      emissiveIntensity: 1.05,
      roughness: 0.25,
      side: THREE.DoubleSide
    });

    const runs = [];
    let currentRun = [];
    for (let i = 0; i < n; i += 1) {
      const s = samples[i];
      const open = useLeft ? s.leftOpen : s.rightOpen;
      if (open) {
        if (currentRun.length > 1) runs.push(currentRun);
        currentRun = [];
      } else {
        currentRun.push(s);
      }
    }
    if (currentRun.length > 1) {
      const firstOpen = useLeft ? samples[0].leftOpen : samples[0].rightOpen;
      if (!firstOpen && runs.length === 0) {
        currentRun.push(samples[0]);
      } else if (!firstOpen && runs.length > 0) {
        currentRun.push(...runs.shift());
      }
      runs.push(currentRun);
    }

    const sideSign = useLeft ? 1 : -1;

    for (const run of runs) {
      const count = run.length;
      const curbPositions = [];
      const curbIndices = [];
      const railPositions = [];
      const railIndices = [];
      const walkPositions = [];
      const walkIndices = [];

      for (let i = 0; i < count; i += 1) {
        const s = run[i];
        const bx = useLeft ? s.leftX : s.rightX;
        const bz = useLeft ? s.leftY : s.rightY;
        const ox = s.nx * sideSign * wallThick;
        const oz = s.ny * sideSign * wallThick;
        const swx = s.nx * sideSign * (wallThick + sidewalkWidth);
        const swz = s.ny * sideSign * (wallThick + sidewalkWidth);

        curbPositions.push(
          bx, 0, bz,
          bx, curbHeight, bz,
          bx + ox, curbHeight, bz + oz,
          bx + ox, 0, bz + oz
        );

        const rBase = curbHeight;
        const rTop = curbHeight + railHeight;
        railPositions.push(
          bx, rBase, bz,
          bx, rTop, bz,
          bx + ox * 0.85, rTop, bz + oz * 0.85,
          bx + ox * 0.85, rBase, bz + oz * 0.85
        );

        walkPositions.push(
          bx + ox, sidewalkHeight, bz + oz,
          bx + swx, sidewalkHeight, bz + swz
        );

        if (i < count - 1) {
          const a = i * 4;
          const b = (i + 1) * 4;
          curbIndices.push(
            a, a + 1, b + 1, a, b + 1, b,
            a + 1, a + 2, b + 2, a + 1, b + 2, b + 1,
            a + 2, a + 3, b + 3, a + 2, b + 3, b + 2
          );
          railIndices.push(
            a, a + 1, b + 1, a, b + 1, b,
            a + 1, a + 2, b + 2, a + 1, b + 2, b + 1,
            a + 2, a + 3, b + 3, a + 2, b + 3, b + 2
          );

          const w0 = i * 2;
          walkIndices.push(w0, w0 + 1, w0 + 2, w0 + 1, w0 + 3, w0 + 2);
        }
      }

      const curbGeo = new THREE.BufferGeometry();
      curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPositions, 3));
      curbGeo.setIndex(curbIndices);
      curbGeo.computeVertexNormals();
      this.trackGroup.add(new THREE.Mesh(curbGeo, curbMat));

      const railGeo = new THREE.BufferGeometry();
      railGeo.setAttribute('position', new THREE.Float32BufferAttribute(railPositions, 3));
      railGeo.setIndex(railIndices);
      railGeo.computeVertexNormals();
      this.trackGroup.add(new THREE.Mesh(railGeo, neonMat));

      const walkGeo = new THREE.BufferGeometry();
      walkGeo.setAttribute('position', new THREE.Float32BufferAttribute(walkPositions, 3));
      walkGeo.setIndex(walkIndices);
      walkGeo.computeVertexNormals();
      const walkMesh = new THREE.Mesh(walkGeo, sidewalkMat);
      walkMesh.renderOrder = 1;
      this.trackGroup.add(walkMesh);
    }
  }

  buildTrack(track) {
    if (this.builtTrackId === track.id) return;
    this.builtTrackId = track.id;
    this.disposeGroup(this.trackGroup);

    const samples = track.samples;
    const n = samples.length;

    const fogHex = track.fogColor || '#070E1E';
    this.scene.background.set(fogHex);
    this.scene.fog.color.set(fogHex);

    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(11500, 24, 16),
      new THREE.MeshBasicMaterial({
        map: this.createSkyDomeTexture(track.skyHorizon, track.accent),
        side: THREE.BackSide,
        depthWrite: false,
        fog: false
      })
    );
    skyDome.position.set(track.bounds.cx, 0, track.bounds.cy);
    skyDome.renderOrder = -5;
    this.trackGroup.add(skyDome);

    const roadPositions = [];
    const roadUvs = [];
    const roadIndices = [];
    for (let i = 0; i <= n; i += 1) {
      const s = samples[i % n];
      const vCoord = i === n ? track.totalLength / 220 : s.s / 220;
      roadPositions.push(s.leftX, 0.12, s.leftY);
      roadPositions.push(s.rightX, 0.12, s.rightY);
      roadUvs.push(0, vCoord, 1, vCoord);
      if (i < n) {
        const base = i * 2;
        roadIndices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      }
    }
    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
    roadGeo.setIndex(roadIndices);
    roadGeo.computeVertexNormals();

    const roadMat = new THREE.MeshStandardMaterial({
      map: this.createCyberRoadTexture(track.accent, track.secondaryAccent),
      roughness: 0.38,
      metalness: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.renderOrder = 1;
    this.trackGroup.add(roadMesh);

    const chevMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(track.accent),
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const armGeo = new THREE.PlaneGeometry(24, 4.5);
    const chevStep = Math.max(18, Math.floor(n / 18));
    for (let i = 12; i < n; i += chevStep) {
      const s = samples[i];
      if (s.isCrossing) continue;
      const chev = new THREE.Group();
      chev.position.set(s.x, 0.45, s.y);
      chev.rotation.y = -Math.atan2(s.ty, s.tx);

      const armA = new THREE.Mesh(armGeo, chevMat);
      armA.rotation.x = -Math.PI * 0.5;
      armA.position.set(0, 0, -7);
      armA.rotation.z = -0.62;

      const armB = new THREE.Mesh(armGeo, chevMat);
      armB.rotation.x = -Math.PI * 0.5;
      armB.position.set(0, 0, 7);
      armB.rotation.z = 0.62;

      chev.add(armA, armB);
      this.trackGroup.add(chev);
    }

    this.buildWallStrip(samples, true, track.accent);
    this.buildWallStrip(samples, false, track.secondaryAccent);

    if (track.hasIntersection) {
      const crossings = track.crossings && track.crossings.length > 0 ? track.crossings : [{ x: 0, y: 0 }];
      const boxEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(164, 0.5, 164));
      const warnMat = new THREE.LineBasicMaterial({ color: 0xffe600 });
      const zebraMat = new THREE.MeshBasicMaterial({
        color: 0xe6f0ff,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const stripeGeo = new THREE.PlaneGeometry(22, 9);
      stripeGeo.rotateX(-Math.PI * 0.5);

      for (const cross of crossings) {
        const warnLines = new THREE.LineSegments(boxEdges, warnMat);
        warnLines.position.set(cross.x, 0.65, cross.y);
        this.trackGroup.add(warnLines);

        for (const ang of [Math.PI * 0.25, -Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.75]) {
          const gZ = new THREE.Group();
          gZ.position.set(cross.x, 0, cross.y);
          gZ.rotation.y = ang;
          for (let k = -5; k <= 5; k += 1) {
            const st = new THREE.Mesh(stripeGeo, zebraMat);
            st.position.set(112, 0.5, k * 16);
            st.renderOrder = 2;
            gZ.add(st);
          }
          this.trackGroup.add(gZ);
        }
      }
    }

    const cpMat = new THREE.MeshBasicMaterial({
      color: 0x99b7f5,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const archPylonMat = new THREE.MeshStandardMaterial({ color: 0x162038, roughness: 0.5, metalness: 0.55 });
    const archGlowMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(track.secondaryAccent),
      emissive: new THREE.Color(track.secondaryAccent),
      emissiveIntensity: 0.95
    });
    const cpGeo = new THREE.PlaneGeometry(5, track.trackWidth - 8);
    cpGeo.rotateX(-Math.PI * 0.5);

    for (let c = 1; c < track.checkpointIndices.length; c += 1) {
      const s = samples[track.checkpointIndices[c]];
      const cpMesh = new THREE.Mesh(cpGeo, cpMat);
      cpMesh.rotation.y = -Math.atan2(s.ty, s.tx);
      cpMesh.position.set(s.x, 0.4, s.y);
      cpMesh.renderOrder = 2;
      this.trackGroup.add(cpMesh);

      if (c % 2 === 1 && !s.leftOpen && !s.rightOpen) {
        const arch = new THREE.Group();
        arch.position.set(s.x, 0, s.y);
        arch.rotation.y = -Math.atan2(s.ty, s.tx);
        const spanHalf = track.halfWidth + 10;
        const archH = 56;

        for (const side of [-1, 1]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(8, archH, 8), archPylonMat);
          leg.position.set(0, archH * 0.5, side * spanHalf);
          arch.add(leg);
        }
        const topBar = new THREE.Mesh(new THREE.BoxGeometry(9, 7, spanHalf * 2 + 12), archPylonMat);
        topBar.position.set(0, archH, 0);
        arch.add(topBar);

        const lightBar = new THREE.Mesh(new THREE.BoxGeometry(10.2, 2.2, spanHalf * 2), archGlowMat);
        lightBar.position.set(0, archH - 2.6, 0);
        arch.add(lightBar);

        const signTex = this.createBillboardTexture(
          `SEKTOR 0${Math.ceil(c / 2)}`,
          track.tag,
          track.accent,
          '#091020'
        );
        const signMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(68, 22),
          new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide })
        );
        signMesh.rotation.y = -Math.PI * 0.5;
        signMesh.position.set(-5.2, archH + 10, 0);
        arch.add(signMesh);

        this.trackGroup.add(arch);
      }
    }

    const start = samples[0];
    const startAngle = Math.atan2(start.ty, start.tx);
    const gantry = new THREE.Group();
    gantry.position.set(start.x, 0, start.y);
    gantry.rotation.y = -startAngle;

    const stripGeo = new THREE.PlaneGeometry(28, track.trackWidth - 4);
    const stripMat = new THREE.MeshBasicMaterial({
      map: this.createCheckeredTexture(),
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const strip = new THREE.Mesh(stripGeo, stripMat);
    strip.rotation.x = -Math.PI * 0.5;
    strip.position.y = 0.55;
    strip.renderOrder = 3;
    gantry.add(strip);

    const pylonMat = new THREE.MeshStandardMaterial({ color: 0x162038, roughness: 0.48, metalness: 0.58 });
    const glowCyanMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(track.accent),
      emissive: new THREE.Color(track.accent),
      emissiveIntensity: 1.05
    });

    const halfW = track.halfWidth + 10;
    const gantryH = 72;

    for (const side of [-1, 1]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(14, gantryH, 14), pylonMat);
      pylon.position.set(0, gantryH * 0.5, side * halfW);
      gantry.add(pylon);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(15.2, gantryH - 8, 3.6), glowCyanMat);
      stripe.position.set(0, gantryH * 0.5, side * halfW);
      gantry.add(stripe);
    }

    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(16, 14, halfW * 2 + 18), pylonMat);
    crossBeam.position.set(0, gantryH, 0);
    gantry.add(crossBeam);

    const beamNeon = new THREE.Mesh(new THREE.BoxGeometry(17.2, 3.4, halfW * 2 + 12), glowCyanMat);
    beamNeon.position.set(0, gantryH - 5.2, 0);
    gantry.add(beamNeon);

    const startSignTex = this.createBillboardTexture('START / FINISH', track.name, track.accent, '#080d1a');
    const startSign = new THREE.Mesh(
      new THREE.PlaneGeometry(118, 30),
      new THREE.MeshBasicMaterial({ map: startSignTex, side: THREE.DoubleSide })
    );
    startSign.rotation.y = -Math.PI * 0.5;
    startSign.position.set(-8.6, gantryH + 14, 0);
    gantry.add(startSign);

    this.trackGroup.add(gantry);
    this.buildArenaBackdrop(track);
  }

  buildArenaBackdrop(track) {
    const b = track.bounds;
    const samples = track.samples;
    const n = samples.length;
    const minClearSq = (track.halfWidth + 74) ** 2;

    const isSafeFromRoad = (px, pz, padSq = minClearSq) => {
      for (let j = 0; j < n; j += 3) {
        const s = samples[j];
        const dx = px - s.x;
        const dz = pz - s.y;
        if (dx * dx + dz * dz < padSq) return false;
      }
      return true;
    };

    const placements = [];
    const billboardSites = [];

    const streetStep = Math.max(10, Math.floor(n / 66));
    for (let i = 0; i < n; i += streetStep) {
      const s = samples[i];
      for (const side of [-1, 1]) {
        if ((side === 1 && s.leftOpen) || (side === -1 && s.rightOpen)) continue;
        const w = 52 + ((i * 29 + (side > 0 ? 17 : 3)) % 56);
        const d = 52 + ((i * 41 + (side > 0 ? 7 : 23)) % 56);
        const distFromCenter = track.halfWidth + 84 + Math.max(w, d) * 0.5 + ((i * 19) % 48);
        const px = s.x + s.nx * side * distFromCenter;
        const pz = s.y + s.ny * side * distFromCenter;

        const bodyPadSq = (track.halfWidth + 56 + Math.max(w, d) * 0.52) ** 2;
        if (!isSafeFromRoad(px, pz, bodyPadSq)) continue;

        let overlapsTower = false;
        for (let k = Math.max(0, placements.length - 30); k < placements.length; k += 1) {
          const prev = placements[k];
          const minSep = (Math.max(w, d) + Math.max(prev.w, prev.d)) * 0.58;
          if (Math.hypot(px - prev.px, pz - prev.pz) < minSep) {
            overlapsTower = true;
            break;
          }
        }
        if (overlapsTower) continue;

        const h = 115 + ((i * 73 + (side > 0 ? 41 : 9)) % 220);
        placements.push({
          px,
          pz,
          w,
          d,
          h,
          rotY: -Math.atan2(s.ty, s.tx),
          colorIdx: (i + (side > 0 ? 1 : 0)) % 3,
          hasSpire: h > 235
        });

        if (billboardSites.length < 32 && i % (streetStep * 2) === 0 && side === 1) {
          billboardSites.push({
            x: s.x + s.nx * side * (track.halfWidth + 54),
            z: s.y + s.ny * side * (track.halfWidth + 54),
            rotY: -Math.atan2(s.ty, s.tx),
            height: 46 + ((i * 13) % 28),
            idx: billboardSites.length
          });
        }
      }
    }

    const outerCount = 112;
    const radiusX = b.width * 0.60 + 260;
    const radiusZ = b.height * 0.60 + 260;
    for (let i = 0; i < outerCount; i += 1) {
      const a = (i / outerCount) * Math.PI * 2 + (i % 2) * 0.04;
      const ringScale = 0.90 + ((i * 37) % 100) / 145;
      const px = b.cx + Math.cos(a) * radiusX * ringScale;
      const pz = b.cy + Math.sin(a) * radiusZ * ringScale;
      const w = 72 + ((i * 31) % 74);
      const d = 72 + ((i * 47) % 74);
      if (!isSafeFromRoad(px, pz, (track.halfWidth + 135) ** 2)) continue;
      const h = 210 + ((i * 89) % 340);
      placements.push({
        px,
        pz,
        w,
        d,
        h,
        rotY: (i % 4) * (Math.PI * 0.5),
        colorIdx: i % 3,
        hasSpire: h > 340
      });
    }

    if (placements.length > 0) {
      const unitBox = new THREE.BoxGeometry(1, 1, 1);
      const bldgTex = this.createBuildingTexture(track.accent, track.secondaryAccent);
      const pillarMat = new THREE.MeshStandardMaterial({
        map: bldgTex,
        emissiveMap: bldgTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.72,
        roughness: 0.45,
        metalness: 0.42
      });
      const capMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const spireMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(track.accent) });

      const towerInst = new THREE.InstancedMesh(unitBox, pillarMat, placements.length);
      const capInst = new THREE.InstancedMesh(unitBox, capMat, placements.length);
      const spired = placements.filter((p) => p.hasSpire);
      const spireInst = spired.length > 0 ? new THREE.InstancedMesh(unitBox, spireMat, spired.length) : null;

      const accentColors = [
        new THREE.Color(track.accent).multiplyScalar(0.85),
        new THREE.Color(track.secondaryAccent).multiplyScalar(0.85),
        new THREE.Color('#6EA8FF').multiplyScalar(0.75)
      ];

      const dummy = new THREE.Object3D();
      let spireIdx = 0;
      placements.forEach((p, idx) => {
        dummy.position.set(p.px, p.h * 0.5 - 1.5, p.pz);
        dummy.rotation.set(0, p.rotY, 0);
        dummy.scale.set(p.w, p.h, p.d);
        dummy.updateMatrix();
        towerInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(p.px, p.h - 4, p.pz);
        dummy.rotation.set(0, p.rotY, 0);
        dummy.scale.set(p.w + 2.5, 4.2, p.d + 2.5);
        dummy.updateMatrix();
        capInst.setMatrixAt(idx, dummy.matrix);
        capInst.setColorAt(idx, accentColors[p.colorIdx]);

        if (p.hasSpire && spireInst) {
          dummy.position.set(p.px, p.h + 26, p.pz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(3.2, 54, 3.2);
          dummy.updateMatrix();
          spireInst.setMatrixAt(spireIdx++, dummy.matrix);
        }
      });

      towerInst.instanceMatrix.needsUpdate = true;
      capInst.instanceMatrix.needsUpdate = true;
      if (capInst.instanceColor) capInst.instanceColor.needsUpdate = true;
      this.trackGroup.add(towerInst, capInst);
      if (spireInst) {
        spireInst.instanceMatrix.needsUpdate = true;
        this.trackGroup.add(spireInst);
      }
    }

    const lampStep = Math.max(9, Math.floor(n / 72));
    const lamps = [];
    for (let i = 4; i < n; i += lampStep) {
      const s = samples[i];
      if (s.isCrossing) continue;
      const side = Math.floor(i / lampStep) % 2 === 0 ? 1 : -1;
      if ((side === 1 && s.leftOpen) || (side === -1 && s.rightOpen)) continue;
      lamps.push({ s, side });
    }

    if (lamps.length > 0) {
      const unitBox = new THREE.BoxGeometry(1, 1, 1);
      const poolGeo = new THREE.PlaneGeometry(76, 76);
      poolGeo.rotateX(-Math.PI * 0.5);

      const poleMat = new THREE.MeshStandardMaterial({ color: 0x1b2640, roughness: 0.45, metalness: 0.7 });
      const headMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(track.lampColor || '#8CEEFF') });
      const poolMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(track.lampColor || '#8CEEFF'),
        map: this.createLightPoolTexture(),
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      const poleInst = new THREE.InstancedMesh(unitBox, poleMat, lamps.length);
      const armInst = new THREE.InstancedMesh(unitBox, poleMat, lamps.length);
      const headInst = new THREE.InstancedMesh(unitBox, headMat, lamps.length);
      const poolInst = new THREE.InstancedMesh(poolGeo, poolMat, lamps.length);
      poolInst.renderOrder = 2;

      const dummy = new THREE.Object3D();
      const poleH = 44;
      const armLen = 24;

      lamps.forEach(({ s, side }, idx) => {
        const rotY = -Math.atan2(s.ty, s.tx);
        const poleDist = track.halfWidth + 14;
        const px = s.x + s.nx * side * poleDist;
        const pz = s.y + s.ny * side * poleDist;

        dummy.position.set(px, poleH * 0.5, pz);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(2.4, poleH, 2.4);
        dummy.updateMatrix();
        poleInst.setMatrixAt(idx, dummy.matrix);

        const armDist = poleDist - armLen * 0.5;
        dummy.position.set(s.x + s.nx * side * armDist, poleH, s.y + s.ny * side * armDist);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(2.2, 2.0, armLen);
        dummy.updateMatrix();
        armInst.setMatrixAt(idx, dummy.matrix);

        const headDist = poleDist - armLen + 3;
        const hx = s.x + s.nx * side * headDist;
        const hz = s.y + s.ny * side * headDist;
        dummy.position.set(hx, poleH - 1.5, hz);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(7.5, 1.8, 4.2);
        dummy.updateMatrix();
        headInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(hx, 0.42, hz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        poolInst.setMatrixAt(idx, dummy.matrix);
      });

      poleInst.instanceMatrix.needsUpdate = true;
      armInst.instanceMatrix.needsUpdate = true;
      headInst.instanceMatrix.needsUpdate = true;
      poolInst.instanceMatrix.needsUpdate = true;
      this.trackGroup.add(poleInst, armInst, headInst, poolInst);
    }

    if (billboardSites.length > 0) {
      const boardDefs = [
        { t: 'NEON DRIFT', s: 'CYBER GP', c: track.accent },
        { t: 'HYPER FUEL', s: 'NITRO OVERDRIVE', c: track.secondaryAccent },
        { t: 'METRO 09', s: 'DRIFT ZONE', c: '#FFE033' },
        { t: 'SYNTH LAB', s: 'APEX TUNING', c: '#FF2A9D' }
      ];
      const boardMats = boardDefs.map(
        (d) =>
          new THREE.MeshBasicMaterial({
            map: this.createBillboardTexture(d.t, d.s, d.c, '#090f1f'),
            side: THREE.DoubleSide
          })
      );
      const postMat = new THREE.MeshStandardMaterial({ color: 0x1a2540, roughness: 0.5, metalness: 0.65 });
      const boardGeo = new THREE.PlaneGeometry(54, 27);

      for (const site of billboardSites) {
        const g = new THREE.Group();
        g.position.set(site.x, 0, site.z);
        g.rotation.y = site.rotY;

        const post = new THREE.Mesh(new THREE.BoxGeometry(3.6, site.height, 3.6), postMat);
        post.position.set(0, site.height * 0.5, 0);
        g.add(post);

        const panel = new THREE.Mesh(boardGeo, boardMats[site.idx % boardMats.length]);
        panel.rotation.y = -Math.PI * 0.5;
        panel.position.set(0, site.height + 11, 0);
        g.add(panel);

        this.trackGroup.add(g);
      }
    }
  }

  createNameSprite(text, colorHex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    g.fillStyle = 'rgba(7, 9, 16, 0.78)';
    g.fillRect(16, 12, 224, 40);
    g.strokeStyle = colorHex;
    g.lineWidth = 3;
    g.strokeRect(16, 12, 224, 40);
    g.font = '700 22px "Chakra Petch", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = colorHex;
    g.fillText(text, 128, 33);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(66, 16.5, 1);
    sprite.position.set(0, 32, 0);
    sprite.renderOrder = 20;
    return sprite;
  }

  createTrailRibbon(colorHex) {
    const positions = new Float32Array(TRAIL_MAX_POINTS * 2 * 3);
    const indices = [];
    for (let i = 0; i < TRAIL_MAX_POINTS - 1; i += 1) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setIndex(indices);

    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 6;
    return { mesh, geo, mat, positions };
  }

  updateTrailRibbon(ribbon, points, baseColorHex) {
    const count = Math.min(points.length, TRAIL_MAX_POINTS);
    if (count < 2) {
      ribbon.mesh.visible = false;
      return;
    }
    ribbon.mesh.visible = true;

    const pos = ribbon.positions;
    let anyNitro = false;
    let anyDrift = false;

    for (let i = 0; i < TRAIL_MAX_POINTS; i += 1) {
      const sampleIdx = Math.min(i, count - 1);
      const p = points[sampleIdx];
      const prev = points[Math.max(0, sampleIdx - 1)];
      const next = points[Math.min(count - 1, sampleIdx + 1)];

      let dx = next.x - prev.x;
      let dz = next.y - prev.y;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      const nx = -dz;
      const nz = dx;

      if (p.nitro) anyNitro = true;
      if (p.drift) anyDrift = true;

      const frac = sampleIdx / Math.max(1, count - 1);
      const halfW = (p.nitro ? 5.2 : p.drift ? 3.8 : 1.7) * frac;
      const y = p.nitro ? 3.4 : 2.1;

      const v = i * 6;
      pos[v] = p.x + nx * halfW;
      pos[v + 1] = y;
      pos[v + 2] = p.y + nz * halfW;
      pos[v + 3] = p.x - nx * halfW;
      pos[v + 4] = y;
      pos[v + 5] = p.y - nz * halfW;
    }

    ribbon.geo.attributes.position.needsUpdate = true;
    ribbon.mat.color.set(baseColorHex);
    ribbon.mat.opacity = anyNitro ? 0.62 : anyDrift ? 0.44 : 0.2;
  }

  createCarVisual(car) {
    const root = new THREE.Group();
    const chassisPivot = new THREE.Group();
    root.add(chassisPivot);

    const color = new THREE.Color(car.color.hex);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x131b30,
      roughness: 0.28,
      metalness: 0.72
    });
    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x090d18,
      roughness: 0.55,
      metalness: 0.45
    });
    const neonMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 1.05,
      roughness: 0.24
    });
    const tailLightMat = new THREE.MeshStandardMaterial({
      color: 0xff2244,
      emissive: 0xff1e42,
      emissiveIntensity: 1.15,
      roughness: 0.2
    });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x1a2d4d,
      emissive: color,
      emissiveIntensity: 0.24,
      roughness: 0.14,
      metalness: 0.88
    });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0b0e18, roughness: 0.85 });

    const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(34, 5.2, 19.6), bodyMat);
    lowerHull.position.set(0, 5.2, 0);
    chassisPivot.add(lowerHull);

    const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(8, 1.4, 21), darkTrimMat);
    frontSplitter.position.set(17.5, 2.6, 0);
    chassisPivot.add(frontSplitter);

    const noseWedge = new THREE.Mesh(new THREE.BoxGeometry(14, 3.8, 16.4), bodyMat);
    noseWedge.position.set(13.5, 4.8, 0);
    noseWedge.rotation.z = -0.18;
    chassisPivot.add(noseWedge);

    const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(12, 3.4, 17.6), bodyMat);
    rearDeck.position.set(-11.5, 7.6, 0);
    rearDeck.rotation.z = 0.08;
    chassisPivot.add(rearDeck);

    const rearDiffuser = new THREE.Mesh(new THREE.BoxGeometry(5, 2.6, 17), darkTrimMat);
    rearDiffuser.position.set(-16.8, 3.2, 0);
    chassisPivot.add(rearDiffuser);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(15.5, 5.0, 12.6), canopyMat);
    canopy.position.set(-1.2, 9.6, 0);
    chassisPivot.add(canopy);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.6, 12.2), canopyMat);
    windshield.position.set(7.4, 8.2, 0);
    windshield.rotation.z = -0.52;
    chassisPivot.add(windshield);

    for (const side of [-1, 1]) {
      const sideSkirt = new THREE.Mesh(new THREE.BoxGeometry(28, 1.8, 1.6), darkTrimMat);
      sideSkirt.position.set(0, 3.1, side * 10.2);
      chassisPivot.add(sideSkirt);

      const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(33, 1.4, 1.2), neonMat);
      sideTrim.position.set(0.5, 5.6, side * 10.0);
      chassisPivot.add(sideTrim);
    }
    const noseBar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.4, 16.2), neonMat);
    noseBar.position.set(20.6, 3.8, 0);
    chassisPivot.add(noseBar);

    const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.9, 17.6), tailLightMat);
    tailBar.position.set(-17.4, 6.8, 0);
    chassisPivot.add(tailBar);

    const exhaustGeo = new THREE.CylinderGeometry(1.4, 1.6, 3.2, 10);
    exhaustGeo.rotateZ(Math.PI * 0.5);
    for (const side of [-1, 1]) {
      const pipe = new THREE.Mesh(exhaustGeo, darkTrimMat);
      pipe.position.set(-18.2, 4.2, side * 4.2);
      chassisPivot.add(pipe);
    }

    const spoilerWing = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.3, 21.8), neonMat);
    spoilerWing.position.set(-15.8, 12.4, 0);
    chassisPivot.add(spoilerWing);
    for (const side of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(3.2, 5.2, 1.2), darkTrimMat);
      strut.position.set(-15.2, 9.6, side * 6.5);
      chassisPivot.add(strut);

      const endplate = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.6, 0.9), bodyMat);
      endplate.position.set(-15.8, 12.2, side * 11.1);
      chassisPivot.add(endplate);
    }

    const headMat = new THREE.MeshBasicMaterial({ color: 0xf4fbff });
    const beamMat = new THREE.MeshBasicMaterial({
      map: this.headBeamTex,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const beamGeo = new THREE.PlaneGeometry(74, 24);
    beamGeo.rotateX(-Math.PI * 0.5);
    for (const side of [-1, 1]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.7, 3.8), headMat);
      hl.position.set(19.6, 5.2, side * 5.8);
      chassisPivot.add(hl);

      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(56, 0.75, side * 6.2);
      beam.renderOrder = 4;
      chassisPivot.add(beam);
    }

    const wheelGeo = new THREE.CylinderGeometry(3.8, 3.8, 3.4, 14);
    wheelGeo.rotateX(Math.PI * 0.5);
    const rimGeo = new THREE.CylinderGeometry(2.1, 2.1, 3.6, 12);
    rimGeo.rotateX(Math.PI * 0.5);
    const spokeGeo = new THREE.BoxGeometry(4.2, 0.7, 3.8);

    const frontWheelPivots = [];
    const wheelSpinners = [];
    const wheelCoords = [
      { x: 11, z: -10.5, front: true },
      { x: 11, z: 10.5, front: true },
      { x: -11, z: -10.8, front: false },
      { x: -11, z: 10.8, front: false }
    ];
    for (const wc of wheelCoords) {
      const pivot = new THREE.Group();
      pivot.position.set(wc.x, 3.8, wc.z);
      const spinner = new THREE.Group();
      spinner.add(new THREE.Mesh(wheelGeo, wheelMat));
      spinner.add(new THREE.Mesh(rimGeo, neonMat));
      spinner.add(new THREE.Mesh(spokeGeo, darkTrimMat));
      pivot.add(spinner);
      chassisPivot.add(pivot);
      wheelSpinners.push(spinner);
      if (wc.front) frontWheelPivots.push(pivot);
    }

    const flameGroup = new THREE.Group();
    const flameGeo = new THREE.ConeGeometry(3.5, 25, 10);
    flameGeo.rotateZ(Math.PI * 0.5);
    const flameCoreGeo = new THREE.ConeGeometry(1.8, 16, 8);
    flameCoreGeo.rotateZ(Math.PI * 0.5);
    const flameMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72 });
    const flameCoreMat = new THREE.MeshBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.9 });
    for (const side of [-1, 1]) {
      const cone = new THREE.Mesh(flameGeo, flameMat);
      cone.position.set(-30, 4.4, side * 4.2);
      const core = new THREE.Mesh(flameCoreGeo, flameCoreMat);
      core.position.set(-25, 4.4, side * 4.2);
      flameGroup.add(cone, core);
    }
    flameGroup.visible = false;
    chassisPivot.add(flameGroup);

    const shieldMesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(24, 1),
      new THREE.MeshBasicMaterial({ color: 0x72d9e6, wireframe: true, transparent: true, opacity: 0.45 })
    );
    shieldMesh.position.set(0, 9, 0);
    shieldMesh.visible = false;
    root.add(shieldMesh);

    const oilCarryMesh = new THREE.Mesh(
      new THREE.SphereGeometry(4.5, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x2bff6e, emissive: 0x2bff6e, emissiveIntensity: 1.0 })
    );
    oilCarryMesh.position.set(-22, 9, 0);
    oilCarryMesh.visible = false;
    chassisPivot.add(oilCarryMesh);

    const empCarryMesh = new THREE.Mesh(
      new THREE.TorusGeometry(5.5, 1.5, 8, 18),
      new THREE.MeshStandardMaterial({ color: 0xff2a9d, emissive: 0xff2a9d, emissiveIntensity: 1.1 })
    );
    empCarryMesh.position.set(-22, 10.5, 0);
    empCarryMesh.visible = false;
    chassisPivot.add(empCarryMesh);

    const overdriveMesh = new THREE.Mesh(
      new THREE.BoxGeometry(40, 12, 24),
      new THREE.MeshBasicMaterial({ color: 0xffb347, wireframe: true, transparent: true, opacity: 0.48 })
    );
    overdriveMesh.position.set(0, 7.5, 0);
    overdriveMesh.visible = false;
    chassisPivot.add(overdriveMesh);

    const underLight = new THREE.PointLight(color, 34, 110, 1.8);
    underLight.position.set(0, 7, 0);
    root.add(underLight);

    const aimGroup = new THREE.Group();
    aimGroup.position.set(27, 2.2, 0);
    const aimMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const aimL = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.4), aimMat);
    aimL.rotation.x = -Math.PI * 0.5;
    aimL.position.set(0, 0, -3.2);
    aimL.rotation.z = -0.65;
    const aimR = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.4), aimMat);
    aimR.rotation.x = -Math.PI * 0.5;
    aimR.position.set(0, 0, 3.2);
    aimR.rotation.z = 0.65;
    aimGroup.add(aimL, aimR);
    root.add(aimGroup);

    const labelText = car.connected ? car.name : `${car.name} (OFF)`;
    const labelSprite = this.createNameSprite(labelText, car.connected ? car.color.hex : '#FFB4BC');
    root.add(labelSprite);

    const trailLeft = this.createTrailRibbon(car.color.hex);
    const trailRight = this.createTrailRibbon(car.color.hex);
    this.actorsGroup.add(root, trailLeft.mesh, trailRight.mesh);

    return {
      root,
      chassisPivot,
      aimGroup,
      frontWheelPivots,
      wheelSpinners,
      tailLightMat,
      flameGroup,
      shieldMesh,
      oilCarryMesh,
      empCarryMesh,
      overdriveMesh,
      underLight,
      labelSprite,
      labelKey: labelText,
      trailLeft,
      trailRight
    };
  }

  createItemMesh(item) {
    const group = new THREE.Group();
    group.position.set(item.x, 0, item.y);

    if (item.kind === 'boost') {
      group.rotation.y = -item.angle;
      const padMat = new THREE.MeshStandardMaterial({
        color: 0x00d9e6,
        emissive: 0x00d9e6,
        emissiveIntensity: 1.05
      });
      const base = new THREE.Mesh(new THREE.BoxGeometry(30, 1.4, 24), new THREE.MeshStandardMaterial({ color: 0x0c2433 }));
      base.position.y = 0.9;
      group.add(base);

      for (const ox of [-6, 6]) {
        const barA = new THREE.Mesh(new THREE.BoxGeometry(10, 1.8, 3), padMat);
        barA.position.set(ox, 1.8, -4);
        barA.rotation.y = -0.65;
        const barB = new THREE.Mesh(new THREE.BoxGeometry(10, 1.8, 3), padMat);
        barB.position.set(ox, 1.8, 4);
        barB.rotation.y = 0.65;
        group.add(barA, barB);
      }
    } else if (item.kind === 'shield') {
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(12, 0),
        new THREE.MeshStandardMaterial({
          color: 0x7be8f2,
          emissive: 0x00c8d6,
          emissiveIntensity: 0.95,
          transparent: true,
          opacity: 0.85
        })
      );
      core.position.y = 14;
      group.add(core);
      group.userData.spinner = core;
    } else if (item.kind === 'oil') {
      const orb = new THREE.Mesh(
        new THREE.DodecahedronGeometry(11, 0),
        new THREE.MeshStandardMaterial({ color: 0x26d95e, emissive: 0x26d95e, emissiveIntensity: 0.95 })
      );
      orb.position.y = 13;
      group.add(orb);
      group.userData.spinner = orb;
    } else if (item.kind === 'megaNitro') {
      const boltGroup = new THREE.Group();
      boltGroup.position.y = 15;
      const boltMat = new THREE.MeshStandardMaterial({
        color: 0xffe600,
        emissive: 0xffe600,
        emissiveIntensity: 1.1
      });
      const topCone = new THREE.Mesh(new THREE.ConeGeometry(7, 13, 6), boltMat);
      topCone.position.y = 6;
      const botCone = new THREE.Mesh(new THREE.ConeGeometry(7, 13, 6), boltMat);
      botCone.rotation.x = Math.PI;
      botCone.position.y = -6;
      boltGroup.add(topCone, botCone);
      group.add(boltGroup);
      group.userData.spinner = boltGroup;
    } else if (item.kind === 'emp') {
      const empGroup = new THREE.Group();
      empGroup.position.y = 14;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(11, 2.4, 8, 22),
        new THREE.MeshStandardMaterial({ color: 0xff2a9d, emissive: 0xff2a9d, emissiveIntensity: 1.15 })
      );
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(5, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0xffb3dc })
      );
      empGroup.add(ring, core);
      group.add(empGroup);
      group.userData.spinner = empGroup;
    } else if (item.kind === 'overdrive') {
      const odGroup = new THREE.Group();
      odGroup.position.y = 15;
      const star = new THREE.Mesh(
        new THREE.IcosahedronGeometry(11, 0),
        new THREE.MeshStandardMaterial({ color: 0xff9e2c, emissive: 0xff8c1a, emissiveIntensity: 1.1 })
      );
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(15, 1.4, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xffe0b2 })
      );
      halo.rotation.x = Math.PI * 0.5;
      odGroup.add(star, halo);
      group.add(odGroup);
      group.userData.spinner = odGroup;
    }

    this.actorsGroup.add(group);
    return group;
  }

  createOilPuddleMesh(puddle) {
    const group = new THREE.Group();
    group.position.set(puddle.x, 0.55, puddle.y);

    const outer = new THREE.Mesh(
      new THREE.CylinderGeometry(puddle.radius, puddle.radius * 1.06, 0.8, 18),
      new THREE.MeshStandardMaterial({
        color: 0x3b1266,
        emissive: 0x20b852,
        emissiveIntensity: 0.55,
        roughness: 0.25,
        metalness: 0.65
      })
    );
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(puddle.radius * 0.72, puddle.radius * 0.94, 20),
      new THREE.MeshBasicMaterial({ color: 0x2bff6e, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.y = 0.6;

    group.add(outer, ring);
    this.actorsGroup.add(group);
    return group;
  }

  createEmpWaveMesh(wave) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.84, 1.0, 40),
      new THREE.MeshBasicMaterial({
        color: 0xff2a9d,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    mesh.rotation.x = -Math.PI * 0.5;
    mesh.position.set(wave.x, 3.2, wave.y);
    mesh.renderOrder = 10;
    this.actorsGroup.add(mesh);
    return mesh;
  }

  clearActors() {
    this.disposeGroup(this.actorsGroup);
    this.itemMeshes.clear();
    this.oilMeshes.clear();
    this.empWaveMeshes.clear();
    this.carVisuals.clear();
  }

  syncScene(state, nowSec, dt = 0.016) {
    this.buildTrack(state.activeTrack);

    const seenItems = this._seenItems;
    seenItems.clear();
    for (const item of state.trackItems) {
      seenItems.add(item.id);
      let mesh = this.itemMeshes.get(item.id);
      if (!mesh) {
        mesh = this.createItemMesh(item);
        this.itemMeshes.set(item.id, mesh);
      }
      mesh.visible = item.active;
      if (mesh.visible && mesh.userData.spinner) {
        mesh.userData.spinner.rotation.y = nowSec * 2.2;
        mesh.userData.spinner.position.y = 14 + Math.sin(nowSec * 4.5 + item.sampleIdx) * 3;
      }
    }
    for (const [id, mesh] of this.itemMeshes.entries()) {
      if (!seenItems.has(id)) {
        this.actorsGroup.remove(mesh);
        this.disposeObjectTree(mesh);
        this.itemMeshes.delete(id);
      }
    }

    const seenOils = this._seenOils;
    seenOils.clear();
    for (const puddle of state.oilPuddles) {
      seenOils.add(puddle.id);
      let mesh = this.oilMeshes.get(puddle.id);
      if (!mesh) {
        mesh = this.createOilPuddleMesh(puddle);
        this.oilMeshes.set(puddle.id, mesh);
      }
      const pulse = 1 + Math.sin(nowSec * 6) * 0.05;
      mesh.scale.set(pulse, 1, pulse);
    }
    for (const [id, mesh] of this.oilMeshes.entries()) {
      if (!seenOils.has(id)) {
        this.actorsGroup.remove(mesh);
        this.disposeObjectTree(mesh);
        this.oilMeshes.delete(id);
      }
    }

    const seenWaves = this._seenWaves;
    seenWaves.clear();
    for (const wave of state.empWaves) {
      seenWaves.add(wave.id);
      let mesh = this.empWaveMeshes.get(wave.id);
      if (!mesh) {
        mesh = this.createEmpWaveMesh(wave);
        this.empWaveMeshes.set(wave.id, mesh);
      }
      const radius = Math.max(12, wave.radius);
      mesh.scale.set(radius, radius, 1);
      mesh.material.opacity = Math.max(0, (wave.life / wave.maxLife) * 0.75);
    }
    for (const [id, mesh] of this.empWaveMeshes.entries()) {
      if (!seenWaves.has(id)) {
        this.actorsGroup.remove(mesh);
        this.disposeObjectTree(mesh);
        this.empWaveMeshes.delete(id);
      }
    }

    const seenCars = this._seenCars;
    seenCars.clear();
    const chassisLerp = 1 - Math.exp(-14 * dt);
    const driftLerp = 1 - Math.exp(-12 * dt);

    for (const car of state.cars) {
      seenCars.add(car.playerId);
      let vis = this.carVisuals.get(car.playerId);
      if (!vis) {
        vis = this.createCarVisual(car);
        this.carVisuals.set(car.playerId, vis);
      }

      const blinkHide = car.respawnFlash > 0 && Math.floor(nowSec * 16) % 2 === 0;
      vis.root.visible = !blinkHide;
      const hopY = car.hopTimer > 0 ? Math.sin((car.hopTimer / 0.16) * Math.PI) * 5.2 : 0;
      vis.root.position.set(car.x, hopY, car.y);
      vis.root.rotation.y = -car.angle;

      const targetRoll = car.isDrifting ? car.driftDir * 0.22 + car.steerSmooth * 0.08 : car.steerSmooth * 0.11;
      const targetPitch = car.nitroActive || car.boostTimer > 0 ? 0.08 : 0;
      vis.chassisPivot.rotation.x += (targetRoll - vis.chassisPivot.rotation.x) * chassisLerp;
      vis.chassisPivot.rotation.y += (-car.driftVisualAngle - vis.chassisPivot.rotation.y) * driftLerp;
      vis.chassisPivot.rotation.z += (targetPitch - vis.chassisPivot.rotation.z) * chassisLerp;
      vis.aimGroup.rotation.y = -car.steerSmooth * 0.45;

      for (const pivot of vis.frontWheelPivots) {
        pivot.rotation.y = -car.steerSmooth * 0.5;
      }
      const wheelSpinDelta = (car.speed / 3.8) * dt;
      for (const spinner of vis.wheelSpinners) {
        spinner.rotation.z -= wheelSpinDelta;
      }
      if (vis.tailLightMat) {
        vis.tailLightMat.emissiveIntensity = car.isDrifting ? 2.4 : 1.05;
      }

      const blazing = car.nitroActive || car.boostTimer > 0;
      vis.flameGroup.visible = blazing;
      if (blazing) {
        const pulseFlame = 1.05 + Math.sin(nowSec * 42 + car.slotIndex * 2) * 0.18;
        vis.flameGroup.scale.set(pulseFlame, 1, 1);
      }

      vis.shieldMesh.visible = car.shieldTimer > 0;
      if (vis.shieldMesh.visible) {
        vis.shieldMesh.rotation.y = nowSec * 3.0;
        vis.shieldMesh.rotation.x = nowSec * 1.6;
      }

      vis.oilCarryMesh.visible = car.heldItem === 'oil';
      vis.empCarryMesh.visible = car.heldItem === 'emp';
      if (vis.empCarryMesh.visible) {
        vis.empCarryMesh.rotation.y = nowSec * 4.5;
      }
      vis.overdriveMesh.visible = car.overdriveTimer > 0;
      if (vis.overdriveMesh.visible) {
        const pulse = 1 + Math.sin(nowSec * 14) * 0.05;
        vis.overdriveMesh.scale.set(pulse, pulse, pulse);
      }
      vis.underLight.intensity = car.overdriveTimer > 0 ? 78 : blazing ? 68 : car.connected ? 34 : 12;

      const wantedLabel = car.connected ? car.name : `${car.name} (OFF)`;
      if (vis.labelKey !== wantedLabel) {
        vis.root.remove(vis.labelSprite);
        if (vis.labelSprite.material.map) vis.labelSprite.material.map.dispose();
        vis.labelSprite.material.dispose();
        vis.labelSprite = this.createNameSprite(wantedLabel, car.connected ? car.color.hex : '#FFB4BC');
        vis.root.add(vis.labelSprite);
        vis.labelKey = wantedLabel;
      }

      this.updateTrailRibbon(vis.trailLeft, car.trailLeft, car.color.hex);
      this.updateTrailRibbon(vis.trailRight, car.trailRight, car.color.hex);
    }

    for (const [pid, vis] of this.carVisuals.entries()) {
      if (!seenCars.has(pid)) {
        this.actorsGroup.remove(vis.root, vis.trailLeft.mesh, vis.trailRight.mesh);
        this.disposeObjectTree(vis.root);
        vis.trailLeft.geo.dispose();
        vis.trailLeft.mat.dispose();
        vis.trailRight.geo.dispose();
        vis.trailRight.mat.dispose();
        this.carVisuals.delete(pid);
      }
    }

    const activeCount = Math.min(state.particles.length, SPARK_POOL_SIZE);
    const tmpColor = this._tmpColor;
    for (let i = 0; i < SPARK_POOL_SIZE; i += 1) {
      const v = i * 3;
      if (i < activeCount) {
        const p = state.particles[i];
        this.sparkPositions[v] = p.x;
        this.sparkPositions[v + 1] = p.zHeight;
        this.sparkPositions[v + 2] = p.y;
        tmpColor.set(p.color);
        const fade = Math.max(0.1, p.life / p.maxLife);
        this.sparkColors[v] = tmpColor.r * fade;
        this.sparkColors[v + 1] = tmpColor.g * fade;
        this.sparkColors[v + 2] = tmpColor.b * fade;
      } else {
        this.sparkPositions[v] = 0;
        this.sparkPositions[v + 1] = -9999;
        this.sparkPositions[v + 2] = 0;
      }
    }
    this.sparkGeo.attributes.position.needsUpdate = true;
    this.sparkGeo.attributes.color.needsUpdate = true;
  }

  render(camState, hideCarId = null) {
    const w = this.viewportW;
    const h = this.viewportH;
    this.renderer.setScissorTest(false);
    this.renderer.autoClear = true;
    this.renderer.setViewport(0, 0, w, h);

    if (Math.abs(this.camera.aspect - w / Math.max(1, h)) > 0.001 || Math.abs(this.camera.fov - camState.fov) > 0.005) {
      this.camera.aspect = w / Math.max(1, h);
      this.camera.fov = camState.fov;
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.set(camState.posX, camState.posY, camState.posZ);
    this.camera.lookAt(camState.lookX, 0, camState.lookZ);

    const hiddenVis = hideCarId ? this.carVisuals.get(hideCarId) : null;
    if (hiddenVis && hiddenVis.labelSprite) hiddenVis.labelSprite.visible = false;

    if (this.composer && this.useBloom) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (hiddenVis && hiddenVis.labelSprite) hiddenVis.labelSprite.visible = true;
  }

  renderSplit(viewports) {
    const totalW = this.viewportW;
    const totalH = this.viewportH;

    this.renderer.setScissorTest(true);
    this.renderer.autoClear = false;
    this.renderer.setViewport(0, 0, totalW, totalH);
    this.renderer.setScissor(0, 0, totalW, totalH);
    this.renderer.clear();

    for (const vp of viewports) {
      const glY = totalH - vp.top - vp.height;
      this.renderer.setViewport(vp.left, glY, vp.width, vp.height);
      this.renderer.setScissor(vp.left, glY, vp.width, vp.height);
      this.renderer.clearDepth();

      this.camera.aspect = vp.width / Math.max(1, vp.height);
      this.camera.fov = vp.camState.fov;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(vp.camState.posX, vp.camState.posY, vp.camState.posZ);
      this.camera.lookAt(vp.camState.lookX, 0, vp.camState.lookZ);

      const hiddenVis = vp.hideCarId ? this.carVisuals.get(vp.hideCarId) : null;
      if (hiddenVis && hiddenVis.labelSprite) hiddenVis.labelSprite.visible = false;

      this.renderer.render(this.scene, this.camera);

      if (hiddenVis && hiddenVis.labelSprite) hiddenVis.labelSprite.visible = true;
    }

    this.renderer.setScissorTest(false);
    this.renderer.autoClear = true;
    this.renderer.setViewport(0, 0, totalW, totalH);
  }

  destroy() {
    this.clearActors();
    this.disposeGroup(this.trackGroup);

    if (this.floorMesh) {
      this.scene.remove(this.floorMesh);
      this.floorMesh.geometry.dispose();
      this.floorMesh.material.dispose();
      this.floorMesh = null;
    }
    if (this.floorTex) {
      this.floorTex.dispose();
      this.floorTex = null;
    }
    if (this.sparkPoints) {
      this.scene.remove(this.sparkPoints);
      this.sparkPoints = null;
    }
    if (this.sparkGeo) {
      this.sparkGeo.dispose();
      this.sparkGeo = null;
    }
    if (this.sparkMat) {
      this.sparkMat.dispose();
      this.sparkMat = null;
    }
    if (this.headBeamTex) {
      this.headBeamTex.dispose();
      this.headBeamTex = null;
    }
    if (this.bloomPass && typeof this.bloomPass.dispose === 'function') {
      this.bloomPass.dispose();
    }
    if (this.composer) {
      this.composer.renderTarget1?.dispose?.();
      this.composer.renderTarget2?.dispose?.();
      this.composer.dispose?.();
      this.composer = null;
    }
    this.bloomPass = null;
    this.disposeObjectTree(this.scene);
    this.scene.clear();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

let runtime = null;

function getActiveHumanCars() {
  if (!runtime) return [];
  return runtime.cars
    .filter((c) => !c.isBot && c.connected)
    .sort((a, b) => a.slotIndex - b.slotIndex);
}

function isSplitScreenActive() {
  if (!runtime) return false;
  return runtime.cameraMode === 'chase' && getActiveHumanCars().length >= 2;
}

function updateCameraButtonLabel() {
  if (!runtime || !runtime.els.btnCamera) return;
  if (runtime.cameraMode === 'chase') {
    runtime.els.btnCamera.textContent = getActiveHumanCars().length >= 2 ? 'Kamera: 3D Split' : 'Kamera: 3D Chase';
  } else if (runtime.cameraMode === 'overhead') {
    runtime.els.btnCamera.textContent = 'Kamera: 3D Atas';
  } else {
    runtime.els.btnCamera.textContent = 'Kamera: 3D Bersama';
  }
}

function showCallout(text, duration = 1.6) {
  if (!runtime) return;
  runtime.calloutMessage = text;
  runtime.calloutTimer = duration;
}

function spawnParticles(x, y, color, count, speedMin, speedMax, life = 0.45) {
  if (!runtime) return;
  const tier = runtime.ctx.perf.getTier();
  const actualCount = tier === 'low' ? Math.max(1, Math.floor(count * 0.5)) : count;
  for (let i = 0; i < actualCount; i += 1) {
    if (runtime.particles.length >= SPARK_POOL_SIZE) runtime.particles.shift();
    const a = Math.random() * Math.PI * 2;
    const spd = speedMin + Math.random() * (speedMax - speedMin);
    runtime.particles.push({
      x,
      y,
      zHeight: 5 + Math.random() * 6,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      vz: 85 + Math.random() * 145,
      color,
      life,
      maxLife: life
    });
  }
}

function sendHaptic(playerId, kind) {
  if (!runtime) return;
  const car = runtime.cars.find((c) => c.playerId === playerId);
  if (!car || car.isBot) return;
  runtime.ctx.net.sendHaptic(playerId, kind);
}

function findNearestSampleLocal(track, x, y, hintIdx, windowBack = 20, windowForward = 32) {
  const samples = track.samples;
  const n = samples.length;
  let bestIdx = hintIdx;
  let bestDistSq = Infinity;

  for (let offset = -windowBack; offset <= windowForward; offset += 1) {
    const idx = (hintIdx + offset + n) % n;
    const s = samples[idx];
    const dx = x - s.x;
    const dy = y - s.y;
    const dSq = dx * dx + dy * dy;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestIdx = idx;
    }
  }
  return { idx: bestIdx, dist: Math.sqrt(bestDistSq), sample: samples[bestIdx] };
}

function isInsideCrossingAsphalt(track, x, y, activeIdx) {
  if (!track.hasIntersection) return false;
  const samples = track.samples;
  const n = samples.length;
  const minGap = Math.floor(n * 0.10);
  const limitSq = (track.halfWidth - GAME_CONFIG.CAR_RADIUS * 0.6) ** 2;

  for (let j = 0; j < n; j += 2) {
    const gap = Math.min(Math.abs(activeIdx - j), n - Math.abs(activeIdx - j));
    if (gap < minGap) continue;
    const s = samples[j];
    const dx = x - s.x;
    const dy = y - s.y;
    if (dx * dx + dy * dy <= limitSq) {
      return true;
    }
  }
  return false;
}

function respawnCarAtCheckpoint(car) {
  const track = runtime.activeTrack;
  const sample = track.samples[car.lastCheckpointSample];
  car.x = sample.x;
  car.y = sample.y;
  car.angle = Math.atan2(sample.ty, sample.tx);
  car.vx = sample.tx * 95;
  car.vy = sample.ty * 95;
  car.segIdx = car.lastCheckpointSample;
  car.oilTimer = 0;
  car.nitroActive = false;
  car.isDrifting = false;
  car.driftDir = 0;
  car.angularVel = 0;
  car.driftVisualAngle = 0;
  car.respawnFlash = 1.0;
  car.trailLeft = [];
  car.trailRight = [];
  if (car.cam) {
    car.cam.chaseAngle = car.angle;
    car.cam.posX = car.x - Math.cos(car.angle) * 178;
    car.cam.posY = 94;
    car.cam.posZ = car.y - Math.sin(car.angle) * 178;
    car.cam.lookX = car.x + Math.cos(car.angle) * 135;
    car.cam.lookZ = car.y + Math.sin(car.angle) * 135;
  }

  spawnParticles(car.x, car.y, car.color.hex, 20, 60, 210, 0.55);
  showCallout(`${car.name} kembali ke checkpoint`, 1.4);
}

function fireEmpPulse(caster) {
  runtime.audio.playEmp();
  sendHaptic(caster.playerId, 'nitro');
  runtime.camera.shake = Math.min(14, runtime.camera.shake + 7);

  runtime.empWaves.push({
    id: runtime.nextWaveId++,
    x: caster.x,
    y: caster.y,
    radius: 20,
    maxRadius: GAME_CONFIG.EMP_RADIUS,
    life: 0.52,
    maxLife: 0.52
  });

  spawnParticles(caster.x, caster.y, '#FF2A9D', 22, 90, 260, 0.45);

  for (let i = runtime.oilPuddles.length - 1; i >= 0; i -= 1) {
    const p = runtime.oilPuddles[i];
    if (Math.hypot(p.x - caster.x, p.y - caster.y) <= GAME_CONFIG.EMP_RADIUS) {
      spawnParticles(p.x, p.y, '#2BFF6E', 10, 40, 150, 0.35);
      runtime.oilPuddles.splice(i, 1);
    }
  }

  let hitCount = 0;
  for (const target of runtime.cars) {
    if (target.playerId === caster.playerId || !target.connected || target.finished) continue;
    if (Math.hypot(target.x - caster.x, target.y - caster.y) <= GAME_CONFIG.EMP_RADIUS) {
      if (target.shieldTimer > 0 || target.overdriveTimer > 0) {
        spawnParticles(target.x, target.y, '#00D9E6', 14, 60, 190, 0.4);
      } else {
        target.empSlowTimer = GAME_CONFIG.EMP_SLOW_DURATION;
        target.nitroActive = false;
        target.vx *= 0.65;
        target.vy *= 0.65;
        if (target.cam) target.cam.shake = Math.min(14, target.cam.shake + 8);
        sendHaptic(target.playerId, 'collision');
        spawnParticles(target.x, target.y, '#FF2A9D', 18, 60, 210, 0.48);
        hitCount += 1;
      }
    }
  }

  if (hitCount > 0) {
    showCallout(`${caster.name}: EMP mengenai ${hitCount} lawan!`, 1.4);
  }
}

function updateRankings() {
  const sorted = [...runtime.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishRank - b.finishRank;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progressScore - a.progressScore;
  });
  sorted.forEach((car, idx) => {
    car.position = idx + 1;
  });
  return sorted;
}

function concludeRace() {
  if (!runtime || runtime.finished) return;
  runtime.finished = true;
  runtime.phase = 'finished';
  runtime.audio.updateDriveAudio(false, 0, 0);
  runtime.audio.pause();

  const ranked = updateRankings();
  const points = {};
  const rows = ranked.map((car, idx) => {
    const pts = !car.isBot ? (GAME_CONFIG.POINTS_BY_RANK[idx] || 1) : 0;
    if (!car.isBot) points[car.playerId] = pts;
    const finishedClean = car.finished && Number.isFinite(car.finishTime);
    return {
      id: car.playerId,
      name: car.name,
      color: car.color.hex,
      isBot: Boolean(car.isBot),
      detail: finishedClean
        ? formatTime(car.finishTime)
        : `Lap ${Math.min(car.lap, GAME_CONFIG.TOTAL_LAPS)}/${GAME_CONFIG.TOTAL_LAPS} (DNF)`,
      bestTimeSec: finishedClean ? Number(car.finishTime.toFixed(2)) : null
    };
  });

  pushPlayerStates(true);
  runtime.ctx.finish({
    ranking: ranked.map((car) => car.playerId),
    points,
    summary: {
      isDraw: false,
      winnerName: ranked[0] ? ranked[0].name : '',
      rows
    }
  });
}

function completeCarRace(car) {
  if (car.finished || !runtime) return;
  car.finished = true;
  runtime.finishCount += 1;
  car.finishRank = runtime.finishCount;
  car.finishTime = runtime.raceClock;

  runtime.audio.playFinish();
  sendHaptic(car.playerId, 'finish');
  spawnParticles(car.x, car.y, car.color.hex, 32, 80, 260, 0.8);

  if (runtime.finishCount === 1) {
    runtime.finishGraceTimer = GAME_CONFIG.FINISH_GRACE_SECONDS;
    showCallout(`${car.name} FINISH PERTAMA!`, 2.0);
  }

  const activeCars = runtime.cars.filter((c) => !c.isBot && c.connected);
  if ((activeCars.length > 0 && activeCars.every((c) => c.finished)) || runtime.cars.every((c) => c.finished)) {
    concludeRace();
  }
}

function updateCheckpointProgress(car, prevSeg) {
  const track = runtime.activeTrack;
  const n = track.samples.length;
  const cpIdx = track.checkpointIndices[car.nextCheckpoint];

  const distFromPrev = (cpIdx - prevSeg + n) % n;
  const stepForward = (car.segIdx - prevSeg + n) % n;

  if (stepForward < n * 0.4 && distFromPrev <= stepForward + 6 && distFromPrev < 35) {
    car.lastCheckpointSample = cpIdx;
    car.checkpointsCleared += 1;
    runtime.checkpointFlash = Math.max(runtime.checkpointFlash, 0.45);

    const wasFinishLine = car.nextCheckpoint === 0;
    car.nextCheckpoint = (car.nextCheckpoint + 1) % track.checkpointIndices.length;

    if (wasFinishLine) {
      car.lap += 1;
      if (car.lap > GAME_CONFIG.TOTAL_LAPS) {
        completeCarRace(car);
        return;
      }
      runtime.audio.playCheckpoint();
      if (car.lap === GAME_CONFIG.TOTAL_LAPS) {
        showCallout(`${car.name}: LAP TERAKHIR!`, 1.8);
      } else {
        showCallout(`${car.name}: LAP ${car.lap}/${GAME_CONFIG.TOTAL_LAPS}`, 1.2);
      }
    } else {
      runtime.audio.playCheckpoint();
    }
  }

  const totalCp = track.checkpointIndices.length;
  const segPerCp = n / totalCp;
  const cpSample = track.checkpointIndices[(car.nextCheckpoint - 1 + totalCp) % totalCp];
  const distPastCp = (car.segIdx - cpSample + n) % n;
  const clampedLocal = distPastCp < segPerCp * 1.4 ? distPastCp : 0;
  car.progressScore = car.checkpointsCleared * segPerCp + clampedLocal;
}

function computeBotInput(car, dt) {
  const track = runtime.activeTrack;
  const samples = track.samples;
  const n = samples.length;

  car.botLaneTimer -= dt;
  if (car.botLaneTimer <= 0) {
    car.botLaneTimer = 2.2 + Math.random() * 2.4;
    car.botLaneOffset = (Math.random() - 0.5) * 0.65 * track.halfWidth;
  }

  const avgSegLen = track.totalLength / n;
  const lookAhead = Math.max(6, Math.round(300 / avgSegLen));
  const targetSample = samples[(car.segIdx + lookAhead) % n];
  let aimX = targetSample.x + targetSample.nx * car.botLaneOffset;
  let aimY = targetSample.y + targetSample.ny * car.botLaneOffset;

  for (const item of runtime.trackItems) {
    if (!item.active) continue;
    const d = Math.hypot(item.x - car.x, item.y - car.y);
    if (d < 210 && d > 24) {
      const toItem = Math.atan2(item.y - car.y, item.x - car.x);
      if (Math.abs(wrapAngle(toItem - car.angle)) < 0.52) {
        aimX = lerp(aimX, item.x, 0.58);
        aimY = lerp(aimY, item.y, 0.58);
        break;
      }
    }
  }

  for (const puddle of runtime.oilPuddles) {
    if (puddle.armTimer > 0) continue;
    const d = Math.hypot(puddle.x - car.x, puddle.y - car.y);
    if (d < 150) {
      const toOil = Math.atan2(puddle.y - car.y, puddle.x - car.x);
      const rel = wrapAngle(toOil - car.angle);
      if (Math.abs(rel) < 0.45) {
        const dodgeSide = rel >= 0 ? -1 : 1;
        aimX += targetSample.nx * dodgeSide * 65;
        aimY += targetSample.ny * dodgeSide * 65;
        break;
      }
    }
  }

  const desiredAngle = Math.atan2(aimY - car.y, aimX - car.x);
  const angleErr = wrapAngle(desiredAngle - car.angle);

  const nearAhead = Math.max(3, Math.round(115 / avgSegLen));
  const farAhead = Math.max(12, Math.round(500 / avgSegLen));
  const nearS = samples[(car.segIdx + nearAhead) % n];
  const farS = samples[(car.segIdx + farAhead) % n];
  const curvature = Math.abs(
    wrapAngle(Math.atan2(farS.ty, farS.tx) - Math.atan2(nearS.ty, nearS.tx))
  );

  car.input.steer = clamp(angleErr * 2.1, -1, 1);
  car.input.drift = curvature > 0.38 && Math.abs(angleErr) > 0.16 && car.speed > 175;
  car.input.nitro = curvature < 0.24 && Math.abs(angleErr) < 0.25 && car.nitro >= 60;

  if (car.heldItem === 'emp') {
    const rivalNear = runtime.cars.some(
      (other) =>
        other.playerId !== car.playerId &&
        other.connected &&
        !other.finished &&
        Math.hypot(other.x - car.x, other.y - car.y) < GAME_CONFIG.EMP_RADIUS * 0.85
    );
    if (rivalNear) car.input.dropOilQueued = true;
  } else if (car.heldItem === 'oil') {
    const fx = Math.cos(car.angle);
    const fy = Math.sin(car.angle);
    const rivalBehind = runtime.cars.some((other) => {
      if (other.playerId === car.playerId || !other.connected || other.finished) return false;
      const dx = other.x - car.x;
      const dy = other.y - car.y;
      const d = Math.hypot(dx, dy);
      const dot = dx * fx + dy * fy;
      return d < 210 && dot < -20;
    });
    if (rivalBehind) car.input.dropOilQueued = true;
  }

  const humans = runtime.cars.filter((c) => !c.isBot && c.connected && !c.finished);
  if (humans.length > 0) {
    const leadHuman = humans.reduce((best, cur) => (cur.progressScore > best.progressScore ? cur : best), humans[0]);
    const gap = car.progressScore - leadHuman.progressScore;
    const targetPace = gap > 38 ? 0.90 : gap < -45 ? 1.04 : car.botSkill;
    car.botPace = lerp(car.botPace, targetPace, Math.min(1, dt * 1.5));
  } else {
    car.botPace = car.botSkill;
  }
}

function updateCarPhysics(car, dt) {
  const track = runtime.activeTrack;
  car.wallHitCooldown = Math.max(0, car.wallHitCooldown - dt);
  car.hapticCooldown = Math.max(0, car.hapticCooldown - dt);
  car.respawnFlash = Math.max(0, car.respawnFlash - dt * 1.4);
  car.shieldTimer = Math.max(0, car.shieldTimer - dt);
  car.overdriveTimer = Math.max(0, car.overdriveTimer - dt);
  car.empSlowTimer = Math.max(0, car.empSlowTimer - dt);
  car.boostTimer = Math.max(0, car.boostTimer - dt);
  car.oilTimer = Math.max(0, car.oilTimer - dt);
  car.hopTimer = Math.max(0, car.hopTimer - dt);

  if (!car.connected) {
    const brakeFactor = Math.exp(-5.5 * dt);
    car.vx *= brakeFactor;
    car.vy *= brakeFactor;
    car.speed = Math.hypot(car.vx, car.vy);
    car.isDrifting = false;
    car.nitroActive = false;
    car.x += car.vx * dt;
    car.y += car.vy * dt;
    return;
  }

  if (car.finished) {
    const slowFactor = Math.exp(-2.8 * dt);
    car.vx *= slowFactor;
    car.vy *= slowFactor;
    car.speed = Math.hypot(car.vx, car.vy);
    car.isDrifting = false;
    car.nitroActive = false;
    car.x += car.vx * dt;
    car.y += car.vy * dt;
    return;
  }

  if (car.isBot) {
    computeBotInput(car, dt);
  } else {
    const firstHuman = runtime.cars.find((c) => !c.isBot && c.connected);
    if (firstHuman && car.playerId === firstHuman.playerId && runtime.keyboard.active) {
      let kbSteer = 0;
      if (runtime.keyboard.left && !runtime.keyboard.right) kbSteer = -1;
      else if (runtime.keyboard.right && !runtime.keyboard.left) kbSteer = 1;
      car.input.steer = kbSteer;
      car.input.drift = runtime.keyboard.drift;
      car.input.nitro = runtime.keyboard.nitro;
      if (runtime.keyboard.dropOilQueued) {
        car.input.dropOilQueued = true;
        runtime.keyboard.dropOilQueued = false;
      }
    }
  }

  if (car.input.nitro && !car.nitroActive && car.nitro >= GAME_CONFIG.NITRO_MIN_CHARGE) {
    car.nitroActive = true;
    runtime.audio.playNitro();
    sendHaptic(car.playerId, 'nitro');
    spawnParticles(
      car.x - Math.cos(car.angle) * 18,
      car.y - Math.sin(car.angle) * 18,
      car.color.hex,
      16,
      80,
      240,
      0.42
    );
  }

  if (car.nitroActive) {
    car.nitro -= (100 / GAME_CONFIG.NITRO_DURATION) * dt;
    if (car.nitro <= 0) {
      car.nitro = 0;
      car.nitroActive = false;
    }
  } else {
    car.nitro = Math.min(100, car.nitro + GAME_CONFIG.NITRO_PASSIVE_CHARGE * dt);
  }

  if (car.input.dropOilQueued) {
    car.input.dropOilQueued = false;
    if (car.heldItem === 'oil') {
      car.heldItem = null;
      runtime.oilPuddles.push({
        id: runtime.nextOilId++,
        x: car.x - Math.cos(car.angle) * 30,
        y: car.y - Math.sin(car.angle) * 30,
        ownerSlot: car.slotIndex,
        armTimer: 0.65,
        life: GAME_CONFIG.OIL_LIFETIME,
        hitsLeft: 2,
        radius: 26
      });
      runtime.audio.playPickup();
    } else if (car.heldItem === 'emp') {
      car.heldItem = null;
      fireEmpPulse(car);
    }
  }

  const targetSteer = car.input.steer;
  const rampingIn = Math.abs(targetSteer) > Math.abs(car.steerSmooth);
  const rampRate = rampingIn ? GAME_CONFIG.STEER_RAMP_IN : GAME_CONFIG.STEER_RAMP_OUT;
  car.steerSmooth = damp(car.steerSmooth, targetSteer, rampRate, dt);
  if (Math.abs(car.steerSmooth) < 0.01 && targetSteer === 0) {
    car.steerSmooth = 0;
  }
  const steerCurved = Math.sign(car.steerSmooth) * Math.pow(Math.abs(car.steerSmooth), GAME_CONFIG.STEER_CURVE_EXP);

  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const rx = -fy;
  const ry = fx;

  let vFwd = car.vx * fx + car.vy * fy;
  let vLat = car.vx * rx + car.vy * ry;

  const spinningOil = car.oilTimer > 0;
  const holdingDrift = car.input.drift && vFwd > 85 && !spinningOil;

  const wasDrifting = car.isDrifting;
  if (holdingDrift) {
    if (car.driftDir === 0 && Math.abs(car.input.steer) > 0.12) {
      car.driftDir = Math.sign(car.input.steer);
      car.hopTimer = 0.16;
    }
    car.isDrifting = car.driftDir !== 0;
  } else {
    car.isDrifting = false;
    car.driftDir = 0;
  }

  let speedMult = 1.0;
  let accel = GAME_CONFIG.ACCELERATION;
  if (car.nitroActive) {
    speedMult = Math.max(speedMult, GAME_CONFIG.NITRO_SPEED_MULT);
    accel += GAME_CONFIG.NITRO_ACCEL_BONUS;
  }
  if (car.boostTimer > 0) {
    speedMult = Math.max(speedMult, GAME_CONFIG.BOOST_PAD_SPEED_MULT);
    accel += 340;
  }
  if (car.overdriveTimer > 0) {
    speedMult = Math.max(speedMult, GAME_CONFIG.OVERDRIVE_SPEED_MULT);
    accel += 260;
  }
  if (!car.isDrifting && !car.nitroActive && Math.abs(steerCurved) > 0.25) {
    speedMult *= 1 - Math.abs(steerCurved) * GAME_CONFIG.CORNER_SPEED_TRIM;
  }
  if (car.empSlowTimer > 0) {
    speedMult *= 0.62;
    accel *= 0.55;
    if (Math.random() < 0.35) {
      spawnParticles(car.x, car.y, '#FF2A9D', 1, 35, 110, 0.22);
    }
  }
  if (spinningOil) {
    speedMult *= 0.72;
    accel *= 0.5;
  }

  const maxSpeed = GAME_CONFIG.MAX_SPEED * speedMult * (car.isBot ? car.botPace : 1.0);

  const steerAuth = clamp(Math.abs(vFwd) / 70, 0.45, 1.0);
  let targetAngVel = 0;

  if (car.isDrifting) {
    const align = car.steerSmooth * car.driftDir;
    let arcTurn = GAME_CONFIG.DRIFT_BASE_TURN;
    if (align > 0) {
      arcTurn = lerp(GAME_CONFIG.DRIFT_BASE_TURN, GAME_CONFIG.DRIFT_TIGHT_TURN, align);
    } else if (align < 0) {
      arcTurn = lerp(GAME_CONFIG.DRIFT_BASE_TURN, GAME_CONFIG.DRIFT_WIDE_TURN, -align);
    }
    targetAngVel = car.driftDir * arcTurn * steerAuth;
  } else {
    targetAngVel = steerCurved * GAME_CONFIG.TURN_SPEED * steerAuth;

    const aheadIdx = (car.segIdx + 9) % track.samples.length;
    const aheadSample = track.samples[aheadIdx];
    const roadAngle = Math.atan2(aheadSample.ty, aheadSample.tx);
    const roadDelta = wrapAngle(roadAngle - car.angle);
    if (Math.abs(roadDelta) < 0.85) {
      const opposing = targetSteer !== 0 && Math.sign(targetSteer) !== Math.sign(roadDelta);
      if (!opposing) {
        targetAngVel += clamp(roadDelta * 1.4, -0.95, 0.95) * GAME_CONFIG.TRACK_FLOW_ASSIST * steerAuth;
      }
    }
  }

  if (spinningOil) {
    targetAngVel = Math.sin(runtime.raceClock * 18 + car.slotIndex) * 4.0 + steerCurved * 1.3;
  }

  const angSmooth = car.isDrifting ? 11 : 13;
  car.angularVel = damp(car.angularVel, targetAngVel, angSmooth, dt);
  car.angle += car.angularVel * dt;

  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  const nrx = -nfy;
  const nry = nfx;

  vFwd = car.vx * nfx + car.vy * nfy;
  vLat = car.vx * nrx + car.vy * nry;

  if (vFwd < maxSpeed) {
    vFwd = Math.min(maxSpeed, vFwd + accel * dt);
  } else {
    vFwd = damp(vFwd, maxSpeed, 4.0, dt);
  }

  if (car.isDrifting) {
    vFwd = Math.max(150, vFwd - GAME_CONFIG.DRIFT_DECEL * dt);
  }

  let grip = car.isDrifting ? GAME_CONFIG.DRIFT_GRIP : GAME_CONFIG.NORMAL_GRIP;
  if (spinningOil) grip = 1.8;

  vLat *= Math.exp(-grip * dt);
  vLat = clamp(vLat, -195, 195);

  const targetVisualSlip = car.isDrifting
    ? car.driftDir * (GAME_CONFIG.DRIFT_VISUAL_SLIP * (0.75 + Math.max(0, car.steerSmooth * car.driftDir) * 0.45))
    : 0;
  car.driftVisualAngle = damp(car.driftVisualAngle, targetVisualSlip, 9.5, dt);

  if (car.isDrifting) {
    car.driftDuration += dt;
    const chargeBoost = 0.8 + Math.max(0, car.steerSmooth * car.driftDir) * 0.45;
    car.nitro = Math.min(100, car.nitro + GAME_CONFIG.NITRO_DRIFT_CHARGE_RATE * chargeBoost * dt);

    if (Math.random() < 0.65) {
      const sparkColor = car.driftDuration >= 1.1 ? '#FF2A9D' : car.driftDuration >= 0.45 ? '#FFE600' : '#00F5FF';
      const rearX = car.x - nfx * 15 + nrx * (Math.random() > 0.5 ? 8 : -8);
      const rearY = car.y - nfy * 15 + nry * (Math.random() > 0.5 ? 8 : -8);
      spawnParticles(rearX, rearY, sparkColor, 1, 40, 125, 0.3);
    }
  } else {
    if (wasDrifting && car.driftDuration >= 0.45) {
      const bigTurbo = car.driftDuration >= 1.1;
      vFwd = Math.min(maxSpeed + (bigTurbo ? 120 : 78), vFwd + (bigTurbo ? 115 : GAME_CONFIG.DRIFT_EXIT_BOOST));
      if (bigTurbo) {
        car.boostTimer = Math.max(car.boostTimer, 0.48);
        runtime.audio.playNitro();
      }
      spawnParticles(car.x - nfx * 18, car.y - nfy * 18, bigTurbo ? '#FF2A9D' : '#FFE600', 10, 70, 200, 0.35);
    }
    car.driftDuration = 0;
  }

  car.vx = nfx * vFwd + nrx * vLat;
  car.vy = nfy * vFwd + nry * vLat;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);

  const nearest = findNearestSampleLocal(track, car.x, car.y, car.segIdx, 20, 32);
  const prevSeg = car.segIdx;
  car.segIdx = nearest.idx;

  const s = nearest.sample;
  const dx = car.x - s.x;
  const dy = car.y - s.y;
  const signedLat = dx * s.nx + dy * s.ny;
  const absLat = Math.abs(signedLat);
  const maxSafeLat = track.halfWidth - GAME_CONFIG.CAR_RADIUS;

  if (absLat > track.halfWidth * GAME_CONFIG.OFF_TRACK_RESPAWN_MULT) {
    respawnCarAtCheckpoint(car);
  } else if (absLat > maxSafeLat) {
    const inCrossing = s.isCrossing && isInsideCrossingAsphalt(track, car.x, car.y, car.segIdx);
    if (!inCrossing) {
      const side = signedLat >= 0 ? 1 : -1;
      const clampedLat = side * maxSafeLat;
      const projAlong = dx * s.tx + dy * s.ty;
      car.x = s.x + s.tx * projAlong + s.nx * clampedLat;
      car.y = s.y + s.ty * projAlong + s.ny * clampedLat;

      const trackAngle = Math.atan2(s.ty, s.tx);
      const angleDelta = wrapAngle(trackAngle - car.angle);
      if (Math.abs(angleDelta) < Math.PI * 0.75) {
        car.angle += angleDelta * Math.min(1, dt * GAME_CONFIG.WALL_ALIGN_ASSIST);
      }

      const vNormal = car.vx * s.nx + car.vy * s.ny;
      const vTang = car.vx * s.tx + car.vy * s.ty;
      const impactStrength = Math.abs(vNormal);

      const slowFactor = car.overdriveTimer > 0 ? 0.99 : car.shieldTimer > 0 ? 0.94 : GAME_CONFIG.WALL_SLOWDOWN;
      const dampedTang = vTang * (impactStrength > 120 ? slowFactor : lerp(1, 0.94, dt * 4));
      const pushInward = -side * Math.min(35, Math.max(12, impactStrength * 0.16));

      car.vx = s.tx * dampedTang + s.nx * pushInward;
      car.vy = s.ty * dampedTang + s.ny * pushInward;
      car.speed = Math.hypot(car.vx, car.vy);

      if (car.wallHitCooldown <= 0 && impactStrength > 65) {
        car.wallHitCooldown = 0.18;
        const sparkX = s.x + s.tx * projAlong + s.nx * (side * track.halfWidth);
        const sparkY = s.y + s.ty * projAlong + s.ny * (side * track.halfWidth);
        spawnParticles(sparkX, sparkY, '#FFFFFF', 6, 65, 200, 0.32);
        spawnParticles(sparkX, sparkY, track.accent, 5, 50, 175, 0.38);

        const intensity = clamp(impactStrength / 260, 0.2, 0.9);
        runtime.camera.shake = Math.min(12, runtime.camera.shake + intensity * 8);
        if (car.cam) car.cam.shake = Math.min(12, car.cam.shake + intensity * 8);
        runtime.audio.playCollision(intensity);

        if (car.hapticCooldown <= 0) {
          car.hapticCooldown = 0.3;
          sendHaptic(car.playerId, 'collision');
        }
      }
    }
  }

  const rearLX = car.x - nfx * 15 + nrx * 8.5;
  const rearLY = car.y - nfy * 15 + nry * 8.5;
  const rearRX = car.x - nfx * 15 - nrx * 8.5;
  const rearRY = car.y - nfy * 15 - nry * 8.5;
  const lastL = car.trailLeft.length > 0 ? car.trailLeft[car.trailLeft.length - 1] : null;
  const movedSq = lastL ? (rearLX - lastL.x) ** 2 + (rearLY - lastL.y) ** 2 : 999;

  if (movedSq >= 42) {
    car.trailLeft.push({ x: rearLX, y: rearLY, drift: car.isDrifting, nitro: car.nitroActive });
    car.trailRight.push({ x: rearRX, y: rearRY, drift: car.isDrifting, nitro: car.nitroActive });
    const maxTrail = car.nitroActive ? TRAIL_MAX_POINTS : car.isDrifting ? 28 : 16;
    while (car.trailLeft.length > maxTrail) car.trailLeft.shift();
    while (car.trailRight.length > maxTrail) car.trailRight.shift();
  }

  updateCheckpointProgress(car, prevSeg);
}

function resolveCarCollisions() {
  const minDist = GAME_CONFIG.CAR_RADIUS * 2.15;
  for (let i = 0; i < runtime.cars.length; i += 1) {
    const a = runtime.cars[i];
    if (a.overdriveTimer > 0) continue;
    for (let j = i + 1; j < runtime.cars.length; j += 1) {
      const b = runtime.cars[j];
      if (b.overdriveTimer > 0) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 0.001 || dist >= minDist) continue;

      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = (minDist - dist) * 0.52;

      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;

      const rvx = b.vx - a.vx;
      const rvy = b.vy - a.vy;
      const sepVel = rvx * nx + rvy * ny;
      if (sepVel < 0) {
        const impulse = -sepVel * 0.72;
        const aFactor = a.shieldTimer > 0 ? 0.3 : 1.0;
        const bFactor = b.shieldTimer > 0 ? 0.3 : 1.0;

        a.vx -= nx * impulse * aFactor;
        a.vy -= ny * impulse * aFactor;
        b.vx += nx * impulse * bFactor;
        b.vy += ny * impulse * bFactor;

        spawnParticles((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, '#FFFFFF', 12, 60, 210, 0.38);
        runtime.camera.shake = Math.min(18, runtime.camera.shake + 8);
        if (a.cam) a.cam.shake = Math.min(14, a.cam.shake + 7);
        if (b.cam) b.cam.shake = Math.min(14, b.cam.shake + 7);
        runtime.audio.playCollision(0.75);

        if (a.hapticCooldown <= 0) {
          a.hapticCooldown = 0.25;
          sendHaptic(a.playerId, 'collision');
        }
        if (b.hapticCooldown <= 0) {
          b.hapticCooldown = 0.25;
          sendHaptic(b.playerId, 'collision');
        }
      }
    }
  }
}

function updateItemsAndHazards(dt) {
  for (const item of runtime.trackItems) {
    if (!item.active) {
      item.respawnTimer -= dt;
      if (item.respawnTimer <= 0) item.active = true;
      continue;
    }

    for (const car of runtime.cars) {
      if (!car.connected || car.finished) continue;
      if (Math.hypot(car.x - item.x, car.y - item.y) < GAME_CONFIG.CAR_RADIUS + 18) {
        item.active = false;
        item.respawnTimer = GAME_CONFIG.ITEM_RESPAWN_TIME;

        if (item.kind === 'boost') {
          car.boostTimer = GAME_CONFIG.BOOST_PAD_DURATION;
          car.nitro = Math.min(100, car.nitro + 30);
          runtime.audio.playNitro();
          sendHaptic(car.playerId, 'nitro');
          spawnParticles(item.x, item.y, '#00D9E6', 18, 70, 220, 0.45);
        } else if (item.kind === 'shield') {
          car.shieldTimer = GAME_CONFIG.SHIELD_DURATION;
          runtime.audio.playPickup();
          spawnParticles(item.x, item.y, '#FFFFFF', 18, 60, 190, 0.45);
        } else if (item.kind === 'oil') {
          car.heldItem = 'oil';
          runtime.audio.playPickup();
          spawnParticles(item.x, item.y, '#2BFF6E', 16, 50, 170, 0.45);
        } else if (item.kind === 'megaNitro') {
          car.nitro = 100;
          car.boostTimer = Math.max(car.boostTimer, 0.65);
          runtime.audio.playNitro();
          sendHaptic(car.playerId, 'nitro');
          spawnParticles(item.x, item.y, '#FFE600', 22, 80, 240, 0.5);
          showCallout(`${car.name}: NITRO PENUH!`, 1.1);
        } else if (item.kind === 'emp') {
          car.heldItem = 'emp';
          runtime.audio.playPickup();
          spawnParticles(item.x, item.y, '#FF2A9D', 18, 55, 190, 0.45);
        } else if (item.kind === 'overdrive') {
          car.overdriveTimer = GAME_CONFIG.OVERDRIVE_DURATION;
          car.empSlowTimer = 0;
          car.oilTimer = 0;
          runtime.audio.playOverdrive();
          sendHaptic(car.playerId, 'nitro');
          spawnParticles(item.x, item.y, '#FF9E2C', 22, 70, 230, 0.5);
          showCallout(`${car.name}: OVERDRIVE HANTU!`, 1.3);
        }
        break;
      }
    }
  }

  for (let i = runtime.empWaves.length - 1; i >= 0; i -= 1) {
    const wave = runtime.empWaves[i];
    wave.life -= dt;
    const progress = 1 - Math.max(0, wave.life / wave.maxLife);
    wave.radius = lerp(20, wave.maxRadius, progress);
    if (wave.life <= 0) {
      runtime.empWaves.splice(i, 1);
    }
  }

  for (let i = runtime.oilPuddles.length - 1; i >= 0; i -= 1) {
    const puddle = runtime.oilPuddles[i];
    puddle.life -= dt;
    puddle.armTimer = Math.max(0, puddle.armTimer - dt);

    if (puddle.life <= 0 || puddle.hitsLeft <= 0) {
      runtime.oilPuddles.splice(i, 1);
      continue;
    }

    if (puddle.armTimer > 0) continue;

    for (const car of runtime.cars) {
      if (!car.connected || car.finished) continue;
      if (Math.hypot(car.x - puddle.x, car.y - puddle.y) < puddle.radius + GAME_CONFIG.CAR_RADIUS * 0.7) {
        if (car.overdriveTimer > 0) continue;
        puddle.hitsLeft -= 1;
        if (car.shieldTimer > 0) {
          spawnParticles(puddle.x, puddle.y, '#00D9E6', 14, 60, 190, 0.4);
          runtime.audio.playPickup();
        } else {
          car.oilTimer = GAME_CONFIG.OIL_SPIN_DURATION;
          car.vx *= 0.72;
          car.vy *= 0.72;
          runtime.audio.playOilSpin();
          sendHaptic(car.playerId, 'oil');
          spawnParticles(car.x, car.y, '#2BFF6E', 18, 60, 180, 0.5);
          runtime.camera.shake = Math.min(14, runtime.camera.shake + 6);
          if (car.cam) car.cam.shake = Math.min(12, car.cam.shake + 6);
        }
        break;
      }
    }
  }
}

function getChaseTargetCar() {
  const humans = runtime.cars.filter((c) => !c.isBot && c.connected);
  if (humans.length === 1) return humans[0];
  const sorted = updateRankings();
  return sorted.find((c) => !c.isBot && c.connected) || sorted[0];
}

function computeIdealCamera() {
  const track = runtime.activeTrack;
  const b = track.bounds;
  const aspect = runtime.renderer3D.viewportW / Math.max(1, runtime.renderer3D.viewportH);
  const anyNitro = runtime.cars.some((c) => !c.isBot && c.connected && (c.nitroActive || c.boostTimer > 0));
  const targetFov = anyNitro ? 54 : 47;

  if (runtime.cameraMode === 'chase') {
    const leader = getChaseTargetCar();
    const chaseA = runtime.camera.chaseAngle;
    const fx = Math.cos(chaseA);
    const fy = Math.sin(chaseA);
    const rx = -fy;
    const ry = fx;
    const speedRatio = clamp(leader.speed / (GAME_CONFIG.MAX_SPEED * GAME_CONFIG.NITRO_SPEED_MULT), 0, 1);
    const behindDist = 178 + speedRatio * 34;
    const height = 94 + speedRatio * 10;
    const peekSide = leader.driftDir * 18;

    return {
      lookX: leader.x + fx * 135 + rx * peekSide,
      lookZ: leader.y + fy * 135 + ry * peekSide,
      posX: leader.x - fx * behindDist,
      posY: height,
      posZ: leader.y - fy * behindDist,
      fov: leader.nitroActive || leader.boostTimer > 0 ? 58 : 52
    };
  }

  const fovRad = THREE.MathUtils.degToRad(47);
  const reqDistH = (b.height * 0.58) / Math.tan(fovRad * 0.5);
  const reqDistW = (b.width * 0.58) / (Math.tan(fovRad * 0.5) * aspect);
  const fullFitDist = Math.max(reqDistH, reqDistW);

  const isOverhead = runtime.cameraMode === 'overhead';
  const pitchFactorY = isOverhead ? 0.97 : 0.88;
  const pitchFactorZ = isOverhead ? 0.22 : 0.45;

  if (fullFitDist <= 1520) {
    return {
      lookX: b.cx,
      lookZ: b.cy,
      posX: b.cx,
      posY: fullFitDist * pitchFactorY,
      posZ: b.cy + fullFitDist * pitchFactorZ,
      fov: targetFov
    };
  }

  const sorted = updateRankings();
  const leader = sorted.find((c) => !c.isBot && c.connected) || sorted[0];

  let targetX = leader.x + leader.vx * 0.36;
  let targetZ = leader.y + leader.vy * 0.36;

  let spread = 0;
  const activeCars = runtime.cars.filter((c) => !c.isBot && c.connected);
  if (activeCars.length > 1) {
    let maxDist = 0;
    for (const c of activeCars) {
      const d = Math.hypot(c.x - leader.x, c.y - leader.y);
      if (d < 720) {
        targetX = lerp(targetX, (leader.x + c.x) * 0.5, 0.18);
        targetZ = lerp(targetZ, (leader.y + c.y) * 0.5, 0.18);
        maxDist = Math.max(maxDist, d);
      }
    }
    spread = maxDist;
  }

  const speedRatio = clamp(leader.speed / (GAME_CONFIG.MAX_SPEED * GAME_CONFIG.NITRO_SPEED_MULT), 0, 1);
  const followDist = clamp(720 + speedRatio * 155 + spread * 0.6, 720, 1320);

  return {
    lookX: targetX,
    lookZ: targetZ,
    posX: targetX,
    posY: followDist * pitchFactorY,
    posZ: targetZ + followDist * pitchFactorZ,
    fov: targetFov
  };
}

function updateCarChaseCamera(car, dt) {
  if (!car.cam) return;
  const velHeading = car.speed > 45 ? Math.atan2(car.vy, car.vx) : car.angle;
  const blendedHeading = car.angle + wrapAngle(velHeading - car.angle) * 0.35;
  const diff = wrapAngle(blendedHeading - car.cam.chaseAngle);
  car.cam.chaseAngle += diff * (1 - Math.exp(-6.8 * dt));

  const speedRatio = clamp(car.speed / (GAME_CONFIG.MAX_SPEED * GAME_CONFIG.NITRO_SPEED_MULT), 0, 1);
  const targetDist = 178 + speedRatio * 30;
  const targetHeight = 94 + speedRatio * 10;
  const targetPeek = car.driftDir * 18;
  const targetFov = car.nitroActive || car.boostTimer > 0 || car.overdriveTimer > 0 ? 57 : 52;

  car.cam.dist = damp(car.cam.dist, targetDist, 5.5, dt);
  car.cam.height = damp(car.cam.height, targetHeight, 5.5, dt);
  car.cam.peek = damp(car.cam.peek, targetPeek, 6.5, dt);
  car.cam.fov = damp(car.cam.fov, targetFov, 5.5, dt);
  car.cam.shake = Math.max(0, car.cam.shake - dt * 36);

  const chaseA = car.cam.chaseAngle;
  const fx = Math.cos(chaseA);
  const fy = Math.sin(chaseA);
  const rx = -fy;
  const ry = fx;

  car.cam.posX = car.x - fx * car.cam.dist;
  car.cam.posY = car.cam.height;
  car.cam.posZ = car.y - fy * car.cam.dist;
  car.cam.lookX = car.x + fx * 135 + rx * car.cam.peek;
  car.cam.lookZ = car.y + fy * 135 + ry * car.cam.peek;
}

function buildArenaOverviewCamera(vpWidth, vpHeight) {
  const b = runtime.activeTrack.bounds;
  const aspect = vpWidth / Math.max(1, vpHeight);
  const fovRad = THREE.MathUtils.degToRad(48);
  const distH = (b.height * 0.62) / Math.tan(fovRad * 0.5);
  const distW = (b.width * 0.62) / (Math.tan(fovRad * 0.5) * aspect);
  const dist = Math.max(distH, distW);
  return {
    posX: b.cx,
    posY: dist * 0.92,
    posZ: b.cy + dist * 0.36,
    lookX: b.cx,
    lookZ: b.cy,
    fov: 48
  };
}

function buildSplitViewports() {
  const humans = getActiveHumanCars();
  const w = runtime.renderer3D.viewportW;
  const h = runtime.renderer3D.viewportH;
  const halfW = Math.floor(w / 2);
  const halfH = Math.floor(h / 2);
  const noShake = runtime.ctx.perf.isReducedMotion();

  const makeChaseCamState = (car) => {
    const sx = !noShake && car.cam.shake > 0.05 ? (Math.random() - 0.5) * 2 * car.cam.shake : 0;
    const sz = !noShake && car.cam.shake > 0.05 ? (Math.random() - 0.5) * 2 * car.cam.shake : 0;
    return {
      posX: car.cam.posX + sx,
      posY: car.cam.posY,
      posZ: car.cam.posZ + sz,
      lookX: car.cam.lookX + sx * 0.4,
      lookZ: car.cam.lookZ + sz * 0.4,
      fov: car.cam.fov
    };
  };

  if (humans.length === 2) {
    return [
      { left: 0, top: 0, width: halfW, height: h, car: humans[0], hideCarId: humans[0].playerId, camState: makeChaseCamState(humans[0]) },
      { left: halfW, top: 0, width: w - halfW, height: h, car: humans[1], hideCarId: humans[1].playerId, camState: makeChaseCamState(humans[1]) }
    ];
  }

  const quads = [
    { left: 0, top: 0, width: halfW, height: halfH },
    { left: halfW, top: 0, width: w - halfW, height: halfH },
    { left: 0, top: halfH, width: halfW, height: h - halfH },
    { left: halfW, top: halfH, width: w - halfW, height: h - halfH }
  ];

  return quads.map((rect, idx) => {
    const car = humans[idx];
    if (car) {
      return { ...rect, car, hideCarId: car.playerId, camState: makeChaseCamState(car) };
    }
    return {
      ...rect,
      car: null,
      hideCarId: null,
      camState: buildArenaOverviewCamera(rect.width, rect.height)
    };
  });
}

function updateCamera(dt) {
  for (const car of runtime.cars) {
    if (!car.isBot && car.connected) {
      updateCarChaseCamera(car, dt);
    }
  }

  if (runtime.cars.length > 0 && runtime.cameraMode === 'chase') {
    const leader = getChaseTargetCar();
    if (leader && leader.cam) {
      runtime.camera.chaseAngle = leader.cam.chaseAngle;
      runtime.camera.lookX = leader.cam.lookX;
      runtime.camera.lookZ = leader.cam.lookZ;
      runtime.camera.posX = leader.cam.posX;
      runtime.camera.posY = leader.cam.posY;
      runtime.camera.posZ = leader.cam.posZ;
      runtime.camera.fov = leader.cam.fov;
      runtime.camera.shake = leader.cam.shake;
      return;
    }
  }

  const ideal = computeIdealCamera();
  runtime.camera.lookX = damp(runtime.camera.lookX, ideal.lookX, 6.0, dt);
  runtime.camera.lookZ = damp(runtime.camera.lookZ, ideal.lookZ, 6.0, dt);
  runtime.camera.posX = damp(runtime.camera.posX, ideal.posX, 6.0, dt);
  runtime.camera.posY = damp(runtime.camera.posY, ideal.posY, 4.5, dt);
  runtime.camera.posZ = damp(runtime.camera.posZ, ideal.posZ, 6.0, dt);
  runtime.camera.fov = damp(runtime.camera.fov, ideal.fov, 5.5, dt);
  runtime.camera.shake = Math.max(0, runtime.camera.shake - dt * 36);
}

function ensureMinimapTrackCache(track) {
  const cache = runtime.minimapCache;
  if (cache.trackId === track.id) return;
  cache.trackId = track.id;

  const w = cache.canvas.width;
  const h = cache.canvas.height;
  const cCtx = cache.canvas.getContext('2d');
  cCtx.clearRect(0, 0, w, h);

  const b = track.bounds;
  const scale = Math.min((w - 22) / b.width, (h - 22) / b.height);
  const ox = w * 0.5 - b.cx * scale;
  const oy = h * 0.5 - b.cy * scale;
  cache.scale = scale;
  cache.ox = ox;
  cache.oy = oy;

  cCtx.beginPath();
  track.samples.forEach((s, idx) => {
    const mx = ox + s.x * scale;
    const my = oy + s.y * scale;
    if (idx === 0) cCtx.moveTo(mx, my);
    else cCtx.lineTo(mx, my);
  });
  cCtx.closePath();
  cCtx.strokeStyle = 'rgba(207, 199, 227, 0.48)';
  cCtx.lineWidth = 5;
  cCtx.stroke();

  const start = track.samples[0];
  cCtx.fillStyle = '#FAF3E3';
  cCtx.fillRect(ox + start.x * scale - 3, oy + start.y * scale - 3, 6, 6);
}

function drawMinimap() {
  const { minimapCanvas, minimapCtx } = runtime.els;
  if (!minimapCanvas || !minimapCtx) return;
  ensureMinimapTrackCache(runtime.activeTrack);

  minimapCtx.clearRect(0, 0, minimapCanvas.width, minimapCanvas.height);
  minimapCtx.drawImage(runtime.minimapCache.canvas, 0, 0);

  const { scale, ox, oy } = runtime.minimapCache;
  for (const car of runtime.cars) {
    minimapCtx.fillStyle = car.color.hex;
    minimapCtx.beginPath();
    minimapCtx.arc(ox + car.x * scale, oy + car.y * scale, 4.5, 0, Math.PI * 2);
    minimapCtx.fill();
  }
}

function updateScreenFx() {
  const { fxOverlay } = runtime.els;
  if (!fxOverlay) return;
  if (runtime.ctx.perf.isReducedMotion()) {
    if (runtime.lastFxOpacity !== 0) {
      runtime.lastFxOpacity = 0;
      fxOverlay.style.opacity = '0';
    }
    return;
  }

  const anyNitro = runtime.phase === 'racing' && runtime.cars.some((c) => !c.isBot && c.connected && (c.nitroActive || c.boostTimer > 0));
  const targetOpacity = runtime.checkpointFlash > 0.02
    ? Math.min(0.65, runtime.checkpointFlash * 0.75)
    : anyNitro
      ? 0.42
      : 0;

  if (Math.abs(targetOpacity - runtime.lastFxOpacity) > 0.015 || (targetOpacity === 0 && runtime.lastFxOpacity !== 0)) {
    runtime.lastFxOpacity = targetOpacity;
    fxOverlay.style.opacity = targetOpacity.toFixed(2);
  }
}

function buildHudChips(car) {
  const chips = [];
  if (car.overdriveTimer > 0) chips.push('OVERDRIVE');
  if (car.shieldTimer > 0) chips.push('PERISAI');
  if (car.heldItem === 'oil') chips.push('OLI');
  if (car.heldItem === 'emp') chips.push('EMP');
  if (car.nitroActive) chips.push('NITRO');
  if (car.empSlowTimer > 0) chips.push('ZAP');
  return chips;
}

function renderHud() {
  if (!runtime) return;
  const sorted = updateRankings();
  updateCameraButtonLabel();

  const { splitOverlay, raceHud } = runtime.els;
  const cache = runtime.hudCache;

  if (isSplitScreenActive()) {
    raceHud.hidden = true;
    splitOverlay.hidden = false;
    const humans = getActiveHumanCars();
    const layoutClass = humans.length === 2 ? 'nd-split-2' : 'nd-split-4';
    const sig = `split:${layoutClass}:${humans.map((c) => c.playerId).join(',')}`;

    if (cache.signature !== sig) {
      cache.signature = sig;
      cache.entries.clear();
      splitOverlay.className = `nd-split-overlay ${layoutClass}`;
      splitOverlay.innerHTML = '';

      const slotCount = humans.length === 2 ? 2 : 4;
      for (let i = 0; i < slotCount; i += 1) {
        const pane = document.createElement('div');
        pane.className = 'nd-split-pane';
        const car = humans[i];

        if (car) {
          const card = document.createElement('div');
          card.className = 'nd-split-card';
          card.style.borderColor = car.color.hex;
          card.innerHTML = `
            <div class="nd-split-top">
              <span class="nd-split-pos" style="color:${car.color.hex};"></span>
              <span class="nd-split-name">${escapeHtml(car.name)}</span>
              <span class="nd-split-lap"></span>
            </div>
            <div class="nd-nitro-track">
              <div class="nd-nitro-fill" style="background:${car.color.hex};"></div>
            </div>
            <div class="nd-split-chips"></div>
          `;
          pane.appendChild(card);

          cache.entries.set(car.playerId, {
            posEl: card.querySelector('.nd-split-pos'),
            lapEl: card.querySelector('.nd-split-lap'),
            nitroEl: card.querySelector('.nd-nitro-fill'),
            chipsEl: card.querySelector('.nd-split-chips'),
            lastPos: '',
            lastLap: '',
            lastNitro: -1,
            lastChips: ''
          });
        } else {
          const tag = document.createElement('div');
          tag.className = 'nd-arena-tag';
          tag.textContent = 'KAMERA ARENA 3D';
          pane.appendChild(tag);
        }
        splitOverlay.appendChild(pane);
      }
    }

    for (const car of humans) {
      const ref = cache.entries.get(car.playerId);
      if (!ref) continue;
      const posTxt = formatOrdinal(car.position);
      const lapTxt = `LAP ${Math.min(car.lap, GAME_CONFIG.TOTAL_LAPS)}/${GAME_CONFIG.TOTAL_LAPS}`;
      const nitroPct = Math.round(car.nitro);
      const chips = buildHudChips(car);
      const chipsKey = chips.join('|');

      if (ref.lastPos !== posTxt) {
        ref.lastPos = posTxt;
        ref.posEl.textContent = posTxt;
      }
      if (ref.lastLap !== lapTxt) {
        ref.lastLap = lapTxt;
        ref.lapEl.textContent = lapTxt;
      }
      if (ref.lastNitro !== nitroPct) {
        ref.lastNitro = nitroPct;
        ref.nitroEl.style.transform = `scaleX(${(nitroPct / 100).toFixed(3)})`;
      }
      if (ref.lastChips !== chipsKey) {
        ref.lastChips = chipsKey;
        ref.chipsEl.innerHTML = chips.map((c) => `<span class="nd-chip">${c}</span>`).join('');
      }
    }
    return;
  }

  splitOverlay.hidden = true;
  raceHud.hidden = false;

  const sig = `single:${sorted.map((c) => c.playerId).join(',')}`;
  if (cache.signature !== sig) {
    cache.signature = sig;
    cache.entries.clear();
    raceHud.innerHTML = '';

    for (const car of sorted) {
      const card = document.createElement('div');
      card.className = 'nd-hud-card';
      card.style.borderColor = car.color.hex;
      card.innerHTML = `
        <div class="nd-hud-pos" style="color:${car.color.hex};"></div>
        <div class="nd-hud-info">
          <div class="nd-hud-row">
            <span class="nd-hud-name">${escapeHtml(car.name)}</span>
            <span class="nd-hud-lap"></span>
          </div>
          <div class="nd-nitro-track">
            <div class="nd-nitro-fill" style="background:${car.color.hex};"></div>
          </div>
        </div>
        <div class="nd-hud-badges"></div>
      `;
      raceHud.appendChild(card);

      cache.entries.set(car.playerId, {
        posEl: card.querySelector('.nd-hud-pos'),
        lapEl: card.querySelector('.nd-hud-lap'),
        nitroEl: card.querySelector('.nd-nitro-fill'),
        chipsEl: card.querySelector('.nd-hud-badges'),
        lastPos: '',
        lastLap: '',
        lastNitro: -1,
        lastChips: ''
      });
    }
  }

  for (const car of sorted) {
    const ref = cache.entries.get(car.playerId);
    if (!ref) continue;
    const posTxt = formatOrdinal(car.position);
    const lapTxt = `LAP ${Math.min(car.lap, GAME_CONFIG.TOTAL_LAPS)}/${GAME_CONFIG.TOTAL_LAPS}`;
    const nitroPct = Math.round(car.nitro);
    const chips = buildHudChips(car);
    const chipsKey = chips.join('|');

    if (ref.lastPos !== posTxt) {
      ref.lastPos = posTxt;
      ref.posEl.textContent = posTxt;
    }
    if (ref.lastLap !== lapTxt) {
      ref.lastLap = lapTxt;
      ref.lapEl.textContent = lapTxt;
    }
    if (ref.lastNitro !== nitroPct) {
      ref.lastNitro = nitroPct;
      ref.nitroEl.style.transform = `scaleX(${(nitroPct / 100).toFixed(3)})`;
    }
    if (ref.lastChips !== chipsKey) {
      ref.lastChips = chipsKey;
      ref.chipsEl.innerHTML = chips.map((c) => `<span class="nd-chip">${c}</span>`).join('');
    }
  }
}

function pushPlayerStates(force = false) {
  if (!runtime) return;
  const now = performance.now();
  const minInterval = runtime.phase === 'racing' ? 60 : 95;
  if (!force && now - runtime.lastStatePush < minInterval) return;
  runtime.lastStatePush = now;

  const states = {};
  const totalPlayers = runtime.cars.length;
  for (const car of runtime.cars) {
    if (car.isBot) continue;
    states[car.playerId] = {
      position: car.position,
      totalPlayers,
      lap: Math.min(car.lap, GAME_CONFIG.TOTAL_LAPS),
      totalLaps: GAME_CONFIG.TOTAL_LAPS,
      nitro: Math.round(car.nitro),
      nitroActive: car.nitroActive,
      nitroReady: car.nitro >= GAME_CONFIG.NITRO_MIN_CHARGE,
      heldItem: car.heldItem,
      hasShield: car.shieldTimer > 0,
      hasOverdrive: car.overdriveTimer > 0,
      finished: car.finished,
      finishTime: Number.isFinite(car.finishTime) ? Number(car.finishTime.toFixed(2)) : null
    };
  }
  runtime.ctx.net.sendState(states);
}

function createHudDom(hudContainer, track) {
  hudContainer.innerHTML = `
    <div id="nd-fx-overlay" class="nd-fx-overlay" aria-hidden="true"></div>
    <div id="nd-split-overlay" class="nd-split-overlay" aria-label="HUD split-screen pemain" hidden></div>
    <section id="nd-race-hud" class="nd-race-hud" aria-label="Status pembalap" aria-live="polite" hidden></section>
    <div class="nd-top-strip">
      <span id="nd-track-tag" class="nd-track-tag"></span>
      <button type="button" id="nd-btn-camera" class="nd-cam-btn">Kamera: 3D Split</button>
    </div>
    <canvas id="nd-minimap" class="nd-minimap" width="184" height="122" aria-label="Minimap lintasan"></canvas>
    <div id="nd-center-callout" class="nd-center-callout" aria-live="assertive">
      <div id="nd-countdown-text" class="nd-countdown-text">3</div>
      <div id="nd-callout-sub" class="nd-callout-sub"></div>
    </div>
  `;

  const minimapCanvas = hudContainer.querySelector('#nd-minimap');
  const els = {
    fxOverlay: hudContainer.querySelector('#nd-fx-overlay'),
    splitOverlay: hudContainer.querySelector('#nd-split-overlay'),
    raceHud: hudContainer.querySelector('#nd-race-hud'),
    trackTag: hudContainer.querySelector('#nd-track-tag'),
    btnCamera: hudContainer.querySelector('#nd-btn-camera'),
    minimapCanvas,
    minimapCtx: minimapCanvas.getContext('2d'),
    centerCallout: hudContainer.querySelector('#nd-center-callout'),
    countdownText: hudContainer.querySelector('#nd-countdown-text'),
    calloutSub: hudContainer.querySelector('#nd-callout-sub')
  };
  els.trackTag.textContent = `${track.name} | 3 LAP`;
  return els;
}

export default {
  id: 'neon-drift',
  name: 'NEON DRIFT',
  minPlayers: 1,
  maxPlayers: 4,
  accent: '#FF9424',
  controllerLayout: 'drift',

  async init(ctx) {
    const trackId = ctx.config?.trackId || 'apex-gp';
    const track = getTrackById(trackId);
    const els = createHudDom(ctx.hudContainer, track);
    const audio = new NeonDriftAudio(ctx.audio);
    const renderer3D = new Neon3DRenderer(ctx.canvas, ctx.perf);

    const n = track.samples.length;
    const cars = ctx.players.map((p, idx) => {
      const row = Math.floor(idx / 2);
      const col = idx % 2 === 0 ? -1 : 1;
      const startSampleIdx = (n - 4 - row * 4 + n) % n;
      const sample = track.samples[startSampleIdx];
      const lateralOffset = ctx.players.length === 1 ? 0 : col * Math.min(38, track.halfWidth * 0.36);

      const startX = sample.x + sample.nx * lateralOffset;
      const startY = sample.y + sample.ny * lateralOffset;
      const startAngle = Math.atan2(sample.ty, sample.tx);

      return {
        idx,
        slotIndex: Number.isInteger(p.slot) ? p.slot : idx,
        playerId: p.id,
        name: p.name || `Pemain ${idx + 1}`,
        color: {
          hex: p.color || '#FF5A5F',
          label: p.colorName || 'MERAH',
          bg: p.bg || '#A82430'
        },
        connected: p.connected !== false,
        isBot: Boolean(p.isBot),
        botSkill: 0.91 + (idx % 3) * 0.045,
        botLaneOffset: (idx % 2 === 0 ? -0.24 : 0.24) * track.halfWidth,
        botLaneTimer: 1.5 + idx * 0.9,
        botPace: 1.0,
        x: startX,
        y: startY,
        vx: 0,
        vy: 0,
        angle: startAngle,
        speed: 0,
        steerSmooth: 0,
        angularVel: 0,
        driftDir: 0,
        hopTimer: 0,
        driftVisualAngle: 0,
        nitro: 40,
        nitroActive: false,
        boostTimer: 0,
        shieldTimer: 0,
        overdriveTimer: 0,
        empSlowTimer: 0,
        oilTimer: 0,
        heldItem: null,
        isDrifting: false,
        driftDuration: 0,
        wallHitCooldown: 0,
        hapticCooldown: 0,
        respawnFlash: 0,
        segIdx: startSampleIdx,
        lap: 1,
        nextCheckpoint: 1,
        checkpointsCleared: 0,
        lastCheckpointSample: 0,
        progressScore: -row * 4,
        position: idx + 1,
        finished: false,
        finishRank: 0,
        finishTime: Infinity,
        trailLeft: [],
        trailRight: [],
        cam: {
          chaseAngle: startAngle,
          dist: 178,
          height: 94,
          peek: 0,
          posX: startX - Math.cos(startAngle) * 178,
          posY: 94,
          posZ: startY - Math.sin(startAngle) * 178,
          lookX: startX + Math.cos(startAngle) * 135,
          lookZ: startY + Math.sin(startAngle) * 135,
          fov: 52,
          shake: 0
        },
        input: {
          steer: 0,
          drift: false,
          nitro: false,
          dropOilQueued: false
        }
      };
    });

    const minimapCacheCanvas = document.createElement('canvas');
    minimapCacheCanvas.width = els.minimapCanvas.width;
    minimapCacheCanvas.height = els.minimapCanvas.height;

    runtime = {
      ctx,
      els,
      audio,
      renderer3D,
      activeTrack: track,
      cars,
      trackItems: track.itemSpawns.map((sp) => ({
        ...sp,
        active: true,
        respawnTimer: 0
      })),
      oilPuddles: [],
      empWaves: [],
      particles: [],
      nextOilId: 1,
      nextWaveId: 1,
      phase: 'countdown',
      paused: false,
      finished: false,
      cameraMode: 'chase',
      countdownValue: 3,
      countdownTimer: 1.0,
      goHideTimer: 0,
      raceClock: 0,
      finishCount: 0,
      finishGraceTimer: 0,
      checkpointFlash: 0,
      calloutMessage: '',
      calloutTimer: 0,
      lastFxOpacity: 0,
      lastHudSync: 0,
      lastStatePush: 0,
      camera: {
        lookX: 0,
        lookZ: 0,
        posX: 0,
        posY: 820,
        posZ: 520,
        chaseAngle: (cars.find((c) => !c.isBot) || cars[0])?.angle || 0,
        fov: 52,
        shake: 0
      },
      keyboard: {
        left: false,
        right: false,
        drift: false,
        nitro: false,
        dropOilQueued: false,
        active: false
      },
      minimapCache: {
        trackId: null,
        canvas: minimapCacheCanvas,
        scale: 1,
        ox: 0,
        oy: 0
      },
      hudCache: {
        signature: '',
        entries: new Map()
      },
      perfUnsub: null,
      onResize: null,
      onKeyDown: null,
      onKeyUp: null
    };

    const ideal = computeIdealCamera();
    runtime.camera.lookX = ideal.lookX;
    runtime.camera.lookZ = ideal.lookZ;
    runtime.camera.posX = ideal.posX;
    runtime.camera.posY = ideal.posY;
    runtime.camera.posZ = ideal.posZ;
    runtime.camera.fov = ideal.fov;

    renderer3D.buildTrack(track);
    renderer3D.syncScene(runtime, performance.now() * 0.001, 0.016);

    const cycleCamera = () => {
      if (!runtime) return;
      const order = ['chase', 'angled', 'overhead'];
      const nextIdx = (order.indexOf(runtime.cameraMode) + 1) % order.length;
      runtime.cameraMode = order[nextIdx];
      updateCameraButtonLabel();
      renderHud();
    };
    els.btnCamera.addEventListener('click', cycleCamera);

    runtime.perfUnsub = ctx.perf.subscribe((perfState) => {
      if (runtime) runtime.renderer3D.applyQuality(perfState.tier);
    });

    runtime.onResize = () => {
      if (runtime) runtime.renderer3D.resize();
    };
    window.addEventListener('resize', runtime.onResize);

    const handleKey = (e, pressed) => {
      if (!runtime || runtime.paused) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        runtime.keyboard.left = pressed;
        if (pressed) runtime.keyboard.active = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        runtime.keyboard.right = pressed;
        if (pressed) runtime.keyboard.active = true;
      } else if (e.code === 'Space') {
        if (runtime.phase === 'racing' || runtime.phase === 'countdown') e.preventDefault();
        runtime.keyboard.drift = pressed;
        if (pressed) runtime.keyboard.active = true;
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        runtime.keyboard.nitro = pressed;
        if (pressed) runtime.keyboard.active = true;
      } else if (e.code === 'KeyE' && pressed) {
        runtime.keyboard.dropOilQueued = true;
        runtime.keyboard.active = true;
      } else if (e.code === 'KeyC' && pressed) {
        cycleCamera();
      }
    };
    runtime.onKeyDown = (e) => handleKey(e, true);
    runtime.onKeyUp = (e) => handleKey(e, false);
    window.addEventListener('keydown', runtime.onKeyDown);
    window.addEventListener('keyup', runtime.onKeyUp);
  },

  start() {
    if (!runtime) return;
    const { els, audio, activeTrack } = runtime;
    els.centerCallout.classList.remove('is-top-banner');
    els.centerCallout.hidden = false;
    els.countdownText.hidden = false;
    els.countdownText.textContent = '3';
    els.calloutSub.textContent = activeTrack.name;
    els.calloutSub.hidden = false;

    audio.playCountdown(false);
    audio.startBgm();
    updateCameraButtonLabel();
    renderHud();
    pushPlayerStates(true);
  },

  onInput(playerId, input) {
    if (!runtime || !input) return;
    const car = runtime.cars.find((c) => c.playerId === playerId);
    if (!car || car.isBot || !car.connected) return;

    const firstHuman = runtime.cars.find((c) => !c.isBot && c.connected);
    if (firstHuman && car.playerId === firstHuman.playerId) runtime.keyboard.active = false;
    car.input.steer = clamp(Number(input.steer) || 0, -1, 1);
    car.input.drift = Boolean(input.drift);
    car.input.nitro = Boolean(input.nitro);
    if (input.dropOil) {
      car.input.dropOilQueued = true;
    }
  },

  onPlayersSync(players, activePlayerIds) {
    if (!runtime) return;
    const activeSet = new Set(activePlayerIds || []);
    runtime.cars = runtime.cars.filter((car) => {
      if (car.isBot) return true;
      const p = players.find((item) => item && item.id === car.playerId);
      if (!p || !p.connected || (activeSet.size > 0 && !activeSet.has(p.id))) {
        return false;
      }
      car.name = p.name;
      car.connected = true;
      return true;
    });
    const activeHumans = runtime.cars.filter((c) => !c.isBot && c.connected);
    if (runtime.phase === 'racing' && activeHumans.length > 0 && activeHumans.every((c) => c.finished)) {
      concludeRace();
    } else {
      renderHud();
    }
  },

  pause() {
    if (!runtime || runtime.paused) return;
    runtime.paused = true;
    runtime.audio.pause();
    for (const car of runtime.cars) {
      car.input.steer = 0;
      car.input.drift = false;
      car.input.nitro = false;
    }
  },

  resume() {
    if (!runtime || !runtime.paused) return;
    runtime.paused = false;
    runtime.audio.resume();
  },

  update(dt, nowMs = performance.now()) {
    if (!runtime || runtime.paused || runtime.finished) return;
    const { els, audio } = runtime;

    runtime.checkpointFlash = Math.max(0, runtime.checkpointFlash - dt * 1.6);

    if (runtime.phase === 'countdown') {
      runtime.countdownTimer -= dt;
      updateCamera(dt);
      if (runtime.countdownTimer <= 0) {
        runtime.countdownValue -= 1;
        if (runtime.countdownValue > 0) {
          els.countdownText.textContent = String(runtime.countdownValue);
          runtime.countdownTimer = 1.0;
          audio.playCountdown(false);
        } else {
          runtime.phase = 'racing';
          runtime.goHideTimer = 0.7;
          els.countdownText.textContent = 'GO!';
          els.calloutSub.hidden = true;
          audio.playCountdown(true);
          for (const car of runtime.cars) {
            if (!car.isBot && car.connected) sendHaptic(car.playerId, 'countdown');
          }
          pushPlayerStates(true);
        }
      }
    } else if (runtime.phase === 'racing') {
      runtime.raceClock += dt;

      const subSteps = dt > 0.018 ? 2 : 1;
      const subDt = dt / subSteps;
      for (let step = 0; step < subSteps; step += 1) {
        for (const car of runtime.cars) {
          updateCarPhysics(car, subDt);
          if (!runtime || runtime.finished) return;
        }
        resolveCarCollisions();
        updateItemsAndHazards(subDt);
      }

      for (let i = runtime.particles.length - 1; i >= 0; i -= 1) {
        const p = runtime.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vz -= 420 * dt;
        p.zHeight += p.vz * dt;
        if (p.zHeight < 1.2) {
          p.zHeight = 1.2;
          p.vz *= -0.45;
        }
        const drag = Math.exp(-3.2 * dt);
        p.vx *= drag;
        p.vy *= drag;
        p.life -= dt;
        if (p.life <= 0) runtime.particles.splice(i, 1);
      }

      if (runtime.finishCount > 0) {
        runtime.finishGraceTimer -= dt;
        if (runtime.finishGraceTimer <= 0) {
          concludeRace();
          return;
        }
      }

      let maxSpeedRatio = 0;
      let driftStrength = 0;
      for (const car of runtime.cars) {
        if (car.isBot || !car.connected || car.finished) continue;
        maxSpeedRatio = Math.max(maxSpeedRatio, car.speed / GAME_CONFIG.MAX_SPEED);
        if (car.isDrifting) driftStrength = 1;
      }
      audio.updateDriveAudio(true, maxSpeedRatio, driftStrength);

      if (runtime.goHideTimer > 0) {
        runtime.goHideTimer = Math.max(0, runtime.goHideTimer - dt);
        if (runtime.goHideTimer === 0 && runtime.calloutTimer <= 0) {
          els.centerCallout.hidden = true;
          els.centerCallout.classList.remove('is-top-banner');
        }
      }

      if (runtime.calloutTimer > 0) {
        runtime.calloutTimer -= dt;
        els.centerCallout.classList.add('is-top-banner');
        els.centerCallout.hidden = false;
        els.countdownText.textContent = '';
        els.countdownText.hidden = true;
        els.calloutSub.textContent = runtime.calloutMessage;
        els.calloutSub.hidden = false;
        if (runtime.calloutTimer <= 0) {
          els.centerCallout.hidden = true;
          els.centerCallout.classList.remove('is-top-banner');
        }
      }

      updateCamera(dt);

      if (nowMs - runtime.lastHudSync > 95) {
        runtime.lastHudSync = nowMs;
        renderHud();
      }
      pushPlayerStates(false);
    }

    const dtSec = dt;
    runtime.renderer3D.resize();
    runtime.renderer3D.syncScene(runtime, nowMs * 0.001, dtSec);
  },

  render() {
    if (!runtime) return;
    const { renderer3D, camera } = runtime;
    const noShake = runtime.ctx.perf.isReducedMotion();

    if (isSplitScreenActive()) {
      renderer3D.renderSplit(buildSplitViewports());
    } else {
      const shakeX = !noShake && camera.shake > 0.05 ? (Math.random() - 0.5) * 2 * camera.shake : 0;
      const shakeZ = !noShake && camera.shake > 0.05 ? (Math.random() - 0.5) * 2 * camera.shake : 0;
      const chasedCar = runtime.cameraMode === 'chase' && runtime.cars.length > 0 ? getChaseTargetCar() : null;
      renderer3D.render(
        {
          posX: camera.posX + shakeX,
          posY: camera.posY,
          posZ: camera.posZ + shakeZ,
          lookX: camera.lookX + shakeX * 0.4,
          lookZ: camera.lookZ + shakeZ * 0.4,
          fov: camera.fov
        },
        chasedCar ? chasedCar.playerId : null
      );
    }

    updateScreenFx();
    drawMinimap();
  },

  destroy() {
    if (!runtime) return;
    runtime.audio.destroy();
    if (runtime.perfUnsub) {
      runtime.perfUnsub();
      runtime.perfUnsub = null;
    }
    if (runtime.onResize) {
      window.removeEventListener('resize', runtime.onResize);
      runtime.onResize = null;
    }
    if (runtime.onKeyDown) {
      window.removeEventListener('keydown', runtime.onKeyDown);
      runtime.onKeyDown = null;
    }
    if (runtime.onKeyUp) {
      window.removeEventListener('keyup', runtime.onKeyUp);
      runtime.onKeyUp = null;
    }
    runtime.renderer3D.destroy();
    runtime.cars = [];
    runtime.trackItems = [];
    runtime.oilPuddles = [];
    runtime.empWaves = [];
    runtime.particles = [];
    runtime.hudCache.entries.clear();
    if (runtime.ctx && runtime.ctx.hudContainer) {
      runtime.ctx.hudContainer.innerHTML = '';
    }
    runtime = null;
  }
};
