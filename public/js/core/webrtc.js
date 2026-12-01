// Pengelola koneksi WebRTC P2P DataChannel (jalur cepat HP <-> Laptop dengan fallback otomatis ke WebSocket).

export const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' }
  ],
  iceCandidatePoolSize: 2
};

const DATA_CHANNEL_LABEL = 'pojok-input';
const DATA_CHANNEL_OPTIONS = { ordered: false, maxRetransmits: 2 };
const MAX_ICE_QUEUE = 64;
const MAX_RETRIES = 2;
const RETRY_DELAYS_MS = [3000, 7000];
const CONTROLLER_MAX_BUFFERED = 4096;
const HUB_MAX_BUFFERED = 16384;

/** Checks whether the current browser environment exposes RTCPeerConnection. */
export function isWebRtcSupported() {
  return typeof window !== 'undefined' && typeof window.RTCPeerConnection === 'function';
}

function serializeCandidate(candidate) {
  if (!candidate) return null;
  if (typeof candidate.toJSON === 'function') return candidate.toJSON();
  return {
    candidate: candidate.candidate,
    sdpMid: candidate.sdpMid,
    sdpMLineIndex: candidate.sdpMLineIndex,
    usernameFragment: candidate.usernameFragment
  };
}

function serializeDescription(desc) {
  if (!desc) return null;
  if (typeof desc.toJSON === 'function') return desc.toJSON();
  return { type: desc.type, sdp: desc.sdp };
}

function toSessionDescription(data) {
  return typeof RTCSessionDescription === 'function' ? new RTCSessionDescription(data) : data;
}

function toIceCandidate(data) {
  return typeof RTCIceCandidate === 'function' ? new RTCIceCandidate(data) : data;
}

async function flushIceQueue(pc, queue) {
  while (queue.length > 0) {
    const raw = queue.shift();
    try {
      await pc.addIceCandidate(toIceCandidate(raw));
    } catch {
      // Abaikan kandidat ICE yang kedaluwarsa atau gagal diproses browser.
    }
  }
}

async function addOrQueueIce(pc, state, candidateData) {
  if (!pc || !candidateData) return;
  if (!state.remoteSet) {
    if (state.pendingIce.length < MAX_ICE_QUEUE) {
      state.pendingIce.push(candidateData);
    }
    return;
  }
  try {
    await pc.addIceCandidate(toIceCandidate(candidateData));
  } catch {
    // Abaikan kandidat ICE yang tidak cocok; jalur WebSocket tetap aktif.
  }
}

function safeCloseChannel(dc) {
  if (!dc) return;
  try {
    dc.onopen = null;
    dc.onclose = null;
    dc.onerror = null;
    dc.onmessage = null;
    if (dc.readyState === 'open' || dc.readyState === 'connecting') {
      dc.close();
    }
  } catch {
    // Abaikan error saat membersihkan DataChannel.
  }
}

function safeClosePeer(pc) {
  if (!pc) return;
  try {
    pc.onicecandidate = null;
    pc.ondatachannel = null;
    pc.onconnectionstatechange = null;
    pc.oniceconnectionstatechange = null;
    if (pc.connectionState !== 'closed') {
      pc.close();
    }
  } catch {
    // Abaikan error saat membersihkan RTCPeerConnection.
  }
}

/**
 * Manages one RTCPeerConnection (Offerer) per connected controller on the laptop display.
 */
export class HubRtcManager {
  constructor({ sendSignal, onInput, onPeerStateChange } = {}) {
    this.sendSignal = sendSignal;
    this.onInput = onInput;
    this.onPeerStateChange = onPeerStateChange;
    this.peers = new Map();
    this.connectedIds = new Set();
  }

  /** Synchronizes active peer connections with the currently connected player list. */
  syncPlayers(playersList) {
    if (!isWebRtcSupported()) return;

    const nextIds = new Set(
      (Array.isArray(playersList) ? playersList : [])
        .filter((p) => p && p.connected && p.id)
        .map((p) => p.id)
    );
    this.connectedIds = nextIds;

    for (const pid of Array.from(this.peers.keys())) {
      if (!nextIds.has(pid)) {
        this.disconnectPlayer(pid);
      }
    }

    for (const pid of nextIds) {
      if (!this.peers.has(pid)) {
        this.connectPlayer(pid, 0);
      }
    }
  }

  /** Initiates a WebRTC DataChannel offer to the specified connected player. */
  connectPlayer(playerId, retryCount = 0) {
    if (!isWebRtcSupported() || !playerId || !this.connectedIds.has(playerId)) return;

    const prev = this.peers.get(playerId);
    if (prev) {
      this._teardownEntry(playerId, prev, false);
    }

    let pc;
    let dc;
    try {
      pc = new RTCPeerConnection(RTC_CONFIG);
      dc = pc.createDataChannel(DATA_CHANNEL_LABEL, DATA_CHANNEL_OPTIONS);
    } catch {
      return;
    }

    const entry = {
      pc,
      dc,
      remoteSet: false,
      pendingIce: [],
      open: false,
      createdAt: Date.now(),
      retryCount,
      retryTimer: null,
      closed: false
    };
    this.peers.set(playerId, entry);

    pc.onicecandidate = (ev) => {
      if (!ev.candidate || entry.closed) return;
      this.sendSignal?.(playerId, 'ice', serializeCandidate(ev.candidate));
    };

    const markClosed = (allowRetry) => {
      if (entry.closed) return;
      const wasOpen = entry.open;
      entry.open = false;
      if (wasOpen) {
        this.onPeerStateChange?.(playerId, false);
      }
      if (allowRetry && !entry.retryTimer && this.connectedIds.has(playerId) && entry.retryCount < MAX_RETRIES) {
        const delayMs = RETRY_DELAYS_MS[entry.retryCount] || RETRY_DELAYS_MS[RETRY_DELAYS_MS.length - 1];
        entry.retryTimer = window.setTimeout(() => {
          entry.retryTimer = null;
          if (!entry.closed && this.peers.get(playerId) === entry && this.connectedIds.has(playerId)) {
            this.connectPlayer(playerId, entry.retryCount + 1);
          }
        }, delayMs);
      }
    };

    dc.onopen = () => {
      if (entry.closed || this.peers.get(playerId) !== entry) return;
      entry.open = true;
      entry.retryCount = 0;
      this.onPeerStateChange?.(playerId, true);
    };

    dc.onclose = () => {
      markClosed(false);
    };

    dc.onerror = () => {
      markClosed(false);
    };

    dc.onmessage = (ev) => {
      if (entry.closed || typeof ev.data !== 'string') return;
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }
      if (msg && msg.t === 'i' && msg.d && typeof msg.d === 'object') {
        this.onInput?.(playerId, msg.d, msg.s);
      }
    };

    const handleConnChange = () => {
      if (entry.closed || this.peers.get(playerId) !== entry) return;
      const state = pc.connectionState || pc.iceConnectionState;
      if (state === 'failed') {
        markClosed(true);
      } else if (state === 'closed') {
        markClosed(false);
      } else if (state === 'disconnected' && dc.readyState !== 'open') {
        markClosed(false);
      }
    };

    pc.onconnectionstatechange = handleConnChange;
    pc.oniceconnectionstatechange = handleConnChange;

    this._sendOffer(playerId, entry);
  }

  async _sendOffer(playerId, entry) {
    try {
      const offer = await entry.pc.createOffer();
      if (entry.closed || this.peers.get(playerId) !== entry) return;
      await entry.pc.setLocalDescription(offer);
      if (entry.closed || this.peers.get(playerId) !== entry) return;
      this.sendSignal?.(playerId, 'offer', serializeDescription(entry.pc.localDescription));
    } catch {
      // Fallback otomatis ke WebSocket jika negosiasi offer gagal.
    }
  }

  /** Processes incoming signaling messages ('ready', 'reset', 'answer', 'ice') from a controller. */
  async handleSignal(fromPlayerId, kind, data) {
    if (!isWebRtcSupported() || !fromPlayerId) return;

    if (kind === 'ready' || kind === 'reset') {
      this.connectedIds.add(fromPlayerId);
      const existing = this.peers.get(fromPlayerId);
      if (kind === 'ready' && existing && !existing.closed) {
        const ageMs = Date.now() - existing.createdAt;
        const connState = existing.pc.connectionState || existing.pc.iceConnectionState;
        if (existing.open || (ageMs < 2500 && connState !== 'failed' && connState !== 'closed')) {
          return;
        }
      }
      this.connectPlayer(fromPlayerId, 0);
      return;
    }

    const entry = this.peers.get(fromPlayerId);
    if (!entry || entry.closed) return;

    if (kind === 'answer' && data) {
      if (entry.pc.signalingState !== 'have-local-offer') return;
      try {
        await entry.pc.setRemoteDescription(toSessionDescription(data));
        if (entry.closed || this.peers.get(fromPlayerId) !== entry) return;
        entry.remoteSet = true;
        await flushIceQueue(entry.pc, entry.pendingIce);
      } catch {
        // Biarkan koneksi tetap berjalan melalui WebSocket.
      }
      return;
    }

    if (kind === 'ice' && data) {
      await addOrQueueIce(entry.pc, entry, data);
    }
  }

  /** Returns true when a direct P2P DataChannel is open for the given player. */
  isPeerOpen(playerId) {
    const entry = this.peers.get(playerId);
    return Boolean(entry && !entry.closed && entry.open && entry.dc && entry.dc.readyState === 'open');
  }

  /** Sends compact per-player HUD state over P2P; returns true if handled via P2P (including drop guard). */
  sendGameState(playerId, state) {
    if (!this.isPeerOpen(playerId)) return false;
    const entry = this.peers.get(playerId);
    if (entry.dc.bufferedAmount > HUB_MAX_BUFFERED) {
      return true;
    }
    try {
      entry.dc.send(JSON.stringify({ t: 'gs', s: state }));
      return true;
    } catch {
      return false;
    }
  }

  /** Sends a haptic trigger over P2P when open; returns false to trigger WebSocket fallback. */
  sendHaptic(playerId, kind) {
    if (!this.isPeerOpen(playerId)) return false;
    const entry = this.peers.get(playerId);
    try {
      entry.dc.send(JSON.stringify({ t: 'h', k: kind }));
      return true;
    } catch {
      return false;
    }
  }

  _teardownEntry(playerId, entry, notify) {
    if (!entry || entry.closed) return;
    entry.closed = true;
    const wasOpen = entry.open;
    entry.open = false;
    if (entry.retryTimer) {
      clearTimeout(entry.retryTimer);
      entry.retryTimer = null;
    }
    safeCloseChannel(entry.dc);
    safeClosePeer(entry.pc);
    this.peers.delete(playerId);
    if (notify && wasOpen) {
      this.onPeerStateChange?.(playerId, false);
    }
  }

  /** Closes and removes the peer entry for a single player. */
  disconnectPlayer(playerId) {
    const entry = this.peers.get(playerId);
    if (entry) {
      this._teardownEntry(playerId, entry, true);
    }
  }

  /** Closes all active P2P peer connections and clears tracked players. */
  closeAll() {
    for (const pid of Array.from(this.peers.keys())) {
      this.disconnectPlayer(pid);
    }
    this.connectedIds.clear();
  }
}

/**
 * Manages the controller-side RTCPeerConnection (Answerer) toward the laptop display.
 */
export class ControllerRtcPeer {
  constructor({ sendSignal, onGameState, onHaptic, onStateChange } = {}) {
    this.sendSignal = sendSignal;
    this.onGameState = onGameState;
    this.onHaptic = onHaptic;
    this.onStateChange = onStateChange;
    this.pc = null;
    this.dc = null;
    this.remoteSet = false;
    this.pendingIce = [];
    this.open = false;
    this.epoch = 0;
  }

  /** Notifies the laptop display that this controller supports WebRTC and is ready for an offer. */
  announceReady() {
    if (!isWebRtcSupported() || this.isOpen()) return;
    this.sendSignal?.('ready', null);
  }

  /** Processes incoming signaling messages ('offer', 'ice', 'reset') from the display. */
  async handleSignal(kind, data) {
    if (!isWebRtcSupported()) return;

    if (kind === 'reset') {
      this.close();
      return;
    }

    if (kind === 'offer' && data) {
      this.close();
      const myEpoch = ++this.epoch;

      let pc;
      try {
        pc = new RTCPeerConnection(RTC_CONFIG);
      } catch {
        return;
      }

      this.pc = pc;
      this.remoteSet = false;
      this.pendingIce = [];

      pc.onicecandidate = (ev) => {
        if (!ev.candidate || this.epoch !== myEpoch) return;
        this.sendSignal?.('ice', serializeCandidate(ev.candidate));
      };

      pc.ondatachannel = (ev) => {
        if (this.epoch !== myEpoch || !ev.channel) return;
        const dc = ev.channel;
        this.dc = dc;

        dc.onopen = () => {
          if (this.epoch !== myEpoch) return;
          this.open = true;
          this.onStateChange?.(true);
        };

        const onDcClose = () => {
          if (this.epoch !== myEpoch) return;
          const wasOpen = this.open;
          this.open = false;
          if (wasOpen) {
            this.onStateChange?.(false);
          }
        };

        dc.onclose = onDcClose;
        dc.onerror = onDcClose;

        dc.onmessage = (msgEv) => {
          if (this.epoch !== myEpoch || typeof msgEv.data !== 'string') return;
          let msg;
          try {
            msg = JSON.parse(msgEv.data);
          } catch {
            return;
          }
          if (!msg || typeof msg.t !== 'string') return;
          if (msg.t === 'gs') {
            this.onGameState?.(msg.s);
          } else if (msg.t === 'h') {
            this.onHaptic?.(msg.k);
          }
        };
      };

      const onPeerConnChange = () => {
        if (this.epoch !== myEpoch) return;
        const state = pc.connectionState || pc.iceConnectionState;
        if (state === 'failed' || state === 'closed' || (state === 'disconnected' && !this.isOpen())) {
          const wasOpen = this.open;
          this.open = false;
          if (wasOpen) {
            this.onStateChange?.(false);
          }
        }
      };

      pc.onconnectionstatechange = onPeerConnChange;
      pc.oniceconnectionstatechange = onPeerConnChange;

      try {
        await pc.setRemoteDescription(toSessionDescription(data));
        if (this.epoch !== myEpoch || this.pc !== pc) return;
        this.remoteSet = true;
        await flushIceQueue(pc, this.pendingIce);

        const answer = await pc.createAnswer();
        if (this.epoch !== myEpoch || this.pc !== pc) return;
        await pc.setLocalDescription(answer);
        if (this.epoch !== myEpoch || this.pc !== pc) return;
        this.sendSignal?.('answer', serializeDescription(pc.localDescription));
      } catch {
        // Fallback ke WebSocket tetap aktif jika negosiasi gagal.
      }
      return;
    }

    if (kind === 'ice' && data && this.pc) {
      await addOrQueueIce(this.pc, this, data);
    }
  }

  /** Returns true when the P2P DataChannel to the display is currently open. */
  isOpen() {
    return Boolean(this.open && this.dc && this.dc.readyState === 'open');
  }

  /**
   * Sends a sequenced controller input packet over P2P.
   * Returns true if handled (including dropping buffered analog frames), or false to use WebSocket fallback.
   */
  sendInput(seq, input, layout, discrete = true) {
    if (!this.isOpen()) return false;
    if (!discrete && this.dc.bufferedAmount > CONTROLLER_MAX_BUFFERED) {
      return true;
    }
    const packet = { t: 'i', s: seq, d: input };
    if (layout) {
      packet.l = layout;
    }
    try {
      this.dc.send(JSON.stringify(packet));
      return true;
    } catch {
      return false;
    }
  }

  /** Tears down the controller RTCPeerConnection and notifies listeners if previously open. */
  close() {
    this.epoch += 1;
    const wasOpen = this.open;
    this.open = false;
    safeCloseChannel(this.dc);
    safeClosePeer(this.pc);
    this.dc = null;
    this.pc = null;
    this.remoteSet = false;
    this.pendingIce = [];
    if (wasOpen) {
      this.onStateChange?.(false);
    }
  }
}
