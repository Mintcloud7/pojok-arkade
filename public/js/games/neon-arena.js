// Modul ES NEON ARENA: refactor dari referensi neon-arena agar patuh kontrak modul POJOK ARKADE.
const CONFIG = {
  COUNTDOWN_SEC: 3,
  ROUND_END_DELAY_SEC: 4,
  MAX_LIVES: 3,
  RESPAWN_COOLDOWN_MS: 3000,
  RESPAWN_INVULN_MS: 1800,
  PLAYER_SPEED: 315,
  PLAYER_ACCEL: 14,
  PLAYER_RADIUS: 19,
  HIT_INVULN_MS: 950,

  FIRE_COOLDOWN_MS: 270,
  RAPID_FIRE_COOLDOWN_MS: 110,
  BULLET_SPEED: 700,
  BULLET_RADIUS: 5,
  BULLET_LIFE_MS: 1350,

  DASH_COOLDOWN_MS: 2200,
  DASH_DURATION_MS: 165,
  DASH_SPEED: 880,

  POWERUP_SPAWN_MIN_MS: 5000,
  POWERUP_SPAWN_MAX_MS: 8500,
  POWERUP_MAX_ON_FIELD: 4,
  POWERUP_RADIUS: 19,
  SHIELD_DURATION_MS: 10000,
  RAPID_DURATION_MS: 7000,
  MAGNET_DURATION_MS: 8000,
  MAGNET_RANGE: 330,
  MAGNET_PULL_SPEED: 540,
  TRIPLE_DURATION_MS: 7500,
  TRIPLE_SPREAD_RAD: 0.22,
  TURBO_DURATION_MS: 7500,
  TURBO_SPEED_MULT: 1.45,
  TURBO_DASH_CD_MULT: 0.5,
  HEAL_FULL_BONUS_POINTS: 150,
  EMP_RADIUS: 310,
  EMP_SLOW_MS: 2400,
  EMP_SLOW_MULT: 0.42,
  EMP_HIT_POINTS: 75,

  SHARD_SPAWN_MS: 2400,
  SHARD_MAX_ON_FIELD: 12,
  SHARD_RADIUS: 8,
  SHARD_POINTS: 50,
  HIT_POINTS: 100,
  KO_POINTS: 250,

  TRAIL_LENGTH: 16,
  GRID_SPACING: 56,
  GRID_SPEED: 24,
  CTRL_SYNC_INTERVAL_MS: 85,

  BOT_AIM_ERROR_RAD: 0.14,
  BOT_REACT_INTERVAL_MS: 140,
  BOT_ENGAGE_RANGE: 520,
  BOT_PREFERRED_DIST: 240
};

const WORLD_W = 1280;
const WORLD_H = 720;
const RANK_SESSION_POINTS = [10, 6, 3, 1];
const SLOT_DEFAULTS = [
  { color: '#FF5A5F', shape: 'dart' },
  { color: '#3AA8FF', shape: 'chevron' },
  { color: '#FFD03B', shape: 'diamond' },
  { color: '#3BD16F', shape: 'hex' }
];
const BOT_CALLSIGNS = ['BOT NOVA', 'BOT PULSE', 'BOT VORTEX'];

const SPAWN_POINTS = [
  { x: 160, y: 150, angle: Math.atan2(WORLD_H / 2 - 150, WORLD_W / 2 - 160) },
  { x: WORLD_W - 160, y: WORLD_H - 150, angle: Math.atan2(WORLD_H / 2 - (WORLD_H - 150), WORLD_W / 2 - (WORLD_W - 160)) },
  { x: WORLD_W - 160, y: 150, angle: Math.atan2(WORLD_H / 2 - 150, WORLD_W / 2 - (WORLD_W - 160)) },
  { x: 160, y: WORLD_H - 150, angle: Math.atan2(WORLD_H / 2 - (WORLD_H - 150), WORLD_W / 2 - 160) }
];

const POWERUP_META = {
  shield: { label: 'PERISAI', color: '#00F0FF', code: 'S' },
  rapid: { label: 'CEPAT', color: '#FF5EDB', code: 'R' },
  magnet: { label: 'MAGNET', color: '#FFE44D', code: 'M' },
  triple: { label: 'TRIPLE', color: '#FF7A00', code: 'T' },
  turbo: { label: 'TURBO', color: '#52FF7A', code: 'B' },
  heal: { label: 'NYAWA', color: '#FF7A90', code: '+' },
  emp: { label: 'EMP', color: '#C084FC', code: 'E' }
};

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function randomRange(min, max) {
  return min + Math.random() * (max - min);
}

function lerpAngle(a, b, t) {
  const diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + diff * t;
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

class ArenaSound {
  constructor(audioBus) {
    this.bus = audioBus;
    this.musicTimer = null;
    this.musicPlaying = false;
    this.stepIndex = 0;
    this.nextStepTime = 0;
  }

  get ctx() {
    return this.bus?.ctx || null;
  }

  get muted() {
    return this.bus ? this.bus.isMuted() : true;
  }

  playTone({ type = 'sawtooth', freqStart = 440, freqEnd = 220, duration = 0.12, volume = 0.25, delay = 0 }) {
    const ctx = this.ctx;
    if (!ctx || !this.bus.sfxGain || this.muted) return;

    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, start);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), start + duration);
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain);
    gain.connect(this.bus.sfxGain);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  playNoise({ duration = 0.16, volume = 0.28, filterFreq = 900, filterType = 'bandpass', delay = 0 }) {
    const ctx = this.ctx;
    if (!ctx || !this.bus.sfxGain || this.muted) return;

    const start = ctx.currentTime + delay;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) data[i] = Math.random() * 2 - 1;

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, start);
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.bus.sfxGain);
    source.start(start);
    source.stop(start + duration + 0.02);
  }

  shoot(isRapid) {
    this.playTone({
      type: isRapid ? 'square' : 'sawtooth',
      freqStart: isRapid ? 960 : 720,
      freqEnd: isRapid ? 260 : 180,
      duration: isRapid ? 0.075 : 0.11,
      volume: 0.15
    });
  }

  dash() {
    this.playNoise({ duration: 0.14, volume: 0.18, filterFreq: 1800, filterType: 'bandpass' });
    this.playTone({ type: 'triangle', freqStart: 220, freqEnd: 680, duration: 0.13, volume: 0.15 });
  }

  hit() {
    this.playTone({ type: 'square', freqStart: 210, freqEnd: 62, duration: 0.16, volume: 0.28 });
    this.playNoise({ duration: 0.12, volume: 0.22, filterFreq: 650, filterType: 'lowpass' });
  }

  shieldBlock() {
    this.playTone({ type: 'sine', freqStart: 540, freqEnd: 1120, duration: 0.14, volume: 0.2 });
    this.playTone({ type: 'triangle', freqStart: 810, freqEnd: 1380, duration: 0.11, volume: 0.14, delay: 0.03 });
  }

  explosion() {
    this.playTone({ type: 'sawtooth', freqStart: 150, freqEnd: 32, duration: 0.4, volume: 0.34 });
    this.playNoise({ duration: 0.35, volume: 0.32, filterFreq: 480, filterType: 'lowpass' });
  }

  powerup() {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      this.playTone({ type: 'triangle', freqStart: freq, freqEnd: freq, duration: 0.11, volume: 0.17, delay: idx * 0.05 });
    });
  }

  heal() {
    [440, 587.33, 880].forEach((freq, idx) => {
      this.playTone({ type: 'sine', freqStart: freq, freqEnd: freq * 1.06, duration: 0.14, volume: 0.2, delay: idx * 0.06 });
    });
  }

  emp() {
    this.playTone({ type: 'sawtooth', freqStart: 420, freqEnd: 48, duration: 0.35, volume: 0.3 });
    this.playNoise({ duration: 0.26, volume: 0.24, filterFreq: 2200, filterType: 'bandpass' });
  }

  shard() {
    this.playTone({ type: 'sine', freqStart: 880, freqEnd: 1320, duration: 0.08, volume: 0.12 });
  }

  respawn() {
    [392.0, 523.25, 659.25].forEach((freq, idx) => {
      this.playTone({ type: 'triangle', freqStart: freq, freqEnd: freq * 1.05, duration: 0.1, volume: 0.16, delay: idx * 0.05 });
    });
  }

  countdown(isGo) {
    if (isGo) {
      this.playTone({ type: 'sawtooth', freqStart: 880, freqEnd: 880, duration: 0.24, volume: 0.22 });
      this.playTone({ type: 'triangle', freqStart: 1318.5, freqEnd: 1318.5, duration: 0.28, volume: 0.18, delay: 0.04 });
    } else {
      this.playTone({ type: 'square', freqStart: 440, freqEnd: 420, duration: 0.13, volume: 0.18 });
    }
  }

  roundWin() {
    [440, 554.37, 659.25, 880].forEach((freq, i) => {
      this.playTone({ type: 'triangle', freqStart: freq, freqEnd: freq, duration: 0.2, volume: 0.2, delay: i * 0.09 });
    });
  }

  startMusic() {
    const ctx = this.ctx;
    if (!ctx || !this.bus.musicGain || this.musicPlaying) return;
    this.musicPlaying = true;
    this.stepIndex = 0;
    this.nextStepTime = ctx.currentTime + 0.05;

    const stepDur = 60 / 114 / 4;
    const bassProg = [55.0, 43.65, 65.41, 49.0];
    const arpProg = [
      [220, 261.63, 329.63, 392.0],
      [174.61, 220, 261.63, 349.23],
      [261.63, 329.63, 392.0, 523.25],
      [196.0, 246.94, 293.66, 392.0]
    ];

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicPlaying || !this.bus.musicGain) return;
      while (this.nextStepTime < this.ctx.currentTime + 0.14) {
        const bar = Math.floor((this.stepIndex % 64) / 16);
        const beatStep = this.stepIndex % 16;
        const time = this.nextStepTime;

        if (!this.muted && this.ctx.state === 'running') {
          this.scheduleBass(bassProg[bar], time, stepDur * 0.85, beatStep % 2 === 0 ? 0.55 : 0.35);
          if (beatStep % 2 === 1) {
            const arpNotes = arpProg[bar];
            this.scheduleArp(arpNotes[(beatStep >> 1) % arpNotes.length], time, stepDur * 1.1);
          }
          if (beatStep % 4 === 0) this.scheduleKick(time);
          if (beatStep % 4 === 2) this.scheduleHat(time);
        }

        this.nextStepTime += stepDur;
        this.stepIndex = (this.stepIndex + 1) % 64;
      }
    }, 35);
  }

  scheduleBass(freq, time, dur, vol) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, time);
    filter.frequency.exponentialRampToValueAtTime(160, time + dur);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.bus.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  scheduleArp(freq, time, dur) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.24, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(gain);
    gain.connect(this.bus.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  scheduleKick(time) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(128, time);
    osc.frequency.exponentialRampToValueAtTime(38, time + 0.11);
    gain.gain.setValueAtTime(0.75, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.13);
    osc.connect(gain);
    gain.connect(this.bus.musicGain);
    osc.start(time);
    osc.stop(time + 0.14);
  }

  scheduleHat(time) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(6400, time);
    gain.gain.setValueAtTime(0.08, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.035);
    osc.connect(gain);
    gain.connect(this.bus.musicGain);
    osc.start(time);
    osc.stop(time + 0.04);
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

let runtime = null;

function createHudDom(container) {
  container.innerHTML = `
    <style>
      .na-hud { position: absolute; inset: 0; pointer-events: none; padding: 0.65rem 1rem; display: flex; flex-direction: column; justify-content: space-between; font-family: 'Chakra Petch', sans-serif; }
      .na-hud-center { align-self: center; display: flex; align-items: baseline; gap: 0.85rem; padding: 0.3rem 1.15rem; background: rgba(16, 9, 38, 0.9); border: 1.5px solid #6A5D9E; border-radius: 6px; }
      .na-round { font-size: 0.84rem; font-weight: 700; color: #CFC7E3; }
      .na-timer { font-size: 1.55rem; font-weight: 700; color: #FAF3E3; font-variant-numeric: tabular-nums; }
      .na-timer.is-urgent { color: #FF7A90; }
      .na-players { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 0.6rem; max-width: 1180px; width: 100%; margin: 0 auto; }
      .na-card { background: rgba(16, 9, 38, 0.9); border: 1.5px solid var(--pcolor); border-radius: 6px; padding: 0.45rem 0.7rem; display: flex; flex-direction: column; gap: 0.28rem; }
      .na-card.is-ko { opacity: 0.64; border-style: dashed; }
      .na-row { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
      .na-name { font-size: 0.86rem; font-weight: 700; color: var(--pcolor); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .na-score { font-size: 0.86rem; font-weight: 700; color: #FAF3E3; font-variant-numeric: tabular-nums; }
      .na-lives { display: inline-flex; gap: 0.25rem; }
      .na-pip { width: 14px; height: 10px; background: var(--pcolor); clip-path: polygon(20% 0, 100% 0, 80% 100%, 0 100%); }
      .na-pip.is-lost { background: #3A3163; }
      .na-buff { font-size: 0.74rem; font-weight: 700; color: #FFE44D; }
      .na-respawn { font-size: 0.74rem; font-weight: 700; color: #FF7A90; }
      .na-ko { font-size: 0.74rem; font-weight: 700; color: #CFC7E3; }
      .na-countdown { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; background: rgba(5, 1, 15, 0.45); pointer-events: none; text-align: center; }
      .na-cd-sub { font-size: 1.3rem; font-weight: 700; color: #FFE44D; letter-spacing: 0.1em; }
      .na-cd-num { font-size: 6.5rem; font-weight: 700; line-height: 1; color: #00F0FF; }
      .na-round-end { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(5, 1, 15, 0.75); }
      .na-round-box { background: #1B1733; border: 2px solid #00F0FF; border-radius: 10px; padding: 1.25rem 1.6rem; min-width: 340px; text-align: center; color: #FAF3E3; }
    </style>
    <div class="na-hud">
      <div class="na-hud-center">
        <span id="na-round" class="na-round">RONDE 1 / 1</span>
        <span id="na-timer" class="na-timer">01:15</span>
      </div>
      <div id="na-players" class="na-players"></div>
    </div>
    <div id="na-countdown" class="na-countdown">
      <span id="na-cd-sub" class="na-cd-sub">RONDE 1 / 1</span>
      <strong id="na-cd-num" class="na-cd-num">3</strong>
    </div>
    <div id="na-round-end" class="na-round-end" hidden>
      <div class="na-round-box">
        <h3 id="na-round-title" style="margin:0 0 0.4rem;">Hasil Ronde</h3>
        <p id="na-round-sub" style="margin:0;color:#CFC7E3;"></p>
      </div>
    </div>
  `;

  return {
    roundEl: container.querySelector('#na-round'),
    timerEl: container.querySelector('#na-timer'),
    playersEl: container.querySelector('#na-players'),
    countdownWrap: container.querySelector('#na-countdown'),
    cdSubEl: container.querySelector('#na-cd-sub'),
    cdNumEl: container.querySelector('#na-cd-num'),
    roundEndWrap: container.querySelector('#na-round-end'),
    roundTitleEl: container.querySelector('#na-round-title'),
    roundSubEl: container.querySelector('#na-round-sub')
  };
}

function getActivePowerupName(ship) {
  const active = [];
  if (ship.tripleMs > 0) active.push('TRIPLE');
  if (ship.rapidMs > 0) active.push('CEPAT');
  if (ship.turboMs > 0) active.push('TURBO');
  if (ship.shieldMs > 0) active.push('PERISAI');
  if (ship.magnetMs > 0) active.push('MAGNET');
  if (active.length === 0) return ship.slowMs > 0 ? 'EMP SLOW' : '';
  return active.length > 1 ? `${active[0]} +${active.length - 1}` : active[0];
}

function renderHud() {
  if (!runtime) return;
  const { dom, ships, totalRounds, roundNum } = runtime;
  dom.roundEl.textContent = `RONDE ${roundNum} / ${totalRounds}`;
  dom.playersEl.innerHTML = '';

  for (const s of ships) {
    const card = document.createElement('div');
    card.className = `na-card${s.alive ? '' : ' is-ko'}`;
    card.style.setProperty('--pcolor', s.color);

    let pips = '';
    for (let i = 0; i < CONFIG.MAX_LIVES; i += 1) {
      pips += `<span class="na-pip${i >= s.lives ? ' is-lost' : ''}"></span>`;
    }

    const buff = getActivePowerupName(s);
    const mid = !s.alive && s.respawnMs > 0
      ? `<span class="na-respawn">RESPAWN ${(s.respawnMs / 1000).toFixed(1)}s</span>`
      : buff
        ? `<span class="na-buff">${buff}</span>`
        : '';

    const nameLabel = s.isBot
      ? escapeHtml(s.name)
      : `P${s.slot + 1} ${escapeHtml(s.name)}${s.connected ? '' : ' (OFF)'}`;

    card.innerHTML = `
      <div class="na-row">
        <span class="na-name">${nameLabel}</span>
        <span class="na-score">${s.totalScore} PTS</span>
      </div>
      <div class="na-row">
        <span class="na-lives">${pips}</span>
        ${mid}
        <span class="na-ko">KO ${s.totalKos}</span>
      </div>
    `;
    dom.playersEl.appendChild(card);
  }
}

function updateClock() {
  if (!runtime) return;
  const secs = Math.max(0, Math.ceil(runtime.roundTimeLeft));
  const mm = String(Math.floor(secs / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');
  runtime.dom.timerEl.textContent = `${mm}:${ss}`;
  runtime.dom.timerEl.classList.toggle('is-urgent', secs <= 10 && runtime.phase === 'playing');
}

function sendHaptic(ship, kind) {
  if (!ship || ship.isBot || !runtime) return;
  runtime.ctx.net.sendHaptic(ship.id, kind);
}

function syncControllers() {
  if (!runtime) return;
  const states = {};
  for (const ship of runtime.ships) {
    if (ship.isBot) continue;
    const maxDash = ship.turboMs > 0 ? CONFIG.DASH_COOLDOWN_MS * CONFIG.TURBO_DASH_CD_MULT : CONFIG.DASH_COOLDOWN_MS;
    const readyRatio = 1 - clamp(ship.dashCooldownMs / maxDash, 0, 1);
    states[ship.id] = {
      roundNum: runtime.roundNum,
      totalRounds: runtime.totalRounds,
      lives: ship.lives,
      maxLives: CONFIG.MAX_LIVES,
      totalScore: ship.totalScore,
      kos: ship.totalKos,
      alive: ship.alive,
      respawnSec: !ship.alive && ship.respawnMs > 0 ? Number((ship.respawnMs / 1000).toFixed(1)) : 0,
      dashReadyRatio: Number(readyRatio.toFixed(2)),
      dashCooldownSec: Number((ship.dashCooldownMs / 1000).toFixed(1)),
      powerup: getActivePowerupName(ship)
    };
  }
  runtime.ctx.net.sendState(states);
}

function createShipFromPlayer(p, idx, prev) {
  const spawn = SPAWN_POINTS[idx % SPAWN_POINTS.length];
  if (!runtime.inputs.has(p.id)) {
    runtime.inputs.set(p.id, { x: 0, y: 0, f: false, d: false, prevD: false });
  }
  return {
    id: p.id,
    slot: Number.isInteger(p.slot) ? p.slot : idx,
    name: p.name,
    color: p.color,
    shape: p.shape || 'dart',
    isBot: Boolean(p.isBot),
    connected: p.connected !== false,
    x: spawn.x,
    y: spawn.y,
    vx: 0,
    vy: 0,
    angle: spawn.angle,
    lives: CONFIG.MAX_LIVES,
    alive: true,
    respawnMs: 0,
    respawnX: spawn.x,
    respawnY: spawn.y,
    roundScore: 0,
    totalScore: prev.totalScore,
    totalKos: prev.totalKos,
    deaths: prev.deaths,
    fireCooldownMs: 0,
    dashCooldownMs: 0,
    dashTimeMs: 0,
    dashDirX: Math.cos(spawn.angle),
    dashDirY: Math.sin(spawn.angle),
    invulnMs: 0,
    hitFlashMs: 0,
    shieldMs: 0,
    rapidMs: 0,
    magnetMs: 0,
    tripleMs: 0,
    turboMs: 0,
    slowMs: 0,
    trail: [],
    botBrain: p.isBot
      ? {
          strafeDir: Math.random() < 0.5 ? -1 : 1,
          strafeTimerMs: randomRange(900, 1900),
          reactTimerMs: 0,
          aimOffset: 0,
          moveX: 0,
          moveY: 0,
          fire: false,
          dash: false
        }
      : null
  };
}

function buildShips(mode) {
  const prevById = new Map();
  if (mode === 'next_round') {
    for (const s of runtime.ships) {
      prevById.set(s.id, { totalScore: s.totalScore, totalKos: s.totalKos, deaths: s.deaths });
    }
  }

  runtime.ships = runtime.players.map((p, idx) => {
    const prev = prevById.get(p.id) || { totalScore: 0, totalKos: 0, deaths: 0 };
    return createShipFromPlayer(p, idx, prev);
  });
}

function updateBotInput(ship, dtMs) {
  const brain = ship.botBrain;
  if (!brain) return;

  brain.strafeTimerMs -= dtMs;
  if (brain.strafeTimerMs <= 0) {
    brain.strafeDir = -brain.strafeDir;
    brain.strafeTimerMs = randomRange(1100, 2200);
  }

  brain.reactTimerMs -= dtMs;
  if (brain.reactTimerMs <= 0) {
    brain.reactTimerMs = CONFIG.BOT_REACT_INTERVAL_MS * randomRange(0.8, 1.3);
    brain.aimOffset = (Math.random() * 2 - 1) * CONFIG.BOT_AIM_ERROR_RAD;

    // 1. Deteksi peluru lawan untuk menghindar dan dash taktis.
    let evadeX = 0;
    let evadeY = 0;
    let urgentDash = false;

    for (const b of runtime.bullets) {
      if (b.owner === ship.id) continue;
      const dx = ship.x - b.x;
      const dy = ship.y - b.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 180 || dist < 1) continue;

      const bSpeed = Math.hypot(b.vx, b.vy) || 1;
      const bnx = b.vx / bSpeed;
      const bny = b.vy / bSpeed;
      const forward = dx * bnx + dy * bny;
      if (forward < -10) continue;

      const perp = dx * -bny + dy * bnx;
      if (Math.abs(perp) < 46) {
        const pushSign = perp >= 0 ? 1 : -1;
        evadeX += -bny * pushSign;
        evadeY += bnx * pushSign;
        if (dist < 120 && ship.dashCooldownMs <= 0) {
          urgentDash = true;
        }
      }
    }

    // 2. Cari lawan, power-up, dan keping energi terdekat.
    let nearestEnemy = null;
    let enemyDist = Infinity;
    for (const other of runtime.ships) {
      if (other.id === ship.id || !other.alive) continue;
      const d = Math.hypot(other.x - ship.x, other.y - ship.y);
      if (d < enemyDist) {
        enemyDist = d;
        nearestEnemy = other;
      }
    }

    let nearestPowerup = null;
    let powerupDist = Infinity;
    for (const p of runtime.powerups) {
      const d = Math.hypot(p.x - ship.x, p.y - ship.y);
      if (d < powerupDist) {
        powerupDist = d;
        nearestPowerup = p;
      }
    }

    let nearestShard = null;
    let shardDist = Infinity;
    for (const sh of runtime.shards) {
      const d = Math.hypot(sh.x - ship.x, sh.y - ship.y);
      if (d < shardDist) {
        shardDist = d;
        nearestShard = sh;
      }
    }

    let goalVx = 0;
    let goalVy = 0;
    let wantFire = false;
    let wantDash = urgentDash;

    if (evadeX !== 0 || evadeY !== 0) {
      const eLen = Math.hypot(evadeX, evadeY) || 1;
      goalVx = evadeX / eLen;
      goalVy = evadeY / eLen;
    } else if (nearestPowerup && powerupDist < 340) {
      const dx = nearestPowerup.x - ship.x;
      const dy = nearestPowerup.y - ship.y;
      const d = Math.hypot(dx, dy) || 1;
      goalVx = dx / d;
      goalVy = dy / d;
      if (powerupDist > 150 && powerupDist < 260 && ship.dashCooldownMs <= 0 && Math.random() < 0.25) {
        wantDash = true;
      }
    } else if (nearestShard && (shardDist < 230 || !nearestEnemy || ship.magnetMs > 0)) {
      const dx = nearestShard.x - ship.x;
      const dy = nearestShard.y - ship.y;
      const d = Math.hypot(dx, dy) || 1;
      goalVx = dx / d;
      goalVy = dy / d;
    } else if (nearestEnemy) {
      const leadX = nearestEnemy.x + nearestEnemy.vx * 0.16;
      const leadY = nearestEnemy.y + nearestEnemy.vy * 0.16;
      const dx = leadX - ship.x;
      const dy = leadY - ship.y;
      const d = Math.hypot(dx, dy) || 1;
      const nx = dx / d;
      const ny = dy / d;

      const strafeX = -ny * brain.strafeDir;
      const strafeY = nx * brain.strafeDir;

      if (enemyDist > CONFIG.BOT_PREFERRED_DIST + 70) {
        goalVx = nx * 0.85 + strafeX * 0.35;
        goalVy = ny * 0.85 + strafeY * 0.35;
      } else if (enemyDist < 145) {
        goalVx = -nx * 0.65 + strafeX * 0.75;
        goalVy = -ny * 0.65 + strafeY * 0.75;
        if (ship.lives === 1 && ship.dashCooldownMs <= 0 && Math.random() < 0.3) {
          wantDash = true;
        }
      } else {
        goalVx = strafeX * 0.85 + nx * 0.25;
        goalVy = strafeY * 0.85 + ny * 0.25;
      }
    } else {
      const dx = WORLD_W / 2 - ship.x;
      const dy = WORLD_H / 2 - ship.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > 120) {
        goalVx = dx / d;
        goalVy = dy / d;
      }
    }

    const margin = 95;
    if (ship.x < margin) goalVx += (margin - ship.x) / margin;
    if (ship.x > WORLD_W - margin) goalVx -= (ship.x - (WORLD_W - margin)) / margin;
    if (ship.y < margin) goalVy += (margin - ship.y) / margin;
    if (ship.y > WORLD_H - margin) goalVy -= (ship.y - (WORLD_H - margin)) / margin;

    const gLen = Math.hypot(goalVx, goalVy);
    if (gLen > 0.05) {
      brain.moveX = clamp(goalVx / gLen, -1, 1);
      brain.moveY = clamp(goalVy / gLen, -1, 1);
    } else {
      brain.moveX = 0;
      brain.moveY = 0;
    }

    if (nearestEnemy && enemyDist <= CONFIG.BOT_ENGAGE_RANGE) {
      const aimX = nearestEnemy.x + nearestEnemy.vx * 0.16 - ship.x;
      const aimY = nearestEnemy.y + nearestEnemy.vy * 0.16 - ship.y;
      const aimAngle = Math.atan2(aimY, aimX) + brain.aimOffset;
      const angleDiff = Math.abs(((aimAngle - ship.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);

      if (angleDiff > 0.22 && !urgentDash && evadeX === 0 && evadeY === 0 && enemyDist < 380) {
        brain.moveX = Math.cos(aimAngle) * 0.65 + brain.moveX * 0.35;
        brain.moveY = Math.sin(aimAngle) * 0.65 + brain.moveY * 0.35;
        const mLen = Math.hypot(brain.moveX, brain.moveY) || 1;
        brain.moveX /= mLen;
        brain.moveY /= mLen;
      }

      if (angleDiff < 0.36) {
        wantFire = true;
      }
    }

    brain.fire = wantFire;
    brain.dash = wantDash;
  }

  const inp = runtime.inputs.get(ship.id);
  if (!inp) return;
  inp.x = brain.moveX;
  inp.y = brain.moveY;
  inp.f = brain.fire;
  inp.d = brain.dash;
  if (brain.dash) {
    brain.dash = false;
  }
}

function spawnReplacementBot() {
  if (!runtime) return;
  const usedSlots = new Set(runtime.ships.map((s) => s.slot));
  let slotIdx = 0;
  for (let i = 0; i < SLOT_DEFAULTS.length; i += 1) {
    if (!usedSlots.has(i)) {
      slotIdx = i;
      break;
    }
  }
  const usedNames = new Set(runtime.ships.map((s) => s.name));
  const botName = BOT_CALLSIGNS.find((n) => !usedNames.has(n)) || `BOT ${slotIdx + 1}`;
  const def = SLOT_DEFAULTS[slotIdx];
  const botPlayer = {
    id: `bot_rep_${Date.now()}`,
    slot: slotIdx,
    name: botName,
    color: def.color,
    shape: def.shape,
    isBot: true,
    connected: true
  };
  runtime.players.push(botPlayer);
  const botShip = createShipFromPlayer(botPlayer, slotIdx, { totalScore: 0, totalKos: 0, deaths: 0 });
  const spot = findBestRespawnPoint(botShip.id);
  botShip.x = spot.x;
  botShip.y = spot.y;
  botShip.angle = Math.atan2(WORLD_H / 2 - spot.y, WORLD_W / 2 - spot.x);
  botShip.invulnMs = CONFIG.RESPAWN_INVULN_MS;
  runtime.ships.push(botShip);
  spawnBurst(botShip.x, botShip.y, botShip.color, 16, 200);
  spawnPopup(botShip.x, botShip.y - 26, 'BOT MASUK!', botShip.color);
}

function resetEntities() {
  runtime.bullets = [];
  runtime.powerups = [];
  runtime.shards = [];
  runtime.particles = [];
  runtime.ghosts = [];
  runtime.popups = [];
  runtime.shockwaves = [];
  runtime.shakeMag = 0;
  runtime.flashAlpha = 0;
  runtime.nextPowerupMs = randomRange(CONFIG.POWERUP_SPAWN_MIN_MS * 0.65, CONFIG.POWERUP_SPAWN_MAX_MS * 0.85);
  runtime.nextShardMs = 1200;

  for (let i = 0; i < 4; i += 1) {
    const angle = (Math.PI / 2) * i + Math.PI / 4;
    runtime.shards.push({
      x: WORLD_W / 2 + Math.cos(angle) * 145,
      y: WORLD_H / 2 + Math.sin(angle) * 110,
      vx: 0,
      vy: 0,
      spin: Math.random() * Math.PI * 2,
      magnetBy: null
    });
  }
}

function beginRound() {
  resetEntities();
  runtime.phase = 'countdown';
  runtime.countdownRemaining = CONFIG.COUNTDOWN_SEC + 0.55;
  runtime.lastCountdownInt = CONFIG.COUNTDOWN_SEC + 1;
  runtime.roundTimeLeft = runtime.roundDurationSec;
  runtime.lastUrgentTick = 11;

  runtime.dom.roundEndWrap.hidden = true;
  runtime.dom.countdownWrap.hidden = false;
  runtime.dom.cdSubEl.textContent = `RONDE ${runtime.roundNum} / ${runtime.totalRounds} (${runtime.roundDurationSec} DTK)`;
  runtime.dom.cdNumEl.textContent = String(CONFIG.COUNTDOWN_SEC);

  renderHud();
  updateClock();
  syncControllers();
  runtime.sound.startMusic();
}

function addShake(amount) {
  if (runtime.ctx.perf.isReducedMotion()) return;
  runtime.shakeMag = Math.min(20, Math.max(runtime.shakeMag, amount));
}

function triggerFlash(color, alpha) {
  if (runtime.ctx.perf.isReducedMotion()) return;
  runtime.flashColor = color;
  runtime.flashAlpha = Math.max(runtime.flashAlpha, alpha);
}

function spawnBurst(x, y, color, count, maxSpeed) {
  const perf = runtime.ctx.perf;
  let scale = perf.isReducedMotion() ? 0.35 : 1;
  if (perf.getTier() === 'low') scale *= 0.45;
  else if (perf.getTier() === 'medium') scale *= 0.7;

  const total = Math.max(1, Math.ceil(count * scale));
  for (let i = 0; i < total; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const sp = randomRange(maxSpeed * 0.25, maxSpeed);
    runtime.particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      size: randomRange(2, 5),
      color,
      life: randomRange(0.22, 0.58),
      maxLife: 0.58
    });
  }
}

function spawnPopup(x, y, text, color) {
  runtime.popups.push({ x, y, text, color, life: 0.95, maxLife: 0.95 });
}

function findSafeSpawn(margin) {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const x = randomRange(margin, WORLD_W - margin);
    const y = randomRange(margin, WORLD_H - margin);
    const tooClose = runtime.ships.some((s) => s.alive && Math.hypot(s.x - x, s.y - y) < 110);
    if (!tooClose) return { x, y };
  }
  return { x: WORLD_W / 2, y: WORLD_H / 2 };
}

function findBestRespawnPoint(shipId) {
  let best = SPAWN_POINTS[0];
  let bestScore = -1;
  for (const cand of SPAWN_POINTS) {
    let minEnemy = Infinity;
    for (const other of runtime.ships) {
      if (other.id === shipId || !other.alive) continue;
      const d = Math.hypot(other.x - cand.x, other.y - cand.y);
      if (d < minEnemy) minEnemy = d;
    }
    if (minEnemy > bestScore) {
      bestScore = minEnemy;
      best = cand;
    }
  }
  return best;
}

function respawnShip(ship) {
  ship.alive = true;
  ship.lives = CONFIG.MAX_LIVES;
  ship.respawnMs = 0;
  ship.x = ship.respawnX;
  ship.y = ship.respawnY;
  ship.vx = 0;
  ship.vy = 0;
  ship.angle = Math.atan2(WORLD_H / 2 - ship.y, WORLD_W / 2 - ship.x);
  ship.invulnMs = CONFIG.RESPAWN_INVULN_MS;
  ship.hitFlashMs = 0;
  ship.fireCooldownMs = 0;
  ship.dashCooldownMs = 0;
  ship.dashTimeMs = 0;
  ship.trail = [];

  runtime.sound.respawn();
  sendHaptic(ship, 'respawn');
  spawnBurst(ship.x, ship.y, ship.color, 18, 220);
  spawnPopup(ship.x, ship.y - 26, 'HIDUP LAGI!', ship.color);
  syncControllers();
}

function fireBullet(ship, isRapid) {
  const noseDist = CONFIG.PLAYER_RADIUS + 8;
  const angles = ship.tripleMs > 0
    ? [ship.angle - CONFIG.TRIPLE_SPREAD_RAD, ship.angle, ship.angle + CONFIG.TRIPLE_SPREAD_RAD]
    : [ship.angle];

  for (const shotAngle of angles) {
    const cos = Math.cos(shotAngle);
    const sin = Math.sin(shotAngle);
    const bx = ship.x + cos * noseDist;
    const by = ship.y + sin * noseDist;

    runtime.bullets.push({
      owner: ship.id,
      color: ship.tripleMs > 0 ? '#FF7A00' : ship.color,
      x: bx, y: by,
      vx: cos * CONFIG.BULLET_SPEED,
      vy: sin * CONFIG.BULLET_SPEED,
      lifeMs: CONFIG.BULLET_LIFE_MS,
      rapid: isRapid
    });
  }

  const cos = Math.cos(ship.angle);
  const sin = Math.sin(ship.angle);
  ship.vx -= cos * 28;
  ship.vy -= sin * 28;
  spawnBurst(ship.x + cos * noseDist, ship.y + sin * noseDist, ship.color, 4, 120);
}

function handleBulletHit(bullet, target) {
  if (target.invulnMs > 0 || target.dashTimeMs > 0) {
    spawnBurst(bullet.x, bullet.y, '#FAF3E3', 5, 110);
    return;
  }

  if (target.shieldMs > 0) {
    target.shieldMs = 0;
    target.invulnMs = 450;
    runtime.sound.shieldBlock();
    sendHaptic(target, 'hit');
    addShake(6);
    spawnBurst(target.x, target.y, '#00F0FF', 16, 250);
    spawnPopup(target.x, target.y - 24, 'PERISAI PECAH', '#00F0FF');
    return;
  }

  const shooter = runtime.ships.find((s) => s.id === bullet.owner);
  target.lives = Math.max(0, target.lives - 1);
  target.invulnMs = CONFIG.HIT_INVULN_MS;
  target.hitFlashMs = 240;

  const bLen = Math.hypot(bullet.vx, bullet.vy) || 1;
  target.vx += (bullet.vx / bLen) * 240;
  target.vy += (bullet.vy / bLen) * 240;

  if (shooter) {
    shooter.roundScore += CONFIG.HIT_POINTS;
    shooter.totalScore += CONFIG.HIT_POINTS;
  }

  for (let i = 0; i < 2; i += 1) {
    if (runtime.shards.length < CONFIG.SHARD_MAX_ON_FIELD + 4) {
      const a = Math.random() * Math.PI * 2;
      runtime.shards.push({
        x: target.x, y: target.y,
        vx: Math.cos(a) * 210, vy: Math.sin(a) * 210,
        spin: 0, magnetBy: null
      });
    }
  }

  if (target.lives <= 0) {
    target.alive = false;
    target.deaths += 1;
    target.respawnMs = CONFIG.RESPAWN_COOLDOWN_MS;
    target.shieldMs = 0;
    target.rapidMs = 0;
    target.magnetMs = 0;
    target.tripleMs = 0;
    target.turboMs = 0;
    target.slowMs = 0;
    target.dashTimeMs = 0;
    target.trail = [];

    const spot = findBestRespawnPoint(target.id);
    target.respawnX = spot.x;
    target.respawnY = spot.y;

    if (shooter) {
      shooter.roundScore += CONFIG.KO_POINTS;
      shooter.totalScore += CONFIG.KO_POINTS;
      shooter.totalKos += 1;
      spawnPopup(target.x, target.y - 26, `KO! +${CONFIG.KO_POINTS}`, shooter.color);
    }

    for (let i = 0; i < 3; i += 1) {
      if (runtime.shards.length < CONFIG.SHARD_MAX_ON_FIELD + 6) {
        const a = Math.random() * Math.PI * 2;
        runtime.shards.push({
          x: target.x, y: target.y,
          vx: Math.cos(a) * 260, vy: Math.sin(a) * 260,
          spin: 0, magnetBy: null
        });
      }
    }

    runtime.sound.explosion();
    sendHaptic(target, 'die');
    addShake(15);
    triggerFlash(target.color, 0.26);
    spawnBurst(target.x, target.y, target.color, 34, 420);
  } else {
    runtime.sound.hit();
    sendHaptic(target, 'hit');
    addShake(8);
    triggerFlash(target.color, 0.14);
    spawnBurst(target.x, target.y, target.color, 16, 250);
    spawnPopup(target.x, target.y - 22, '-1 NYAWA', '#FF7A90');
  }

  syncControllers();
}

function triggerEmpPulse(source) {
  runtime.sound.emp();
  addShake(9);
  runtime.shockwaves.push({
    x: source.x, y: source.y,
    radius: CONFIG.PLAYER_RADIUS,
    maxRadius: CONFIG.EMP_RADIUS,
    color: '#C084FC',
    life: 0.42, maxLife: 0.42
  });

  for (let i = runtime.bullets.length - 1; i >= 0; i -= 1) {
    const b = runtime.bullets[i];
    if (b.owner === source.id) continue;
    if (Math.hypot(b.x - source.x, b.y - source.y) <= CONFIG.EMP_RADIUS) {
      spawnBurst(b.x, b.y, '#C084FC', 4, 140);
      runtime.bullets.splice(i, 1);
    }
  }

  let affected = 0;
  for (const target of runtime.ships) {
    if (target.id === source.id || !target.alive) continue;
    const dx = target.x - source.x;
    const dy = target.y - source.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist <= CONFIG.EMP_RADIUS) {
      affected += 1;
      target.slowMs = CONFIG.EMP_SLOW_MS;
      target.shieldMs = 0;
      target.vx += (dx / dist) * 340;
      target.vy += (dy / dist) * 340;
      source.roundScore += CONFIG.EMP_HIT_POINTS;
      source.totalScore += CONFIG.EMP_HIT_POINTS;
      sendHaptic(target, 'hit');
      spawnBurst(target.x, target.y, '#C084FC', 14, 240);
      spawnPopup(target.x, target.y - 24, 'KENA EMP!', '#C084FC');
    }
  }

  spawnPopup(
    source.x,
    source.y - 28,
    affected > 0 ? `EMP! +${affected * CONFIG.EMP_HIT_POINTS}` : 'EMP PULSA!',
    '#C084FC'
  );
}

function applyPowerup(ship, powerup) {
  const meta = POWERUP_META[powerup.type];
  if (powerup.type === 'shield') {
    ship.shieldMs = CONFIG.SHIELD_DURATION_MS;
    runtime.sound.powerup();
    spawnPopup(ship.x, ship.y - 26, `${meta.label}!`, meta.color);
  } else if (powerup.type === 'rapid') {
    ship.rapidMs = CONFIG.RAPID_DURATION_MS;
    runtime.sound.powerup();
    spawnPopup(ship.x, ship.y - 26, `${meta.label}!`, meta.color);
  } else if (powerup.type === 'magnet') {
    ship.magnetMs = CONFIG.MAGNET_DURATION_MS;
    runtime.sound.powerup();
    spawnPopup(ship.x, ship.y - 26, `${meta.label}!`, meta.color);
  } else if (powerup.type === 'triple') {
    ship.tripleMs = CONFIG.TRIPLE_DURATION_MS;
    runtime.sound.powerup();
    spawnPopup(ship.x, ship.y - 26, `${meta.label}!`, meta.color);
  } else if (powerup.type === 'turbo') {
    ship.turboMs = CONFIG.TURBO_DURATION_MS;
    ship.slowMs = 0;
    runtime.sound.powerup();
    spawnPopup(ship.x, ship.y - 26, `${meta.label}!`, meta.color);
  } else if (powerup.type === 'heal') {
    runtime.sound.heal();
    if (ship.lives < CONFIG.MAX_LIVES) {
      ship.lives += 1;
      spawnPopup(ship.x, ship.y - 26, '+1 NYAWA!', meta.color);
    } else {
      ship.roundScore += CONFIG.HEAL_FULL_BONUS_POINTS;
      ship.totalScore += CONFIG.HEAL_FULL_BONUS_POINTS;
      spawnPopup(ship.x, ship.y - 26, `BONUS +${CONFIG.HEAL_FULL_BONUS_POINTS}!`, meta.color);
    }
  } else if (powerup.type === 'emp') {
    triggerEmpPulse(ship);
  }

  sendHaptic(ship, 'powerup');
  spawnBurst(powerup.x, powerup.y, meta.color, 18, 250);
  syncControllers();
}

function finalizeRound() {
  const ranked = [...runtime.ships].sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (b.totalKos !== a.totalKos) return b.totalKos - a.totalKos;
    return a.deaths - b.deaths;
  });

  if (runtime.roundNum >= runtime.totalRounds) {
    runtime.phase = 'finished';
    runtime.sound.stopMusic();

    const isDraw =
      ranked.length >= 2 &&
      ranked[0].totalScore === ranked[1].totalScore &&
      ranked[0].totalKos === ranked[1].totalKos &&
      ranked[0].deaths === ranked[1].deaths;

    const ranking = ranked.map((s) => s.id);
    const points = {};
    const rows = ranked.map((s, idx) => {
      const pts = !s.isBot ? (RANK_SESSION_POINTS[idx] || 1) : 0;
      if (!s.isBot) points[s.id] = pts;
      return {
        id: s.id,
        name: s.name,
        color: s.color,
        isBot: Boolean(s.isBot),
        matchScore: s.totalScore,
        detail: `${s.totalScore} pts (${s.totalKos} KO)`
      };
    });

    runtime.ctx.finish({
      ranking,
      points,
      summary: {
        isDraw,
        winnerName: isDraw ? '' : ranked[0]?.name || '',
        rows
      }
    });
    return;
  }

  runtime.phase = 'round_end';
  runtime.autoNextRemaining = CONFIG.ROUND_END_DELAY_SEC;
  runtime.sound.roundWin();
  runtime.dom.roundEndWrap.hidden = false;
  runtime.dom.roundTitleEl.textContent = `Ronde ${runtime.roundNum} Selesai`;
  runtime.dom.roundSubEl.textContent = ranked[0]
    ? `Pemimpin sementara: ${ranked[0].name} (${ranked[0].totalScore} pts). Lanjut dalam ${CONFIG.ROUND_END_DELAY_SEC} dtk...`
    : 'Menyiapkan ronde berikutnya...';
}

function updateEffects(dt) {
  for (let i = runtime.particles.length - 1; i >= 0; i -= 1) {
    const p = runtime.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(0.12, dt);
    p.vy *= Math.pow(0.12, dt);
    p.life -= dt;
    if (p.life <= 0) runtime.particles.splice(i, 1);
  }
  for (let i = runtime.ghosts.length - 1; i >= 0; i -= 1) {
    const g = runtime.ghosts[i];
    g.alpha -= dt * 3.4;
    if (g.alpha <= 0) runtime.ghosts.splice(i, 1);
  }
  for (let i = runtime.popups.length - 1; i >= 0; i -= 1) {
    const pop = runtime.popups[i];
    pop.y -= 38 * dt;
    pop.life -= dt;
    if (pop.life <= 0) runtime.popups.splice(i, 1);
  }
  for (let i = runtime.shockwaves.length - 1; i >= 0; i -= 1) {
    const sw = runtime.shockwaves[i];
    sw.life -= dt;
    const progress = 1 - Math.max(0, sw.life / sw.maxLife);
    sw.radius = CONFIG.PLAYER_RADIUS + (sw.maxRadius - CONFIG.PLAYER_RADIUS) * progress;
    if (sw.life <= 0) runtime.shockwaves.splice(i, 1);
  }
}

function traceShipShape(c, shape, radius) {
  c.beginPath();
  if (shape === 'dart') {
    c.moveTo(radius * 1.25, 0);
    c.lineTo(-radius * 0.95, -radius * 0.85);
    c.lineTo(-radius * 0.45, 0);
    c.lineTo(-radius * 0.95, radius * 0.85);
  } else if (shape === 'chevron') {
    c.moveTo(radius * 1.2, 0);
    c.lineTo(-radius * 0.2, -radius);
    c.lineTo(-radius, -radius * 0.55);
    c.lineTo(-radius * 0.55, 0);
    c.lineTo(-radius, radius * 0.55);
    c.lineTo(-radius * 0.2, radius);
  } else if (shape === 'diamond') {
    c.moveTo(radius * 1.25, 0);
    c.lineTo(0, -radius * 0.92);
    c.lineTo(-radius * 1.05, 0);
    c.lineTo(0, radius * 0.92);
  } else {
    c.moveTo(radius * 1.2, 0);
    c.lineTo(radius * 0.35, -radius * 0.9);
    c.lineTo(-radius * 0.85, -radius * 0.72);
    c.lineTo(-radius * 0.85, radius * 0.72);
    c.lineTo(radius * 0.35, radius * 0.9);
  }
  c.closePath();
}

export default {
  id: 'neon-arena',
  name: 'NEON ARENA',
  minPlayers: 1,
  maxPlayers: 4,
  accent: '#00F0FF',
  controllerLayout: 'arena',

  async init(ctx) {
    const rounds = ctx.config?.rounds === 3 ? 3 : 1;
    const roundDurationSec = rounds === 1 ? 75 : 60;

    runtime = {
      ctx,
      canvas: ctx.canvas,
      g: ctx.canvas.getContext('2d'),
      sound: new ArenaSound(ctx.audio),
      dom: createHudDom(ctx.hudContainer),
      players: ctx.players || [],
      inputs: new Map(),
      totalRounds: rounds,
      roundDurationSec,
      roundNum: 1,
      phase: 'countdown',
      paused: false,
      countdownRemaining: 0,
      lastCountdownInt: 0,
      roundTimeLeft: roundDurationSec,
      lastUrgentTick: 11,
      finishDelayMs: 0,
      autoNextRemaining: 0,
      gridOffset: 0,
      shakeMag: 0,
      flashAlpha: 0,
      flashColor: '#FF5EDB',
      nextPowerupMs: 5000,
      nextShardMs: 1800,
      lastCtrlSyncMs: 0,
      ships: [],
      bullets: [],
      powerups: [],
      shards: [],
      particles: [],
      ghosts: [],
      popups: [],
      shockwaves: []
    };

    for (const p of runtime.players) {
      runtime.inputs.set(p.id, { x: 0, y: 0, f: false, d: false, prevD: false });
    }
  },

  start() {
    if (!runtime) return;
    runtime.roundNum = 1;
    runtime.paused = false;
    buildShips('fresh');
    beginRound();
  },

  onInput(playerId, input) {
    if (!runtime) return;
    const slot = runtime.inputs.get(playerId);
    if (!slot) return;
    slot.x = clamp(Number(input?.x) || 0, -1, 1);
    slot.y = clamp(Number(input?.y) || 0, -1, 1);
    slot.f = Boolean(input?.f);
    slot.d = Boolean(input?.d);
  },

  onPlayersSync(players, activePlayerIds) {
    if (!runtime) return;
    const activeSet = new Set(activePlayerIds || []);
    runtime.ships = runtime.ships.filter((s) => s.isBot || activeSet.has(s.id));
    runtime.players = runtime.players.filter((p) => p.isBot || activeSet.has(p.id));
    for (const s of runtime.ships) {
      if (s.isBot) continue;
      const p = players.find((item) => item && item.id === s.id);
      if (p) {
        s.connected = p.connected;
        s.name = p.name;
      }
    }
    if (runtime.ships.length === 1 && runtime.phase !== 'finished') {
      spawnReplacementBot();
    }
    renderHud();
  },

  pause() {
    if (!runtime) return;
    runtime.paused = true;
    runtime.sound.stopMusic();
  },

  resume() {
    if (!runtime) return;
    runtime.paused = false;
    if (runtime.phase === 'playing' || runtime.phase === 'countdown') {
      runtime.sound.startMusic();
    }
  },

  update(dt, nowMs) {
    if (!runtime || runtime.paused || runtime.phase === 'finished') return;

    if (!runtime.ctx.perf.isReducedMotion()) {
      runtime.gridOffset = (runtime.gridOffset + CONFIG.GRID_SPEED * dt) % CONFIG.GRID_SPACING;
    }

    if (runtime.shakeMag > 0.1) runtime.shakeMag *= Math.pow(0.001, dt);
    else runtime.shakeMag = 0;
    if (runtime.flashAlpha > 0.01) runtime.flashAlpha = Math.max(0, runtime.flashAlpha - dt * 2.8);

    updateEffects(dt);

    if (runtime.phase === 'countdown') {
      runtime.countdownRemaining -= dt;
      const curInt = Math.ceil(runtime.countdownRemaining - 0.55);
      if (curInt > 0 && curInt !== runtime.lastCountdownInt) {
        runtime.lastCountdownInt = curInt;
        runtime.dom.cdNumEl.textContent = String(curInt);
        runtime.sound.countdown(false);
      } else if (curInt <= 0 && runtime.lastCountdownInt !== 0) {
        runtime.lastCountdownInt = 0;
        runtime.dom.cdNumEl.textContent = 'MULAI!';
        runtime.sound.countdown(true);
      }
      if (runtime.countdownRemaining <= 0) {
        runtime.phase = 'playing';
        runtime.dom.countdownWrap.hidden = true;
        syncControllers();
      }
      return;
    }

    if (runtime.phase === 'round_end') {
      runtime.autoNextRemaining -= dt;
      if (runtime.autoNextRemaining <= 0) {
        runtime.roundNum += 1;
        buildShips('next_round');
        beginRound();
      }
      return;
    }

    if (runtime.phase === 'finishing') {
      runtime.finishDelayMs -= dt * 1000;
      if (runtime.finishDelayMs <= 0) finalizeRound();
      return;
    }

    if (runtime.phase !== 'playing') return;

    const dtMs = dt * 1000;
    let hudDirty = false;

    runtime.roundTimeLeft = Math.max(0, runtime.roundTimeLeft - dt);
    updateClock();
    const secsCeil = Math.ceil(runtime.roundTimeLeft);
    if (secsCeil <= 10 && secsCeil > 0 && secsCeil < runtime.lastUrgentTick) {
      runtime.lastUrgentTick = secsCeil;
      runtime.sound.playTone({ type: 'sine', freqStart: 660, freqEnd: 660, duration: 0.06, volume: 0.1 });
    }
    if (runtime.roundTimeLeft <= 0) {
      runtime.phase = 'finishing';
      runtime.finishDelayMs = 650;
      return;
    }

    runtime.nextPowerupMs -= dtMs;
    if (runtime.nextPowerupMs <= 0) {
      if (runtime.powerups.length < CONFIG.POWERUP_MAX_ON_FIELD) {
        const types = Object.keys(POWERUP_META);
        const type = types[Math.floor(Math.random() * types.length)];
        const pos = findSafeSpawn(110);
        runtime.powerups.push({ type, x: pos.x, y: pos.y, spin: 0, age: 0 });
      }
      runtime.nextPowerupMs = randomRange(CONFIG.POWERUP_SPAWN_MIN_MS, CONFIG.POWERUP_SPAWN_MAX_MS);
    }

    runtime.nextShardMs -= dtMs;
    if (runtime.nextShardMs <= 0) {
      if (runtime.shards.length < CONFIG.SHARD_MAX_ON_FIELD) {
        const pos = findSafeSpawn(80);
        runtime.shards.push({ x: pos.x, y: pos.y, vx: 0, vy: 0, spin: Math.random() * Math.PI * 2, magnetBy: null });
      }
      runtime.nextShardMs = CONFIG.SHARD_SPAWN_MS;
    }

    for (const ship of runtime.ships) {
      const inp = runtime.inputs.get(ship.id) || { x: 0, y: 0, f: false, d: false, prevD: false };
      if (!ship.alive) {
        inp.prevD = inp.d;
        if (ship.respawnMs > 0) {
          const prevTenth = Math.ceil(ship.respawnMs / 100);
          ship.respawnMs = Math.max(0, ship.respawnMs - dtMs);
          if (Math.ceil(ship.respawnMs / 100) !== prevTenth) hudDirty = true;
          if (ship.respawnMs <= 0) {
            respawnShip(ship);
            hudDirty = true;
          }
        }
        continue;
      }

      ship.fireCooldownMs = Math.max(0, ship.fireCooldownMs - dtMs);
      ship.dashCooldownMs = Math.max(0, ship.dashCooldownMs - dtMs);
      ship.invulnMs = Math.max(0, ship.invulnMs - dtMs);
      ship.hitFlashMs = Math.max(0, ship.hitFlashMs - dtMs);

      const prevBuff = getActivePowerupName(ship);
      ship.shieldMs = Math.max(0, ship.shieldMs - dtMs);
      ship.rapidMs = Math.max(0, ship.rapidMs - dtMs);
      ship.magnetMs = Math.max(0, ship.magnetMs - dtMs);
      ship.tripleMs = Math.max(0, ship.tripleMs - dtMs);
      ship.turboMs = Math.max(0, ship.turboMs - dtMs);
      ship.slowMs = Math.max(0, ship.slowMs - dtMs);
      if (prevBuff !== getActivePowerupName(ship)) hudDirty = true;

      if (ship.isBot) {
        updateBotInput(ship, dtMs);
      }

      const mag = Math.hypot(inp.x, inp.y);
      if (mag > 0.14) {
        ship.angle = lerpAngle(ship.angle, Math.atan2(inp.y, inp.x), Math.min(1, dt * 18));
      }

      const dashPressed = inp.d && !inp.prevD;
      inp.prevD = inp.d;
      if (dashPressed && ship.dashCooldownMs <= 0) {
        ship.dashCooldownMs = ship.turboMs > 0
          ? CONFIG.DASH_COOLDOWN_MS * CONFIG.TURBO_DASH_CD_MULT
          : CONFIG.DASH_COOLDOWN_MS;
        ship.dashTimeMs = CONFIG.DASH_DURATION_MS;
        if (mag > 0.15) {
          ship.dashDirX = inp.x / mag;
          ship.dashDirY = inp.y / mag;
          ship.angle = Math.atan2(ship.dashDirY, ship.dashDirX);
        } else {
          ship.dashDirX = Math.cos(ship.angle);
          ship.dashDirY = Math.sin(ship.angle);
        }
        runtime.sound.dash();
        sendHaptic(ship, 'dash');
        spawnBurst(ship.x, ship.y, ship.color, 10, 180);
      }

      if (ship.dashTimeMs > 0) {
        ship.dashTimeMs = Math.max(0, ship.dashTimeMs - dtMs);
        ship.vx = ship.dashDirX * CONFIG.DASH_SPEED;
        ship.vy = ship.dashDirY * CONFIG.DASH_SPEED;
        runtime.ghosts.push({ x: ship.x, y: ship.y, angle: ship.angle, color: ship.color, shape: ship.shape, alpha: 0.55 });
      } else {
        const speedMult = (ship.turboMs > 0 ? CONFIG.TURBO_SPEED_MULT : 1) * (ship.slowMs > 0 ? CONFIG.EMP_SLOW_MULT : 1);
        const maxSpeed = CONFIG.PLAYER_SPEED * speedMult;
        const desiredVx = mag > 0.12 ? inp.x * maxSpeed : 0;
        const desiredVy = mag > 0.12 ? inp.y * maxSpeed : 0;
        const blend = Math.min(1, CONFIG.PLAYER_ACCEL * dt);
        ship.vx += (desiredVx - ship.vx) * blend;
        ship.vy += (desiredVy - ship.vy) * blend;
      }

      ship.x += ship.vx * dt;
      ship.y += ship.vy * dt;

      const pad = CONFIG.PLAYER_RADIUS + 8;
      let wallHit = false;
      if (ship.x < pad) { ship.x = pad; ship.vx = Math.abs(ship.vx) * 0.35; wallHit = true; }
      else if (ship.x > WORLD_W - pad) { ship.x = WORLD_W - pad; ship.vx = -Math.abs(ship.vx) * 0.35; wallHit = true; }
      if (ship.y < pad) { ship.y = pad; ship.vy = Math.abs(ship.vy) * 0.35; wallHit = true; }
      else if (ship.y > WORLD_H - pad) { ship.y = WORLD_H - pad; ship.vy = -Math.abs(ship.vy) * 0.35; wallHit = true; }
      if (wallHit && ship.dashTimeMs > 0) {
        addShake(4);
        spawnBurst(ship.x, ship.y, ship.color, 7, 150);
      }

      ship.trail.unshift({ x: ship.x, y: ship.y });
      if (ship.trail.length > CONFIG.TRAIL_LENGTH) ship.trail.pop();

      if (inp.f && ship.fireCooldownMs <= 0) {
        const isRapid = ship.rapidMs > 0;
        ship.fireCooldownMs = isRapid ? CONFIG.RAPID_FIRE_COOLDOWN_MS : CONFIG.FIRE_COOLDOWN_MS;
        fireBullet(ship, isRapid);
        runtime.sound.shoot(isRapid);
        sendHaptic(ship, 'shoot');
      }
    }

    // Pemisahan tabrakan antar-kapal
    for (let i = 0; i < runtime.ships.length; i += 1) {
      const a = runtime.ships[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < runtime.ships.length; j += 1) {
        const b = runtime.ships[j];
        if (!b.alive) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const minDist = CONFIG.PLAYER_RADIUS * 2.1;
        if (dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minDist - dist) * 0.5;
          a.x -= nx * overlap; a.y -= ny * overlap;
          b.x += nx * overlap; b.y += ny * overlap;
          a.vx -= nx * 190; a.vy -= ny * 190;
          b.vx += nx * 190; b.vy += ny * 190;
          addShake(5);
          spawnBurst((a.x + b.x) / 2, (a.y + b.y) / 2, '#FAF3E3', 7, 200);
        }
      }
    }

    // Peluru
    for (let i = runtime.bullets.length - 1; i >= 0; i -= 1) {
      const b = runtime.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.lifeMs -= dtMs;
      if (b.lifeMs <= 0 || b.x < 6 || b.x > WORLD_W - 6 || b.y < 6 || b.y > WORLD_H - 6) {
        spawnBurst(b.x, b.y, b.color, 4, 120);
        runtime.bullets.splice(i, 1);
        continue;
      }
      let consumed = false;
      for (const target of runtime.ships) {
        if (!target.alive || target.id === b.owner) continue;
        if (Math.hypot(target.x - b.x, target.y - b.y) < CONFIG.PLAYER_RADIUS + CONFIG.BULLET_RADIUS) {
          consumed = true;
          handleBulletHit(b, target);
          hudDirty = true;
          break;
        }
      }
      if (consumed) runtime.bullets.splice(i, 1);
    }

    // Power-up
    for (let i = runtime.powerups.length - 1; i >= 0; i -= 1) {
      const p = runtime.powerups[i];
      p.spin += dt * 1.9;
      p.age += dt;
      for (const ship of runtime.ships) {
        if (!ship.alive) continue;
        if (Math.hypot(ship.x - p.x, ship.y - p.y) < CONFIG.PLAYER_RADIUS + CONFIG.POWERUP_RADIUS) {
          applyPowerup(ship, p);
          runtime.powerups.splice(i, 1);
          hudDirty = true;
          break;
        }
      }
    }

    // Keping skor
    for (let i = runtime.shards.length - 1; i >= 0; i -= 1) {
      const sh = runtime.shards[i];
      sh.spin += dt * 3.1;
      sh.magnetBy = null;
      let closest = null;
      let closestDist = CONFIG.MAGNET_RANGE;
      for (const ship of runtime.ships) {
        if (!ship.alive || ship.magnetMs <= 0) continue;
        const d = Math.hypot(ship.x - sh.x, ship.y - sh.y);
        if (d < closestDist) {
          closestDist = d;
          closest = ship;
        }
      }
      if (closest) {
        sh.magnetBy = closest.id;
        const dx = closest.x - sh.x;
        const dy = closest.y - sh.y;
        const dist = Math.hypot(dx, dy) || 1;
        sh.vx = (dx / dist) * CONFIG.MAGNET_PULL_SPEED;
        sh.vy = (dy / dist) * CONFIG.MAGNET_PULL_SPEED;
      } else {
        sh.vx *= Math.pow(0.08, dt);
        sh.vy *= Math.pow(0.08, dt);
      }
      sh.x = clamp(sh.x + sh.vx * dt, 24, WORLD_W - 24);
      sh.y = clamp(sh.y + sh.vy * dt, 24, WORLD_H - 24);

      for (const ship of runtime.ships) {
        if (!ship.alive) continue;
        if (Math.hypot(ship.x - sh.x, ship.y - sh.y) < CONFIG.PLAYER_RADIUS + CONFIG.SHARD_RADIUS + 4) {
          const pts = ship.magnetMs > 0 ? CONFIG.SHARD_POINTS * 2 : CONFIG.SHARD_POINTS;
          ship.roundScore += pts;
          ship.totalScore += pts;
          runtime.sound.shard();
          spawnBurst(sh.x, sh.y, '#FFE44D', 6, 150);
          spawnPopup(sh.x, sh.y - 10, `+${pts}`, '#FFE44D');
          runtime.shards.splice(i, 1);
          hudDirty = true;
          break;
        }
      }
    }

    if (hudDirty) renderHud();
    if (nowMs - runtime.lastCtrlSyncMs >= CONFIG.CTRL_SYNC_INTERVAL_MS) {
      runtime.lastCtrlSyncMs = nowMs;
      syncControllers();
    }
  },

  render(nowMs = performance.now()) {
    if (!runtime) return;
    const { canvas, g, ctx } = runtime;
    const tier = ctx.perf.getTier();
    const allowFullGlow = tier === 'high';
    const allowShipGlow = tier !== 'low';

    const dpr = Math.min(window.devicePixelRatio || 1, tier === 'low' ? 1 : 2);
    const rect = canvas.getBoundingClientRect();
    const cw = Math.max(1, Math.floor(rect.width * dpr));
    const ch = Math.max(1, Math.floor(rect.height * dpr));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }

    const bgGrad = g.createLinearGradient(0, 0, 0, ch);
    bgGrad.addColorStop(0, '#05010F');
    bgGrad.addColorStop(1, '#0A0020');
    g.fillStyle = bgGrad;
    g.fillRect(0, 0, cw, ch);

    const step = CONFIG.GRID_SPACING * dpr;
    const offset = runtime.gridOffset * dpr;
    g.save();
    g.strokeStyle = 'rgba(0, 240, 255, 0.085)';
    g.lineWidth = Math.max(1, dpr * 0.8);
    g.beginPath();
    for (let x = offset % step; x < cw; x += step) { g.moveTo(x, 0); g.lineTo(x, ch); }
    for (let y = offset % step; y < ch; y += step) { g.moveTo(0, y); g.lineTo(cw, y); }
    g.stroke();
    g.restore();

    const padX = 24 * dpr;
    const padTop = 64 * dpr;
    const padBottom = 78 * dpr;
    const availW = Math.max(200, cw - padX * 2);
    const availH = Math.max(160, ch - padTop - padBottom);
    const scale = Math.min(availW / WORLD_W, availH / WORLD_H);
    const offsetX = (cw - WORLD_W * scale) * 0.5;
    const offsetY = padTop + (availH - WORLD_H * scale) * 0.5;

    const shakeX = runtime.shakeMag > 0 ? (Math.random() - 0.5) * 2 * runtime.shakeMag * dpr : 0;
    const shakeY = runtime.shakeMag > 0 ? (Math.random() - 0.5) * 2 * runtime.shakeMag * dpr : 0;

    g.save();
    g.translate(offsetX + shakeX, offsetY + shakeY);
    g.scale(scale, scale);

    // Arena frame
    g.save();
    g.fillStyle = 'rgba(5, 1, 15, 0.55)';
    g.fillRect(0, 0, WORLD_W, WORLD_H);
    g.strokeStyle = 'rgba(0, 240, 255, 0.14)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(WORLD_W / 2, WORLD_H / 2, 115, 0, Math.PI * 2);
    g.stroke();
    if (allowShipGlow) {
      g.shadowColor = '#00F0FF';
      g.shadowBlur = 14;
    }
    g.strokeStyle = '#00F0FF';
    g.lineWidth = 3;
    g.strokeRect(2, 2, WORLD_W - 4, WORLD_H - 4);
    const cornerLen = 34;
    if (allowShipGlow) g.shadowColor = '#FF5EDB';
    g.strokeStyle = '#FF5EDB';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(0, cornerLen); g.lineTo(0, 0); g.lineTo(cornerLen, 0);
    g.moveTo(WORLD_W - cornerLen, 0); g.lineTo(WORLD_W, 0); g.lineTo(WORLD_W, cornerLen);
    g.moveTo(0, WORLD_H - cornerLen); g.lineTo(0, WORLD_H); g.lineTo(cornerLen, WORLD_H);
    g.moveTo(WORLD_W - cornerLen, WORLD_H); g.lineTo(WORLD_W, WORLD_H); g.lineTo(WORLD_W, WORLD_H - cornerLen);
    g.stroke();
    g.restore();

    // Shockwaves
    for (const sw of runtime.shockwaves) {
      const alpha = Math.max(0, sw.life / sw.maxLife);
      g.save();
      g.globalAlpha = alpha * 0.85;
      g.strokeStyle = sw.color;
      g.lineWidth = 5 * alpha + 1.5;
      g.beginPath();
      g.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }

    // Score shards
    for (const sh of runtime.shards) {
      if (sh.magnetBy) {
        const owner = runtime.ships.find((s) => s.id === sh.magnetBy && s.alive);
        if (owner) {
          g.save();
          g.strokeStyle = 'rgba(255, 228, 77, 0.45)';
          g.lineWidth = 2;
          g.setLineDash([6, 5]);
          g.beginPath();
          g.moveTo(sh.x, sh.y);
          g.lineTo(owner.x, owner.y);
          g.stroke();
          g.restore();
        }
      }
      const pulse = 1 + Math.sin(nowMs * 0.008 + sh.spin) * 0.12;
      g.save();
      g.translate(sh.x, sh.y);
      g.rotate(sh.spin);
      g.scale(pulse, pulse);
      if (allowFullGlow) {
        g.shadowColor = '#FFE44D';
        g.shadowBlur = 12;
      }
      g.strokeStyle = '#FFE44D';
      g.fillStyle = '#FAF3E3';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(0, -CONFIG.SHARD_RADIUS);
      g.lineTo(CONFIG.SHARD_RADIUS * 0.85, 0);
      g.lineTo(0, CONFIG.SHARD_RADIUS);
      g.lineTo(-CONFIG.SHARD_RADIUS * 0.85, 0);
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
    }

    // Power-ups
    for (const p of runtime.powerups) {
      const meta = POWERUP_META[p.type];
      const pulse = 1 + Math.sin(nowMs * 0.006 + p.age * 4) * 0.08;
      g.save();
      g.translate(p.x, p.y);
      g.strokeStyle = meta.color;
      if (allowShipGlow) {
        g.shadowColor = meta.color;
        g.shadowBlur = 14;
      }
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(0, 0, (CONFIG.POWERUP_RADIUS + 4) * pulse, 0, Math.PI * 2);
      g.stroke();

      g.save();
      g.rotate(p.spin);
      g.fillStyle = 'rgba(16, 9, 38, 0.9)';
      g.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (Math.PI / 3) * i;
        const rx = Math.cos(a) * CONFIG.POWERUP_RADIUS;
        const ry = Math.sin(a) * CONFIG.POWERUP_RADIUS;
        if (i === 0) g.moveTo(rx, ry);
        else g.lineTo(rx, ry);
      }
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();

      g.shadowBlur = 0;
      g.fillStyle = '#FAF3E3';
      g.font = '700 14px "Chakra Petch", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(meta.code, 0, 1);

      g.fillStyle = meta.color;
      g.font = '700 11px "Chakra Petch", sans-serif';
      g.fillText(meta.label, 0, CONFIG.POWERUP_RADIUS + 18);
      g.restore();
    }

    // Dash afterimage ghosts
    for (const gh of runtime.ghosts) {
      g.save();
      g.translate(gh.x, gh.y);
      g.rotate(gh.angle);
      g.globalAlpha = gh.alpha;
      g.strokeStyle = gh.color;
      g.lineWidth = 2;
      traceShipShape(g, gh.shape, CONFIG.PLAYER_RADIUS);
      g.stroke();
      g.restore();
    }

    // Ships
    for (const ship of runtime.ships) {
      if (!ship.alive) {
        if (ship.respawnMs > 0) {
          const ratio = 1 - clamp(ship.respawnMs / CONFIG.RESPAWN_COOLDOWN_MS, 0, 1);
          const radius = CONFIG.PLAYER_RADIUS + 14;
          g.save();
          g.translate(ship.respawnX, ship.respawnY);
          g.strokeStyle = ship.color;
          g.globalAlpha = 0.4;
          g.lineWidth = 2;
          g.setLineDash([6, 6]);
          g.beginPath();
          g.arc(0, 0, radius, 0, Math.PI * 2);
          g.stroke();
          g.setLineDash([]);
          g.globalAlpha = 0.95;
          g.lineWidth = 3.5;
          g.beginPath();
          g.arc(0, 0, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
          g.stroke();
          g.fillStyle = '#FAF3E3';
          g.font = '700 14px "Chakra Petch", sans-serif';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(`${(ship.respawnMs / 1000).toFixed(1)}s`, 0, 0);
          g.restore();
        }
        continue;
      }

      if (ship.trail.length > 1) {
        g.save();
        for (let i = 1; i < ship.trail.length; i += 1) {
          const t = 1 - i / ship.trail.length;
          g.strokeStyle = ship.color;
          g.globalAlpha = t * 0.42;
          g.lineWidth = Math.max(1.5, t * 9);
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(ship.trail[i - 1].x, ship.trail[i - 1].y);
          g.lineTo(ship.trail[i].x, ship.trail[i].y);
          g.stroke();
        }
        g.restore();
      }

      if (ship.magnetMs > 0) {
        const pulseR = 44 + ((nowMs * 0.06) % 34);
        g.save();
        g.strokeStyle = 'rgba(255, 228, 77, 0.34)';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(ship.x, ship.y, pulseR, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      const blinkSkip = ship.invulnMs > 0 && Math.floor(nowMs / 65) % 2 === 0;
      const isHitFlash = ship.hitFlashMs > 0;
      g.save();
      g.translate(ship.x, ship.y);
      g.rotate(ship.angle);
      if (!blinkSkip) {
        if (allowShipGlow) {
          g.shadowColor = isHitFlash ? '#FAF3E3' : ship.color;
          g.shadowBlur = 18;
        }
        g.fillStyle = isHitFlash ? '#FAF3E3' : 'rgba(10, 0, 32, 0.85)';
        g.strokeStyle = isHitFlash ? '#FAF3E3' : ship.color;
        g.lineWidth = 3.5;
        traceShipShape(g, ship.shape, CONFIG.PLAYER_RADIUS);
        g.fill();
        g.stroke();
        g.shadowBlur = 0;
        g.strokeStyle = '#FAF3E3';
        g.lineWidth = 1.4;
        traceShipShape(g, ship.shape, CONFIG.PLAYER_RADIUS * 0.56);
        g.stroke();

        if (ship.rapidMs > 0) {
          g.fillStyle = '#FF5EDB';
          g.beginPath();
          g.arc(CONFIG.PLAYER_RADIUS * 0.4, -CONFIG.PLAYER_RADIUS * 0.72, 3.5, 0, Math.PI * 2);
          g.arc(CONFIG.PLAYER_RADIUS * 0.4, CONFIG.PLAYER_RADIUS * 0.72, 3.5, 0, Math.PI * 2);
          g.fill();
        }
        if (ship.tripleMs > 0) {
          g.fillStyle = '#FF7A00';
          g.beginPath();
          g.arc(CONFIG.PLAYER_RADIUS * 1.15, -6, 3.2, 0, Math.PI * 2);
          g.arc(CONFIG.PLAYER_RADIUS * 1.15, 6, 3.2, 0, Math.PI * 2);
          g.fill();
        }
        if (ship.turboMs > 0) {
          g.strokeStyle = '#52FF7A';
          g.lineWidth = 2.5;
          g.beginPath();
          g.moveTo(-CONFIG.PLAYER_RADIUS * 0.9, -6);
          g.lineTo(-CONFIG.PLAYER_RADIUS * 1.55, 0);
          g.lineTo(-CONFIG.PLAYER_RADIUS * 0.9, 6);
          g.stroke();
        }
      }
      if (ship.slowMs > 0) {
        g.save();
        g.rotate(-nowMs * 0.005);
        g.strokeStyle = '#C084FC';
        g.lineWidth = 2;
        g.setLineDash([5, 5]);
        g.beginPath();
        g.arc(0, 0, CONFIG.PLAYER_RADIUS + 8, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }
      if (ship.shieldMs > 0) {
        g.rotate(nowMs * 0.0022);
        g.strokeStyle = '#00F0FF';
        g.lineWidth = 2.5;
        g.beginPath();
        for (let i = 0; i < 6; i += 1) {
          const a = (Math.PI / 3) * i;
          const rx = Math.cos(a) * (CONFIG.PLAYER_RADIUS + 11);
          const ry = Math.sin(a) * (CONFIG.PLAYER_RADIUS + 11);
          if (i === 0) g.moveTo(rx, ry);
          else g.lineTo(rx, ry);
        }
        g.closePath();
        g.stroke();
      }
      g.restore();

      // Nameplate
      g.save();
      g.font = '700 12px "Chakra Petch", sans-serif';
      const tag = ship.isBot ? ship.name : `P${ship.slot + 1} ${ship.name}`;
      const textW = g.measureText(tag).width;
      g.fillStyle = 'rgba(5, 1, 15, 0.78)';
      g.fillRect(ship.x - textW / 2 - 6, ship.y - CONFIG.PLAYER_RADIUS - 28, textW + 12, 18);
      g.fillStyle = ship.color;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(tag, ship.x, ship.y - CONFIG.PLAYER_RADIUS - 19);
      g.restore();
    }

    // Bullets
    for (const b of runtime.bullets) {
      g.save();
      if (allowFullGlow) {
        g.shadowColor = b.color;
        g.shadowBlur = 12;
      }
      g.strokeStyle = b.color;
      g.lineWidth = b.rapid ? 5 : 4;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(b.x - b.vx * 0.025, b.y - b.vy * 0.025);
      g.lineTo(b.x, b.y);
      g.stroke();
      g.shadowBlur = 0;
      g.fillStyle = '#FAF3E3';
      g.beginPath();
      g.arc(b.x, b.y, b.rapid ? 3.2 : 2.6, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    // Particles
    for (const p of runtime.particles) {
      g.save();
      g.globalAlpha = Math.max(0, p.life / p.maxLife);
      if (allowFullGlow) {
        g.shadowColor = p.color;
        g.shadowBlur = 8;
      }
      g.fillStyle = p.color;
      g.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
      g.restore();
    }

    // Popups
    for (const pop of runtime.popups) {
      g.save();
      g.globalAlpha = Math.min(1, (pop.life / pop.maxLife) * 1.4);
      g.font = '700 14px "Chakra Petch", sans-serif';
      g.textAlign = 'center';
      g.fillStyle = '#05010F';
      g.fillText(pop.text, pop.x + 1, pop.y + 1);
      g.fillStyle = pop.color;
      g.fillText(pop.text, pop.x, pop.y);
      g.restore();
    }

    g.restore();

    if (runtime.flashAlpha > 0.01) {
      g.save();
      g.globalAlpha = runtime.flashAlpha;
      g.fillStyle = runtime.flashColor;
      g.fillRect(0, 0, cw, ch);
      g.restore();
    }
  },

  destroy() {
    if (!runtime) return;
    runtime.sound.stopMusic();
    runtime.inputs.clear();
    runtime.ships = [];
    runtime.bullets = [];
    runtime.powerups = [];
    runtime.shards = [];
    runtime.particles = [];
    runtime.ghosts = [];
    runtime.popups = [];
    runtime.shockwaves = [];
    if (runtime.ctx && runtime.ctx.hudContainer) {
      runtime.ctx.hudContainer.innerHTML = '';
    }
    runtime = null;
  }
};
