// Pengelola koneksi WebSocket layar utama laptop dengan reconnect otomatis.
export class HubNet {
  constructor() {
    this.ws = null;
    this.reconnectTimer = null;
    this.listeners = new Map();
    this.connected = false;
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
      const res = await fetch('/api/server-info');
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
      this.send({ t: 'register_display' });
    });

    this.ws.addEventListener('message', (event) => {
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      if (msg && typeof msg.t === 'string') {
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
