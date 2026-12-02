import { IKAN_CONFIG, IKAN_ITEMS } from './ikan-config.js';
import { IkanSimulation } from './ikan-sim.js';

const VIRTUAL_W = IKAN_CONFIG.world.width;
const VIRTUAL_H = IKAN_CONFIG.world.height;
const MAX_SPARKS = 14;

function roundRectPath(g, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  g.beginPath();
  if (typeof g.roundRect === 'function') {
    g.roundRect(x, y, w, h, rad);
  } else {
    g.moveTo(x + rad, y);
    g.lineTo(x + w - rad, y);
    g.quadraticCurveTo(x + w, y, x + w, y + rad);
    g.lineTo(x + w, y + h - rad);
    g.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    g.lineTo(x + rad, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - rad);
    g.lineTo(x, y + rad);
    g.quadraticCurveTo(x, y, x + rad, y);
    g.closePath();
  }
}

function formatClock(secFloat) {
  const sec = Math.max(0, Math.ceil(secFloat));
  const m = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function createAudioFx(audioBus, isGameMuted) {
  function tone(freqStart, freqEnd, dur, type = 'triangle', gainPeak = 0.12, delay = 0) {
    if (!audioBus || !audioBus.ctx || !audioBus.sfxGain || audioBus.isMuted?.() || isGameMuted()) return;
    try {
      const ac = audioBus.ctx;
      if (ac.state === 'suspended') return;
      const t0 = ac.currentTime + delay;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, t0);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(45, freqEnd), t0 + dur);
      }
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(audioBus.sfxGain);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Abaikan error WebAudio jika konteks belum aktif.
    }
  }

  return {
    eat: () => {
      tone(380, 640, 0.08, 'sine', 0.12);
    },
    eatPlayer: () => {
      tone(320, 620, 0.11, 'triangle', 0.14);
      tone(620, 880, 0.14, 'triangle', 0.12, 0.07);
    },
    eaten: () => {
      tone(300, 95, 0.24, 'sawtooth', 0.13);
    },
    dash: () => {
      tone(260, 540, 0.1, 'triangle', 0.11);
    },
    pickup: () => {
      tone(520, 760, 0.08, 'triangle', 0.12);
      tone(760, 980, 0.1, 'triangle', 0.11, 0.07);
    },
    shieldBlock: () => {
      tone(660, 420, 0.12, 'square', 0.11);
    },
    sharkWarn: () => {
      tone(220, 220, 0.16, 'sawtooth', 0.11);
      tone(190, 190, 0.2, 'sawtooth', 0.11, 0.2);
    },
    countdownTick: () => tone(440, 440, 0.08, 'triangle', 0.1),
    countdownGo: () => tone(660, 880, 0.14, 'triangle', 0.14),
    roundEnd: () => {
      tone(523, 523, 0.11, 'triangle', 0.13);
      tone(659, 659, 0.11, 'triangle', 0.13, 0.1);
      tone(784, 960, 0.2, 'triangle', 0.14, 0.2);
    }
  };
}

class IkanMakanGame {
  constructor() {
    this.id = 'ikan-makan';
    this.name = 'IKAN MAKAN IKAN';

    this.ctx = null;
    this.canvas = null;
    this.g = null;
    this.sim = null;
    this.fx = null;

    this.viewW = VIRTUAL_W;
    this.viewH = VIRTUAL_H;
    this.dpr = 1;

    this.running = false;
    this.paused = false;
    this.finished = false;
    this.destroyed = false;
    this.localMuted = false;
    this.tutorialOpen = false;
    this.tutorialOpenedAt = 0;

    this.stateSyncAccum = 0;
    this.lastSentStateSig = new Map();
    this.phoneControlledIds = new Set();
    this.bubbles = [];
    this.sparks = [];
    this.hudEls = null;
    this.lastRoundModalSig = '';

    this.keys = {
      up: false,
      down: false,
      left: false,
      right: false,
      dash: false
    };
  }

  async init(ctx) {
    this.ctx = ctx;
    this.canvas = ctx.canvas;
    this.g = this.canvas.getContext('2d');
    this.destroyed = false;
    this.finished = false;
    this.paused = false;
    this.running = false;
    this.localMuted = false;
    this.tutorialOpen = false;
    this.stateSyncAccum = 0;
    this.lastSentStateSig.clear();
    this.phoneControlledIds.clear();
    this.sparks = [];
    this.lastRoundModalSig = '';

    const themeSel = ctx.config?.mapId || 'random';
    this.sim = new IkanSimulation(themeSel, ctx.players, IKAN_CONFIG);
    this.fx = createAudioFx(ctx.audio, () => this.localMuted);
    this._initBubbles();

    this._buildHudOverlays();
    this.resizeCanvas();
    this.bindEvents();
    this._pushControllerStates(true);
  }

  _initBubbles() {
    const count = IKAN_CONFIG.world.maxBubbles || 22;
    const w = IKAN_CONFIG.world.oceanW;
    const h = IKAN_CONFIG.world.oceanH;
    this.bubbles = [];
    for (let i = 0; i < count; i += 1) {
      this.bubbles.push({
        x: 20 + Math.random() * (w - 40),
        y: Math.random() * h,
        r: 2.5 + Math.random() * 5,
        vy: 18 + Math.random() * 26,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  _buildHudOverlays() {
    const host = this.ctx?.hudContainer;
    if (!host) return;
    host.innerHTML = '';

    const tools = document.createElement('div');
    tools.className = 'dk-hud-tools';

    const guideBtn = document.createElement('button');
    guideBtn.type = 'button';
    guideBtn.id = 'ik-btn-guide';
    guideBtn.className = 'dk-btn-guide';
    guideBtn.textContent = '? Panduan';
    guideBtn.addEventListener('click', () => {
      if (this.finished) return;
      this._setTutorialOpen(!this.tutorialOpen);
    });

    const muteBtn = document.createElement('button');
    muteBtn.type = 'button';
    muteBtn.id = 'ik-btn-mute';
    muteBtn.className = 'dk-btn-guide kl-btn-mute';
    muteBtn.textContent = 'Suara: ON';
    muteBtn.addEventListener('click', () => {
      this.localMuted = !this.localMuted;
      muteBtn.textContent = this.localMuted ? 'Suara: OFF' : 'Suara: ON';
      muteBtn.classList.toggle('is-muted', this.localMuted);
    });

    tools.append(guideBtn, muteBtn);

    // Modal panduan awal
    const tutBackdrop = document.createElement('div');
    tutBackdrop.id = 'ik-tutorial-modal';
    tutBackdrop.className = 'dk-tutorial-backdrop';
    tutBackdrop.setAttribute('role', 'dialog');
    tutBackdrop.setAttribute('aria-modal', 'true');
    tutBackdrop.setAttribute('aria-labelledby', 'ik-tut-title');

    const tutCard = document.createElement('div');
    tutCard.className = 'dk-tutorial-card';

    const tutHead = document.createElement('div');
    tutHead.className = 'dk-tut-head';
    const tutTitle = document.createElement('h2');
    tutTitle.id = 'ik-tut-title';
    tutTitle.className = 'dk-tut-title';
    tutTitle.textContent = `Cara Main IKAN MAKAN IKAN (${this.sim.totalRounds} Ronde)`;
    const pauseBadge = document.createElement('span');
    pauseBadge.className = 'dk-tut-pause-badge';
    pauseBadge.textContent = 'Waktu Dijeda Selama Panduan Dibuka';
    tutHead.append(tutTitle, pauseBadge);

    const ctrlRow = document.createElement('div');
    ctrlRow.className = 'dk-tut-controls-row';

    const moveBox = document.createElement('div');
    moveBox.className = 'dk-tut-ctrl-box';
    moveBox.innerHTML = `
      <span class="dk-tut-key-pill is-grab">JOYSTICK + DASH</span>
      <p class="dk-tut-ctrl-desc">Berenang ke segala arah lalu tekan DASH untuk menyergap ikan kecil atau kabur dari bahaya (jeda 2.6 dtk).</p>
    `;

    const eatBox = document.createElement('div');
    eatBox.className = 'dk-tut-ctrl-box';
    eatBox.innerHTML = `
      <span class="dk-tut-key-pill is-action">MAKAN, TUMBUH &amp; SEMBUNYI</span>
      <p class="dk-tut-ctrl-desc">Makan ikan lebih kecil untuk tumbuh! Ikan besar lebih lambat. Ikan kecil (<=28 cm) bisa bersembunyi di rumput laut dari pemangsa &amp; hiu.</p>
    `;
    ctrlRow.append(moveBox, eatBox);

    const itemGrid = document.createElement('div');
    itemGrid.className = 'dk-tut-recipes-grid';
    for (const item of Object.values(IKAN_ITEMS)) {
      const box = document.createElement('div');
      box.className = 'dk-tut-recipe-card';
      box.style.setProperty('--recipe-accent', item.color);
      box.innerHTML = `
        <strong class="dk-tut-recipe-name">${item.label}</strong>
        <p class="dk-tut-ctrl-desc">${item.desc} (Maks. 1 item aktif).</p>
      `;
      itemGrid.appendChild(box);
    }

    const tips = document.createElement('div');
    tips.className = 'dk-tut-tips';
    tips.textContent =
      'Waspada kemunculan Hiu pemangsa berkala! Jika termakan, kamu muncul kembali dalam 3 detik sebagai ikan kecil. Ikan terbesar di akhir ronde menang!';

    const foot = document.createElement('div');
    foot.className = 'dk-tut-foot';
    const note = document.createElement('p');
    note.className = 'dk-tut-foot-note';
    note.textContent = 'Tekan DASH di HP, atau tekan Enter / klik tombol di laptop untuk mulai.';
    const startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.id = 'ik-btn-start';
    startBtn.className = 'btn btn-primary dk-btn-start';
    startBtn.textContent = 'Mulai Bermain!';
    startBtn.addEventListener('click', () => {
      this._setTutorialOpen(false);
    });
    foot.append(note, startBtn);

    tutCard.append(tutHead, ctrlRow, itemGrid, tips, foot);
    tutBackdrop.appendChild(tutCard);

    // Modal hasil antar ronde
    const roundBackdrop = document.createElement('div');
    roundBackdrop.id = 'ik-round-modal';
    roundBackdrop.className = 'll-round-backdrop';
    roundBackdrop.hidden = true;

    const roundCard = document.createElement('div');
    roundCard.className = 'll-round-card';

    const roundKicker = document.createElement('span');
    roundKicker.className = 'badge-tag';
    const roundTitle = document.createElement('h2');
    roundTitle.className = 'll-round-title';
    const roundSub = document.createElement('p');
    roundSub.className = 'll-round-sub';
    const standingsList = document.createElement('ul');
    standingsList.className = 'll-standings-list';
    const roundFoot = document.createElement('div');
    roundFoot.className = 'll-round-foot';
    const nextTimerText = document.createElement('span');
    nextTimerText.className = 'll-next-timer';
    const btnNextRound = document.createElement('button');
    btnNextRound.type = 'button';
    btnNextRound.id = 'ik-btn-next-round';
    btnNextRound.className = 'btn btn-primary';
    btnNextRound.textContent = 'Lanjut Sekarang';
    btnNextRound.addEventListener('click', () => {
      if (this.sim?.phase === 'round_result') {
        this.sim.skipRoundResult();
      }
    });
    const btnFinishNow = document.createElement('button');
    btnFinishNow.type = 'button';
    btnFinishNow.id = 'ik-btn-finish-now';
    btnFinishNow.className = 'btn btn-secondary';
    btnFinishNow.textContent = 'Akhiri Pertandingan';
    btnFinishNow.hidden = true;
    btnFinishNow.addEventListener('click', () => {
      this.sim?.forceFinishMatch();
    });

    roundFoot.append(nextTimerText, btnFinishNow, btnNextRound);
    roundCard.append(roundKicker, roundTitle, roundSub, standingsList, roundFoot);
    roundBackdrop.appendChild(roundCard);

    host.append(tools, tutBackdrop, roundBackdrop);
    this.hudEls = {
      tutBackdrop,
      guideBtn,
      muteBtn,
      roundBackdrop,
      roundKicker,
      roundTitle,
      roundSub,
      standingsList,
      nextTimerText,
      btnNextRound,
      btnFinishNow
    };
  }

  _setTutorialOpen(open) {
    this.tutorialOpen = Boolean(open);
    if (this.tutorialOpen) {
      this.tutorialOpenedAt = performance.now();
    } else if (this.sim) {
      for (const p of this.sim.players) {
        p.input = { x: 0, y: 0, dash: false };
      }
      this.fx?.countdownGo?.();
    }
    if (this.hudEls?.tutBackdrop) {
      this.hudEls.tutBackdrop.hidden = !this.tutorialOpen;
    }
    if (this.hudEls?.guideBtn) {
      this.hudEls.guideBtn.textContent = this.tutorialOpen ? 'Tutup Panduan' : '? Panduan';
    }
  }

  _syncRoundModal() {
    if (!this.hudEls?.roundBackdrop || !this.sim) return;
    const ph = this.sim.phase;
    const show = !this.tutorialOpen && (ph === 'round_result' || ph === 'waiting_reconnect');
    this.hudEls.roundBackdrop.hidden = !show;
    if (!show) return;

    const rs = this.sim.lastRoundSummary;
    const ranked = this.sim.getRankedPlayers();
    const waitMode = ph === 'waiting_reconnect';
    const remSec = Math.max(0, Math.ceil(this.sim.phaseTimer));
    const sig = `${ph}|${this.sim.roundNum}|${remSec}|${ranked.map((p) => `${p.id}:${p.matchScore}:${p.size.toFixed(0)}:${p.connected ? 1 : 0}`).join(',')}`;
    if (this.lastRoundModalSig === sig) return;
    this.lastRoundModalSig = sig;

    if (waitMode) {
      this.hudEls.roundKicker.textContent = `RONDE ${this.sim.roundNum} / ${this.sim.totalRounds} SELESAI`;
      this.hudEls.roundTitle.textContent = 'Menunggu Pemain Terhubung Kembali';
      this.hudEls.roundSub.textContent = 'Minimal 1 pemain terhubung untuk melanjutkan ronde berikutnya, atau akhiri pertandingan.';
      this.hudEls.nextTimerText.textContent = 'Menunggu HP masuk kembali...';
      this.hudEls.btnNextRound.hidden = true;
      this.hudEls.btnFinishNow.hidden = false;
    } else {
      this.hudEls.roundKicker.textContent = `HASIL RONDE ${rs?.roundNum || this.sim.roundNum} / ${this.sim.totalRounds}`;
      this.hudEls.roundTitle.textContent = rs?.winnerName
        ? `${rs.winnerName} Terbesar Ronde Ini (${rs.winnerSize} cm)!`
        : 'Ronde Selesai!';
      this.hudEls.roundSub.textContent = `Lautan: ${rs?.themeName || this.sim.currentTheme.name}`;
      this.hudEls.nextTimerText.textContent =
        this.sim.roundNum >= this.sim.totalRounds
          ? `Menuju hasil akhir dalam ${remSec} dtk...`
          : `Ronde berikutnya dalam ${remSec} dtk...`;
      this.hudEls.btnNextRound.hidden = false;
      this.hudEls.btnNextRound.textContent =
        this.sim.roundNum >= this.sim.totalRounds ? 'Lihat Peringkat Akhir' : 'Lanjut Sekarang';
      this.hudEls.btnFinishNow.hidden = true;
    }

    const rowLookup = new Map((rs?.standings || []).map((s) => [s.id, s]));
    this.hudEls.standingsList.innerHTML = '';
    ranked.forEach((p, idx) => {
      const li = document.createElement('li');
      li.className = 'll-standing-row';
      const st = rowLookup.get(p.id);
      const statusBadge = p.connected ? '' : ' (Offline)';
      const sizeTxt = st ? `${st.size} cm` : `${Math.round(p.size)} cm`;
      const eatenTxt = st ? `${st.roundFishEaten} ikan` : `${p.roundFishEaten} ikan`;
      const gainedTxt = st ? `+${st.roundGained}` : '+0';
      li.innerHTML = `
        <span class="ll-st-rank">#${idx + 1}</span>
        <span class="ll-st-dot" style="background:${p.color};"></span>
        <span class="ll-st-name"></span>
        <strong class="ll-st-pts">${p.matchScore} pts (${sizeTxt} | ${eatenTxt} | ${gainedTxt})</strong>
      `;
      li.querySelector('.ll-st-name').textContent = `${p.name}${statusBadge}`;
      this.hudEls.standingsList.appendChild(li);
    });
  }

  bindEvents() {
    this.boundResize = () => this.resizeCanvas();
    window.addEventListener('resize', this.boundResize);

    const setKey = (code, pressed) => {
      if (code === 'KeyW' || code === 'ArrowUp') this.keys.up = pressed;
      else if (code === 'KeyS' || code === 'ArrowDown') this.keys.down = pressed;
      else if (code === 'KeyA' || code === 'ArrowLeft') this.keys.left = pressed;
      else if (code === 'KeyD' || code === 'ArrowRight') this.keys.right = pressed;
      else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') this.keys.dash = pressed;
    };

    this.boundKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (this.tutorialOpen && !this.paused && (e.code === 'Enter' || e.code === 'Space')) {
        if (performance.now() - this.tutorialOpenedAt >= 250) {
          this._setTutorialOpen(false);
        }
        return;
      }
      setKey(e.code, true);
    };
    this.boundKeyUp = (e) => setKey(e.code, false);

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
  }

  resizeCanvas() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width || window.innerWidth));
    const h = Math.max(240, Math.floor(rect.height || window.innerHeight));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = w;
    this.viewH = h;
    this.canvas.width = Math.floor(w * this.dpr);
    this.canvas.height = Math.floor(h * this.dpr);
  }

  start() {
    this.running = true;
    this.paused = false;
    this._setTutorialOpen(true);
  }

  pause() {
    this.paused = true;
  }

  resume() {
    this.paused = false;
  }

  onPlayersSync(players) {
    if (!this.sim) return;
    this.sim.syncPlayers(players);
    this._syncRoundModal();
  }

  onInput(playerId, input) {
    if (!this.sim || !this.running || this.paused) return;
    this.phoneControlledIds.add(playerId);
    if (this.tutorialOpen) {
      const graceMs = (IKAN_CONFIG.match.tutorialDismissGraceSec ?? 0.6) * 1000;
      if (input?.dash && performance.now() - this.tutorialOpenedAt >= graceMs) {
        this._setTutorialOpen(false);
      }
      return;
    }
    this.sim.setPlayerInput(playerId, input);
  }

  _applyKeyboardFallback() {
    const p0 = this.sim?.players?.[0];
    if (!p0 || !p0.connected) return;
    const kx = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    const ky = (this.keys.down ? 1 : 0) - (this.keys.up ? 1 : 0);
    const anyKey = kx !== 0 || ky !== 0 || this.keys.dash;
    if (!anyKey && this.phoneControlledIds.has(p0.id)) return;
    if (anyKey) this.phoneControlledIds.delete(p0.id);
    if (!this.phoneControlledIds.has(p0.id)) {
      this.sim.setPlayerInput(p0.id, { x: kx, y: ky, dash: this.keys.dash });
    }
  }

  _spawnSpark(x, y, color, text = '') {
    if (this.sparks.length >= MAX_SPARKS) {
      this.sparks.shift();
    }
    this.sparks.push({ x, y, color, text, life: 0.9, maxLife: 0.9 });
  }

  _handleSimEvents(events) {
    if (!events || events.length === 0) return;
    const sendHaptic = this.ctx?.net?.sendHaptic;

    for (const ev of events) {
      if (ev.type === 'eat_npc') {
        this.fx?.eat?.();
        this._spawnSpark(ev.x, ev.y - 10, '#FFF8E8', ev.tier === 'medium' ? '+3.8cm' : '+2.2cm');
        sendHaptic?.(ev.playerId, 'dash');
      } else if (ev.type === 'player_eaten') {
        this.fx?.eatPlayer?.();
        if (!ev.byShark) {
          this._spawnSpark(ev.x, ev.y - 14, '#F4B41A', `${ev.predatorName} MAKAN!`);
        } else {
          this._spawnSpark(ev.x, ev.y - 14, '#EF4444', 'DIMAKAN HIU!');
        }
        sendHaptic?.(ev.preyId, 'die');
        if (ev.predatorId && ev.predatorId !== 'shark') {
          sendHaptic?.(ev.predatorId, 'powerup');
        }
      } else if (ev.type === 'dash') {
        this.fx?.dash?.();
      } else if (ev.type === 'item_pickup') {
        this.fx?.pickup?.();
        const info = IKAN_ITEMS[ev.itemType];
        this._spawnSpark(ev.x, ev.y - 12, info?.color || '#F4B41A', info?.shortLabel || 'ITEM');
        sendHaptic?.(ev.playerId, 'powerup');
      } else if (ev.type === 'shield_block') {
        this.fx?.shieldBlock?.();
        this._spawnSpark(ev.x, ev.y - 14, '#38BDF8', 'TERLINDUNGI!');
        sendHaptic?.(ev.protectorId, 'collision');
      } else if (ev.type === 'shark_warn') {
        this.fx?.sharkWarn?.();
      } else if (ev.type === 'countdown_tick') {
        this.fx?.countdownTick?.();
      } else if (ev.type === 'countdown_go') {
        this.fx?.countdownGo?.();
      } else if (ev.type === 'round_end') {
        this.fx?.roundEnd?.();
        if (ev.winnerId) sendHaptic?.(ev.winnerId, 'win');
      }
    }
  }

  _pushControllerStates(force = false) {
    if (!this.sim || !this.ctx?.net?.sendState) return;
    const statesToSend = {};
    let hasAny = false;
    for (const p of this.sim.players) {
      const st = this.sim.getControllerState(p.id);
      if (!st) continue;
      const sig = `${st.roundNum}|${st.timeLeftSec}|${st.sizeCm}|${st.fishEaten}|${st.matchScore}|${st.status}|${st.respawnSec}|${st.hiddenInWeed ? 1 : 0}|${Math.round(st.dashReadyRatio * 10)}|${st.activeItemType || ''}|${st.activeItemSec}|${st.sharkAlert ? 1 : 0}|${st.phase}`;
      if (!force && this.lastSentStateSig.get(p.id) === sig) continue;
      this.lastSentStateSig.set(p.id, sig);
      statesToSend[p.id] = st;
      hasAny = true;
    }
    if (hasAny) {
      this.ctx.net.sendState(statesToSend);
    }
  }

  update(dt) {
    if (!this.running || this.paused || this.finished || this.destroyed || !this.sim) return;
    if (this.tutorialOpen) return;

    this._applyKeyboardFallback();
    this.sim.step(dt);
    this._handleSimEvents(this.sim.drainEvents());
    this._syncRoundModal();

    const w = IKAN_CONFIG.world.oceanW;
    const h = IKAN_CONFIG.world.oceanH;
    for (const b of this.bubbles) {
      b.y -= b.vy * dt;
      if (b.y < -12) {
        b.y = h + 10;
        b.x = 20 + Math.random() * (w - 40);
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i -= 1) {
      const sp = this.sparks[i];
      sp.life -= dt;
      sp.y -= 26 * dt;
      if (sp.life <= 0) this.sparks.splice(i, 1);
    }

    this.stateSyncAccum += dt;
    if (this.stateSyncAccum >= IKAN_CONFIG.player.stateSyncIntervalSec) {
      this.stateSyncAccum = 0;
      this._pushControllerStates(false);
    }

    if (this.sim.phase === 'finished' && !this.finished) {
      this.finished = true;
      this._pushControllerStates(true);
      this.ctx.finish({
        ...this.sim.getMatchSummary()
      });
    }
  }

  render(now) {
    if (!this.g || !this.sim) return;
    const g = this.g;
    const pal = IKAN_CONFIG.palette;

    g.save();
    g.scale(this.dpr, this.dpr);
    g.fillStyle = pal.bgOuter;
    g.fillRect(0, 0, this.viewW, this.viewH);

    const scale = Math.min(this.viewW / VIRTUAL_W, this.viewH / VIRTUAL_H);
    const ox = (this.viewW - VIRTUAL_W * scale) * 0.5;
    const oy = (this.viewH - VIRTUAL_H * scale) * 0.5;

    g.translate(ox, oy);
    g.scale(scale, scale);

    this._renderOceanArena(g, now);
    this._renderSideScoreboard(g);
    this._renderCountdownBanner(g);

    g.restore();
  }

  _renderOceanArena(g, now) {
    const wCfg = IKAN_CONFIG.world;
    const theme = this.sim.currentTheme;
    const ox = wCfg.oceanX;
    const oy = wCfg.oceanY;
    const ow = wCfg.oceanW;
    const oh = wCfg.oceanH;

    g.save();
    g.translate(ox, oy);

    g.beginPath();
    g.rect(0, 0, ow, oh);
    g.clip();

    // Latar gradasi air laut sesuai tema
    const grad = g.createLinearGradient(0, 0, 0, oh);
    grad.addColorStop(0, theme.waterTop);
    grad.addColorStop(0.55, theme.waterMid);
    grad.addColorStop(1, theme.waterBot);
    g.fillStyle = grad;
    g.fillRect(0, 0, ow, oh);

    if (theme.sunShafts) {
      g.fillStyle = 'rgba(255, 255, 255, 0.08)';
      for (let i = 0; i < 5; i += 1) {
        const bx = ow * (0.07 + i * 0.2);
        g.beginPath();
        g.moveTo(bx, 0);
        g.lineTo(bx + 90, 0);
        g.lineTo(bx + 190, oh);
        g.lineTo(bx + 40, oh);
        g.closePath();
        g.fill();
      }
    }

    // Dasar laut berpasir sederhana
    g.fillStyle = theme.sandColor;
    g.fillRect(0, oh - 24, ow, 24);
    g.fillStyle = 'rgba(15, 23, 42, 0.14)';
    g.fillRect(0, oh - 24, ow, 4);

    // Gelembung naik ringan
    g.fillStyle = 'rgba(255, 255, 255, 0.26)';
    g.strokeStyle = 'rgba(255, 255, 255, 0.48)';
    g.lineWidth = 1.2;
    for (const b of this.bubbles) {
      const bx = b.x + Math.sin(now * 0.002 + b.phase) * 5;
      g.beginPath();
      g.arc(bx, b.y, b.r, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }

    // Batu karang rintangan
    this._renderRocks(g, theme);

    // Item kekuatan acak
    this._renderItems(g, now);

    // Ikan NPC kecil dan sedang
    for (const npc of this.sim.npcs) {
      this._drawFish(g, {
        x: npc.x,
        y: npc.y,
        facingX: npc.vx,
        facingY: npc.vy,
        size: npc.size,
        color: npc.color,
        tailPhase: now * 0.012 + npc.uid,
        isMedium: npc.tier === 'medium'
      });
    }

    // Ikan pemain (yang kecil dan sembunyi terlukis sebelum rumput laut)
    for (const p of this.sim.players) {
      if (!p.connected || !p.inRound || p.status !== 'alive') continue;
      this._renderPlayerFish(g, p, now);
    }

    // Rumpun rumput laut (tempat sembunyi ikan kecil, diletakkan di lapisan depan ikan)
    this._renderSeaweeds(g, theme, now);

    // Hiu pemangsa
    this._renderShark(g, ow, now);

    // Label nama pemain di atas rumput laut supaya tetap mudah dibaca
    for (const p of this.sim.players) {
      if (!p.connected || !p.inRound || p.status !== 'alive') continue;
      this._renderPlayerTag(g, p, ow, oh);
    }

    this._renderSparks(g);

    g.restore();

    // Bingkai tepi lautan yang memantulkan ikan
    g.strokeStyle = '#081520';
    g.lineWidth = 4;
    g.strokeRect(ox - 1, oy - 1, ow + 2, oh + 2);
  }

  _renderRocks(g, theme) {
    for (const rk of theme.rocks || []) {
      g.save();
      g.translate(rk.x, rk.y);

      g.fillStyle = theme.rockColor;
      g.strokeStyle = '#1C2730';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(0, 0, rk.r, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      g.fillStyle = theme.rockHighlight;
      g.beginPath();
      g.arc(-rk.r * 0.22, -rk.r * 0.24, rk.r * 0.48, 0, Math.PI * 2);
      g.fill();

      g.restore();
    }
  }

  _renderSeaweeds(g, theme, now) {
    for (const wd of theme.seaweeds || []) {
      g.save();
      g.translate(wd.x, wd.y);

      // Zona indikasi samar area persembunyian ikan kecil
      g.fillStyle = 'rgba(34, 197, 94, 0.14)';
      g.beginPath();
      g.arc(0, 0, wd.r, 0, Math.PI * 2);
      g.fill();

      const blades = [-0.55, -0.22, 0.12, 0.48];
      blades.forEach((off, idx) => {
        const sway = Math.sin(now * 0.003 + idx * 1.1 + wd.x) * 7;
        const bx = off * wd.r;
        const h = wd.r * (1.28 - Math.abs(off) * 0.35);
        g.fillStyle = idx % 2 === 0 ? theme.weedColor : theme.weedLight;
        g.strokeStyle = '#0F172A';
        g.lineWidth = 1.8;
        g.globalAlpha = 0.78;
        g.beginPath();
        g.moveTo(bx - 7, wd.r * 0.55);
        g.quadraticCurveTo(bx - 9 + sway * 0.5, 0, bx + sway, -h * 0.52);
        g.quadraticCurveTo(bx + 9 + sway * 0.5, 0, bx + 7, wd.r * 0.55);
        g.closePath();
        g.fill();
        g.stroke();
      });

      g.restore();
    }
  }

  _renderItems(g, now) {
    for (const it of this.sim.items) {
      const info = IKAN_ITEMS[it.type] || IKAN_ITEMS.shield;
      const bob = Math.sin(now * 0.005 + it.uid) * 3.5;
      g.save();
      g.translate(it.x, it.y + bob);

      g.fillStyle = info.color;
      g.strokeStyle = '#FFF8E8';
      g.lineWidth = 2.8;
      g.beginPath();
      g.arc(0, 0, 18, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      g.fillStyle = '#0F172A';
      g.strokeStyle = '#0F172A';
      g.lineWidth = 2.4;
      if (it.type === 'shield') {
        g.beginPath();
        g.arc(0, 0, 9, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = '#FFF8E8';
        g.beginPath();
        g.arc(-3, -3, 3, 0, Math.PI * 2);
        g.fill();
      } else if (it.type === 'speed') {
        g.fillStyle = '#FFF8E8';
        g.beginPath();
        g.moveTo(2.5, -11);
        g.lineTo(-6, 1.5);
        g.lineTo(1, 1.5);
        g.lineTo(-2.5, 11);
        g.lineTo(7, -1.5);
        g.lineTo(0, -1.5);
        g.closePath();
        g.fill();
      } else {
        g.strokeStyle = '#FFF8E8';
        g.lineWidth = 3.6;
        g.beginPath();
        g.arc(0, 1, 8, Math.PI, 0, false);
        g.moveTo(-8, 1);
        g.lineTo(-8, 7.5);
        g.moveTo(8, 1);
        g.lineTo(8, 7.5);
        g.stroke();
      }

      g.restore();
    }
  }

  _drawFish(g, opts) {
    const {
      x,
      y,
      facingX = 1,
      facingY = 0,
      size = 18,
      color = '#FBBF24',
      tailPhase = 0,
      isMedium = false,
      alpha = 1
    } = opts;

    const dirX = facingX === 0 && facingY === 0 ? 1 : facingX;
    const angle = Math.atan2(facingY, dirX);
    const flipY = dirX < 0 ? -1 : 1;
    const wag = Math.sin(tailPhase) * (size * 0.22);

    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.scale(1, flipY);
    g.globalAlpha = alpha;

    const rx = size * 1.12;
    const ry = size * 0.72;

    // Sirip punggung atas
    g.fillStyle = color;
    g.strokeStyle = '#1C2730';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-rx * 0.15, -ry * 0.75);
    g.lineTo(-rx * 0.45, -ry * 1.28);
    g.lineTo(rx * 0.25, -ry * 0.78);
    g.closePath();
    g.fill();
    g.stroke();

    // Ekor segitiga bergoyang
    g.beginPath();
    g.moveTo(-rx * 0.85, 0);
    g.lineTo(-rx * 1.5, -ry * 0.72 + wag);
    g.lineTo(-rx * 1.5, ry * 0.72 + wag);
    g.closePath();
    g.fill();
    g.stroke();

    // Badan oval datar
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    // Garis belang opsional pada ikan NPC sedang agar ukuran & kelasnya jelas
    if (isMedium) {
      g.strokeStyle = 'rgba(28, 39, 48, 0.35)';
      g.lineWidth = 2.6;
      g.beginPath();
      g.moveTo(-rx * 0.15, -ry * 0.72);
      g.lineTo(-rx * 0.25, ry * 0.72);
      g.moveTo(rx * 0.12, -ry * 0.78);
      g.lineTo(rx * 0.02, ry * 0.78);
      g.stroke();
    }

    // Mata bulat jelas
    const eyeX = rx * 0.48;
    const eyeY = -ry * 0.22;
    const eyeR = Math.max(3, size * 0.22);
    g.fillStyle = '#FFFFFF';
    g.beginPath();
    g.arc(eyeX, eyeY, eyeR, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#1C2730';
    g.lineWidth = 1.4;
    g.stroke();

    g.fillStyle = '#0F172A';
    g.beginPath();
    g.arc(eyeX + eyeR * 0.25, eyeY, eyeR * 0.5, 0, Math.PI * 2);
    g.fill();

    g.restore();
  }

  _renderPlayerFish(g, p, now) {
    const speedMag = Math.hypot(p.vx, p.vy);
    const tailFreq = p.dashTimer > 0 ? 0.028 : 0.012 + speedMag * 0.00004;

    if (p.activeItem?.type === 'magnet') {
      g.save();
      g.strokeStyle = 'rgba(236, 72, 153, 0.42)';
      g.lineWidth = 2.2;
      g.setLineDash([7, 5]);
      g.beginPath();
      g.arc(p.x, p.y, IKAN_CONFIG.items.magnetRadius, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }

    if (p.dashTimer > 0 || p.activeItem?.type === 'speed') {
      g.save();
      g.strokeStyle = p.dashTimer > 0 ? '#FFF8E8' : '#F59E0B';
      g.lineWidth = 2.6;
      g.lineCap = 'round';
      const bx = -p.facingX;
      const by = -p.facingY;
      for (const s of [-0.45, 0.45]) {
        const px = -by * p.size * s;
        const py = bx * p.size * s;
        g.beginPath();
        g.moveTo(p.x + bx * (p.size * 1.1) + px, p.y + by * (p.size * 1.1) + py);
        g.lineTo(p.x + bx * (p.size * 1.85) + px, p.y + by * (p.size * 1.85) + py);
        g.stroke();
      }
      g.restore();
    }

    const alpha = p.hiddenInWeed
      ? 0.44
      : p.spawnInvulnTimer > 0 && Math.floor(now * 0.018) % 2 === 0
        ? 0.6
        : 1;

    this._drawFish(g, {
      x: p.x,
      y: p.y,
      facingX: p.facingX,
      facingY: p.facingY,
      size: p.size,
      color: p.color,
      tailPhase: now * tailFreq + p.slot * 1.7,
      alpha
    });

    if (p.activeItem?.type === 'shield') {
      g.save();
      g.strokeStyle = '#38BDF8';
      g.fillStyle = 'rgba(56, 189, 248, 0.22)';
      g.lineWidth = 2.8;
      g.beginPath();
      g.arc(p.x, p.y, p.size * 1.32 + 4, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.restore();
    }
  }

  _renderPlayerTag(g, p, ow = IKAN_CONFIG.world.oceanW, oh = IKAN_CONFIG.world.oceanH) {
    const text = p.hiddenInWeed
      ? `${p.name} (${Math.round(p.size)}cm) [SEMBUNYI]`
      : `${p.name} (${Math.round(p.size)}cm)`;

    g.save();
    g.font = '800 14px sans-serif';
    const tw = g.measureText(text).width + 14;
    const tagX = Math.max(4 + tw * 0.5, Math.min(ow - 4 - tw * 0.5, p.x));
    const tagY = Math.max(16, Math.min(oh - 16, p.y - p.size * 0.9 - 16));
    roundRectPath(g, tagX - tw * 0.5, tagY - 11, tw, 22, 6);
    g.fillStyle = p.hiddenInWeed ? 'rgba(20, 83, 45, 0.9)' : 'rgba(15, 23, 42, 0.88)';
    g.fill();
    g.fillStyle = '#FFF8E8';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, tagX, tagY);
    g.restore();
  }

  _renderShark(g, ow, now) {
    const sh = this.sim.shark;
    if (!sh) return;

    if (sh.state === 'warning') {
      const blink = Math.floor(now * 0.015) % 2 === 0;
      const wx = sh.entrySide === 'left' ? 114 : ow - 114;
      g.save();
      roundRectPath(g, wx - 98, sh.warnY - 22, 196, 44, 10);
      g.fillStyle = blink ? '#DC2626' : '#991B1B';
      g.fill();
      g.strokeStyle = '#FFF8E8';
      g.lineWidth = 2.8;
      g.stroke();
      g.fillStyle = '#FFF8E8';
      g.font = '800 16px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(sh.entrySide === 'left' ? '! AWAS HIU ->' : '<- AWAS HIU !', wx, sh.warnY);
      g.restore();
      return;
    }

    const angle = Math.atan2(sh.vy, sh.vx);
    const flipY = sh.vx < 0 ? -1 : 1;
    const wag = Math.sin(now * 0.015) * 14;
    const rx = sh.size * 1.25;
    const ry = sh.size * 0.52;

    g.save();
    g.translate(sh.x, sh.y);
    g.rotate(angle);
    g.scale(1, flipY);

    // Sirip punggung tinggi khas hiu
    g.fillStyle = '#334155';
    g.strokeStyle = '#0F172A';
    g.lineWidth = 2.8;
    g.beginPath();
    g.moveTo(-rx * 0.12, -ry * 0.72);
    g.lineTo(-rx * 0.34, -ry * 1.95);
    g.lineTo(rx * 0.2, -ry * 0.8);
    g.closePath();
    g.fill();
    g.stroke();

    // Ekor hiu bercabang
    g.beginPath();
    g.moveTo(-rx * 0.85, 0);
    g.lineTo(-rx * 1.48, -ry * 1.1 + wag);
    g.lineTo(-rx * 1.25, wag * 0.5);
    g.lineTo(-rx * 1.45, ry * 0.9 + wag);
    g.closePath();
    g.fill();
    g.stroke();

    // Badan hiu abu gelap + perut terang
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    g.fillStyle = '#E2E8F0';
    g.beginPath();
    g.ellipse(rx * 0.05, ry * 0.36, rx * 0.78, ry * 0.46, 0, 0, Math.PI);
    g.fill();

    // Gigi tajam di mulut
    g.fillStyle = '#FFFFFF';
    g.beginPath();
    g.moveTo(rx * 0.42, ry * 0.25);
    g.lineTo(rx * 0.52, ry * 0.48);
    g.lineTo(rx * 0.62, ry * 0.25);
    g.lineTo(rx * 0.72, ry * 0.46);
    g.lineTo(rx * 0.82, ry * 0.22);
    g.closePath();
    g.fill();

    // Mata hiu merah tajam
    g.fillStyle = '#EF4444';
    g.beginPath();
    g.arc(rx * 0.55, -ry * 0.22, 6, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#0F172A';
    g.lineWidth = 1.6;
    g.stroke();

    g.restore();
  }

  _renderSparks(g) {
    for (const sp of this.sparks) {
      if (!sp.text) continue;
      const alpha = Math.max(0, Math.min(1, sp.life / sp.maxLife));
      g.save();
      g.globalAlpha = alpha;
      g.font = '800 16px sans-serif';
      g.textAlign = 'center';
      g.strokeStyle = '#0F172A';
      g.lineWidth = 3.5;
      g.strokeText(sp.text, sp.x, sp.y);
      g.fillStyle = sp.color;
      g.fillText(sp.text, sp.x, sp.y);
      g.restore();
    }
  }

  _renderSideScoreboard(g) {
    const wCfg = IKAN_CONFIG.world;
    const pal = IKAN_CONFIG.palette;
    const x = wCfg.sidePanelX;
    const y = wCfg.oceanY;
    const w = wCfg.sidePanelW;
    const h = wCfg.sidePanelH || wCfg.oceanH;

    g.save();
    roundRectPath(g, x, y, w, h, 16);
    g.fillStyle = pal.panelBg;
    g.fill();
    g.strokeStyle = '#294860';
    g.lineWidth = 3;
    g.stroke();

    // Header ronde dan tema lautan
    g.fillStyle = '#38BDF8';
    g.font = '800 15px sans-serif';
    g.textAlign = 'left';
    g.fillText(`RONDE ${this.sim.roundNum} / ${this.sim.totalRounds}`, x + 16, y + 30);

    g.fillStyle = pal.cream;
    g.font = '800 21px sans-serif';
    g.fillText(this.sim.currentTheme.name, x + 16, y + 56, w - 32);

    // Timer sisa ronde
    const tLeft = this.sim.roundTimeLeft;
    roundRectPath(g, x + 16, y + 74, w - 32, 76, 12);
    g.fillStyle = tLeft <= 12 ? '#4C1D24' : pal.panelCard;
    g.fill();
    g.strokeStyle = tLeft <= 12 ? pal.dangerRed : '#2D526B';
    g.lineWidth = 2;
    g.stroke();

    g.fillStyle = '#CBD5E1';
    g.font = '700 13px sans-serif';
    g.fillText('SISA WAKTU RONDE', x + 28, y + 98);

    g.fillStyle = tLeft <= 12 ? '#FCA5A5' : pal.gold;
    g.font = '800 36px sans-serif';
    g.fillText(formatClock(tLeft), x + 28, y + 136);

    // Status Hiu
    const sharkActive = Boolean(this.sim.shark);
    roundRectPath(g, x + 16, y + 162, w - 32, 46, 10);
    g.fillStyle = sharkActive ? '#5E1824' : '#112A3B';
    g.fill();
    g.strokeStyle = sharkActive ? pal.dangerRed : '#294860';
    g.lineWidth = 2;
    g.stroke();

    g.fillStyle = sharkActive ? '#FECDD3' : '#93C5FD';
    g.font = '800 14px sans-serif';
    g.fillText(
      sharkActive ? 'AWAS! HIU SEDANG BERPATROLI' : 'Makan yg kecil, hindari yg besar',
      x + 26,
      y + 190,
      w - 50
    );

    // Daftar ukuran ikan langsung per pemain
    g.fillStyle = '#94A3B8';
    g.font = '800 13px sans-serif';
    g.fillText('UKURAN IKAN & SKOR LANGSUNG', x + 16, y + 234);

    const ordered = this.sim.getSizeOrderedPlayers();
    let py = y + 246;
    const cardH = 108;
    const cardGap = 11;
    const maxS = IKAN_CONFIG.player.maxSize;
    const minS = IKAN_CONFIG.player.minSize;

    ordered.forEach((p, idx) => {
      const isRespawn = p.status === 'respawning';
      const isOut = !p.connected || !p.inRound || p.status === 'out';

      roundRectPath(g, x + 16, py, w - 32, cardH, 12);
      g.fillStyle = idx === 0 && !isOut ? '#183C52' : pal.panelCard;
      g.fill();
      g.strokeStyle = idx === 0 && !isOut ? pal.gold : '#294860';
      g.lineWidth = idx === 0 && !isOut ? 2.4 : 1.6;
      g.stroke();

      g.fillStyle = '#94A3B8';
      g.font = '800 15px sans-serif';
      g.textAlign = 'left';
      g.fillText(`#${idx + 1}`, x + 26, py + 28);

      g.fillStyle = p.color;
      g.beginPath();
      g.arc(x + 60, py + 23, 8, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#0F172A';
      g.lineWidth = 1.6;
      g.stroke();

      g.fillStyle = pal.cream;
      g.font = '800 16px sans-serif';
      g.fillText(p.name, x + 76, py + 28, 102);

      // Ukuran cm besar di kanan
      g.fillStyle = isOut ? '#94A3B8' : pal.gold;
      g.font = '800 20px sans-serif';
      g.textAlign = 'right';
      g.fillText(`${Math.round(p.size)} cm`, x + w - 26, py + 29);

      // Bar progres ukuran menuju batas maksimum
      const barW = w - 52;
      const barRatio = Math.max(0.05, Math.min(1, (p.size - minS) / Math.max(1, maxS - minS)));
      g.fillStyle = '#0B1722';
      g.fillRect(x + 26, py + 44, barW, 10);
      g.fillStyle = isOut ? '#64748B' : p.color;
      g.fillRect(x + 26, py + 44, barW * barRatio, 10);

      // Skor & item / status sembunyi
      g.textAlign = 'left';
      g.fillStyle = '#CBD5E1';
      g.font = '700 13px sans-serif';
      g.fillText(`${p.matchScore} pts | Makan ${p.roundFishEaten}`, x + 26, py + 79);

      g.textAlign = 'right';
      if (isOut) {
        g.fillStyle = '#94A3B8';
        g.fillText('OFFLINE', x + w - 26, py + 79);
      } else if (isRespawn) {
        g.fillStyle = '#FCA5A5';
        g.fillText(`RESPAWN ${Math.ceil(p.respawnTimer)}s`, x + w - 26, py + 79);
      } else if (p.activeItem) {
        const itInfo = IKAN_ITEMS[p.activeItem.type];
        g.fillStyle = itInfo?.color || pal.gold;
        g.fillText(`${itInfo?.shortLabel || 'ITEM'} ${Math.ceil(p.activeItem.remaining)}s`, x + w - 26, py + 79);
      } else if (p.hiddenInWeed) {
        g.fillStyle = '#4ADE80';
        g.fillText('SEMBUNYI', x + w - 26, py + 79);
      }

      py += cardH + cardGap;
    });

    // Legenda ringkas item di bawah panel
    const legY = y + h - 112;
    roundRectPath(g, x + 16, legY, w - 32, 96, 12);
    g.fillStyle = '#0A1724';
    g.fill();
    g.strokeStyle = '#213D52';
    g.lineWidth = 1.6;
    g.stroke();

    g.textAlign = 'left';
    g.fillStyle = '#94A3B8';
    g.font = '800 12px sans-serif';
    g.fillText('ITEM LAUTAN (MAKS. 1 AKTIF)', x + 26, legY + 23);

    const legend = Object.values(IKAN_ITEMS);
    legend.forEach((it, idx) => {
      const lx = x + 26 + (idx % 2) * 122;
      const ly = legY + 49 + Math.floor(idx / 2) * 26;
      g.fillStyle = it.color;
      g.beginPath();
      g.arc(lx + 5, ly, 5.5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = pal.cream;
      g.font = '700 13px sans-serif';
      g.fillText(it.shortLabel, lx + 16, ly + 4.5);
    });

    g.restore();
  }

  _renderCountdownBanner(g) {
    if (this.sim.phase !== 'countdown') return;
    const val = Math.max(1, Math.ceil(this.sim.phaseTimer));
    const cx = IKAN_CONFIG.world.oceanX + IKAN_CONFIG.world.oceanW * 0.5;
    const pal = IKAN_CONFIG.palette;

    g.save();
    roundRectPath(g, cx - 240, 120, 480, 112, 18);
    g.fillStyle = 'rgba(12, 30, 44, 0.94)';
    g.fill();
    g.strokeStyle = pal.gold;
    g.lineWidth = 3.5;
    g.stroke();

    g.fillStyle = pal.cream;
    g.font = '800 19px sans-serif';
    g.textAlign = 'center';
    g.fillText(`RONDE ${this.sim.roundNum} - ${this.sim.currentTheme.name.toUpperCase()}`, cx, 158);

    g.fillStyle = pal.gold;
    g.font = '800 38px sans-serif';
    g.fillText(`MULAI DALAM ${val}`, cx, 204);
    g.restore();
  }

  destroy() {
    this.destroyed = true;
    this.running = false;
    this.paused = false;

    if (this.boundKeyDown) {
      window.removeEventListener('keydown', this.boundKeyDown);
      this.boundKeyDown = null;
    }
    if (this.boundKeyUp) {
      window.removeEventListener('keyup', this.boundKeyUp);
      this.boundKeyUp = null;
    }
    if (this.boundResize) {
      window.removeEventListener('resize', this.boundResize);
      this.boundResize = null;
    }

    if (this.ctx?.hudContainer) {
      this.ctx.hudContainer.innerHTML = '';
    }

    this.hudEls = null;
    this.tutorialOpen = false;
    this.lastRoundModalSig = '';
    this.sim = null;
    this.bubbles = [];
    this.sparks = [];
    this.lastSentStateSig.clear();
    this.phoneControlledIds.clear();
    this.fx = null;
    this.ctx = null;
    this.canvas = null;
    this.g = null;
  }
}

export default new IkanMakanGame();
