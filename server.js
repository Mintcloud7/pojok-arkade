const http = require('http');
const os = require('os');
const path = require('path');
const express = require('express');
const { WebSocketServer, WebSocket } = require('ws');

/*
 * Protokol WebSocket POJOK ARKADE:
 * - register_display : Layar laptop mendaftarkan diri sebagai display utama.
 * - check_session    : HP memeriksa playerId lama di localStorage untuk auto-reconnect.
 * - join / leave     : Pemain masuk dengan nama + kode ruangan 4 digit, atau keluar slot.
 * - session_state    : Server menyiarkan roster, host, skor sesi, adegan, & sorotan menu.
 * - scene_change     : Notifikasi perpindahan adegan hub (lobby, menu, pregame, playing, paused, result).
 * - controller_layout: Perintah perubahan layout dinamis di HP (lobby_wait, menu, pick_pair, siap, arena, drift, platformer, penyemangat, menunggu).
 * - host_action      : Aksi navigasi/kontrol khusus host (atau fallback tombol di laptop).
 * - player_ready     : Status tombol SIAP pemain di layar pra-game.
 * - input            : Paket kontrol dari HP ke laptop (diteruskan langsung tanpa disimpan).
 * - game_state       : Telemetri permainan dari laptop ke kontroler masing-masing pemain.
 * - haptic           : Pemicu getaran HP dari event game di laptop.
 * - pause_toggle     : Permintaan jeda/lanjut saat game berjalan.
 * - game_result      : Laporan peringkat & poin sesi dari game yang selesai di laptop.
 * - cheer            : Reaksi penyemangat dari HP penonton ke layar laptop.
 */

const BASE_PORT = Number(process.env.PORT) || 3000;
let activePort = BASE_PORT;
const IS_VERCEL = Boolean(process.env.VERCEL);
const SERVER_BOOT_ID = Date.now().toString(36);
const MAX_PLAYERS = 4;
const MAX_ROOMS = 200;
const HEARTBEAT_MS = 4000;
const CHAINED_RECONNECT_GRACE_MS = 30000;
const LAVA_RECONNECT_GRACE_MS = 60000;
const MAZE_RECONNECT_GRACE_MS = 60000;
const OCEAN_RECONNECT_GRACE_MS = 60000;
const VERCEL_RECONNECT_GRACE_MS = 8000;
const ROOM_EMPTY_TTL_MS = 30000;
const ROOM_ORPHAN_TTL_MS = 300000;
const ENV_ROOM_CODE = String(process.env.ROOM_CODE || '').trim();
const DEFAULT_ROOM_CODE = /^\d{4}$/.test(ENV_ROOM_CODE)
  ? ENV_ROOM_CODE
  : String(Math.floor(1000 + Math.random() * 9000));

const BOT_NAMES_BY_GAME = {
  'neon-arena': ['BOT NOVA', 'BOT PULSE', 'BOT VORTEX'],
  'neon-drift': ['BOT NOVA', 'BOT VEX', 'BOT KIRA']
};

const PLAYER_SLOTS = [
  { color: '#FF5A5F', colorName: 'MERAH', bg: '#A82430', shape: 'dart' },
  { color: '#3AA8FF', colorName: 'BIRU', bg: '#13558C', shape: 'chevron' },
  { color: '#FFD03B', colorName: 'KUNING', bg: '#9E6906', shape: 'diamond' },
  { color: '#3BD16F', colorName: 'HIJAU', bg: '#196B3A', shape: 'hex' }
];

const DRIFT_TRACKS = [
  { id: 'apex-gp', name: 'NEO-TOKYO GRAND PRIX', tag: 'DISTRIK PUSAT', accent: '#1D7AD9' },
  { id: 'drift-canyon', name: 'SHIBUYA SWITCHBACKS', tag: 'BLOK KOMERSIAL', accent: '#D95D24' },
  { id: 'skyline-express', name: 'SKYLINE MEGAPIERWAY', tag: 'TOL LAYANG CYBER', accent: '#7B52B8' },
  { id: 'nexus-interchange', name: 'NEXUS CROSSING PLAZA', tag: 'PERSIMPANGAN KOTA', accent: '#C82848' },
  { id: 'winding', name: 'KOWLOON LABYRINTH', tag: 'LABIRIN METROPOLIS', accent: '#248A49' },
  { id: 'crossroads', name: 'MIDTOWN TWIN CROSS', tag: 'SIMPANG GANDA', accent: '#C9820B' }
];

const { BARA_TIRTA_LEVELS, BARA_CHAPTERS } = require('./public/js/games/levels.js');
const { DAPUR_MAPS } = require('./public/js/games/dapur-config.js');
const { LAVA_MAP_OPTIONS } = require('./public/js/games/lava-config.js');
const { LABIRIN_MAP_OPTIONS } = require('./public/js/games/labirin-config.js');
const { IKAN_THEME_OPTIONS } = require('./public/js/games/ikan-config.js');
const BARA_LEVELS = BARA_TIRTA_LEVELS.map((lvl) => ({
  id: lvl.id,
  chapter: lvl.chapter,
  name: lvl.name,
  parTime: lvl.parTime
}));

const GAME_CATALOG = [
  {
    id: 'neon-arena',
    name: 'NEON ARENA',
    tagline: 'Arena battle top-down bertema neon. Tembak, dash, dan kumpulkan keping energi.',
    minPlayers: 1,
    maxPlayers: 4,
    accent: '#145FA8',
    controllerLayout: 'arena',
    available: true,
    unavailableReason: '',
    controlsSummary: 'Joystick kiri untuk bergerak, TEMBAK untuk menembak, DASH untuk menghindar cepat.',
    rulesSummary: '3 nyawa per ronde (respawn 3 dtk), 7 power-up acak, durasi 75 dtk (1 ronde) atau 3 ronde. Bisa main 1 pemain lawan Bot (maks 4 peserta).'
  },
  {
    id: 'neon-drift',
    name: 'NEON DRIFT',
    tagline: 'Balapan drift jalanan kota cyber 3 lap dengan pengisian meter nitro.',
    minPlayers: 1,
    maxPlayers: 4,
    accent: '#C2411D',
    controllerLayout: 'drift',
    available: true,
    unavailableReason: '',
    tracks: DRIFT_TRACKS,
    controlsSummary: 'Belok KIRI/KANAN (atau Mode Slide), tahan DRIFT di tikungan untuk isi NITRO, lalu tekan ITEM bila membawa Oli/EMP.',
    rulesSummary: '3 lap balapan jalanan kota cyber 3D, 6 lintasan pilihan, poin sesi peringkat 10/6/3/1. Bisa main 1 pemain lawan Bot (maks 4 pembalap).'
  },
  {
    id: 'bara-tirta',
    name: 'BARA & TIRTA',
    tagline: 'Puzzle-platformer kooperatif kuil kuno tepat 2 pemain (api & air).',
    minPlayers: 2,
    maxPlayers: 2,
    supportsCheer: true,
    accent: '#1F7A3E',
    controllerLayout: 'platformer',
    available: true,
    unavailableReason: '',
    chapters: BARA_CHAPTERS,
    levels: BARA_LEVELS,
    controlsSummary: 'KIRI/KANAN untuk bergerak, LOMPAT untuk melompat (injak bahu rekan untuk lompat tinggi), dan AKSI untuk menarik tuas atau memanggil rekan.',
    rulesSummary: 'Bara kebal lava, Tirta kebal air, hindari lumpur hijau. 50 level kooperatif dalam 5 babak dengan tumpuan bahu, batu berat 2P, katrol timbangan, sakelar elemen, dan portal.'
  },
  {
    id: 'rantai-bersama',
    name: 'RANTAI BERSAMA',
    tagline: 'Panjat gua vulkanik berantai bersama sebelum lava yang naik menyapu.',
    minPlayers: 2,
    maxPlayers: 4,
    accent: '#C94A1E',
    controllerLayout: 'chained',
    available: true,
    unavailableReason: '',
    controlsSummary: 'KIRI/KANAN bergerak, LOMPAT untuk melompat, dan tahan PEGANG di tepi atau dinding untuk menahan rekan yang jatuh.',
    rulesSummary: '2-4 pemain terikat rantai berurutan. Jika salah satu pemain terkena lava, tim langsung gugur dan mengulang dari pos terakhir. Capai puncak bersama untuk menang.'
  },
  {
    id: 'dapur-kilat',
    name: 'DAPUR KILAT',
    tagline: 'Masak dan sajikan pesanan bersama di dapur sempit sebelum waktu habis.',
    minPlayers: 2,
    maxPlayers: 4,
    accent: '#A84B0E',
    controllerLayout: 'kitchen',
    available: true,
    unavailableReason: '',
    maps: DAPUR_MAPS.map((m) => ({
      id: m.id,
      level: m.level,
      name: m.name,
      tag: m.tag,
      desc: m.desc,
      accent: m.accent
    })),
    controlsSummary: 'Joystick kiri untuk bergerak, AMBIL / TARUH untuk mengambil atau merakit, tahan AKSI untuk memotong dan mencuci.',
    rulesSummary: '6 level dapur dengan kesulitan meningkat (pesanan lebih cepat, piring terbatas, rintangan sekat & meja geser). Sajikan Salad, Sup, dan Burger tepat waktu.'
  },
  {
    id: 'lantai-lava',
    name: 'LANTAI LAVA',
    tagline: 'Lompat antar perabot ruangan sambil menghindari lantai lava yang terus naik.',
    minPlayers: 2,
    maxPlayers: 4,
    accent: '#D9381E',
    controllerLayout: 'lava',
    available: true,
    unavailableReason: '',
    maps: LAVA_MAP_OPTIONS,
    controlsSummary: 'KIRI/KANAN bergerak, LOMPAT melompat (tahan untuk lebih tinggi, tanpa lompat ganda), DORONG mendorong pemain di depan.',
    rulesSummary: '5 ronde bertahan hidup! Perabot bisa bergetar lalu runtuh, lava perlahan naik, dan item acak muncul (Perisai, Lompat Super, Beku Lava).'
  },
  {
    id: 'kejar-labirin',
    name: 'KEJAR LABIRIN',
    tagline: 'Kucing-kucingan di labirin top-down! Pelarian pakai Sprint stamina, pengejar tangkap untuk tukar peran.',
    minPlayers: 2,
    maxPlayers: 4,
    accent: '#0E7490',
    controllerLayout: 'maze',
    available: true,
    unavailableReason: '',
    maps: LABIRIN_MAP_OPTIONS,
    controlsSummary: 'Joystick kiri untuk bergerak di lorong labirin, tahan SPRINT untuk lari cepat memakai stamina.',
    rulesSummary: '3 ronde (90 dtk/ronde), 3 labirin termasuk pintu satu arah & jalan buntu. Pengejar lama membeku 3 detik saat menangkap. Skor = total detik bukan pengejar.'
  },
  {
    id: 'ikan-makan',
    name: 'IKAN MAKAN IKAN',
    tagline: 'Makan ikan lebih kecil agar tumbuh besar di lautan luas, hindari pemangsa dan hiu!',
    minPlayers: 1,
    maxPlayers: 4,
    accent: '#0284C7',
    controllerLayout: 'ocean',
    available: true,
    unavailableReason: '',
    maps: IKAN_THEME_OPTIONS,
    controlsSummary: 'Joystick kiri untuk berenang ke segala arah, tekan DASH untuk dorongan cepat menyergap atau menghindar.',
    rulesSummary: '3 ronde (2 mnt/ronde), 3 tema lautan + batu karang & rumput laut tempat sembunyi. Ukuran terbesar menang ronde + poin ekstra ikan dimakan. Bisa dimainkan 1-4 pemain.'
  }
];

const ALLOWED_CHEERS = new Set(['👏', '🔥', '💧', '😱']);
const ALLOWED_RTC_SIGNALS = new Set(['offer', 'answer', 'ice', 'ready', 'reset']);

const app = express();
app.set('trust proxy', 1);
const publicDir = path.join(__dirname, 'public');

if (!IS_VERCEL) {
  app.use((req, res, next) => {
    if (req.path === '/' || req.path === '/controller' || /\.(html|js|css)$/i.test(req.path)) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    }
    next();
  });
  app.use(express.static(publicDir));
  app.use('/vendor/three', express.static(path.join(__dirname, 'node_modules', 'three')));
  app.use('/vendor/matter', express.static(path.join(__dirname, 'node_modules', 'matter-js', 'build')));
}

app.get('/', (_req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

app.get('/controller', (_req, res) => {
  res.sendFile(path.join(publicDir, 'controller.html'));
});

app.get('/healthz', (_req, res) => {
  res.json({ ok: true, activeRooms: rooms.size });
});

// Prioritaskan adapter LAN/Wi-Fi fisik di atas adapter virtual (WSL, Docker, VPN).
function detectLocalIps() {
  const interfaces = os.networkInterfaces();
  const candidates = [];
  const virtualRe = /vethernet|wsl|docker|vmware|virtualbox|vbox|hyper-v|tailscale|zerotier|hamachi|utun|bluetooth|loopback/i;

  for (const [name, list] of Object.entries(interfaces)) {
    if (!list) continue;
    for (const iface of list) {
      const isIpv4 = iface.family === 'IPv4' || iface.family === 4;
      if (!isIpv4 || iface.internal) continue;
      const addr = iface.address;
      if (addr.startsWith('169.254.')) continue;

      let score = 0;
      if (addr.startsWith('192.168.')) score += 40;
      else if (addr.startsWith('10.')) score += 25;
      else if (/^172\.(1[6-9]|2\d|3[01])\./.test(addr)) score += 20;

      if (/wi-?fi|wlan|wireless|en0|eth|ethernet/i.test(name)) score += 25;
      if (virtualRe.test(name)) score -= 60;

      candidates.push({ name, address: addr, score });
    }
  }

  candidates.sort((a, b) => b.score - a.score);

  const unique = [];
  const seen = new Set();
  for (const item of candidates) {
    if (!seen.has(item.address)) {
      seen.add(item.address);
      unique.push({ name: item.name, address: item.address });
    }
  }

  if (unique.length === 0) {
    unique.push({ name: 'localhost', address: '127.0.0.1' });
  }

  return unique;
}

function isLocalHostname(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '0.0.0.0' || host.endsWith('.local')) {
    return true;
  }
  if (/^10\./.test(host) || /^192\.168\./.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return true;
  return false;
}

function extractHostname(hostHeader) {
  const raw = String(hostHeader || '').trim();
  if (!raw) return '';
  if (raw.startsWith('[')) {
    const end = raw.indexOf(']');
    return end >= 0 ? raw.slice(1, end) : raw;
  }
  return raw.split(':')[0];
}

function detectPublicOrigin(req) {
  const configured = String(process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;
  if (!req || !req.headers) return null;

  const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  if (!rawHost || isLocalHostname(extractHostname(rawHost))) return null;

  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  const proto = (forwardedProto === 'https' || forwardedProto === 'http')
    ? forwardedProto
    : (req.socket && req.socket.encrypted ? 'https' : 'http');

  return `${proto}://${rawHost}`;
}

function getServerInfo(req = null, roomCode = null) {
  const ips = detectLocalIps();
  const primaryIp = ips[0].address;
  const publicOrigin = detectPublicOrigin(req);
  const controllerUrl = roomCode
    ? (publicOrigin
      ? `${publicOrigin}/controller?room=${roomCode}`
      : `http://${primaryIp}:${activePort}/controller?room=${roomCode}`)
    : null;

  return {
    bootId: SERVER_BOOT_ID,
    port: activePort,
    ip: primaryIp,
    ips,
    publicOrigin,
    roomCode,
    controllerUrl,
    activeRooms: rooms.size
  };
}

app.get('/api/server-info', (req, res) => {
  const rawRoom = String(req.query?.room || '').trim();
  const roomCode = /^\d{4}$/.test(rawRoom) ? rawRoom : null;
  res.json(getServerInfo(req, roomCode));
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

const rooms = new Map();

function generateUniqueRoomCode() {
  for (let i = 0; i < 64; i += 1) {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    if (!rooms.has(code)) return code;
  }
  for (let codeNum = 1000; codeNum <= 9999; codeNum += 1) {
    const code = String(codeNum);
    if (!rooms.has(code)) return code;
  }
  return String(Math.floor(1000 + Math.random() * 9000));
}

function createRoom(code) {
  if (rooms.size >= MAX_ROOMS && !rooms.has(code)) {
    let victimCode = null;
    let oldestTime = Infinity;
    for (const [rCode, r] of rooms.entries()) {
      const noDisplay = !r.displayWs || r.displayWs.readyState !== WebSocket.OPEN;
      if (noDisplay && r.lastActivityAt < oldestTime) {
        oldestTime = r.lastActivityAt;
        victimCode = rCode;
      }
    }
    if (!victimCode) {
      for (const [rCode, r] of rooms.entries()) {
        if (r.lastActivityAt < oldestTime) {
          oldestTime = r.lastActivityAt;
          victimCode = rCode;
        }
      }
    }
    if (victimCode) {
      deleteRoom(victimCode);
    }
  }

  const now = Date.now();
  const room = {
    code,
    displayWs: null,
    slots: Array(MAX_PLAYERS).fill(null),
    session: {
      scene: 'lobby', // lobby | menu | pick_pair | pregame | playing | paused | result
      highlightedGameIndex: 0,
      selectedGameId: null,
      gameConfig: { rounds: 1 },
      activePlayerIds: [],
      baraTirtaStars: {},
      baraTirtaNextLevel: 0,
      dapurStars: {},
      pausedByDisconnect: [],
      pausedByPlayer: null,
      sessionRecords: {},
      lastResult: null
    },
    createdAt: now,
    lastActivityAt: now,
    cleanupTimer: null
  };
  rooms.set(code, room);
  return room;
}

function touchRoom(room) {
  if (!room) return;
  room.lastActivityAt = Date.now();
  if (room.cleanupTimer) {
    clearTimeout(room.cleanupTimer);
    room.cleanupTimer = null;
  }
}

function deleteRoom(code) {
  const room = rooms.get(code);
  if (!room) return;
  if (room.cleanupTimer) {
    clearTimeout(room.cleanupTimer);
    room.cleanupTimer = null;
  }
  for (const s of room.slots) {
    if (s) clearSlotReconnectTimer(s);
  }
  rooms.delete(code);
}

function scheduleRoomCleanupIfIdle(room) {
  if (!room) return;
  const hasDisplay = Boolean(room.displayWs && room.displayWs.readyState === WebSocket.OPEN);
  const hasConnected = getConnectedPlayers(room).length > 0;
  const hasReservedSlots = room.slots.some(Boolean);
  if (hasDisplay || hasConnected || hasReservedSlots) return;

  if (room.cleanupTimer) {
    clearTimeout(room.cleanupTimer);
  }
  room.cleanupTimer = setTimeout(() => {
    const current = rooms.get(room.code);
    if (!current) return;
    const stillHasDisplay = Boolean(current.displayWs && current.displayWs.readyState === WebSocket.OPEN);
    if (!stillHasDisplay && getConnectedPlayers(current).length === 0 && !current.slots.some(Boolean)) {
      deleteRoom(current.code);
    }
  }, ROOM_EMPTY_TTL_MS);
  if (typeof room.cleanupTimer.unref === 'function') {
    room.cleanupTimer.unref();
  }
}

function getWsRoom(ws) {
  if (!ws || !ws.roomCode) return null;
  return rooms.get(ws.roomCode) || null;
}

function allocateDisplayRoom(ws, requestedCodeRaw) {
  const requested = typeof requestedCodeRaw === 'string' ? requestedCodeRaw.trim() : '';
  const requestedCode = /^\d{4}$/.test(requested) ? requested : '';

  if (requestedCode && rooms.has(requestedCode)) {
    const existing = rooms.get(requestedCode);
    if (!existing.displayWs || existing.displayWs === ws || existing.displayWs.readyState !== WebSocket.OPEN) {
      return existing;
    }
    return createRoom(generateUniqueRoomCode());
  }

  if (requestedCode && !rooms.has(requestedCode)) {
    return createRoom(requestedCode);
  }

  if (!IS_VERCEL && rooms.size === 0 && !rooms.has(DEFAULT_ROOM_CODE)) {
    return createRoom(DEFAULT_ROOM_CODE);
  }

  if (IS_VERCEL && ENV_ROOM_CODE && rooms.size === 0 && /^\d{4}$/.test(ENV_ROOM_CODE) && !rooms.has(ENV_ROOM_CODE)) {
    return createRoom(ENV_ROOM_CODE);
  }

  return createRoom(generateUniqueRoomCode());
}

function sendJson(ws, payload) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function sanitizeName(rawName, slotIndex) {
  if (typeof rawName !== 'string') return `Pemain ${slotIndex + 1}`;
  const cleaned = rawName.replace(/\s+/g, ' ').trim().slice(0, 14);
  return cleaned || `Pemain ${slotIndex + 1}`;
}

function findGameDef(gameId) {
  return GAME_CATALOG.find((g) => g.id === gameId) || null;
}

function gameSupportsBots(gameId) {
  return gameId === 'neon-arena' || gameId === 'neon-drift';
}

function getBotBounds(gameId, humanCount) {
  if (!gameSupportsBots(gameId)) return { min: 0, max: 0 };
  const max = Math.max(0, MAX_PLAYERS - humanCount);
  const min = humanCount === 1 ? Math.min(1, max) : 0;
  return { min, max };
}

function getDefaultBotCount(gameId, humanCount) {
  if (!gameSupportsBots(gameId)) return 0;
  if (humanCount === 1) return gameId === 'neon-drift' ? 3 : 1;
  return 0;
}

function clampBotCount(gameId, humanCount, desired) {
  const { min, max } = getBotBounds(gameId, humanCount);
  const raw = Number.isInteger(desired) ? desired : getDefaultBotCount(gameId, humanCount);
  return Math.max(min, Math.min(max, raw));
}

function buildPregameBots(room, gameId, activeHumanIds, botCount) {
  if (!gameSupportsBots(gameId) || botCount <= 0) return [];
  const usedSlots = new Set();
  for (const pid of activeHumanIds) {
    const p = room.slots.find((s) => s && s.id === pid);
    if (p) usedSlots.add(p.slot);
  }
  const unusedSlots = [];
  for (let i = 0; i < MAX_PLAYERS; i += 1) {
    if (!usedSlots.has(i)) unusedSlots.push(i);
  }
  const names = BOT_NAMES_BY_GAME[gameId] || BOT_NAMES_BY_GAME['neon-arena'];
  const total = Math.min(botCount, unusedSlots.length);
  const bots = [];
  for (let i = 0; i < total; i += 1) {
    const slotIdx = unusedSlots[i];
    const theme = PLAYER_SLOTS[slotIdx];
    bots.push({
      slot: slotIdx,
      id: `bot_${slotIdx + 1}`,
      name: names[i] || `BOT ${i + 1}`,
      color: theme.color,
      colorName: theme.colorName,
      bg: theme.bg,
      shape: theme.shape,
      isHost: false,
      isBot: true,
      connected: true,
      ready: true,
      sessionScore: 0,
      gamesWon: 0,
      baraTirtaPlays: 0
    });
  }
  return bots;
}

function publicPlayer(slotObj) {
  if (!slotObj) return null;
  return {
    slot: slotObj.slot,
    id: slotObj.id,
    name: slotObj.name,
    color: slotObj.color,
    colorName: slotObj.colorName,
    bg: slotObj.bg,
    shape: slotObj.shape,
    isHost: slotObj.isHost,
    connected: slotObj.connected,
    ready: slotObj.ready,
    reconnectDeadline: slotObj.reconnectDeadline || null,
    sessionScore: slotObj.sessionScore,
    gamesWon: slotObj.gamesWon,
    baraTirtaPlays: slotObj.baraTirtaPlays
  };
}

function getConnectedPlayers(room) {
  return room.slots.filter((s) => s && s.connected);
}

function getHostPlayer(room) {
  return room.slots.find((s) => s && s.isHost && s.connected) || null;
}

// Pastikan selalu ada satu host di antara pemain yang sedang terhubung.
function ensureHost(room) {
  const current = getHostPlayer(room);
  if (current) return false;

  const connected = getConnectedPlayers(room).sort((a, b) => a.joinedAt - b.joinedAt);
  for (const s of room.slots) {
    if (s) s.isHost = false;
  }
  if (connected.length === 0) return false;

  connected[0].isHost = true;
  return true;
}

function buildRolesMap(pairIds) {
  const roles = {};
  if (pairIds[0]) roles[pairIds[0]] = 'bara';
  if (pairIds[1]) roles[pairIds[1]] = 'tirta';
  return roles;
}

// Prioritaskan dua pemain dengan jumlah main Bara & Tirta paling sedikit agar bergiliran.
function pickDefaultPair(connected) {
  const sorted = [...connected].sort((a, b) => (a.baraTirtaPlays - b.baraTirtaPlays) || (a.slot - b.slot));
  return sorted.slice(0, 2).map((p) => p.id);
}

function getControllerLayoutForPlayer(room, player) {
  if (!player) return 'menunggu';
  const session = room.session;
  if (session.scene === 'lobby') return 'lobby_wait';
  if (session.scene === 'menu') return 'menu';
  if (session.scene === 'pick_pair') {
    return player.isHost ? 'pick_pair' : 'menunggu';
  }
  if (session.scene === 'pregame') {
    if (session.activePlayerIds.includes(player.id)) return 'siap';
    return 'menunggu';
  }
  if (session.scene === 'playing' || session.scene === 'paused') {
    const game = findGameDef(session.selectedGameId);
    if (!session.activePlayerIds.includes(player.id)) {
      return game && game.supportsCheer ? 'penyemangat' : 'menunggu';
    }
    return game ? game.controllerLayout : 'arena';
  }
  if (session.scene === 'result') return 'menunggu';
  return 'menunggu';
}

function buildPublicSessionState(room, prevScene = room.session.scene) {
  const session = room.session;
  const host = getHostPlayer(room);
  const displayConnected = Boolean(room.displayWs && room.displayWs.readyState === WebSocket.OPEN);
  const pregameBots = session.scene === 'pregame' && gameSupportsBots(session.selectedGameId)
    ? buildPregameBots(room, session.selectedGameId, session.activePlayerIds, session.gameConfig?.botCount || 0)
    : [];
  return {
    roomCode: room.code,
    scene: session.scene,
    prevScene,
    highlightedGameIndex: session.highlightedGameIndex,
    selectedGameId: session.selectedGameId,
    gameConfig: session.gameConfig,
    activePlayerIds: [...session.activePlayerIds],
    pregameBots,
    baraTirtaStars: { ...session.baraTirtaStars },
    dapurStars: { ...session.dapurStars },
    pausedByDisconnect: [...session.pausedByDisconnect],
    pausedByPlayer: session.pausedByPlayer,
    sessionRecords: session.sessionRecords,
    lastResult: session.lastResult,
    displayConnected,
    hostId: host ? host.id : null,
    hostName: host ? host.name : '',
    players: room.slots.map((s) => publicPlayer(s)),
    catalog: GAME_CATALOG
  };
}

function broadcastSessionState(room, prevScene = room.session.scene) {
  ensureHost(room);
  const session = room.session;
  if (session.scene === 'lobby' || (session.scene === 'menu' && prevScene !== 'menu')) {
    ensurePlayableHighlight(room);
  }
  const baseState = buildPublicSessionState(room, prevScene);
  sendJson(room.displayWs, { t: 'session_state', ...baseState });

  if (prevScene !== session.scene) {
    sendJson(room.displayWs, { t: 'scene_change', scene: session.scene, prevScene });
  }

  for (const s of room.slots) {
    if (!s || !s.ws || s.ws.readyState !== WebSocket.OPEN) continue;
    const layout = getControllerLayoutForPlayer(room, s);
    const layoutChanged = s.lastSentLayout !== layout;
    s.lastSentLayout = layout;

    sendJson(s.ws, {
      t: 'session_state',
      ...baseState,
      selfId: s.id,
      controllerLayout: layout
    });

    if (layoutChanged) {
      sendJson(s.ws, {
        t: 'controller_layout',
        layout,
        scene: session.scene,
        selectedGameId: session.selectedGameId
      });
    }
  }
}

function launchActiveGame(room) {
  const session = room.session;
  const prevScene = session.scene;
  const game = findGameDef(session.selectedGameId);
  if (!game || !game.available) return;

  const activePlayers = session.activePlayerIds
    .map((id) => room.slots.find((s) => s && s.id === id))
    .filter(Boolean)
    .map((s) => publicPlayer(s));

  if (activePlayers.length < game.minPlayers) return;

  const botCount = clampBotCount(game.id, activePlayers.length, session.gameConfig?.botCount);
  const bots = buildPregameBots(room, game.id, session.activePlayerIds, botCount);
  const playersPayload = [...activePlayers, ...bots];

  session.scene = 'playing';
  session.pausedByDisconnect = [];
  session.pausedByPlayer = null;

  broadcastSessionState(room, prevScene);

  sendJson(room.displayWs, {
    t: 'start_game',
    gameId: game.id,
    players: playersPayload,
    config: { ...session.gameConfig, botCount: bots.length }
  });
}

function checkAllReadyToStart(room) {
  const session = room.session;
  if (session.scene !== 'pregame') return;
  const game = findGameDef(session.selectedGameId);
  if (!game || !game.available) return;

  const activeConnected = session.activePlayerIds
    .map((id) => room.slots.find((s) => s && s.id === id && s.connected))
    .filter(Boolean);

  if (activeConnected.length < game.minPlayers) return;
  if (activeConnected.every((p) => p.ready)) {
    launchActiveGame(room);
  }
}

function applySelectGame(room, gameId) {
  const session = room.session;
  const game = findGameDef(gameId);
  if (!game || !game.available) return false;

  const connected = getConnectedPlayers(room);
  if (connected.length < game.minPlayers) return false;

  const prevScene = session.scene;
  session.selectedGameId = game.id;
  session.highlightedGameIndex = GAME_CATALOG.findIndex((g) => g.id === game.id);
  session.pausedByDisconnect = [];
  session.pausedByPlayer = null;
  session.lastResult = null;

  for (const s of room.slots) {
    if (s) s.ready = false;
  }

  if (game.id === 'bara-tirta') {
    const pair = pickDefaultPair(connected);
    session.activePlayerIds = pair;
    session.gameConfig = {
      levelIndex: session.baraTirtaNextLevel,
      roles: buildRolesMap(pair)
    };
    session.scene = connected.length > 2 ? 'pick_pair' : 'pregame';
  } else if (game.id === 'rantai-bersama') {
    session.activePlayerIds = connected.slice(0, game.maxPlayers).map((p) => p.id);
    session.gameConfig = {};
    session.scene = 'pregame';
  } else if (game.id === 'dapur-kilat') {
    session.activePlayerIds = connected.slice(0, game.maxPlayers).map((p) => p.id);
    session.gameConfig = { mapId: DAPUR_MAPS[0].id };
    session.scene = 'pregame';
  } else if (game.id === 'lantai-lava') {
    session.activePlayerIds = connected.slice(0, game.maxPlayers).map((p) => p.id);
    session.gameConfig = { mapId: LAVA_MAP_OPTIONS[0].id };
    session.scene = 'pregame';
  } else if (game.id === 'kejar-labirin') {
    session.activePlayerIds = connected.slice(0, game.maxPlayers).map((p) => p.id);
    session.gameConfig = { mapId: LABIRIN_MAP_OPTIONS[0].id };
    session.scene = 'pregame';
  } else if (game.id === 'ikan-makan') {
    session.activePlayerIds = connected.slice(0, game.maxPlayers).map((p) => p.id);
    session.gameConfig = { mapId: IKAN_THEME_OPTIONS[0].id };
    session.scene = 'pregame';
  } else {
    session.activePlayerIds = connected.slice(0, game.maxPlayers).map((p) => p.id);
    const botCount = getDefaultBotCount(game.id, session.activePlayerIds.length);
    session.gameConfig = game.id === 'neon-drift'
      ? { trackId: 'apex-gp', botCount }
      : { rounds: 1, botCount };
    session.scene = 'pregame';
  }

  broadcastSessionState(room, prevScene);
  return true;
}

function ensurePlayableHighlight(room) {
  const session = room.session;
  if (session.scene === 'lobby') {
    session.highlightedGameIndex = 0;
    return;
  }
  if (session.scene !== 'menu') return;
  const connected = getConnectedPlayers(room);
  if (
    !Number.isInteger(session.highlightedGameIndex) ||
    session.highlightedGameIndex < 0 ||
    session.highlightedGameIndex >= GAME_CATALOG.length
  ) {
    session.highlightedGameIndex = 0;
  }
  const cur = GAME_CATALOG[session.highlightedGameIndex];
  if (cur && connected.length >= 1 && (!cur.available || connected.length < cur.minPlayers)) {
    const playableIdx = GAME_CATALOG.findIndex((g) => g.available && connected.length >= g.minPlayers);
    if (playableIdx >= 0) {
      session.highlightedGameIndex = playableIdx;
    }
  }
}

function handleHostAction(room, msg, fromDisplay) {
  const session = room.session;
  const action = msg.action;
  const prevScene = session.scene;

  if (action === 'open_menu') {
    if (session.scene === 'lobby' && getConnectedPlayers(room).length >= 1) {
      session.scene = 'menu';
      broadcastSessionState(room, prevScene);
    }
    return;
  }

  if (action === 'open_lobby') {
    if (session.scene === 'menu' || session.scene === 'pick_pair' || session.scene === 'pregame') {
      session.scene = 'lobby';
      session.selectedGameId = null;
      session.activePlayerIds = [];
      broadcastSessionState(room, prevScene);
    }
    return;
  }

  if (action === 'highlight_game') {
    if (session.scene !== 'menu') return;
    const idx = Number(msg.index);
    if (Number.isInteger(idx) && idx >= 0 && idx < GAME_CATALOG.length) {
      session.highlightedGameIndex = idx;
      broadcastSessionState(room, prevScene);
    }
    return;
  }

  if (action === 'select_game') {
    if (session.scene !== 'menu' && !(session.scene === 'lobby' && getConnectedPlayers(room).length >= 1)) return;
    const targetId = msg.gameId || GAME_CATALOG[session.highlightedGameIndex]?.id;
    applySelectGame(room, targetId);
    return;
  }

  if (action === 'toggle_pair_player') {
    if (session.scene !== 'pick_pair' || session.selectedGameId !== 'bara-tirta') return;
    const target = room.slots.find((s) => s && s.id === msg.playerId && s.connected);
    if (!target) return;
    if (session.activePlayerIds.includes(target.id)) {
      session.activePlayerIds = session.activePlayerIds.filter((id) => id !== target.id);
    } else if (session.activePlayerIds.length < 2) {
      session.activePlayerIds.push(target.id);
    } else {
      session.activePlayerIds = [session.activePlayerIds[1], target.id];
    }
    session.gameConfig.roles = buildRolesMap(session.activePlayerIds);
    broadcastSessionState(room, prevScene);
    return;
  }

  if (action === 'swap_bara_roles') {
    if (
      (session.scene === 'pick_pair' || session.scene === 'pregame') &&
      session.selectedGameId === 'bara-tirta' &&
      session.activePlayerIds.length === 2
    ) {
      session.activePlayerIds = [session.activePlayerIds[1], session.activePlayerIds[0]];
      session.gameConfig.roles = buildRolesMap(session.activePlayerIds);
      broadcastSessionState(room, prevScene);
    }
    return;
  }

  if (action === 'confirm_pair') {
    if (session.scene !== 'pick_pair' || session.selectedGameId !== 'bara-tirta') return;
    const valid = session.activePlayerIds
      .map((id) => room.slots.find((s) => s && s.id === id && s.connected))
      .filter(Boolean);
    if (valid.length !== 2) return;
    for (const s of room.slots) {
      if (s) s.ready = false;
    }
    session.gameConfig.roles = buildRolesMap(session.activePlayerIds);
    session.scene = 'pregame';
    broadcastSessionState(room, prevScene);
    return;
  }

  if (action === 'repick_pair') {
    if (session.scene !== 'pregame' || session.selectedGameId !== 'bara-tirta') return;
    if (getConnectedPlayers(room).length <= 2) return;
    for (const s of room.slots) {
      if (s) s.ready = false;
    }
    session.scene = 'pick_pair';
    broadcastSessionState(room, prevScene);
    return;
  }

  if (action === 'set_game_config') {
    if (session.scene !== 'pregame') return;
    let changed = false;
    if (msg.rounds !== undefined) {
      const rounds = Number(msg.rounds);
      if (rounds === 1 || rounds === 3) {
        session.gameConfig.rounds = rounds;
        changed = true;
      }
    }
    if (typeof msg.trackId === 'string' && DRIFT_TRACKS.some((t) => t.id === msg.trackId)) {
      session.gameConfig.trackId = msg.trackId;
      changed = true;
    }
    if (msg.levelIndex !== undefined) {
      const levelIndex = Number(msg.levelIndex);
      if (Number.isInteger(levelIndex) && levelIndex >= 0 && levelIndex < BARA_LEVELS.length) {
        session.gameConfig.levelIndex = levelIndex;
        changed = true;
      }
    }
    if (typeof msg.mapId === 'string') {
      const selGame = findGameDef(session.selectedGameId);
      if (Array.isArray(selGame?.maps) && selGame.maps.some((m) => m.id === msg.mapId)) {
        session.gameConfig.mapId = msg.mapId;
        changed = true;
      }
    }
    if (msg.botCount !== undefined && gameSupportsBots(session.selectedGameId)) {
      const desired = Number(msg.botCount);
      if (Number.isInteger(desired)) {
        const clamped = clampBotCount(session.selectedGameId, session.activePlayerIds.length, desired);
        if (session.gameConfig.botCount !== clamped) {
          session.gameConfig.botCount = clamped;
          changed = true;
        }
      }
    }
    if (changed) {
      broadcastSessionState(room, prevScene);
    }
    return;
  }

  if (action === 'force_start') {
    if (session.scene === 'pregame') {
      launchActiveGame(room);
    }
    return;
  }

  if (action === 'play_again') {
    if (session.scene === 'result' && session.selectedGameId) {
      purgeOfflineReservedSlots(room);
      for (const s of room.slots) {
        if (s) s.ready = false;
      }
      session.pausedByDisconnect = [];
      session.pausedByPlayer = null;
      const connected = getConnectedPlayers(room);
      const game = findGameDef(session.selectedGameId);
      if (!game || connected.length < game.minPlayers) {
        session.scene = 'menu';
        session.selectedGameId = null;
        session.activePlayerIds = [];
        broadcastSessionState(room, prevScene);
        return;
      }
      if (game.id === 'bara-tirta') {
        session.gameConfig.levelIndex = session.baraTirtaNextLevel;
        if (connected.length > 2) {
          const nextPair = pickDefaultPair(connected);
          session.activePlayerIds = nextPair;
          session.gameConfig.roles = buildRolesMap(nextPair);
          session.scene = 'pick_pair';
        } else {
          const pair = connected.slice(0, 2).map((p) => p.id);
          session.activePlayerIds = pair;
          session.gameConfig.roles = buildRolesMap(pair);
          session.scene = 'pregame';
        }
      } else if (game.id === 'rantai-bersama') {
        session.activePlayerIds = connected.slice(0, game.maxPlayers).map((p) => p.id);
        session.gameConfig = {};
        session.scene = 'pregame';
      } else if (game.id === 'dapur-kilat') {
        session.activePlayerIds = connected.slice(0, game.maxPlayers).map((p) => p.id);
        if (!DAPUR_MAPS.some((m) => m.id === session.gameConfig?.mapId)) {
          session.gameConfig = { mapId: DAPUR_MAPS[0].id };
        }
        launchActiveGame(room);
        return;
      } else if (game.id === 'lantai-lava') {
        session.activePlayerIds = connected.slice(0, game.maxPlayers).map((p) => p.id);
        if (!LAVA_MAP_OPTIONS.some((m) => m.id === session.gameConfig?.mapId)) {
          session.gameConfig = { mapId: LAVA_MAP_OPTIONS[0].id };
        }
        launchActiveGame(room);
        return;
      } else if (game.id === 'kejar-labirin') {
        session.activePlayerIds = connected.slice(0, game.maxPlayers).map((p) => p.id);
        if (!LABIRIN_MAP_OPTIONS.some((m) => m.id === session.gameConfig?.mapId)) {
          session.gameConfig = { mapId: LABIRIN_MAP_OPTIONS[0].id };
        }
        launchActiveGame(room);
        return;
      } else if (game.id === 'ikan-makan') {
        session.activePlayerIds = connected.slice(0, game.maxPlayers).map((p) => p.id);
        if (!IKAN_THEME_OPTIONS.some((m) => m.id === session.gameConfig?.mapId)) {
          session.gameConfig = { mapId: IKAN_THEME_OPTIONS[0].id };
        }
        launchActiveGame(room);
        return;
      } else {
        session.activePlayerIds = connected.slice(0, game.maxPlayers).map((p) => p.id);
        session.gameConfig.botCount = clampBotCount(
          game.id,
          session.activePlayerIds.length,
          session.gameConfig?.botCount
        );
        session.scene = 'pregame';
      }
      broadcastSessionState(room, prevScene);
    }
    return;
  }

  if (action === 'change_map') {
    if (
      session.scene === 'result' &&
      (session.selectedGameId === 'dapur-kilat' ||
        session.selectedGameId === 'lantai-lava' ||
        session.selectedGameId === 'kejar-labirin' ||
        session.selectedGameId === 'ikan-makan')
    ) {
      purgeOfflineReservedSlots(room);
      for (const s of room.slots) {
        if (s) s.ready = false;
      }
      session.pausedByDisconnect = [];
      session.pausedByPlayer = null;
      const connected = getConnectedPlayers(room);
      const game = findGameDef(session.selectedGameId);
      if (!game || connected.length < game.minPlayers) {
        session.scene = 'menu';
        session.selectedGameId = null;
        session.activePlayerIds = [];
      } else {
        session.activePlayerIds = connected.slice(0, game.maxPlayers).map((p) => p.id);
        session.scene = 'pregame';
      }
      broadcastSessionState(room, prevScene);
    }
    return;
  }

  if (action === 'next_level') {
    if (session.scene === 'result' && session.selectedGameId === 'dapur-kilat') {
      purgeOfflineReservedSlots(room);
      for (const s of room.slots) {
        if (s) s.ready = false;
      }
      session.pausedByDisconnect = [];
      session.pausedByPlayer = null;
      const connected = getConnectedPlayers(room);
      const game = findGameDef('dapur-kilat');
      const curIdx = DAPUR_MAPS.findIndex((m) => m.id === session.gameConfig?.mapId);
      const nextMap = curIdx >= 0 && curIdx + 1 < DAPUR_MAPS.length ? DAPUR_MAPS[curIdx + 1] : null;
      if (!game || connected.length < game.minPlayers) {
        session.scene = 'menu';
        session.selectedGameId = null;
        session.activePlayerIds = [];
        broadcastSessionState(room, prevScene);
        return;
      }
      session.activePlayerIds = connected.slice(0, game.maxPlayers).map((p) => p.id);
      if (nextMap) {
        session.gameConfig = { ...(session.gameConfig || {}), mapId: nextMap.id };
        launchActiveGame(room);
      } else {
        session.scene = 'pregame';
        broadcastSessionState(room, prevScene);
      }
    }
    return;
  }

  if (action === 'choose_other_game') {
    if (session.scene === 'playing' || session.scene === 'paused') {
      sendJson(room.displayWs, { t: 'abort_game' });
    }
    purgeOfflineReservedSlots(room);
    session.scene = getConnectedPlayers(room).length === 0 ? 'lobby' : 'menu';
    session.selectedGameId = null;
    session.activePlayerIds = [];
    session.pausedByDisconnect = [];
    session.pausedByPlayer = null;
    for (const s of room.slots) {
      if (s) s.ready = false;
    }
    broadcastSessionState(room, prevScene);
    return;
  }

  if (action === 'resume_game') {
    if (session.scene !== 'paused') return;
    if (session.pausedByDisconnect.length > 0) return;
    session.scene = 'playing';
    session.pausedByPlayer = null;
    sendJson(room.displayWs, { t: 'pause_state', paused: false, pausedByDisconnect: [], pausedByPlayer: null });
    broadcastSessionState(room, prevScene);
    return;
  }

  if (action === 'continue_without_offline') {
    if (session.scene !== 'paused') return;
    session.activePlayerIds = session.activePlayerIds.filter((id) => {
      const p = room.slots.find((s) => s && s.id === id);
      return Boolean(p && p.connected);
    });
    session.pausedByDisconnect = [];
    session.pausedByPlayer = null;
    const game = findGameDef(session.selectedGameId);
    const minNeeded = game ? game.minPlayers : 1;
    if (!game || session.activePlayerIds.length < minNeeded) {
      sendJson(room.displayWs, { t: 'abort_game' });
      session.scene = 'menu';
      session.selectedGameId = null;
      broadcastSessionState(room, prevScene);
      return;
    }
    session.scene = 'playing';
    sendJson(room.displayWs, { t: 'pause_state', paused: false, pausedByDisconnect: [], pausedByPlayer: null });
    broadcastSessionState(room, prevScene);
    return;
  }

  if (fromDisplay && action === 'toggle_pause_local') {
    if (session.scene === 'playing') {
      session.scene = 'paused';
      session.pausedByPlayer = 'Layar Laptop';
      sendJson(room.displayWs, { t: 'pause_state', paused: true, pausedByDisconnect: session.pausedByDisconnect, pausedByPlayer: session.pausedByPlayer });
      broadcastSessionState(room, prevScene);
    } else if (session.scene === 'paused' && session.pausedByDisconnect.length === 0) {
      session.scene = 'playing';
      session.pausedByPlayer = null;
      sendJson(room.displayWs, { t: 'pause_state', paused: false, pausedByDisconnect: [], pausedByPlayer: null });
      broadcastSessionState(room, prevScene);
    }
  }
}

function clearSlotReconnectTimer(slotObj) {
  if (!slotObj) return;
  if (slotObj.reconnectTimer) {
    clearTimeout(slotObj.reconnectTimer);
    slotObj.reconnectTimer = null;
  }
  slotObj.reconnectDeadline = null;
}

function purgeOfflineReservedSlots(room) {
  for (let i = 0; i < room.slots.length; i += 1) {
    const s = room.slots[i];
    if (s && !s.connected) {
      clearSlotReconnectTimer(s);
      room.slots[i] = null;
      room.session.activePlayerIds = room.session.activePlayerIds.filter((id) => id !== s.id);
    }
  }
}

// Hapus langsung pemain yang keluar/terputus/dikeluarkan agar tidak meninggalkan slot offline.
function removePlayerAtSlot(room, idx) {
  const session = room.session;
  const removed = room.slots[idx];
  if (!removed) return;

  clearSlotReconnectTimer(removed);
  room.slots[idx] = null;
  sendJson(room.displayWs, { t: 'input', playerId: removed.id, input: {} });
  session.activePlayerIds = session.activePlayerIds.filter((id) => id !== removed.id);
  session.pausedByDisconnect = [];

  const prevScene = session.scene;
  const remaining = getConnectedPlayers(room);
  let bumpedBotForSolo = false;

  if (remaining.length === 0) {
    if (prevScene === 'playing' || prevScene === 'paused') {
      sendJson(room.displayWs, { t: 'abort_game' });
    }
    session.scene = 'lobby';
    session.selectedGameId = null;
    session.activePlayerIds = [];
    session.pausedByDisconnect = [];
    session.pausedByPlayer = null;
  } else {
    ensureHost(room);
    if (session.scene === 'playing' || session.scene === 'paused') {
      const game = findGameDef(session.selectedGameId);
      if (!game || session.activePlayerIds.length < game.minPlayers) {
        sendJson(room.displayWs, { t: 'abort_game' });
        session.scene = 'menu';
        session.selectedGameId = null;
        session.activePlayerIds = [];
        session.pausedByPlayer = null;
      }
    } else if (session.scene === 'pick_pair') {
      if (remaining.length < 2) {
        session.scene = 'menu';
        session.selectedGameId = null;
        session.activePlayerIds = [];
      } else if (remaining.length === 2) {
        session.activePlayerIds = remaining.map((p) => p.id);
        session.gameConfig.roles = buildRolesMap(session.activePlayerIds);
        for (const s of room.slots) {
          if (s) s.ready = false;
        }
        session.scene = 'pregame';
      } else if (session.activePlayerIds.length < 2) {
        const pair = pickDefaultPair(remaining);
        session.activePlayerIds = pair;
        session.gameConfig.roles = buildRolesMap(pair);
      }
    } else if (session.scene === 'pregame') {
      const game = findGameDef(session.selectedGameId);
      if (!game || remaining.length < game.minPlayers) {
        session.scene = 'menu';
        session.selectedGameId = null;
        session.activePlayerIds = [];
      } else if (game.id === 'bara-tirta') {
        if (session.activePlayerIds.length < 2) {
          for (const s of room.slots) {
            if (s) s.ready = false;
          }
          if (remaining.length > 2) {
            const pair = pickDefaultPair(remaining);
            session.activePlayerIds = pair;
            session.gameConfig.roles = buildRolesMap(pair);
            session.scene = 'pick_pair';
          } else {
            const pair = remaining.slice(0, 2).map((p) => p.id);
            session.activePlayerIds = pair;
            session.gameConfig.roles = buildRolesMap(pair);
          }
        }
      } else {
        session.activePlayerIds = remaining.slice(0, game.maxPlayers).map((p) => p.id);
        const prevBots = Number(session.gameConfig?.botCount) || 0;
        const nextBots = clampBotCount(game.id, session.activePlayerIds.length, prevBots);
        session.gameConfig.botCount = nextBots;
        if (session.activePlayerIds.length === 1 && prevBots === 0 && nextBots > 0) {
          bumpedBotForSolo = true;
          for (const s of room.slots) {
            if (s) s.ready = false;
          }
        }
      }
    }
  }

  broadcastSessionState(room, prevScene);
  if (session.scene === 'pregame' && !bumpedBotForSolo) {
    checkAllReadyToStart(room);
  }
  scheduleRoomCleanupIfIdle(room);
}

function handleControllerDisconnect(ws) {
  if (ws.role !== 'controller' || !ws.playerId) return;
  const room = getWsRoom(ws);
  if (!room) {
    ws.playerId = null;
    ws.roomCode = null;
    return;
  }

  const idx = room.slots.findIndex((s) => s && s.id === ws.playerId && s.ws === ws);
  if (idx === -1) return;

  const session = room.session;
  const slotObj = room.slots[idx];
  ws.playerId = null;
  ws.roomCode = null;

  const isGraceSlotActive =
    (session.selectedGameId === 'rantai-bersama' ||
      session.selectedGameId === 'dapur-kilat' ||
      session.selectedGameId === 'lantai-lava' ||
      session.selectedGameId === 'kejar-labirin' ||
      session.selectedGameId === 'ikan-makan') &&
    (session.scene === 'playing' || session.scene === 'paused') &&
    session.activePlayerIds.includes(slotObj.id);

  if (isGraceSlotActive) {
    slotObj.connected = false;
    slotObj.ws = null;
    sendJson(room.displayWs, { t: 'input', playerId: slotObj.id, input: {} });

    if (getConnectedPlayers(room).length === 0) {
      purgeOfflineReservedSlots(room);
      sendJson(room.displayWs, { t: 'abort_game' });
      const prevScene = session.scene;
      session.scene = 'lobby';
      session.selectedGameId = null;
      session.activePlayerIds = [];
      session.pausedByDisconnect = [];
      session.pausedByPlayer = null;
      broadcastSessionState(room, prevScene);
      scheduleRoomCleanupIfIdle(room);
      return;
    }

    ensureHost(room);
    clearSlotReconnectTimer(slotObj);
    const graceMs = session.selectedGameId === 'lantai-lava'
      ? LAVA_RECONNECT_GRACE_MS
      : session.selectedGameId === 'kejar-labirin'
        ? MAZE_RECONNECT_GRACE_MS
        : session.selectedGameId === 'ikan-makan'
          ? OCEAN_RECONNECT_GRACE_MS
          : CHAINED_RECONNECT_GRACE_MS;
    slotObj.reconnectDeadline = Date.now() + graceMs;
    slotObj.reconnectTimer = setTimeout(() => {
      if (room.slots[idx] === slotObj && !slotObj.connected) {
        removePlayerAtSlot(room, idx);
      }
    }, graceMs);

    broadcastSessionState(room, session.scene);
    return;
  }

  if (IS_VERCEL) {
    slotObj.connected = false;
    slotObj.ws = null;
    sendJson(room.displayWs, { t: 'input', playerId: slotObj.id, input: {} });

    ensureHost(room);
    clearSlotReconnectTimer(slotObj);
    slotObj.reconnectDeadline = Date.now() + VERCEL_RECONNECT_GRACE_MS;
    slotObj.reconnectTimer = setTimeout(() => {
      if (room.slots[idx] === slotObj && !slotObj.connected) {
        removePlayerAtSlot(room, idx);
      }
    }, VERCEL_RECONNECT_GRACE_MS);
    if (typeof slotObj.reconnectTimer.unref === 'function') {
      slotObj.reconnectTimer.unref();
    }

    broadcastSessionState(room, session.scene);
    return;
  }

  removePlayerAtSlot(room, idx);
}

wss.on('connection', (ws, req) => {
  if (ws._socket && typeof ws._socket.setNoDelay === 'function') {
    ws._socket.setNoDelay(true);
  }

  ws.isAlive = true;
  ws.role = null;
  ws.playerId = null;
  ws.roomCode = null;

  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (!msg || typeof msg.t !== 'string') return;

    // Jalur cepat untuk input real-time dari HP ke layar game laptop.
    if (msg.t === 'input') {
      if (ws.role !== 'controller' || !ws.playerId) return;
      const room = getWsRoom(ws);
      if (!room || room.session.scene !== 'playing') return;
      if (room.displayWs && room.displayWs.readyState === WebSocket.OPEN) {
        const out = {
          t: 'input',
          playerId: ws.playerId,
          input: msg.input && typeof msg.input === 'object' ? msg.input : {}
        };
        if (typeof msg.seq === 'number' && Number.isFinite(msg.seq)) {
          out.seq = msg.seq;
        }
        room.displayWs.send(JSON.stringify(out));
      }
      return;
    }

    if (msg.t === 'register_display') {
      const prevRoom = getWsRoom(ws);
      if (prevRoom && prevRoom.displayWs === ws) {
        prevRoom.displayWs = null;
        scheduleRoomCleanupIfIdle(prevRoom);
      }

      const room = allocateDisplayRoom(ws, msg.roomCode);
      ws.role = 'display';
      ws.roomCode = room.code;
      room.displayWs = ws;
      touchRoom(room);

      sendJson(ws, { t: 'server_info', ...getServerInfo(req, room.code) });
      broadcastSessionState(room, room.session.scene);
      return;
    }

    if (msg.t === 'check_session') {
      const playerId = typeof msg.playerId === 'string' ? msg.playerId.trim().slice(0, 64) : '';
      const roomCode = typeof msg.roomCode === 'string' ? msg.roomCode.trim() : '';
      if (!playerId || !/^\d{4}$/.test(roomCode)) return;

      const room = rooms.get(roomCode);
      if (!room) return;

      const existing = room.slots.find((s) => s && s.id === playerId);
      if (!existing) return;

      touchRoom(room);
      if (existing.ws && existing.ws !== ws && existing.ws.readyState === WebSocket.OPEN) {
        existing.ws.playerId = null;
        existing.ws.roomCode = null;
        existing.ws.close(4000, 'Disambungkan dari tab lain');
      }

      clearSlotReconnectTimer(existing);
      ws.role = 'controller';
      ws.playerId = existing.id;
      ws.roomCode = room.code;
      existing.ws = ws;
      existing.connected = true;
      existing.lastSentLayout = null;

      const session = room.session;
      const prevScene = session.scene;
      session.pausedByDisconnect = session.pausedByDisconnect.filter((n) => n !== existing.name);
      const resumedFromDisconnect =
        session.scene === 'paused' &&
        session.pausedByDisconnect.length === 0 &&
        !session.pausedByPlayer;

      if (resumedFromDisconnect) {
        session.scene = 'playing';
        sendJson(room.displayWs, { t: 'pause_state', paused: false, pausedByDisconnect: [], pausedByPlayer: null });
      }

      ensureHost(room);
      if (session.scene === 'lobby' && getConnectedPlayers(room).length >= 1) {
        session.scene = 'menu';
      }
      sendJson(ws, {
        t: 'joined',
        reconnected: true,
        roomCode: room.code,
        player: publicPlayer(existing),
        controllerLayout: getControllerLayoutForPlayer(room, existing)
      });
      broadcastSessionState(room, prevScene);
      return;
    }

    if (msg.t === 'join') {
      const roomCode = typeof msg.roomCode === 'string' ? msg.roomCode.trim() : '';
      const room = /^\d{4}$/.test(roomCode) ? rooms.get(roomCode) : null;
      if (!room) {
        sendJson(ws, {
          t: 'join_error',
          code: 'INVALID_ROOM',
          message: 'Kode ruangan 4 digit tidak ditemukan. Periksa kode yang tampil di layar laptop.'
        });
        return;
      }

      touchRoom(room);
      const session = room.session;

      const playerId = typeof msg.playerId === 'string' && msg.playerId.trim().length > 0
        ? msg.playerId.trim().slice(0, 64)
        : `p_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      const cleanJoinName = sanitizeName(msg.name, 0);
      const canReclaimByName =
        (session.selectedGameId === 'rantai-bersama' ||
          session.selectedGameId === 'dapur-kilat' ||
          session.selectedGameId === 'lantai-lava' ||
          session.selectedGameId === 'kejar-labirin' ||
          session.selectedGameId === 'ikan-makan') &&
        (session.scene === 'playing' || session.scene === 'paused');
      const existing = room.slots.find((s) => s && s.id === playerId) ||
        (canReclaimByName && cleanJoinName
          ? room.slots.find((s) => s && !s.connected && s.name.toLowerCase() === cleanJoinName.toLowerCase())
          : null);
      if (existing) {
        clearSlotReconnectTimer(existing);
        if (existing.ws && existing.ws !== ws && existing.ws.readyState === WebSocket.OPEN) {
          existing.ws.playerId = null;
          existing.ws.roomCode = null;
          existing.ws.close(4000, 'Disambungkan dari tab lain');
        }
        ws.role = 'controller';
        ws.playerId = existing.id;
        ws.roomCode = room.code;
        existing.ws = ws;
        existing.connected = true;
        existing.lastSentLayout = null;
        if (typeof msg.name === 'string' && msg.name.trim().length > 0) {
          const oldName = existing.name;
          existing.name = sanitizeName(msg.name, existing.slot);
          session.pausedByDisconnect = session.pausedByDisconnect.filter((n) => n !== oldName && n !== existing.name);
        } else {
          session.pausedByDisconnect = session.pausedByDisconnect.filter((n) => n !== existing.name);
        }

        const prevScene = session.scene;
        if (session.scene === 'paused' && session.pausedByDisconnect.length === 0 && !session.pausedByPlayer) {
          session.scene = 'playing';
          sendJson(room.displayWs, { t: 'pause_state', paused: false, pausedByDisconnect: [], pausedByPlayer: null });
        }

        ensureHost(room);
        if (session.scene === 'lobby' && getConnectedPlayers(room).length >= 1) {
          session.scene = 'menu';
        }
        sendJson(ws, {
          t: 'joined',
          reconnected: true,
          roomCode: room.code,
          player: publicPlayer(existing),
          controllerLayout: getControllerLayoutForPlayer(room, existing)
        });
        broadcastSessionState(room, prevScene);
        return;
      }

      const openIndex = room.slots.findIndex((s) => s === null);
      if (openIndex === -1) {
        sendJson(ws, {
          t: 'join_error',
          code: 'ROOM_FULL',
          message: 'Ruangan sudah penuh (maksimal 4 pemain).'
        });
        return;
      }

      const theme = PLAYER_SLOTS[openIndex];
      const hasHost = Boolean(getHostPlayer(room));
      const newPlayer = {
        slot: openIndex,
        id: playerId,
        name: sanitizeName(msg.name, openIndex),
        color: theme.color,
        colorName: theme.colorName,
        bg: theme.bg,
        shape: theme.shape,
        isHost: !hasHost,
        connected: true,
        ready: false,
        sessionScore: 0,
        gamesWon: 0,
        baraTirtaPlays: 0,
        joinedAt: Date.now(),
        lastSentLayout: null,
        ws
      };

      room.slots[openIndex] = newPlayer;
      ws.role = 'controller';
      ws.playerId = newPlayer.id;
      ws.roomCode = room.code;

      const prevScene = session.scene;
      // Jika pemain baru bergabung saat pra-game game 2-4 pemain, ikutkan ke daftar siap.
      if (session.scene === 'pregame' && session.selectedGameId) {
        const game = findGameDef(session.selectedGameId);
        if (game && game.maxPlayers > 2 && session.activePlayerIds.length < game.maxPlayers) {
          session.activePlayerIds.push(newPlayer.id);
          if (gameSupportsBots(game.id)) {
            session.gameConfig.botCount = clampBotCount(
              game.id,
              session.activePlayerIds.length,
              session.gameConfig?.botCount
            );
          }
        }
      }

      ensureHost(room);
      if (session.scene === 'lobby' && getConnectedPlayers(room).length >= 1) {
        session.scene = 'menu';
      }
      sendJson(ws, {
        t: 'joined',
        reconnected: false,
        roomCode: room.code,
        player: publicPlayer(newPlayer),
        controllerLayout: getControllerLayoutForPlayer(room, newPlayer)
      });
      broadcastSessionState(room, prevScene);
      return;
    }

    const room = getWsRoom(ws);
    if (!room) return;
    touchRoom(room);
    const session = room.session;

    // Relay sinyal WebRTC (SDP offer/answer & ICE candidate) strictly di dalam ruangan ini.
    if (msg.t === 'rtc_signal') {
      if (typeof msg.kind !== 'string' || !ALLOWED_RTC_SIGNALS.has(msg.kind)) return;
      const data = msg.data === undefined ? null : msg.data;
      if (ws.role === 'display') {
        if (typeof msg.to !== 'string' || !msg.to) return;
        const target = room.slots.find((s) => s && s.id === msg.to && s.connected);
        if (target && target.ws && target.ws.readyState === WebSocket.OPEN) {
          sendJson(target.ws, {
            t: 'rtc_signal',
            from: 'display',
            kind: msg.kind,
            data
          });
        }
        return;
      }
      if (ws.role === 'controller' && ws.playerId) {
        if (room.displayWs && room.displayWs.readyState === WebSocket.OPEN) {
          sendJson(room.displayWs, {
            t: 'rtc_signal',
            from: ws.playerId,
            kind: msg.kind,
            data
          });
        }
      }
      return;
    }

    if (msg.t === 'leave') {
      if (ws.role !== 'controller' || !ws.playerId) return;
      const idx = room.slots.findIndex((s) => s && s.id === ws.playerId);
      if (idx === -1) return;

      ws.playerId = null;
      ws.roomCode = null;
      sendJson(ws, { t: 'left_ok' });
      removePlayerAtSlot(room, idx);
      return;
    }

    if (msg.t === 'host_action') {
      if (ws.role === 'display') {
        handleHostAction(room, msg, true);
        return;
      }
      if (ws.role === 'controller' && ws.playerId) {
        const player = room.slots.find((s) => s && s.id === ws.playerId);
        if (player && player.isHost) {
          handleHostAction(room, msg, false);
        }
      }
      return;
    }

    if (msg.t === 'player_ready') {
      if (ws.role !== 'controller' || !ws.playerId || session.scene !== 'pregame') return;
      const player = room.slots.find((s) => s && s.id === ws.playerId);
      if (!player || !session.activePlayerIds.includes(player.id)) return;
      player.ready = typeof msg.ready === 'boolean' ? msg.ready : !player.ready;
      broadcastSessionState(room, session.scene);
      checkAllReadyToStart(room);
      return;
    }

    if (msg.t === 'pause_toggle') {
      if (session.scene !== 'playing' && session.scene !== 'paused') return;
      const prevScene = session.scene;
      let actorName = 'Layar Laptop';
      if (ws.role === 'controller' && ws.playerId) {
        const p = room.slots.find((s) => s && s.id === ws.playerId);
        if (!p || !session.activePlayerIds.includes(p.id)) return;
        actorName = p.name;
      } else if (ws.role !== 'display') {
        return;
      }

      if (session.scene === 'playing') {
        session.scene = 'paused';
        session.pausedByPlayer = actorName;
        sendJson(room.displayWs, {
          t: 'pause_state',
          paused: true,
          pausedByDisconnect: [...session.pausedByDisconnect],
          pausedByPlayer: session.pausedByPlayer
        });
        broadcastSessionState(room, prevScene);
      } else if (session.scene === 'paused' && session.pausedByDisconnect.length === 0) {
        session.scene = 'playing';
        session.pausedByPlayer = null;
        sendJson(room.displayWs, {
          t: 'pause_state',
          paused: false,
          pausedByDisconnect: [],
          pausedByPlayer: null
        });
        broadcastSessionState(room, prevScene);
      }
      return;
    }

    if (msg.t === 'cheer') {
      if (ws.role !== 'controller' || !ws.playerId || session.scene !== 'playing') return;
      const player = room.slots.find((s) => s && s.id === ws.playerId);
      if (!player || !ALLOWED_CHEERS.has(msg.emoji)) return;
      const nowMs = Date.now();
      if (player.lastCheerAt && nowMs - player.lastCheerAt < 250) return;
      player.lastCheerAt = nowMs;
      sendJson(room.displayWs, {
        t: 'cheer',
        playerId: player.id,
        playerName: player.name,
        color: player.color,
        emoji: msg.emoji
      });
      return;
    }

    if (ws.role === 'display') {
      if (msg.t === 'game_state' && msg.states && typeof msg.states === 'object') {
        for (const [playerId, playerState] of Object.entries(msg.states)) {
          const target = room.slots.find((s) => s && s.id === playerId && s.connected);
          if (target && target.ws && target.ws.readyState === WebSocket.OPEN) {
            sendJson(target.ws, { t: 'game_state', state: playerState });
          }
        }
        return;
      }

      if (msg.t === 'haptic') {
        const target = room.slots.find((s) => s && s.id === msg.playerId && s.connected);
        if (target && target.ws && target.ws.readyState === WebSocket.OPEN) {
          sendJson(target.ws, { t: 'haptic', kind: msg.kind });
        }
        return;
      }

      if (msg.t === 'game_result') {
        const prevScene = session.scene;
        const game = findGameDef(msg.gameId || session.selectedGameId);
        const pointsMap = msg.points && typeof msg.points === 'object' ? msg.points : {};
        const ranking = Array.isArray(msg.ranking) ? msg.ranking : [];

        for (const [playerId, ptsRaw] of Object.entries(pointsMap)) {
          const pts = Number(ptsRaw) || 0;
          const p = room.slots.find((s) => s && s.id === playerId);
          if (p) {
            p.sessionScore += pts;
            if (game && game.id === 'bara-tirta') {
              p.baraTirtaPlays += 1;
            }
          }
        }

        if (ranking.length > 0 && !(msg.summary && msg.summary.isDraw)) {
          if (msg.summary && msg.summary.isCoop) {
            if (Number(msg.summary.stars) > 0 || msg.summary.won) {
              for (const pid of ranking) {
                const coopWinner = room.slots.find((s) => s && s.id === pid);
                if (coopWinner) coopWinner.gamesWon += 1;
              }
            }
          } else {
            const winner = room.slots.find((s) => s && s.id === ranking[0]);
            if (winner) winner.gamesWon += 1;
          }
        }
        purgeOfflineReservedSlots(room);

        if (game && game.id === 'bara-tirta' && msg.summary && msg.summary.isCoop) {
          const lvlId = Number(msg.summary.levelId) || 1;
          const stars = Number(msg.summary.stars) || 1;
          session.baraTirtaStars[lvlId] = Math.max(session.baraTirtaStars[lvlId] || 0, stars);
          session.baraTirtaNextLevel = lvlId < BARA_LEVELS.length ? lvlId : 0;

          const totalStars = Object.values(session.baraTirtaStars).reduce((sum, v) => sum + v, 0);
          session.sessionRecords[game.id] = {
            bestScore: totalStars,
            holderName: 'Kooperatif',
            label: `Lv.${lvlId} (${stars}/3 Bintang)`
          };
        } else if (game && game.id === 'dapur-kilat' && msg.summary && msg.summary.isCoop) {
          const mapId = typeof msg.summary.mapId === 'string' ? msg.summary.mapId : DAPUR_MAPS[0].id;
          const stars = Math.max(0, Math.min(3, Number(msg.summary.stars) || 0));
          const teamScore = Math.max(0, Number(msg.summary.teamScore) || 0);
          session.dapurStars[mapId] = Math.max(session.dapurStars[mapId] || 0, stars);
          const prevRec = session.sessionRecords[game.id];
          if (!prevRec || teamScore > prevRec.bestScore) {
            session.sessionRecords[game.id] = {
              bestScore: teamScore,
              holderName: msg.summary.mapName || 'Kooperatif',
              label: `${teamScore} pts (${stars}/3 Bintang)`
            };
          }
        } else if (game && msg.summary && Array.isArray(msg.summary.rows) && msg.summary.rows.length > 0) {
          const topRow = msg.summary.rows.find((r) => !r.isBot);
          const prevRec = session.sessionRecords[game.id];
          if (topRow && typeof topRow.matchScore === 'number') {
            if (!prevRec || topRow.matchScore > prevRec.bestScore) {
              const unit = game.id === 'kejar-labirin' ? 'dtk' : 'pts';
              session.sessionRecords[game.id] = {
                bestScore: topRow.matchScore,
                holderName: topRow.name,
                label: `${topRow.matchScore} ${unit} (${topRow.name})`
              };
            }
          } else if (topRow && typeof topRow.bestTimeSec === 'number' && Number.isFinite(topRow.bestTimeSec) && topRow.bestTimeSec > 0) {
            if (!prevRec || !Number.isFinite(prevRec.bestTimeSec) || topRow.bestTimeSec < prevRec.bestTimeSec) {
              session.sessionRecords[game.id] = {
                bestTimeSec: topRow.bestTimeSec,
                holderName: topRow.name,
                label: `${topRow.detail} (${topRow.name})`
              };
            }
          }
        }

        session.lastResult = {
          gameId: game ? game.id : session.selectedGameId,
          gameName: game ? game.name : 'Game',
          ranking,
          points: pointsMap,
          summary: msg.summary || null
        };
        session.scene = 'result';
        session.pausedByDisconnect = [];
        session.pausedByPlayer = null;
        broadcastSessionState(room, prevScene);
        return;
      }

      if (msg.t === 'kick_player') {
        const idx = Number(msg.slot);
        if (!Number.isInteger(idx) || idx < 0 || idx >= MAX_PLAYERS) return;
        const target = room.slots[idx];
        if (!target) return;

        if (target.ws && target.ws.readyState === WebSocket.OPEN) {
          sendJson(target.ws, {
            t: 'kicked',
            message: 'Slot kamu dikosongkan dari layar utama.'
          });
          target.ws.playerId = null;
          target.ws.roomCode = null;
          target.ws.close(4002, 'Kicked from hub');
        }

        removePlayerAtSlot(room, idx);
      }
    }
  });

  ws.on('close', () => {
    const room = getWsRoom(ws);
    if (ws.role === 'display' && room && room.displayWs === ws) {
      room.displayWs = null;
      broadcastSessionState(room, room.session.scene);
      scheduleRoomCleanupIfIdle(room);
      return;
    }
    handleControllerDisconnect(ws);
  });
});

const heartbeatTimer = setInterval(() => {
  for (const client of wss.clients) {
    if (client.isAlive === false) {
      client.terminate();
      continue;
    }
    client.isAlive = false;
    client.ping();
  }
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    const noDisplay = !room.displayWs || room.displayWs.readyState !== WebSocket.OPEN;
    if (noDisplay && now - room.lastActivityAt > ROOM_ORPHAN_TTL_MS) {
      deleteRoom(code);
    }
  }
}, HEARTBEAT_MS);
if (typeof heartbeatTimer.unref === 'function') {
  heartbeatTimer.unref();
}

wss.on('close', () => {
  clearInterval(heartbeatTimer);
});

wss.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') return;
  console.error('WebSocketServer error:', err);
});

if (!IS_VERCEL && require.main === module) {
  server.on('error', (err) => {
    if (err && err.code === 'EADDRINUSE' && !process.env.PORT && activePort < BASE_PORT + 10) {
      console.warn(`Port ${activePort} sedang dipakai aplikasi lain, mencoba port ${activePort + 1}...`);
      activePort += 1;
      server.listen(activePort, '0.0.0.0');
      return;
    }
    console.error('Gagal menjalankan server:', err);
    process.exit(1);
  });

  server.listen(activePort, '0.0.0.0', () => {
    const info = getServerInfo(null, DEFAULT_ROOM_CODE);
    console.log('\nPOJOK ARKADE server aktif');
    console.log(`  Layar Utama (Laptop) : http://localhost:${activePort}`);
    console.log(`  Kontroler (HP)       : ${info.controllerUrl}`);
    if (info.publicOrigin) {
      console.log(`  URL Publik           : ${info.publicOrigin}`);
    }
    console.log(`  Kode Ruangan Awal    : ${info.roomCode}`);
    if (info.ips.length > 1) {
      console.log('  IP Lokal Terdeteksi  :');
      for (const item of info.ips) {
        console.log(`    - ${item.name}: http://${item.address}:${activePort}/controller?room=${info.roomCode}`);
      }
    }
    console.log('');
  });
}

module.exports = server;
