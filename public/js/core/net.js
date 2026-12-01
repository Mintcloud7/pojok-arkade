const DISPLAY_ROOM_KEY = 'pojok_arkade_display_room';

function readStoredDisplayRoom() {
  try {
    const queryRoom = new URLSearchParams(window.location.search).get('room') || '';
    if (/^\d{4}$/.test(queryRoom.trim())) return queryRoom.trim();
    const saved = window.sessionStorage.getItem(DISPLAY_ROOM_KEY) || '';
    return /^\d{4}$/.test(saved.trim()) ? saved.trim() : null;
  } catch {
    return null;
  }
}

function writeStoredDisplayRoom(roomCode) {
  try {
    if (typeof roomCode === 'string' && /^\d{4}$/.test(roomCode)) {
      window.sessionStorage.setItem(DISPLAY_ROOM_KEY, roomCode);
    }
  } catch {
    // Abaikan jika browser membatasi sessionStorage.
  }
}

// Pengelola koneksi WebSocket layar utama laptop dengan reconnect otomatis.
export class HubNet {
  constructor() {
    this.ws = null;
    this.reconnectTimer = null;
    this.listeners = new Map();
    this.connected = false;
    this.roomCode = readStoredDisplayRoom();

    window.addEventListener('pagehide', () => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.close(1000, 'Halaman ditutup');
      }
    });
  }

  on(type, fn) {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set());
    }
    this.listeners.get(type).add(fn);
    return () => {
      this.listeners.get(type)?.delete(fn);
    };
  }

  emit(type, payload) {
    const set = this.listeners.get(type);
    if (!set) return;
    for (const fn of set) {
      fn(payload);
    }
  }

  send(payload) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  async fetchServerInfo() {
    try {
      const qs = this.roomCode ? `?room=${encodeURIComponent(this.roomCode)}` : '';
      const res = await fetch(`/api/server-info${qs}`);
      if (!res.ok) throw new Error('HTTP error');
      return await res.json();
    } catch {
      return null;
    }
  }

  connect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    this.emit('status', 'loading');

    try {
      this.ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    } catch {
      this.scheduleReconnect();
      return;
    }

    this.ws.addEventListener('open', () => {
      this.connected = true;
      this.emit('status', 'online');
      this.send({
        t: 'register_display',
        roomCode: this.roomCode || undefined
      });
    });

    this.ws.addEventListener('message', (event) => {
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      if (msg && typeof msg.t === 'string') {
        if (msg.t === 'server_info' && typeof msg.roomCode === 'string' && /^\d{4}$/.test(msg.roomCode)) {
          this.roomCode = msg.roomCode;
          writeStoredDisplayRoom(msg.roomCode);
        }
        this.emit(msg.t, msg);
      }
    });

    this.ws.addEventListener('close', (event) => {
      this.connected = false;
      if (event && event.code === 4001) {
        this.emit('status', 'replaced');
        return;
      }
      this.emit('status', 'error');
      this.scheduleReconnect();
    });

    this.ws.addEventListener('error', () => {
      if (this.ws) this.ws.close();
    });
  }

  scheduleReconnect() {
    if (this.reconnectTimer) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, 1500);
  }
}
