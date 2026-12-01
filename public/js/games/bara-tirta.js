// Modul ES BARA & TIRTA: refactor dari referensi bara-tirta agar patuh kontrak modul POJOK ARKADE.
import { getLevelByIndex } from './levels.js';

const PHYSICS = {
  TILE: 40,
  COLS: 24,
  ROWS: 14,
  WIDTH: 960,
  HEIGHT: 560,
  GRAVITY: 1550,
  MAX_FALL_SPEED: 720,
  MOVE_SPEED: 245,
  GROUND_ACCEL: 1950,
  GROUND_DECEL: 2200,
  AIR_ACCEL: 1350,
  AIR_DECEL: 750,
  JUMP_VELOCITY: -575,
  JUMP_CUT_MULT: 0.52,
  COYOTE_TIME: 0.11,
  JUMP_BUFFER: 0.11,
  BOX_PUSH_SPEED: 145,
  HEAVY_BOX_PUSH_SPEED: 115,
  SPRING_VELOCITY: -820,
  COOP_BOOST_VELOCITY: -695,
  PLAYER_W: 26,
  PLAYER_H: 34,
  BOX_SIZE: 38,
  HEAVY_BOX_W: 40,
  HEAVY_BOX_H: 38,
  FIXED_DT: 1 / 60
};

const POINTS_PER_STAR = 5;

function emptyInput() {
  return { left: false, right: false, jump: false, action: false };
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatTime(sec) {
  const whole = Math.max(0, Math.floor(sec));
  const m = String(Math.floor(whole / 60)).padStart(2, '0');
  const s = String(whole % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function aabbOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Audio sintetis memakai AudioContext tunggal dan bus dari hub.
class TempleAudio {
  constructor(audioBus) {
    this.bus = audioBus;
    this.paused = false;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.melody = [293.66, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0, 329.63];
    this.bass = [146.83, 146.83, 196.0, 196.0, 174.61, 174.61, 164.81, 146.83];
  }

  get ctx() {
    return this.bus?.ctx || null;
  }

  get muted() {
    return !this.bus || this.bus.isMuted();
  }

  tone(targetGain, freq, dur, type, vol, endFreq = null, delay = 0) {
    const c = this.ctx;
    if (!c || !targetGain || this.muted) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(targetGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  play(kind) {
    if (this.muted || !this.bus?.sfxGain) return;
    const sfx = this.bus.sfxGain;
    if (kind === 'jump') {
      this.tone(sfx, 240, 0.14, 'triangle', 0.15, 470);
    } else if (kind === 'land') {
      this.tone(sfx, 130, 0.07, 'sine', 0.09, 75);
    } else if (kind === 'gem') {
      this.tone(sfx, 660, 0.12, 'sine', 0.14, 880);
      this.tone(sfx, 990, 0.15, 'triangle', 0.11, 1180, 0.06);
    } else if (kind === 'click') {
      this.tone(sfx, 420, 0.06, 'square', 0.07, 320);
    } else if (kind === 'door') {
      this.tone(sfx, 196, 0.22, 'triangle', 0.13, 294);
    } else if (kind === 'die') {
      this.tone(sfx, 310, 0.18, 'sawtooth', 0.14, 110);
      this.tone(sfx, 160, 0.28, 'triangle', 0.13, 70, 0.1);
    } else if (kind === 'win') {
      [392, 493.88, 587.33, 783.99].forEach((f, idx) => {
        this.tone(sfx, f, 0.22, 'triangle', 0.14, null, idx * 0.09);
      });
    } else if (kind === 'boost') {
      [330, 523.25, 698.46].forEach((f, idx) => {
        this.tone(sfx, f, 0.12, 'triangle', 0.13, f * 1.15, idx * 0.045);
      });
    } else if (kind === 'ping') {
      this.tone(sfx, 587.33, 0.1, 'sine', 0.12, 880);
      this.tone(sfx, 880, 0.12, 'sine', 0.11, 1046.5, 0.07);
    } else if (kind === 'tick') {
      this.tone(sfx, 760, 0.04, 'sine', 0.06, 680);
    } else if (kind === 'pulley') {
      this.tone(sfx, 160, 0.08, 'triangle', 0.05, 195);
    }
  }

  startBgm() {
    if (this.bgmTimer || !this.bus?.musicGain) return;
    this.bgmTimer = window.setInterval(() => {
      if (this.muted || this.paused || !this.ctx || this.ctx.state !== 'running' || document.hidden) return;
      const music = this.bus.musicGain;
      const step = this.bgmStep % this.melody.length;
      this.bgmStep += 1;
      this.tone(music, this.melody[step], 0.34, 'sine', 0.14);
      if (step % 2 === 0) {
        this.tone(music, this.bass[step], 0.55, 'triangle', 0.12);
      }
    }, 460);
  }

  pause() {
    this.paused = true;
  }

  resume() {
    this.paused = false;
  }

  destroy() {
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

let runtime = null;

function createPlayerEntity(role, col, row) {
  return {
    role,
    x: col * PHYSICS.TILE + (PHYSICS.TILE - PHYSICS.PLAYER_W) / 2,
    y: (row + 1) * PHYSICS.TILE - PHYSICS.PLAYER_H,
    w: PHYSICS.PLAYER_W,
    h: PHYSICS.PLAYER_H,
    vx: 0,
    vy: 0,
    facing: role === 'bara' ? 1 : -1,
    onGround: false,
    coyoteTimer: 0,
    jumpBuffer: 0,
    prevJump: false,
    prevAction: false,
    springLaunched: false,
    portalCooldown: 0,
    atDoor: false,
    onPartner: false,
    carryingPartner: false,
    squishTimer: 0,
    pingCooldown: 0,
    animPhase: 0,
    wadeDepth: 0,
    inSafePool: false,
    wadeSplashCd: 0,
    lastPoolRect: null,
    dead: false
  };
}

function buildLevelState(levelIdx) {
  const def = getLevelByIndex(levelIdx);
  const T = PHYSICS.TILE;
  const tiles = def.map.map((row) => row.split(''));
  const gems = [];
  const crates = [];
  const springs = [];
  const portals = [];
  const doors = { bara: null, tirta: null };
  let spawnBara = { col: 1, row: 12 };
  let spawnTirta = { col: 3, row: 12 };

  for (let r = 0; r < PHYSICS.ROWS; r += 1) {
    for (let c = 0; c < PHYSICS.COLS; c += 1) {
      const ch = tiles[r][c];
      if (ch === 'S') {
        spawnBara = { col: c, row: r };
        tiles[r][c] = '.';
      } else if (ch === 'T') {
        spawnTirta = { col: c, row: r };
        tiles[r][c] = '.';
      } else if (ch === 'r' || ch === 'b') {
        gems.push({
          id: `${r}_${c}`,
          role: ch === 'r' ? 'bara' : 'tirta',
          x: c * T + T / 2,
          y: r * T + T / 2,
          collected: false,
          phase: (c + r) * 0.5
        });
        tiles[r][c] = '.';
      } else if (ch === 'F') {
        doors.bara = { x: c * T + 3, y: r * T + 2, w: T - 6, h: T - 2 };
        tiles[r][c] = '.';
      } else if (ch === 'A') {
        doors.tirta = { x: c * T + 3, y: r * T + 2, w: T - 6, h: T - 2 };
        tiles[r][c] = '.';
      } else if (ch === 'B') {
        crates.push({
          x: c * T + (T - PHYSICS.BOX_SIZE) / 2,
          y: (r + 1) * T - PHYSICS.BOX_SIZE,
          w: PHYSICS.BOX_SIZE,
          h: PHYSICS.BOX_SIZE,
          vx: 0,
          vy: 0,
          onGround: false,
          heavy: false
        });
        tiles[r][c] = '.';
      } else if (ch === 'H') {
        crates.push({
          x: c * T + (T - PHYSICS.HEAVY_BOX_W) / 2,
          y: (r + 1) * T - PHYSICS.HEAVY_BOX_H,
          w: PHYSICS.HEAVY_BOX_W,
          h: PHYSICS.HEAVY_BOX_H,
          vx: 0,
          vy: 0,
          onGround: false,
          heavy: true,
          shakeTimer: 0,
          needCoopHintTimer: 0
        });
        tiles[r][c] = '.';
      } else if (ch === '^') {
        springs.push({
          x: c * T + 4,
          y: (r + 1) * T - 14,
          w: T - 8,
          h: 14,
          bounceAnim: 0
        });
        tiles[r][c] = '.';
      } else if (ch === '1' || ch === '2') {
        portals.push({
          id: ch,
          x: c * T + T / 2,
          y: r * T + T / 2,
          r: 16
        });
        tiles[r][c] = '.';
      }
    }
  }

  const buttons = (def.buttons || []).map((b) => ({
    ...b,
    x: b.col * T + 4,
    y: (b.row + 1) * T - 10,
    w: T - 8,
    h: 10,
    pressed: false,
    onlyRole: b.onlyRole || null,
    timerSec: Number(b.timerSec) || 0,
    holdTimer: 0
  }));

  const levers = (def.levers || []).map((l) => ({
    ...l,
    x: l.col * T + 4,
    y: l.row * T,
    w: T - 8,
    h: T,
    active: false,
    nearPlayer: false,
    onlyRole: l.onlyRole || null,
    timerSec: Number(l.timerSec) || 0,
    holdTimer: 0
  }));

  const gates = (def.gates || []).map((g) => ({
    ...g,
    x: g.col * T + 6,
    baseY: g.row * T,
    w: T - 12,
    fullH: g.hTiles * T,
    openRatio: 0,
    wasOpen: false
  }));

  const platforms = (def.platforms || []).map((p) => ({
    ...p,
    x: p.x1 * T,
    y: p.y1 * T,
    w: p.wTiles * T,
    h: p.hTiles * T,
    x1Px: p.x1 * T,
    y1Px: p.y1 * T,
    x2Px: p.x2 * T,
    y2Px: p.y2 * T,
    dx: 0,
    dy: 0
  }));

  const pulleys = (def.pulleys || []).map((p) => {
    const t0 = typeof p.initialT === 'number' ? Math.max(0, Math.min(1, p.initialT)) : 0.5;
    const yTopPx = p.yTop * T;
    const yBotPx = p.yBottom * T;
    const wPx = (p.wTiles || 2.8) * T;
    const hPx = (p.hTiles || 0.55) * T;
    const yA = yTopPx + (yBotPx - yTopPx) * t0;
    const yB = yBotPx + (yTopPx - yBotPx) * t0;
    return {
      id: p.id || `pul_${p.xA}_${p.xB}`,
      color: p.color || '#C98A22',
      speed: p.speed || 115,
      yTopPx,
      yBotPx,
      ropeTopY: Math.max(T, yTopPx - 44),
      t: t0,
      wheelAngle: 0,
      soundCd: 0,
      platA: { x: p.xA * T, y: yA, w: wPx, h: hPx, dy: 0 },
      platB: { x: p.xB * T, y: yB, w: wPx, h: hPx, dy: 0 }
    };
  });

  return {
    levelIdx,
    def,
    tiles,
    players: {
      bara: createPlayerEntity('bara', spawnBara.col, spawnBara.row),
      tirta: createPlayerEntity('tirta', spawnTirta.col, spawnTirta.row)
    },
    gems,
    crates,
    springs,
    portals,
    doors,
    buttons,
    levers,
    gates,
    platforms,
    pulleys,
    pings: [],
    popups: [],
    particles: [],
    introTimer: 3.8,
    elapsed: 0,
    deadTimer: 0,
    won: false,
    winTimer: 0,
    fadeAlpha: 0.9
  };
}

function getMergedInput(role) {
  const p = runtime.phoneInputs[role];
  const k = runtime.keyInputs[role];
  return {
    left: p.left || k.left,
    right: p.right || k.right,
    jump: p.jump || k.jump,
    action: p.action || k.action
  };
}

function spawnParticles(x, y, color, count, speed = 130, gravity = 420) {
  if (!runtime || !runtime.state) return;
  const tier = runtime.ctx.perf.getTier();
  const actualCount = tier === 'low' ? Math.max(1, Math.floor(count * 0.5)) : count;
  for (let i = 0; i < actualCount; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const mag = (0.3 + Math.random() * 0.7) * speed;
    runtime.state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * mag,
      vy: Math.sin(angle) * mag - 40,
      size: 3 + Math.random() * 3.5,
      color,
      life: 0.4 + Math.random() * 0.45,
      maxLife: 0.85,
      gravity
    });
  }
}

function sendRoleHaptic(role, kind) {
  if (!runtime) return;
  if (role === 'both') {
    if (runtime.playerByRole.bara) runtime.ctx.net.sendHaptic(runtime.playerByRole.bara.id, kind);
    if (runtime.playerByRole.tirta) runtime.ctx.net.sendHaptic(runtime.playerByRole.tirta.id, kind);
    return;
  }
  const p = runtime.playerByRole[role];
  if (p) runtime.ctx.net.sendHaptic(p.id, kind);
}

function isTriggerSatisfied(triggers, mode) {
  if (!triggers || triggers.length === 0) return false;
  const st = runtime.state;
  const activeIds = new Set();
  st.buttons.forEach((b) => {
    if (b.pressed) activeIds.add(b.id);
  });
  st.levers.forEach((l) => {
    if (l.active) activeIds.add(l.id);
  });
  if (mode === 'all') {
    return triggers.every((id) => activeIds.has(id));
  }
  return triggers.some((id) => activeIds.has(id));
}

function getClosedGateRect(gate) {
  const currentH = gate.fullH * (1 - gate.openRatio);
  if (currentH <= 2) return null;
  return { x: gate.x, y: gate.baseY, w: gate.w, h: currentH };
}

function spawnPopup(x, y, text, color = '#FFF5EE') {
  if (!runtime || !runtime.state) return;
  runtime.state.popups.push({ x, y, text, color, life: 1.0, maxLife: 1.0 });
}

function getSolidObstacles(excludeCrate = null) {
  const st = runtime.state;
  const rects = [];
  st.gates.forEach((g) => {
    const r = getClosedGateRect(g);
    if (r) rects.push(r);
  });
  st.platforms.forEach((p) => {
    rects.push({ x: p.x, y: p.y, w: p.w, h: p.h, platform: p });
  });
  st.pulleys.forEach((p) => {
    rects.push(p.platA, p.platB);
  });
  st.crates.forEach((c) => {
    if (c !== excludeCrate) rects.push(c);
  });
  return rects;
}

function tileSolidAt(col, row) {
  if (row < 0 || row >= PHYSICS.ROWS || col < 0 || col >= PHYSICS.COLS) return true;
  return runtime.state.tiles[row][col] === '#';
}

function getSafePoolInfo(st, pl) {
  if (!st || !pl || !pl.role) return null;
  const safeKind = pl.role === 'bara' ? 'L' : 'W';
  const T = PHYSICS.TILE;
  const cx = pl.x + pl.w / 2;
  const footRow = Math.floor((pl.y + pl.h - 2) / T);
  const footCol = Math.floor(cx / T);
  if (footRow < 0 || footRow >= PHYSICS.ROWS || footCol < 0 || footCol >= PHYSICS.COLS) return null;
  if (st.tiles[footRow][footCol] !== safeKind) return null;

  const floorY = (footRow + 1) * T;
  if (pl.y + pl.h < floorY - 6) return null;

  let leftCol = footCol;
  while (leftCol > 0 && st.tiles[footRow][leftCol - 1] === safeKind) leftCol -= 1;
  let rightCol = footCol;
  while (rightCol < PHYSICS.COLS - 1 && st.tiles[footRow][rightCol + 1] === safeKind) rightCol += 1;

  const poolLeftX = leftCol * T + 4;
  const poolRightX = (rightCol + 1) * T - 4;
  const edgeDist = Math.min(cx - poolLeftX, poolRightX - cx);
  const edgeFactor = Math.max(0, Math.min(1, (edgeDist + 2) / 14));
  return {
    kind: safeKind,
    floorY,
    poolLeftX,
    poolRightX,
    edgeFactor,
    targetDepth: 15 * edgeFactor
  };
}

function resolveTileCollisionsX(ent, vx) {
  const T = PHYSICS.TILE;
  const topRow = Math.floor((ent.y + 2) / T);
  const botRow = Math.floor((ent.y + ent.h - 2) / T);
  const leftCol = Math.floor(ent.x / T);
  const rightCol = Math.floor((ent.x + ent.w - 0.01) / T);

  for (let r = topRow; r <= botRow; r += 1) {
    for (let c = leftCol; c <= rightCol; c += 1) {
      if (!tileSolidAt(c, r)) continue;
      if (vx > 0) {
        ent.x = c * T - ent.w;
        ent.vx = 0;
      } else if (vx < 0) {
        ent.x = (c + 1) * T;
        ent.vx = 0;
      }
    }
  }
}

function resolveTileCollisionsY(ent, vy) {
  const T = PHYSICS.TILE;
  const leftCol = Math.floor((ent.x + 2) / T);
  const rightCol = Math.floor((ent.x + ent.w - 2) / T);
  const topRow = Math.floor(ent.y / T);
  const botRow = Math.floor((ent.y + ent.h - 0.01) / T);

  for (let r = topRow; r <= botRow; r += 1) {
    for (let c = leftCol; c <= rightCol; c += 1) {
      if (!tileSolidAt(c, r)) continue;
      if (vy > 0) {
        ent.y = r * T - ent.h;
        ent.vy = 0;
        ent.onGround = true;
      } else if (vy < 0) {
        ent.y = (r + 1) * T;
        ent.vy = 0;
      }
    }
  }
}

function canCrateMoveX(crate, dx) {
  const testRect = { x: crate.x + dx, y: crate.y, w: crate.w, h: crate.h };
  const T = PHYSICS.TILE;
  const topRow = Math.floor((testRect.y + 2) / T);
  const botRow = Math.floor((testRect.y + testRect.h - 2) / T);
  const leftCol = Math.floor(testRect.x / T);
  const rightCol = Math.floor((testRect.x + testRect.w - 0.01) / T);

  for (let r = topRow; r <= botRow; r += 1) {
    for (let c = leftCol; c <= rightCol; c += 1) {
      if (tileSolidAt(c, r)) return false;
    }
  }

  const others = getSolidObstacles(crate);
  for (const obs of others) {
    if (aabbOverlap(testRect, obs)) return false;
  }
  return true;
}

function moveEntityX(ent, dx, isPlayer) {
  ent.x += dx;
  resolveTileCollisionsX(ent, dx);

  const obstacles = getSolidObstacles(isPlayer ? null : ent);
  for (const obs of obstacles) {
    if (!aabbOverlap(ent, obs)) continue;
    const isCrate = runtime.state.crates.includes(obs);
    if (isPlayer && isCrate && !obs.heavy && ent.onGround) {
      const pushDir = dx > 0 ? 1 : -1;
      const pushStep = pushDir * Math.min(Math.abs(dx), PHYSICS.BOX_PUSH_SPEED * PHYSICS.FIXED_DT);
      if (canCrateMoveX(obs, pushStep)) {
        obs.x += pushStep;
        if (dx > 0) ent.x = obs.x - ent.w;
        else ent.x = obs.x + obs.w;
        continue;
      }
    }
    if (dx > 0) {
      ent.x = obs.x - ent.w;
      ent.vx = 0;
    } else if (dx < 0) {
      ent.x = obs.x + obs.w;
      ent.vx = 0;
    }
  }
}

function moveEntityY(ent, dy) {
  const wasGround = ent.onGround;
  const prevBottom = ent.y + ent.h;
  ent.onGround = false;
  if (ent.role) ent.onPartner = false;
  ent.y += dy;
  resolveTileCollisionsY(ent, dy);

  const obstacles = getSolidObstacles(runtime.state.crates.includes(ent) ? ent : null);
  for (const obs of obstacles) {
    if (!aabbOverlap(ent, obs)) continue;
    if (dy >= 0) {
      ent.y = obs.y - ent.h;
      ent.vy = 0;
      ent.onGround = true;
    } else {
      ent.y = obs.y + obs.h;
      ent.vy = 0;
    }
  }

  // Injak bahu rekan (Tumpuan Bahu): boleh mendarat di atas kepala/bahu rekan untuk naik lebih tinggi.
  if (ent.role && dy >= 0 && runtime?.state?.players) {
    const other = ent.role === 'bara' ? runtime.state.players.tirta : runtime.state.players.bara;
    if (
      other &&
      !other.dead &&
      ent.x + ent.w > other.x + 3 &&
      ent.x < other.x + other.w - 3 &&
      prevBottom <= other.y + 12 &&
      ent.y + ent.h >= other.y
    ) {
      ent.y = other.y - ent.h;
      ent.vy = 0;
      ent.onGround = true;
      ent.onPartner = true;
      other.carryingPartner = true;
      if (!wasGround && dy > 2.2) {
        other.squishTimer = 0.14;
      }
    }
  }

  if (!wasGround && ent.onGround && dy > 2.2) {
    const poolInfo = ent.role ? getSafePoolInfo(runtime.state, ent) : null;
    if (poolInfo) {
      const splashCol = ent.role === 'bara' ? '#FF9B42' : '#68C7FF';
      spawnParticles(ent.x + ent.w / 2, ent.y + ent.h + 3, splashCol, 8, 95, 240);
    } else {
      spawnParticles(ent.x + ent.w / 2, ent.y + ent.h, '#D5C3A5', 5, 70, 200);
    }
    if (ent.role) runtime.audio.play('land');
  }
}

function killPlayer(player, hazardChar) {
  const st = runtime.state;
  if (st.deadTimer > 0 || st.won) return;
  player.dead = true;
  st.deadTimer = 0.65;
  const color = hazardChar === 'L' ? '#F05D23' : hazardChar === 'W' ? '#3699E0' : '#6FA83C';
  spawnParticles(player.x + player.w / 2, player.y + player.h / 2, color, 20, 190, 380);
  runtime.audio.play('die');
  sendRoleHaptic(player.role, 'death');
}

function updateHudDom() {
  if (!runtime || !runtime.state) return;
  const st = runtime.state;
  const { els } = runtime;
  const baraName = runtime.playerByRole.bara ? runtime.playerByRole.bara.name : 'Bara';
  const tirtaName = runtime.playerByRole.tirta ? runtime.playerByRole.tirta.name : 'Tirta';

  const baraTotal = st.gems.filter((g) => g.role === 'bara').length;
  const baraGot = st.gems.filter((g) => g.role === 'bara' && g.collected).length;
  const tirtaTotal = st.gems.filter((g) => g.role === 'tirta').length;
  const tirtaGot = st.gems.filter((g) => g.role === 'tirta' && g.collected).length;

  els.level.textContent = `Level ${st.def.id}: ${st.def.name}`;
  els.timer.textContent = `${formatTime(st.elapsed)} / ${formatTime(st.def.parTime)}`;
  els.gemsBara.textContent = `Bara (${baraName}): ${baraGot}/${baraTotal}`;
  els.gemsTirta.textContent = `Tirta (${tirtaName}): ${tirtaGot}/${tirtaTotal}`;
}

function pushControllerStates(force = false) {
  if (!runtime || !runtime.state) return;
  const st = runtime.state;
  const baraTotal = st.gems.filter((g) => g.role === 'bara').length;
  const baraGot = st.gems.filter((g) => g.role === 'bara' && g.collected).length;
  const tirtaTotal = st.gems.filter((g) => g.role === 'tirta').length;
  const tirtaGot = st.gems.filter((g) => g.role === 'tirta' && g.collected).length;

  const baraNear = st.levers.some(
    (lev) => (!lev.onlyRole || lev.onlyRole === 'bara') && aabbOverlap(st.players.bara, lev)
  );
  const tirtaNear = st.levers.some(
    (lev) => (!lev.onlyRole || lev.onlyRole === 'tirta') && aabbOverlap(st.players.tirta, lev)
  );

  const sig = `${st.def.id}:${baraGot}/${baraTotal}:${tirtaGot}/${tirtaTotal}:${baraNear ? 1 : 0}:${tirtaNear ? 1 : 0}`;
  if (!force && sig === runtime.lastTelemetrySig) return;
  runtime.lastTelemetrySig = sig;

  const states = {};
  if (runtime.playerByRole.bara) {
    states[runtime.playerByRole.bara.id] = {
      role: 'bara',
      levelId: st.def.id,
      levelName: `Level ${st.def.id}: ${st.def.name}`,
      gemsGot: baraGot,
      gemsTotal: baraTotal,
      nearLever: baraNear
    };
  }
  if (runtime.playerByRole.tirta) {
    states[runtime.playerByRole.tirta.id] = {
      role: 'tirta',
      levelId: st.def.id,
      levelName: `Level ${st.def.id}: ${st.def.name}`,
      gemsGot: tirtaGot,
      gemsTotal: tirtaTotal,
      nearLever: tirtaNear
    };
  }
  runtime.ctx.net.sendState(states);
}

function restartCurrentLevel() {
  if (!runtime) return;
  runtime.audio.play('click');
  runtime.state = buildLevelState(runtime.levelIdx);
  updateHudDom();
  pushControllerStates(true);
}

function finishLevel() {
  if (!runtime || runtime.finished) return;
  runtime.finished = true;
  const st = runtime.state;
  const def = st.def;

  const baraTotal = st.gems.filter((g) => g.role === 'bara').length;
  const baraGot = st.gems.filter((g) => g.role === 'bara' && g.collected).length;
  const tirtaTotal = st.gems.filter((g) => g.role === 'tirta').length;
  const tirtaGot = st.gems.filter((g) => g.role === 'tirta' && g.collected).length;

  const allGems = baraGot === baraTotal && tirtaGot === tirtaTotal;
  const underPar = st.elapsed <= def.parTime;
  const stars = 1 + (allGems ? 1 : 0) + (underPar ? 1 : 0);
  const coopPoints = stars * POINTS_PER_STAR;

  const baraPlayer = runtime.playerByRole.bara;
  const tirtaPlayer = runtime.playerByRole.tirta;
  const ranking = [];
  const points = {};
  const rows = [];

  if (baraPlayer) {
    ranking.push(baraPlayer.id);
    points[baraPlayer.id] = coopPoints;
    rows.push({
      id: baraPlayer.id,
      name: baraPlayer.name,
      color: baraPlayer.color,
      detail: `Bara (${baraGot}/${baraTotal} permata, ${formatTime(st.elapsed)})`
    });
  }
  if (tirtaPlayer) {
    ranking.push(tirtaPlayer.id);
    points[tirtaPlayer.id] = coopPoints;
    rows.push({
      id: tirtaPlayer.id,
      name: tirtaPlayer.name,
      color: tirtaPlayer.color,
      detail: `Tirta (${tirtaGot}/${tirtaTotal} permata, ${formatTime(st.elapsed)})`
    });
  }

  runtime.audio.destroy();
  runtime.ctx.finish({
    ranking,
    points,
    summary: {
      isCoop: true,
      isDraw: false,
      levelId: def.id,
      levelName: def.name,
      stars,
      elapsedSec: Number(st.elapsed.toFixed(1)),
      parTime: def.parTime,
      baraGems: `${baraGot}/${baraTotal}`,
      tirtaGems: `${tirtaGot}/${tirtaTotal}`,
      winnerName: `Bara & Tirta (${stars}/3 Bintang)`,
      rows
    }
  });
}

function stepSimulation(dt) {
  const st = runtime.state;
  if (!st) return;

  for (let i = st.particles.length - 1; i >= 0; i -= 1) {
    const pt = st.particles[i];
    pt.vy += pt.gravity * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) st.particles.splice(i, 1);
  }

  for (let i = st.pings.length - 1; i >= 0; i -= 1) {
    const pg = st.pings[i];
    pg.life -= dt;
    if (pg.life <= 0) st.pings.splice(i, 1);
  }

  for (let i = st.popups.length - 1; i >= 0; i -= 1) {
    const pop = st.popups[i];
    pop.y -= 28 * dt;
    pop.life -= dt;
    if (pop.life <= 0) st.popups.splice(i, 1);
  }

  if (st.introTimer > 0) {
    st.introTimer = Math.max(0, st.introTimer - dt);
  }

  if (st.fadeAlpha > 0 && st.deadTimer <= 0 && !st.won) {
    st.fadeAlpha = Math.max(0, st.fadeAlpha - dt * 2.8);
  }

  if (st.won) {
    st.winTimer -= dt;
    if (st.winTimer <= 0) {
      finishLevel();
    }
    return;
  }

  if (st.deadTimer > 0) {
    st.deadTimer -= dt;
    st.fadeAlpha = Math.min(1, (0.65 - st.deadTimer) * 2.2);
    if (st.deadTimer <= 0) {
      runtime.state = buildLevelState(st.levelIdx);
      pushControllerStates(true);
    }
    return;
  }

  st.elapsed += dt;

  // 1. Tombol injak (elemen khusus / berwaktu / pemberat kotak)
  st.buttons.forEach((b) => {
    const sources = b.onlyRole === 'bara'
      ? [st.players.bara]
      : b.onlyRole === 'tirta'
        ? [st.players.tirta]
        : [st.players.bara, st.players.tirta, ...st.crates];

    let stepped = false;
    for (const ent of sources) {
      if (aabbOverlap(ent, b)) {
        stepped = true;
        break;
      }
    }

    if (stepped && !b.pressed) {
      runtime.audio.play('click');
    }

    if (b.timerSec > 0) {
      if (stepped) {
        b.holdTimer = b.timerSec;
      } else if (b.holdTimer > 0) {
        const prevHalf = Math.ceil(b.holdTimer * 2);
        b.holdTimer = Math.max(0, b.holdTimer - dt);
        const curHalf = Math.ceil(b.holdTimer * 2);
        if (b.holdTimer > 0 && b.holdTimer <= 1.6 && curHalf !== prevHalf) {
          runtime.audio.play('tick');
        }
      }
      b.pressed = b.holdTimer > 0;
    } else {
      b.pressed = stepped;
    }
  });

  // 2. Tuas kuil (elemen khusus / berwaktu)
  const usedActionThisTick = { bara: false, tirta: false };
  st.levers.forEach((lev) => {
    if (lev.timerSec > 0 && lev.active) {
      const prevHalf = Math.ceil(lev.holdTimer * 2);
      lev.holdTimer = Math.max(0, lev.holdTimer - dt);
      const curHalf = Math.ceil(lev.holdTimer * 2);
      if (lev.holdTimer > 0 && lev.holdTimer <= 1.6 && curHalf !== prevHalf) {
        runtime.audio.play('tick');
      }
      if (lev.holdTimer <= 0) lev.active = false;
    }

    let near = false;
    [st.players.bara, st.players.tirta].forEach((pl) => {
      if (aabbOverlap(pl, lev)) {
        const roleMatch = !lev.onlyRole || lev.onlyRole === pl.role;
        if (roleMatch) near = true;
        const inp = getMergedInput(pl.role);
        if (inp.action && !pl.prevAction) {
          usedActionThisTick[pl.role] = true;
          if (!roleMatch) {
            runtime.audio.play('click');
            spawnPopup(lev.x + lev.w / 2, lev.y - 10, lev.onlyRole === 'bara' ? 'KHUSUS BARA' : 'KHUSUS TIRTA', '#FFD166');
          } else {
            lev.active = !lev.active;
            if (lev.active && lev.timerSec > 0) {
              lev.holdTimer = lev.timerSec;
            } else if (!lev.active) {
              lev.holdTimer = 0;
            }
            runtime.audio.play('click');
            spawnParticles(lev.x + lev.w / 2, lev.y + lev.h / 2, lev.color, 8, 90, 120);
          }
        }
      }
    });
    lev.nearPlayer = near;
  });

  // 3. Gerbang geser
  st.gates.forEach((g) => {
    const active = isTriggerSatisfied(g.triggers, g.mode);
    if (active && !g.wasOpen) runtime.audio.play('door');
    g.wasOpen = active;
    const target = active ? 1 : 0;
    const rate = 2.6 * dt;
    if (g.openRatio < target) g.openRatio = Math.min(1, g.openRatio + rate);
    else if (g.openRatio > target) g.openRatio = Math.max(0, g.openRatio - rate);

    const rect = getClosedGateRect(g);
    if (rect) {
      [st.players.bara, st.players.tirta].forEach((pl) => {
        if (aabbOverlap(pl, rect)) {
          const gateCenter = rect.x + rect.w / 2;
          const plCenter = pl.x + pl.w / 2;
          pl.x = plCenter < gateCenter ? rect.x - pl.w : rect.x + rect.w;
        }
      });
    }
  });

  // 4. Platform bergerak beserta penumpang di atasnya
  st.platforms.forEach((p) => {
    const active = isTriggerSatisfied(p.triggers, p.mode);
    const tx = active ? p.x2Px : p.x1Px;
    const ty = active ? p.y2Px : p.y1Px;
    const vx = tx - p.x;
    const vy = ty - p.y;
    const dist = Math.hypot(vx, vy);
    const step = p.speed * dt;
    const oldX = p.x;
    const oldY = p.y;

    if (dist <= step) {
      p.x = tx;
      p.y = ty;
    } else if (dist > 0) {
      p.x += (vx / dist) * step;
      p.y += (vy / dist) * step;
    }
    p.dx = p.x - oldX;
    p.dy = p.y - oldY;

    if (p.dx !== 0 || p.dy !== 0) {
      [st.players.bara, st.players.tirta, ...st.crates].forEach((ent) => {
        const riding =
          ent.onGround &&
          ent.x + ent.w > oldX + 2 &&
          ent.x < oldX + p.w - 2 &&
          Math.abs(ent.y + ent.h - oldY) <= 4;
        if (riding) {
          ent.x += p.dx;
          resolveTileCollisionsX(ent, p.dx);
          ent.y += p.dy;
          resolveTileCollisionsY(ent, p.dy);
        }
      });
    }
  });

  // 4B. Katrol timbangan berpasangan (berat pemain & kotak menentukan ketinggian A vs B)
  st.pulleys.forEach((p) => {
    p.soundCd = Math.max(0, p.soundCd - dt);
    const getWeightAndRiders = (plat) => {
      let weight = 0;
      const riders = [];
      [st.players.bara, st.players.tirta, ...st.crates].forEach((ent) => {
        const onDirect =
          ent.onGround &&
          !ent.onPartner &&
          ent.x + ent.w > plat.x + 2 &&
          ent.x < plat.x + plat.w - 2 &&
          Math.abs(ent.y + ent.h - plat.y) <= 5;
        if (onDirect) {
          riders.push(ent);
          weight += ent.heavy ? 2 : 1;
        }
      });
      ['bara', 'tirta'].forEach((r) => {
        const pl = st.players[r];
        const partner = r === 'bara' ? st.players.tirta : st.players.bara;
        if (pl.onPartner && riders.includes(partner) && !riders.includes(pl)) {
          riders.push(pl);
          weight += 1;
        }
      });
      return { weight, riders };
    };

    const resA = getWeightAndRiders(p.platA);
    const resB = getWeightAndRiders(p.platB);
    const prevA = p.platA.y;
    const prevB = p.platB.y;
    const travel = Math.max(1, p.yBotPx - p.yTopPx);

    if (resA.weight !== resB.weight) {
      const targetT = resA.weight > resB.weight ? 1 : 0;
      const stepT = (p.speed * dt) / travel;
      if (targetT > p.t) p.t = Math.min(1, p.t + stepT);
      else if (targetT < p.t) p.t = Math.max(0, p.t - stepT);
    }

    p.platA.y = p.yTopPx + (p.yBotPx - p.yTopPx) * p.t;
    p.platB.y = p.yBotPx + (p.yTopPx - p.yBotPx) * p.t;
    p.platA.dy = p.platA.y - prevA;
    p.platB.dy = p.platB.y - prevB;

    if (Math.abs(p.platA.dy) > 0.05) {
      p.wheelAngle += p.platA.dy * 0.05;
      if (p.soundCd <= 0) {
        runtime.audio.play('pulley');
        p.soundCd = 0.34;
      }
    }

    const carryVertical = (riders, dy) => {
      if (dy === 0) return;
      riders.forEach((ent) => {
        ent.y += dy;
        resolveTileCollisionsY(ent, dy);
      });
    };
    carryVertical(resA.riders, p.platA.dy);
    carryVertical(resB.riders, p.platB.dy);
  });

  // 5. Gravitasi kotak dorong
  st.crates.forEach((c) => {
    c.vy = Math.min(PHYSICS.MAX_FALL_SPEED, c.vy + PHYSICS.GRAVITY * dt);
    moveEntityY(c, c.vy * dt);
  });

  // 5B. Batu Berat (H): hanya bergeser bila didorong serentak oleh Bara & Tirta
  const inpBara = getMergedInput('bara');
  const inpTirta = getMergedInput('tirta');
  const dirCmdBara = (inpBara.right ? 1 : 0) - (inpBara.left ? 1 : 0);
  const dirCmdTirta = (inpTirta.right ? 1 : 0) - (inpTirta.left ? 1 : 0);

  st.crates.forEach((c) => {
    if (!c.heavy) return;
    c.shakeTimer = Math.max(0, c.shakeTimer - dt);
    c.needCoopHintTimer = Math.max(0, c.needCoopHintTimer - dt);

    const checkPushDir = (pl, moveDir) => {
      if (!pl.onGround || moveDir === 0) return 0;
      if (Math.abs(pl.y + pl.h - (c.y + c.h)) > 8) return 0;
      if (moveDir > 0 && pl.x + pl.w >= c.x - 32 && pl.x + pl.w <= c.x + 8) return 1;
      if (moveDir < 0 && pl.x <= c.x + c.w + 32 && pl.x >= c.x + c.w - 8) return -1;
      return 0;
    };

    const pushBara = checkPushDir(st.players.bara, dirCmdBara);
    const pushTirta = checkPushDir(st.players.tirta, dirCmdTirta);

    if (pushBara !== 0 && pushBara === pushTirta) {
      const step = pushBara * PHYSICS.HEAVY_BOX_PUSH_SPEED * dt;
      if (canCrateMoveX(c, step)) {
        c.x += step;
        if (Math.random() < 0.35) {
          spawnParticles(c.x + c.w / 2, c.y + c.h - 2, '#FFD166', 1, 60, 120);
        }
      }
    } else if (pushBara !== 0 || pushTirta !== 0) {
      c.shakeTimer = 0.12;
      c.needCoopHintTimer = 0.7;
    }
  });

  // 6. Gerakan & aturan elemen Bara dan Tirta (carrier bergerak dahulu bila ada Tumpuan Bahu)
  const wasOnPartner = {
    bara: Boolean(st.players.bara.onPartner),
    tirta: Boolean(st.players.tirta.onPartner)
  };
  const startPos = {
    bara: { x: st.players.bara.x, y: st.players.bara.y },
    tirta: { x: st.players.tirta.x, y: st.players.tirta.y }
  };
  const justJumped = { bara: false, tirta: false };
  st.players.bara.carryingPartner = false;
  st.players.tirta.carryingPartner = false;

  const moveOrder = wasOnPartner.bara ? ['tirta', 'bara'] : ['bara', 'tirta'];
  moveOrder.forEach((role) => {
    const pl = st.players[role];
    const partnerRole = role === 'bara' ? 'tirta' : 'bara';
    const partner = st.players[partnerRole];
    const inp = getMergedInput(role);

    if (pl.portalCooldown > 0) pl.portalCooldown = Math.max(0, pl.portalCooldown - dt);
    if (pl.squishTimer > 0) pl.squishTimer = Math.max(0, pl.squishTimer - dt);
    if (pl.pingCooldown > 0) pl.pingCooldown = Math.max(0, pl.pingCooldown - dt);

    const moveDir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    if (moveDir !== 0) pl.facing = moveDir;

    const accel = pl.onGround ? PHYSICS.GROUND_ACCEL : PHYSICS.AIR_ACCEL;
    const decel = pl.onGround ? PHYSICS.GROUND_DECEL : PHYSICS.AIR_DECEL;
    const targetVx = moveDir * PHYSICS.MOVE_SPEED;

    if (moveDir !== 0) {
      if (pl.vx < targetVx) pl.vx = Math.min(targetVx, pl.vx + accel * dt);
      else if (pl.vx > targetVx) pl.vx = Math.max(targetVx, pl.vx - accel * dt);
    } else {
      if (pl.vx > 0) pl.vx = Math.max(0, pl.vx - decel * dt);
      else if (pl.vx < 0) pl.vx = Math.min(0, pl.vx + decel * dt);
    }

    if (pl.onGround) pl.coyoteTimer = PHYSICS.COYOTE_TIME;
    else pl.coyoteTimer = Math.max(0, pl.coyoteTimer - dt);

    if (inp.jump && !pl.prevJump) pl.jumpBuffer = PHYSICS.JUMP_BUFFER;
    else pl.jumpBuffer = Math.max(0, pl.jumpBuffer - dt);

    if (pl.onGround || pl.vy >= 0) pl.springLaunched = false;

    if (pl.jumpBuffer > 0 && pl.coyoteTimer > 0) {
      pl.vy = PHYSICS.JUMP_VELOCITY;
      pl.onGround = false;
      pl.springLaunched = false;
      pl.coyoteTimer = 0;
      pl.jumpBuffer = 0;
      justJumped[role] = true;
      runtime.audio.play('jump');
      sendRoleHaptic(role, 'jump');
      if (pl.inSafePool) {
        const splashCol = role === 'bara' ? '#FF9B42' : '#68C7FF';
        spawnParticles(pl.x + pl.w / 2, pl.y + pl.h + 3, splashCol, 7, 100, 220);
      } else {
        spawnParticles(pl.x + pl.w / 2, pl.y + pl.h, '#E8D9BC', 5, 80, 180);
      }
    }

    if (!inp.jump && pl.prevJump && !pl.springLaunched && pl.vy < -180) {
      pl.vy *= PHYSICS.JUMP_CUT_MULT;
    }

    if (inp.action && !pl.prevAction && !usedActionThisTick[role] && pl.pingCooldown <= 0) {
      pl.pingCooldown = 1.2;
      st.pings.push({
        x: pl.x + pl.w / 2,
        y: pl.y + pl.h / 2,
        color: role === 'bara' ? '#FF8042' : '#57B8FF',
        text: 'SINI!',
        life: 1.0,
        maxLife: 1.0
      });
      runtime.audio.play('ping');
      sendRoleHaptic(partnerRole, 'gem');
    }

    pl.vy = Math.min(PHYSICS.MAX_FALL_SPEED, pl.vy + PHYSICS.GRAVITY * dt);

    moveEntityX(pl, pl.vx * dt, true);
    if (wasOnPartner[partnerRole] && !justJumped[role] && !partner.dead) {
      const actualDx = pl.x - startPos[role].x;
      if (actualDx !== 0) {
        moveEntityX(partner, actualDx, true);
      }
    }
    moveEntityY(pl, pl.vy * dt);

    if (wasOnPartner[partnerRole] && justJumped[role] && !justJumped[partnerRole] && !partner.dead) {
      partner.vy = PHYSICS.COOP_BOOST_VELOCITY;
      partner.onGround = false;
      partner.onPartner = false;
      partner.springLaunched = true;
      partner.coyoteTimer = 0;
      pl.squishTimer = 0.14;
      runtime.audio.play('boost');
      sendRoleHaptic('both', 'gem');
      spawnParticles(partner.x + partner.w / 2, partner.y + partner.h, '#FFD166', 12, 160, 140);
      spawnPopup(partner.x + partner.w / 2, partner.y - 14, 'BOOST!', '#FFD166');
    }

    st.springs.forEach((sp) => {
      sp.bounceAnim = Math.max(0, sp.bounceAnim - dt * 4);
      if (aabbOverlap(pl, sp) && pl.vy >= -50) {
        pl.vy = PHYSICS.SPRING_VELOCITY;
        pl.onGround = false;
        pl.springLaunched = true;
        pl.coyoteTimer = 0;
        sp.bounceAnim = 1;
        runtime.audio.play('jump');
        sendRoleHaptic(role, 'jump');
        spawnParticles(sp.x + sp.w / 2, sp.y, '#F6ECD6', 9, 130, 80);
      }
    });

    if (pl.portalCooldown <= 0 && st.portals.length >= 2) {
      const cx = pl.x + pl.w / 2;
      const cy = pl.y + pl.h / 2;
      for (const pt of st.portals) {
        if (Math.hypot(cx - pt.x, cy - pt.y) < 22) {
          const target = st.portals.find((other) => other.id !== pt.id);
          if (target) {
            pl.x = target.x - pl.w / 2;
            pl.y = target.y - pl.h / 2;
            pl.vx = 0;
            pl.vy = 0;
            pl.portalCooldown = 0.65;
            runtime.audio.play('door');
            spawnParticles(target.x, target.y, '#F0A52B', 12, 140, 60);
            break;
          }
        }
      }
    }

    const T = PHYSICS.TILE;
    const hx1 = Math.floor((pl.x + 5) / T);
    const hx2 = Math.floor((pl.x + pl.w - 5) / T);
    const hy1 = Math.floor((pl.y + 6) / T);
    const hy2 = Math.floor((pl.y + pl.h - 2) / T);
    for (let r = hy1; r <= hy2; r += 1) {
      if (pl.y + pl.h < (r + 1) * T - 6) continue;
      for (let c = hx1; c <= hx2; c += 1) {
        if (r < 0 || r >= PHYSICS.ROWS || c < 0 || c >= PHYSICS.COLS) continue;
        const tile = st.tiles[r][c];
        if (tile === 'G') killPlayer(pl, 'G');
        else if (tile === 'L' && role === 'tirta') killPlayer(pl, 'L');
        else if (tile === 'W' && role === 'bara') killPlayer(pl, 'W');
      }
    }

    const poolInfo = pl.onGround ? getSafePoolInfo(st, pl) : null;
    if (poolInfo) {
      pl.lastPoolRect = {
        floorY: poolInfo.floorY,
        poolLeftX: poolInfo.poolLeftX,
        poolRightX: poolInfo.poolRightX
      };
    }
    const wasInPool = pl.inSafePool;
    pl.inSafePool = Boolean(poolInfo && poolInfo.edgeFactor > 0.15);
    const targetWade = poolInfo ? poolInfo.targetDepth : 0;
    const rate = !pl.onGround ? 42 : targetWade > pl.wadeDepth ? 22 : 28;
    if (Math.abs(targetWade - pl.wadeDepth) <= 0.25) {
      pl.wadeDepth = targetWade;
    } else {
      pl.wadeDepth += (targetWade - pl.wadeDepth) * Math.min(1, rate * dt);
    }

    if (pl.wadeSplashCd > 0) pl.wadeSplashCd = Math.max(0, pl.wadeSplashCd - dt);
    const liquidCol = role === 'bara' ? '#FF9B42' : '#68C7FF';
    if (!wasInPool && pl.inSafePool) {
      spawnParticles(pl.x + pl.w / 2, pl.y + pl.h + 3, liquidCol, 7, 85, 220);
      pl.wadeSplashCd = 0.16;
    } else if (pl.inSafePool && Math.abs(pl.vx) > 35 && pl.wadeSplashCd <= 0) {
      spawnParticles(pl.x + pl.w / 2, pl.y + pl.h + 4, liquidCol, 2, 55, 200);
      pl.wadeSplashCd = 0.16;
    }

    st.gems.forEach((gem) => {
      if (gem.collected || gem.role !== role) return;
      const gx = pl.x + pl.w / 2;
      const gy = pl.y + pl.h / 2;
      if (Math.hypot(gx - gem.x, gy - gem.y) < 24) {
        gem.collected = true;
        runtime.audio.play('gem');
        sendRoleHaptic(role, 'gem');
        spawnParticles(gem.x, gem.y, role === 'bara' ? '#FF8042' : '#57B8FF', 10, 120, 120);
      }
    });

    const door = st.doors[role];
    pl.atDoor = Boolean(door && aabbOverlap(pl, door));
    pl.animPhase += dt * (Math.abs(pl.vx) > 20 ? 12 : 4);
    pl.prevJump = inp.jump;
    pl.prevAction = inp.action;
  });

  // 7. Kemenangan kooperatif saat keduanya di pintu elemen masing-masing
  if (st.players.bara.atDoor && st.players.tirta.atDoor) {
    st.won = true;
    st.winTimer = 1.05;
    runtime.audio.play('win');
    sendRoleHaptic('both', 'win');
    ['#E85D2E', '#2E88C7', '#F2B134', '#6DA34D'].forEach((col) => {
      spawnParticles(st.doors.bara.x + 17, st.doors.bara.y, col, 9, 220, 280);
      spawnParticles(st.doors.tirta.x + 17, st.doors.tirta.y, col, 9, 220, 280);
    });
  }

  updateHudDom();
  pushControllerStates(false);
}

// Rendering 2D kuil kuno cerah kartun (non-neon)
function drawShapeBadge(ctx, cx, cy, shape, size, fill, stroke) {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (shape === 'circle') {
    ctx.arc(cx, cy, size, 0, Math.PI * 2);
  } else if (shape === 'triangle') {
    ctx.moveTo(cx, cy - size);
    ctx.lineTo(cx + size, cy + size * 0.85);
    ctx.lineTo(cx - size, cy + size * 0.85);
    ctx.closePath();
  } else if (shape === 'diamond') {
    ctx.moveTo(cx, cy - size);
    ctx.lineTo(cx + size, cy);
    ctx.lineTo(cx, cy + size);
    ctx.lineTo(cx - size, cy);
    ctx.closePath();
  } else {
    ctx.rect(cx - size * 0.8, cy - size * 0.8, size * 1.6, size * 1.6);
  }
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawTempleBackground(ctx, st, animTime, reducedMotion) {
  const W = PHYSICS.WIDTH;
  const H = PHYSICS.HEIGHT;
  const chapter = st.def?.chapter || 1;
  const bgThemes = {
    1: { top: '#3D2E23', mid: '#2C2119', bot: '#201812', pillar: '#251B14', cap: '#31241B' },
    2: { top: '#3E3320', mid: '#2D2417', bot: '#1F1910', pillar: '#261E13', cap: '#382C1D' },
    3: { top: '#2E342D', mid: '#222822', bot: '#181D18', pillar: '#1C221D', cap: '#2C362D' },
    4: { top: '#342938', mid: '#261E29', bot: '#1B151D', pillar: '#1F1822', cap: '#302436' },
    5: { top: '#47281F', mid: '#321C16', bot: '#21130F', pillar: '#281511', cap: '#3D211A' }
  };
  const pal = bgThemes[chapter] || bgThemes[1];
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, pal.top);
  grad.addColorStop(0.55, pal.mid);
  grad.addColorStop(1, pal.bot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  const camOffset = reducedMotion
    ? 0
    : ((st.players.bara.x + st.players.tirta.x) * 0.5 - W * 0.5) * 0.04;

  ctx.save();
  for (let i = 0; i < 5; i += 1) {
    const px = i * 230 - camOffset * 0.4 + 40;
    ctx.fillStyle = 'rgba(246, 224, 178, 0.04)';
    ctx.beginPath();
    ctx.moveTo(px + 20, 0);
    ctx.lineTo(px + 95, 0);
    ctx.lineTo(px + 170, H);
    ctx.lineTo(px - 20, H);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.pillar;
    ctx.fillRect(px, 30, 48, H - 60);
    ctx.fillStyle = pal.cap;
    ctx.fillRect(px - 6, 30, 60, 18);
    ctx.fillRect(px - 6, H - 56, 60, 18);
  }

  for (let i = 0; i < 4; i += 1) {
    const tx = i * 260 - camOffset * 0.8 + 110;
    ctx.fillStyle = '#4A3628';
    ctx.fillRect(tx - 4, 138, 8, 22);
    ctx.fillStyle = '#7C583B';
    ctx.fillRect(tx - 7, 134, 14, 6);

    const flicker = reducedMotion ? 0 : Math.sin(animTime * 9 + i * 2.1) * 1.8;
    ctx.fillStyle = 'rgba(238, 159, 36, 0.16)';
    ctx.beginPath();
    ctx.arc(tx, 124, 24 + flicker, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#E86A28';
    ctx.beginPath();
    ctx.moveTo(tx - 7, 134);
    ctx.quadraticCurveTo(tx + flicker, 110, tx + 7, 134);
    ctx.fill();

    ctx.fillStyle = '#F7C95C';
    ctx.beginPath();
    ctx.arc(tx, 128, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawStoneTile(ctx, st, c, r) {
  const T = PHYSICS.TILE;
  const x = c * T;
  const y = r * T;

  ctx.fillStyle = '#624C3C';
  ctx.fillRect(x, y, T, T);
  ctx.fillStyle = '#523E30';
  ctx.fillRect(x + 2, y + 2, T - 4, T - 4);

  ctx.strokeStyle = '#3B2C22';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, T - 2, T - 2);
  if ((c + r) % 2 === 0) {
    ctx.beginPath();
    ctx.moveTo(x + T / 2, y + 2);
    ctx.lineTo(x + T / 2, y + T / 2);
    ctx.moveTo(x + 2, y + T / 2);
    ctx.lineTo(x + T - 2, y + T / 2);
    ctx.stroke();
  }

  const above = r > 0 ? st.tiles[r - 1][c] : '#';
  if (above === '.') {
    ctx.fillStyle = '#5E8E43';
    ctx.fillRect(x, y, T, 7);
    ctx.fillStyle = '#75A856';
    ctx.fillRect(x + 4, y + 1, T - 8, 3);
    if ((c * 7 + r) % 3 === 0) {
      ctx.fillStyle = '#5E8E43';
      ctx.beginPath();
      ctx.arc(x + 10, y + 8, 4, 0, Math.PI);
      ctx.arc(x + 27, y + 8, 5, 0, Math.PI);
      ctx.fill();
    }
  }

  const below = r < PHYSICS.ROWS - 1 ? st.tiles[r + 1][c] : '#';
  if (below === '.' && (c * 5 + r) % 4 === 0) {
    ctx.strokeStyle = '#4B6B38';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 14, y + T);
    ctx.quadraticCurveTo(x + 18, y + T + 8, x + 12, y + T + 14);
    ctx.stroke();
  }
}

function getHazardPoolMetrics(st, c, r, kind) {
  const T = PHYSICS.TILE;
  const sameLeft = c > 0 && st.tiles[r][c - 1] === kind;
  const sameRight = c < PHYSICS.COLS - 1 && st.tiles[r][c + 1] === kind;
  const leftPad = sameLeft ? 0 : 4;
  const rightPad = sameRight ? 0 : 4;
  return {
    T,
    sameLeft,
    sameRight,
    x: c * T + leftPad,
    w: T - leftPad - rightPad,
    floorY: (r + 1) * T,
    depth: 22
  };
}

function getHazardPalette(kind) {
  if (kind === 'L') {
    return { top: '#F06A24', deep: '#B83010', crest: '#FFC266', spec: '#FFE59E' };
  }
  if (kind === 'W') {
    return { top: '#3196DB', deep: '#175E99', crest: '#77C7FF', spec: '#D9F2FF' };
  }
  return { top: '#78AD3B', deep: '#466E22', crest: '#A5D962', spec: '#DBFFAA' };
}

function drawHazardPoolBack(ctx, st, c, r, kind, animTime) {
  const { T, sameLeft, sameRight, x, w, floorY, depth } = getHazardPoolMetrics(st, c, r, kind);
  const palette = getHazardPalette(kind);

  ctx.fillStyle = '#241B15';
  ctx.fillRect(x, floorY, w, depth + 2);
  ctx.fillStyle = palette.deep;
  ctx.fillRect(x, floorY + 2, w, depth - 2);

  ctx.fillStyle = palette.top;
  ctx.beginPath();
  ctx.moveTo(x, floorY + depth - 1);
  for (let i = 0; i <= 4; i += 1) {
    const wx = x + (i * w) / 4;
    const wave = Math.sin(animTime * 4 + (c + i * 0.25) * 2.2) * 1.5;
    ctx.lineTo(wx, floorY + 3 + wave);
  }
  ctx.lineTo(x + w, floorY + depth - 1);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#4B3A2E';
  if (!sameLeft) ctx.fillRect(c * T, floorY, 4, depth + 2);
  if (!sameRight) ctx.fillRect((c + 1) * T - 4, floorY, 4, depth + 2);
}

function drawHazardPoolFront(ctx, st, c, r, kind, animTime) {
  const { T, sameLeft, sameRight, x, w, floorY, depth } = getHazardPoolMetrics(st, c, r, kind);
  const palette = getHazardPalette(kind);

  ctx.save();
  ctx.globalAlpha = kind === 'L' ? 0.72 : kind === 'W' ? 0.62 : 0.78;
  ctx.fillStyle = palette.top;
  ctx.beginPath();
  ctx.moveTo(x, floorY + depth - 1);
  for (let i = 0; i <= 4; i += 1) {
    const wx = x + (i * w) / 4;
    const wave = Math.sin(animTime * 4 + (c + i * 0.25) * 2.2) * 1.5;
    ctx.lineTo(wx, floorY + 3 + wave);
  }
  ctx.lineTo(x + w, floorY + depth - 1);
  ctx.closePath();
  ctx.fill();

  ctx.globalAlpha = 1;
  ctx.strokeStyle = palette.crest;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let i = 0; i <= 4; i += 1) {
    const wx = x + (i * w) / 4;
    const wave = Math.sin(animTime * 4 + (c + i * 0.25) * 2.2) * 1.5;
    if (i === 0) ctx.moveTo(wx, floorY + 3 + wave);
    else ctx.lineTo(wx, floorY + 3 + wave);
  }
  ctx.stroke();

  ctx.fillStyle = '#4B3A2E';
  if (!sameLeft) ctx.fillRect(c * T, floorY, 4, depth + 2);
  if (!sameRight) ctx.fillRect((c + 1) * T - 4, floorY, 4, depth + 2);

  const bx = x + ((c * 19) % Math.max(8, w - 10)) + 5;
  const by = floorY + 11 + Math.sin(animTime * 3 + c) * 2;
  ctx.fillStyle = palette.spec;
  ctx.beginPath();
  ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDoor(ctx, door, role, partnerAtOtherDoor) {
  if (!door) return;
  const isBara = role === 'bara';
  ctx.save();
  ctx.fillStyle = '#4A3A2E';
  ctx.strokeStyle = '#2A1F18';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(door.x - 3, door.y - 4, door.w + 6, door.h + 4, [14, 14, 2, 2]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = isBara ? '#B83412' : '#155C96';
  ctx.beginPath();
  ctx.roundRect(door.x + 3, door.y + 3, door.w - 6, door.h - 3, [10, 10, 0, 0]);
  ctx.fill();

  const cx = door.x + door.w / 2;
  const cy = door.y + door.h * 0.56;
  ctx.fillStyle = isBara ? '#FFBA5C' : '#9ED9FF';
  ctx.beginPath();
  if (isBara) {
    ctx.moveTo(cx, cy - 11);
    ctx.quadraticCurveTo(cx + 8, cy, cx + 6, cy + 8);
    ctx.quadraticCurveTo(cx, cy + 12, cx - 6, cy + 8);
    ctx.quadraticCurveTo(cx - 8, cy, cx, cy - 11);
  } else {
    ctx.moveTo(cx, cy - 11);
    ctx.quadraticCurveTo(cx + 8, cy + 2, cx, cy + 10);
    ctx.quadraticCurveTo(cx - 8, cy + 2, cx, cy - 11);
  }
  ctx.fill();

  if (partnerAtOtherDoor) {
    ctx.fillStyle = 'rgba(24, 17, 13, 0.88)';
    ctx.beginPath();
    ctx.roundRect(cx - 44, door.y - 26, 88, 17, 5);
    ctx.fill();
    ctx.fillStyle = '#FFD166';
    ctx.font = '700 9.5px "Nunito", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TUNGGU REKAN', cx, door.y - 14);
  }
  ctx.restore();
}

function drawGem(ctx, gem, animTime) {
  if (gem.collected) return;
  const bob = Math.sin(animTime * 3.5 + gem.phase) * 3;
  const spinScale = 0.65 + 0.35 * Math.abs(Math.cos(animTime * 2.4 + gem.phase));
  const isBara = gem.role === 'bara';
  ctx.save();
  ctx.translate(gem.x, gem.y + bob);
  ctx.scale(spinScale, 1);

  ctx.fillStyle = isBara ? '#E84D22' : '#268AD9';
  ctx.strokeStyle = isBara ? '#FFE0B5' : '#D9F1FF';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(9, 0);
  ctx.lineTo(0, 11);
  ctx.lineTo(-9, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(4, -1);
  ctx.lineTo(0, 1);
  ctx.lineTo(-4, -1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMechanisms(ctx, st, animTime) {
  const triggerById = new Map();
  st.buttons.forEach((b) => triggerById.set(b.id, { x: b.x + b.w / 2, y: b.y + 4, active: b.pressed, color: b.color }));
  st.levers.forEach((l) => triggerById.set(l.id, { x: l.x + l.w / 2, y: l.y + l.h / 2, active: l.active, color: l.color }));

  // Garis penghubung halus saat pemicu aktif agar pasangan mudah melihat efek tombol/tuas
  const drawConduits = (triggers, tx, ty) => {
    (triggers || []).forEach((tid) => {
      const src = triggerById.get(tid);
      if (!src || !src.active) return;
      ctx.save();
      ctx.strokeStyle = src.color;
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(src.x, src.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.restore();
    });
  };
  st.gates.forEach((g) => drawConduits(g.triggers, g.x + g.w / 2, g.baseY + g.fullH * 0.5));
  st.platforms.forEach((p) => drawConduits(p.triggers, p.x + p.w / 2, p.y + p.h / 2));

  // Katrol timbangan berpasangan
  st.pulleys.forEach((p) => {
    const cxA = p.platA.x + p.platA.w / 2;
    const cxB = p.platB.x + p.platB.w / 2;
    const ropeY = p.ropeTopY;

    ctx.save();
    ctx.strokeStyle = '#B89E7A';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cxA, p.platA.y);
    ctx.lineTo(cxA, ropeY);
    ctx.lineTo(cxB, ropeY);
    ctx.lineTo(cxB, p.platB.y);
    ctx.stroke();

    [cxA, cxB].forEach((wx) => {
      ctx.save();
      ctx.translate(wx, ropeY);
      ctx.rotate(p.wheelAngle);
      ctx.fillStyle = '#5B483A';
      ctx.strokeStyle = '#241C17';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.lineTo(7, 0);
      ctx.moveTo(0, -7);
      ctx.lineTo(0, 7);
      ctx.stroke();
      ctx.restore();
    });

    [p.platA, p.platB].forEach((plat, idx) => {
      ctx.fillStyle = '#5B483A';
      ctx.strokeStyle = '#261C15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(plat.x, plat.y, plat.w, plat.h, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = p.color;
      ctx.fillRect(plat.x + 8, plat.y + 4, plat.w - 16, 6);
      ctx.fillStyle = '#FFF8E8';
      ctx.font = '700 9.5px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(idx === 0 ? 'A' : 'B', plat.x + plat.w / 2, plat.y + plat.h - 3);
    });
    ctx.restore();
  });

  st.buttons.forEach((b) => {
    const pressOffset = b.pressed ? 5 : 0;
    ctx.fillStyle = b.onlyRole === 'bara' ? '#8C270B' : b.onlyRole === 'tirta' ? '#0F4C81' : '#4B3C30';
    ctx.fillRect(b.x - 2, b.y + 6, b.w + 4, 6);
    const fillCol = b.onlyRole === 'bara' ? '#E85D2E' : b.onlyRole === 'tirta' ? '#2B8FD9' : b.color;
    ctx.fillStyle = fillCol;
    ctx.fillRect(b.x, b.y + pressOffset, b.w, b.h - pressOffset);
    drawShapeBadge(ctx, b.x + b.w / 2, b.y + pressOffset + 3, b.shape, 4.5, '#F6ECD6', '#241C17');

    if (b.onlyRole) {
      ctx.fillStyle = b.onlyRole === 'bara' ? '#FFCA7A' : '#A8E2FF';
      ctx.font = '700 9px "Nunito", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.onlyRole === 'bara' ? 'API' : 'AIR', b.x + b.w / 2, b.y - 4);
    }
    if (b.timerSec > 0 && b.holdTimer > 0) {
      const ratio = Math.max(0, Math.min(1, b.holdTimer / b.timerSec));
      ctx.fillStyle = 'rgba(24, 17, 13, 0.85)';
      ctx.fillRect(b.x, b.y - 11, b.w, 4);
      ctx.fillStyle = '#FFD166';
      ctx.fillRect(b.x, b.y - 11, b.w * ratio, 4);
    }
  });

  st.levers.forEach((l) => {
    const cx = l.x + l.w / 2;
    const baseY = l.y + l.h;
    const angle = l.active ? 0.55 : -0.55;
    const rodColor = l.onlyRole === 'bara' ? '#FF9854' : l.onlyRole === 'tirta' ? '#6CC6FF' : '#D5C3A5';

    ctx.fillStyle = l.onlyRole === 'bara' ? '#8C270B' : l.onlyRole === 'tirta' ? '#0F4C81' : '#4E3D31';
    ctx.fillRect(cx - 12, baseY - 8, 24, 8);

    ctx.save();
    ctx.translate(cx, baseY - 6);
    ctx.rotate(angle);
    ctx.strokeStyle = rodColor;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -24);
    ctx.stroke();
    drawShapeBadge(ctx, 0, -26, l.shape, 7, l.color, '#F6ECD6');
    ctx.restore();

    if (l.onlyRole) {
      ctx.fillStyle = l.onlyRole === 'bara' ? '#FFCA7A' : '#A8E2FF';
      ctx.font = '700 9px "Nunito", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(l.onlyRole === 'bara' ? 'BARA' : 'TIRTA', cx, l.y + 4);
    }
    if (l.timerSec > 0 && l.active && l.holdTimer > 0) {
      const ratio = Math.max(0, Math.min(1, l.holdTimer / l.timerSec));
      ctx.fillStyle = 'rgba(24, 17, 13, 0.85)';
      ctx.fillRect(cx - 15, l.y - 6, 30, 4);
      ctx.fillStyle = '#FFD166';
      ctx.fillRect(cx - 15, l.y - 6, 30 * ratio, 4);
    }

    if (l.nearPlayer) {
      ctx.fillStyle = 'rgba(24, 17, 13, 0.85)';
      ctx.fillRect(cx - 22, l.y - 24, 44, 18);
      ctx.fillStyle = '#F7D47A';
      ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('AKSI', cx, l.y - 11);
    }
  });

  const countActiveTriggers = (triggers) => {
    let activeCount = 0;
    (triggers || []).forEach((tid) => {
      if (triggerById.get(tid)?.active) activeCount += 1;
    });
    return activeCount;
  };

  st.gates.forEach((g) => {
    const rect = getClosedGateRect(g);
    ctx.fillStyle = '#2B2018';
    ctx.fillRect(g.x - 3, g.baseY - 4, g.w + 6, 6);
    if (!rect) return;

    ctx.fillStyle = '#4F3E33';
    ctx.strokeStyle = '#241C17';
    ctx.lineWidth = 2;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);

    drawShapeBadge(ctx, rect.x + rect.w / 2, rect.y + rect.h / 2, g.shape, 7, g.color, '#F6ECD6');

    if (g.mode === 'all' && Array.isArray(g.triggers) && g.triggers.length > 1) {
      const cnt = countActiveTriggers(g.triggers);
      ctx.fillStyle = 'rgba(24, 17, 13, 0.88)';
      ctx.fillRect(rect.x - 2, rect.y + 4, rect.w + 4, 14);
      ctx.fillStyle = cnt >= g.triggers.length ? '#7CE09B' : '#FFD166';
      ctx.font = '700 9.5px "Nunito", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${cnt}/${g.triggers.length}`, rect.x + rect.w / 2, rect.y + 14);
    }
  });

  st.platforms.forEach((p) => {
    ctx.fillStyle = '#5B483A';
    ctx.strokeStyle = '#261C15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(p.x, p.y, p.w, p.h, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = p.color;
    ctx.fillRect(p.x + 8, p.y + 4, p.w - 16, 6);
    drawShapeBadge(ctx, p.x + p.w / 2, p.y + p.h / 2 + 2, p.shape, 5.5, '#F6ECD6', p.color);

    if (p.mode === 'all' && Array.isArray(p.triggers) && p.triggers.length > 1) {
      const cnt = countActiveTriggers(p.triggers);
      ctx.fillStyle = 'rgba(24, 17, 13, 0.88)';
      ctx.fillRect(p.x + p.w - 28, p.y - 15, 28, 13);
      ctx.fillStyle = '#FFD166';
      ctx.font = '700 9px "Nunito", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${cnt}/${p.triggers.length}`, p.x + p.w - 14, p.y - 5);
    }
  });

  st.crates.forEach((c) => {
    const jitterX = c.shakeTimer > 0 ? Math.sin(animTime * 60) * 2.5 : 0;
    const cx = c.x + jitterX;
    if (c.heavy) {
      ctx.fillStyle = '#5E6870';
      ctx.strokeStyle = '#22282E';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(cx, c.y, c.w, c.h, 6);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#D49A3A';
      ctx.lineWidth = 3;
      ctx.strokeRect(cx + 4, c.y + 4, c.w - 8, c.h - 8);
      ctx.fillStyle = '#FFD166';
      ctx.font = '700 12px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('2P', cx + c.w / 2, c.y + c.h / 2 + 4);

      if (c.needCoopHintTimer > 0) {
        ctx.fillStyle = 'rgba(24, 17, 13, 0.9)';
        ctx.beginPath();
        ctx.roundRect(cx + c.w / 2 - 46, c.y - 22, 92, 16, 4);
        ctx.fill();
        ctx.fillStyle = '#FFD166';
        ctx.font = '700 9.5px "Nunito", sans-serif';
        ctx.fillText('DORONG BERDUA', cx + c.w / 2, c.y - 11);
      }
    } else {
      ctx.fillStyle = '#8F6B43';
      ctx.strokeStyle = '#3B2919';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(cx, c.y, c.w, c.h, 5);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#5C4228';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx + 6, c.y + 6, c.w - 12, c.h - 12);
      ctx.beginPath();
      ctx.moveTo(cx + 6, c.y + 6);
      ctx.lineTo(cx + c.w - 6, c.y + c.h - 6);
      ctx.stroke();
    }
  });

  st.springs.forEach((sp) => {
    const lift = sp.bounceAnim * 7;
    ctx.fillStyle = '#4B5B3B';
    ctx.fillRect(sp.x, sp.y + 6, sp.w, 8);
    ctx.fillStyle = '#D9B86C';
    ctx.fillRect(sp.x + 2, sp.y - lift, sp.w - 4, 6);
    ctx.strokeStyle = 'rgba(246, 236, 214, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sp.x + sp.w / 2, sp.y - 4 - lift);
    ctx.lineTo(sp.x + sp.w / 2, sp.y - 14 - lift);
    ctx.stroke();
  });

  st.portals.forEach((pt) => {
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(animTime * 2.2);
    ctx.strokeStyle = pt.id === '1' ? '#E38D2C' : '#3E92CC';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, pt.r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(246, 236, 214, 0.25)';
    ctx.beginPath();
    ctx.arc(0, 0, pt.r - 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

function drawCharacter(ctx, st, pl, animTime, playerName) {
  if (pl.dead) return;
  const isBara = pl.role === 'bara';
  const cx = pl.x + pl.w / 2;
  const wade = pl.wadeDepth || 0;
  const footY = pl.y + pl.h + wade;
  const speedRatio = Math.min(1, Math.abs(pl.vx) / PHYSICS.MOVE_SPEED);
  const bob = pl.atDoor
    ? Math.abs(Math.sin(animTime * 10)) * 5
    : pl.onGround
    ? Math.sin(pl.animPhase) * (wade > 2 ? 1.3 : 2.2) * speedRatio
    : 0;
  const baseStretchY = !pl.onGround ? (pl.vy < 0 ? 1.08 : 0.94) : 1;
  const stretchY = pl.squishTimer > 0 ? baseStretchY * 0.84 : baseStretchY;
  const stretchX = 2 - stretchY;

  const clipPool = wade > 0.5 ? (getSafePoolInfo(st, pl) || pl.lastPoolRect) : null;

  ctx.save();
  if (clipPool) {
    ctx.beginPath();
    ctx.rect(-100, -100, PHYSICS.WIDTH + 200, clipPool.floorY + 101);
    ctx.rect(
      clipPool.poolLeftX,
      clipPool.floorY,
      clipPool.poolRightX - clipPool.poolLeftX,
      21
    );
    ctx.clip();
  }

  ctx.translate(cx, footY);

  if (wade < 2) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(0, -bob);
  ctx.scale(pl.facing * stretchX, stretchY);

  const stride = pl.onGround ? Math.sin(pl.animPhase) * 5 * speedRatio : 3;
  ctx.fillStyle = isBara ? '#6E1E09' : '#0E3F66';
  ctx.beginPath();
  ctx.roundRect(-9 + stride, -8, 7, 8, 3);
  ctx.roundRect(2 - stride, -8, 7, 8, 3);
  ctx.fill();

  ctx.fillStyle = isBara ? '#DF4E22' : '#2482C7';
  ctx.strokeStyle = isBara ? '#7A2008' : '#0E426B';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-12, -30, 24, 24, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = isBara ? '#F7B44A' : '#8AD5FF';
  ctx.beginPath();
  if (isBara) {
    ctx.arc(0, -14, 4, 0, Math.PI * 2);
  } else {
    ctx.ellipse(0, -14, 6, 3, 0, 0, Math.PI * 2);
  }
  ctx.fill();

  const sway = Math.sin(animTime * 8 + (isBara ? 0 : 2)) * 2.5;
  if (isBara) {
    ctx.fillStyle = '#F59B23';
    ctx.beginPath();
    ctx.moveTo(-8, -29);
    ctx.quadraticCurveTo(-5, -39, -1 + sway * 0.4, -34);
    ctx.quadraticCurveTo(2 + sway, -43, 5, -33);
    ctx.quadraticCurveTo(9, -38, 8, -29);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#6CC6FF';
    ctx.beginPath();
    ctx.moveTo(-8, -29);
    ctx.quadraticCurveTo(-2, -39, 4 + sway, -37);
    ctx.quadraticCurveTo(10, -33, 8, -29);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#FFFDF7';
  if (pl.atDoor) {
    ctx.strokeStyle = '#1E1510';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, -21, 3, Math.PI, 0);
    ctx.arc(7, -21, 3, Math.PI, 0);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(1, -22, 3.2, 0, Math.PI * 2);
    ctx.arc(7.5, -22, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1E1510';
    ctx.beginPath();
    ctx.arc(2, -22, 1.5, 0, Math.PI * 2);
    ctx.arc(8.2, -22, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();

  if (playerName) {
    ctx.save();
    ctx.translate(cx, footY);
    ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#1E1510';
    ctx.fillText(playerName, 1, -43);
    ctx.fillStyle = '#F6ECD6';
    ctx.fillText(playerName, 0, -44);
    ctx.restore();
  }
}

function createHudDom(hudContainer) {
  hudContainer.innerHTML = `
    <div class="bt-hud-bar" aria-label="Status level BARA dan TIRTA">
      <div class="bt-hud-group">
        <span id="bt-hud-level" class="bt-hud-item">Level 1</span>
        <span id="bt-hud-timer" class="bt-hud-item">00:00 / 00:35</span>
        <span class="bt-hud-item">
          <span class="bt-gem-dot is-bara" aria-hidden="true"></span>
          <span id="bt-hud-bara">Bara: 0/0</span>
        </span>
        <span class="bt-hud-item">
          <span class="bt-gem-dot is-tirta" aria-hidden="true"></span>
          <span id="bt-hud-tirta">Tirta: 0/0</span>
        </span>
      </div>
      <div class="bt-hud-actions">
        <button type="button" id="bt-btn-restart" class="bt-hud-btn">Ulang Level (R)</button>
      </div>
    </div>
  `;

  return {
    level: hudContainer.querySelector('#bt-hud-level'),
    timer: hudContainer.querySelector('#bt-hud-timer'),
    gemsBara: hudContainer.querySelector('#bt-hud-bara'),
    gemsTirta: hudContainer.querySelector('#bt-hud-tirta'),
    btnRestart: hudContainer.querySelector('#bt-btn-restart')
  };
}

export default {
  id: 'bara-tirta',
  name: 'BARA & TIRTA',
  minPlayers: 2,
  maxPlayers: 2,
  accent: '#FF8552',
  controllerLayout: 'platformer',

  async init(ctx) {
    const levelIdx = Number.isInteger(ctx.config?.levelIndex) ? ctx.config.levelIndex : 0;
    const rolesCfg = ctx.config?.roles || {};
    const playerByRole = { bara: null, tirta: null };
    const roleByPlayerId = new Map();

    for (const p of ctx.players) {
      const assigned = rolesCfg[p.id];
      if (assigned === 'bara' && !playerByRole.bara) {
        playerByRole.bara = p;
        roleByPlayerId.set(p.id, 'bara');
      } else if (assigned === 'tirta' && !playerByRole.tirta) {
        playerByRole.tirta = p;
        roleByPlayerId.set(p.id, 'tirta');
      }
    }
    for (const p of ctx.players) {
      if (roleByPlayerId.has(p.id)) continue;
      if (!playerByRole.bara) {
        playerByRole.bara = p;
        roleByPlayerId.set(p.id, 'bara');
      } else if (!playerByRole.tirta) {
        playerByRole.tirta = p;
        roleByPlayerId.set(p.id, 'tirta');
      }
    }

    const els = createHudDom(ctx.hudContainer);
    const audio = new TempleAudio(ctx.audio);

    runtime = {
      ctx,
      g: ctx.canvas.getContext('2d'),
      els,
      audio,
      levelIdx,
      playerByRole,
      roleByPlayerId,
      phoneInputs: { bara: emptyInput(), tirta: emptyInput() },
      keyInputs: { bara: emptyInput(), tirta: emptyInput() },
      prevPhoneRestart: { bara: false, tirta: false },
      state: buildLevelState(levelIdx),
      paused: false,
      finished: false,
      animTime: 0,
      accumulator: 0,
      lastTelemetrySig: '',
      onKeyDown: null,
      onKeyUp: null,
      onBlur: null
    };

    els.btnRestart.addEventListener('click', restartCurrentLevel);

    runtime.onKeyDown = (e) => {
      if (!runtime || runtime.paused) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      if (e.code === 'KeyR') {
        e.preventDefault();
        restartCurrentLevel();
        return;
      }
      if (e.code === 'KeyA') runtime.keyInputs.bara.left = true;
      else if (e.code === 'KeyD') runtime.keyInputs.bara.right = true;
      else if (e.code === 'KeyW') runtime.keyInputs.bara.jump = true;
      else if (e.code === 'KeyE') runtime.keyInputs.bara.action = true;
      else if (e.code === 'ArrowLeft') runtime.keyInputs.tirta.left = true;
      else if (e.code === 'ArrowRight') runtime.keyInputs.tirta.right = true;
      else if (e.code === 'ArrowUp') runtime.keyInputs.tirta.jump = true;
      else if (e.code === 'ShiftRight' || e.code === 'Enter') runtime.keyInputs.tirta.action = true;
    };

    runtime.onKeyUp = (e) => {
      if (!runtime) return;
      if (e.code === 'KeyA') runtime.keyInputs.bara.left = false;
      else if (e.code === 'KeyD') runtime.keyInputs.bara.right = false;
      else if (e.code === 'KeyW') runtime.keyInputs.bara.jump = false;
      else if (e.code === 'KeyE') runtime.keyInputs.bara.action = false;
      else if (e.code === 'ArrowLeft') runtime.keyInputs.tirta.left = false;
      else if (e.code === 'ArrowRight') runtime.keyInputs.tirta.right = false;
      else if (e.code === 'ArrowUp') runtime.keyInputs.tirta.jump = false;
      else if (e.code === 'ShiftRight' || e.code === 'Enter') runtime.keyInputs.tirta.action = false;
    };

    runtime.onBlur = () => {
      if (!runtime) return;
      runtime.keyInputs.bara = emptyInput();
      runtime.keyInputs.tirta = emptyInput();
    };

    window.addEventListener('keydown', runtime.onKeyDown);
    window.addEventListener('keyup', runtime.onKeyUp);
    window.addEventListener('blur', runtime.onBlur);
  },

  start() {
    if (!runtime) return;
    runtime.audio.startBgm();
    updateHudDom();
    pushControllerStates(true);
  },

  onInput(playerId, input) {
    if (!runtime || !input) return;
    const role = runtime.roleByPlayerId.get(playerId);
    if (!role) return;

    runtime.phoneInputs[role] = {
      left: Boolean(input.left),
      right: Boolean(input.right),
      jump: Boolean(input.jump),
      action: Boolean(input.action)
    };

    const reqRestart = Boolean(input.restart);
    if (reqRestart && !runtime.prevPhoneRestart[role]) {
      restartCurrentLevel();
    }
    runtime.prevPhoneRestart[role] = reqRestart;
  },

  onPlayersSync(players) {
    if (!runtime) return;
    for (const role of ['bara', 'tirta']) {
      const p = runtime.playerByRole[role];
      if (!p) continue;
      const updated = players.find((item) => item && item.id === p.id);
      if (updated) p.name = updated.name;
    }
    updateHudDom();
  },

  pause() {
    if (!runtime || runtime.paused) return;
    runtime.paused = true;
    runtime.audio.pause();
    runtime.phoneInputs.bara = emptyInput();
    runtime.phoneInputs.tirta = emptyInput();
    runtime.keyInputs.bara = emptyInput();
    runtime.keyInputs.tirta = emptyInput();
  },

  resume() {
    if (!runtime || !runtime.paused) return;
    runtime.paused = false;
    runtime.audio.resume();
  },

  update(dt) {
    if (!runtime || runtime.paused || runtime.finished) return;
    runtime.animTime += dt;
    runtime.accumulator += dt;
    while (runtime.accumulator >= PHYSICS.FIXED_DT) {
      stepSimulation(PHYSICS.FIXED_DT);
      runtime.accumulator -= PHYSICS.FIXED_DT;
      if (!runtime || runtime.finished) break;
    }
  },

  render() {
    if (!runtime || !runtime.state) return;
    const { g, ctx, state, animTime, playerByRole } = runtime;
    const canvas = ctx.canvas;
    const host = canvas.parentElement;
    const cw = Math.max(320, host ? host.clientWidth : window.innerWidth);
    const ch = Math.max(240, host ? host.clientHeight : Math.max(300, window.innerHeight - 62));

    const tier = ctx.perf.getTier();
    const dpr = tier === 'low' ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(cw * dpr);
    const targetH = Math.round(ch * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#241C17';
    g.fillRect(0, 0, cw, ch);

    const hudTop = 64;
    const pad = 12;
    const scale = Math.min((cw - pad * 2) / PHYSICS.WIDTH, (ch - hudTop - pad) / PHYSICS.HEIGHT);
    const drawW = PHYSICS.WIDTH * scale;
    const drawH = PHYSICS.HEIGHT * scale;
    const ox = (cw - drawW) * 0.5;
    const oy = hudTop + Math.max(0, (ch - hudTop - pad - drawH) * 0.5);

    g.fillStyle = '#6B5340';
    g.fillRect(ox - 3, oy - 3, drawW + 6, drawH + 6);

    g.save();
    g.beginPath();
    g.rect(ox, oy, drawW, drawH);
    g.clip();
    g.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);

    const reducedMotion = ctx.perf.isReducedMotion();
    drawTempleBackground(g, state, animTime, reducedMotion);

    for (let r = 0; r < PHYSICS.ROWS; r += 1) {
      for (let c = 0; c < PHYSICS.COLS; c += 1) {
        if (state.tiles[r][c] === '#') drawStoneTile(g, state, c, r);
      }
    }

    for (let r = 0; r < PHYSICS.ROWS; r += 1) {
      for (let c = 0; c < PHYSICS.COLS; c += 1) {
        const chTile = state.tiles[r][c];
        if (chTile === 'L' || chTile === 'W' || chTile === 'G') {
          drawHazardPoolBack(g, state, c, r, chTile, animTime);
        }
      }
    }

    drawDoor(g, state.doors.bara, 'bara', state.players.tirta.atDoor && !state.players.bara.atDoor);
    drawDoor(g, state.doors.tirta, 'tirta', state.players.bara.atDoor && !state.players.tirta.atDoor);
    drawMechanisms(g, state, animTime);
    state.gems.forEach((gem) => drawGem(g, gem, animTime));
    drawCharacter(g, state, state.players.bara, animTime, playerByRole.bara?.name);
    drawCharacter(g, state, state.players.tirta, animTime, playerByRole.tirta?.name);

    for (let r = 0; r < PHYSICS.ROWS; r += 1) {
      for (let c = 0; c < PHYSICS.COLS; c += 1) {
        const chTile = state.tiles[r][c];
        if (chTile === 'L' || chTile === 'W' || chTile === 'G') {
          drawHazardPoolFront(g, state, c, r, chTile, animTime);
        }
      }
    }

    state.particles.forEach((pt) => {
      g.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      g.fillStyle = pt.color;
      g.beginPath();
      g.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      g.fill();
    });
    g.globalAlpha = 1;

    state.pings.forEach((pg) => {
      const progress = 1 - Math.max(0, pg.life / pg.maxLife);
      g.save();
      g.globalAlpha = Math.max(0, pg.life / pg.maxLife);
      g.strokeStyle = pg.color;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(pg.x, pg.y, 12 + progress * 34, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = 'rgba(24, 17, 13, 0.85)';
      g.beginPath();
      g.roundRect(pg.x - 22, pg.y - 42 - progress * 10, 44, 16, 4);
      g.fill();
      g.fillStyle = pg.color;
      g.font = '700 10px "Fredoka", sans-serif';
      g.textAlign = 'center';
      g.fillText(pg.text, pg.x, pg.y - 31 - progress * 10);
      g.restore();
    });

    state.popups.forEach((pop) => {
      g.save();
      g.globalAlpha = Math.min(1, (pop.life / pop.maxLife) * 1.3);
      g.font = '700 11px "Fredoka", sans-serif';
      g.textAlign = 'center';
      g.fillStyle = '#1E1510';
      g.fillText(pop.text, pop.x + 1, pop.y + 1);
      g.fillStyle = pop.color;
      g.fillText(pop.text, pop.x, pop.y);
      g.restore();
    });

    if (state.introTimer > 0 && state.def?.subtitle) {
      g.save();
      g.globalAlpha = Math.min(1, state.introTimer * 1.4);
      const boxW = Math.min(620, PHYSICS.WIDTH - 80);
      const boxX = (PHYSICS.WIDTH - boxW) / 2;
      g.fillStyle = 'rgba(24, 17, 13, 0.9)';
      g.strokeStyle = '#FFD166';
      g.lineWidth = 2;
      ctx_draw: {
        g.beginPath();
        g.roundRect(boxX, 14, boxW, 38, 8);
        g.fill();
        g.stroke();
      }
      g.fillStyle = '#FFD166';
      g.font = '700 12px "Fredoka", sans-serif';
      g.textAlign = 'center';
      g.fillText(`Level ${state.def.id}: ${state.def.name}`, PHYSICS.WIDTH / 2, 30);
      g.fillStyle = '#FFF5EE';
      g.font = '700 10.5px "Nunito", sans-serif';
      g.fillText(state.def.subtitle, PHYSICS.WIDTH / 2, 45);
      g.restore();
    }

    if (state.fadeAlpha > 0) {
      g.fillStyle = `rgba(20, 14, 10, ${state.fadeAlpha.toFixed(2)})`;
      g.fillRect(0, 0, PHYSICS.WIDTH, PHYSICS.HEIGHT);
    }

    g.restore();
  },

  destroy() {
    if (!runtime) return;
    runtime.audio.destroy();
    if (runtime.onKeyDown) {
      window.removeEventListener('keydown', runtime.onKeyDown);
      runtime.onKeyDown = null;
    }
    if (runtime.onKeyUp) {
      window.removeEventListener('keyup', runtime.onKeyUp);
      runtime.onKeyUp = null;
    }
    if (runtime.onBlur) {
      window.removeEventListener('blur', runtime.onBlur);
      runtime.onBlur = null;
    }
    runtime.state = null;
    if (runtime.ctx && runtime.ctx.hudContainer) {
      runtime.ctx.hudContainer.innerHTML = '';
    }
    runtime = null;
  }
};
