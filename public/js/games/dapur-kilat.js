import { DAPUR_CONFIG, DAPUR_INGREDIENTS, DAPUR_RECIPES } from './dapur-config.js';
import { DapurSimulation } from './dapur-sim.js';

const VIRTUAL_W = DAPUR_CONFIG.grid.cols * DAPUR_CONFIG.grid.tileSize;
const HUD_TOP_H = DAPUR_CONFIG.grid.hudTopHeight;
const KITCHEN_H = DAPUR_CONFIG.grid.rows * DAPUR_CONFIG.grid.tileSize;
const VIRTUAL_H = HUD_TOP_H + KITCHEN_H;
const SIDE_HUD_W = 240;
const SIDE_GAP = 8;
const MAX_POPUPS = 18;

function formatMMSS(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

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
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + dur);
      }
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(audioBus.sfxGain);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Abaikan error WebAudio bila konteks audio belum aktif.
    }
  }

  return {
    grab: () => tone(380, 520, 0.055, 'triangle', 0.11),
    drop: () => tone(310, 220, 0.05, 'triangle', 0.1),
    chopTick: () => tone(240, 140, 0.045, 'square', 0.08),
    chopDone: () => {
      tone(520, 680, 0.08, 'triangle', 0.13);
      tone(780, 920, 0.09, 'triangle', 0.12, 0.055);
    },
    washTick: () => tone(620, 840, 0.06, 'sine', 0.08),
    washDone: () => tone(680, 1020, 0.13, 'triangle', 0.13),
    cookDone: () => {
      tone(587, 587, 0.09, 'triangle', 0.14);
      tone(880, 880, 0.16, 'triangle', 0.14, 0.085);
    },
    warn: () => {
      tone(740, 640, 0.09, 'sawtooth', 0.09);
      tone(740, 640, 0.09, 'sawtooth', 0.09, 0.12);
    },
    burnt: () => tone(210, 85, 0.34, 'sawtooth', 0.15),
    orderNew: () => tone(660, 880, 0.11, 'sine', 0.1),
    serveOk: () => {
      tone(523, 523, 0.09, 'triangle', 0.15);
      tone(659, 659, 0.09, 'triangle', 0.15, 0.075);
      tone(1046, 1046, 0.2, 'triangle', 0.16, 0.15);
    },
    serveFail: () => tone(280, 130, 0.24, 'sawtooth', 0.14),
    trash: () => tone(260, 150, 0.08, 'triangle', 0.1)
  };
}

/**
 * 2D top-down cooperative cooking game adapter for POJOK ARKADE.
 */
class DapurKilatGame {
  constructor() {
    this.id = 'dapur-kilat';
    this.name = 'DAPUR KILAT';
    this.ctx = null;
    this.canvas = null;
    this.g = null;
    this.fx = null;
    this.sim = null;

    this.running = false;
    this.paused = false;
    this.finished = false;
    this.destroyed = false;

    this.viewW = 1280;
    this.viewH = 720;
    this.dpr = 1;
    this.popups = [];
    this.stateSyncAccum = 0;
    this.lastSentStateSig = new Map();
    this.phoneControlledIds = new Set();
    this.tutorialOpen = true;
    this.tutorialOpenedAt = 0;
    this.lastHintText = '';
    this.hudEls = null;

    this.keys = { up: false, down: false, left: false, right: false, grab: false, action: false };
    this.boundKeyDown = null;
    this.boundKeyUp = null;
    this.boundResize = null;
  }

  async init(ctx) {
    this.ctx = ctx;
    this.canvas = ctx.canvas;
    this.g = this.canvas.getContext('2d');
    this.fx = createAudioFx(ctx.audio);

    this.destroyed = false;
    this.running = false;
    this.paused = false;
    this.finished = false;
    this.popups = [];
    this.stateSyncAccum = 0;
    this.lastSentStateSig.clear();
    this.phoneControlledIds.clear();
    this.tutorialOpen = true;
    this.tutorialOpenedAt = performance.now();
    this.lastHintText = '';
    this.keys = { up: false, down: false, left: false, right: false, grab: false, action: false };

    const mapId = ctx.config?.mapId || 'dapur-terbuka';
    this.sim = new DapurSimulation(mapId, ctx.players || [], DAPUR_CONFIG);

    this._buildHudOverlay();
    this.bindEvents();
    this.resizeCanvas();
  }

  _buildHudOverlay() {
    const host = this.ctx?.hudContainer;
    if (!host) return;
    host.innerHTML = '';

    const tools = document.createElement('div');
    tools.className = 'dk-hud-tools';
    const guideBtn = document.createElement('button');
    guideBtn.type = 'button';
    guideBtn.id = 'dk-btn-guide';
    guideBtn.className = 'dk-btn-guide';
    guideBtn.textContent = '? Panduan';
    guideBtn.addEventListener('click', () => {
      this._setTutorialOpen(!this.tutorialOpen);
    });
    tools.appendChild(guideBtn);

    const liveHintEl = document.createElement('div');
    liveHintEl.id = 'dk-live-hint';
    liveHintEl.className = 'dk-live-hint';
    liveHintEl.hidden = true;

    const backdrop = document.createElement('div');
    backdrop.id = 'dk-tutorial-modal';
    backdrop.className = 'dk-tutorial-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'dk-tut-title');

    const card = document.createElement('div');
    card.className = 'dk-tutorial-card';

    const head = document.createElement('div');
    head.className = 'dk-tut-head';
    const title = document.createElement('h2');
    title.id = 'dk-tut-title';
    title.className = 'dk-tut-title';
    title.textContent = `Cara Main DAPUR KILAT (Lv.${this.sim.levelNumber}: ${this.sim.mapDef.name})`;
    const badge = document.createElement('span');
    badge.className = 'dk-tut-pause-badge';
    badge.textContent = 'Waktu Dijeda Selama Panduan Dibuka';
    head.append(title, badge);

    const ctrlRow = document.createElement('div');
    ctrlRow.className = 'dk-tut-controls-row';
    const mkCtrl = (pillText, cls, descText) => {
      const box = document.createElement('div');
      box.className = 'dk-tut-ctrl-box';
      const pill = document.createElement('span');
      pill.className = `dk-tut-key-pill ${cls}`;
      pill.textContent = pillText;
      const p = document.createElement('p');
      p.className = 'dk-tut-ctrl-desc';
      p.textContent = descText;
      box.append(pill, p);
      return box;
    };
    ctrlRow.append(
      mkCtrl('AMBIL / TARUH', 'is-grab', 'Tekan sekali untuk ambil bahan, taruh di meja/kompor, rakit ke piring/panci, atau sajikan di SAJI.'),
      mkCtrl('AKSI (Tahan)', 'is-action', 'Berdiri tangan kosong di depan papan POTONG untuk memotong bahan, atau di depan bak CUCI untuk mencuci piring kotor.')
    );

    const recipeGrid = document.createElement('div');
    recipeGrid.className = 'dk-tut-recipes-grid';
    const stepsDetail = {
      salad: [
        'Ambil SELADA & TOMAT mentah',
        'Taruh di POTONG, tahan AKSI hingga terpotong',
        'Ambil PIRING, gabung keduanya, antarkan ke SAJI'
      ],
      soup: [
        'Potong BAWANG & TOMAT di papan POTONG',
        'Masukkan keduanya ke PANCI perak di KOMPOR',
        'Tunggu matang, tuang ke PIRING, lalu ke SAJI'
      ],
      burger: [
        'Potong SELADA; potong DAGING lalu masak di KOMPOR',
        'Ambil ROTI (tidak perlu dipotong atau dimasak)',
        'Gabung Roti + Daging + Selada di PIRING -> SAJI'
      ]
    };
    for (const r of DAPUR_RECIPES) {
      const rc = document.createElement('div');
      rc.className = 'dk-tut-recipe-card';
      rc.style.setProperty('--recipe-accent', r.accent);
      const rName = document.createElement('div');
      rName.className = 'dk-tut-recipe-name';
      rName.textContent = r.name;
      const ol = document.createElement('ol');
      ol.className = 'dk-tut-recipe-steps';
      for (const s of stepsDetail[r.id] || []) {
        const li = document.createElement('li');
        li.textContent = s;
        ol.appendChild(li);
      }
      rc.append(rName, ol);
      recipeGrid.appendChild(rc);
    }

    const tipsBox = document.createElement('div');
    tipsBox.className = 'dk-tut-tips';
    tipsBox.textContent = 'Catatan penting: Jaga PANCI dan DAGING di KOMPOR jangan sampai GOSONG (buang di BUANG bila gosong). Setelah SAJI, ambil piring dari KOTOR lalu cuci di bak CUCI.';

    const foot = document.createElement('div');
    foot.className = 'dk-tut-foot';
    const note = document.createElement('p');
    note.className = 'dk-tut-foot-note';
    note.textContent = 'Tekan tombol AMBIL / TARUH atau AKSI di HP, atau klik di laptop untuk mulai.';
    const startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.id = 'dk-btn-start';
    startBtn.className = 'btn btn-primary dk-btn-start';
    startBtn.textContent = 'Mulai Masak!';
    startBtn.addEventListener('click', () => {
      this._setTutorialOpen(false);
    });
    foot.append(note, startBtn);

    card.append(head, ctrlRow, recipeGrid, tipsBox, foot);
    backdrop.appendChild(card);
    host.append(liveHintEl, tools, backdrop);

    this.hudEls = { backdrop, liveHintEl, guideBtn, startBtn };
    this._setTutorialOpen(true);
  }

  _setTutorialOpen(open) {
    this.tutorialOpen = Boolean(open);
    if (this.tutorialOpen) {
      this.tutorialOpenedAt = performance.now();
    } else if (this.sim) {
      for (const p of this.sim.players) {
        p.input = { x: 0, y: 0, grab: false, action: false };
        p.prevGrab = false;
      }
      this.fx?.serveOk?.();
    }
    if (this.hudEls?.backdrop) {
      this.hudEls.backdrop.hidden = !this.tutorialOpen;
    }
    if (this.hudEls?.guideBtn) {
      this.hudEls.guideBtn.textContent = this.tutorialOpen ? 'Tutup Panduan' : '? Panduan';
    }
    this._syncLiveHintUi();
    this._pushControllerStates(true);
  }

  _syncLiveHintUi() {
    if (!this.hudEls?.liveHintEl || !this.sim) return;
    if (this.tutorialOpen || this.paused || this.finished) {
      this.hudEls.liveHintEl.hidden = true;
      return;
    }
    const hint = this.sim.getLiveHint();
    if (!hint) {
      this.hudEls.liveHintEl.hidden = true;
      return;
    }
    if (hint !== this.lastHintText) {
      this.lastHintText = hint;
      this.hudEls.liveHintEl.textContent = hint;
    }
    this.hudEls.liveHintEl.hidden = false;
  }

  bindEvents() {
    this.boundResize = () => this.resizeCanvas();
    window.addEventListener('resize', this.boundResize);

    const setKey = (code, pressed) => {
      if (code === 'KeyW' || code === 'ArrowUp') this.keys.up = pressed;
      else if (code === 'KeyS' || code === 'ArrowDown') this.keys.down = pressed;
      else if (code === 'KeyA' || code === 'ArrowLeft') this.keys.left = pressed;
      else if (code === 'KeyD' || code === 'ArrowRight') this.keys.right = pressed;
      else if (code === 'KeyE' || code === 'Space') this.keys.grab = pressed;
      else if (code === 'KeyF' || code === 'ShiftLeft' || code === 'ShiftRight') this.keys.action = pressed;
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
    this._syncLiveHintUi();
  }

  resume() {
    this.paused = false;
    this._syncLiveHintUi();
  }

  onPlayersSync(players) {
    if (!this.sim) return;
    this.sim.syncPlayers(players);
  }

  onInput(playerId, input) {
    if (!this.sim || !this.running || this.paused) return;
    this.phoneControlledIds.add(playerId);
    if (this.tutorialOpen) {
      const graceMs = (DAPUR_CONFIG.timings.tutorialDismissGraceSec ?? 0.7) * 1000;
      if ((input?.grab || input?.action) && performance.now() - this.tutorialOpenedAt >= graceMs) {
        this._setTutorialOpen(false);
      }
      return;
    }
    this.sim.setPlayerInput(playerId, input);
  }

  _applyKeyboardFallback() {
    const p0 = this.sim?.players?.[0];
    if (!p0 || !p0.connected) return;
    const anyKey =
      this.keys.up || this.keys.down || this.keys.left || this.keys.right || this.keys.grab || this.keys.action;
    if (!anyKey && this.phoneControlledIds.has(p0.id)) return;
    if (anyKey) this.phoneControlledIds.delete(p0.id);
    if (!this.phoneControlledIds.has(p0.id)) {
      this.sim.setPlayerInput(p0.id, {
        x: (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0),
        y: (this.keys.down ? 1 : 0) - (this.keys.up ? 1 : 0),
        grab: this.keys.grab,
        action: this.keys.action
      });
    }
  }

  _spawnPopup(text, x, y, color = '#FFF8E8') {
    if (this.popups.length >= MAX_POPUPS) {
      this.popups.shift();
    }
    this.popups.push({ text, x, y, color, life: 1.05, maxLife: 1.05 });
  }

  _handleSimEvents(events) {
    for (const ev of events) {
      if (ev.type === 'grab') this.fx.grab();
      else if (ev.type === 'drop') this.fx.drop();
      else if (ev.type === 'trash') {
        this.fx.trash();
        this._spawnPopup('Dibuang', ev.x, ev.y - 12, '#FCD34D');
      } else if (ev.type === 'chop_tick') {
        this.fx.chopTick();
      } else if (ev.type === 'chop_done') {
        this.fx.chopDone();
        this._spawnPopup('Terpotong!', ev.x, ev.y - 18, '#9DF09E');
        if (ev.playerId) this.ctx.net.sendHaptic(ev.playerId, 'chop_done');
      } else if (ev.type === 'wash_tick') {
        this.fx.washTick();
      } else if (ev.type === 'wash_done') {
        this.fx.washDone();
        this._spawnPopup('+1 Piring', ev.x, ev.y - 18, '#A6E3FF');
        if (ev.playerId) this.ctx.net.sendHaptic(ev.playerId, 'wash_done');
      } else if (ev.type === 'cook_done') {
        this.fx.cookDone();
        this._spawnPopup('Matang!', ev.x, ev.y - 20, '#9DF09E');
      } else if (ev.type === 'burn_warn') {
        this.fx.warn();
        this._spawnPopup('HAMPIR GOSONG!', ev.x, ev.y - 22, '#FBBF24');
      } else if (ev.type === 'burnt') {
        this.fx.burnt();
        this._spawnPopup('GOSONG!', ev.x, ev.y - 24, '#FF6B6B');
      } else if (ev.type === 'order_new') {
        this.fx.orderNew();
      } else if (ev.type === 'serve_ok') {
        this.fx.serveOk();
        this._spawnPopup(`+${ev.points}`, ev.x, ev.y - 18, '#86EFAC');
        if (ev.playerId) this.ctx.net.sendHaptic(ev.playerId, 'serve_ok');
      } else if (ev.type === 'serve_fail') {
        this.fx.serveFail();
        this._spawnPopup(`${ev.points} Pesanan Salah`, ev.x, ev.y - 18, '#FCA5A5');
        if (ev.playerId) this.ctx.net.sendHaptic(ev.playerId, 'serve_fail');
      } else if (ev.type === 'order_expired') {
        this.fx.serveFail();
        this._spawnPopup(`${ev.points} Hangus!`, VIRTUAL_W * 0.5, 130, '#FCA5A5');
      }
    }
  }

  _pushControllerStates(force = false) {
    if (!this.sim || !this.ctx?.net) return;
    const statesToSend = {};
    let hasAny = false;
    for (const p of this.sim.players) {
      if (!p.connected) continue;
      const st = this.tutorialOpen
        ? {
            holdingLabel: 'Baca Panduan di Layar',
            score: this.sim.score,
            timeLeftSec: Math.ceil(this.sim.timeLeft),
            grabHint: 'MULAI MASAK!',
            actionHint: 'MULAI MASAK!',
            canAction: true
          }
        : this.sim.getControllerState(p.id);
      if (!st) continue;
      const sig = `${st.holdingLabel}|${st.score}|${st.timeLeftSec}|${st.grabHint}|${st.actionHint}|${st.canAction ? 1 : 0}`;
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
    this._syncLiveHintUi();

    for (let i = this.popups.length - 1; i >= 0; i -= 1) {
      const pop = this.popups[i];
      pop.life -= dt;
      pop.y -= 28 * dt;
      if (pop.life <= 0) this.popups.splice(i, 1);
    }

    this.stateSyncAccum += dt;
    if (this.stateSyncAccum >= DAPUR_CONFIG.player.stateSyncIntervalSec) {
      this.stateSyncAccum = 0;
      this._pushControllerStates(false);
    }

    if (this.sim.finished && !this.finished) {
      this.finished = true;
      this._pushControllerStates(true);
      const summary = this.sim.getSummary();
      const ranking = this.sim.players.map((p) => p.id);
      const points = {};
      for (const p of this.sim.players) {
        points[p.id] = summary.sessionPoints;
      }
      const rows = this.sim.players.map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        detail: `${summary.ordersSuccess} sajian | Skor Tim ${summary.score}`
      }));

      this.ctx.finish({
        ranking,
        points,
        summary: {
          isCoop: true,
          won: summary.stars >= 1,
          stars: summary.stars,
          level: summary.level,
          hasNextLevel: summary.hasNextLevel,
          mapId: summary.mapId,
          mapName: summary.mapName,
          teamScore: summary.score,
          ordersSuccess: summary.ordersSuccess,
          ordersFailed: summary.ordersFailed,
          thresholds: summary.thresholds,
          headline: `Lv.${summary.level} (${summary.stars}/3 Bintang) - Skor Tim ${summary.score}`,
          rows
        }
      });
    }
  }

  render(now) {
    if (!this.g || !this.sim) return;
    const g = this.g;
    const pal = DAPUR_CONFIG.palette;

    g.save();
    g.scale(this.dpr, this.dpr);
    g.fillStyle = pal.bgOuter;
    g.fillRect(0, 0, this.viewW, this.viewH);

    // Gunakan tata letak menyamping pada layar lebar agar area dapur tampil jauh lebih besar.
    const isWide = (this.viewW / Math.max(1, this.viewH)) >= 1.45;
    const sceneW = isWide ? (SIDE_HUD_W + SIDE_GAP + VIRTUAL_W) : VIRTUAL_W;
    const sceneH = isWide ? KITCHEN_H : VIRTUAL_H;
    const padX = 4;
    const padTop = 4;
    const padBottom = 38;
    const availW = Math.max(200, this.viewW - padX * 2);
    const availH = Math.max(200, this.viewH - padTop - padBottom);
    const scale = Math.min(availW / sceneW, availH / sceneH);
    const ox = padX + (availW - sceneW * scale) * 0.5;
    const oy = padTop + (availH - sceneH * scale) * 0.5;

    g.translate(ox, oy);
    g.scale(scale, scale);

    if (isWide) {
      this._renderOrderSidebar(g, now);
      g.translate(SIDE_HUD_W + SIDE_GAP, 0);
    } else {
      this._renderOrderHeader(g, now);
      g.translate(0, HUD_TOP_H);
    }

    this._renderFloorAndRails(g);
    this._renderTargetHighlights(g);
    this._renderStations(g, now);
    this._renderMovingCounters(g, now);
    this._renderChefs(g, now);
    this._renderPopups(g);

    g.restore();
  }

  _drawScoreSummary(g, rx, ry, rw, rh, now) {
    g.fillStyle = '#0D1E28';
    roundRectPath(g, rx, ry, rw, rh, 9);
    g.fill();
    g.strokeStyle = '#577A8D';
    g.lineWidth = 2;
    g.stroke();

    const large = rh >= 94;
    g.textAlign = 'left';
    g.fillStyle = '#FFD166';
    g.font = large ? '800 20px sans-serif' : '800 18px sans-serif';
    g.fillText(`SKOR ${this.sim.score}`, rx + 12, ry + 27);

    const lowTime = this.sim.timeLeft <= 20;
    g.textAlign = 'right';
    g.fillStyle = lowTime && Math.floor(now / 300) % 2 === 0 ? '#FF6B6B' : '#FFF8E8';
    g.font = large ? '800 22px sans-serif' : '800 20px sans-serif';
    g.fillText(formatMMSS(this.sim.timeLeft), rx + rw - 12, ry + 28);

    g.textAlign = 'left';
    g.fillStyle = '#86EFAC';
    g.font = large ? '800 13px sans-serif' : '800 12px sans-serif';
    g.fillText(`Sukses: ${this.sim.ordersSuccess}`, rx + 12, ry + 54);

    g.textAlign = 'right';
    g.fillStyle = '#FCA5A5';
    g.fillText(`Gagal: ${this.sim.ordersFailed}`, rx + rw - 12, ry + 54);

    g.textAlign = 'left';
    g.fillStyle = '#C7DCE6';
    g.font = large ? '700 11.5px sans-serif' : '700 11px sans-serif';
    const tierShort = String(this.sim.mapDef.tag || '').replace(/^LV\s*\d+\s*-\s*/i, '');
    g.fillText(`Lv.${this.sim.levelNumber}: ${this.sim.mapDef.name} (${tierShort})`, rx + 12, ry + rh - 14, rw - 24);
  }

  _drawOrderCard(g, ord, cx, cy, cardW, cardH, now) {
    const pal = DAPUR_CONFIG.palette;
    const recipe = DAPUR_RECIPES.find((r) => r.id === ord.recipeId) || DAPUR_RECIPES[0];
    const frac = clampRatio(ord.timeLeft / Math.max(1, ord.totalTime));
    const urgent = frac <= DAPUR_CONFIG.orders.urgentRatio;
    const pulseRed = urgent && Math.floor(now / 260) % 2 === 0;
    const spacious = cardH >= 96;

    g.fillStyle = pulseRed ? '#FFF0F0' : pal.cream;
    roundRectPath(g, cx, cy, cardW, cardH, 9);
    g.fill();
    g.strokeStyle = urgent ? pal.dangerRed : pal.wallFrame;
    g.lineWidth = urgent ? 3 : 2.5;
    g.stroke();

    const hdrH = spacious ? 24 : 20;
    g.fillStyle = recipe.accent;
    roundRectPath(g, cx + 2, cy + 2, cardW - 4, hdrH, 6);
    g.fill();

    const hdrBaseY = cy + (spacious ? 18 : 15);
    g.fillStyle = '#FFFFFF';
    g.font = spacious ? '800 12.5px sans-serif' : '800 11px sans-serif';
    g.textAlign = 'left';
    g.fillText(recipe.shortLabel, cx + 8, hdrBaseY, cardW - 56);

    g.fillStyle = urgent ? '#FFE066' : '#FFF8E8';
    g.font = spacious ? '800 12px sans-serif' : '800 10.5px sans-serif';
    g.textAlign = 'right';
    g.fillText(formatMMSS(ord.timeLeft), cx + cardW - 7, hdrBaseY);

    const steps = Array.isArray(recipe.cardSteps) && recipe.cardSteps.length > 0
      ? recipe.cardSteps
      : recipe.tokens;
    const firstStepY = cy + (spacious ? 41 : 33);
    const rowStep = spacious ? 15.5 : 13;
    const dotR = spacious ? 4.8 : 4.2;
    g.font = spacious ? '800 11.8px sans-serif' : '800 10px sans-serif';

    for (let i = 0; i < steps.length; i += 1) {
      const sy = firstStepY + i * rowStep;
      g.fillStyle = steps[i].color;
      g.beginPath();
      g.arc(cx + 13, sy - 3.5, dotR, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = pal.ink;
      g.lineWidth = 1.2;
      g.stroke();

      g.fillStyle = pal.ink;
      g.textAlign = 'left';
      g.fillText(steps[i].label, cx + 22, sy, cardW - 28);
    }

    const barH = spacious ? 12 : 10;
    const barY = cy + cardH - barH - (spacious ? 7 : 6);
    g.fillStyle = '#D5CBB8';
    roundRectPath(g, cx + 8, barY, cardW - 16, barH, 5);
    g.fill();
    const barColor = frac > 0.5 ? pal.okGreen : frac > 0.28 ? pal.warnAmber : pal.dangerRed;
    g.fillStyle = barColor;
    roundRectPath(g, cx + 8, barY, Math.max(4, (cardW - 16) * frac), barH, 5);
    g.fill();
    g.strokeStyle = pal.ink;
    g.lineWidth = 1.5;
    roundRectPath(g, cx + 8, barY, cardW - 16, barH, 5);
    g.stroke();
  }

  _renderOrderSidebar(g, now) {
    const pal = DAPUR_CONFIG.palette;
    g.fillStyle = pal.hudBarBg;
    roundRectPath(g, 0, 0, SIDE_HUD_W, KITCHEN_H, 12);
    g.fill();
    g.strokeStyle = pal.wallFrame;
    g.lineWidth = 3;
    g.stroke();

    this._drawScoreSummary(g, 8, 8, SIDE_HUD_W - 16, 96, now);

    const startY = 112;
    const availH = KITCHEN_H - startY - 8;
    const visibleCount = Math.max(1, Math.min(5, this.sim.orders.length));
    const cardGap = 6;
    const cardH = Math.min(112, Math.floor((availH - (visibleCount - 1) * cardGap) / visibleCount));
    const cardW = SIDE_HUD_W - 16;

    if (this.sim.orders.length === 0) {
      g.fillStyle = '#B8D4E3';
      g.font = '700 13.5px sans-serif';
      g.textAlign = 'center';
      g.fillText('Menyiapkan pesanan...', SIDE_HUD_W * 0.5, startY + 34);
      return;
    }

    let cy = startY;
    for (let i = 0; i < Math.min(5, this.sim.orders.length); i += 1) {
      this._drawOrderCard(g, this.sim.orders[i], 8, cy, cardW, cardH, now);
      cy += cardH + cardGap;
    }
  }

  _renderOrderHeader(g, now) {
    const pal = DAPUR_CONFIG.palette;
    g.fillStyle = pal.hudBarBg;
    roundRectPath(g, 0, 4, VIRTUAL_W, HUD_TOP_H - 12, 12);
    g.fill();
    g.strokeStyle = pal.wallFrame;
    g.lineWidth = 3;
    g.stroke();

    const maxCardAreaW = 668;
    const visibleCount = Math.max(1, Math.min(5, this.sim.orders.length));
    const cardGap = 6;
    const cardW = Math.min(148, Math.floor((maxCardAreaW - 10 - (visibleCount - 1) * cardGap) / visibleCount));
    let cx = 10;

    if (this.sim.orders.length === 0) {
      g.fillStyle = '#B8D4E3';
      g.font = '700 14px sans-serif';
      g.textAlign = 'left';
      g.fillText('Menyiapkan pesanan berikutnya...', 18, 58);
    }

    for (const ord of this.sim.orders) {
      if (cx + cardW > maxCardAreaW) break;
      this._drawOrderCard(g, ord, cx, 11, cardW, 92, now);
      cx += cardW + cardGap;
    }

    const rx = 678;
    this._drawScoreSummary(g, rx, 11, VIRTUAL_W - rx - 10, 92, now);
  }

  _renderFloorAndRails(g) {
    const pal = DAPUR_CONFIG.palette;
    const ts = this.sim.tileSize;
    for (let r = 0; r < this.sim.rows; r += 1) {
      for (let c = 0; c < this.sim.cols; c += 1) {
        g.fillStyle = (r + c) % 2 === 0 ? pal.floorA : pal.floorB;
        g.fillRect(c * ts, r * ts, ts, ts);
        g.strokeStyle = 'rgba(28, 39, 48, 0.08)';
        g.lineWidth = 1;
        g.strokeRect(c * ts, r * ts, ts, ts);
      }
    }

    // Track marks under Map 3 moving islands
    for (const mc of this.sim.movingCounters) {
      const yMid = mc.y + mc.h * 0.5;
      const trackStart = mc.minX + 12;
      const trackEnd = mc.maxX + mc.w - 12;
      g.fillStyle = 'rgba(28, 39, 48, 0.14)';
      g.fillRect(trackStart, yMid - 8, trackEnd - trackStart, 16);
      g.strokeStyle = '#6C7D87';
      g.lineWidth = 2;
      g.setLineDash([8, 8]);
      g.beginPath();
      g.moveTo(trackStart, yMid);
      g.lineTo(trackEnd, yMid);
      g.stroke();
      g.setLineDash([]);
    }
  }

  _renderTargetHighlights(g) {
    const ts = this.sim.tileSize;
    for (const p of this.sim.players) {
      if (!p.connected) continue;
      const target = this.sim.findTargetForPlayer(p);
      if (!target) continue;
      g.save();
      g.strokeStyle = p.color;
      g.lineWidth = 3;
      g.setLineDash([6, 4]);
      if (target.kind === 'tile') {
        g.strokeRect(target.tile.x + 2, target.tile.y + 2, ts - 4, ts - 4);
      } else if (target.kind === 'moving') {
        const mc = target.counter;
        g.strokeRect(mc.x + 2, mc.y + 2, mc.w - 4, mc.h - 4);
      }
      g.restore();
    }
  }

  _renderStations(g, now) {
    const pal = DAPUR_CONFIG.palette;
    const ts = this.sim.tileSize;

    for (let r = 0; r < this.sim.rows; r += 1) {
      for (let c = 0; c < this.sim.cols; c += 1) {
        const tile = this.sim.tiles[r][c];
        if (!tile.solid) continue;
        const { x, y, cx, cy, ch } = tile;

        // Base counter block
        const isStove = ch === 'S' || ch === 'Q';
        const isSink = ch === 'W';
        const isServe = ch === 'D';
        const isTrash = ch === 'T';
        const topColor = isStove
          ? pal.stoveBody
          : isSink
            ? pal.sinkBody
            : isServe
              ? pal.serveGold
              : isTrash
                ? pal.trashBody
                : tile.crateType
                  ? pal.crateTop
                  : pal.counterTop;

        g.fillStyle = pal.counterLip;
        g.fillRect(x, y, ts, ts);
        g.fillStyle = topColor;
        g.fillRect(x + 2, y + 2, ts - 4, ts - 8);
        g.strokeStyle = pal.wallFrame;
        g.lineWidth = 2;
        g.strokeRect(x + 0.5, y + 0.5, ts - 1, ts - 1);

        // Station specifics
        if (tile.crateType) {
          this._drawCrateTop(g, tile.crateType, cx, cy);
        } else if (ch === 'B') {
          g.fillStyle = pal.boardWood;
          roundRectPath(g, x + 8, y + 6, ts - 16, ts - 22, 5);
          g.fill();
          g.strokeStyle = pal.wallFrame;
          g.lineWidth = 2;
          g.stroke();
          // Small cleaver detail
          g.fillStyle = '#9BAAB5';
          g.fillRect(x + 14, y + 11, 18, 7);
          g.fillStyle = '#59371E';
          g.fillRect(x + 32, y + 12, 9, 5);
          this._drawStationTag(g, cx, y + ts - 4, 'POTONG');
        } else if (isStove) {
          const isHeating = Boolean(
            tile.item &&
            ((tile.item.kind === 'pot' && (tile.item.state === 'cooking' || tile.item.state === 'cooked' || tile.item.state === 'burnt')) ||
              (tile.item.kind === 'ingredient' && tile.item.type === 'meat' && tile.item.state !== 'raw'))
          );
          g.fillStyle = pal.stoveBurner;
          g.beginPath();
          g.arc(cx, cy - 6, 20, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = isHeating ? pal.stoveHot : '#94A3B8';
          g.lineWidth = isHeating ? 4.5 : 2.8;
          g.beginPath();
          g.arc(cx, cy - 6, 14, 0, Math.PI * 2);
          g.stroke();
          // Burner iron cross grate
          g.strokeStyle = '#64748B';
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(cx - 13, cy - 6);
          g.lineTo(cx + 13, cy - 6);
          g.moveTo(cx, cy - 19);
          g.lineTo(cx, cy + 7);
          g.stroke();
          this._drawStationTag(g, cx, y + ts - 4, 'KOMPOR');
        } else if (isSink) {
          g.fillStyle = pal.sinkWater;
          roundRectPath(g, x + 7, y + 8, ts - 14, ts - 22, 6);
          g.fill();
          g.strokeStyle = pal.wallFrame;
          g.lineWidth = 2;
          g.stroke();
          // Faucet bar
          g.fillStyle = '#E2E8F0';
          g.fillRect(cx - 4, y + 3, 8, 9);
          if (tile.dirtyPlates > 0) {
            this._drawPlateStack(g, cx, cy - 2, tile.dirtyPlates, true);
          }
          if (tile.washProgress > 0 && tile.dirtyPlates > 0) {
            this._drawProgressBar(g, x + 7, y - 7, ts - 14, tile.washProgress, '#38BDF8');
          }
          this._drawStationTag(g, cx, y + ts - 4, tile.dirtyPlates > 0 ? `CUCI ${tile.dirtyPlates}` : 'CUCI');
        } else if (ch === 'P') {
          g.fillStyle = pal.plateRack;
          roundRectPath(g, x + 7, y + 6, ts - 14, ts - 20, 6);
          g.fill();
          if (tile.cleanPlates > 0) {
            this._drawPlateStack(g, cx, cy - 4, tile.cleanPlates, false);
          }
          this._drawStationTag(g, cx, y + ts - 4, `PIRING ${tile.cleanPlates}`);
        } else if (ch === 'R') {
          g.fillStyle = pal.dirtyRack;
          roundRectPath(g, x + 7, y + 6, ts - 14, ts - 20, 6);
          g.fill();
          if (tile.dirtyPlates > 0) {
            this._drawPlateStack(g, cx, cy - 4, tile.dirtyPlates, true);
          }
          this._drawStationTag(g, cx, y + ts - 4, `KOTOR ${tile.dirtyPlates}`);
        } else if (ch === 'D') {
          g.fillStyle = pal.serveDark;
          roundRectPath(g, x + 8, y + 8, ts - 16, ts - 18, 5);
          g.fill();
          g.fillStyle = pal.cream;
          g.font = '800 14px sans-serif';
          g.textAlign = 'center';
          g.fillText('SAJI', cx, cy + 5);
        } else if (ch === 'T') {
          g.fillStyle = '#1E252C';
          g.beginPath();
          g.arc(cx, cy - 5, 19, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = '#CBD5E1';
          g.lineWidth = 2.2;
          g.stroke();
          this._drawStationTag(g, cx, y + ts - 4, 'BUANG');
        }

        if (tile.item) {
          this._drawItem(g, tile.item, cx, cy - 4, now, true, 1.14);
        }
      }
    }
  }

  _renderMovingCounters(g, now) {
    const pal = DAPUR_CONFIG.palette;
    for (const mc of this.sim.movingCounters) {
      g.fillStyle = pal.movingLip;
      roundRectPath(g, mc.x, mc.y, mc.w, mc.h, 8);
      g.fill();
      g.fillStyle = pal.movingTop;
      roundRectPath(g, mc.x + 2, mc.y + 2, mc.w - 4, mc.h - 8, 7);
      g.fill();
      g.strokeStyle = pal.wallFrame;
      g.lineWidth = 2.5;
      roundRectPath(g, mc.x + 1, mc.y + 1, mc.w - 2, mc.h - 2, 8);
      g.stroke();

      // Arrow trim showing moving island
      g.fillStyle = 'rgba(255, 248, 232, 0.82)';
      g.font = '800 11.5px sans-serif';
      g.textAlign = 'center';
      g.fillText('< MEJA GESER >', mc.cx, mc.y + mc.h - 6);

      if (mc.item) {
        this._drawItem(g, mc.item, mc.cx, mc.cy - 4, now, true, 1.14);
      }
    }
  }

  _renderChefs(g, now) {
    const vr = DAPUR_CONFIG.player.radius * 1.15;
    const nowSec = now * 0.001;
    const sorted = [...this.sim.players].sort((a, b) => a.y - b.y);

    for (const p of sorted) {
      g.save();
      g.translate(p.x, p.y);

      // Soft floor shadow
      g.fillStyle = 'rgba(18, 30, 38, 0.25)';
      g.beginPath();
      g.ellipse(0, vr * 0.72, vr * 0.85, vr * 0.42, 0, 0, Math.PI * 2);
      g.fill();

      // Hands pointing in facing direction
      const perpX = -p.fy;
      const perpY = p.fx;
      const hDist = vr * 0.88;
      const hSpread = vr * 0.56;
      g.fillStyle = p.connected ? '#FFE1BA' : '#94A3B8';
      g.strokeStyle = '#1C2730';
      g.lineWidth = 2.2;
      for (const side of [-1, 1]) {
        const hx = p.fx * hDist + perpX * hSpread * side;
        const hy = p.fy * hDist + perpY * hSpread * side;
        g.beginPath();
        g.arc(hx, hy, 6.2, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }

      // Colored chef body
      g.fillStyle = p.connected ? p.color : '#64748B';
      g.strokeStyle = '#1C2730';
      g.lineWidth = 3.2;
      g.beginPath();
      g.arc(0, 0, vr, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      // Simple top-down white chef toque
      g.fillStyle = '#FFFDF8';
      g.strokeStyle = '#1C2730';
      g.lineWidth = 2.2;
      g.beginPath();
      g.arc(-p.fx * 2, -p.fy * 2 - 1, vr * 0.56, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      // Held item clearly rendered right in front / slightly raised
      if (p.held) {
        const ix = p.fx * (vr + 12);
        const iy = p.fy * (vr + 12) - 4;
        this._drawItem(g, p.held, ix, iy, now, false, 1.22);
      }

      // Crisp player name tag above chef
      const labelY = -vr - 13;
      g.font = '800 13.5px sans-serif';
      const label = `P${p.slot + 1} ${p.name}`;
      const lw = g.measureText(label).width + 14;
      g.fillStyle = 'rgba(18, 30, 38, 0.9)';
      roundRectPath(g, -lw * 0.5, labelY - 14, lw, 19, 6);
      g.fill();
      g.fillStyle = p.connected ? '#FFF8E8' : '#FCD34D';
      g.textAlign = 'center';
      g.fillText(label, 0, labelY);

      if (!p.connected && p.reconnectDeadline > 0) {
        const rem = Math.max(0, Math.ceil(p.reconnectDeadline / 1000 - nowSec));
        g.fillStyle = '#C82834';
        roundRectPath(g, -40, labelY - 34, 80, 17, 5);
        g.fill();
        g.fillStyle = '#FFFFFF';
        g.font = '800 11.5px sans-serif';
        g.fillText(`PUTUS ${rem}d`, 0, labelY - 21);
      }

      g.restore();
    }
  }

  _renderPopups(g) {
    for (const pop of this.popups) {
      g.save();
      g.globalAlpha = clampRatio(pop.life / pop.maxLife);
      g.font = '800 16px sans-serif';
      g.textAlign = 'center';
      g.strokeStyle = '#1C2730';
      g.lineWidth = 4;
      g.strokeText(pop.text, pop.x, pop.y);
      g.fillStyle = pop.color;
      g.fillText(pop.text, pop.x, pop.y);
      g.restore();
    }
  }

  _drawStationTag(g, cx, y, label) {
    g.font = '800 10.5px sans-serif';
    const textW = g.measureText(label).width;
    const pillW = Math.min(60, Math.max(36, textW + 10));
    g.fillStyle = 'rgba(16, 27, 34, 0.88)';
    roundRectPath(g, cx - pillW * 0.5, y - 11.5, pillW, 14, 4);
    g.fill();
    g.fillStyle = '#FFF8E8';
    g.textAlign = 'center';
    g.fillText(label, cx, y - 1, 56);
  }

  _drawProgressBar(g, x, y, w, progress, color) {
    const pct = clampRatio(progress);
    const barW = Math.max(w, 48);
    const bx = x - (barW - w) * 0.5;
    g.fillStyle = '#101B22';
    roundRectPath(g, bx, y, barW, 11, 5);
    g.fill();
    g.fillStyle = color;
    roundRectPath(g, bx + 1.5, y + 1.5, Math.max(4, (barW - 3) * pct), 8, 3.5);
    g.fill();
  }

  _drawCrateTop(g, type, cx, cy) {
    const info = DAPUR_INGREDIENTS[type];
    g.fillStyle = '#FFF8E8';
    roundRectPath(g, cx - 24, cy - 26, 48, 38, 6);
    g.fill();
    g.strokeStyle = '#1C2730';
    g.lineWidth = 2.2;
    g.stroke();

    this._drawIngredientShape(g, type, 'raw', cx, cy - 7, 1.08);
    if (info) {
      this._drawStationTag(g, cx, cy + 28, info.shortName.toUpperCase());
    }
  }

  _drawPlateStack(g, cx, cy, count, dirty) {
    const shown = Math.min(3, count);
    for (let i = 0; i < shown; i += 1) {
      const py = cy + (shown - 1 - i) * -3;
      g.fillStyle = dirty ? '#C7B8A4' : '#FFFFFF';
      g.beginPath();
      g.arc(cx, py, 14, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = dirty ? '#5C4B3B' : '#475569';
      g.lineWidth = 2;
      g.stroke();
      if (dirty) {
        g.fillStyle = '#6E5A46';
        g.beginPath();
        g.arc(cx - 4, py - 2, 3, 0, Math.PI * 2);
        g.arc(cx + 5, py + 3, 2.5, 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  _drawIngredientShape(g, type, state, cx, cy, scale = 1) {
    const info = DAPUR_INGREDIENTS[type] || DAPUR_INGREDIENTS.lettuce;
    g.save();
    g.translate(cx, cy);
    g.scale(scale, scale);

    if (state === 'burnt') {
      g.fillStyle = '#1F2429';
      g.beginPath();
      g.arc(0, 0, 12, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#0F1317';
      g.lineWidth = 2;
      g.stroke();
      g.restore();
      return;
    }

    if (state === 'chopped') {
      g.fillStyle = info.readyColor;
      g.strokeStyle = '#1C2730';
      g.lineWidth = 1.6;
      const pts = [[-6, -4], [6, -5], [-4, 6], [6, 5]];
      for (const [px, py] of pts) {
        g.beginPath();
        g.arc(px, py, 5, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
      g.restore();
      return;
    }

    if (type === 'lettuce') {
      g.fillStyle = info.rawColor;
      g.strokeStyle = '#1C2730';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(0, 0, 12, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.strokeStyle = info.accentDark;
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(0, 0, 7, 0.3, Math.PI * 1.4);
      g.stroke();
    } else if (type === 'tomato') {
      g.fillStyle = info.rawColor;
      g.strokeStyle = '#1C2730';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(0, 0, 11, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = '#2E8B57';
      g.fillRect(-2, -10, 4, 6);
    } else if (type === 'onion') {
      g.fillStyle = info.rawColor;
      g.strokeStyle = '#1C2730';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(0, 0, 11, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.strokeStyle = info.accentDark;
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(0, 0, 6, 0, Math.PI * 2);
      g.stroke();
    } else if (type === 'meat') {
      g.fillStyle = state === 'cooked' ? info.readyColor : info.rawColor;
      g.strokeStyle = '#1C2730';
      g.lineWidth = 2;
      roundRectPath(g, -12, -9, 24, 18, 7);
      g.fill();
      g.stroke();
      if (state === 'cooked') {
        g.strokeStyle = '#3B180B';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(-6, -4);
        g.lineTo(-2, 4);
        g.moveTo(2, -4);
        g.lineTo(6, 4);
        g.stroke();
      }
    } else if (type === 'bun') {
      g.fillStyle = info.rawColor;
      g.strokeStyle = '#1C2730';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(0, 0, 11.5, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = '#FFF8E8';
      g.fillRect(-4, -5, 3, 2);
      g.fillRect(2, -2, 3, 2);
      g.fillRect(-3, 3, 3, 2);
    }

    g.restore();
  }

  _drawItem(g, item, cx, cy, now, onStation, itemScale = 1.12) {
    const t = DAPUR_CONFIG.timings;
    if (item.kind === 'ingredient') {
      this._drawIngredientShape(g, item.type, item.state, cx, cy, itemScale);
      if (onStation && item.state === 'raw' && item.chopProgress > 0 && item.chopProgress < 1) {
        this._drawProgressBar(g, cx - 24, cy - 30, 48, item.chopProgress, '#22C55E');
      }
      if (onStation && item.type === 'meat' && item.state !== 'raw' && item.cookTime > 0) {
        this._drawCookIndicators(g, cx, cy, item.cookTime, t.cookPanSec, item.warnState, item.state === 'burnt', now);
      }
      return;
    }

    if (item.kind === 'pot') {
      const potCy = cy - 3;
      g.save();
      g.translate(cx, potCy);
      g.scale(itemScale, itemScale);

      // Distinct orange-red side handles so pot stands out clearly from dark stoves
      g.fillStyle = '#E85D2A';
      g.strokeStyle = '#1C2730';
      g.lineWidth = 2;
      roundRectPath(g, -23, -4, 46, 8, 3);
      g.fill();
      g.stroke();

      // Brushed silver stainless pot body
      g.fillStyle = '#E2E8F0';
      g.strokeStyle = '#1C2730';
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(0, 0, 16, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      // Liquid interior
      g.fillStyle = item.state === 'burnt'
        ? '#1E242B'
        : item.state === 'cooked'
          ? '#E85D2A'
          : item.ingredients.length > 0
            ? '#D98245'
            : '#475569';
      g.beginPath();
      g.arc(0, 0, 11.5, 0, Math.PI * 2);
      g.fill();

      if (item.ingredients.length === 0 && item.state === 'empty') {
        g.fillStyle = '#FFF8E8';
        g.font = '800 7.2px sans-serif';
        g.textAlign = 'center';
        g.fillText('PANCI', 0, 2.8, 19);
      }

      // Ingredient count pills inside pot while filling
      for (let i = 0; i < item.ingredients.length; i += 1) {
        const tok = item.ingredients[i];
        g.fillStyle = tok === 'onion_chopped' ? '#D4A5E8' : '#F24E3E';
        g.beginPath();
        g.arc(-4 + i * 8, 0, 4, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();

      if (onStation && (item.state === 'cooking' || item.state === 'cooked' || item.state === 'burnt')) {
        this._drawCookIndicators(g, cx, potCy, item.cookTime, t.cookPotSec, item.warnState, item.state === 'burnt', now);
      } else if (item.state === 'cooked') {
        this._drawReadyCheck(g, cx + 15, potCy - 15);
      }
      return;
    }

    if (item.kind === 'plate') {
      g.save();
      g.translate(cx, cy);
      g.scale(itemScale, itemScale);

      g.fillStyle = item.dirty ? '#C7B8A4' : '#FFFFFF';
      g.strokeStyle = item.dirty ? '#5C4B3B' : '#334155';
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(0, 0, 16, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      if (item.dirty) {
        g.fillStyle = '#6E5A46';
        g.beginPath();
        g.arc(-4, -2, 3.5, 0, Math.PI * 2);
        g.arc(4, 4, 3, 0, Math.PI * 2);
        g.fill();
        g.restore();
        return;
      }

      if (item.dish === 'soup') {
        g.fillStyle = '#E85D2A';
        g.beginPath();
        g.arc(0, 0, 10.5, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#FCD34D';
        g.beginPath();
        g.arc(2, -2, 2.6, 0, Math.PI * 2);
        g.fill();
      } else if (item.dish === 'salad') {
        g.fillStyle = '#2E8B57';
        g.beginPath();
        g.arc(-2, 1, 7.5, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#D62828';
        g.beginPath();
        g.arc(4, -2, 4.5, 0, Math.PI * 2);
        g.fill();
      } else if (item.dish === 'burger') {
        g.fillStyle = '#E8A849';
        g.beginPath();
        g.arc(0, 2, 10, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#8C4327';
        g.fillRect(-9, -1, 18, 5);
        g.fillStyle = '#2E8B57';
        g.fillRect(-8, -4, 16, 3);
        g.fillStyle = '#E8A849';
        g.beginPath();
        g.arc(0, -5, 8.5, Math.PI, 0);
        g.fill();
      } else if (item.ingredients.length > 0) {
        for (let i = 0; i < item.ingredients.length; i += 1) {
          const tok = item.ingredients[i];
          g.fillStyle = tok.includes('lettuce')
            ? '#2E8B57'
            : tok.includes('tomato')
              ? '#D62828'
              : tok.includes('meat')
                ? '#8C4327'
                : '#E8A849';
          g.beginPath();
          g.arc(-4 + i * 5, 0, 5.2, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.restore();
    }
  }

  _drawReadyCheck(g, x, y) {
    g.fillStyle = '#1F7A3E';
    g.beginPath();
    g.arc(x, y, 8, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#FFFFFF';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x - 3.5, y);
    g.lineTo(x - 0.5, y + 3);
    g.lineTo(x + 4, y - 3);
    g.stroke();
  }

  _drawCookIndicators(g, cx, cy, cookTime, doneSec, warnState, isBurnt, now) {
    if (isBurnt) {
      // Small flat flickering flame + dark soot marker
      const bob = Math.sin(now * 0.016) * 2.5;
      g.fillStyle = '#F97316';
      g.beginPath();
      g.moveTo(cx - 9, cy - 8);
      g.lineTo(cx, cy - 26 + bob);
      g.lineTo(cx + 9, cy - 8);
      g.closePath();
      g.fill();
      g.fillStyle = '#FACC15';
      g.beginPath();
      g.moveTo(cx - 4, cy - 8);
      g.lineTo(cx, cy - 19 + bob);
      g.lineTo(cx + 4, cy - 8);
      g.closePath();
      g.fill();

      g.fillStyle = '#C82834';
      roundRectPath(g, cx - 26, cy - 42, 52, 14, 4);
      g.fill();
      g.fillStyle = '#FFFFFF';
      g.font = '800 9.5px sans-serif';
      g.textAlign = 'center';
      g.fillText('GOSONG!', cx, cy - 32);
      return;
    }

    if (cookTime < doneSec) {
      this._drawProgressBar(g, cx - 22, cy - 28, 44, cookTime / doneSec, '#F59E0B');
      return;
    }

    this._drawReadyCheck(g, cx + 15, cy - 14);
    if (warnState === 'warn' && Math.floor(now / 180) % 2 === 0) {
      g.fillStyle = '#F59E0B';
      g.strokeStyle = '#1C2730';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(cx, cy - 36);
      g.lineTo(cx + 12, cy - 16);
      g.lineTo(cx - 12, cy - 16);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#1C2730';
      g.font = '800 12px sans-serif';
      g.textAlign = 'center';
      g.fillText('!', cx, cy - 19);
    }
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
    this.lastHintText = '';
    this.sim = null;
    this.popups = [];
    this.lastSentStateSig.clear();
    this.phoneControlledIds.clear();
    this.fx = null;
    this.ctx = null;
    this.canvas = null;
    this.g = null;
  }
}

function clampRatio(v) {
  return Math.max(0, Math.min(1, Number(v) || 0));
}

export default new DapurKilatGame();
