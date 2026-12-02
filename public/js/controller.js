import { ControllerRtcPeer } from './core/webrtc.js';

const STORAGE_ID_KEY = 'pojok_arkade_player_id';
const STORAGE_NAME_KEY = 'pojok_arkade_player_name';
const STORAGE_DRIFT_MODE_KEY = 'pojok_arkade_drift_mode';
const INPUT_MIN_INTERVAL_MS = 20; // maks ~50 Hz untuk input analog
const JOYSTICK_DEADZONE = 0.12;
const DASH_RING_CIRCUMFERENCE = 276.46;

function storageGet(store, key) {
  try {
    return store.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(store, key, value) {
  try {
    store.setItem(key, value);
  } catch {
    // Abaikan jika browser membatasi storage.
  }
}

function generateId() {
  if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(12);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

// Gunakan ID persisten dari localStorage untuk reconnect HP; cegah bentrok jika diuji di beberapa tab sekaligus.
function resolvePlayerId() {
  const params = new URLSearchParams(window.location.search);
  const tabParam = (params.get('p') || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12);
  if (tabParam) {
    const key = `${STORAGE_ID_KEY}_${tabParam}`;
    let id = storageGet(localStorage, key);
    if (!id) {
      id = generateId();
      storageSet(localStorage, key, id);
    }
    return Promise.resolve(id);
  }

  const sessionExisting = storageGet(sessionStorage, STORAGE_ID_KEY);
  if (sessionExisting) {
    registerTabPresence(sessionExisting);
    return Promise.resolve(sessionExisting);
  }

  let stored = storageGet(localStorage, STORAGE_ID_KEY);
  if (!stored) {
    stored = generateId();
    storageSet(localStorage, STORAGE_ID_KEY, stored);
    storageSet(sessionStorage, STORAGE_ID_KEY, stored);
    registerTabPresence(stored);
    return Promise.resolve(stored);
  }

  if (typeof BroadcastChannel !== 'function') {
    storageSet(sessionStorage, STORAGE_ID_KEY, stored);
    return Promise.resolve(stored);
  }

  return new Promise((resolve) => {
    const ch = new BroadcastChannel('pojok_arkade_ctrl_presence');
    let claimed = false;
    const onMsg = (ev) => {
      if (ev.data && ev.data.type === 'in_use' && ev.data.id === stored) {
        claimed = true;
      }
    };
    ch.addEventListener('message', onMsg);
    ch.postMessage({ type: 'who_has', id: stored });
    window.setTimeout(() => {
      ch.removeEventListener('message', onMsg);
      ch.close();
      const chosen = claimed ? generateId() : stored;
      storageSet(sessionStorage, STORAGE_ID_KEY, chosen);
      registerTabPresence(chosen);
      resolve(chosen);
    }, 60);
  });
}

function registerTabPresence(id) {
  if (typeof BroadcastChannel !== 'function') return;
  const ch = new BroadcastChannel('pojok_arkade_ctrl_presence');
  ch.addEventListener('message', (ev) => {
    if (ev.data && ev.data.type === 'who_has' && ev.data.id === id) {
      ch.postMessage({ type: 'in_use', id });
    }
  });
}

const dom = {
  body: document.body,
  connBanner: document.getElementById('conn-banner'),
  connText: document.getElementById('conn-text'),
  btnRetryWs: document.getElementById('btn-retry-ws'),

  viewJoin: document.getElementById('view-join'),
  joinForm: document.getElementById('join-form'),
  inputRoom: document.getElementById('input-room'),
  inputName: document.getElementById('input-name'),
  joinError: document.getElementById('join-error'),
  btnJoin: document.getElementById('btn-join'),

  playerBar: document.getElementById('player-bar'),
  barSlot: document.getElementById('bar-slot'),
  barName: document.getElementById('bar-name'),
  barHost: document.getElementById('bar-host'),
  barLinkMode: document.getElementById('bar-link-mode'),
  barScore: document.getElementById('bar-score'),
  btnFullscreen: document.getElementById('btn-fullscreen'),
  btnPadPause: document.getElementById('btn-pad-pause'),

  viewLobby: document.getElementById('view-lobby'),
  lobbyCtrlSub: document.getElementById('lobby-ctrl-sub'),
  lobbyCtrlCount: document.getElementById('lobby-ctrl-count'),
  btnCtrlOpenMenu: document.getElementById('btn-ctrl-open-menu'),
  btnCtrlLeave: document.getElementById('btn-ctrl-leave'),

  viewMenu: document.getElementById('view-menu'),
  menuHostBox: document.getElementById('menu-host-box'),
  menuGuestBox: document.getElementById('menu-guest-box'),
  menuGameList: document.getElementById('menu-game-list'),
  menuSelectReason: document.getElementById('menu-select-reason'),
  btnMenuPick: document.getElementById('btn-menu-pick'),
  btnMenuLeave: document.getElementById('btn-menu-leave'),
  guestHostName: document.getElementById('guest-host-name'),
  guestPreviewCard: document.getElementById('guest-preview-card'),
  btnGuestLeave: document.getElementById('btn-guest-leave'),

  viewSiap: document.getElementById('view-siap'),
  siapTitle: document.getElementById('siap-title'),
  siapControls: document.getElementById('siap-controls'),
  siapRules: document.getElementById('siap-rules'),
  siapRoundsBox: document.getElementById('siap-rounds-box'),
  btnSiapR1: document.getElementById('btn-siap-r1'),
  btnSiapR3: document.getElementById('btn-siap-r3'),
  siapTrackBox: document.getElementById('siap-track-box'),
  siapTrackGrid: document.getElementById('siap-track-grid'),
  siapTrackGuestNote: document.getElementById('siap-track-guest-note'),
  siapMapBox: document.getElementById('siap-map-box'),
  siapMapLabel: document.getElementById('siap-map-label'),
  siapMapGrid: document.getElementById('siap-map-grid'),
  siapMapGuestNote: document.getElementById('siap-map-guest-note'),
  siapBotsBox: document.getElementById('siap-bots-box'),
  siapBotsRow: document.getElementById('siap-bots-row'),
  siapBotsGuestNote: document.getElementById('siap-bots-guest-note'),
  siapStatus: document.getElementById('siap-status'),
  btnReadyToggle: document.getElementById('btn-ready-toggle'),
  btnHostForceStart: document.getElementById('btn-host-force-start'),
  btnHostChangeGame: document.getElementById('btn-host-change-game'),

  viewArena: document.getElementById('view-arena'),
  arenaLives: document.getElementById('arena-lives'),
  arenaScore: document.getElementById('arena-score'),
  arenaRound: document.getElementById('arena-round'),
  arenaBuff: document.getElementById('arena-buff'),
  padSurface: document.getElementById('pad-surface'),
  arenaRespawn: document.getElementById('arena-respawn'),
  arenaRespawnSec: document.getElementById('arena-respawn-sec'),
  joystickZone: document.getElementById('joystick-zone'),
  joystickBase: document.getElementById('joystick-base'),
  joystickKnob: document.getElementById('joystick-knob'),
  btnDash: document.getElementById('btn-dash'),
  dashRingFill: document.getElementById('dash-ring-fill'),
  dashSub: document.getElementById('dash-sub'),
  btnFire: document.getElementById('btn-fire'),

  viewDrift: document.getElementById('view-drift'),
  driftPos: document.getElementById('drift-pos'),
  driftLap: document.getElementById('drift-lap'),
  driftNitroFill: document.getElementById('drift-nitro-fill'),
  driftShieldTag: document.getElementById('drift-shield-tag'),
  driftOverdriveTag: document.getElementById('drift-overdrive-tag'),
  btnDriftMode: document.getElementById('btn-drift-mode'),
  driftPadSurface: document.getElementById('drift-pad-surface'),
  driftTouchCluster: document.getElementById('drift-touch-cluster'),
  driftSlideCluster: document.getElementById('drift-slide-cluster'),
  driftSlideLabel: document.getElementById('drift-slide-label'),
  driftSlideTrack: document.getElementById('drift-slide-track'),
  driftSlideFillLeft: document.getElementById('drift-slide-fill-left'),
  driftSlideFillRight: document.getElementById('drift-slide-fill-right'),
  driftSlideKnob: document.getElementById('drift-slide-knob'),
  btnDriftLeft: document.getElementById('btn-drift-left'),
  btnDriftRight: document.getElementById('btn-drift-right'),
  btnDriftAction: document.getElementById('btn-drift-action'),
  btnDriftNitro: document.getElementById('btn-drift-nitro'),
  driftNitroSub: document.getElementById('drift-nitro-sub'),
  btnDriftItem: document.getElementById('btn-drift-item'),
  driftItemLabel: document.getElementById('drift-item-label'),

  siapLevelBox: document.getElementById('siap-level-box'),
  siapBtRoles: document.getElementById('siap-bt-roles'),
  btnSiapSwapRoles: document.getElementById('btn-siap-swap-roles'),
  btnSiapRepick: document.getElementById('btn-siap-repick'),
  siapChapterTabs: document.getElementById('siap-chapter-tabs'),
  siapChapterMeta: document.getElementById('siap-chapter-meta'),
  siapLevelGrid: document.getElementById('siap-level-grid'),
  siapBtGuestNote: document.getElementById('siap-bt-guest-note'),
  viewPickPair: document.getElementById('view-pick-pair'),
  pickPairCtrlSub: document.getElementById('pick-pair-ctrl-sub'),
  ctrlPickPairList: document.getElementById('ctrl-pick-pair-list'),
  btnCtrlPairSwap: document.getElementById('btn-ctrl-pair-swap'),
  btnCtrlPairConfirm: document.getElementById('btn-ctrl-pair-confirm'),
  btnCtrlPairBack: document.getElementById('btn-ctrl-pair-back'),
  viewPlatformer: document.getElementById('view-platformer'),
  btRolePill: document.getElementById('bt-role-pill'),
  btCtrlLevel: document.getElementById('bt-ctrl-level'),
  btCtrlGems: document.getElementById('bt-ctrl-gems'),
  btnBtRestart: document.getElementById('btn-bt-restart'),
  btnBtPause: document.getElementById('btn-bt-pause'),
  btPadSurface: document.getElementById('bt-pad-surface'),
  btDpadZone: document.getElementById('bt-dpad-zone'),
  btnBtLeft: document.getElementById('btn-bt-left'),
  btnBtRight: document.getElementById('btn-bt-right'),
  btnBtAction: document.getElementById('btn-bt-action'),
  btnBtJump: document.getElementById('btn-bt-jump'),
  viewChained: document.getElementById('view-chained'),
  chPlayerPill: document.getElementById('ch-player-pill'),
  chCtrlAlt: document.getElementById('ch-ctrl-alt'),
  chCtrlStatus: document.getElementById('ch-ctrl-status'),
  btnChPause: document.getElementById('btn-ch-pause'),
  chPadSurface: document.getElementById('ch-pad-surface'),
  chDpadZone: document.getElementById('ch-dpad-zone'),
  btnChLeft: document.getElementById('btn-ch-left'),
  btnChRight: document.getElementById('btn-ch-right'),
  btnChGrab: document.getElementById('btn-ch-grab'),
  btnChJump: document.getElementById('btn-ch-jump'),
  viewKitchen: document.getElementById('view-kitchen'),
  kitHolding: document.getElementById('kit-holding'),
  kitScore: document.getElementById('kit-score'),
  kitTimer: document.getElementById('kit-timer'),
  kitJoyZone: document.getElementById('kit-joy-zone'),
  kitJoyBase: document.getElementById('kit-joy-base'),
  kitJoyKnob: document.getElementById('kit-joy-knob'),
  btnKitGrab: document.getElementById('btn-kit-grab'),
  kitGrabSub: document.getElementById('kit-grab-sub'),
  btnKitAction: document.getElementById('btn-kit-action'),
  kitActionSub: document.getElementById('kit-action-sub'),
  viewLava: document.getElementById('view-lava'),
  lvPlayerPill: document.getElementById('lv-player-pill'),
  lvRoundStat: document.getElementById('lv-round-stat'),
  lvStatusPill: document.getElementById('lv-status-pill'),
  btnLvPause: document.getElementById('btn-lv-pause'),
  lvPadSurface: document.getElementById('lv-pad-surface'),
  lvSpectatorBanner: document.getElementById('lv-spectator-banner'),
  lvDpadZone: document.getElementById('lv-dpad-zone'),
  btnLvLeft: document.getElementById('btn-lv-left'),
  btnLvRight: document.getElementById('btn-lv-right'),
  btnLvPush: document.getElementById('btn-lv-push'),
  lvPushSub: document.getElementById('lv-push-sub'),
  btnLvJump: document.getElementById('btn-lv-jump'),
  viewMaze: document.getElementById('view-maze'),
  mzRolePill: document.getElementById('mz-role-pill'),
  mzRoundStat: document.getElementById('mz-round-stat'),
  mzItemPill: document.getElementById('mz-item-pill'),
  mzPadSurface: document.getElementById('mz-pad-surface'),
  mzSpectatorBanner: document.getElementById('mz-spectator-banner'),
  mzJoyZone: document.getElementById('mz-joy-zone'),
  mzJoyBase: document.getElementById('mz-joy-base'),
  mzJoyKnob: document.getElementById('mz-joy-knob'),
  btnMzSprint: document.getElementById('btn-mz-sprint'),
  mzSprintTitle: document.getElementById('mz-sprint-title'),
  mzSprintSub: document.getElementById('mz-sprint-sub'),
  mzStaminaFill: document.getElementById('mz-stamina-fill'),
  viewOcean: document.getElementById('view-ocean'),
  ocSizePill: document.getElementById('oc-size-pill'),
  ocRoundStat: document.getElementById('oc-round-stat'),
  ocStatusPill: document.getElementById('oc-status-pill'),
  ocPadSurface: document.getElementById('oc-pad-surface'),
  ocOverlayBanner: document.getElementById('oc-overlay-banner'),
  ocOverlayKicker: document.getElementById('oc-overlay-kicker'),
  ocOverlayTitle: document.getElementById('oc-overlay-title'),
  ocOverlayDesc: document.getElementById('oc-overlay-desc'),
  ocJoyZone: document.getElementById('oc-joy-zone'),
  ocJoyBase: document.getElementById('oc-joy-base'),
  ocJoyKnob: document.getElementById('oc-joy-knob'),
  btnOcDash: document.getElementById('btn-oc-dash'),
  ocDashTitle: document.getElementById('oc-dash-title'),
  ocDashSub: document.getElementById('oc-dash-sub'),
  ocDashFill: document.getElementById('oc-dash-fill'),
  viewCheer: document.getElementById('view-cheer'),
  cheerSub: document.getElementById('cheer-sub'),
  cheerGrid: document.getElementById('cheer-grid'),
  cheerStatus: document.getElementById('cheer-status'),
  viewWait: document.getElementById('view-wait'),
  waitKicker: document.getElementById('wait-kicker'),
  waitTitle: document.getElementById('wait-title'),
  waitDesc: document.getElementById('wait-desc'),
  waitPoints: document.getElementById('wait-points'),
  btnResNextLevel: document.getElementById('btn-res-next-level'),
  btnResAgain: document.getElementById('btn-res-again'),
  btnResChangeMap: document.getElementById('btn-res-change-map'),
  btnResMenu: document.getElementById('btn-res-menu'),

  modalCtrlPause: document.getElementById('modal-ctrl-pause'),
  ctrlPauseDesc: document.getElementById('ctrl-pause-desc'),
  btnCtrlResume: document.getElementById('btn-ctrl-resume'),
  btnCtrlQuitMenu: document.getElementById('btn-ctrl-quit-menu')
};

const params = new URLSearchParams(window.location.search);
const queryRoom = (params.get('room') || '').replace(/\D/g, '').slice(0, 4);
if (queryRoom) {
  dom.inputRoom.value = queryRoom;
}
const savedName = storageGet(localStorage, STORAGE_NAME_KEY);
if (savedName) {
  dom.inputName.value = savedName;
}

const ctrl = {
  playerId: null,
  connected: false,
  joined: false,
  roomCode: queryRoom,
  self: null,
  session: null,
  layout: 'join',
  gameState: null,
  carouselIndex: 0,
  lastServerHighlightIdx: -1,
  suppressCarouselSync: false,
  quitArmed: false,
  quitTimer: null,
  driftMode: storageGet(localStorage, STORAGE_DRIFT_MODE_KEY) === 'slide' ? 'slide' : 'touch',
  driftHeldItem: null,
  driftNitro: 0,
  driftNitroReady: false,
  driftNitroActive: false,
  lastTrackSig: '',
  lastMapSig: '',
  lastBotsSig: '',
  btRole: 'bara',
  btActiveChapter: 1,
  lastSyncedBtLevelIdx: -1,
  lastBtLevelSig: '',
  lastCheerAt: 0,
  btRestartArmedUntil: 0,
  btRestartTimer: null
};

const inputState = {
  x: 0,
  y: 0,
  f: false,
  d: false,
  lastSentX: 0,
  lastSentY: 0,
  lastSentF: false,
  lastSentD: false,
  lastSentTime: 0,
  pendingTimer: null
};

let ws = null;
let reconnectTimer = null;
let reconnectDelayMs = 1000;
let wakeLockSentinel = null;

function sendWs(payload) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

let inputSeq = 0;

function syncLinkModeBadge(isP2p) {
  if (dom.barLinkMode) {
    dom.barLinkMode.hidden = !isP2p;
  }
}

function handleGameState(state) {
  ctrl.gameState = state;
  if (ctrl.layout === 'arena') renderArenaHud();
  else if (ctrl.layout === 'drift') renderDriftHud();
  else if (ctrl.layout === 'platformer') renderPlatformerHud();
  else if (ctrl.layout === 'chained') renderChainedHud();
  else if (ctrl.layout === 'kitchen') renderKitchenHud();
  else if (ctrl.layout === 'lava') renderLavaHud();
  else if (ctrl.layout === 'maze') renderMazeHud();
  else if (ctrl.layout === 'ocean') renderOceanHud();
}

const rtcPeer = new ControllerRtcPeer({
  sendSignal: (kind, data) => {
    sendWs({ t: 'rtc_signal', kind, data });
  },
  onGameState: handleGameState,
  onHaptic: handleGameHaptic,
  onStateChange: (isOpen) => {
    syncLinkModeBadge(isOpen);
  }
});

function sendRealtimeInput(payload, { discrete = true, forceWs = false } = {}) {
  inputSeq += 1;
  if (!forceWs && rtcPeer.isOpen()) {
    if (rtcPeer.sendInput(inputSeq, payload.input, payload.layout, discrete)) {
      return;
    }
  }
  if (!discrete && ws && ws.bufferedAmount > 8192) {
    return;
  }
  sendWs({ ...payload, seq: inputSeq });
}

function triggerHaptic(pattern) {
  if (typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Abaikan jika browser membatasi getaran.
  }
}

function handleGameHaptic(kind) {
  if (kind === 'shoot') triggerHaptic(14);
  else if (kind === 'dash') triggerHaptic([18, 22, 26]);
  else if (kind === 'powerup' || kind === 'respawn') triggerHaptic([22, 26, 40]);
  else if (kind === 'hit') triggerHaptic([60, 35, 90]);
  else if (kind === 'die') triggerHaptic([110, 40, 110, 40, 200]);
  else if (kind === 'collision') triggerHaptic([45, 30, 35]);
  else if (kind === 'nitro') triggerHaptic([30, 20, 75]);
  else if (kind === 'finish') triggerHaptic([80, 40, 80, 40, 140]);
  else if (kind === 'oil') triggerHaptic([25, 25, 25, 25, 30]);
  else if (kind === 'countdown') triggerHaptic([60]);
  else if (kind === 'jump') triggerHaptic(18);
  else if (kind === 'gem') triggerHaptic([24, 22, 32]);
  else if (kind === 'death') triggerHaptic([90, 40, 120]);
  else if (kind === 'win') triggerHaptic([40, 30, 40, 30, 80]);
  else if (kind === 'chop_done' || kind === 'wash_done') triggerHaptic([20, 20, 32]);
  else if (kind === 'serve_ok') triggerHaptic([30, 22, 48]);
  else if (kind === 'serve_fail' || kind === 'burn_warn') triggerHaptic([70, 35, 90]);
}

async function requestWakeLock() {
  if (!('wakeLock' in navigator) || !navigator.wakeLock) return;
  if (wakeLockSentinel && !wakeLockSentinel.released) return;
  try {
    wakeLockSentinel = await navigator.wakeLock.request('screen');
  } catch {
    // Wake Lock dapat ditolak pada halaman HTTP non-localhost di sebagian browser HP.
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && ctrl.joined) {
    requestWakeLock();
  }
});

// Tampilkan tombol Layar Penuh hanya bila browser mendukung Fullscreen API.
const fsTarget = document.documentElement;
const supportsFullscreen = Boolean(fsTarget.requestFullscreen || fsTarget.webkitRequestFullscreen);
function syncFullscreenBtn() {
  if (!supportsFullscreen || !ctrl.joined) {
    dom.btnFullscreen.hidden = true;
    return;
  }
  dom.btnFullscreen.hidden = false;
  const active = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  dom.btnFullscreen.textContent = active ? 'Keluar Penuh' : 'Layar Penuh';
}

dom.btnFullscreen.addEventListener('click', async () => {
  try {
    const active = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    if (active) {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    } else {
      if (fsTarget.requestFullscreen) await fsTarget.requestFullscreen();
      else if (fsTarget.webkitRequestFullscreen) fsTarget.webkitRequestFullscreen();
    }
  } catch {
    // Abaikan jika browser menolak mode fullscreen.
  }
  syncFullscreenBtn();
});
document.addEventListener('fullscreenchange', syncFullscreenBtn);

function setConnBanner(visible, text = '', showRetry = false) {
  dom.connBanner.hidden = !visible;
  dom.connText.textContent = text;
  dom.btnRetryWs.hidden = !showRetry;
}

function setJoinError(msg) {
  dom.joinError.textContent = msg || '';
  dom.joinError.hidden = !msg;
}

function resetQuitConfirmation() {
  if (ctrl.quitTimer) {
    clearTimeout(ctrl.quitTimer);
    ctrl.quitTimer = null;
  }
  ctrl.quitArmed = false;
  dom.btnCtrlQuitMenu.textContent = 'KEMBALI KE MENU';
  dom.btnCtrlQuitMenu.classList.remove('is-armed');
}

function renderActiveView() {
  dom.viewJoin.hidden = ctrl.joined;
  dom.playerBar.hidden = !ctrl.joined;
  dom.viewLobby.hidden = true;
  dom.viewMenu.hidden = true;
  dom.viewPickPair.hidden = true;
  dom.viewSiap.hidden = true;
  dom.viewArena.hidden = true;
  dom.viewDrift.hidden = true;
  dom.viewPlatformer.hidden = true;
  if (dom.viewChained) dom.viewChained.hidden = true;
  if (dom.viewKitchen) dom.viewKitchen.hidden = true;
  if (dom.viewLava) dom.viewLava.hidden = true;
  if (dom.viewMaze) dom.viewMaze.hidden = true;
  if (dom.viewOcean) dom.viewOcean.hidden = true;
  dom.viewCheer.hidden = true;
  dom.viewWait.hidden = true;
  dom.btnPadPause.hidden = true;

  if (!ctrl.joined || !ctrl.self) {
    dom.body.dataset.slot = '-1';
    dom.body.dataset.layout = 'join';
    dom.body.dataset.btRole = '';
    dom.modalCtrlPause.hidden = true;
    resetBtRestartButton();
    syncFullscreenBtn();
    return;
  }

  dom.body.dataset.slot = String(ctrl.self.slot);
  dom.body.dataset.layout = ctrl.layout;
  dom.barSlot.textContent = `P${ctrl.self.slot + 1}`;
  dom.barName.textContent = ctrl.self.name;
  dom.barHost.hidden = !ctrl.self.isHost;
  dom.barScore.textContent = `${ctrl.self.sessionScore || 0} pts`;
  syncFullscreenBtn();

  const isGamePad =
    ctrl.layout === 'arena' ||
    ctrl.layout === 'drift' ||
    ctrl.layout === 'platformer' ||
    ctrl.layout === 'chained' ||
    ctrl.layout === 'kitchen' ||
    ctrl.layout === 'lava' ||
    ctrl.layout === 'maze' ||
    ctrl.layout === 'ocean';
  if (!isGamePad) {
    ctrl.gameState = null;
    dom.body.dataset.btRole = '';
    releaseAllInputs();
    dom.modalCtrlPause.hidden = true;
    resetQuitConfirmation();
  }

  if (ctrl.layout !== 'menu') {
    ctrl.lastServerHighlightIdx = -1;
    lastMenuSig = '';
  }

  if (ctrl.layout === 'lobby_wait') {
    dom.viewLobby.hidden = false;
    renderLobbyView();
  } else if (ctrl.layout === 'menu') {
    dom.viewMenu.hidden = false;
    renderMenuView();
  } else if (ctrl.layout === 'pick_pair') {
    dom.viewPickPair.hidden = false;
    renderPickPairView();
  } else if (ctrl.layout === 'siap') {
    dom.viewSiap.hidden = false;
    renderSiapView();
  } else if (ctrl.layout === 'arena') {
    dom.body.dataset.btRole = '';
    dom.viewArena.hidden = false;
    dom.btnPadPause.hidden = false;
    renderArenaHud();
    renderPauseModal();
  } else if (ctrl.layout === 'drift') {
    dom.body.dataset.btRole = '';
    dom.viewDrift.hidden = false;
    dom.btnPadPause.hidden = false;
    syncDriftModeUi();
    renderDriftHud();
    renderPauseModal();
  } else if (ctrl.layout === 'platformer') {
    dom.viewPlatformer.hidden = false;
    syncBtControllerTheme(getBtAssignedRoleFromSession());
    renderPlatformerHud();
    renderPauseModal();
  } else if (ctrl.layout === 'chained') {
    dom.body.dataset.btRole = '';
    if (dom.viewChained) dom.viewChained.hidden = false;
    renderChainedHud();
    renderPauseModal();
  } else if (ctrl.layout === 'kitchen') {
    dom.body.dataset.btRole = '';
    if (dom.viewKitchen) dom.viewKitchen.hidden = false;
    dom.btnPadPause.hidden = false;
    renderKitchenHud();
    renderPauseModal();
  } else if (ctrl.layout === 'lava') {
    dom.body.dataset.btRole = '';
    if (dom.viewLava) dom.viewLava.hidden = false;
    dom.btnPadPause.hidden = false;
    renderLavaHud();
    renderPauseModal();
  } else if (ctrl.layout === 'maze') {
    dom.body.dataset.btRole = '';
    if (dom.viewMaze) dom.viewMaze.hidden = false;
    dom.btnPadPause.hidden = false;
    renderMazeHud();
    renderPauseModal();
  } else if (ctrl.layout === 'ocean') {
    dom.body.dataset.btRole = '';
    if (dom.viewOcean) dom.viewOcean.hidden = false;
    dom.btnPadPause.hidden = false;
    renderOceanHud();
    renderPauseModal();
  } else if (ctrl.layout === 'penyemangat') {
    dom.viewCheer.hidden = false;
    renderCheerView();
  } else {
    dom.viewWait.hidden = false;
    renderWaitView();
  }
}

function renderLobbyView() {
  const s = ctrl.session;
  const count = s ? s.players.filter((p) => p && p.connected).length : 1;
  dom.lobbyCtrlCount.textContent = `${count} / 4 Pemain Terhubung`;
  dom.btnCtrlOpenMenu.hidden = !ctrl.self.isHost;
  dom.lobbyCtrlSub.textContent = ctrl.self.isHost
    ? 'Kamu adalah KAPTEN. Tekan Buka Menu Game jika layar belum berpindah.'
    : `Menunggu ${s?.hostName || 'Kapten'} membuka menu pemilihan game...`;
}

let lastMenuSig = '';

function renderHostMenuList() {
  const s = ctrl.session;
  const listEl = dom.menuGameList;
  if (!s || !listEl || !Array.isArray(s.catalog) || s.catalog.length === 0) return;

  const connectedCount = s.players.filter((p) => p && p.connected).length;
  ctrl.carouselIndex = Math.max(0, Math.min(s.catalog.length - 1, ctrl.carouselIndex));
  const selectedIdx = ctrl.carouselIndex;
  const sig = `${selectedIdx}:${connectedCount}:${s.catalog.map((g) => `${g.id}:${g.available}`).join(',')}`;
  if (lastMenuSig === sig && listEl.children.length === s.catalog.length) {
    return;
  }
  lastMenuSig = sig;

  listEl.innerHTML = '';
  s.catalog.forEach((game, idx) => {
    const playable = game.available && connectedCount >= game.minPlayers;
    const isSel = idx === selectedIdx;
    const reqLabel = game.minPlayers === game.maxPlayers
      ? `${game.minPlayers} pemain`
      : `${game.minPlayers}-${game.maxPlayers} pemain`;

    let note = 'Siap dimainkan';
    if (!game.available) note = game.unavailableReason || 'Belum tersedia';
    else if (connectedCount < game.minPlayers) note = `Butuh min. ${game.minPlayers} pemain (${connectedCount} ada)`;
    else if (connectedCount === 1 && (game.id === 'neon-arena' || game.id === 'neon-drift')) note = 'Siap (Solo + Bot)';

    const card = document.createElement('button');
    card.type = 'button';
    card.className = `ctrl-menu-card${isSel ? ' is-selected' : ''}${playable ? '' : ' is-dimmed'}`;
    card.style.setProperty('--slide-accent', game.accent);
    card.setAttribute('role', 'radio');
    card.setAttribute('aria-checked', String(isSel));
    card.innerHTML = `
      <div class="ctrl-menu-card-top">
        <span class="slide-tag">${reqLabel}</span>
        ${isSel ? '<span class="ctrl-menu-picked-pill">DIPILIH</span>' : ''}
      </div>
      <div class="ctrl-menu-card-main">
        <strong class="ctrl-menu-card-title">${game.name}</strong>
        <span class="ctrl-menu-card-note">${note}</span>
      </div>
      <p class="ctrl-menu-card-desc">${game.tagline}</p>
    `;

    card.addEventListener('click', () => {
      if (idx !== ctrl.carouselIndex) {
        ctrl.carouselIndex = idx;
        lastMenuSig = '';
        triggerHaptic(14);
        renderHostMenuList();
        syncMenuPickButton();
        sendWs({ t: 'host_action', action: 'highlight_game', index: idx });
        return;
      }
      if (playable) {
        triggerHaptic([20, 18, 28]);
        sendWs({ t: 'host_action', action: 'select_game', gameId: game.id });
      }
    });

    listEl.appendChild(card);
  });
}

function syncMenuPickButton() {
  const s = ctrl.session;
  if (!s || !Array.isArray(s.catalog) || s.catalog.length === 0) return;
  const idx = Math.max(0, Math.min(s.catalog.length - 1, ctrl.carouselIndex));
  const game = s.catalog[idx];
  if (!game) return;
  const connectedCount = s.players.filter((p) => p && p.connected).length;
  const playable = game.available && connectedCount >= game.minPlayers;

  dom.btnMenuPick.disabled = !playable;
  dom.btnMenuPick.textContent = playable
    ? `PILIH ${game.name}`
    : `BUTUH MIN. ${game.minPlayers} PEMAIN`;

  if (!game.available) {
    dom.menuSelectReason.textContent = game.unavailableReason || 'Belum tersedia';
  } else if (connectedCount < game.minPlayers) {
    dom.menuSelectReason.textContent = `${game.name} butuh minimal ${game.minPlayers} pemain. Ajak teman pindai QR di laptop.`;
  } else if (connectedCount === 1 && (game.id === 'neon-arena' || game.id === 'neon-drift')) {
    dom.menuSelectReason.textContent = `Siap memilih ${game.name} (Solo + Bot)`;
  } else {
    dom.menuSelectReason.textContent = `Ketuk kartu lain untuk ganti, atau tekan PILIH ${game.name}.`;
  }
}

function renderMenuView() {
  const s = ctrl.session;
  if (!s) return;
  const isHost = Boolean(ctrl.self.isHost);

  dom.menuHostBox.hidden = !isHost;
  dom.menuGuestBox.hidden = isHost;

  if (isHost) {
    const serverIdx = Number.isInteger(s.highlightedGameIndex) ? s.highlightedGameIndex : 0;
    if (serverIdx !== ctrl.lastServerHighlightIdx) {
      ctrl.lastServerHighlightIdx = serverIdx;
      ctrl.carouselIndex = Math.max(0, Math.min((s.catalog?.length || 1) - 1, serverIdx));
    }
    renderHostMenuList();
    syncMenuPickButton();
  } else {
    lastMenuSig = '';
    ctrl.lastServerHighlightIdx = -1;
    const highlighted = s.catalog[s.highlightedGameIndex || 0];
    dom.guestHostName.textContent = `${s.hostName || 'Kapten'} sedang melihat pilihan game:`;
    if (highlighted) {
      const reqLabel = highlighted.minPlayers === highlighted.maxPlayers
        ? `${highlighted.minPlayers} pemain`
        : `${highlighted.minPlayers}-${highlighted.maxPlayers} pemain`;
      dom.guestPreviewCard.style.borderColor = highlighted.accent;
      dom.guestPreviewCard.innerHTML = `
        <span class="slide-tag" style="color:${highlighted.accent}">${reqLabel}</span>
        <strong class="slide-title">${highlighted.name}</strong>
        <p class="slide-desc">${highlighted.tagline}</p>
      `;
    }
  }
}

function renderSiapView() {
  const s = ctrl.session;
  if (!s) return;
  const game = s.catalog.find((g) => g.id === s.selectedGameId);
  if (!game) return;

  dom.siapTitle.textContent = game.name;
  dom.siapControls.textContent = `Kontrol: ${game.controlsSummary}`;
  dom.siapRules.textContent = game.rulesSummary;

  const isHost = Boolean(ctrl.self.isHost);
  dom.siapRoundsBox.hidden = !(isHost && game.id === 'neon-arena');
  const rounds = s.gameConfig?.rounds || 1;
  dom.btnSiapR1.setAttribute('aria-pressed', String(rounds === 1));
  dom.btnSiapR3.setAttribute('aria-pressed', String(rounds === 3));

  const tracks = Array.isArray(game.tracks) ? game.tracks : [];
  const selectedTrackId = s.gameConfig?.trackId || tracks[0]?.id || 'apex-gp';
  const selectedTrackObj = tracks.find((t) => t.id === selectedTrackId);

  if (game.id === 'neon-drift' && tracks.length > 0) {
    dom.siapTrackBox.hidden = !isHost;
    if (isHost) {
      dom.siapTrackGuestNote.hidden = true;
      const trackSig = `${tracks.map((t) => t.id).join(',')}:${selectedTrackId}`;
      if (ctrl.lastTrackSig !== trackSig) {
        ctrl.lastTrackSig = trackSig;
        dom.siapTrackGrid.innerHTML = '';
        for (const trk of tracks) {
          const isSel = trk.id === selectedTrackId;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `ctrl-track-btn${isSel ? ' is-selected' : ''}`;
          btn.style.setProperty('--track-accent', trk.accent || '#FF9424');
          btn.setAttribute('role', 'radio');
          btn.setAttribute('aria-checked', String(isSel));
          btn.innerHTML = '<strong></strong><span></span>';
          btn.querySelector('strong').textContent = trk.name;
          btn.querySelector('span').textContent = trk.tag;
          btn.addEventListener('click', () => {
            triggerHaptic(14);
            sendWs({ t: 'host_action', action: 'set_game_config', trackId: trk.id });
          });
          dom.siapTrackGrid.appendChild(btn);
        }
      }
    } else {
      ctrl.lastTrackSig = '';
      dom.siapTrackGuestNote.hidden = false;
      dom.siapTrackGuestNote.textContent = `Lintasan dipilih Kapten: ${selectedTrackObj ? selectedTrackObj.name : selectedTrackId}`;
    }
  } else {
    dom.siapTrackBox.hidden = true;
    dom.siapTrackGuestNote.hidden = true;
    ctrl.lastTrackSig = '';
  }

  const maps = Array.isArray(game.maps) ? game.maps : [];
  if (
    (game.id === 'dapur-kilat' ||
      game.id === 'lantai-lava' ||
      game.id === 'kejar-labirin' ||
      game.id === 'ikan-makan') &&
    maps.length > 0 &&
    dom.siapMapBox &&
    dom.siapMapGrid
  ) {
    if (dom.siapMapLabel) {
      dom.siapMapLabel.textContent =
        game.id === 'lantai-lava'
          ? 'Pilih Peta Ruangan (Kapten)'
          : game.id === 'kejar-labirin'
            ? 'Pilih Labirin (Kapten)'
            : game.id === 'ikan-makan'
              ? 'Pilih Tema Lautan (Kapten)'
              : 'Pilih Level & Dapur (Kapten)';
    }
    const selectedMapId = s.gameConfig?.mapId || maps[0].id;
    const selectedMapObj = maps.find((m) => m.id === selectedMapId) || maps[0];
    if (isHost) {
      dom.siapMapBox.hidden = false;
      if (dom.siapMapGuestNote) dom.siapMapGuestNote.hidden = true;
      const mapSig = `${maps.map((m) => m.id).join(',')}:${selectedMapId}`;
      if (ctrl.lastMapSig !== mapSig) {
        ctrl.lastMapSig = mapSig;
        dom.siapMapGrid.innerHTML = '';
        for (const m of maps) {
          const isSel = m.id === selectedMapId;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `ctrl-track-btn${isSel ? ' is-selected' : ''}`;
          btn.style.setProperty('--track-accent', m.accent || '#A84B0E');
          btn.setAttribute('role', 'radio');
          btn.setAttribute('aria-checked', String(isSel));
          btn.innerHTML = '<strong></strong><span></span>';
          btn.querySelector('strong').textContent = m.name;
          btn.querySelector('span').textContent = m.tag;
          btn.addEventListener('click', () => {
            triggerHaptic(14);
            sendWs({ t: 'host_action', action: 'set_game_config', mapId: m.id });
          });
          dom.siapMapGrid.appendChild(btn);
        }
      }
    } else {
      ctrl.lastMapSig = '';
      dom.siapMapBox.hidden = true;
      if (dom.siapMapGuestNote) {
        dom.siapMapGuestNote.hidden = false;
        dom.siapMapGuestNote.textContent = `Peta dipilih Kapten: ${selectedMapObj.name} (${selectedMapObj.tag})`;
      }
    }
  } else {
    if (dom.siapMapBox) dom.siapMapBox.hidden = true;
    if (dom.siapMapGuestNote) dom.siapMapGuestNote.hidden = true;
    ctrl.lastMapSig = '';
  }

  const levels = Array.isArray(game.levels) ? game.levels : [];
  if (game.id === 'bara-tirta' && levels.length > 0) {
    const roles = s.gameConfig?.roles || {};
    const activeIds = Array.isArray(s.activePlayerIds) ? s.activePlayerIds : [];
    const connected = (s.players || []).filter((p) => p && p.connected);
    const baraPlayer = connected.find((p) => roles[p.id] === 'bara' || activeIds[0] === p.id);
    const tirtaPlayer = connected.find((p) => roles[p.id] === 'tirta' || activeIds[1] === p.id);
    const selectedIdx = Number.isInteger(s.gameConfig?.levelIndex) ? s.gameConfig.levelIndex : 0;
    const selectedLevel = levels[selectedIdx] || levels[0];
    const starsMap = s.baraTirtaStars || {};

    if (isHost) {
      dom.siapLevelBox.hidden = false;
      dom.siapBtGuestNote.hidden = true;
      if (dom.siapBtRoles) {
        dom.siapBtRoles.innerHTML = '';
        if (baraPlayer) {
          const bPill = document.createElement('span');
          bPill.className = 'siap-role-pill is-bara';
          bPill.textContent = `BARA: ${baraPlayer.name}`;
          dom.siapBtRoles.appendChild(bPill);
        }
        if (tirtaPlayer) {
          const tPill = document.createElement('span');
          tPill.className = 'siap-role-pill is-tirta';
          tPill.textContent = `TIRTA: ${tirtaPlayer.name}`;
          dom.siapBtRoles.appendChild(tPill);
        }
      }
      if (dom.btnSiapRepick) {
        dom.btnSiapRepick.hidden = connected.length <= 2;
      }
      const chapters = Array.isArray(game.chapters) && game.chapters.length > 0
        ? game.chapters
        : [{ id: 1, name: 'Pelataran Kuil', startId: 1, endId: Math.max(1, levels.length) }];
      const selectedChapter = selectedLevel?.chapter || Math.floor(selectedIdx / 10) + 1;
      if (selectedIdx !== ctrl.lastSyncedBtLevelIdx) {
        ctrl.btActiveChapter = selectedChapter;
        ctrl.lastSyncedBtLevelIdx = selectedIdx;
      }
      if (!chapters.some((c) => c.id === ctrl.btActiveChapter)) {
        ctrl.btActiveChapter = chapters[0].id;
      }
      const activeCh = chapters.find((c) => c.id === ctrl.btActiveChapter) || chapters[0];
      const chapterLevels = levels.filter((lvl) => (lvl.chapter || 1) === activeCh.id);

      const lvlSig = `${activeCh.id}:${selectedIdx}:${levels.map((l) => starsMap[l.id] || 0).join(',')}`;
      if (ctrl.lastBtLevelSig !== lvlSig && dom.siapLevelGrid) {
        ctrl.lastBtLevelSig = lvlSig;

        if (dom.siapChapterTabs) {
          dom.siapChapterTabs.innerHTML = '';
          for (const ch of chapters) {
            const isAct = ch.id === activeCh.id;
            const tab = document.createElement('button');
            tab.type = 'button';
            tab.className = `ctrl-chapter-tab${isAct ? ' is-active' : ''}`;
            tab.setAttribute('role', 'tab');
            tab.setAttribute('aria-selected', String(isAct));
            tab.setAttribute('aria-label', `Babak ${ch.id}: ${ch.name}`);
            tab.textContent = `B${ch.id}`;
            tab.addEventListener('click', () => {
              triggerHaptic(10);
              ctrl.btActiveChapter = ch.id;
              ctrl.lastBtLevelSig = '';
              renderSiapView();
            });
            dom.siapChapterTabs.appendChild(tab);
          }
        }

        if (dom.siapChapterMeta) {
          const chStars = chapterLevels.reduce((acc, lvl) => acc + (Number(starsMap[lvl.id]) || 0), 0);
          dom.siapChapterMeta.textContent = `Babak ${activeCh.id}: ${activeCh.name} (${chStars}/${chapterLevels.length * 3}*)`;
        }

        dom.siapLevelGrid.innerHTML = '';
        for (const lvl of chapterLevels) {
          const globalIdx = lvl.id - 1;
          const isSel = globalIdx === selectedIdx;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `ctrl-level-btn${isSel ? ' is-selected' : ''}`;
          btn.setAttribute('role', 'radio');
          btn.setAttribute('aria-checked', String(isSel));

          const numEl = document.createElement('span');
          numEl.className = 'ctrl-level-num';
          const stars = Number(starsMap[lvl.id]) || 0;
          numEl.textContent = stars > 0 ? `Lv.${lvl.id} (${stars}*)` : `Lv.${lvl.id}`;

          const nameEl = document.createElement('span');
          nameEl.className = 'ctrl-level-name';
          nameEl.textContent = lvl.name;

          btn.appendChild(numEl);
          btn.appendChild(nameEl);
          btn.addEventListener('click', () => {
            triggerHaptic(14);
            sendWs({ t: 'host_action', action: 'set_game_config', levelIndex: globalIdx });
          });
          dom.siapLevelGrid.appendChild(btn);
        }
      }
    } else {
      ctrl.lastBtLevelSig = '';
      dom.siapLevelBox.hidden = true;
      dom.siapBtGuestNote.hidden = false;
      const myRole = roles[ctrl.self.id] || (activeIds[1] === ctrl.self.id ? 'tirta' : 'bara');
      const roleLabel = myRole === 'tirta' ? 'TIRTA' : 'BARA';
      dom.siapBtGuestNote.textContent =
        `Karakter kamu: ${roleLabel} | Level: Lv.${selectedLevel.id} (${selectedLevel.name})`;
    }
  } else {
    dom.siapLevelBox.hidden = true;
    dom.siapBtGuestNote.hidden = true;
    ctrl.lastBtLevelSig = '';
    ctrl.lastSyncedBtLevelIdx = -1;
  }

  const activePlayers = s.activePlayerIds
    .map((id) => s.players.find((p) => p && p.id === id && p.connected))
    .filter(Boolean);

  const supportsBots = game.id === 'neon-arena' || game.id === 'neon-drift';
  const maxBots = supportsBots ? Math.max(0, 4 - activePlayers.length) : 0;
  const minBots = supportsBots && activePlayers.length === 1 ? Math.min(1, maxBots) : 0;
  const selectedBots = Number.isInteger(s.gameConfig?.botCount)
    ? Math.max(minBots, Math.min(maxBots, s.gameConfig.botCount))
    : minBots;

  if (supportsBots && isHost && maxBots > 0 && dom.siapBotsBox && dom.siapBotsRow) {
    dom.siapBotsBox.hidden = false;
    if (dom.siapBotsGuestNote) dom.siapBotsGuestNote.hidden = true;
    const botSig = `${minBots}-${maxBots}:${selectedBots}`;
    if (ctrl.lastBotsSig !== botSig) {
      ctrl.lastBotsSig = botSig;
      dom.siapBotsRow.innerHTML = '';
      for (let n = minBots; n <= maxBots; n += 1) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-choice';
        btn.setAttribute('role', 'radio');
        btn.setAttribute('aria-checked', String(n === selectedBots));
        btn.setAttribute('aria-pressed', String(n === selectedBots));
        btn.textContent = n === 0 ? 'Tanpa Bot' : `${n} Bot`;
        btn.addEventListener('click', () => {
          triggerHaptic(14);
          sendWs({ t: 'host_action', action: 'set_game_config', botCount: n });
        });
        dom.siapBotsRow.appendChild(btn);
      }
    }
  } else {
    ctrl.lastBotsSig = '';
    if (dom.siapBotsBox) dom.siapBotsBox.hidden = true;
    if (dom.siapBotsGuestNote) {
      if (supportsBots && !isHost && selectedBots > 0) {
        dom.siapBotsGuestNote.hidden = false;
        dom.siapBotsGuestNote.textContent = `Lawan Bot dipilih Kapten: ${selectedBots} Bot`;
      } else {
        dom.siapBotsGuestNote.hidden = true;
      }
    }
  }

  const pregameBots = Array.isArray(s.pregameBots) ? s.pregameBots : [];
  const readyCount = activePlayers.filter((p) => p.ready).length;
  dom.siapStatus.textContent = pregameBots.length > 0
    ? `${readyCount} / ${activePlayers.length} Pemain SIAP (+ ${pregameBots.length} Bot)`
    : `${readyCount} / ${activePlayers.length} Pemain SIAP`;

  const selfReady = Boolean(ctrl.self.ready);
  dom.btnReadyToggle.setAttribute('aria-pressed', String(selfReady));
  dom.btnReadyToggle.textContent = selfReady ? 'SUDAH SIAP (Ketuk untuk Batal)' : 'SIAP';

  dom.btnHostForceStart.hidden = !isHost;
  dom.btnHostForceStart.disabled = activePlayers.length < game.minPlayers;
  dom.btnHostChangeGame.hidden = !isHost;
}

function renderArenaHud() {
  const st = ctrl.gameState;
  const maxLives = st ? st.maxLives : 3;
  const lives = st ? st.lives : maxLives;

  dom.arenaLives.setAttribute('aria-label', `Nyawa ${lives} dari ${maxLives}`);
  dom.arenaLives.innerHTML = '';
  for (let i = 0; i < maxLives; i += 1) {
    const pip = document.createElement('span');
    pip.className = `life-pip${i >= lives ? ' is-lost' : ''}`;
    dom.arenaLives.appendChild(pip);
  }

  dom.arenaScore.textContent = `${st ? st.totalScore : 0} PTS`;
  dom.arenaRound.textContent = st ? `R${st.roundNum}/${st.totalRounds}` : 'R1/1';

  if (st && st.powerup) {
    dom.arenaBuff.textContent = st.powerup;
    dom.arenaBuff.hidden = false;
  } else {
    dom.arenaBuff.hidden = true;
  }

  const respawning = Boolean(st && !st.alive && st.respawnSec > 0);
  if (respawning) {
    if (dom.arenaRespawn.hidden) releaseAllInputs();
    dom.arenaRespawnSec.textContent = `${st.respawnSec.toFixed(1)}s`;
    dom.arenaRespawn.hidden = false;
  } else {
    dom.arenaRespawn.hidden = true;
  }

  const ratio = st ? st.dashReadyRatio : 1;
  dom.dashRingFill.style.strokeDashoffset = String(DASH_RING_CIRCUMFERENCE * (1 - ratio));
  if (st && st.dashCooldownSec > 0.05) {
    dom.btnDash.dataset.cooling = 'true';
    dom.dashSub.textContent = `${st.dashCooldownSec.toFixed(1)}s`;
  } else {
    dom.btnDash.dataset.cooling = 'false';
    dom.dashSub.textContent = 'SIAP';
  }
}

function renderPauseModal() {
  const s = ctrl.session;
  if (!s || s.scene !== 'paused') {
    dom.modalCtrlPause.hidden = true;
    resetQuitConfirmation();
    return;
  }

  releaseAllInputs();
  dom.modalCtrlPause.hidden = false;
  const disc = Array.isArray(s.pausedByDisconnect) ? s.pausedByDisconnect : [];

  if (disc.length > 0) {
    dom.ctrlPauseDesc.textContent = `Menunggu ${disc.join(', ')} tersambung kembali...`;
    dom.btnCtrlResume.disabled = true;
  } else {
    dom.ctrlPauseDesc.textContent = s.pausedByPlayer
      ? `Dijeda oleh ${s.pausedByPlayer}.`
      : 'Permainan dijeda sementara.';
    dom.btnCtrlResume.disabled = false;
  }

  dom.btnCtrlQuitMenu.hidden = !ctrl.self.isHost;
}

function renderWaitView() {
  const s = ctrl.session;
  if (!s) return;

  if (s.scene === 'result' && s.lastResult) {
    const res = s.lastResult;
    const earned = res.points?.[ctrl.self.id] ?? 0;
    const rankIdx = Array.isArray(res.ranking) ? res.ranking.indexOf(ctrl.self.id) : -1;

    dom.waitKicker.textContent = `HASIL ${res.gameName}`;
    if (res.summary?.headline) {
      dom.waitTitle.textContent = res.summary.headline;
      const inTeam = rankIdx >= 0;
      dom.waitPoints.textContent = inTeam
        ? `+${earned} poin sesi (Total: ${ctrl.self.sessionScore || 0} pts)`
        : `Penonton (Total: ${ctrl.self.sessionScore || 0} pts)`;
    } else if (res.summary?.isCoop) {
      const inPair = rankIdx >= 0;
      dom.waitTitle.textContent = res.summary.winnerName || 'Level Selesai';
      dom.waitPoints.textContent = inPair
        ? `+${earned} poin sesi (Total: ${ctrl.self.sessionScore || 0} pts)`
        : `Penyemangat Tim (Total: ${ctrl.self.sessionScore || 0} pts)`;
    } else {
      dom.waitTitle.textContent = rankIdx >= 0 ? `Peringkat #${rankIdx + 1}` : 'Permainan Selesai';
      dom.waitPoints.textContent = `+${earned} poin sesi (Total: ${ctrl.self.sessionScore || 0} pts)`;
    }
    dom.waitDesc.textContent = ctrl.self.isHost
      ? 'Pilih main lagi atau ganti game lain.'
      : `Menunggu ${s.hostName || 'Kapten'} memilih langkah berikutnya...`;
    dom.waitPoints.hidden = false;

    const isKitchen = res.gameId === 'dapur-kilat';
    const isMaze = res.gameId === 'kejar-labirin';
    const isOcean = res.gameId === 'ikan-makan';
    const hasMapChoice = isKitchen || res.gameId === 'lantai-lava' || isMaze || isOcean;
    if (dom.btnResNextLevel) {
      const canNext = Boolean(ctrl.self.isHost && isKitchen && res.summary?.hasNextLevel);
      dom.btnResNextLevel.hidden = !canNext;
      if (canNext) {
        const nextLvl = (Number(res.summary?.level) || 1) + 1;
        dom.btnResNextLevel.textContent = `LEVEL BERIKUTNYA (LV.${nextLvl})`;
      }
    }
    dom.btnResAgain.hidden = !ctrl.self.isHost;
    if (dom.btnResChangeMap) {
      dom.btnResChangeMap.hidden = !(ctrl.self.isHost && hasMapChoice);
      dom.btnResChangeMap.textContent = isKitchen
        ? 'PILIH LEVEL'
        : isMaze
          ? 'GANTI LABIRIN'
          : isOcean
            ? 'GANTI TEMA'
            : 'GANTI PETA';
    }
    dom.btnResMenu.textContent = hasMapChoice ? 'KEMBALI KE HUB' : 'PILIH GAME LAIN';
    dom.btnResMenu.hidden = !ctrl.self.isHost;
  } else {
    if (s.scene === 'pick_pair') {
      dom.waitKicker.textContent = 'PILIH 2 PEMAIN';
      dom.waitTitle.textContent = `${s.hostName || 'Kapten'} Memilih Pasangan`;
      dom.waitDesc.textContent = 'Tunggu sebentar hingga 2 pemain Bara & Tirta dipilih.';
    } else if (s.scene === 'pregame' && s.selectedGameId === 'bara-tirta') {
      dom.waitKicker.textContent = 'PENYEMANGAT';
      dom.waitTitle.textContent = 'Kamu Menjadi Penyemangat';
      dom.waitDesc.textContent = 'Saat permainan dimulai, tombol sorakan akan muncul di layar ini.';
    } else {
      dom.waitKicker.textContent = 'MENUNGGU';
      dom.waitTitle.textContent = 'Permainan Sedang Berjalan';
      dom.waitDesc.textContent = 'Kamu akan ikut bermain pada ronde atau game berikutnya.';
    }
    dom.waitPoints.hidden = true;
    if (dom.btnResNextLevel) dom.btnResNextLevel.hidden = true;
    dom.btnResAgain.hidden = true;
    if (dom.btnResChangeMap) dom.btnResChangeMap.hidden = true;
    dom.btnResMenu.hidden = true;
  }
}

// WebSocket Lifecycle
function connectWebSocket() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  setConnBanner(true, 'Menghubungkan ke server POJOK ARKADE...', false);

  try {
    ws = new WebSocket(`${proto}//${window.location.host}/ws`);
  } catch {
    scheduleReconnect();
    return;
  }

  ws.addEventListener('open', () => {
    ctrl.connected = true;
    reconnectDelayMs = 1000;
    dom.btnJoin.disabled = false;
    setConnBanner(false);

    if (ctrl.joined && ctrl.self) {
      sendWs({
        t: 'join',
        playerId: ctrl.playerId,
        name: ctrl.self.name,
        roomCode: ctrl.roomCode
      });
    } else if (ctrl.playerId) {
      sendWs({ t: 'check_session', playerId: ctrl.playerId, roomCode: ctrl.roomCode });
    }
  });

  ws.addEventListener('message', (event) => {
    let msg;
    try {
      msg = JSON.parse(event.data);
    } catch {
      return;
    }
    if (!msg || typeof msg.t !== 'string') return;

    if (msg.t === 'joined') {
      ctrl.joined = true;
      ctrl.self = msg.player;
      if (msg.roomCode) ctrl.roomCode = msg.roomCode;
      if (msg.player?.id) ctrl.playerId = msg.player.id;
      ctrl.layout = msg.controllerLayout || 'lobby_wait';
      storageSet(localStorage, STORAGE_NAME_KEY, msg.player.name);
      setJoinError('');
      requestWakeLock();
      renderActiveView();
      rtcPeer.announceReady();
      return;
    }

    if (msg.t === 'join_error') {
      ctrl.joined = false;
      setJoinError(msg.message || 'Gagal bergabung ke ruangan.');
      renderActiveView();
      return;
    }

    if (msg.t === 'kicked' || msg.t === 'left_ok') {
      ctrl.joined = false;
      ctrl.self = null;
      ctrl.layout = 'join';
      releaseAllInputs();
      rtcPeer.close();
      if (msg.t === 'kicked') setJoinError(msg.message || 'Koneksi dikeluarkan oleh layar utama.');
      renderActiveView();
      return;
    }

    if (msg.t === 'rtc_signal') {
      rtcPeer.handleSignal(msg.kind, msg.data);
      return;
    }

    if (msg.t === 'session_state') {
      ctrl.session = msg;
      if (msg.selfId) {
        const me = msg.players.find((p) => p && p.id === msg.selfId);
        if (me) ctrl.self = me;
      }
      if (msg.controllerLayout) {
        ctrl.layout = msg.controllerLayout;
      }
      if (ctrl.joined) renderActiveView();
      return;
    }

    if (msg.t === 'controller_layout') {
      ctrl.layout = msg.layout || ctrl.layout;
      if (ctrl.joined) renderActiveView();
      return;
    }

    if (msg.t === 'game_state') {
      handleGameState(msg.state);
      return;
    }

    if (msg.t === 'haptic') {
      handleGameHaptic(msg.kind);
    }
  });

  ws.addEventListener('close', () => {
    ctrl.connected = false;
    dom.btnJoin.disabled = true;
    releaseAllInputs();
    if (!ctrl.joined) {
      rtcPeer.close();
    }
    setConnBanner(true, 'Koneksi terputus. Menyambung ulang otomatis...', true);
    scheduleReconnect();
  });

  ws.addEventListener('error', () => {
    if (ws) ws.close();
  });
}

function scheduleReconnect() {
  if (reconnectTimer) return;
  reconnectTimer = window.setTimeout(() => {
    reconnectTimer = null;
    reconnectDelayMs = Math.min(4000, reconnectDelayMs + 700);
    connectWebSocket();
  }, reconnectDelayMs);
}

// Input pengiriman (maks 50 Hz untuk analog joystick, instan untuk tombol diskrit)
function quantize(v) {
  return Math.round(v * 50) / 50;
}

function flushInput(forceImmediate) {
  if ((!ctrl.connected && !rtcPeer.isOpen()) || !ctrl.joined || ctrl.layout !== 'arena') return;

  const qx = quantize(inputState.x);
  const qy = quantize(inputState.y);
  const f = inputState.f;
  const d = inputState.d;

  const changed =
    qx !== inputState.lastSentX ||
    qy !== inputState.lastSentY ||
    f !== inputState.lastSentF ||
    d !== inputState.lastSentD;

  if (!changed) return;

  const now = performance.now();
  const elapsed = now - inputState.lastSentTime;
  const discreteEdge = f !== inputState.lastSentF || d !== inputState.lastSentD || (qx === 0 && qy === 0);

  if (forceImmediate || discreteEdge || elapsed >= INPUT_MIN_INTERVAL_MS) {
    if (inputState.pendingTimer) {
      clearTimeout(inputState.pendingTimer);
      inputState.pendingTimer = null;
    }
    inputState.lastSentX = qx;
    inputState.lastSentY = qy;
    inputState.lastSentF = f;
    inputState.lastSentD = d;
    inputState.lastSentTime = now;

    sendRealtimeInput(
      { t: 'input', input: { x: qx, y: qy, f, d } },
      { discrete: discreteEdge }
    );
  } else if (!inputState.pendingTimer) {
    inputState.pendingTimer = window.setTimeout(() => {
      inputState.pendingTimer = null;
      flushInput(true);
    }, INPUT_MIN_INTERVAL_MS - elapsed);
  }
}

let joyTouchId = null;
let joyCenterX = 0;
let joyCenterY = 0;
let joyMaxRadius = 60;
let mouseJoyActive = false;
const fireTouchIds = new Set();
const dashTouchIds = new Set();

function setJoystickVisual(nx, ny) {
  const px = nx * joyMaxRadius * 0.72;
  const py = ny * joyMaxRadius * 0.72;
  dom.joystickKnob.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
}

function releaseAllInputs() {
  joyTouchId = null;
  mouseJoyActive = false;
  fireTouchIds.clear();
  dashTouchIds.clear();
  setJoystickVisual(0, 0);
  dom.btnFire.dataset.pressed = 'false';
  dom.btnDash.dataset.pressed = 'false';
  inputState.x = 0;
  inputState.y = 0;
  inputState.f = false;
  inputState.d = false;
  flushInput(true);
  resetDriftInputs();
  resetBtInputs();
  resetChInputs();
  resetKitchenInputs();
  resetLvInputs();
  resetMazeInputs();
  resetOceanInputs();
  resetBtRestartButton();
}

function startJoystickAt(clientX, clientY) {
  const rect = dom.joystickBase.getBoundingClientRect();
  joyCenterX = rect.left + rect.width * 0.5;
  joyCenterY = rect.top + rect.height * 0.5;
  joyMaxRadius = Math.max(40, rect.width * 0.45);
  updateJoystickPoint(clientX, clientY);
}

function updateJoystickPoint(clientX, clientY) {
  const dx = clientX - joyCenterX;
  const dy = clientY - joyCenterY;
  const dist = Math.hypot(dx, dy);

  let nx = 0;
  let ny = 0;
  if (dist > 0) {
    const norm = Math.min(dist, joyMaxRadius) / joyMaxRadius;
    if (norm >= JOYSTICK_DEADZONE) {
      const scaled = (norm - JOYSTICK_DEADZONE) / (1 - JOYSTICK_DEADZONE);
      nx = (dx / dist) * scaled;
      ny = (dy / dist) * scaled;
    }
  }

  setJoystickVisual(nx, ny);
  inputState.x = nx;
  inputState.y = ny;
  flushInput(false);
}

function endJoystick() {
  joyTouchId = null;
  mouseJoyActive = false;
  setJoystickVisual(0, 0);
  inputState.x = 0;
  inputState.y = 0;
  flushInput(true);
}

dom.joystickZone.addEventListener('touchstart', (e) => {
  e.preventDefault();
  requestWakeLock();
  if (joyTouchId !== null) return;
  const touch = e.changedTouches[0];
  if (!touch) return;
  joyTouchId = touch.identifier;
  startJoystickAt(touch.clientX, touch.clientY);
}, { passive: false });

dom.joystickZone.addEventListener('touchmove', (e) => {
  e.preventDefault();
  if (joyTouchId === null) return;
  for (const touch of e.changedTouches) {
    if (touch.identifier === joyTouchId) {
      updateJoystickPoint(touch.clientX, touch.clientY);
      break;
    }
  }
}, { passive: false });

function handleJoyTouchEnd(e) {
  e.preventDefault();
  if (joyTouchId === null) return;
  for (const touch of e.changedTouches) {
    if (touch.identifier === joyTouchId) {
      endJoystick();
      break;
    }
  }
}

dom.joystickZone.addEventListener('touchend', handleJoyTouchEnd, { passive: false });
dom.joystickZone.addEventListener('touchcancel', handleJoyTouchEnd, { passive: false });

dom.joystickZone.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  mouseJoyActive = true;
  startJoystickAt(e.clientX, e.clientY);
});

window.addEventListener('mousemove', (e) => {
  if (mouseJoyActive) updateJoystickPoint(e.clientX, e.clientY);
});

window.addEventListener('mouseup', () => {
  if (mouseJoyActive) endJoystick();
  if (inputState.f && fireTouchIds.size === 0) {
    dom.btnFire.dataset.pressed = 'false';
    inputState.f = false;
    flushInput(true);
  }
  if (inputState.d && dashTouchIds.size === 0) {
    dom.btnDash.dataset.pressed = 'false';
    inputState.d = false;
    flushInput(true);
  }
});

// TEMBAK & DASH multitouch
dom.btnFire.addEventListener('touchstart', (e) => {
  e.preventDefault();
  requestWakeLock();
  for (const t of e.changedTouches) fireTouchIds.add(t.identifier);
  dom.btnFire.dataset.pressed = 'true';
  inputState.f = true;
  flushInput(true);
}, { passive: false });

function handleFireEnd(e) {
  e.preventDefault();
  for (const t of e.changedTouches) fireTouchIds.delete(t.identifier);
  if (fireTouchIds.size === 0) {
    dom.btnFire.dataset.pressed = 'false';
    inputState.f = false;
    flushInput(true);
  }
}
dom.btnFire.addEventListener('touchend', handleFireEnd, { passive: false });
dom.btnFire.addEventListener('touchcancel', handleFireEnd, { passive: false });
dom.btnFire.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  dom.btnFire.dataset.pressed = 'true';
  inputState.f = true;
  flushInput(true);
});

dom.btnDash.addEventListener('touchstart', (e) => {
  e.preventDefault();
  requestWakeLock();
  for (const t of e.changedTouches) dashTouchIds.add(t.identifier);
  dom.btnDash.dataset.pressed = 'true';
  inputState.d = true;
  flushInput(true);
}, { passive: false });

function handleDashEnd(e) {
  e.preventDefault();
  for (const t of e.changedTouches) dashTouchIds.delete(t.identifier);
  if (dashTouchIds.size === 0) {
    dom.btnDash.dataset.pressed = 'false';
    inputState.d = false;
    flushInput(true);
  }
}
dom.btnDash.addEventListener('touchend', handleDashEnd, { passive: false });
dom.btnDash.addEventListener('touchcancel', handleDashEnd, { passive: false });
dom.btnDash.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  dom.btnDash.dataset.pressed = 'true';
  inputState.d = true;
  flushInput(true);
});

// Cegah scroll/zoom di seluruh permukaan kontroler saat game berjalan.
dom.padSurface.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

// =========================================================================
// KONTROLER NEON DRIFT (Mode Sentuh Multitouch & Mode Slide Analog)
// =========================================================================
const driftTouchState = { left: false, right: false, drift: false, nitro: false };
const driftActivePointers = new Map();
const driftInputState = {
  slideTouchId: null,
  slidePointerId: null,
  slideSteerTarget: 0,
  smoothSteer: 0,
  lastSentSteer: 0,
  lastSentDrift: false,
  lastSentNitro: false,
  lastSendTime: 0,
  pendingDropOil: false,
  pendingTimer: null
};

function formatOrdinal(rank) {
  if (rank === 1) return '1ST';
  if (rank === 2) return '2ND';
  if (rank === 3) return '3RD';
  return `${rank}TH`;
}

function syncDriftModeUi() {
  const isSlide = ctrl.driftMode === 'slide';
  dom.driftTouchCluster.hidden = isSlide;
  dom.driftSlideCluster.hidden = !isSlide;
  dom.btnDriftMode.textContent = isSlide ? 'Mode: Slide' : 'Mode: Sentuh';
}

function renderDriftHud() {
  const st = ctrl.gameState;
  const pos = st && st.position > 0 ? formatOrdinal(st.position) : '1ST';
  const lap = st ? st.lap || 1 : 1;
  const totalLaps = st ? st.totalLaps || 3 : 3;
  const nitro = st ? clampNumber(Number(st.nitro) || 0, 0, 100) : 0;
  const nitroReady = Boolean(st && st.nitroReady);
  const nitroActive = Boolean(st && st.nitroActive);
  const heldItem = st ? st.heldItem || null : null;

  ctrl.driftNitro = nitro;
  ctrl.driftNitroReady = nitroReady;
  ctrl.driftNitroActive = nitroActive;
  ctrl.driftHeldItem = heldItem;

  dom.driftPos.textContent = pos;
  dom.driftLap.textContent = `LAP ${lap}/${totalLaps}`;
  dom.driftNitroFill.style.transform = `scaleX(${(nitro / 100).toFixed(3)})`;
  dom.driftShieldTag.hidden = !(st && st.hasShield);
  dom.driftOverdriveTag.hidden = !(st && st.hasOverdrive);

  dom.btnDriftNitro.classList.toggle('is-ready', nitroReady && !nitroActive);
  dom.btnDriftNitro.classList.toggle('is-active', nitroActive);
  dom.driftNitroSub.textContent = nitroActive
    ? 'AKTIF!'
    : nitroReady
      ? 'SIAP TEKAN'
      : `Drift (${Math.round(nitro)}%)`;

  dom.btnDriftItem.disabled = !heldItem;
  dom.btnDriftItem.classList.toggle('has-item', heldItem === 'oil');
  dom.btnDriftItem.classList.toggle('has-emp', heldItem === 'emp');
  if (heldItem === 'emp') {
    dom.driftItemLabel.textContent = 'TEMBAK GELOMBANG EMP';
  } else if (heldItem === 'oil') {
    dom.driftItemLabel.textContent = 'JATUHKAN OLI NEON';
  } else {
    dom.driftItemLabel.textContent = 'ITEM: KOSONG';
  }
}

function clampNumber(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function renderDriftSlideVisual(steer, dragging) {
  const clamped = clampNumber(steer, -1, 1);
  const pct = Math.round(Math.abs(clamped) * 100);
  if (pct === 0) {
    dom.driftSlideLabel.textContent = 'SETIR SLIDE (LURUS)';
  } else if (clamped < 0) {
    dom.driftSlideLabel.textContent = `KIRI ${pct}%`;
  } else {
    dom.driftSlideLabel.textContent = `KANAN ${pct}%`;
  }

  dom.driftSlideCluster.classList.toggle('is-dragging', dragging);
  dom.driftSlideCluster.setAttribute('aria-valuenow', String(Math.round(clamped * 100)));

  const trackW = dom.driftSlideTrack.clientWidth || 220;
  const knobHalf = (dom.driftSlideKnob.offsetWidth || 72) * 0.5;
  const maxOffset = Math.max(22, trackW * 0.5 - knobHalf - 4);
  const offsetPx = clamped * maxOffset;
  const scale = dragging ? 1.06 : 1;
  dom.driftSlideKnob.style.transform = `translate3d(calc(-50% + ${offsetPx.toFixed(1)}px), -50%, 0) scale(${scale})`;
  dom.driftSlideFillLeft.style.transform = `scaleX(${clamped < 0 ? Math.abs(clamped).toFixed(3) : '0'})`;
  dom.driftSlideFillRight.style.transform = `scaleX(${clamped > 0 ? clamped.toFixed(3) : '0'})`;
}

function computeDriftSlideSteerFromX(clientX) {
  const rect = dom.driftSlideTrack.getBoundingClientRect();
  if (rect.width <= 1) return 0;
  const midX = rect.left + rect.width * 0.5;
  const halfTravel = Math.max(28, rect.width * 0.40);
  const raw = clampNumber((clientX - midX) / halfTravel, -1, 1);
  const deadzone = 0.06;
  if (Math.abs(raw) <= deadzone) return 0;
  return Math.sign(raw) * ((Math.abs(raw) - deadzone) / (1 - deadzone));
}

function syncDriftTouchVisuals() {
  dom.btnDriftLeft.classList.toggle('is-pressed', driftTouchState.left);
  dom.btnDriftRight.classList.toggle('is-pressed', driftTouchState.right);
  dom.btnDriftAction.classList.toggle('is-pressed', driftTouchState.drift);
  dom.btnDriftNitro.classList.toggle('is-pressed', driftTouchState.nitro);
}

function flushDriftInput(forceImmediate = false) {
  if ((!ctrl.connected && !rtcPeer.isOpen()) || !ctrl.joined || ctrl.layout !== 'drift') return;

  let steer = 0;
  if (ctrl.driftMode === 'slide') {
    steer = driftInputState.slideSteerTarget;
  } else if (driftTouchState.left && !driftTouchState.right) {
    steer = -1;
  } else if (driftTouchState.right && !driftTouchState.left) {
    steer = 1;
  }
  driftInputState.smoothSteer = steer;

  const qSteer = Math.round(steer * 50) / 50;
  const drift = driftTouchState.drift;
  const nitro = driftTouchState.nitro;
  const dropOil = driftInputState.pendingDropOil;

  const buttonsChanged =
    drift !== driftInputState.lastSentDrift ||
    nitro !== driftInputState.lastSentNitro ||
    dropOil;
  const steerDelta = Math.abs(qSteer - driftInputState.lastSentSteer);
  const snappedZero = qSteer === 0 && driftInputState.lastSentSteer !== 0;

  if (!buttonsChanged && steerDelta < 0.02 && !snappedZero) {
    return;
  }

  const now = performance.now();
  const elapsed = now - driftInputState.lastSendTime;
  const discreteEdge = buttonsChanged || snappedZero || (ctrl.driftMode !== 'slide' && steerDelta > 0);

  if (forceImmediate || discreteEdge || elapsed >= INPUT_MIN_INTERVAL_MS) {
    if (driftInputState.pendingTimer) {
      clearTimeout(driftInputState.pendingTimer);
      driftInputState.pendingTimer = null;
    }
    driftInputState.lastSendTime = now;
    driftInputState.lastSentSteer = Number(qSteer.toFixed(3));
    driftInputState.lastSentDrift = drift;
    driftInputState.lastSentNitro = nitro;
    driftInputState.pendingDropOil = false;

    sendRealtimeInput({
      t: 'input',
      input: {
        steer: driftInputState.lastSentSteer,
        drift,
        nitro,
        dropOil
      }
    }, { discrete: discreteEdge });
  } else if (!driftInputState.pendingTimer) {
    driftInputState.pendingTimer = window.setTimeout(() => {
      driftInputState.pendingTimer = null;
      flushDriftInput(true);
    }, INPUT_MIN_INTERVAL_MS - elapsed);
  }
}

function resetDriftInputs() {
  driftTouchState.left = false;
  driftTouchState.right = false;
  driftTouchState.drift = false;
  driftTouchState.nitro = false;
  driftActivePointers.clear();
  driftInputState.slideTouchId = null;
  driftInputState.slidePointerId = null;
  driftInputState.slideSteerTarget = 0;
  driftInputState.smoothSteer = 0;
  driftInputState.pendingDropOil = false;
  if (driftInputState.pendingTimer) {
    clearTimeout(driftInputState.pendingTimer);
    driftInputState.pendingTimer = null;
  }
  syncDriftTouchVisuals();
  renderDriftSlideVisual(0, false);
  dom.btnDriftItem.classList.remove('is-pressed');
  flushDriftInput(true);
}

function triggerDriftItem() {
  if (!ctrl.driftHeldItem || ctrl.session?.scene !== 'playing') return;
  driftInputState.pendingDropOil = true;
  triggerHaptic(25);
  flushDriftInput(true);
}

function evaluateDriftTouches(touchList) {
  const next = { left: false, right: false, drift: false, nitro: false };
  let itemTouched = false;
  const isSlide = ctrl.driftMode === 'slide';
  const steerRect = !isSlide ? dom.driftTouchCluster.getBoundingClientRect() : null;
  const slideRect = isSlide ? dom.driftSlideCluster.getBoundingClientRect() : null;

  let activeSlideTouch = null;
  if (isSlide && driftInputState.slideTouchId !== null) {
    for (let i = 0; i < touchList.length; i += 1) {
      if (touchList[i].identifier === driftInputState.slideTouchId) {
        activeSlideTouch = touchList[i];
        break;
      }
    }
    if (!activeSlideTouch) {
      driftInputState.slideTouchId = null;
    }
  }

  for (let i = 0; i < touchList.length; i += 1) {
    const t = touchList[i];

    if (isSlide) {
      if (activeSlideTouch && t.identifier === activeSlideTouch.identifier) continue;
      if (
        !activeSlideTouch &&
        slideRect &&
        t.clientX >= slideRect.left &&
        t.clientX <= slideRect.right &&
        t.clientY >= slideRect.top &&
        t.clientY <= slideRect.bottom
      ) {
        driftInputState.slideTouchId = t.identifier;
        activeSlideTouch = t;
        continue;
      }
    } else if (
      steerRect &&
      t.clientX >= steerRect.left &&
      t.clientX <= steerRect.right &&
      t.clientY >= steerRect.top &&
      t.clientY <= steerRect.bottom
    ) {
      // Zona belok KIRI/KANAN tanpa celah mati agar geseran jempol lancar.
      const midX = steerRect.left + steerRect.width * 0.5;
      if (t.clientX < midX) next.left = true;
      else next.right = true;
      continue;
    }

    const hit = document.elementFromPoint(t.clientX, t.clientY);
    const btn = hit ? hit.closest('[data-drift-ctrl]') : null;
    if (!btn) continue;
    const control = btn.dataset.driftCtrl;
    if (control === 'left' && !isSlide) next.left = true;
    else if (control === 'right' && !isSlide) next.right = true;
    else if (control === 'drift') next.drift = true;
    else if (control === 'nitro') next.nitro = true;
    else if (control === 'item') itemTouched = true;
  }

  if (isSlide) {
    if (activeSlideTouch) {
      driftInputState.slideSteerTarget = computeDriftSlideSteerFromX(activeSlideTouch.clientX);
      renderDriftSlideVisual(driftInputState.slideSteerTarget, true);
    } else if (driftInputState.slideSteerTarget !== 0 || dom.driftSlideCluster.classList.contains('is-dragging')) {
      driftInputState.slideSteerTarget = 0;
      renderDriftSlideVisual(0, false);
    }
  }

  if (itemTouched && ctrl.driftHeldItem && !dom.btnDriftItem.classList.contains('is-pressed')) {
    dom.btnDriftItem.classList.add('is-pressed');
    triggerDriftItem();
  } else if (!itemTouched) {
    dom.btnDriftItem.classList.remove('is-pressed');
  }

  driftTouchState.left = next.left;
  driftTouchState.right = next.right;
  driftTouchState.drift = next.drift;
  driftTouchState.nitro = next.nitro;
  syncDriftTouchVisuals();
}

dom.btnDriftMode.addEventListener('click', () => {
  triggerHaptic(14);
  ctrl.driftMode = ctrl.driftMode === 'slide' ? 'touch' : 'slide';
  storageSet(localStorage, STORAGE_DRIFT_MODE_KEY, ctrl.driftMode);
  resetDriftInputs();
  syncDriftModeUi();
});

dom.driftPadSurface.addEventListener('touchstart', (e) => {
  e.preventDefault();
  requestWakeLock();
  evaluateDriftTouches(e.touches);
  flushDriftInput(true);
}, { passive: false });

dom.driftPadSurface.addEventListener('touchmove', (e) => {
  e.preventDefault();
  evaluateDriftTouches(e.touches);
  flushDriftInput(false);
}, { passive: false });

function handleDriftTouchEnd(e) {
  e.preventDefault();
  evaluateDriftTouches(e.touches);
  flushDriftInput(true);
}
dom.driftPadSurface.addEventListener('touchend', handleDriftTouchEnd, { passive: false });
dom.driftPadSurface.addEventListener('touchcancel', handleDriftTouchEnd, { passive: false });

function recomputeDriftMousePointers() {
  driftTouchState.left = false;
  driftTouchState.right = false;
  driftTouchState.drift = false;
  driftTouchState.nitro = false;
  for (const control of driftActivePointers.values()) {
    if (control in driftTouchState) driftTouchState[control] = true;
  }
  syncDriftTouchVisuals();
  flushDriftInput(true);
}

dom.driftPadSurface.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') return;
  if (ctrl.driftMode === 'slide' && e.target.closest('#drift-slide-cluster')) {
    e.preventDefault();
    driftInputState.slidePointerId = e.pointerId;
    driftInputState.slideSteerTarget = computeDriftSlideSteerFromX(e.clientX);
    renderDriftSlideVisual(driftInputState.slideSteerTarget, true);
    flushDriftInput(true);
    return;
  }
  const btn = e.target.closest('[data-drift-ctrl]');
  if (!btn) return;
  const control = btn.dataset.driftCtrl;
  if (control === 'item') {
    triggerDriftItem();
    return;
  }
  driftActivePointers.set(e.pointerId, control);
  recomputeDriftMousePointers();
});

window.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') return;
  if (driftInputState.slidePointerId !== null && e.pointerId === driftInputState.slidePointerId) {
    driftInputState.slideSteerTarget = computeDriftSlideSteerFromX(e.clientX);
    renderDriftSlideVisual(driftInputState.slideSteerTarget, true);
    flushDriftInput(false);
  }
});

function handleDriftPointerUp(e) {
  if (e.pointerType === 'touch') return;
  if (driftInputState.slidePointerId !== null && e.pointerId === driftInputState.slidePointerId) {
    driftInputState.slidePointerId = null;
    driftInputState.slideSteerTarget = 0;
    renderDriftSlideVisual(0, false);
    flushDriftInput(true);
  }
  if (driftActivePointers.delete(e.pointerId)) {
    recomputeDriftMousePointers();
  }
}
window.addEventListener('pointerup', handleDriftPointerUp);
window.addEventListener('pointercancel', handleDriftPointerUp);

window.addEventListener('contextmenu', (e) => {
  if (
    ctrl.layout === 'arena' ||
    ctrl.layout === 'drift' ||
    ctrl.layout === 'platformer' ||
    ctrl.layout === 'chained' ||
    ctrl.layout === 'kitchen' ||
    ctrl.layout === 'lava' ||
    ctrl.layout === 'maze' ||
    ctrl.layout === 'ocean'
  ) {
    e.preventDefault();
  }
});

const portraitQuery = window.matchMedia ? window.matchMedia('(orientation: portrait)') : null;
const onPortraitChange = (e) => {
  if (
    e.matches &&
    (ctrl.layout === 'arena' ||
      ctrl.layout === 'drift' ||
      ctrl.layout === 'platformer' ||
      ctrl.layout === 'chained' ||
      ctrl.layout === 'kitchen' ||
      ctrl.layout === 'lava' ||
      ctrl.layout === 'maze' ||
      ctrl.layout === 'ocean')
  ) {
    releaseAllInputs();
  }
};
if (portraitQuery && typeof portraitQuery.addEventListener === 'function') {
  portraitQuery.addEventListener('change', onPortraitChange);
} else if (portraitQuery && typeof portraitQuery.addListener === 'function') {
  portraitQuery.addListener(onPortraitChange);
}

// ============================================================
// TAHAP 3: PILIH 2 PEMAIN, BARA & TIRTA, PENYEMANGAT
// ============================================================

const btTouchState = { left: false, right: false, jump: false, action: false };
const btSentState = { left: false, right: false, jump: false, action: false };
const btMousePointers = new Map();

function syncBtControllerTheme(role) {
  ctrl.btRole = role === 'tirta' ? 'tirta' : 'bara';
  document.body.dataset.btRole = ctrl.layout === 'platformer' ? ctrl.btRole : '';
  if (dom.btRolePill) {
    dom.btRolePill.textContent = ctrl.btRole === 'tirta' ? 'TIRTA' : 'BARA';
  }
}

function getBtAssignedRoleFromSession() {
  const s = ctrl.session;
  const self = ctrl.self;
  if (!s || !self) return 'bara';
  const roles = s.gameConfig?.roles || {};
  if (roles[self.id] === 'tirta') return 'tirta';
  if (roles[self.id] === 'bara') return 'bara';
  const activeIds = Array.isArray(s.activePlayerIds) ? s.activePlayerIds : [];
  return activeIds[1] === self.id ? 'tirta' : 'bara';
}

function renderPickPairView() {
  const s = ctrl.session;
  if (!s || !dom.ctrlPickPairList) return;
  const connected = (s.players || []).filter((p) => p && p.connected);
  const activeIds = Array.isArray(s.activePlayerIds) ? s.activePlayerIds : [];
  const roles = s.gameConfig?.roles || {};

  dom.ctrlPickPairList.innerHTML = '';
  for (const p of connected) {
    const role = roles[p.id] || (activeIds[0] === p.id ? 'bara' : activeIds[1] === p.id ? 'tirta' : '');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ctrl-pair-btn';
    if (role === 'bara') btn.classList.add('is-bara');
    else if (role === 'tirta') btn.classList.add('is-tirta');

    const top = document.createElement('div');
    top.className = 'ctrl-pair-top';

    const nameSpan = document.createElement('span');
    nameSpan.className = 'ctrl-pair-name';
    nameSpan.textContent = p.id === ctrl.playerId ? `${p.name} (Kamu)` : p.name;

    const badgeSpan = document.createElement('span');
    badgeSpan.className = 'ctrl-pair-badge';
    badgeSpan.textContent = role === 'bara' ? 'BARA' : role === 'tirta' ? 'TIRTA' : 'SORAK';

    top.appendChild(nameSpan);
    top.appendChild(badgeSpan);

    const meta = document.createElement('span');
    meta.className = 'ctrl-pair-meta';
    meta.textContent = `Main kuil: ${Number(p.baraTirtaPlays) || 0}x`;

    btn.appendChild(top);
    btn.appendChild(meta);
    btn.addEventListener('click', () => {
      triggerHaptic(14);
      sendWs({ t: 'host_action', action: 'toggle_pair_player', playerId: p.id });
    });
    dom.ctrlPickPairList.appendChild(btn);
  }

  if (dom.btnCtrlPairSwap) {
    dom.btnCtrlPairSwap.disabled = activeIds.length !== 2;
  }
  if (dom.btnCtrlPairConfirm) {
    const validCount = activeIds.filter((id) => connected.some((p) => p.id === id)).length;
    dom.btnCtrlPairConfirm.disabled = validCount !== 2;
  }
}

function renderPlatformerHud() {
  const gs = ctrl.gameState || {};
  const role = gs.role || getBtAssignedRoleFromSession();
  syncBtControllerTheme(role);

  if (dom.btCtrlLevel) {
    dom.btCtrlLevel.textContent = gs.levelName || (gs.levelId ? `Lv.${gs.levelId}` : 'Lv.1');
  }
  if (dom.btCtrlGems) {
    const got = Number.isFinite(gs.gemsGot) ? gs.gemsGot : 0;
    const total = Number.isFinite(gs.gemsTotal) ? gs.gemsTotal : 0;
    dom.btCtrlGems.textContent = `${got}/${total} Permata`;
  }
  if (dom.btnBtAction) {
    dom.btnBtAction.classList.toggle('is-near-lever', Boolean(gs.nearLever));
  }
}

function renderCheerView() {
  const s = ctrl.session;
  if (!s) return;
  const activeIds = Array.isArray(s.activePlayerIds) ? s.activePlayerIds : [];
  const roles = s.gameConfig?.roles || {};
  const players = s.players || [];
  const baraP = players.find((p) => p && (roles[p.id] === 'bara' || activeIds[0] === p.id));
  const tirtaP = players.find((p) => p && (roles[p.id] === 'tirta' || activeIds[1] === p.id));
  if (dom.cheerSub && baraP && tirtaP) {
    dom.cheerSub.textContent = `Dukung ${baraP.name} (Bara) & ${tirtaP.name} (Tirta) lewat layar utama!`;
  }
}

function syncBtTouchVisuals() {
  dom.btnBtLeft?.classList.toggle('is-pressed', btTouchState.left);
  dom.btnBtRight?.classList.toggle('is-pressed', btTouchState.right);
  dom.btnBtAction?.classList.toggle('is-pressed', btTouchState.action);
  dom.btnBtJump?.classList.toggle('is-pressed', btTouchState.jump);
}

function flushBtInput(force = false) {
  if (ctrl.layout !== 'platformer' && !force) return;
  const changed =
    btTouchState.left !== btSentState.left ||
    btTouchState.right !== btSentState.right ||
    btTouchState.jump !== btSentState.jump ||
    btTouchState.action !== btSentState.action;
  if (!changed && !force) return;

  if (!btSentState.jump && btTouchState.jump) triggerHaptic(16);
  if (!btSentState.action && btTouchState.action) triggerHaptic(14);

  btSentState.left = btTouchState.left;
  btSentState.right = btTouchState.right;
  btSentState.jump = btTouchState.jump;
  btSentState.action = btTouchState.action;

  sendRealtimeInput({
    t: 'input',
    layout: 'platformer',
    input: {
      left: btTouchState.left,
      right: btTouchState.right,
      jump: btTouchState.jump,
      action: btTouchState.action
    }
  }, { discrete: true });
}

function resetBtInputs() {
  btMousePointers.clear();
  const hadAny = btTouchState.left || btTouchState.right || btTouchState.jump || btTouchState.action;
  btTouchState.left = false;
  btTouchState.right = false;
  btTouchState.jump = false;
  btTouchState.action = false;
  syncBtTouchVisuals();
  if (hadAny) flushBtInput(true);
}

function pointInRect(x, y, rect) {
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

function evaluateBtTouches(touchList) {
  const next = { left: false, right: false, jump: false, action: false };
  const dpadRect = dom.btDpadZone?.getBoundingClientRect();
  const actionRect = dom.btnBtAction?.getBoundingClientRect();
  const jumpRect = dom.btnBtJump?.getBoundingClientRect();

  for (let i = 0; i < touchList.length; i += 1) {
    const t = touchList[i];
    const x = t.clientX;
    const y = t.clientY;
    if (dpadRect && pointInRect(x, y, dpadRect)) {
      if (x < dpadRect.left + dpadRect.width * 0.5) next.left = true;
      else next.right = true;
    }
    if (actionRect && pointInRect(x, y, actionRect)) {
      next.action = true;
    }
    if (jumpRect && pointInRect(x, y, jumpRect)) {
      next.jump = true;
    }
  }

  btTouchState.left = next.left;
  btTouchState.right = next.right;
  btTouchState.action = next.action;
  btTouchState.jump = next.jump;
  syncBtTouchVisuals();
}

function recomputeBtMousePointers() {
  btTouchState.left = false;
  btTouchState.right = false;
  btTouchState.action = false;
  btTouchState.jump = false;
  for (const btnName of btMousePointers.values()) {
    if (btnName in btTouchState) btTouchState[btnName] = true;
  }
  syncBtTouchVisuals();
  flushBtInput(true);
}

if (dom.btPadSurface) {
  dom.btPadSurface.addEventListener('touchstart', (e) => {
    e.preventDefault();
    requestWakeLock();
    evaluateBtTouches(e.touches);
    flushBtInput(true);
  }, { passive: false });

  dom.btPadSurface.addEventListener('touchmove', (e) => {
    e.preventDefault();
    evaluateBtTouches(e.touches);
    flushBtInput(false);
  }, { passive: false });

  const onBtTouchEnd = (e) => {
    e.preventDefault();
    evaluateBtTouches(e.touches);
    flushBtInput(true);
  };
  dom.btPadSurface.addEventListener('touchend', onBtTouchEnd, { passive: false });
  dom.btPadSurface.addEventListener('touchcancel', onBtTouchEnd, { passive: false });

  dom.btPadSurface.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return;
    e.preventDefault();
    requestWakeLock();
    const dpadRect = dom.btDpadZone?.getBoundingClientRect();
    if (dpadRect && pointInRect(e.clientX, e.clientY, dpadRect)) {
      btMousePointers.set(e.pointerId, e.clientX < dpadRect.left + dpadRect.width * 0.5 ? 'left' : 'right');
    } else if (e.target.closest('#btn-bt-action')) {
      btMousePointers.set(e.pointerId, 'action');
    } else if (e.target.closest('#btn-bt-jump')) {
      btMousePointers.set(e.pointerId, 'jump');
    }
    recomputeBtMousePointers();
  });

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const prev = btMousePointers.get(e.pointerId);
    if (prev !== 'left' && prev !== 'right') return;
    const dpadRect = dom.btDpadZone?.getBoundingClientRect();
    if (!dpadRect || !pointInRect(e.clientX, e.clientY, dpadRect)) return;
    const nextDir = e.clientX < dpadRect.left + dpadRect.width * 0.5 ? 'left' : 'right';
    if (nextDir !== prev) {
      btMousePointers.set(e.pointerId, nextDir);
      recomputeBtMousePointers();
    }
  });

  const onBtMouseUp = (e) => {
    if (e.pointerType === 'touch') return;
    if (btMousePointers.delete(e.pointerId)) {
      recomputeBtMousePointers();
    }
  };
  window.addEventListener('pointerup', onBtMouseUp);
  window.addEventListener('pointercancel', onBtMouseUp);
}

function resetBtRestartButton() {
  ctrl.btRestartArmedUntil = 0;
  if (ctrl.btRestartTimer) {
    clearTimeout(ctrl.btRestartTimer);
    ctrl.btRestartTimer = null;
  }
  if (dom.btnBtRestart) {
    dom.btnBtRestart.classList.remove('is-armed');
    dom.btnBtRestart.textContent = 'Ulang';
  }
}

dom.btnBtRestart?.addEventListener('click', () => {
  const now = Date.now();
  if (now < ctrl.btRestartArmedUntil) {
    resetBtRestartButton();
    triggerHaptic([24, 24]);
    sendRealtimeInput({
      t: 'input',
      layout: 'platformer',
      input: {
        left: btTouchState.left,
        right: btTouchState.right,
        jump: btTouchState.jump,
        action: btTouchState.action,
        restart: true
      }
    }, { discrete: true, forceWs: true });
    window.setTimeout(() => flushBtInput(true), 60);
    return;
  }
  triggerHaptic(16);
  ctrl.btRestartArmedUntil = now + 2600;
  dom.btnBtRestart.classList.add('is-armed');
  dom.btnBtRestart.textContent = 'Yakin?';
  ctrl.btRestartTimer = window.setTimeout(resetBtRestartButton, 2600);
});

dom.btnBtPause?.addEventListener('click', () => {
  triggerHaptic(16);
  releaseAllInputs();
  sendWs({ t: 'pause_toggle' });
});

// ============================================================
// RANTAI BERSAMA: KONTROLER KIRI, KANAN, PEGANG, LOMPAT
// ============================================================

const chTouchState = { left: false, right: false, jump: false, grab: false };
const chSentState = { left: false, right: false, jump: false, grab: false };
const chMousePointers = new Map();

function renderChainedHud() {
  const gs = ctrl.gameState || {};
  if (dom.chPlayerPill && ctrl.self) {
    dom.chPlayerPill.textContent = `P${ctrl.self.slot + 1} ${ctrl.self.name}`;
  }
  if (dom.chCtrlAlt) {
    const alt = Number.isFinite(gs.altitude) ? gs.altitude : 0;
    const maxAlt = Number.isFinite(gs.maxAltitude) ? gs.maxAltitude : 116;
    dom.chCtrlAlt.textContent = `${alt}m / ${maxAlt}m`;
  }
  if (dom.chCtrlStatus) {
    const cp = Number.isFinite(gs.checkpoint) ? gs.checkpoint : 0;
    const totalCp = Number.isFinite(gs.totalCheckpoints) ? gs.totalCheckpoints : 3;
    const lavaText = gs.swept ? 'TERSAPU!' : `Pos ${cp}/${totalCp}`;
    dom.chCtrlStatus.textContent = lavaText;
  }
  if (dom.btnChGrab) {
    dom.btnChGrab.classList.toggle('is-grabbing', Boolean(gs.grabbing || chTouchState.grab));
  }
}

function syncChTouchVisuals() {
  dom.btnChLeft?.classList.toggle('is-pressed', chTouchState.left);
  dom.btnChRight?.classList.toggle('is-pressed', chTouchState.right);
  dom.btnChGrab?.classList.toggle('is-pressed', chTouchState.grab);
  dom.btnChGrab?.classList.toggle('is-grabbing', Boolean(ctrl.gameState?.grabbing || chTouchState.grab));
  dom.btnChJump?.classList.toggle('is-pressed', chTouchState.jump);
}

function flushChInput(force = false) {
  if (ctrl.layout !== 'chained' && !force) return;
  const changed =
    chTouchState.left !== chSentState.left ||
    chTouchState.right !== chSentState.right ||
    chTouchState.jump !== chSentState.jump ||
    chTouchState.grab !== chSentState.grab;
  if (!changed && !force) return;

  if (!chSentState.jump && chTouchState.jump) triggerHaptic(16);
  if (!chSentState.grab && chTouchState.grab) triggerHaptic(12);

  chSentState.left = chTouchState.left;
  chSentState.right = chTouchState.right;
  chSentState.jump = chTouchState.jump;
  chSentState.grab = chTouchState.grab;

  sendRealtimeInput({
    t: 'input',
    layout: 'chained',
    input: {
      left: chTouchState.left,
      right: chTouchState.right,
      jump: chTouchState.jump,
      grab: chTouchState.grab
    }
  }, { discrete: true });
}

function resetChInputs() {
  chMousePointers.clear();
  const hadAny = chTouchState.left || chTouchState.right || chTouchState.jump || chTouchState.grab;
  chTouchState.left = false;
  chTouchState.right = false;
  chTouchState.jump = false;
  chTouchState.grab = false;
  syncChTouchVisuals();
  if (hadAny) flushChInput(true);
}

function evaluateChTouches(touchList) {
  const next = { left: false, right: false, jump: false, grab: false };
  const dpadRect = dom.chDpadZone?.getBoundingClientRect();
  const grabRect = dom.btnChGrab?.getBoundingClientRect();
  const jumpRect = dom.btnChJump?.getBoundingClientRect();

  for (let i = 0; i < touchList.length; i += 1) {
    const t = touchList[i];
    const x = t.clientX;
    const y = t.clientY;
    if (dpadRect && pointInRect(x, y, dpadRect)) {
      if (x < dpadRect.left + dpadRect.width * 0.5) next.left = true;
      else next.right = true;
    }
    if (grabRect && pointInRect(x, y, grabRect)) {
      next.grab = true;
    }
    if (jumpRect && pointInRect(x, y, jumpRect)) {
      next.jump = true;
    }
  }

  chTouchState.left = next.left;
  chTouchState.right = next.right;
  chTouchState.grab = next.grab;
  chTouchState.jump = next.jump;
  syncChTouchVisuals();
}

function recomputeChMousePointers() {
  chTouchState.left = false;
  chTouchState.right = false;
  chTouchState.grab = false;
  chTouchState.jump = false;
  for (const btnName of chMousePointers.values()) {
    if (btnName in chTouchState) chTouchState[btnName] = true;
  }
  syncChTouchVisuals();
  flushChInput(true);
}

if (dom.chPadSurface) {
  dom.chPadSurface.addEventListener('touchstart', (e) => {
    e.preventDefault();
    requestWakeLock();
    evaluateChTouches(e.touches);
    flushChInput(true);
  }, { passive: false });

  dom.chPadSurface.addEventListener('touchmove', (e) => {
    e.preventDefault();
    evaluateChTouches(e.touches);
    flushChInput(false);
  }, { passive: false });

  const onChTouchEnd = (e) => {
    e.preventDefault();
    evaluateChTouches(e.touches);
    flushChInput(true);
  };
  dom.chPadSurface.addEventListener('touchend', onChTouchEnd, { passive: false });
  dom.chPadSurface.addEventListener('touchcancel', onChTouchEnd, { passive: false });

  dom.chPadSurface.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return;
    e.preventDefault();
    requestWakeLock();
    const dpadRect = dom.chDpadZone?.getBoundingClientRect();
    if (dpadRect && pointInRect(e.clientX, e.clientY, dpadRect)) {
      chMousePointers.set(e.pointerId, e.clientX < dpadRect.left + dpadRect.width * 0.5 ? 'left' : 'right');
    } else if (e.target.closest('#btn-ch-grab')) {
      chMousePointers.set(e.pointerId, 'grab');
    } else if (e.target.closest('#btn-ch-jump')) {
      chMousePointers.set(e.pointerId, 'jump');
    }
    recomputeChMousePointers();
  });

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const prev = chMousePointers.get(e.pointerId);
    if (prev !== 'left' && prev !== 'right') return;
    const dpadRect = dom.chDpadZone?.getBoundingClientRect();
    if (!dpadRect || !pointInRect(e.clientX, e.clientY, dpadRect)) return;
    const nextDir = e.clientX < dpadRect.left + dpadRect.width * 0.5 ? 'left' : 'right';
    if (nextDir !== prev) {
      chMousePointers.set(e.pointerId, nextDir);
      recomputeChMousePointers();
    }
  });

  const onChMouseUp = (e) => {
    if (e.pointerType === 'touch') return;
    if (chMousePointers.delete(e.pointerId)) {
      recomputeChMousePointers();
    }
  };
  window.addEventListener('pointerup', onChMouseUp);
  window.addEventListener('pointercancel', onChMouseUp);
}

dom.btnChPause?.addEventListener('click', () => {
  triggerHaptic(16);
  releaseAllInputs();
  sendWs({ t: 'pause_toggle' });
});

// Kontroller DAPUR KILAT (Joystick kiri + AMBIL/TARUH + AKSI)
const kitInputState = {
  x: 0,
  y: 0,
  grab: false,
  action: false,
  lastSentX: 0,
  lastSentY: 0,
  lastSentGrab: false,
  lastSentAction: false,
  lastSentTime: 0,
  pendingTimer: null
};

let kitJoyTouchId = null;
let kitJoyCenterX = 0;
let kitJoyCenterY = 0;
let kitJoyMaxRadius = 60;
let kitMouseJoyActive = false;
const kitGrabTouchIds = new Set();
const kitActionTouchIds = new Set();

function renderKitchenHud() {
  const st = ctrl.gameState;
  if (dom.kitHolding) {
    dom.kitHolding.textContent = st?.holdingLabel || 'Tangan Kosong';
  }
  if (dom.kitScore) {
    dom.kitScore.textContent = `Skor ${st ? Number(st.score) || 0 : 0}`;
  }
  if (dom.kitTimer) {
    const sec = Math.max(0, Number(st ? st.timeLeftSec : 180) || 0);
    const m = Math.floor(sec / 60);
    const rem = sec % 60;
    dom.kitTimer.textContent = `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }
  if (dom.kitGrabSub) {
    dom.kitGrabSub.textContent = st?.grabHint || 'Ambil / Taruh';
  }
  if (dom.kitActionSub) {
    dom.kitActionSub.textContent = st?.actionHint || 'Tahan: Potong / Cuci';
  }
  if (dom.btnKitAction) {
    dom.btnKitAction.classList.toggle('is-ready', Boolean(st?.canAction));
  }
}

function setKitchenJoyVisual(nx, ny) {
  if (!dom.kitJoyKnob) return;
  const px = nx * kitJoyMaxRadius * 0.72;
  const py = ny * kitJoyMaxRadius * 0.72;
  dom.kitJoyKnob.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
}

function flushKitchenInput(forceImmediate = false) {
  if ((!ctrl.connected && !rtcPeer.isOpen()) || !ctrl.joined || ctrl.layout !== 'kitchen') return;

  const qx = quantize(kitInputState.x);
  const qy = quantize(kitInputState.y);
  const grab = kitInputState.grab;
  const action = kitInputState.action;

  const changed =
    qx !== kitInputState.lastSentX ||
    qy !== kitInputState.lastSentY ||
    grab !== kitInputState.lastSentGrab ||
    action !== kitInputState.lastSentAction;
  if (!changed) return;

  const now = performance.now();
  const elapsed = now - kitInputState.lastSentTime;
  const discreteEdge =
    grab !== kitInputState.lastSentGrab ||
    action !== kitInputState.lastSentAction ||
    (qx === 0 && qy === 0);

  if (forceImmediate || discreteEdge || elapsed >= INPUT_MIN_INTERVAL_MS) {
    if (kitInputState.pendingTimer) {
      clearTimeout(kitInputState.pendingTimer);
      kitInputState.pendingTimer = null;
    }
    kitInputState.lastSentX = qx;
    kitInputState.lastSentY = qy;
    kitInputState.lastSentGrab = grab;
    kitInputState.lastSentAction = action;
    kitInputState.lastSentTime = now;

    sendRealtimeInput(
      { t: 'input', layout: 'kitchen', input: { x: qx, y: qy, grab, action } },
      { discrete: discreteEdge }
    );
  } else if (!kitInputState.pendingTimer) {
    kitInputState.pendingTimer = window.setTimeout(() => {
      kitInputState.pendingTimer = null;
      flushKitchenInput(true);
    }, INPUT_MIN_INTERVAL_MS - elapsed);
  }
}

function resetKitchenInputs() {
  kitJoyTouchId = null;
  kitMouseJoyActive = false;
  kitGrabTouchIds.clear();
  kitActionTouchIds.clear();
  setKitchenJoyVisual(0, 0);
  dom.btnKitGrab?.classList.remove('is-pressed');
  dom.btnKitAction?.classList.remove('is-pressed');
  const hadAny =
    kitInputState.x !== 0 || kitInputState.y !== 0 || kitInputState.grab || kitInputState.action;
  kitInputState.x = 0;
  kitInputState.y = 0;
  kitInputState.grab = false;
  kitInputState.action = false;
  if (hadAny) flushKitchenInput(true);
}

function updateKitchenJoyPoint(clientX, clientY) {
  const dx = clientX - kitJoyCenterX;
  const dy = clientY - kitJoyCenterY;
  const dist = Math.hypot(dx, dy);
  let nx = 0;
  let ny = 0;
  if (dist > 0) {
    const norm = Math.min(dist, kitJoyMaxRadius) / kitJoyMaxRadius;
    if (norm >= JOYSTICK_DEADZONE) {
      const scaled = (norm - JOYSTICK_DEADZONE) / (1 - JOYSTICK_DEADZONE);
      nx = (dx / dist) * scaled;
      ny = (dy / dist) * scaled;
    }
  }
  setKitchenJoyVisual(nx, ny);
  kitInputState.x = nx;
  kitInputState.y = ny;
  flushKitchenInput(false);
}

function startKitchenJoyAt(clientX, clientY) {
  if (!dom.kitJoyBase) return;
  const rect = dom.kitJoyBase.getBoundingClientRect();
  kitJoyCenterX = rect.left + rect.width * 0.5;
  kitJoyCenterY = rect.top + rect.height * 0.5;
  kitJoyMaxRadius = Math.max(40, rect.width * 0.45);
  updateKitchenJoyPoint(clientX, clientY);
}

function endKitchenJoy() {
  kitJoyTouchId = null;
  kitMouseJoyActive = false;
  setKitchenJoyVisual(0, 0);
  kitInputState.x = 0;
  kitInputState.y = 0;
  flushKitchenInput(true);
}

if (dom.kitJoyZone) {
  dom.kitJoyZone.addEventListener('touchstart', (e) => {
    e.preventDefault();
    requestWakeLock();
    if (kitJoyTouchId !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    kitJoyTouchId = t.identifier;
    startKitchenJoyAt(t.clientX, t.clientY);
  }, { passive: false });

  dom.kitJoyZone.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (kitJoyTouchId === null) return;
    for (const t of e.changedTouches) {
      if (t.identifier === kitJoyTouchId) {
        updateKitchenJoyPoint(t.clientX, t.clientY);
        break;
      }
    }
  }, { passive: false });

  const onKitJoyEnd = (e) => {
    e.preventDefault();
    if (kitJoyTouchId === null) return;
    for (const t of e.changedTouches) {
      if (t.identifier === kitJoyTouchId) {
        endKitchenJoy();
        break;
      }
    }
  };
  dom.kitJoyZone.addEventListener('touchend', onKitJoyEnd, { passive: false });
  dom.kitJoyZone.addEventListener('touchcancel', onKitJoyEnd, { passive: false });

  dom.kitJoyZone.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    kitMouseJoyActive = true;
    startKitchenJoyAt(e.clientX, e.clientY);
  });
}

function bindKitchenHoldBtn(btnEl, touchSet, keyName) {
  if (!btnEl) return;
  btnEl.addEventListener('touchstart', (e) => {
    e.preventDefault();
    requestWakeLock();
    for (const t of e.changedTouches) touchSet.add(t.identifier);
    if (!kitInputState[keyName]) triggerHaptic(14);
    btnEl.classList.add('is-pressed');
    kitInputState[keyName] = true;
    flushKitchenInput(true);
  }, { passive: false });

  const onEnd = (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) touchSet.delete(t.identifier);
    if (touchSet.size === 0) {
      btnEl.classList.remove('is-pressed');
      kitInputState[keyName] = false;
      flushKitchenInput(true);
    }
  };
  btnEl.addEventListener('touchend', onEnd, { passive: false });
  btnEl.addEventListener('touchcancel', onEnd, { passive: false });

  btnEl.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    if (!kitInputState[keyName]) triggerHaptic(14);
    btnEl.classList.add('is-pressed');
    kitInputState[keyName] = true;
    flushKitchenInput(true);
  });
}

bindKitchenHoldBtn(dom.btnKitGrab, kitGrabTouchIds, 'grab');
bindKitchenHoldBtn(dom.btnKitAction, kitActionTouchIds, 'action');

window.addEventListener('mousemove', (e) => {
  if (kitMouseJoyActive) updateKitchenJoyPoint(e.clientX, e.clientY);
});

window.addEventListener('mouseup', () => {
  if (kitMouseJoyActive) endKitchenJoy();
  if (kitInputState.grab && kitGrabTouchIds.size === 0) {
    dom.btnKitGrab?.classList.remove('is-pressed');
    kitInputState.grab = false;
    flushKitchenInput(true);
  }
  if (kitInputState.action && kitActionTouchIds.size === 0) {
    dom.btnKitAction?.classList.remove('is-pressed');
    kitInputState.action = false;
    flushKitchenInput(true);
  }
});

// Kontroler LANTAI LAVA (KIRI, KANAN, DORONG, LOMPAT)
const LAVA_ITEM_LABELS = {
  shield: 'PERISAI',
  super_jump: 'LOMPAT+',
  freeze_lava: 'LAVA BEKU'
};
const lvTouchState = { left: false, right: false, push: false, jump: false };
const lvSentState = { left: false, right: false, push: false, jump: false };
const lvMousePointers = new Map();

function renderLavaHud() {
  const gs = ctrl.gameState || {};
  if (dom.lvPlayerPill && ctrl.self) {
    dom.lvPlayerPill.textContent = `P${ctrl.self.slot + 1} ${ctrl.self.name}`;
  }
  if (dom.lvRoundStat) {
    const r = Number(gs.roundNum) || 1;
    const tot = Number(gs.totalRounds) || 5;
    const sc = Number(gs.matchScore) || 0;
    dom.lvRoundStat.textContent = `R${r}/${tot} | ${sc} pts`;
  }
  const outRound = gs.status === 'eliminated' || gs.status === 'sinking';
  if (dom.lvSpectatorBanner) {
    const wasHidden = dom.lvSpectatorBanner.hidden;
    dom.lvSpectatorBanner.hidden = !outRound;
    if (wasHidden && outRound) resetLvInputs();
  }
  if (dom.lvStatusPill) {
    if (outRound) {
      dom.lvStatusPill.textContent = 'PENONTON';
    } else if (gs.activeItemType) {
      const base = LAVA_ITEM_LABELS[gs.activeItemType] || 'ITEM';
      dom.lvStatusPill.textContent = gs.activeItemTimeSec > 0 ? `${base} ${gs.activeItemTimeSec}s` : base;
    } else if (gs.lavaFrozen) {
      dom.lvStatusPill.textContent = 'LAVA BEKU';
    } else {
      dom.lvStatusPill.textContent = 'BERTAHAN';
    }
  }
  const cd = Number(gs.pushCooldownSec) || 0;
  if (dom.btnLvPush) dom.btnLvPush.classList.toggle('is-cooling', cd > 0.05);
  if (dom.lvPushSub) dom.lvPushSub.textContent = cd > 0.05 ? `${cd.toFixed(1)}s` : 'SIAP';
}

function syncLvTouchVisuals() {
  dom.btnLvLeft?.classList.toggle('is-pressed', lvTouchState.left);
  dom.btnLvRight?.classList.toggle('is-pressed', lvTouchState.right);
  dom.btnLvPush?.classList.toggle('is-pressed', lvTouchState.push);
  dom.btnLvJump?.classList.toggle('is-pressed', lvTouchState.jump);
}

function flushLvInput(force = false) {
  if (ctrl.layout !== 'lava' && !force) return;
  const changed =
    lvTouchState.left !== lvSentState.left ||
    lvTouchState.right !== lvSentState.right ||
    lvTouchState.push !== lvSentState.push ||
    lvTouchState.jump !== lvSentState.jump;
  if (!changed && !force) return;

  if (!lvSentState.jump && lvTouchState.jump) triggerHaptic(16);
  if (!lvSentState.push && lvTouchState.push) triggerHaptic(14);

  Object.assign(lvSentState, lvTouchState);
  sendRealtimeInput(
    { t: 'input', layout: 'lava', input: { ...lvTouchState } },
    { discrete: true }
  );
}

function resetLvInputs() {
  lvMousePointers.clear();
  const hadAny = lvTouchState.left || lvTouchState.right || lvTouchState.push || lvTouchState.jump;
  lvTouchState.left = false;
  lvTouchState.right = false;
  lvTouchState.push = false;
  lvTouchState.jump = false;
  syncLvTouchVisuals();
  if (hadAny) flushLvInput(true);
}

function evaluateLvTouches(touchList) {
  const next = { left: false, right: false, push: false, jump: false };
  const dpadRect = dom.lvDpadZone?.getBoundingClientRect();
  const pushRect = dom.btnLvPush?.getBoundingClientRect();
  const jumpRect = dom.btnLvJump?.getBoundingClientRect();

  for (let i = 0; i < touchList.length; i += 1) {
    const { clientX: x, clientY: y } = touchList[i];
    if (dpadRect && pointInRect(x, y, dpadRect)) {
      if (x < dpadRect.left + dpadRect.width * 0.5) next.left = true;
      else next.right = true;
    }
    if (pushRect && pointInRect(x, y, pushRect)) next.push = true;
    if (jumpRect && pointInRect(x, y, jumpRect)) next.jump = true;
  }
  Object.assign(lvTouchState, next);
  syncLvTouchVisuals();
}

function recomputeLvMousePointers() {
  lvTouchState.left = false;
  lvTouchState.right = false;
  lvTouchState.push = false;
  lvTouchState.jump = false;
  for (const key of lvMousePointers.values()) {
    if (key in lvTouchState) lvTouchState[key] = true;
  }
  syncLvTouchVisuals();
  flushLvInput(true);
}

if (dom.lvPadSurface) {
  dom.lvPadSurface.addEventListener('touchstart', (e) => {
    e.preventDefault();
    requestWakeLock();
    evaluateLvTouches(e.touches);
    flushLvInput(true);
  }, { passive: false });

  dom.lvPadSurface.addEventListener('touchmove', (e) => {
    e.preventDefault();
    evaluateLvTouches(e.touches);
    flushLvInput(false);
  }, { passive: false });

  const onLvTouchEnd = (e) => {
    e.preventDefault();
    evaluateLvTouches(e.touches);
    flushLvInput(true);
  };
  dom.lvPadSurface.addEventListener('touchend', onLvTouchEnd, { passive: false });
  dom.lvPadSurface.addEventListener('touchcancel', onLvTouchEnd, { passive: false });

  dom.lvPadSurface.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return;
    e.preventDefault();
    requestWakeLock();
    const dpadRect = dom.lvDpadZone?.getBoundingClientRect();
    if (dpadRect && pointInRect(e.clientX, e.clientY, dpadRect)) {
      lvMousePointers.set(e.pointerId, e.clientX < dpadRect.left + dpadRect.width * 0.5 ? 'left' : 'right');
    } else if (e.target.closest('#btn-lv-push')) {
      lvMousePointers.set(e.pointerId, 'push');
    } else if (e.target.closest('#btn-lv-jump')) {
      lvMousePointers.set(e.pointerId, 'jump');
    }
    recomputeLvMousePointers();
  });

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const prev = lvMousePointers.get(e.pointerId);
    if (prev !== 'left' && prev !== 'right') return;
    const dpadRect = dom.lvDpadZone?.getBoundingClientRect();
    if (!dpadRect || !pointInRect(e.clientX, e.clientY, dpadRect)) return;
    const nextDir = e.clientX < dpadRect.left + dpadRect.width * 0.5 ? 'left' : 'right';
    if (nextDir !== prev) {
      lvMousePointers.set(e.pointerId, nextDir);
      recomputeLvMousePointers();
    }
  });

  const onLvMouseUp = (e) => {
    if (e.pointerType === 'touch') return;
    if (lvMousePointers.delete(e.pointerId)) {
      recomputeLvMousePointers();
    }
  };
  window.addEventListener('pointerup', onLvMouseUp);
  window.addEventListener('pointercancel', onLvMouseUp);
}

dom.btnLvPause?.addEventListener('click', () => {
  triggerHaptic(16);
  releaseAllInputs();
  sendWs({ t: 'pause_toggle' });
});

// Kontroler KEJAR LABIRIN (Joystick Virtual + Tombol Sprint)
const MAZE_ITEM_LABELS = {
  speed: 'KILAT',
  shield: 'PERISAI',
  glue: 'LEM',
  fog: 'KABUT'
};

const mzInputState = {
  x: 0,
  y: 0,
  sprint: false,
  lastSentX: 0,
  lastSentY: 0,
  lastSentSprint: false,
  lastSentTime: 0,
  pendingTimer: null
};
let mzJoyTouchId = null;
let mzJoyCenterX = 0;
let mzJoyCenterY = 0;
let mzJoyMaxRadius = 60;
let mzMouseJoyActive = false;
const mzSprintTouchIds = new Set();

function renderMazeHud() {
  const gs = ctrl.gameState || {};
  const role = gs.role || 'runner';
  const isOut = role === 'out';
  const isChaser = role === 'chaser';
  const freezeSec = Number(gs.freezeSec) || 0;
  const isFrozen = freezeSec > 0;
  const staminaPct = Math.max(0, Math.min(100, Number(gs.staminaPct ?? 100)));
  const exhausted = Boolean(gs.exhausted);

  if (dom.mzSpectatorBanner) {
    const wasHidden = dom.mzSpectatorBanner.hidden;
    dom.mzSpectatorBanner.hidden = !isOut;
    if (wasHidden && isOut) resetMazeInputs();
  }

  if (dom.mzRolePill) {
    dom.mzRolePill.classList.toggle('is-chaser', isChaser);
    dom.mzRolePill.classList.toggle('is-frozen', !isChaser && isFrozen);
    dom.mzRolePill.classList.toggle('is-spectator', isOut);
    if (isOut) dom.mzRolePill.textContent = 'KELUAR RONDE';
    else if (isChaser) dom.mzRolePill.textContent = isFrozen ? `PENGEJAR (${freezeSec.toFixed(1)}s)` : 'PENGEJAR!';
    else if (isFrozen) dom.mzRolePill.textContent = `BEKU ${freezeSec.toFixed(1)}s`;
    else dom.mzRolePill.textContent = 'KABUR';
  }

  if (dom.mzRoundStat) {
    const r = Number(gs.roundNum) || 1;
    const tot = Number(gs.totalRounds) || 3;
    const secLeft = Math.max(0, Number(gs.timeLeftSec ?? 90));
    const mm = String(Math.floor(secLeft / 60)).padStart(2, '0');
    const ss = String(secLeft % 60).padStart(2, '0');
    const sc = Number(gs.scoreSec || 0).toFixed(1);
    dom.mzRoundStat.textContent = `R${r}/${tot} | ${mm}:${ss} | ${sc} dtk`;
  }

  if (dom.mzItemPill) {
    dom.mzItemPill.classList.toggle('is-fog', Boolean(gs.fogActive && isChaser));
    if (gs.activeItemType) {
      const lbl = MAZE_ITEM_LABELS[gs.activeItemType] || 'ITEM';
      dom.mzItemPill.textContent = gs.activeItemSec > 0 ? `${lbl} ${gs.activeItemSec}s` : lbl;
    } else if (gs.fogActive && isChaser) {
      dom.mzItemPill.textContent = 'TERKENA KABUT';
    } else if (gs.glueSlow) {
      dom.mzItemPill.textContent = 'TERKENA LEM';
    } else {
      dom.mzItemPill.textContent = 'BELUM ADA ITEM';
    }
  }

  if (dom.btnMzSprint) {
    dom.btnMzSprint.classList.toggle('is-chaser', isChaser);
    dom.btnMzSprint.classList.toggle('is-frozen', isFrozen);
    dom.btnMzSprint.classList.toggle('is-exhausted', !isChaser && !isFrozen && exhausted);
  }
  if (dom.mzSprintTitle) {
    if (isFrozen) dom.mzSprintTitle.textContent = `BEKU ${freezeSec.toFixed(1)}s`;
    else if (isChaser) dom.mzSprintTitle.textContent = 'KEJAR!';
    else dom.mzSprintTitle.textContent = exhausted ? 'PULIH...' : 'SPRINT';
  }
  if (dom.mzSprintSub) {
    if (isFrozen) dom.mzSprintSub.textContent = 'TIDAK BISA BERGERAK SEBENTAR';
    else if (isChaser) dom.mzSprintSub.textContent = 'LARI BIASA LEBIH CEPAT';
    else dom.mzSprintSub.textContent = `STAMINA ${staminaPct}%`;
  }
  if (dom.mzStaminaFill) {
    dom.mzStaminaFill.style.width = `${isChaser ? 100 : staminaPct}%`;
  }
}

function setMazeJoyVisual(nx, ny) {
  if (!dom.mzJoyKnob) return;
  const px = nx * mzJoyMaxRadius * 0.72;
  const py = ny * mzJoyMaxRadius * 0.72;
  dom.mzJoyKnob.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
}

function flushMazeInput(forceImmediate = false) {
  if ((!ctrl.connected && !rtcPeer.isOpen()) || !ctrl.joined || ctrl.layout !== 'maze') return;

  const qx = quantize(mzInputState.x);
  const qy = quantize(mzInputState.y);
  const sprint = mzInputState.sprint;

  const changed =
    qx !== mzInputState.lastSentX ||
    qy !== mzInputState.lastSentY ||
    sprint !== mzInputState.lastSentSprint;
  if (!changed && !forceImmediate) return;

  const now = performance.now();
  const elapsed = now - mzInputState.lastSentTime;
  const discreteEdge =
    sprint !== mzInputState.lastSentSprint || (qx === 0 && qy === 0);

  if (forceImmediate || discreteEdge || elapsed >= INPUT_MIN_INTERVAL_MS) {
    if (mzInputState.pendingTimer) {
      clearTimeout(mzInputState.pendingTimer);
      mzInputState.pendingTimer = null;
    }
    mzInputState.lastSentX = qx;
    mzInputState.lastSentY = qy;
    mzInputState.lastSentSprint = sprint;
    mzInputState.lastSentTime = now;

    sendRealtimeInput(
      { t: 'input', layout: 'maze', input: { x: qx, y: qy, sprint } },
      { discrete: discreteEdge }
    );
  } else if (!mzInputState.pendingTimer) {
    mzInputState.pendingTimer = window.setTimeout(() => {
      mzInputState.pendingTimer = null;
      flushMazeInput(true);
    }, INPUT_MIN_INTERVAL_MS - elapsed);
  }
}

function resetMazeInputs() {
  mzJoyTouchId = null;
  mzMouseJoyActive = false;
  mzSprintTouchIds.clear();
  setMazeJoyVisual(0, 0);
  dom.btnMzSprint?.classList.remove('is-pressed');
  const hadAny = mzInputState.x !== 0 || mzInputState.y !== 0 || mzInputState.sprint;
  mzInputState.x = 0;
  mzInputState.y = 0;
  mzInputState.sprint = false;
  if (hadAny) flushMazeInput(true);
}

function updateMazeJoyPoint(clientX, clientY) {
  const dx = clientX - mzJoyCenterX;
  const dy = clientY - mzJoyCenterY;
  const dist = Math.hypot(dx, dy);
  let nx = 0;
  let ny = 0;
  if (dist > 0) {
    const norm = Math.min(dist, mzJoyMaxRadius) / mzJoyMaxRadius;
    if (norm >= JOYSTICK_DEADZONE) {
      const scaled = (norm - JOYSTICK_DEADZONE) / (1 - JOYSTICK_DEADZONE);
      nx = (dx / dist) * scaled;
      ny = (dy / dist) * scaled;
    }
  }
  setMazeJoyVisual(nx, ny);
  mzInputState.x = nx;
  mzInputState.y = ny;
  flushMazeInput(false);
}

function startMazeJoyAt(clientX, clientY) {
  if (!dom.mzJoyBase) return;
  const rect = dom.mzJoyBase.getBoundingClientRect();
  mzJoyCenterX = rect.left + rect.width * 0.5;
  mzJoyCenterY = rect.top + rect.height * 0.5;
  mzJoyMaxRadius = Math.max(40, rect.width * 0.45);
  updateMazeJoyPoint(clientX, clientY);
}

function endMazeJoy() {
  mzJoyTouchId = null;
  mzMouseJoyActive = false;
  setMazeJoyVisual(0, 0);
  mzInputState.x = 0;
  mzInputState.y = 0;
  flushMazeInput(true);
}

if (dom.mzJoyZone) {
  dom.mzJoyZone.addEventListener('touchstart', (e) => {
    e.preventDefault();
    requestWakeLock();
    if (mzJoyTouchId !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    mzJoyTouchId = t.identifier;
    startMazeJoyAt(t.clientX, t.clientY);
  }, { passive: false });

  dom.mzJoyZone.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (mzJoyTouchId === null) return;
    for (const t of e.changedTouches) {
      if (t.identifier === mzJoyTouchId) {
        updateMazeJoyPoint(t.clientX, t.clientY);
        break;
      }
    }
  }, { passive: false });

  const onMzJoyEnd = (e) => {
    e.preventDefault();
    if (mzJoyTouchId === null) return;
    for (const t of e.changedTouches) {
      if (t.identifier === mzJoyTouchId) {
        endMazeJoy();
        break;
      }
    }
  };
  dom.mzJoyZone.addEventListener('touchend', onMzJoyEnd, { passive: false });
  dom.mzJoyZone.addEventListener('touchcancel', onMzJoyEnd, { passive: false });

  dom.mzJoyZone.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    requestWakeLock();
    mzMouseJoyActive = true;
    startMazeJoyAt(e.clientX, e.clientY);
  });
}

if (dom.btnMzSprint) {
  dom.btnMzSprint.addEventListener('touchstart', (e) => {
    e.preventDefault();
    requestWakeLock();
    for (const t of e.changedTouches) mzSprintTouchIds.add(t.identifier);
    if (!mzInputState.sprint) triggerHaptic(14);
    dom.btnMzSprint.classList.add('is-pressed');
    mzInputState.sprint = true;
    flushMazeInput(true);
  }, { passive: false });

  const onMzSprintEnd = (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) mzSprintTouchIds.delete(t.identifier);
    if (mzSprintTouchIds.size === 0) {
      dom.btnMzSprint.classList.remove('is-pressed');
      mzInputState.sprint = false;
      flushMazeInput(true);
    }
  };
  dom.btnMzSprint.addEventListener('touchend', onMzSprintEnd, { passive: false });
  dom.btnMzSprint.addEventListener('touchcancel', onMzSprintEnd, { passive: false });

  dom.btnMzSprint.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    requestWakeLock();
    if (!mzInputState.sprint) triggerHaptic(14);
    dom.btnMzSprint.classList.add('is-pressed');
    mzInputState.sprint = true;
    flushMazeInput(true);
  });
}

window.addEventListener('mousemove', (e) => {
  if (mzMouseJoyActive) updateMazeJoyPoint(e.clientX, e.clientY);
});

window.addEventListener('mouseup', () => {
  if (mzMouseJoyActive) endMazeJoy();
  if (mzInputState.sprint && mzSprintTouchIds.size === 0) {
    dom.btnMzSprint?.classList.remove('is-pressed');
    mzInputState.sprint = false;
    flushMazeInput(true);
  }
});

// Kontroler IKAN MAKAN IKAN (Joystick Virtual + Tombol Dash)
const OCEAN_ITEM_LABELS = {
  shield: 'PELINDUNG',
  speed: 'CEPAT',
  magnet: 'MAGNET'
};

const ocInputState = {
  x: 0,
  y: 0,
  dash: false,
  lastSentX: 0,
  lastSentY: 0,
  lastSentDash: false,
  lastSentTime: 0,
  pendingTimer: null
};
let ocJoyTouchId = null;
let ocJoyCenterX = 0;
let ocJoyCenterY = 0;
let ocJoyMaxRadius = 60;
let ocMouseJoyActive = false;
const ocDashTouchIds = new Set();

function renderOceanHud() {
  const gs = ctrl.gameState || {};
  const st = gs.status || 'alive';
  const isOut = st === 'out';
  const isRespawn = st === 'respawning';
  const showBanner = isOut || isRespawn;

  if (dom.ocOverlayBanner) {
    const wasHidden = dom.ocOverlayBanner.hidden;
    dom.ocOverlayBanner.hidden = !showBanner;
    if (wasHidden && showBanner) resetOceanInputs();
    if (isOut) {
      if (dom.ocOverlayKicker) dom.ocOverlayKicker.textContent = 'KELUAR RONDE INI';
      if (dom.ocOverlayTitle) dom.ocOverlayTitle.textContent = 'Menunggu Ronde Berikutnya';
      if (dom.ocOverlayDesc) dom.ocOverlayDesc.textContent = 'Ikanmu kembali berenang saat ronde baru dimulai.';
    } else if (isRespawn) {
      if (dom.ocOverlayKicker) dom.ocOverlayKicker.textContent = 'TERMAKAN';
      if (dom.ocOverlayTitle) dom.ocOverlayTitle.textContent = `Muncul Kembali (${gs.respawnSec || 1}s)`;
      if (dom.ocOverlayDesc) dom.ocOverlayDesc.textContent = 'Kamu muncul lagi sebagai ikan kecil di spot aman.';
    }
  }

  if (dom.ocSizePill) {
    dom.ocSizePill.textContent = `${Number(gs.sizeCm ?? 18)} cm`;
  }

  if (dom.ocRoundStat) {
    const r = Number(gs.roundNum) || 1;
    const tot = Number(gs.totalRounds) || 3;
    const secLeft = Math.max(0, Number(gs.timeLeftSec ?? 120));
    const mm = String(Math.floor(secLeft / 60)).padStart(2, '0');
    const ss = String(secLeft % 60).padStart(2, '0');
    const sc = Number(gs.matchScore || 0);
    dom.ocRoundStat.textContent = `R${r}/${tot} | ${mm}:${ss} | ${sc} pts`;
  }

  if (dom.ocStatusPill) {
    dom.ocStatusPill.classList.toggle('is-shield', gs.activeItemType === 'shield');
    dom.ocStatusPill.classList.toggle('is-weed', Boolean(gs.hiddenInWeed && !gs.activeItemType));
    dom.ocStatusPill.classList.toggle('is-shark', Boolean(gs.sharkAlert && !gs.activeItemType && !gs.hiddenInWeed));
    if (gs.activeItemType) {
      const lbl = OCEAN_ITEM_LABELS[gs.activeItemType] || 'ITEM';
      dom.ocStatusPill.textContent = gs.activeItemSec > 0 ? `${lbl} ${gs.activeItemSec}s` : lbl;
    } else if (gs.hiddenInWeed) {
      dom.ocStatusPill.textContent = 'SEMBUNYI';
    } else if (gs.sharkAlert) {
      dom.ocStatusPill.textContent = 'AWAS HIU!';
    } else {
      dom.ocStatusPill.textContent = 'BERENANG';
    }
  }

  const cd = Number(gs.dashCooldownSec) || 0;
  const readyPct = Math.max(0, Math.min(100, Math.round((Number(gs.dashReadyRatio ?? 1)) * 100)));
  if (dom.btnOcDash) dom.btnOcDash.classList.toggle('is-cooling', cd > 0.05);
  if (dom.ocDashSub) dom.ocDashSub.textContent = cd > 0.05 ? `PULIH ${cd.toFixed(1)}s` : 'SIAP';
  if (dom.ocDashFill) dom.ocDashFill.style.width = `${readyPct}%`;
}

function setOceanJoyVisual(nx, ny) {
  if (!dom.ocJoyKnob) return;
  const px = nx * ocJoyMaxRadius * 0.72;
  const py = ny * ocJoyMaxRadius * 0.72;
  dom.ocJoyKnob.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
}

function flushOceanInput(forceImmediate = false) {
  if ((!ctrl.connected && !rtcPeer.isOpen()) || !ctrl.joined || ctrl.layout !== 'ocean') return;

  const qx = quantize(ocInputState.x);
  const qy = quantize(ocInputState.y);
  const dash = ocInputState.dash;

  const changed =
    qx !== ocInputState.lastSentX ||
    qy !== ocInputState.lastSentY ||
    dash !== ocInputState.lastSentDash;
  if (!changed && !forceImmediate) return;

  const now = performance.now();
  const elapsed = now - ocInputState.lastSentTime;
  const discreteEdge =
    dash !== ocInputState.lastSentDash || (qx === 0 && qy === 0);

  if (forceImmediate || discreteEdge || elapsed >= INPUT_MIN_INTERVAL_MS) {
    if (ocInputState.pendingTimer) {
      clearTimeout(ocInputState.pendingTimer);
      ocInputState.pendingTimer = null;
    }
    ocInputState.lastSentX = qx;
    ocInputState.lastSentY = qy;
    ocInputState.lastSentDash = dash;
    ocInputState.lastSentTime = now;

    sendRealtimeInput(
      { t: 'input', layout: 'ocean', input: { x: qx, y: qy, dash } },
      { discrete: discreteEdge }
    );
  } else if (!ocInputState.pendingTimer) {
    ocInputState.pendingTimer = window.setTimeout(() => {
      ocInputState.pendingTimer = null;
      flushOceanInput(true);
    }, INPUT_MIN_INTERVAL_MS - elapsed);
  }
}

function resetOceanInputs() {
  ocJoyTouchId = null;
  ocMouseJoyActive = false;
  ocDashTouchIds.clear();
  setOceanJoyVisual(0, 0);
  dom.btnOcDash?.classList.remove('is-pressed');
  const hadAny = ocInputState.x !== 0 || ocInputState.y !== 0 || ocInputState.dash;
  ocInputState.x = 0;
  ocInputState.y = 0;
  ocInputState.dash = false;
  if (hadAny) flushOceanInput(true);
}

function updateOceanJoyPoint(clientX, clientY) {
  const dx = clientX - ocJoyCenterX;
  const dy = clientY - ocJoyCenterY;
  const dist = Math.hypot(dx, dy);
  let nx = 0;
  let ny = 0;
  if (dist > 0) {
    const norm = Math.min(dist, ocJoyMaxRadius) / ocJoyMaxRadius;
    if (norm >= JOYSTICK_DEADZONE) {
      const scaled = (norm - JOYSTICK_DEADZONE) / (1 - JOYSTICK_DEADZONE);
      nx = (dx / dist) * scaled;
      ny = (dy / dist) * scaled;
    }
  }
  setOceanJoyVisual(nx, ny);
  ocInputState.x = nx;
  ocInputState.y = ny;
  flushOceanInput(false);
}

function startOceanJoyAt(clientX, clientY) {
  if (!dom.ocJoyBase) return;
  const rect = dom.ocJoyBase.getBoundingClientRect();
  ocJoyCenterX = rect.left + rect.width * 0.5;
  ocJoyCenterY = rect.top + rect.height * 0.5;
  ocJoyMaxRadius = Math.max(40, rect.width * 0.45);
  updateOceanJoyPoint(clientX, clientY);
}

function endOceanJoy() {
  ocJoyTouchId = null;
  ocMouseJoyActive = false;
  setOceanJoyVisual(0, 0);
  ocInputState.x = 0;
  ocInputState.y = 0;
  flushOceanInput(true);
}

if (dom.ocJoyZone) {
  dom.ocJoyZone.addEventListener('touchstart', (e) => {
    e.preventDefault();
    requestWakeLock();
    if (ocJoyTouchId !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    ocJoyTouchId = t.identifier;
    startOceanJoyAt(t.clientX, t.clientY);
  }, { passive: false });

  dom.ocJoyZone.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (ocJoyTouchId === null) return;
    for (const t of e.changedTouches) {
      if (t.identifier === ocJoyTouchId) {
        updateOceanJoyPoint(t.clientX, t.clientY);
        break;
      }
    }
  }, { passive: false });

  const onOcJoyEnd = (e) => {
    e.preventDefault();
    if (ocJoyTouchId === null) return;
    for (const t of e.changedTouches) {
      if (t.identifier === ocJoyTouchId) {
        endOceanJoy();
        break;
      }
    }
  };
  dom.ocJoyZone.addEventListener('touchend', onOcJoyEnd, { passive: false });
  dom.ocJoyZone.addEventListener('touchcancel', onOcJoyEnd, { passive: false });

  dom.ocJoyZone.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    requestWakeLock();
    ocMouseJoyActive = true;
    startOceanJoyAt(e.clientX, e.clientY);
  });
}

if (dom.btnOcDash) {
  dom.btnOcDash.addEventListener('touchstart', (e) => {
    e.preventDefault();
    requestWakeLock();
    for (const t of e.changedTouches) ocDashTouchIds.add(t.identifier);
    if (!ocInputState.dash) triggerHaptic(14);
    dom.btnOcDash.classList.add('is-pressed');
    ocInputState.dash = true;
    flushOceanInput(true);
  }, { passive: false });

  const onOcDashEnd = (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) ocDashTouchIds.delete(t.identifier);
    if (ocDashTouchIds.size === 0) {
      dom.btnOcDash.classList.remove('is-pressed');
      ocInputState.dash = false;
      flushOceanInput(true);
    }
  };
  dom.btnOcDash.addEventListener('touchend', onOcDashEnd, { passive: false });
  dom.btnOcDash.addEventListener('touchcancel', onOcDashEnd, { passive: false });

  dom.btnOcDash.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    requestWakeLock();
    if (!ocInputState.dash) triggerHaptic(14);
    dom.btnOcDash.classList.add('is-pressed');
    ocInputState.dash = true;
    flushOceanInput(true);
  });
}

window.addEventListener('mousemove', (e) => {
  if (ocMouseJoyActive) updateOceanJoyPoint(e.clientX, e.clientY);
});

window.addEventListener('mouseup', () => {
  if (ocMouseJoyActive) endOceanJoy();
  if (ocInputState.dash && ocDashTouchIds.size === 0) {
    dom.btnOcDash?.classList.remove('is-pressed');
    ocInputState.dash = false;
    flushOceanInput(true);
  }
});

dom.btnCtrlPairSwap?.addEventListener('click', () => {
  triggerHaptic(14);
  sendWs({ t: 'host_action', action: 'swap_bara_roles' });
});

dom.btnCtrlPairConfirm?.addEventListener('click', () => {
  triggerHaptic([20, 18, 28]);
  sendWs({ t: 'host_action', action: 'confirm_pair' });
});

dom.btnCtrlPairBack?.addEventListener('click', () => {
  triggerHaptic(14);
  sendWs({ t: 'host_action', action: 'choose_other_game' });
});

dom.btnSiapSwapRoles?.addEventListener('click', () => {
  triggerHaptic(14);
  sendWs({ t: 'host_action', action: 'swap_bara_roles' });
});

dom.btnSiapRepick?.addEventListener('click', () => {
  triggerHaptic(14);
  sendWs({ t: 'host_action', action: 'repick_pair' });
});

if (dom.cheerGrid) {
  dom.cheerGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('.cheer-btn');
    if (!btn) return;
    const emoji = btn.dataset.cheerEmoji;
    if (!emoji) return;
    const now = Date.now();
    if (now - ctrl.lastCheerAt < 250) return;
    ctrl.lastCheerAt = now;
    triggerHaptic(14);
    btn.classList.add('is-sent');
    window.setTimeout(() => btn.classList.remove('is-sent'), 160);
    sendWs({ t: 'cheer', emoji });
  });
}

dom.btnMenuPick?.addEventListener('click', () => {
  if (dom.btnMenuPick.disabled || !ctrl.session) return;
  const idx = Math.max(0, Math.min((ctrl.session.catalog?.length || 1) - 1, ctrl.carouselIndex));
  const game = ctrl.session.catalog[idx];
  if (!game) return;
  triggerHaptic([20, 18, 28]);
  sendWs({ t: 'host_action', action: 'select_game', gameId: game.id });
});

dom.btnMenuLeave?.addEventListener('click', () => {
  triggerHaptic(14);
  sendWs({ t: 'leave' });
});

dom.btnGuestLeave?.addEventListener('click', () => {
  triggerHaptic(14);
  sendWs({ t: 'leave' });
});

// Tombol Form Join, Lobby, Siap, Pause, Hasil
[dom.inputRoom, dom.inputName].forEach((inp) => {
  inp.addEventListener('focus', () => {
    window.setTimeout(() => inp.scrollIntoView({ behavior: 'smooth', block: 'center' }), 200);
  });
});

dom.joinForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const room = dom.inputRoom.value.replace(/\D/g, '').slice(0, 4);
  const name = dom.inputName.value.replace(/\s+/g, ' ').trim();
  if (room.length !== 4) {
    setJoinError('Masukkan kode ruangan 4 digit yang tampil di layar laptop.');
    dom.inputRoom.focus();
    return;
  }
  if (!name) {
    setJoinError('Masukkan nama pemain terlebih dahulu.');
    dom.inputName.focus();
    return;
  }
  if (!ctrl.connected) {
    setJoinError('Belum terhubung ke server. Tunggu sebentar lalu coba lagi.');
    return;
  }
  setJoinError('');
  ctrl.roomCode = room;
  requestWakeLock();
  sendWs({ t: 'join', playerId: ctrl.playerId, name, roomCode: room });
});

dom.btnCtrlOpenMenu.addEventListener('click', () => {
  triggerHaptic(16);
  sendWs({ t: 'host_action', action: 'open_menu' });
});

dom.btnCtrlLeave.addEventListener('click', () => {
  sendWs({ t: 'leave' });
});

dom.btnSiapR1.addEventListener('click', () => {
  triggerHaptic(14);
  sendWs({ t: 'host_action', action: 'set_game_config', rounds: 1 });
});

dom.btnSiapR3.addEventListener('click', () => {
  triggerHaptic(14);
  sendWs({ t: 'host_action', action: 'set_game_config', rounds: 3 });
});

dom.btnReadyToggle.addEventListener('click', () => {
  triggerHaptic([16, 18, 22]);
  sendWs({ t: 'player_ready', ready: !ctrl.self?.ready });
});

dom.btnHostForceStart.addEventListener('click', () => {
  triggerHaptic([20, 18, 28]);
  sendWs({ t: 'host_action', action: 'force_start' });
});

dom.btnHostChangeGame.addEventListener('click', () => {
  triggerHaptic(14);
  sendWs({ t: 'host_action', action: 'choose_other_game' });
});

dom.btnPadPause.addEventListener('click', () => {
  triggerHaptic(16);
  sendWs({ t: 'pause_toggle' });
});

dom.btnCtrlResume.addEventListener('click', () => {
  triggerHaptic(14);
  sendWs({ t: 'pause_toggle' });
});

dom.btnCtrlQuitMenu.addEventListener('click', () => {
  if (!ctrl.quitArmed) {
    ctrl.quitArmed = true;
    dom.btnCtrlQuitMenu.textContent = 'TEKAN LAGI UNTUK KELUAR';
    dom.btnCtrlQuitMenu.classList.add('is-armed');
    triggerHaptic(18);
    ctrl.quitTimer = window.setTimeout(resetQuitConfirmation, 3000);
    return;
  }
  resetQuitConfirmation();
  triggerHaptic([20, 18, 28]);
  sendWs({ t: 'host_action', action: 'choose_other_game' });
});

dom.btnResNextLevel?.addEventListener('click', () => {
  triggerHaptic(16);
  sendWs({ t: 'host_action', action: 'next_level' });
});

dom.btnResAgain.addEventListener('click', () => {
  triggerHaptic(16);
  sendWs({ t: 'host_action', action: 'play_again' });
});

dom.btnResChangeMap?.addEventListener('click', () => {
  triggerHaptic(16);
  sendWs({ t: 'host_action', action: 'change_map' });
});

dom.btnResMenu.addEventListener('click', () => {
  triggerHaptic(16);
  sendWs({ t: 'host_action', action: 'choose_other_game' });
});

dom.btnRetryWs.addEventListener('click', connectWebSocket);

window.addEventListener('pagehide', () => {
  rtcPeer.close();
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.close(1000, 'Halaman ditutup');
  }
});

resolvePlayerId().then((id) => {
  ctrl.playerId = id;
  renderActiveView();
  connectWebSocket();
});
