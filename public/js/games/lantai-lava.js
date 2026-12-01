import { LAVA_CONFIG, LAVA_ITEMS } from './lava-config.js';
import { LavaSimulation } from './lava-sim.js';

const VIRTUAL_W = LAVA_CONFIG.world.width;
const VIRTUAL_H = LAVA_CONFIG.world.height;
const HUD_H = LAVA_CONFIG.world.hudTopHeight;
const MAX_SPARKS = 16;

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

function createAudioFx(audioBus) {
  function tone(freqStart, freqEnd, dur, type = 'triangle', gainPeak = 0.14, delay = 0) {
    if (!audioBus || !audioBus.ctx || !audioBus.sfxGain || audioBus.isMuted?.()) return;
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
      // Abaikan error WebAudio bila konteks belum aktif.
    }
  }

  return {
    jump: () => tone(290, 560, 0.11, 'triangle', 0.12),
    superJump: () => {
      tone(340, 740, 0.14, 'triangle', 0.14);
      tone(580, 980, 0.14, 'sine', 0.11, 0.06);
    },
    push: () => tone(220, 120, 0.09, 'sawtooth', 0.12),
    shieldBlock: () => tone(640, 420, 0.12, 'square', 0.11),
    crumbleWarn: () => tone(310, 260, 0.08, 'square', 0.07),
    crumbleFall: () => tone(200, 72, 0.22, 'sawtooth', 0.11),
    sinkLava: () => {
      tone(280, 85, 0.28, 'sawtooth', 0.14);
      tone(140, 60, 0.24, 'triangle', 0.1, 0.05);
    },
    pickup: () => {
      tone(540, 760, 0.08, 'triangle', 0.12);
      tone(760, 980, 0.1, 'triangle', 0.12, 0.07);
    },
    freeze: () => {
      tone(820, 520, 0.14, 'sine', 0.13);
      tone(660, 940, 0.16, 'sine', 0.11, 0.08);
    },
    countdownTick: () => tone(440, 440, 0.08, 'triangle', 0.1),
    countdownGo: () => tone(660, 880, 0.14, 'triangle', 0.14),
    roundWin: () => {
      tone(523, 523, 0.1, 'triangle', 0.13);
      tone(659, 659, 0.1, 'triangle', 0.13, 0.09);
      tone(784, 920, 0.18, 'triangle', 0.14, 0.18);
    }
  };
}

class LantaiLavaGame {
  constructor() {
    this.id = 'lantai-lava';
    this.name = 'LANTAI LAVA';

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
    this.tutorialOpen = false;
    this.tutorialOpenedAt = 0;

    this.stateSyncAccum = 0;
    this.lastSentStateSig = new Map();
    this.phoneControlledIds = new Set();
    this.sparks = [];
    this.hudEls = null;
    this.lastRoundModalSig = '';

    this.keys = {
      left: false,
      right: false,
      jump: false,
      push: false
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
    this.tutorialOpen = false;
    this.stateSyncAccum = 0;
    this.lastSentStateSig.clear();
    this.phoneControlledIds.clear();
    this.sparks = [];
    this.lastRoundModalSig = '';

    const mapSelection = ctx.config?.mapId || 'random';
    this.sim = new LavaSimulation(mapSelection, ctx.players, LAVA_CONFIG);
    this.fx = createAudioFx(ctx.audio);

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
    guideBtn.id = 'll-btn-guide';
    guideBtn.className = 'dk-btn-guide';
    guideBtn.textContent = '? Panduan';
    guideBtn.addEventListener('click', () => {
      if (this.finished) return;
      this._setTutorialOpen(!this.tutorialOpen);
    });
    tools.appendChild(guideBtn);

    // Modal panduan awal
    const tutBackdrop = document.createElement('div');
    tutBackdrop.id = 'll-tutorial-modal';
    tutBackdrop.className = 'dk-tutorial-backdrop';
    tutBackdrop.setAttribute('role', 'dialog');
    tutBackdrop.setAttribute('aria-modal', 'true');
    tutBackdrop.setAttribute('aria-labelledby', 'll-tut-title');

    const tutCard = document.createElement('div');
    tutCard.className = 'dk-tutorial-card ll-tut-card';

    const tutHead = document.createElement('div');
    tutHead.className = 'dk-tut-head';
    const tutTitle = document.createElement('h2');
    tutTitle.id = 'll-tut-title';
    tutTitle.className = 'dk-tut-title';
    tutTitle.textContent = `Cara Main LANTAI LAVA (${this.sim.totalRounds} Ronde)`;
    const pauseBadge = document.createElement('span');
    pauseBadge.className = 'dk-tut-pause-badge';
    pauseBadge.textContent = 'Waktu Dijeda Selama Panduan Dibuka';
    tutHead.append(tutTitle, pauseBadge);

    const ctrlRow = document.createElement('div');
    ctrlRow.className = 'dk-tut-controls-row';

    const moveBox = document.createElement('div');
    moveBox.className = 'dk-tut-ctrl-box';
    moveBox.innerHTML = `
      <span class="dk-tut-key-pill is-grab">KIRI / KANAN + LOMPAT</span>
      <p class="dk-tut-ctrl-desc">Lompat antar perabot (tahan LOMPAT untuk melompat lebih tinggi, tanpa lompat ganda).</p>
    `;

    const pushBox = document.createElement('div');
    pushBox.className = 'dk-tut-ctrl-box';
    pushBox.innerHTML = `
      <span class="dk-tut-key-pill is-action">DORONG</span>
      <p class="dk-tut-ctrl-desc">Dorong pemain terdekat di depanmu agar terjatuh! Ada jeda singkat sebelum mendorong lagi.</p>
    `;
    ctrlRow.append(moveBox, pushBox);

    const itemGrid = document.createElement('div');
    itemGrid.className = 'dk-tut-recipes-grid';
    for (const item of Object.values(LAVA_ITEMS)) {
      const box = document.createElement('div');
      box.className = 'dk-tut-recipe-card';
      box.style.setProperty('--recipe-accent', item.color);
      box.innerHTML = `
        <strong class="dk-tut-recipe-name">${item.label}</strong>
        <p class="dk-tut-ctrl-desc">${item.desc} (Maks. 1 item aktif per pemain).</p>
      `;
      itemGrid.appendChild(box);
    }

    const tips = document.createElement('div');
    tips.className = 'dk-tut-tips';
    tips.textContent =
      'Waspada: perabot yang bergetar dan memerah akan runtuh, sementara lava terus naik. Pemain terakhir bertahan menang 1 ronde!';

    const foot = document.createElement('div');
    foot.className = 'dk-tut-foot';
    const note = document.createElement('p');
    note.className = 'dk-tut-foot-note';
    note.textContent = 'Tekan LOMPAT atau DORONG di HP, atau klik tombol di laptop untuk mulai.';
    const startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.id = 'll-btn-start';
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
    roundBackdrop.id = 'll-round-modal';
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
    btnNextRound.id = 'll-btn-next-round';
    btnNextRound.className = 'btn btn-primary';
    btnNextRound.textContent = 'Lanjut Sekarang';
    btnNextRound.addEventListener('click', () => {
      if (this.sim?.phase === 'round_result') {
        this.sim.skipRoundResult();
      }
    });
    const btnFinishNow = document.createElement('button');
    btnFinishNow.type = 'button';
    btnFinishNow.id = 'll-btn-finish-now';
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
        p.input = { left: false, right: false, jump: false, push: false };
        p.prevJump = false;
        p.prevPush = false;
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
    const sig = `${ph}|${this.sim.roundNum}|${remSec}|${rs?.winnerId || 'draw'}|${ranked.map((p) => `${p.id}:${p.matchScore}:${p.connected ? 1 : 0}`).join(',')}`;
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
      this.hudEls.roundKicker.textContent = `HASIL RONDE ${rs?.roundNum || this.sim.roundNum} / ${this.sim.totalRounds}`;
      this.hudEls.roundTitle.textContent = rs?.winnerName
        ? `${rs.winnerName} Memenangkan Ronde!`
        : 'Ronde Seri (Semua Tersingkir)';
      this.hudEls.roundSub.textContent = rs?.winnerName
        ? `Ruangan: ${rs.mapName} | +1 Poin Ronde`
        : `Ruangan: ${rs?.mapName || '-'} | Tidak ada poin diberikan`;
      this.hudEls.nextTimerText.textContent =
        this.sim.roundNum >= this.sim.totalRounds
          ? `Menuju hasil akhir dalam ${remSec} dtk...`
          : `Ronde berikutnya dalam ${remSec} dtk...`;
      this.hudEls.btnNextRound.hidden = false;
      this.hudEls.btnNextRound.textContent =
        this.sim.roundNum >= this.sim.totalRounds ? 'Lihat Peringkat Akhir' : 'Lanjut Sekarang';
      this.hudEls.btnFinishNow.hidden = true;
    }

    this.hudEls.standingsList.innerHTML = '';
    ranked.forEach((p, idx) => {
      const li = document.createElement('li');
      li.className = 'll-standing-row';
      const statusBadge = p.connected ? '' : ' (Offline)';
      li.innerHTML = `
        <span class="ll-st-rank">#${idx + 1}</span>
        <span class="ll-st-dot" style="background:${p.color};"></span>
        <span class="ll-st-name"></span>
        <strong class="ll-st-pts">${p.matchScore} pts</strong>
      `;
      li.querySelector('.ll-st-name').textContent = `${p.name}${statusBadge}`;
      this.hudEls.standingsList.appendChild(li);
    });
  }

  bindEvents() {
    this.boundResize = () => this.resizeCanvas();
    window.addEventListener('resize', this.boundResize);

    const setKey = (code, pressed) => {
      if (code === 'KeyA' || code === 'ArrowLeft') this.keys.left = pressed;
      else if (code === 'KeyD' || code === 'ArrowRight') this.keys.right = pressed;
      else if (code === 'KeyW' || code === 'ArrowUp' || code === 'Space') this.keys.jump = pressed;
      else if (code === 'KeyF' || code === 'KeyE' || code === 'ShiftLeft' || code === 'ShiftRight') {
        this.keys.push = pressed;
      }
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
      const graceMs = (LAVA_CONFIG.match.tutorialDismissGraceSec ?? 0.6) * 1000;
      if ((input?.jump || input?.push) && performance.now() - this.tutorialOpenedAt >= graceMs) {
        this._setTutorialOpen(false);
      }
      return;
    }
    this.sim.setPlayerInput(playerId, input);
  }

  _applyKeyboardFallback() {
    const p0 = this.sim?.players?.[0];
    if (!p0 || !p0.connected) return;
    const anyKey = this.keys.left || this.keys.right || this.keys.jump || this.keys.push;
    if (!anyKey && this.phoneControlledIds.has(p0.id)) return;
    if (anyKey) this.phoneControlledIds.delete(p0.id);
    if (!this.phoneControlledIds.has(p0.id)) {
      this.sim.setPlayerInput(p0.id, this.keys);
    }
  }

  _spawnSpark(x, y, color, text = '') {
    if (this.sparks.length >= MAX_SPARKS) {
      this.sparks.shift();
    }
    this.sparks.push({ x, y, color, text, life: 0.7, maxLife: 0.7 });
  }

  _handleSimEvents(events) {
    if (!events || events.length === 0) return;
    const sendHaptic = this.ctx?.net?.sendHaptic;

    for (const ev of events) {
      if (ev.type === 'jump') {
        this.fx?.jump?.();
        this._spawnSpark(ev.x, ev.y, '#FFF8E8');
      } else if (ev.type === 'super_jump') {
        this.fx?.superJump?.();
        this._spawnSpark(ev.x, ev.y, '#3BD16F', 'LOMPAT+');
      } else if (ev.type === 'push_whiff') {
        this.fx?.push?.();
      } else if (ev.type === 'push_hit') {
        this.fx?.push?.();
        this._spawnSpark(ev.x, ev.y - 10, '#FFD166', 'DORONG!');
        sendHaptic?.(ev.targetId, 'hit');
        sendHaptic?.(ev.pusherId, 'dash');
      } else if (ev.type === 'push_blocked') {
        this.fx?.shieldBlock?.();
        this._spawnSpark(ev.x, ev.y - 16, '#38BDF8', 'PERISAI!');
        sendHaptic?.(ev.pusherId, 'collision');
      } else if (ev.type === 'platform_warn') {
        this.fx?.crumbleWarn?.();
      } else if (ev.type === 'platform_fall') {
        this.fx?.crumbleFall?.();
      } else if (ev.type === 'lava_sink') {
        this.fx?.sinkLava?.();
        this._spawnSpark(ev.x, ev.y - 8, '#FFBE3B', 'BYUR!');
        sendHaptic?.(ev.playerId, 'die');
      } else if (ev.type === 'item_pickup') {
        const info = LAVA_ITEMS[ev.itemType];
        if (ev.itemType === 'freeze_lava') {
          this.fx?.freeze?.();
          this._spawnSpark(ev.x, ev.y - 12, '#67E8F9', 'LAVA BEKU!');
        } else {
          this.fx?.pickup?.();
          this._spawnSpark(ev.x, ev.y - 12, info?.color || '#FFD166', info?.shortLabel || 'ITEM');
        }
        sendHaptic?.(ev.playerId, 'powerup');
      } else if (ev.type === 'countdown_tick') {
        this.fx?.countdownTick?.();
      } else if (ev.type === 'countdown_go') {
        this.fx?.countdownGo?.();
      } else if (ev.type === 'round_end') {
        this.fx?.roundWin?.();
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
      const sig = `${st.roundNum}|${st.matchScore}|${st.status}|${st.activeItemType || ''}|${st.activeItemTimeSec}|${Math.round(st.pushReadyRatio * 10)}|${st.lavaFrozen ? 1 : 0}|${st.phase}`;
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
      sp.y -= 28 * dt;
      if (sp.life <= 0) this.sparks.splice(i, 1);
    }

    this.stateSyncAccum += dt;
    if (this.stateSyncAccum >= LAVA_CONFIG.player.stateSyncIntervalSec) {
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
    const pal = LAVA_CONFIG.palette;

    g.save();
    g.scale(this.dpr, this.dpr);
    g.fillStyle = pal.wallTrim;
    g.fillRect(0, 0, this.viewW, this.viewH);

    const scale = Math.min(this.viewW / VIRTUAL_W, this.viewH / VIRTUAL_H);
    const ox = (this.viewW - VIRTUAL_W * scale) * 0.5;
    const oy = (this.viewH - VIRTUAL_H * scale) * 0.5;

    g.translate(ox, oy);
    g.scale(scale, scale);

    this._renderRoomBackdrop(g);
    this._renderPlatforms(g, now);
    this._renderItems(g, now);
    this._renderPlayers(g, now);
    this._renderLava(g, now);
    this._renderSparks(g);
    this._renderTopHud(g, now);
    this._renderCountdownBanner(g);

    g.restore();
  }

  _renderRoomBackdrop(g) {
    const pal = LAVA_CONFIG.palette;
    const wallW = LAVA_CONFIG.world.wallMargin;

    g.fillStyle = this.sim.currentMap.bgColor || pal.wallBg;
    g.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H);

    // Garis dinding vertikal lembut khas ruang keluarga datar
    g.fillStyle = 'rgba(255, 255, 255, 0.03)';
    for (let x = wallW; x < VIRTUAL_W - wallW; x += 64) {
      g.fillRect(x, HUD_H, 28, VIRTUAL_H - HUD_H);
    }

    // Dinding kiri dan kanan
    g.fillStyle = pal.wallTrim;
    g.fillRect(0, HUD_H, wallW, VIRTUAL_H - HUD_H);
    g.fillRect(VIRTUAL_W - wallW, HUD_H, wallW, VIRTUAL_H - HUD_H);

    g.strokeStyle = '#0F1820';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(wallW, HUD_H);
    g.lineTo(wallW, VIRTUAL_H);
    g.moveTo(VIRTUAL_W - wallW, HUD_H);
    g.lineTo(VIRTUAL_W - wallW, VIRTUAL_H);
    g.stroke();

    // Balkon penonton kiri & kanan di bagian atas ruangan
    const specY = LAVA_CONFIG.world.spectatorY;
    const drawBalcony = (bx, bw, alignLeft) => {
      g.fillStyle = '#573F37';
      roundRectPath(g, bx, specY, bw, 14, 4);
      g.fill();
      g.strokeStyle = pal.ink;
      g.lineWidth = 2;
      g.stroke();

      g.fillStyle = 'rgba(255, 248, 232, 0.7)';
      g.font = '800 9.5px sans-serif';
      g.textAlign = alignLeft ? 'left' : 'right';
      g.fillText('PENONTON', alignLeft ? bx + 4 : bx + bw - 4, specY + 26);
    };
    drawBalcony(wallW, 132, true);
    drawBalcony(VIRTUAL_W - wallW - 132, 132, false);
  }

  _renderPlatforms(g, now) {
    const pal = LAVA_CONFIG.palette;

    for (const plat of this.sim.platforms) {
      if (plat.state === 'gone') continue;

      // Garis lintasan tipis untuk platform yang bergerak
      if (plat.moveAxis && plat.moveRange > 0 && (plat.state === 'solid' || plat.state === 'warning')) {
        g.save();
        g.strokeStyle = 'rgba(255, 248, 232, 0.24)';
        g.lineWidth = 3;
        g.setLineDash([7, 7]);
        g.beginPath();
        if (plat.moveAxis === 'x') {
          g.moveTo(plat.baseX - plat.moveRange + plat.w * 0.5, plat.y + plat.h * 0.5);
          g.lineTo(plat.baseX + plat.moveRange + plat.w * 0.5, plat.y + plat.h * 0.5);
        } else {
          g.moveTo(plat.x + plat.w * 0.5, plat.baseY - plat.moveRange + plat.h * 0.5);
          g.lineTo(plat.x + plat.w * 0.5, plat.baseY + plat.moveRange + plat.h * 0.5);
        }
        g.stroke();
        g.restore();
      }

      const isWarn = plat.state === 'warning';
      const shakeX = isWarn ? Math.sin(now * 0.07 + plat.baseX) * 4.5 : 0;
      const shakeY = isWarn ? Math.cos(now * 0.09 + plat.baseY) * 1.5 : 0;
      const px = plat.x + shakeX;
      const py = plat.y + shakeY;

      const flashWarn = isWarn && Math.floor(now / 130) % 2 === 0;
      const bodyColor = flashWarn ? pal.warnTint : plat.color;

      g.save();
      if (plat.state === 'falling') {
        g.globalAlpha = 0.85;
      }

      if (plat.kind === 'sofa') {
        // Sandaran & lengan sofa
        g.fillStyle = bodyColor;
        roundRectPath(g, px + 8, py - 12, plat.w - 16, 16, 6);
        g.fill();
        g.strokeStyle = pal.ink;
        g.lineWidth = 2.5;
        g.stroke();

        roundRectPath(g, px, py, plat.w, plat.h, 7);
        g.fill();
        g.stroke();

        g.fillStyle = 'rgba(255,255,255,0.2)';
        roundRectPath(g, px + 10, py + 3, plat.w - 20, 6, 3);
        g.fill();

        // Lengan sofa kiri & kanan
        g.fillStyle = bodyColor;
        roundRectPath(g, px, py - 6, 16, plat.h + 4, 5);
        g.fill();
        g.stroke();
        roundRectPath(g, px + plat.w - 16, py - 6, 16, plat.h + 4, 5);
        g.fill();
        g.stroke();
      } else if (plat.kind === 'meja') {
        // Kaki meja
        g.fillStyle = '#523823';
        g.fillRect(px + 12, py + plat.h - 2, 10, 18);
        g.fillRect(px + plat.w - 22, py + plat.h - 2, 10, 18);

        g.fillStyle = bodyColor;
        roundRectPath(g, px, py, plat.w, plat.h, 5);
        g.fill();
        g.strokeStyle = pal.ink;
        g.lineWidth = 2.5;
        g.stroke();

        g.fillStyle = 'rgba(255,255,255,0.18)';
        g.fillRect(px + 6, py + 3, plat.w - 12, 4);
      } else if (plat.kind === 'rak') {
        // Penyangga dinding
        g.fillStyle = '#334155';
        g.beginPath();
        g.moveTo(px + 16, py + plat.h);
        g.lineTo(px + 28, py + plat.h);
        g.lineTo(px + 16, py + plat.h + 14);
        g.closePath();
        g.fill();
        g.beginPath();
        g.moveTo(px + plat.w - 16, py + plat.h);
        g.lineTo(px + plat.w - 28, py + plat.h);
        g.lineTo(px + plat.w - 16, py + plat.h + 14);
        g.closePath();
        g.fill();

        g.fillStyle = bodyColor;
        roundRectPath(g, px, py, plat.w, plat.h, 4);
        g.fill();
        g.strokeStyle = pal.ink;
        g.lineWidth = 2.5;
        g.stroke();

        // Aksen baut pada rak permanen (anchor)
        if (plat.anchor) {
          g.fillStyle = '#F4B41A';
          g.beginPath();
          g.arc(px + 12, py + plat.h * 0.5, 3, 0, Math.PI * 2);
          g.arc(px + plat.w - 12, py + plat.h * 0.5, 3, 0, Math.PI * 2);
          g.fill();
        }
      } else if (plat.kind === 'kursi') {
        g.fillStyle = '#4A3423';
        g.fillRect(px + 12, py + plat.h - 2, 8, 15);
        g.fillRect(px + plat.w - 20, py + plat.h - 2, 8, 15);

        g.fillStyle = bodyColor;
        roundRectPath(g, px, py, plat.w, plat.h, 6);
        g.fill();
        g.strokeStyle = pal.ink;
        g.lineWidth = 2.5;
        g.stroke();

        g.fillStyle = 'rgba(255,255,255,0.22)';
        roundRectPath(g, px + 8, py + 3, plat.w - 16, 5, 3);
        g.fill();
      } else {
        // Tumpukan kotak / peti kayu
        g.fillStyle = bodyColor;
        roundRectPath(g, px, py, plat.w, plat.h, 4);
        g.fill();
        g.strokeStyle = pal.ink;
        g.lineWidth = 2.5;
        g.stroke();

        g.strokeStyle = 'rgba(28, 39, 48, 0.36)';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(px + 8, py + 6);
        g.lineTo(px + plat.w - 8, py + plat.h - 6);
        g.moveTo(px + plat.w - 8, py + 6);
        g.lineTo(px + 8, py + plat.h - 6);
        g.stroke();
      }

      // Garis retak halus pada platform rapuh (fragile)
      if (plat.fragile && plat.state === 'solid') {
        const midX = px + plat.w * 0.5;
        g.strokeStyle = '#FFF8E8';
        g.lineWidth = 1.8;
        g.beginPath();
        g.moveTo(midX - 10, py + 2);
        g.lineTo(midX - 2, py + plat.h * 0.5);
        g.lineTo(midX + 6, py + plat.h * 0.38);
        g.lineTo(midX + 12, py + plat.h - 2);
        g.stroke();
      }

      // Bilah hitung mundur tipis saat mulai bergetar menjelang runtuh
      if (isWarn && plat.warnDuration > 0) {
        const frac = Math.max(0, Math.min(1, plat.warnTimer / plat.warnDuration));
        g.fillStyle = pal.ink;
        roundRectPath(g, px + 10, py - 9, plat.w - 20, 6, 3);
        g.fill();
        g.fillStyle = '#FFBE3B';
        roundRectPath(g, px + 11, py - 8, Math.max(3, (plat.w - 22) * frac), 4, 2);
        g.fill();
      }

      g.restore();
    }
  }

  _renderItems(g, now) {
    const pal = LAVA_CONFIG.palette;

    for (const it of this.sim.items) {
      const meta = LAVA_ITEMS[it.type];
      if (!meta) continue;
      const bob = Math.sin(now * 0.0055 + it.uid) * 4;
      const ix = it.x;
      const iy = it.y + bob;

      g.save();
      g.fillStyle = pal.cream;
      g.strokeStyle = pal.ink;
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(ix, iy, 16, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      g.fillStyle = meta.color;
      g.beginPath();
      g.arc(ix, iy, 12, 0, Math.PI * 2);
      g.fill();

      // Ikon vektor sederhana di dalam koin item
      g.strokeStyle = pal.ink;
      g.fillStyle = '#FFFFFF';
      g.lineWidth = 2;
      if (it.type === 'shield') {
        g.beginPath();
        g.moveTo(ix, iy - 7);
        g.lineTo(ix + 6, iy - 4);
        g.lineTo(ix + 5, iy + 3);
        g.lineTo(ix, iy + 8);
        g.lineTo(ix - 5, iy + 3);
        g.lineTo(ix - 6, iy - 4);
        g.closePath();
        g.fill();
        g.stroke();
      } else if (it.type === 'super_jump') {
        g.beginPath();
        g.moveTo(ix, iy - 7);
        g.lineTo(ix + 6, iy - 1);
        g.moveTo(ix, iy - 7);
        g.lineTo(ix - 6, iy - 1);
        g.moveTo(ix, iy);
        g.lineTo(ix + 6, iy + 6);
        g.moveTo(ix, iy);
        g.lineTo(ix - 6, iy + 6);
        g.stroke();
      } else {
        // Pembeku lava
        g.beginPath();
        g.moveTo(ix, iy - 7);
        g.lineTo(ix, iy + 7);
        g.moveTo(ix - 6, iy - 3.5);
        g.lineTo(ix + 6, iy + 3.5);
        g.moveTo(ix - 6, iy + 3.5);
        g.lineTo(ix + 6, iy - 3.5);
        g.stroke();
      }

      g.fillStyle = '#FFFFFF';
      g.font = '800 10px sans-serif';
      g.textAlign = 'center';
      g.fillText(meta.shortLabel, ix, iy - 20);
      g.restore();
    }
  }

  _renderPlayers(g, now) {
    const pal = LAVA_CONFIG.palette;
    const wallW = LAVA_CONFIG.world.wallMargin;
    const specY = LAVA_CONFIG.world.spectatorY;

    let leftSpecIdx = 0;
    let rightSpecIdx = 0;

    for (const p of this.sim.players) {
      if (p.status === 'eliminated') {
        // Gambar di balkon penonton pinggir layar
        const onLeft = p.slot % 2 === 0;
        const slotIdx = onLeft ? leftSpecIdx : rightSpecIdx;
        if (onLeft) leftSpecIdx += 1;
        else rightSpecIdx += 1;

        const sx = onLeft ? wallW + 30 + slotIdx * 48 : VIRTUAL_W - wallW - 30 - slotIdx * 48;
        const sy = specY - 14 + Math.sin(now * 0.004 + p.slot) * 2;

        g.save();
        g.globalAlpha = p.connected ? 0.85 : 0.45;
        g.fillStyle = p.color;
        g.strokeStyle = pal.ink;
        g.lineWidth = 2;
        roundRectPath(g, sx - 11, sy - 14, 22, 28, 8);
        g.fill();
        g.stroke();

        g.fillStyle = '#FFFFFF';
        g.beginPath();
        g.arc(sx - 3, sy - 4, 2.5, 0, Math.PI * 2);
        g.arc(sx + 4, sy - 4, 2.5, 0, Math.PI * 2);
        g.fill();

        g.fillStyle = 'rgba(28, 39, 48, 0.9)';
        roundRectPath(g, sx - 28, sy - 34, 56, 15, 5);
        g.fill();
        g.fillStyle = '#FFF8E8';
        g.font = '700 9.5px sans-serif';
        g.textAlign = 'center';
        g.fillText(p.name, sx, sy - 23, 52);
        g.restore();
        continue;
      }

      const isSinking = p.status === 'sinking';
      g.save();
      if (isSinking) {
        const sinkFrac = Math.max(0.15, p.sinkTimer / LAVA_CONFIG.player.sinkDurationSec);
        g.globalAlpha = sinkFrac;
      }

      const px = p.x;
      const py = p.y;
      const hw = p.w * 0.5;
      const hh = p.h * 0.5;

      // Aura item aktif di belakang karakter
      if (!isSinking && p.activeItem) {
        if (p.activeItem.type === 'shield') {
          g.strokeStyle = '#38BDF8';
          g.fillStyle = 'rgba(56, 189, 248, 0.2)';
          g.lineWidth = 3;
          g.beginPath();
          g.arc(px, py, 29, 0, Math.PI * 2);
          g.fill();
          g.stroke();
        } else if (p.activeItem.type === 'super_jump') {
          g.strokeStyle = '#3BD16F';
          g.lineWidth = 3;
          g.beginPath();
          g.arc(px, py + hh - 2, 18 + Math.sin(now * 0.01) * 2, Math.PI, Math.PI * 2);
          g.stroke();
        }
      }

      // Gelombang dorongan saat tombol DORONG aktif
      if (!isSinking && p.pushAnimTimer > 0) {
        const arcX = px + p.facing * (hw + 14);
        g.strokeStyle = '#FFD166';
        g.lineWidth = 4;
        g.beginPath();
        if (p.facing > 0) {
          g.arc(arcX - 10, py, 20, -Math.PI * 0.38, Math.PI * 0.38);
        } else {
          g.arc(arcX + 10, py, 20, Math.PI * 0.62, Math.PI * 1.38);
        }
        g.stroke();
      }

      // Kaki kecil yang bergerak saat berjalan
      const walkSwing = p.grounded && Math.abs(p.vx) > 24 ? Math.sin(now * 0.025 + p.slot) * 4 : 0;
      g.fillStyle = pal.ink;
      roundRectPath(g, px - 10 + walkSwing, py + hh - 6, 8, 7, 3);
      g.fill();
      roundRectPath(g, px + 2 - walkSwing, py + hh - 6, 8, 7, 3);
      g.fill();

      // Badan karakter datar berwarna
      g.fillStyle = p.color;
      g.strokeStyle = p.stunTimer > 0 ? '#FFFFFF' : pal.ink;
      g.lineWidth = 2.8;
      roundRectPath(g, px - hw, py - hh, p.w, p.h - 4, 11);
      g.fill();
      g.stroke();

      // Wajah menghadap arah gerak
      const eyeOffset = p.facing * 4.5;
      g.fillStyle = '#FFFFFF';
      g.beginPath();
      g.arc(px + eyeOffset - 4.5, py - 5, 4.2, 0, Math.PI * 2);
      g.arc(px + eyeOffset + 4.5, py - 5, 4.2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = pal.ink;
      g.beginPath();
      g.arc(px + eyeOffset - 4.5 + p.facing * 1.4, py - 5, 2, 0, Math.PI * 2);
      g.arc(px + eyeOffset + 4.5 + p.facing * 1.4, py - 5, 2, 0, Math.PI * 2);
      g.fill();

      // Label nama di atas kepala
      if (!isSinking) {
        const tagW = Math.min(118, Math.max(54, p.name.length * 7.5 + 22));
        g.fillStyle = 'rgba(20, 34, 46, 0.9)';
        roundRectPath(g, px - tagW * 0.5, py - hh - 24, tagW, 18, 6);
        g.fill();
        g.fillStyle = '#FFF8E8';
        g.font = '800 10.5px sans-serif';
        g.textAlign = 'center';
        g.fillText(`P${p.slot + 1} ${p.name}`, px, py - hh - 11.5, tagW - 8);

        if (p.activeItem) {
          const itemMeta = LAVA_ITEMS[p.activeItem.type];
          if (itemMeta) {
            const label = p.activeItem.timeLeft > 0
              ? `${itemMeta.shortLabel} ${Math.ceil(p.activeItem.timeLeft)}s`
              : itemMeta.shortLabel;
            g.fillStyle = itemMeta.color;
            roundRectPath(g, px - 32, py - hh - 41, 64, 14, 4);
            g.fill();
            g.fillStyle = pal.ink;
            g.font = '800 9px sans-serif';
            g.fillText(label, px, py - hh - 31);
          }
        }
      }

      g.restore();
    }
  }

  _renderLava(g, now) {
    const pal = LAVA_CONFIG.palette;
    const lCfg = LAVA_CONFIG.lava;
    const isFrozen = this.sim.lavaFreezeTimer > 0;
    const baseLavaY = this.sim.lavaY;
    const timeSec = now * 0.001;

    g.save();
    // Gelombang utama lava
    g.beginPath();
    g.moveTo(0, VIRTUAL_H);
    g.lineTo(0, baseLavaY);
    for (let x = 0; x <= VIRTUAL_W; x += 24) {
      const wave = isFrozen
        ? Math.sin(x * lCfg.waveFreq) * 2
        : Math.sin(x * lCfg.waveFreq + timeSec * lCfg.waveSpeed) * lCfg.waveAmp;
      g.lineTo(x, baseLavaY + wave);
    }
    g.lineTo(VIRTUAL_W, VIRTUAL_H);
    g.closePath();
    g.fillStyle = isFrozen ? pal.lavaIce : pal.lavaCore;
    g.fill();

    // Lapisan dalam lava
    g.beginPath();
    g.moveTo(0, VIRTUAL_H);
    g.lineTo(0, baseLavaY + 18);
    for (let x = 0; x <= VIRTUAL_W; x += 32) {
      const wave2 = isFrozen
        ? Math.cos(x * lCfg.waveFreq) * 2
        : Math.cos(x * lCfg.waveFreq * 1.2 - timeSec * (lCfg.waveSpeed * 0.8)) * 5;
      g.lineTo(x, baseLavaY + 20 + wave2);
    }
    g.lineTo(VIRTUAL_W, VIRTUAL_H);
    g.closePath();
    g.fillStyle = isFrozen ? pal.lavaIceDeep : pal.lavaDeep;
    g.fill();

    // Garis puncak gelombang
    g.beginPath();
    for (let x = 0; x <= VIRTUAL_W; x += 24) {
      const wave = isFrozen
        ? Math.sin(x * lCfg.waveFreq) * 2
        : Math.sin(x * lCfg.waveFreq + timeSec * lCfg.waveSpeed) * lCfg.waveAmp;
      if (x === 0) g.moveTo(x, baseLavaY + wave);
      else g.lineTo(x, baseLavaY + wave);
    }
    g.strokeStyle = isFrozen ? '#E0F2FE' : pal.lavaCrest;
    g.lineWidth = 4;
    g.stroke();

    // 8 gelembung lava ringan
    if (!isFrozen) {
      g.fillStyle = pal.lavaCrest;
      for (let i = 0; i < 8; i += 1) {
        const bx = ((i * 157 + timeSec * 22) % (VIRTUAL_W - 100)) + 50;
        const phase = (timeSec * 1.4 + i * 0.7) % 1;
        const by = baseLavaY + 28 - phase * 24;
        const rad = Math.max(2, 6 - phase * 4);
        g.beginPath();
        g.arc(bx, by, rad, 0, Math.PI * 2);
        g.fill();
      }
    }

    g.restore();
  }

  _renderSparks(g) {
    for (const sp of this.sparks) {
      const alpha = Math.max(0, Math.min(1, sp.life / sp.maxLife));
      g.save();
      g.globalAlpha = alpha;
      g.fillStyle = sp.color;
      g.beginPath();
      g.arc(sp.x, sp.y, 7 * (1.2 - alpha * 0.4), 0, Math.PI * 2);
      g.fill();
      if (sp.text) {
        g.font = '800 14px sans-serif';
        g.textAlign = 'center';
        g.lineWidth = 3;
        g.strokeStyle = '#1C2730';
        g.strokeText(sp.text, sp.x, sp.y - 10);
        g.fillStyle = sp.color;
        g.fillText(sp.text, sp.x, sp.y - 10);
      }
      g.restore();
    }
  }

  _renderTopHud(g, now) {
    const pal = LAVA_CONFIG.palette;
    g.fillStyle = pal.hudBarBg;
    g.fillRect(0, 0, VIRTUAL_W, HUD_H);
    g.fillStyle = '#0B1720';
    g.fillRect(0, HUD_H - 3, VIRTUAL_W, 3);

    // Kiri: Nomor ronde & nama peta ruangan
    g.fillStyle = pal.gold;
    roundRectPath(g, 14, 13, 128, 38, 9);
    g.fill();
    g.strokeStyle = pal.ink;
    g.lineWidth = 2;
    g.stroke();

    g.fillStyle = pal.ink;
    g.font = '800 15px sans-serif';
    g.textAlign = 'center';
    g.fillText(`RONDE ${this.sim.roundNum}/${this.sim.totalRounds}`, 78, 37);

    g.textAlign = 'left';
    g.fillStyle = '#FFF8E8';
    g.font = '800 15px sans-serif';
    g.fillText(this.sim.currentMap.name, 156, 30);

    if (this.sim.lavaFreezeTimer > 0) {
      g.fillStyle = pal.lavaIce;
      g.font = '800 12.5px sans-serif';
      g.fillText(`LAVA BEKU: ${this.sim.lavaFreezeTimer.toFixed(1)}s`, 156, 49);
    } else if (this.sim.roundElapsed >= LAVA_CONFIG.lava.riseDelaySec) {
      const blink = Math.floor(now / 320) % 2 === 0;
      g.fillStyle = blink ? '#FFBE3B' : '#FF784E';
      g.font = '800 12.5px sans-serif';
      g.fillText('LAVA SEDANG NAIK!', 156, 49);
    } else {
      g.fillStyle = '#9FC2D4';
      g.font = '700 12.5px sans-serif';
      g.fillText('Cari pijakan paling tinggi!', 156, 49);
    }

    // Kanan: Skor dan status tiap pemain
    const players = this.sim.players;
    const pillW = 196;
    const gap = 8;
    let sx = VIRTUAL_W - 14 - players.length * (pillW + gap) + gap;

    for (const p of players) {
      const alive = p.status === 'alive';
      g.fillStyle = alive ? '#1B3140' : '#14212B';
      roundRectPath(g, sx, 11, pillW, 42, 9);
      g.fill();
      g.strokeStyle = alive ? p.color : '#475569';
      g.lineWidth = 2.5;
      g.stroke();

      g.fillStyle = p.color;
      g.beginPath();
      g.arc(sx + 18, 32, 8, 0, Math.PI * 2);
      g.fill();

      g.textAlign = 'left';
      g.fillStyle = alive ? '#FFF8E8' : '#94A3B8';
      g.font = '800 12.5px sans-serif';
      g.fillText(p.name, sx + 32, 28, pillW - 92);

      g.fillStyle = alive ? '#86EFAC' : '#FCA5A5';
      g.font = '700 10.5px sans-serif';
      const stLabel = !p.connected ? 'OFFLINE' : alive ? 'BERTAHAN' : 'PENONTON';
      g.fillText(stLabel, sx + 32, 43);

      g.textAlign = 'right';
      g.fillStyle = '#FFD166';
      g.font = '800 15px sans-serif';
      g.fillText(`${p.matchScore} pts`, sx + pillW - 10, 36);

      sx += pillW + gap;
    }
  }

  _renderCountdownBanner(g) {
    if (this.sim.phase !== 'countdown' || this.tutorialOpen) return;
    const val = Math.max(1, Math.ceil(this.sim.phaseTimer));
    const pal = LAVA_CONFIG.palette;

    g.save();
    g.fillStyle = 'rgba(18, 34, 46, 0.86)';
    roundRectPath(g, VIRTUAL_W * 0.5 - 180, 145, 360, 82, 16);
    g.fill();
    g.strokeStyle = pal.gold;
    g.lineWidth = 3;
    g.stroke();

    g.fillStyle = '#FFF8E8';
    g.font = '800 16px sans-serif';
    g.textAlign = 'center';
    g.fillText(`RONDE ${this.sim.roundNum} - ${this.sim.currentMap.name.toUpperCase()}`, VIRTUAL_W * 0.5, 175);

    g.fillStyle = pal.gold;
    g.font = '800 30px sans-serif';
    g.fillText(`SIAP... ${val}`, VIRTUAL_W * 0.5, 212);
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

export default new LantaiLavaGame();
