import { AudioManager } from './core/audio.js';
import { PerfMonitor } from './core/perf.js';
import { HubNet } from './core/net.js';
import { SceneManager } from './core/scenes.js';
import { HubUI, renderQrInto } from './core/ui.js';
import { HubRtcManager } from './core/webrtc.js';

const GAME_LOADERS = {
  'neon-arena': () => import('./games/neon-arena.js'),
  'neon-drift': () => import('./games/neon-drift.js'),
  'bara-tirta': () => import('./games/bara-tirta.js'),
  'rantai-bersama': () => import('./games/rantai-bersama.js'),
  'dapur-kilat': () => import('./games/dapur-kilat.js'),
  'lantai-lava': () => import('./games/lantai-lava.js'),
  'kejar-labirin': () => import('./games/kejar-labirin.js'),
  'ikan-makan': () => import('./games/ikan-makan.js')
};

const dom = {
  wsChip: document.getElementById('ws-chip'),
  roomChip: document.getElementById('room-chip'),
  perfChip: document.getElementById('perf-chip'),
  btnOpenQr: document.getElementById('btn-open-qr'),
  btnScoreboard: document.getElementById('btn-scoreboard'),
  btnMotion: document.getElementById('btn-motion'),
  btnMute: document.getElementById('btn-mute'),
  btnTopPause: document.getElementById('btn-top-pause'),

  ambientCanvas: document.getElementById('ambient-canvas'),
  sceneLobby: document.getElementById('scene-lobby'),
  sceneMenu: document.getElementById('scene-menu'),
  scenePickPair: document.getElementById('scene-pick-pair'),
  pickPairSummary: document.getElementById('pick-pair-summary'),
  pickPairList: document.getElementById('pick-pair-list'),
  btnPairSwap: document.getElementById('btn-pair-swap'),
  btnPairConfirm: document.getElementById('btn-pair-confirm'),
  btnPairBack: document.getElementById('btn-pair-back'),
  scenePregame: document.getElementById('scene-pregame'),
  sceneGame: document.getElementById('scene-game'),
  sceneResult: document.getElementById('scene-result'),

  lobbyQr: document.getElementById('lobby-qr'),
  lobbyRoomCode: document.getElementById('lobby-room-code'),
  lobbyUrl: document.getElementById('lobby-url'),
  ipPickerWrap: document.getElementById('ip-picker-wrap'),
  ipSelect: document.getElementById('ip-select'),
  lobbySlots: document.getElementById('lobby-slots'),
  lobbyHint: document.getElementById('lobby-hint'),

  menuHostHint: document.getElementById('menu-host-hint'),
  menuQrDock: document.getElementById('menu-qr-dock'),
  menuQr: document.getElementById('menu-qr'),
  menuQrBadge: document.getElementById('menu-qr-badge'),
  menuRoomCode: document.getElementById('menu-room-code'),
  menuQrUrl: document.getElementById('menu-qr-url'),
  menuQrNote: document.getElementById('menu-qr-note'),
  menuHowtoCard: document.getElementById('menu-howto-card'),
  menuHowtoGame: document.getElementById('menu-howto-game'),
  menuHowtoControls: document.getElementById('menu-howto-controls'),
  menuHowtoRules: document.getElementById('menu-howto-rules'),
  menuGrid: document.getElementById('menu-grid'),
  btnMenuPrev: document.getElementById('btn-menu-prev'),
  btnMenuNext: document.getElementById('btn-menu-next'),
  menuCarouselDots: document.getElementById('menu-carousel-dots'),
  menuCarouselCounter: document.getElementById('menu-carousel-counter'),

  pregameArt: document.getElementById('pregame-art'),
  pregameTitle: document.getElementById('pregame-title'),
  pregameSubtitle: document.getElementById('pregame-subtitle'),
  pregameRules: document.getElementById('pregame-rules'),
  pregameControls: document.getElementById('pregame-controls'),
  pregameRoundsWrap: document.getElementById('pregame-rounds-wrap'),
  btnRounds1: document.getElementById('btn-rounds-1'),
  btnRounds3: document.getElementById('btn-rounds-3'),
  pregameTrackWrap: document.getElementById('pregame-track-wrap'),
  pregameTrackGrid: document.getElementById('pregame-track-grid'),
  pregameMapWrap: document.getElementById('pregame-map-wrap'),
  pregameMapLabel: document.getElementById('pregame-map-label'),
  pregameMapGrid: document.getElementById('pregame-map-grid'),
  pregameBotsWrap: document.getElementById('pregame-bots-wrap'),
  pregameBotsLabel: document.getElementById('pregame-bots-label'),
  pregameBotsBtns: document.getElementById('pregame-bots-btns'),
  pregameLevelWrap: document.getElementById('pregame-level-wrap'),
  pregamePairRoles: document.getElementById('pregame-pair-roles'),
  btnPregameSwapRoles: document.getElementById('btn-pregame-swap-roles'),
  btnPregameRepick: document.getElementById('btn-pregame-repick'),
  pregameChapterTabs: document.getElementById('pregame-chapter-tabs'),
  pregameChapterMeta: document.getElementById('pregame-chapter-meta'),
  pregameLevelGrid: document.getElementById('pregame-level-grid'),
  pregameCounter: document.getElementById('pregame-counter'),
  pregameReadyList: document.getElementById('pregame-ready-list'),
  btnForceStart: document.getElementById('btn-force-start'),
  btnPregameBack: document.getElementById('btn-pregame-back'),

  gameCanvasHost: document.getElementById('game-canvas-host'),
  gameHudHost: document.getElementById('game-hud-host'),
  cheerLayer: document.getElementById('cheer-layer'),

  overlayPause: document.getElementById('overlay-pause'),
  pauseDetail: document.getElementById('pause-detail'),
  btnPauseResume: document.getElementById('btn-pause-resume'),
  btnPauseMenu: document.getElementById('btn-pause-menu'),

  overlayDisconnect: document.getElementById('overlay-disconnect'),
  disconnectDetail: document.getElementById('disconnect-detail'),
  disconnectQr: document.getElementById('disconnect-qr'),
  disconnectRoomCode: document.getElementById('disconnect-room-code'),
  btnDisconnectContinue: document.getElementById('btn-disconnect-continue'),
  btnDisconnectMenu: document.getElementById('btn-disconnect-menu'),

  resultGameName: document.getElementById('result-game-name'),
  resultHeadline: document.getElementById('result-headline'),
  resultCoopSummary: document.getElementById('result-coop-summary'),
  resultTableBody: document.getElementById('result-table-body'),
  btnResultNextLevel: document.getElementById('btn-result-next-level'),
  btnResultAgain: document.getElementById('btn-result-again'),
  btnResultChangeMap: document.getElementById('btn-result-change-map'),
  btnResultMenu: document.getElementById('btn-result-menu'),

  playerStrip: document.getElementById('player-strip'),

  modalScoreboard: document.getElementById('modal-scoreboard'),
  btnCloseScoreboard: document.getElementById('btn-close-scoreboard'),
  scoreboardEmpty: document.getElementById('scoreboard-empty'),
  scoreboardBody: document.getElementById('scoreboard-body'),

  modalQr: document.getElementById('modal-qr'),
  btnCloseQr: document.getElementById('btn-close-qr'),
  modalQrBox: document.getElementById('modal-qr-box'),
  modalRoomCode: document.getElementById('modal-room-code'),
  modalQrUrl: document.getElementById('modal-qr-url')
};

const audio = new AudioManager();
const perf = new PerfMonitor();
const net = new HubNet();
const ui = new HubUI(dom);
const lastInputSeqByPlayer = new Map();

function deliverPlayerInput(playerId, input, seq) {
  if (!activeGame || !currentSession || currentSession.scene !== 'playing') return;
  if (typeof seq === 'number' && Number.isFinite(seq) && seq > 0) {
    const prev = lastInputSeqByPlayer.get(playerId) || 0;
    if (seq <= prev && prev - seq <= 50) {
      return;
    }
    lastInputSeqByPlayer.set(playerId, seq);
  }
  activeGame.onInput(playerId, input);
}

const rtcHub = new HubRtcManager({
  sendSignal: (playerId, kind, data) => {
    net.send({ t: 'rtc_signal', to: playerId, kind, data });
  },
  onInput: (playerId, input, seq) => {
    deliverPlayerInput(playerId, input, seq);
  },
  onPeerStateChange: (playerId, isOpen) => {
    if (isOpen) {
      lastInputSeqByPlayer.delete(playerId);
    }
  }
});

let serverInfo = null;
let knownServerBootId = null;
let currentSession = null;
let prevHighlightIndex = 0;
let prevConnectedIds = new Set();
let prevReadyMap = new Map();
let idleHighlightIdx = null;

let activeGame = null;
let activeGameBus = null;
let activeGameCanvas = null;
let gameRafId = null;
let lastGameFrameMs = 0;
let startEpoch = 0;

const sceneManager = new SceneManager({
  sceneEls: {
    lobby: dom.sceneLobby,
    menu: dom.sceneMenu,
    pick_pair: dom.scenePickPair,
    pregame: dom.scenePregame,
    playing: dom.sceneGame,
    result: dom.sceneResult
  },
  ambientCanvas: dom.ambientCanvas,
  perf,
  onIdleIndex: (idx) => {
    idleHighlightIdx = idx;
    if (currentSession && currentSession.scene === 'menu') {
      ui.renderMenuCards(currentSession, handleMenuCardClick, idleHighlightIdx, handleMenuDotSelect);
    }
  }
});

function updateMotionButton() {
  const reduced = perf.isReducedMotion();
  dom.btnMotion.setAttribute('aria-pressed', String(reduced));
  dom.btnMotion.textContent = reduced ? 'Gerak: Jeda' : 'Gerak: Aktif';
}

function updateMuteButton() {
  const muted = audio.isMuted();
  dom.btnMute.setAttribute('aria-pressed', String(muted));
  dom.btnMute.textContent = muted ? 'Suara: Bisu' : 'Suara: Aktif';
}

function updatePerfChip(state) {
  if (state.tier === 'high') {
    dom.perfChip.hidden = true;
    return;
  }
  dom.perfChip.hidden = false;
  dom.perfChip.textContent = state.tier === 'medium' ? 'Kualitas: Sedang' : 'Kualitas: Hemat';
}

perf.subscribe((state) => {
  updateMotionButton();
  updatePerfChip(state);
});
updateMotionButton();
updateMuteButton();
updatePerfChip(perf.getState());

function isLocalHostname(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '0.0.0.0' || host.endsWith('.local')) {
    return true;
  }
  if (/^10\./.test(host) || /^192\.168\./.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return true;
  return false;
}

function getActiveControllerUrl() {
  if (!serverInfo) return `${window.location.origin}/controller`;
  if (serverInfo.publicOrigin) {
    return `${serverInfo.publicOrigin}/controller?room=${serverInfo.roomCode}`;
  }
  if (!isLocalHostname(window.location.hostname)) {
    return `${window.location.origin}/controller?room=${serverInfo.roomCode}`;
  }
  const chosenIp = dom.ipSelect.value || serverInfo.ip;
  return `http://${chosenIp}:${serverInfo.port}/controller?room=${serverInfo.roomCode}`;
}

function applyServerInfo(info) {
  if (!info || !info.roomCode) return;
  if (info.bootId) {
    if (knownServerBootId && info.bootId !== knownServerBootId && !activeGame) {
      window.location.reload();
      return;
    }
    knownServerBootId = info.bootId;
  }
  serverInfo = info;

  dom.roomChip.textContent = `KODE: ${info.roomCode}`;
  dom.lobbyRoomCode.textContent = info.roomCode;
  if (dom.menuRoomCode) dom.menuRoomCode.textContent = info.roomCode;
  dom.disconnectRoomCode.textContent = info.roomCode;
  dom.modalRoomCode.textContent = info.roomCode;

  const isPublicHosted = Boolean(info.publicOrigin) || !isLocalHostname(window.location.hostname);

  if (!isPublicHosted && Array.isArray(info.ips) && info.ips.length > 1) {
    dom.ipPickerWrap.hidden = false;
    const prevVal = dom.ipSelect.value;
    dom.ipSelect.innerHTML = '';
    for (const item of info.ips) {
      const opt = document.createElement('option');
      opt.value = item.address;
      opt.textContent = `${item.name} (${item.address})`;
      if ((prevVal && prevVal === item.address) || (!prevVal && item.address === info.ip)) {
        opt.selected = true;
      }
      dom.ipSelect.appendChild(opt);
    }
  } else {
    dom.ipPickerWrap.hidden = true;
  }

  refreshQrDisplays();
}

function refreshQrDisplays() {
  const url = getActiveControllerUrl();
  dom.lobbyUrl.textContent = url;
  if (dom.menuQrUrl) dom.menuQrUrl.textContent = url;
  dom.modalQrUrl.textContent = url;
  renderQrInto(dom.lobbyQr, url);
  if (dom.menuQr) renderQrInto(dom.menuQr, url);
  renderQrInto(dom.disconnectQr, url);
  renderQrInto(dom.modalQrBox, url);
}

// Hentikan loop, lepaskan resource, dan bongkar DOM/audio modul game secara tuntas.
function teardownActiveGame() {
  if (gameRafId !== null) {
    cancelAnimationFrame(gameRafId);
    gameRafId = null;
  }

  if (activeGame) {
    try {
      activeGame.destroy();
    } catch (err) {
      console.error('Gagal membongkar modul game:', err);
    }
    activeGame = null;
  }

  if (activeGameBus) {
    activeGameBus.disconnect();
    activeGameBus = null;
  }

  if (activeGameCanvas) {
    activeGameCanvas.remove();
    activeGameCanvas = null;
  }

  dom.gameCanvasHost.innerHTML = '';
  dom.gameHudHost.innerHTML = '';
  dom.cheerLayer.innerHTML = '';
  dom.overlayPause.hidden = true;
  dom.overlayDisconnect.hidden = true;
}

async function mountAndStartGame({ gameId, players, config }) {
  const loader = GAME_LOADERS[gameId];
  if (!loader) return;

  startEpoch += 1;
  const localEpoch = startEpoch;
  teardownActiveGame();
  lastInputSeqByPlayer.clear();

  let mod;
  try {
    const imported = await loader();
    mod = imported.default;
  } catch (err) {
    console.error('Gagal memuat modul game:', err);
    net.send({ t: 'host_action', action: 'choose_other_game' });
    return;
  }

  // Batalkan bila user sudah keluar sebelum import selesai.
  if (
    localEpoch !== startEpoch ||
    (currentSession && currentSession.scene !== 'playing' && currentSession.scene !== 'paused')
  ) {
    return;
  }

  activeGameCanvas = document.createElement('canvas');
  activeGameCanvas.setAttribute('aria-label', `Layar permainan ${mod.name}`);
  dom.gameCanvasHost.appendChild(activeGameCanvas);

  activeGameBus = audio.createGameBus();

  const ctx = {
    canvas: activeGameCanvas,
    hudContainer: dom.gameHudHost,
    players,
    config: config || {},
    audio: activeGameBus,
    perf,
    net: {
      sendState: (states) => {
        if (!states || typeof states !== 'object') return;
        let wsFallback = null;
        for (const [pid, st] of Object.entries(states)) {
          if (!rtcHub.sendGameState(pid, st)) {
            if (!wsFallback) wsFallback = {};
            wsFallback[pid] = st;
          }
        }
        if (wsFallback) {
          net.send({ t: 'game_state', states: wsFallback });
        }
      },
      sendHaptic: (playerId, kind) => {
        if (!rtcHub.sendHaptic(playerId, kind)) {
          net.send({ t: 'haptic', playerId, kind });
        }
      }
    },
    finish: (resultPayload) => {
      teardownActiveGame();
      audio.playResult();
      net.send({
        t: 'game_result',
        gameId: mod.id,
        ranking: resultPayload.ranking || [],
        points: resultPayload.points || {},
        summary: resultPayload.summary || null
      });
    }
  };

  activeGame = mod;
  await activeGame.init(ctx);
  if (localEpoch !== startEpoch || activeGame !== mod) return;

  perf.resetStreak();
  activeGame.start();

  lastGameFrameMs = performance.now();
  const loop = (now) => {
    if (!activeGame) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastGameFrameMs) / 1000));
    lastGameFrameMs = now;

    perf.sampleFrame(now);
    activeGame.update(dt, now);
    if (!activeGame) return;
    activeGame.render(now);
    if (!activeGame) return;

    gameRafId = requestAnimationFrame(loop);
  };
  gameRafId = requestAnimationFrame(loop);
}

let lastMenuDragEndAt = 0;

function handleMenuDotSelect(idx) {
  audio.unlock();
  sceneManager.markActivity();
  audio.playTick();
  net.send({ t: 'host_action', action: 'highlight_game', index: idx });
}

function stepMenuHighlight(delta) {
  if (!currentSession || currentSession.scene !== 'menu' || !Array.isArray(currentSession.catalog)) return;
  const total = currentSession.catalog.length;
  if (total === 0) return;
  audio.unlock();
  sceneManager.markActivity();
  audio.playTick();
  const nextIdx = (currentSession.highlightedGameIndex + delta + total) % total;
  net.send({ t: 'host_action', action: 'highlight_game', index: nextIdx });
}

function handleMenuCardClick(idx, game, playable) {
  if (Date.now() - lastMenuDragEndAt < 180) return;
  audio.unlock();
  sceneManager.markActivity();
  if (currentSession && currentSession.highlightedGameIndex !== idx) {
    audio.playTick();
    net.send({ t: 'host_action', action: 'highlight_game', index: idx });
    return;
  }
  if (playable) {
    audio.playWhoosh();
    net.send({ t: 'host_action', action: 'select_game', gameId: game.id });
  }
}

function syncPauseOverlays(s) {
  const isPlayingOrPaused = s.scene === 'playing' || s.scene === 'paused';
  dom.btnTopPause.hidden = !isPlayingOrPaused;
  dom.btnTopPause.textContent = s.scene === 'paused' ? 'Lanjutkan' : 'Jeda';

  if (!isPlayingOrPaused) {
    dom.overlayPause.hidden = true;
    dom.overlayDisconnect.hidden = true;
    return;
  }

  const disconnectedNames = Array.isArray(s.pausedByDisconnect) ? s.pausedByDisconnect : [];
  if (disconnectedNames.length > 0) {
    dom.overlayPause.hidden = true;
    dom.overlayDisconnect.hidden = false;
    dom.disconnectDetail.textContent = `Menunggu ${disconnectedNames.join(', ')} tersambung kembali.`;
    return;
  }

  dom.overlayDisconnect.hidden = true;
  const pausedManual = s.scene === 'paused';
  dom.overlayPause.hidden = !pausedManual;
  if (pausedManual) {
    dom.pauseDetail.textContent = s.pausedByPlayer
      ? `Dijeda oleh ${s.pausedByPlayer}. Tekan Lanjutkan atau Escape untuk bermain kembali.`
      : 'Semua pergerakan dihentikan sementara.';
  }
}

function handleSessionState(s) {
  const prevScene = currentSession ? currentSession.scene : null;
  currentSession = s;
  sceneManager.markActivity();

  const connectedPlayers = s.players.filter((p) => p && p.connected);
  const currentConnectedIds = new Set(connectedPlayers.map((p) => p.id));

  for (const id of prevConnectedIds) {
    if (!currentConnectedIds.has(id)) {
      lastInputSeqByPlayer.delete(id);
    }
  }
  let hasNewJoin = false;
  for (const id of currentConnectedIds) {
    if (!prevConnectedIds.has(id)) {
      lastInputSeqByPlayer.delete(id);
      hasNewJoin = true;
    }
  }
  if (hasNewJoin) {
    audio.playJoinFanfare();
  }
  prevConnectedIds = currentConnectedIds;
  rtcHub.syncPlayers(connectedPlayers);

  if (s.scene === 'menu' && s.highlightedGameIndex !== prevHighlightIndex) {
    audio.playTick();
  }
  prevHighlightIndex = s.highlightedGameIndex;

  if (s.scene === 'pregame') {
    for (const p of connectedPlayers) {
      if (p.ready && !prevReadyMap.get(p.id)) {
        audio.playReady();
        break;
      }
    }
  }
  prevReadyMap = new Map(connectedPlayers.map((p) => [p.id, p.ready]));

  if (prevScene === 'menu' && s.scene === 'pregame') {
    audio.playWhoosh();
  }

  // Pastikan modul game dibongkar jika keluar dari playing/paused menuju scene lain.
  if (
    (prevScene === 'playing' || prevScene === 'paused') &&
    s.scene !== 'playing' &&
    s.scene !== 'paused'
  ) {
    teardownActiveGame();
  }

  sceneManager.setScene(s.scene);
  ui.renderPlayerStrip(s.players);

  if (!dom.modalScoreboard.hidden) {
    ui.renderScoreboard(s);
  }

  if (s.scene === 'lobby') {
    const offlinePlayers = s.players.filter((p) => p && !p.connected);
    if (dom.lobbySlots) {
      dom.lobbySlots.hidden = offlinePlayers.length === 0;
      if (!dom.lobbySlots.hidden) {
        ui.renderLobbySlots(s.players, (slotIdx) => {
          net.send({ t: 'kick_player', slot: slotIdx });
        });
      }
    }
    if (dom.lobbyHint) {
      dom.lobbyHint.textContent =
        'Pemain pertama yang masuk otomatis menjadi KAPTEN dan langsung menuju menu pemilihan game.';
    }
  } else if (s.scene === 'menu') {
    const count = connectedPlayers.length;
    if (count < 2) {
      dom.menuHostHint.textContent = s.hostName
        ? `${s.hostName} (KAPTEN) bisa langsung memilih NEON ARENA atau NEON DRIFT (Solo + Bot), atau tunggu pemain lain memindai QR.`
        : 'Pilih game atau tunggu pemain lain memindai QR.';
    } else {
      dom.menuHostHint.textContent = s.hostName
        ? `${s.hostName} (KAPTEN) memilih game di HP, atau tekan tombol panah dan Enter di laptop.`
        : 'Pilih game untuk mulai bermain.';
    }
    if (dom.menuQrBadge) {
      const isFull = count >= 4;
      dom.menuQrBadge.textContent = isFull ? 'RUANGAN PENUH (4/4)' : `GABUNG (${count}/4)`;
      dom.menuQrBadge.classList.toggle('is-full', isFull);
    }
    if (dom.menuQrNote) {
      dom.menuQrNote.textContent = count >= 4
        ? 'Maksimal 4 pemain sudah terhubung.'
        : 'Pindai QR dari HP lain untuk ikut bermain.';
    }
    ui.renderMenuCards(s, handleMenuCardClick, idleHighlightIdx, handleMenuDotSelect);
  } else if (s.scene === 'pick_pair') {
    ui.renderPickPair(s, {
      onTogglePlayer: (playerId) => net.send({ t: 'host_action', action: 'toggle_pair_player', playerId }),
      onSwapRoles: () => net.send({ t: 'host_action', action: 'swap_bara_roles' }),
      onConfirm: () => net.send({ t: 'host_action', action: 'confirm_pair' }),
      onBack: () => net.send({ t: 'host_action', action: 'choose_other_game' })
    });
  } else if (s.scene === 'pregame') {
    ui.renderPregame(
      s,
      (rounds) => net.send({ t: 'host_action', action: 'set_game_config', rounds }),
      (trackId) => net.send({ t: 'host_action', action: 'set_game_config', trackId }),
      () => net.send({ t: 'host_action', action: 'force_start' }),
      () => net.send({ t: 'host_action', action: 'choose_other_game' }),
      {
        onConfigLevel: (levelIndex) => net.send({ t: 'host_action', action: 'set_game_config', levelIndex }),
        onConfigMap: (mapId) => net.send({ t: 'host_action', action: 'set_game_config', mapId }),
        onConfigBots: (botCount) => net.send({ t: 'host_action', action: 'set_game_config', botCount }),
        onSwapRoles: () => net.send({ t: 'host_action', action: 'swap_bara_roles' }),
        onRepickPair: () => net.send({ t: 'host_action', action: 'repick_pair' })
      }
    );
  } else if (s.scene === 'result') {
    ui.renderResult(
      s,
      () => net.send({ t: 'host_action', action: 'play_again' }),
      () => net.send({ t: 'host_action', action: 'choose_other_game' }),
      () => net.send({ t: 'host_action', action: 'change_map' }),
      () => net.send({ t: 'host_action', action: 'next_level' })
    );
  }

  syncPauseOverlays(s);

  if (activeGame && (s.scene === 'playing' || s.scene === 'paused')) {
    if (s.scene === 'paused') activeGame.pause();
    else activeGame.resume();
    activeGame.onPlayersSync?.(s.players, s.activePlayerIds);
  }
}

// Event listeners WebSocket
net.on('status', (status) => {
  if (status === 'replaced') {
    rtcHub.closeAll();
  }
  dom.wsChip.dataset.state = status === 'replaced' ? 'error' : status;
  dom.wsChip.textContent =
    status === 'online'
      ? 'Server Siap'
      : status === 'loading'
        ? 'Menghubungkan...'
        : status === 'replaced'
          ? 'Digantikan tab lain'
          : 'Terputus';
});

net.on('server_info', applyServerInfo);
net.on('session_state', handleSessionState);
net.on('start_game', (msg) => {
  mountAndStartGame(msg);
});
net.on('abort_game', () => {
  startEpoch += 1;
  teardownActiveGame();
});
net.on('pause_state', (msg) => {
  if (!activeGame) return;
  if (msg.paused) activeGame.pause();
  else activeGame.resume();
});
net.on('input', (msg) => {
  deliverPlayerInput(msg.playerId, msg.input, msg.seq);
});
net.on('rtc_signal', (msg) => {
  rtcHub.handleSignal(msg.from, msg.kind, msg.data);
});
net.on('cheer', (msg) => {
  audio.playCheer();
  ui.spawnCheer(dom.cheerLayer, msg);
});

// Event UI kontrol laptop
window.addEventListener('pointerdown', () => {
  audio.unlock();
  sceneManager.markActivity();
}, { passive: true });

dom.ipSelect.addEventListener('change', refreshQrDisplays);

dom.btnMotion.addEventListener('click', () => {
  audio.unlock();
  perf.toggleMotionPaused();
});

dom.btnMute.addEventListener('click', () => {
  audio.unlock();
  audio.toggleMute();
  updateMuteButton();
});

dom.btnTopPause.addEventListener('click', () => {
  audio.unlock();
  net.send({ t: 'host_action', action: 'toggle_pause_local' });
});

dom.btnPauseResume.addEventListener('click', () => {
  audio.unlock();
  net.send({ t: 'host_action', action: 'resume_game' });
});

dom.btnPauseMenu.addEventListener('click', () => {
  audio.unlock();
  net.send({ t: 'host_action', action: 'choose_other_game' });
});

dom.btnDisconnectContinue.addEventListener('click', () => {
  audio.unlock();
  net.send({ t: 'host_action', action: 'continue_without_offline' });
});

dom.btnDisconnectMenu.addEventListener('click', () => {
  audio.unlock();
  net.send({ t: 'host_action', action: 'choose_other_game' });
});

dom.btnScoreboard.addEventListener('click', () => {
  audio.unlock();
  if (currentSession) ui.renderScoreboard(currentSession);
  dom.modalScoreboard.hidden = false;
  dom.btnCloseScoreboard.focus();
});

dom.btnCloseScoreboard.addEventListener('click', () => {
  dom.modalScoreboard.hidden = true;
});

dom.btnOpenQr.addEventListener('click', () => {
  audio.unlock();
  refreshQrDisplays();
  dom.modalQr.hidden = false;
  dom.btnCloseQr.focus();
});

dom.btnCloseQr.addEventListener('click', () => {
  dom.modalQr.hidden = true;
});

dom.btnMenuPrev?.addEventListener('click', () => stepMenuHighlight(-1));
dom.btnMenuNext?.addEventListener('click', () => stepMenuHighlight(1));

if (dom.menuGrid) {
  dom.menuGrid.addEventListener('wheel', (e) => {
    if (dom.menuGrid.scrollWidth <= dom.menuGrid.clientWidth) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      dom.menuGrid.scrollLeft += e.deltaY;
    }
  }, { passive: false });

  let dragActive = false;
  let dragStartX = 0;
  let dragStartScroll = 0;
  let dragMoved = false;

  dom.menuGrid.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.pointerType !== 'mouse') return;
    dragActive = true;
    dragStartX = e.clientX;
    dragStartScroll = dom.menuGrid.scrollLeft;
    dragMoved = false;
  });

  window.addEventListener('pointermove', (e) => {
    if (!dragActive) return;
    const dx = e.clientX - dragStartX;
    if (Math.abs(dx) > 8) {
      dragMoved = true;
      dom.menuGrid.classList.add('is-dragging');
    }
    if (dragMoved) {
      dom.menuGrid.scrollLeft = dragStartScroll - dx;
    }
  });

  const endMenuDrag = () => {
    if (!dragActive) return;
    dragActive = false;
    dom.menuGrid.classList.remove('is-dragging');
    if (dragMoved) {
      lastMenuDragEndAt = Date.now();
    }
    dragMoved = false;
  };
  window.addEventListener('pointerup', endMenuDrag);
  window.addEventListener('pointercancel', endMenuDrag);
}

window.addEventListener('keydown', (e) => {
  audio.unlock();
  sceneManager.markActivity();

  if (e.key === 'Escape') {
    if (!dom.modalScoreboard.hidden) {
      dom.modalScoreboard.hidden = true;
      return;
    }
    if (!dom.modalQr.hidden) {
      dom.modalQr.hidden = true;
      return;
    }
    if (currentSession && (currentSession.scene === 'playing' || currentSession.scene === 'paused')) {
      net.send({ t: 'host_action', action: 'toggle_pause_local' });
    }
    return;
  }

  if ((e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.metaKey && !e.altKey) {
    if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'SELECT') {
      audio.toggleMute();
      updateMuteButton();
      return;
    }
  }

  if (currentSession && currentSession.scene === 'menu') {
    const maxIdx = currentSession.catalog.length - 1;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const nextIdx = (currentSession.highlightedGameIndex + 1) % (maxIdx + 1);
      net.send({ t: 'host_action', action: 'highlight_game', index: nextIdx });
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prevIdx = (currentSession.highlightedGameIndex + maxIdx) % (maxIdx + 1);
      net.send({ t: 'host_action', action: 'highlight_game', index: prevIdx });
    } else if (e.key === 'Enter' && document.activeElement === document.body) {
      const g = currentSession.catalog[currentSession.highlightedGameIndex];
      const count = currentSession.players.filter((p) => p && p.connected).length;
      if (g && g.available && count >= g.minPlayers) {
        net.send({ t: 'host_action', action: 'select_game', gameId: g.id });
      }
    }
  }
});

window.addEventListener('pagehide', () => {
  rtcHub.closeAll();
});

// Inisialisasi awal
net.fetchServerInfo().then((info) => {
  if (!serverInfo && info && info.roomCode) applyServerInfo(info);
});
net.connect();
