import { LABIRIN_CONFIG, LABIRIN_ITEMS } from './labirin-config.js';
import { LabirinSimulation } from './labirin-sim.js';

const VIRTUAL_W = LABIRIN_CONFIG.world.width;
const VIRTUAL_H = LABIRIN_CONFIG.world.height;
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
  function tone(freqStart, freqEnd, dur, type = 'triangle', gainPeak = 0.13, delay = 0) {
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
      // Abaikan error WebAudio jika konteks audio belum aktif.
    }
  }

  return {
    sprint: () => tone(360, 620, 0.08, 'triangle', 0.1),
    caught: () => {
      tone(220, 440, 0.09, 'sawtooth', 0.14);
      tone(520, 260, 0.18, 'square', 0.12, 0.08);
    },
    thaw: () => tone(520, 760, 0.1, 'sine', 0.09),
    pickup: () => {
      tone(520, 740, 0.08, 'triangle', 0.12);
      tone(740, 960, 0.1, 'triangle', 0.11, 0.07);
    },
    shieldBlock: () => tone(680, 420, 0.12, 'square', 0.11),
    glueStep: () => tone(190, 110, 0.11, 'sine', 0.1),
    door: () => tone(420, 600, 0.06, 'sine', 0.06),
    countdownTick: () => tone(440, 440, 0.08, 'triangle', 0.1),
    countdownGo: () => tone(660, 880, 0.14, 'triangle', 0.14),
    roundEnd: () => {
      tone(523, 523, 0.11, 'triangle', 0.13);
      tone(659, 659, 0.11, 'triangle', 0.13, 0.1);
      tone(784, 960, 0.2, 'triangle', 0.14, 0.2);
    }
  };
}

class KejarLabirinGame {
  constructor() {
    this.id = 'kejar-labirin';
    this.name = 'KEJAR LABIRIN';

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
    this.sparks = [];
    this.hudEls = null;
    this.lastRoundModalSig = '';

    this.keys = {
      up: false,
      down: false,
      left: false,
      right: false,
      sprint: false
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

    const mapSelection = ctx.config?.mapId || 'random';
    this.sim = new LabirinSimulation(mapSelection, ctx.players, LABIRIN_CONFIG);
    this.fx = createAudioFx(ctx.audio, () => this.localMuted);

    this._buildHudOverlays();
    this.resizeCanvas();
    this.bindEvents();
    this._pushControllerStates(true);
  }

  _buildHudOverlays() {
    const host = this.ctx?.hudContainer;
    if (!host) return;
    host.innerHTML = '';

    const tools = document.createElement('div');
    tools.className = 'dk-hud-tools';

    const guideBtn = document.createElement('button');
    guideBtn.type = 'button';
    guideBtn.id = 'kl-btn-guide';
    guideBtn.className = 'dk-btn-guide';
    guideBtn.textContent = '? Panduan';
    guideBtn.addEventListener('click', () => {
      if (this.finished) return;
      this._setTutorialOpen(!this.tutorialOpen);
    });

    const muteBtn = document.createElement('button');
    muteBtn.type = 'button';
    muteBtn.id = 'kl-btn-mute';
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
    tutBackdrop.id = 'kl-tutorial-modal';
    tutBackdrop.className = 'dk-tutorial-backdrop';
    tutBackdrop.setAttribute('role', 'dialog');
    tutBackdrop.setAttribute('aria-modal', 'true');
    tutBackdrop.setAttribute('aria-labelledby', 'kl-tut-title');

    const tutCard = document.createElement('div');
    tutCard.className = 'dk-tutorial-card kl-tut-card';

    const tutHead = document.createElement('div');
    tutHead.className = 'dk-tut-head';
    const tutTitle = document.createElement('h2');
    tutTitle.id = 'kl-tut-title';
    tutTitle.className = 'dk-tut-title';
    tutTitle.textContent = `Cara Main KEJAR LABIRIN (${this.sim.totalRounds} Ronde)`;
    const pauseBadge = document.createElement('span');
    pauseBadge.className = 'dk-tut-pause-badge';
    pauseBadge.textContent = 'Waktu Dijeda Selama Panduan Dibuka';
    tutHead.append(tutTitle, pauseBadge);

    const ctrlRow = document.createElement('div');
    ctrlRow.className = 'dk-tut-controls-row';

    const moveBox = document.createElement('div');
    moveBox.className = 'dk-tut-ctrl-box';
    moveBox.innerHTML = `
      <span class="dk-tut-key-pill is-grab">JOYSTICK + SPRINT</span>
      <p class="dk-tut-ctrl-desc">Pelarian bisa menahan SPRINT memakai stamina untuk menghindari pengejar. Pengejar sedikit lebih cepat saat lari biasa.</p>
    `;

    const tagBox = document.createElement('div');
    tagBox.className = 'dk-tut-ctrl-box';
    tagBox.innerHTML = `
      <span class="dk-tut-key-pill is-action">TANGKAP &amp; BEKU 3 DETIK</span>
      <p class="dk-tut-ctrl-desc">Jika pengejar menyentuh pelarian, peran bertukar! Pengejar lama membeku 3 detik sebelum kabur. Skor = total detik bukan pengejar.</p>
    `;
    ctrlRow.append(moveBox, tagBox);

    const itemGrid = document.createElement('div');
    itemGrid.className = 'dk-tut-recipes-grid';
    for (const item of Object.values(LABIRIN_ITEMS)) {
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
      'Perhatikan panah pintu satu arah di Labirin 2. Jika HP terputus, karakter keluar ronde itu (pengejar diganti acak) dan ikut lagi di ronde berikutnya.';

    const foot = document.createElement('div');
    foot.className = 'dk-tut-foot';
    const note = document.createElement('p');
    note.className = 'dk-tut-foot-note';
    note.textContent = 'Tekan SPRINT di HP, atau tekan Enter / klik tombol di laptop untuk mulai.';
    const startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.id = 'kl-btn-start';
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
    roundBackdrop.id = 'kl-round-modal';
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
    btnNextRound.id = 'kl-btn-next-round';
    btnNextRound.className = 'btn btn-primary';
    btnNextRound.textContent = 'Lanjut Sekarang';
    btnNextRound.addEventListener('click', () => {
      if (this.sim?.phase === 'round_result') {
        this.sim.skipRoundResult();
      }
    });
    const btnFinishNow = document.createElement('button');
    btnFinishNow.type = 'button';
    btnFinishNow.id = 'kl-btn-finish-now';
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
        p.input = { x: 0, y: 0, sprint: false };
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
    const sig = `${ph}|${this.sim.roundNum}|${remSec}|${ranked.map((p) => `${p.id}:${p.totalSurvivalSec.toFixed(1)}:${p.connected ? 1 : 0}`).join(',')}`;
    if (this.lastRoundModalSig === sig) return;
    this.lastRoundModalSig = sig;

    if (waitMode) {
      this.hudEls.roundKicker.textContent = `RONDE ${this.sim.roundNum} / ${this.sim.totalRounds} SELESAI`;
      this.hudEls.roundTitle.textContent = 'Menunggu Pemain Terhubung Kembali';
      this.hudEls.roundSub.textContent = 'Minimal 2 pemain terhubung untuk memulai ronde berikutnya, atau akhiri pertandingan.';
      this.hudEls.nextTimerText.textContent = 'Menunggu HP masuk kembali...';
      this.hudEls.btnNextRound.hidden = true;
      this.hudEls.btnFinishNow.hidden = false;
    } else {
      const top = rs?.standings?.[0];
      this.hudEls.roundKicker.textContent = `PERINGKAT SEMENTARA RONDE ${rs?.roundNum || this.sim.roundNum} / ${this.sim.totalRounds}`;
      this.hudEls.roundTitle.textContent = top
        ? `${top.name} Memimpin Sementara!`
        : 'Ronde Selesai!';
      this.hudEls.roundSub.textContent = `Arena: ${rs?.mapName || this.sim.currentMap.name}`;
      this.hudEls.nextTimerText.textContent =
        this.sim.roundNum >= this.sim.totalRounds
          ? `Menuju hasil akhir dalam ${remSec} dtk...`
          : `Ronde berikutnya dalam ${remSec} dtk...`;
      this.hudEls.btnNextRound.hidden = false;
      this.hudEls.btnNextRound.textContent =
        this.sim.roundNum >= this.sim.totalRounds ? 'Lihat Peringkat Akhir' : 'Lanjut Sekarang';
      this.hudEls.btnFinishNow.hidden = true;
    }

    const roundLookup = new Map((rs?.standings || []).map((s) => [s.id, s.roundSurvivalSec]));
    this.hudEls.standingsList.innerHTML = '';
    ranked.forEach((p, idx) => {
      const li = document.createElement('li');
      li.className = 'll-standing-row';
      const statusBadge = p.connected ? '' : ' (Offline)';
      const rSec = roundLookup.get(p.id) ?? p.roundSurvivalSec;
      li.innerHTML = `
        <span class="ll-st-rank">#${idx + 1}</span>
        <span class="ll-st-dot" style="background:${p.color};"></span>
        <span class="ll-st-name"></span>
        <strong class="ll-st-pts">${p.totalSurvivalSec.toFixed(1)} dtk (+${Number(rSec).toFixed(1)})</strong>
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
      else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'Space') this.keys.sprint = pressed;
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
      const graceMs = (LABIRIN_CONFIG.match.tutorialDismissGraceSec ?? 0.6) * 1000;
      if (input?.sprint && performance.now() - this.tutorialOpenedAt >= graceMs) {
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
    const anyKey = kx !== 0 || ky !== 0 || this.keys.sprint;
    if (!anyKey && this.phoneControlledIds.has(p0.id)) return;
    if (anyKey) this.phoneControlledIds.delete(p0.id);
    if (!this.phoneControlledIds.has(p0.id)) {
      this.sim.setPlayerInput(p0.id, { x: kx, y: ky, sprint: this.keys.sprint });
    }
  }

  _spawnSpark(x, y, color, text = '') {
    if (this.sparks.length >= MAX_SPARKS) {
      this.sparks.shift();
    }
    this.sparks.push({ x, y, color, text, life: 0.85, maxLife: 0.85 });
  }

  _handleSimEvents(events) {
    if (!events || events.length === 0) return;
    const sendHaptic = this.ctx?.net?.sendHaptic;

    for (const ev of events) {
      if (ev.type === 'sprint_start') {
        this.fx?.sprint?.();
      } else if (ev.type === 'player_tagged') {
        this.fx?.caught?.();
        this._spawnSpark(ev.x, ev.y - 16, '#E11D48', 'TERTANGKAP!');
        sendHaptic?.(ev.newChaserId, 'die');
        sendHaptic?.(ev.oldChaserId, 'dash');
      } else if (ev.type === 'player_thawed') {
        this.fx?.thaw?.();
        this._spawnSpark(ev.x, ev.y - 12, '#38BDF8', 'BEBAS!');
      } else if (ev.type === 'shield_block') {
        this.fx?.shieldBlock?.();
        this._spawnSpark(ev.x, ev.y - 14, '#0EA5E9', 'PERISAI!');
        sendHaptic?.(ev.chaserId, 'collision');
      } else if (ev.type === 'glue_step') {
        this.fx?.glueStep?.();
        this._spawnSpark(ev.x, ev.y - 10, '#84CC16', 'LENGKET!');
      } else if (ev.type === 'one_way_door') {
        this.fx?.door?.();
      } else if (ev.type === 'item_pickup') {
        this.fx?.pickup?.();
        const info = LABIRIN_ITEMS[ev.itemType];
        this._spawnSpark(ev.x, ev.y - 14, info?.color || '#F4B41A', info?.shortLabel || 'ITEM');
        sendHaptic?.(ev.playerId, 'powerup');
      } else if (ev.type === 'chaser_reassigned') {
        this.fx?.caught?.();
        const newChaser = this.sim?.players?.find((p) => p.id === ev.newChaserId);
        if (newChaser) {
          this._spawnSpark(newChaser.x, newChaser.y - 18, '#E11D48', 'PENGEJAR BARU!');
        }
        sendHaptic?.(ev.newChaserId, 'die');
      } else if (ev.type === 'countdown_tick') {
        this.fx?.countdownTick?.();
      } else if (ev.type === 'countdown_go') {
        this.fx?.countdownGo?.();
      } else if (ev.type === 'round_end') {
        this.fx?.roundEnd?.();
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
      const stamBucket = Math.round(st.staminaPct / 5);
      const secBucket = Math.floor(st.scoreSec);
      const sig = `${st.roundNum}|${st.timeLeftSec}|${secBucket}|${st.role}|${stamBucket}|${st.exhausted ? 1 : 0}|${st.freezeSec}|${st.glueSlow ? 1 : 0}|${st.activeItemType || ''}|${st.fogActive ? 1 : 0}|${st.phase}`;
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

    for (let i = this.sparks.length - 1; i >= 0; i -= 1) {
      const sp = this.sparks[i];
      sp.life -= dt;
      sp.y -= 26 * dt;
      if (sp.life <= 0) this.sparks.splice(i, 1);
    }

    this.stateSyncAccum += dt;
    if (this.stateSyncAccum >= LABIRIN_CONFIG.player.stateSyncIntervalSec) {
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
    const pal = LABIRIN_CONFIG.palette;

    g.save();
    g.scale(this.dpr, this.dpr);
    g.fillStyle = pal.bgOuter;
    g.fillRect(0, 0, this.viewW, this.viewH);

    const scale = Math.min(this.viewW / VIRTUAL_W, this.viewH / VIRTUAL_H);
    const ox = (this.viewW - VIRTUAL_W * scale) * 0.5;
    const oy = (this.viewH - VIRTUAL_H * scale) * 0.5;

    g.translate(ox, oy);
    g.scale(scale, scale);

    this._renderMazeArena(g, now);
    this._renderSideScoreboard(g, now);
    this._renderCountdownBanner(g);

    g.restore();
  }

  _renderMazeArena(g, now) {
    const wCfg = LABIRIN_CONFIG.world;
    const pal = LABIRIN_CONFIG.palette;
    const mx = wCfg.mazeOffsetX;
    const my = wCfg.mazeOffsetY;
    const ts = wCfg.tileSize;
    const mw = this.sim.mazeW;
    const mh = this.sim.mazeH;

    g.save();
    g.translate(mx, my);

    // Klip isi arena labirin
    g.beginPath();
    g.rect(0, 0, mw, mh);
    g.clip();

    // Lantai terang dengan pola papan catur halus
    g.fillStyle = pal.floorLight;
    g.fillRect(0, 0, mw, mh);
    g.fillStyle = pal.floorAlt;
    for (let r = 0; r < this.sim.rows; r += 1) {
      for (let c = 0; c < this.sim.cols; c += 1) {
        if ((r + c) % 2 === 1 && !this.sim.walls[r][c]) {
          g.fillRect(c * ts, r * ts, ts, ts);
        }
      }
    }

    // Penanda samar titik awal pengejar dan pelarian
    const chSp = this.sim.currentMap.chaserSpawn;
    if (chSp) {
      g.fillStyle = 'rgba(225, 29, 72, 0.12)';
      g.fillRect(chSp.col * ts + 4, chSp.row * ts + 4, ts - 8, ts - 8);
    }

    // Pintu satu arah (Labirin 2)
    this._renderOneWayDoors(g, ts, pal);

    // Genangan jebakan lem
    this._renderGluePuddles(g, now);

    // Dinding tebal dan gelap dengan bevel atas yang jelas
    for (let r = 0; r < this.sim.rows; r += 1) {
      for (let c = 0; c < this.sim.cols; c += 1) {
        if (!this.sim.walls[r][c]) continue;
        const x = c * ts;
        const y = r * ts;
        g.fillStyle = pal.wallDark;
        g.fillRect(x, y, ts, ts);
        g.fillStyle = pal.wallTop;
        g.fillRect(x + 2, y + 2, ts - 4, 8);
        g.strokeStyle = pal.wallBorder;
        g.lineWidth = 1.6;
        g.strokeRect(x + 0.5, y + 0.5, ts - 1, ts - 1);
      }
    }

    // Item di labirin
    this._renderItems(g, now);

    // Pemain
    this._renderPlayers(g, now);

    // Efek kabut pada area pengejar
    this._renderFogOverlay(g, mw, mh, now);

    // Teks pop-up singkat
    this._renderSparks(g);

    g.restore();

    // Bingkai luar labirin
    g.strokeStyle = '#0B131C';
    g.lineWidth = 4;
    g.strokeRect(mx - 1, my - 1, mw + 2, mh + 2);
  }

  _renderOneWayDoors(g, ts, pal) {
    for (const d of this.sim.oneWayDoors) {
      g.save();
      g.fillStyle = pal.doorBg;
      g.fillRect(d.x0 + 2, d.y0 + 2, ts - 4, ts - 4);

      // Garis blok merah di sisi keluar agar arah satu jalur langsung jelas
      g.fillStyle = pal.chaserRed;
      if (d.dir === 'R') g.fillRect(d.x1 - 5, d.y0 + 2, 4, ts - 4);
      else if (d.dir === 'L') g.fillRect(d.x0 + 1, d.y0 + 2, 4, ts - 4);
      else if (d.dir === 'D') g.fillRect(d.x0 + 2, d.y1 - 5, ts - 4, 4);
      else if (d.dir === 'U') g.fillRect(d.x0 + 2, d.y0 + 1, ts - 4, 4);

      // Panah ganda kuning terang
      g.translate(d.x, d.y);
      let angle = 0;
      if (d.dir === 'L') angle = Math.PI;
      else if (d.dir === 'D') angle = Math.PI * 0.5;
      else if (d.dir === 'U') angle = -Math.PI * 0.5;
      g.rotate(angle);

      g.strokeStyle = pal.doorArrow;
      g.lineWidth = 3.5;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      for (const ox of [-6, 5]) {
        g.beginPath();
        g.moveTo(ox - 5, -9);
        g.lineTo(ox + 4, 0);
        g.lineTo(ox - 5, 9);
        g.stroke();
      }
      g.restore();
    }
  }

  _renderGluePuddles(g, now) {
    const r = LABIRIN_CONFIG.items.glueRadius;
    for (const puddle of this.sim.gluePuddles) {
      const arming = puddle.armTimer > 0;
      const blink = arming && Math.floor(now * 0.012) % 2 === 0;
      g.save();
      g.translate(puddle.x, puddle.y);
      g.globalAlpha = arming ? (blink ? 0.45 : 0.72) : 0.88;

      g.fillStyle = '#84CC16';
      g.beginPath();
      g.arc(0, 0, r * 0.82, 0, Math.PI * 2);
      g.arc(-r * 0.42, r * 0.24, r * 0.45, 0, Math.PI * 2);
      g.arc(r * 0.44, -r * 0.2, r * 0.42, 0, Math.PI * 2);
      g.fill();

      g.strokeStyle = '#3F6212';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(0, 0, r * 0.84, 0, Math.PI * 2);
      g.stroke();

      if (arming) {
        g.fillStyle = '#1C2730';
        g.font = '800 9px sans-serif';
        g.textAlign = 'center';
        g.fillText('AKTIF...', 0, 3);
      }
      g.restore();
    }
  }

  _renderItems(g, now) {
    for (const item of this.sim.items) {
      const info = LABIRIN_ITEMS[item.type] || LABIRIN_ITEMS.speed;
      const bob = Math.sin(now * 0.005 + item.uid) * 2.5;
      const ix = item.x;
      const iy = item.y + bob;

      g.save();
      g.translate(ix, iy);

      g.fillStyle = 'rgba(15, 23, 42, 0.22)';
      g.beginPath();
      g.ellipse(0, 14 - bob * 0.4, 12, 4.5, 0, 0, Math.PI * 2);
      g.fill();

      g.fillStyle = info.color;
      g.strokeStyle = '#0F172A';
      g.lineWidth = 2.6;
      g.beginPath();
      g.arc(0, 0, 15, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      g.fillStyle = '#FFF8E8';
      g.strokeStyle = '#FFF8E8';
      g.lineWidth = 2;
      if (item.type === 'speed') {
        g.beginPath();
        g.moveTo(2, -9);
        g.lineTo(-5, 1);
        g.lineTo(1, 1);
        g.lineTo(-2, 9);
        g.lineTo(6, -1);
        g.lineTo(0, -1);
        g.closePath();
        g.fill();
      } else if (item.type === 'shield') {
        g.beginPath();
        g.moveTo(0, -8);
        g.lineTo(7, -5);
        g.lineTo(6, 3);
        g.lineTo(0, 9);
        g.lineTo(-6, 3);
        g.lineTo(-7, -5);
        g.closePath();
        g.fill();
      } else if (item.type === 'glue') {
        g.beginPath();
        g.moveTo(0, -9);
        g.quadraticCurveTo(8, 0, 6, 5);
        g.arc(0, 4, 6, 0, Math.PI);
        g.quadraticCurveTo(-8, 0, 0, -9);
        g.fill();
      } else {
        g.beginPath();
        g.arc(-4, 1, 5, 0, Math.PI * 2);
        g.arc(3, -1, 6, 0, Math.PI * 2);
        g.arc(6, 2, 4, 0, Math.PI * 2);
        g.fill();
      }

      g.restore();
    }
  }

  _renderPlayers(g, now) {
    const r = LABIRIN_CONFIG.player.radius;
    const pal = LABIRIN_CONFIG.palette;

    // Gambar pelarian dahulu agar pengejar selalu menonjol di lapisan paling atas
    const ordered = [...this.sim.players].sort((a, b) => (a.role === 'chaser' ? 1 : b.role === 'chaser' ? -1 : 0));

    for (const p of ordered) {
      if (!p.connected || !p.inRound) continue;

      const isChaser = p.role === 'chaser';
      const isFrozen = p.freezeTimer > 0;
      const hasShield = p.activeItem?.type === 'shield';
      const hasSpeed = p.activeItem?.type === 'speed';

      g.save();
      g.translate(p.x, p.y);

      // Aura pengejar berkedip jelas
      if (isChaser) {
        const pulse = 0.5 + 0.5 * Math.sin(now * 0.012);
        g.strokeStyle = pal.chaserAura;
        g.lineWidth = 3 + pulse * 2;
        g.globalAlpha = 0.55 + pulse * 0.4;
        g.beginPath();
        g.arc(0, 0, r + 7 + pulse * 4, 0, Math.PI * 2);
        g.stroke();
        g.globalAlpha = 1;
      }

      // Garis kecepatan sprint atau sepatu kilat
      if ((p.sprinting || hasSpeed) && Math.hypot(p.vx, p.vy) > 40) {
        g.strokeStyle = hasSpeed ? '#F59E0B' : '#38BDF8';
        g.lineWidth = 2.4;
        g.lineCap = 'round';
        const bx = -p.facingX;
        const by = -p.facingY;
        g.beginPath();
        g.moveTo(bx * (r + 2) - by * 5, by * (r + 2) + bx * 5);
        g.lineTo(bx * (r + 12) - by * 5, by * (r + 12) + bx * 5);
        g.moveTo(bx * (r + 2) + by * 5, by * (r + 2) - bx * 5);
        g.lineTo(bx * (r + 12) + by * 5, by * (r + 12) - bx * 5);
        g.stroke();
      }

      // Gelembung perisai
      if (hasShield) {
        g.strokeStyle = '#0EA5E9';
        g.fillStyle = 'rgba(14, 165, 233, 0.22)';
        g.lineWidth = 2.6;
        g.beginPath();
        g.arc(0, 0, r + 6, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }

      // Cincin lengket di kaki bila terkena lem
      if (p.glueSlowTimer > 0) {
        g.fillStyle = 'rgba(132, 204, 22, 0.65)';
        g.beginPath();
        g.ellipse(0, r * 0.72, r + 3, 5, 0, 0, Math.PI * 2);
        g.fill();
      }

      // Badan karakter datar 2D
      if (isChaser) {
        // Warna luar slot pemain + inti merah menyala agar identitas slot tetap terbaca
        g.fillStyle = pal.chaserRed;
        g.strokeStyle = p.color;
        g.lineWidth = 4.2;
        g.beginPath();
        g.arc(0, 0, r, 0, Math.PI * 2);
        g.fill();
        g.stroke();

        g.strokeStyle = '#0F172A';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(0, 0, r + 2.2, 0, Math.PI * 2);
        g.stroke();
      } else {
        g.fillStyle = p.color;
        g.strokeStyle = isFrozen ? pal.freezeIce : '#0F172A';
        g.lineWidth = isFrozen ? 3.5 : 2.6;
        g.beginPath();
        g.arc(0, 0, r, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }

      // Efek es transparan bila beku 3 detik
      if (isFrozen) {
        g.fillStyle = 'rgba(56, 189, 248, 0.36)';
        g.beginPath();
        g.arc(0, 0, r + 4, 0, Math.PI * 2);
        g.fill();
      } else if (p.postFreezeGrace > 0 && Math.floor(now * 0.018) % 2 === 0) {
        g.strokeStyle = '#FFF8E8';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(0, 0, r + 4, 0, Math.PI * 2);
        g.stroke();
      }

      // Mata arah gerak karakter
      const fx = p.facingX || 0;
      const fy = p.facingY || 0;
      const px = -fy;
      const py = fx;
      const ex = fx * 4.5;
      const ey = fy * 4.5;
      for (const side of [-4.2, 4.2]) {
        g.fillStyle = '#FFFFFF';
        g.beginPath();
        g.arc(ex + px * side, ey + py * side, 3.2, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#0F172A';
        g.beginPath();
        g.arc(ex + fx * 1.1 + px * side, ey + fy * 1.1 + py * side, 1.7, 0, Math.PI * 2);
        g.fill();
      }

      // Ikon pengejar di atas kepala
      if (isChaser) {
        g.fillStyle = pal.chaserRed;
        g.strokeStyle = '#FFF8E8';
        g.lineWidth = 1.8;
        g.beginPath();
        g.moveTo(0, -r - 19);
        g.lineTo(7, -r - 29);
        g.lineTo(-7, -r - 29);
        g.closePath();
        g.fill();
        g.stroke();
      }

      // Label nama di atas karakter
      const nameY = isChaser ? -r - 36 : -r - 15;
      g.font = '800 11px sans-serif';
      const labelTxt = isFrozen
        ? `${p.name} BEKU ${p.freezeTimer.toFixed(1)}s`
        : p.name;
      const tw = g.measureText(labelTxt).width + 10;
      roundRectPath(g, -tw * 0.5, nameY - 9, tw, 15, 5);
      g.fillStyle = isChaser
        ? pal.chaserRed
        : isFrozen
          ? '#0284C7'
          : 'rgba(15, 23, 42, 0.88)';
      g.fill();
      g.fillStyle = '#FFF8E8';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(labelTxt, 0, nameY - 1);

      // Bar stamina kecil tepat di bawah karakter pelarian
      if (!isChaser) {
        const barW = 30;
        const barH = 4.5;
        const bx = -barW * 0.5;
        const by = r + 5;
        const ratio = Math.max(0, Math.min(1, p.stamina / LABIRIN_CONFIG.stamina.max));
        g.fillStyle = '#0F172A';
        g.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
        g.fillStyle = p.exhausted
          ? '#94A3B8'
          : ratio < 0.28
            ? '#F59E0B'
            : '#22C55E';
        g.fillRect(bx, by, barW * ratio, barH);
      }

      g.restore();
    }
  }

  _renderFogOverlay(g, mw, mh) {
    if (this.sim.fogTimer <= 0) return;
    const chaser = this.sim.players.find((p) => p.connected && p.inRound && p.role === 'chaser');
    const visR = LABIRIN_CONFIG.items.fogVisionRadius;

    g.save();
    if (chaser) {
      const grad = g.createRadialGradient(
        chaser.x,
        chaser.y,
        visR * 0.42,
        chaser.x,
        chaser.y,
        visR * 1.32
      );
      grad.addColorStop(0, 'rgba(15, 23, 42, 0)');
      grad.addColorStop(0.58, 'rgba(30, 27, 75, 0.25)');
      grad.addColorStop(1, 'rgba(15, 23, 42, 0.86)');
      g.fillStyle = grad;
      g.fillRect(0, 0, mw, mh);

      g.strokeStyle = 'rgba(139, 92, 246, 0.65)';
      g.lineWidth = 2.5;
      g.setLineDash([6, 4]);
      g.beginPath();
      g.arc(chaser.x, chaser.y, visR, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
    } else {
      g.fillStyle = 'rgba(15, 23, 42, 0.72)';
      g.fillRect(0, 0, mw, mh);
    }

    // Penanda kabut aktif di atas labirin
    roundRectPath(g, mw * 0.5 - 92, 10, 184, 26, 8);
    g.fillStyle = '#5B21B6';
    g.fill();
    g.strokeStyle = '#FFF8E8';
    g.lineWidth = 1.8;
    g.stroke();
    g.fillStyle = '#FFF8E8';
    g.font = '800 12px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(`KABUT AKTIF (${this.sim.fogTimer.toFixed(1)}s)`, mw * 0.5, 23);
    g.restore();
  }

  _renderSparks(g) {
    for (const sp of this.sparks) {
      if (!sp.text) continue;
      const alpha = Math.max(0, Math.min(1, sp.life / sp.maxLife));
      g.save();
      g.globalAlpha = alpha;
      g.font = '800 13px sans-serif';
      g.textAlign = 'center';
      g.strokeStyle = '#0F172A';
      g.lineWidth = 3;
      g.strokeText(sp.text, sp.x, sp.y);
      g.fillStyle = sp.color;
      g.fillText(sp.text, sp.x, sp.y);
      g.restore();
    }
  }

  _renderSideScoreboard(g) {
    const wCfg = LABIRIN_CONFIG.world;
    const pal = LABIRIN_CONFIG.palette;
    const x = wCfg.sidePanelX;
    const y = wCfg.mazeOffsetY;
    const w = wCfg.sidePanelW;
    const h = this.sim.mazeH;

    g.save();
    roundRectPath(g, x, y, w, h, 14);
    g.fillStyle = pal.panelBg;
    g.fill();
    g.strokeStyle = '#293B4D';
    g.lineWidth = 3;
    g.stroke();

    // Header ronde dan peta
    g.fillStyle = '#38BDF8';
    g.font = '800 12px sans-serif';
    g.textAlign = 'left';
    g.fillText(`RONDE ${this.sim.roundNum} / ${this.sim.totalRounds}`, x + 16, y + 26);

    g.fillStyle = pal.cream;
    g.font = '800 16px sans-serif';
    g.fillText(this.sim.currentMap.name, x + 16, y + 48, w - 32);

    // Kotak timer sisa ronde
    const tLeft = this.sim.roundTimeLeft;
    roundRectPath(g, x + 16, y + 62, w - 32, 62, 10);
    g.fillStyle = tLeft <= 10 ? '#4C1D24' : pal.panelCard;
    g.fill();
    g.strokeStyle = tLeft <= 10 ? pal.chaserRed : '#2D4356';
    g.lineWidth = 2;
    g.stroke();

    g.fillStyle = '#CBD5E1';
    g.font = '700 11px sans-serif';
    g.fillText('SISA WAKTU RONDE', x + 28, y + 81);

    g.fillStyle = tLeft <= 10 ? '#FCA5A5' : pal.gold;
    g.font = '800 30px sans-serif';
    g.fillText(formatClock(tLeft), x + 28, y + 113);

    // Info pengejar aktif
    const chaser = this.sim.players.find((p) => p.connected && p.inRound && p.role === 'chaser');
    roundRectPath(g, x + 16, y + 136, w - 32, 46, 10);
    g.fillStyle = '#4A1424';
    g.fill();
    g.strokeStyle = pal.chaserRed;
    g.lineWidth = 2;
    g.stroke();

    g.fillStyle = '#FECDD3';
    g.font = '800 11px sans-serif';
    g.fillText('PENGEJAR SAAT INI', x + 28, y + 153);
    g.fillStyle = '#FFFFFF';
    g.font = '800 15px sans-serif';
    g.fillText(chaser ? chaser.name : '-', x + 28, y + 173, w - 56);

    // Skor bertahan langsung (detik tidak menjadi pengejar)
    g.fillStyle = '#94A3B8';
    g.font = '800 11px sans-serif';
    g.fillText('SKOR (DETIK BUKAN PENGEJAR)', x + 16, y + 206);

    const ranked = this.sim.getRankedPlayers();
    let py = y + 216;
    const cardH = 68;
    const cardGap = 9;

    ranked.forEach((p, idx) => {
      const isChaser = p.connected && p.inRound && p.role === 'chaser';
      const isFrozen = p.freezeTimer > 0;
      roundRectPath(g, x + 16, py, w - 32, cardH, 10);
      g.fillStyle = isChaser ? '#331622' : pal.panelCard;
      g.fill();
      g.strokeStyle = isChaser ? pal.chaserRed : '#293B4D';
      g.lineWidth = isChaser ? 2.2 : 1.5;
      g.stroke();

      // Peringkat & dot warna pemain
      g.fillStyle = '#94A3B8';
      g.font = '800 13px sans-serif';
      g.textAlign = 'left';
      g.fillText(`#${idx + 1}`, x + 26, py + 24);

      g.fillStyle = p.color;
      g.beginPath();
      g.arc(x + 58, py + 20, 7, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#0F172A';
      g.lineWidth = 1.5;
      g.stroke();

      g.fillStyle = pal.cream;
      g.font = '800 14px sans-serif';
      g.fillText(p.name, x + 72, py + 24, 98);

      // Total detik bertahan hidup langsung di kanan
      g.fillStyle = pal.gold;
      g.font = '800 16px sans-serif';
      g.textAlign = 'right';
      g.fillText(`${p.totalSurvivalSec.toFixed(1)}s`, x + w - 26, py + 25);

      // Baris status & item aktif
      g.textAlign = 'left';
      let statusTxt = 'KABUR';
      let statusCol = '#4ADE80';
      if (!p.connected || !p.inRound) {
        statusTxt = 'OFFLINE / KELUAR';
        statusCol = '#94A3B8';
      } else if (isChaser) {
        statusTxt = isFrozen ? `PENGEJAR (BEKU ${p.freezeTimer.toFixed(1)}s)` : 'PENGEJAR';
        statusCol = '#FDA4AF';
      } else if (isFrozen) {
        statusTxt = `BEKU ${p.freezeTimer.toFixed(1)}s`;
        statusCol = '#7DD3FC';
      } else if (p.sprinting) {
        statusTxt = 'SPRINT';
        statusCol = '#FCD34D';
      }

      g.fillStyle = statusCol;
      g.font = '800 11px sans-serif';
      g.fillText(statusTxt, x + 26, py + 49);

      if (p.activeItem) {
        const itInfo = LABIRIN_ITEMS[p.activeItem.type];
        g.fillStyle = itInfo?.color || pal.gold;
        g.textAlign = 'right';
        g.fillText(
          `${itInfo?.shortLabel || 'ITEM'} ${Math.ceil(p.activeItem.remaining)}s`,
          x + w - 26,
          py + 49
        );
      }
      py += cardH + cardGap;
    });

    // Legenda ringkas item di bagian bawah panel
    const legY = y + h - 102;
    roundRectPath(g, x + 16, legY, w - 32, 86, 10);
    g.fillStyle = '#0D1720';
    g.fill();
    g.strokeStyle = '#243546';
    g.lineWidth = 1.5;
    g.stroke();

    g.textAlign = 'left';
    g.fillStyle = '#94A3B8';
    g.font = '800 10px sans-serif';
    g.fillText('ITEM LABIRIN (MAKS. 1 AKTIF)', x + 26, legY + 18);

    const legendItems = Object.values(LABIRIN_ITEMS);
    legendItems.forEach((it, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const lx = x + 26 + col * 110;
      const ly = legY + 38 + row * 24;
      g.fillStyle = it.color;
      g.beginPath();
      g.arc(lx + 5, ly, 5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = pal.cream;
      g.font = '700 11px sans-serif';
      g.fillText(it.shortLabel, lx + 15, ly + 4);
    });

    g.restore();
  }

  _renderCountdownBanner(g) {
    if (this.sim.phase !== 'countdown') return;
    const val = Math.max(1, Math.ceil(this.sim.phaseTimer));
    const cx = LABIRIN_CONFIG.world.mazeOffsetX + this.sim.mazeW * 0.5;
    const pal = LABIRIN_CONFIG.palette;

    g.save();
    roundRectPath(g, cx - 190, 96, 380, 92, 16);
    g.fillStyle = 'rgba(16, 28, 38, 0.94)';
    g.fill();
    g.strokeStyle = pal.gold;
    g.lineWidth = 3;
    g.stroke();

    g.fillStyle = pal.cream;
    g.font = '800 15px sans-serif';
    g.textAlign = 'center';
    g.fillText(`RONDE ${this.sim.roundNum} - ${this.sim.currentMap.name.toUpperCase()}`, cx, 128);

    g.fillStyle = pal.gold;
    g.font = '800 30px sans-serif';
    g.fillText(`MULAI DALAM ${val}`, cx, 166);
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
    this.sparks = [];
    this.lastSentStateSig.clear();
    this.phoneControlledIds.clear();
    this.fx = null;
    this.ctx = null;
    this.canvas = null;
    this.g = null;
  }
}

export default new KejarLabirinGame();
