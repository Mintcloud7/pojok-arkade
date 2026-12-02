import { LABIRIN_CONFIG, LABIRIN_ITEMS, LABIRIN_MAPS } from './labirin-config.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

const ITEM_TYPES = Object.keys(LABIRIN_ITEMS);

function parseDoorDir(ch) {
  if (ch === '>') return 'R';
  if (ch === '<') return 'L';
  if (ch === '^') return 'U';
  if (ch === 'v') return 'D';
  return null;
}

/**
 * Simulasi murni game 2D top-down KEJAR LABIRIN.
 * Terpisah dari DOM/Canvas agar fisika dinding, pintu satu arah, stamina sprint,
 * pergantian pengejar + beku 3 detik, item, dan putus koneksi dapat diuji langsung di Node.
 */
export class LabirinSimulation {
  constructor(mapSelection = 'random', rawPlayers = [], config = LABIRIN_CONFIG) {
    this.cfg = config;
    this.cols = this.cfg.world.cols;
    this.rows = this.cfg.world.rows;
    this.tileSize = this.cfg.world.tileSize;
    this.mazeW = this.cols * this.tileSize;
    this.mazeH = this.rows * this.tileSize;

    this.mapSelection = mapSelection || 'random';
    this.totalRounds = Math.max(1, Number(this.cfg.match.totalRounds) || 3);

    this.roundNum = 1;
    this.phase = 'countdown'; // countdown | playing | round_result | waiting_reconnect | finished
    this.phaseTimer = this.cfg.match.roundCountdownSec;
    this.lastCountdownWhole = Math.ceil(this.phaseTimer);
    this.roundTimeLeft = this.cfg.match.roundDurationSec;

    this.currentMap = LABIRIN_MAPS[0];
    this.lastMapId = null;
    this.lastInitialChaserId = null;

    this.walls = [];
    this.doorGrid = [];
    this.oneWayDoors = [];
    this.openTiles = [];

    this.items = [];
    this.gluePuddles = [];
    this.fogTimer = 0;
    this.itemSpawnTimer = this.cfg.items.firstSpawnDelaySec;
    this.nextItemUid = 1;
    this.nextPuddleUid = 1;

    this.events = [];
    this.roundHistory = [];
    this.lastRoundSummary = null;

    this._buildPlayers(rawPlayers);
    this._startRound(1);
  }

  _buildPlayers(rawPlayers) {
    this.players = (rawPlayers || [])
      .filter(Boolean)
      .slice(0, 4)
      .map((rp, idx) => ({
        id: rp.id,
        slot: Number.isInteger(rp.slot) ? rp.slot : idx,
        name: rp.name || `Pemain ${idx + 1}`,
        color: rp.color || '#FF5A5F',
        connected: rp.connected !== false,
        inRound: false,
        role: 'out', // chaser | runner | out
        x: 75,
        y: 75,
        vx: 0,
        vy: 0,
        facingX: idx < 2 ? 1 : -1,
        facingY: 0,
        stamina: this.cfg.stamina.max,
        staminaRegenDelay: 0,
        exhausted: false,
        sprinting: false,
        wasSprinting: false,
        freezeTimer: 0,
        postFreezeGrace: 0,
        glueSlowTimer: 0,
        activeItem: null,
        roundSurvivalSec: 0,
        totalSurvivalSec: 0,
        tagsMade: 0,
        input: { x: 0, y: 0, sprint: false }
      }));
  }

  tileCenter(col, row) {
    return {
      x: col * this.tileSize + this.tileSize * 0.5,
      y: row * this.tileSize + this.tileSize * 0.5
    };
  }

  _pickMapForRound() {
    if (this.mapSelection !== 'random') {
      const explicit = LABIRIN_MAPS.find((m) => m.id === this.mapSelection);
      if (explicit) return explicit;
    }
    const candidates = LABIRIN_MAPS.filter((m) => m.id !== this.lastMapId);
    const pool = candidates.length > 0 ? candidates : LABIRIN_MAPS;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    return picked || LABIRIN_MAPS[0];
  }

  _parseCurrentMap() {
    const gridRows = this.currentMap.rows || [];
    this.walls = Array.from({ length: this.rows }, () => Array(this.cols).fill(false));
    this.doorGrid = Array.from({ length: this.rows }, () => Array(this.cols).fill(null));
    this.oneWayDoors = [];
    this.openTiles = [];

    for (let r = 0; r < this.rows; r += 1) {
      const rowStr = gridRows[r] || '';
      for (let c = 0; c < this.cols; c += 1) {
        const ch = rowStr[c] || '#';
        if (ch === '#') {
          this.walls[r][c] = true;
          continue;
        }
        const doorDir = parseDoorDir(ch);
        if (doorDir) {
          const x0 = c * this.tileSize;
          const y0 = r * this.tileSize;
          const door = {
            col: c,
            row: r,
            dir: doorDir,
            x: x0 + this.tileSize * 0.5,
            y: y0 + this.tileSize * 0.5,
            x0,
            y0,
            x1: x0 + this.tileSize,
            y1: y0 + this.tileSize
          };
          this.doorGrid[r][c] = door;
          this.oneWayDoors.push(door);
          continue;
        }
        this.openTiles.push({ col: c, row: r, ...this.tileCenter(c, r) });
      }
    }
  }

  _isWallTile(col, row) {
    if (col < 0 || col >= this.cols || row < 0 || row >= this.rows) return true;
    return Boolean(this.walls[row][col]);
  }

  _isPassableForAxis(col, row) {
    return !this._isWallTile(col, row);
  }

  _pickInitialChaser(connectedPlayers) {
    if (connectedPlayers.length === 0) return null;
    const candidates = connectedPlayers.length > 1
      ? connectedPlayers.filter((p) => p.id !== this.lastInitialChaserId)
      : connectedPlayers;
    const pool = candidates.length > 0 ? candidates : connectedPlayers;
    return pool[Math.floor(Math.random() * pool.length)] || connectedPlayers[0];
  }

  _startRound(roundNum) {
    this.roundNum = roundNum;
    this.currentMap = this._pickMapForRound();
    this.lastMapId = this.currentMap.id;
    this._parseCurrentMap();

    this.roundTimeLeft = this.cfg.match.roundDurationSec;
    this.items = [];
    this.gluePuddles = [];
    this.fogTimer = 0;
    this.itemSpawnTimer = this.cfg.items.firstSpawnDelaySec;

    const connected = this.players.filter((p) => p.connected);
    const chaser = this._pickInitialChaser(connected);
    if (chaser) this.lastInitialChaserId = chaser.id;

    const runnerSpawns = [...(this.currentMap.runnerSpawns || [])];
    for (let i = runnerSpawns.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = runnerSpawns[i];
      runnerSpawns[i] = runnerSpawns[j];
      runnerSpawns[j] = tmp;
    }

    let runnerSpawnIdx = 0;
    for (const p of this.players) {
      p.vx = 0;
      p.vy = 0;
      p.stamina = this.cfg.stamina.max;
      p.staminaRegenDelay = 0;
      p.exhausted = false;
      p.sprinting = false;
      p.wasSprinting = false;
      p.freezeTimer = 0;
      p.postFreezeGrace = 0;
      p.glueSlowTimer = 0;
      p.activeItem = null;
      p.roundSurvivalSec = 0;
      p.input = { x: 0, y: 0, sprint: false };

      if (!p.connected) {
        p.inRound = false;
        p.role = 'out';
        continue;
      }

      p.inRound = true;
      if (chaser && p.id === chaser.id) {
        p.role = 'chaser';
        const sp = this.currentMap.chaserSpawn || { col: 1, row: 1 };
        const center = this.tileCenter(sp.col, sp.row);
        p.x = center.x;
        p.y = center.y;
        p.facingX = 1;
        p.facingY = 0;
      } else {
        p.role = 'runner';
        const sp = runnerSpawns[runnerSpawnIdx % Math.max(1, runnerSpawns.length)] || { col: 17, row: 11 };
        runnerSpawnIdx += 1;
        const center = this.tileCenter(sp.col, sp.row);
        p.x = center.x;
        p.y = center.y;
        p.facingX = p.x > this.mazeW * 0.5 ? -1 : 1;
        p.facingY = 0;
      }
    }

    this.phase = 'countdown';
    this.phaseTimer = this.cfg.match.roundCountdownSec;
    this.lastCountdownWhole = Math.ceil(this.phaseTimer);
    this.events.push({
      type: 'round_start',
      roundNum: this.roundNum,
      mapId: this.currentMap.id,
      mapName: this.currentMap.name,
      chaserId: chaser ? chaser.id : null
    });
  }

  drainEvents() {
    if (this.events.length === 0) return [];
    const out = this.events;
    this.events = [];
    return out;
  }

  setPlayerInput(playerId, rawInput) {
    const p = this.players.find((pl) => pl.id === playerId);
    if (!p || !p.connected) return;
    const inp = rawInput && typeof rawInput === 'object' ? rawInput : {};
    const nx = Number(inp.x);
    const ny = Number(inp.y);
    p.input.x = Number.isFinite(nx) ? clamp(nx, -1, 1) : 0;
    p.input.y = Number.isFinite(ny) ? clamp(ny, -1, 1) : 0;
    p.input.sprint = Boolean(inp.sprint);
  }

  syncPlayers(playersMeta = []) {
    const metaById = new Map((playersMeta || []).filter(Boolean).map((m) => [m.id, m]));
    let anyDisconnectedMidRound = false;
    let disconnectedChaserId = null;

    for (const p of this.players) {
      const m = metaById.get(p.id);
      if (!m) continue;
      const wasConnected = p.connected;
      p.connected = Boolean(m.connected);
      if (m.name) p.name = m.name;

      if (wasConnected && !p.connected) {
        p.input = { x: 0, y: 0, sprint: false };
        p.vx = 0;
        p.vy = 0;
        p.sprinting = false;
        p.activeItem = null;
        p.freezeTimer = 0;
        if ((this.phase === 'countdown' || this.phase === 'playing') && p.inRound) {
          if (p.role === 'chaser') disconnectedChaserId = p.id;
          p.inRound = false;
          p.role = 'out';
          anyDisconnectedMidRound = true;
          this.events.push({ type: 'player_disconnect_out', playerId: p.id, name: p.name });
        }
      } else if (!wasConnected && p.connected) {
        this.events.push({ type: 'player_reconnected', playerId: p.id, name: p.name });
      }
    }

    if (anyDisconnectedMidRound && (this.phase === 'countdown' || this.phase === 'playing')) {
      const remaining = this.players.filter((pl) => pl.connected && pl.inRound);
      if (remaining.length < 2) {
        this._finishRound('insufficient_players');
      } else if (disconnectedChaserId !== null) {
        const picked = remaining[Math.floor(Math.random() * remaining.length)] || remaining[0];
        picked.role = 'chaser';
        picked.sprinting = false;
        picked.freezeTimer = this.cfg.player.reassignFreezeSec;
        picked.postFreezeGrace = 0;
        picked.vx = 0;
        picked.vy = 0;
        this.events.push({
          type: 'chaser_reassigned',
          oldChaserId: disconnectedChaserId,
          newChaserId: picked.id,
          newChaserName: picked.name
        });
      }
    }

    if (this.phase === 'waiting_reconnect') {
      const connectedCount = this.players.filter((p) => p.connected).length;
      if (connectedCount >= 2 && this.roundNum < this.totalRounds) {
        this._startRound(this.roundNum + 1);
      }
    }
  }

  skipRoundResult() {
    if (this.phase !== 'round_result') return;
    this.phaseTimer = 0;
    this._advanceAfterRoundResult();
  }

  forceFinishMatch() {
    if (this.phase === 'finished') return;
    this.phase = 'finished';
    this.events.push({ type: 'match_end', reason: 'manual' });
  }

  step(dt) {
    if (this.phase === 'finished') return;
    const safeDt = clamp(Number(dt) || 0.016, 0.0001, 0.05);

    if (this.phase === 'countdown') {
      this.phaseTimer -= safeDt;
      const whole = Math.ceil(this.phaseTimer);
      if (whole > 0 && whole < this.lastCountdownWhole) {
        this.lastCountdownWhole = whole;
        this.events.push({ type: 'countdown_tick', value: whole });
      }
      if (this.phaseTimer <= 0) {
        this.phase = 'playing';
        this.phaseTimer = 0;
        this.events.push({ type: 'countdown_go' });
      }
      return;
    }

    if (this.phase === 'round_result') {
      this.phaseTimer -= safeDt;
      if (this.phaseTimer <= 0) {
        this._advanceAfterRoundResult();
      }
      return;
    }

    if (this.phase === 'waiting_reconnect') {
      return;
    }

    // Fase playing aktif
    this.roundTimeLeft = Math.max(0, this.roundTimeLeft - safeDt);
    if (this.fogTimer > 0) {
      this.fogTimer = Math.max(0, this.fogTimer - safeDt);
    }

    this._updatePlayers(safeDt);
    this._updateItemsAndPuddles(safeDt);
    this._checkTags();

    for (const p of this.players) {
      if (p.connected && p.inRound && p.role !== 'chaser') {
        p.roundSurvivalSec += safeDt;
        p.totalSurvivalSec += safeDt;
      }
    }

    if (this.roundTimeLeft <= 0) {
      this._finishRound('time_up');
    }
  }

  _advanceAfterRoundResult() {
    if (this.roundNum >= this.totalRounds) {
      this.phase = 'finished';
      this.events.push({ type: 'match_end', reason: 'completed' });
      return;
    }
    const connectedCount = this.players.filter((p) => p.connected).length;
    if (connectedCount < 2) {
      this.phase = 'waiting_reconnect';
      return;
    }
    this._startRound(this.roundNum + 1);
  }

  _finishRound(reason) {
    const chaser = this.players.find((p) => p.connected && p.inRound && p.role === 'chaser');
    const summary = {
      roundNum: this.roundNum,
      reason,
      mapId: this.currentMap.id,
      mapName: this.currentMap.name,
      finalChaserName: chaser ? chaser.name : null,
      standings: this.getRankedPlayers().map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        roundSurvivalSec: Number(p.roundSurvivalSec.toFixed(1)),
        totalSurvivalSec: Number(p.totalSurvivalSec.toFixed(1)),
        connected: p.connected
      }))
    };

    this.roundHistory.push(summary);
    this.lastRoundSummary = summary;
    this.phase = 'round_result';
    this.phaseTimer = this.cfg.match.roundResultSec;
    this.events.push({
      type: 'round_end',
      roundNum: this.roundNum,
      reason,
      mapName: this.currentMap.name
    });
  }

  _updatePlayers(dt) {
    for (const p of this.players) {
      if (!p.connected || !p.inRound) {
        p.vx = 0;
        p.vy = 0;
        p.sprinting = false;
        continue;
      }

      if (p.postFreezeGrace > 0) {
        p.postFreezeGrace = Math.max(0, p.postFreezeGrace - dt);
      }
      if (p.glueSlowTimer > 0) {
        p.glueSlowTimer = Math.max(0, p.glueSlowTimer - dt);
      }
      if (p.activeItem) {
        p.activeItem.remaining -= dt;
        if (p.activeItem.remaining <= 0) {
          p.activeItem = null;
        }
      }

      if (p.freezeTimer > 0) {
        p.freezeTimer = Math.max(0, p.freezeTimer - dt);
        p.vx = 0;
        p.vy = 0;
        p.sprinting = false;
        if (p.freezeTimer <= 0) {
          if (p.role === 'runner') {
            p.postFreezeGrace = this.cfg.player.postFreezeGraceSec;
            p.stamina = Math.max(p.stamina, this.cfg.stamina.thawMinStamina);
            p.exhausted = false;
          }
          this.events.push({ type: 'player_thawed', playerId: p.id, x: p.x, y: p.y });
        }
        continue;
      }

      this._movePlayer(p, dt);
    }
  }

  _movePlayer(p, dt) {
    const rawX = p.input.x;
    const rawY = p.input.y;
    const mag = Math.hypot(rawX, rawY);
    let nx = 0;
    let ny = 0;
    let effMag = 0;

    if (mag >= 0.08) {
      if (mag > 1) {
        nx = rawX / mag;
        ny = rawY / mag;
        effMag = 1;
      } else {
        nx = rawX;
        ny = rawY;
        effMag = mag;
      }
      p.facingX = nx / effMag;
      p.facingY = ny / effMag;
    }

    const stCfg = this.cfg.stamina;
    if (p.role === 'runner' && p.exhausted && p.stamina >= stCfg.minToStart) {
      p.exhausted = false;
    }

    p.wasSprinting = p.sprinting;
    const wantsSprint =
      p.role === 'runner' &&
      effMag > 0.1 &&
      p.input.sprint &&
      !p.exhausted &&
      p.stamina > 0;

    if (wantsSprint) {
      p.sprinting = true;
      p.stamina = Math.max(0, p.stamina - stCfg.drainPerSec * dt);
      p.staminaRegenDelay = stCfg.regenDelaySec;
      if (p.stamina <= 0) {
        p.exhausted = true;
        p.sprinting = false;
      }
      if (!p.wasSprinting && p.sprinting) {
        this.events.push({ type: 'sprint_start', playerId: p.id, x: p.x, y: p.y });
      }
    } else {
      p.sprinting = false;
      if (p.staminaRegenDelay > 0) {
        p.staminaRegenDelay = Math.max(0, p.staminaRegenDelay - dt);
      } else {
        p.stamina = Math.min(stCfg.max, p.stamina + stCfg.regenPerSec * dt);
        if (p.exhausted && p.stamina >= stCfg.minToStart) {
          p.exhausted = false;
        }
      }
    }

    const pCfg = this.cfg.player;
    let speed = p.role === 'chaser'
      ? pCfg.chaserSpeed
      : (p.sprinting ? pCfg.sprintSpeed : pCfg.runnerSpeed);

    if (p.activeItem?.type === 'speed') {
      speed *= this.cfg.items.speedMult;
    }
    if (p.glueSlowTimer > 0) {
      speed *= this.cfg.items.glueSlowMult;
    }

    const tvx = nx * speed;
    const tvy = ny * speed;
    const blend = Math.min(1, pCfg.accel * dt);
    p.vx += (tvx - p.vx) * blend;
    p.vy += (tvy - p.vy) * blend;
    if (effMag === 0 && Math.hypot(p.vx, p.vy) < 4) {
      p.vx = 0;
      p.vy = 0;
    }

    const totalDx = p.vx * dt;
    const totalDy = p.vy * dt;
    const maxStep = pCfg.radius * 0.45;
    const steps = Math.max(1, Math.ceil(Math.hypot(totalDx, totalDy) / maxStep));
    const subDx = totalDx / steps;
    const subDy = totalDy / steps;
    const subDt = dt / steps;

    const unitNx = effMag > 0 ? nx / effMag : 0;
    const unitNy = effMag > 0 ? ny / effMag : 0;

    for (let s = 0; s < steps; s += 1) {
      const prevX = p.x;
      const prevY = p.y;
      p.x += subDx;
      p.y += subDy;

      this._applyCornerAssist(p, unitNx, unitNy, speed * subDt);
      this._resolveOneWayDoors(p, prevX, prevY);
      this._resolveWallCollisions(p);
      this._resolveOneWayDoors(p, prevX, prevY);
    }
  }

  _applyCornerAssist(p, dirX, dirY, stepLen) {
    const r = this.cfg.player.radius;
    const ts = this.tileSize;
    const assist = this.cfg.player.cornerAssistPx;
    if (stepLen <= 0.01) return;

    if (Math.abs(dirX) > 0.5 && Math.abs(dirY) < 0.35) {
      const targetCol = Math.floor((p.x + Math.sign(dirX) * (r + 4)) / ts);
      const laneRow = Math.floor(p.y / ts);
      if (this._isPassableForAxis(targetCol, laneRow)) {
        const door = this.doorGrid[laneRow]?.[targetCol];
        const doorBlocks = door && ((door.dir === 'R' && dirX < 0) || (door.dir === 'L' && dirX > 0));
        if (!doorBlocks) {
          const laneCy = laneRow * ts + ts * 0.5;
          const distY = laneCy - p.y;
          const maxClearHalf = ts * 0.5 - r;
          if (Math.abs(distY) > maxClearHalf && Math.abs(distY) <= maxClearHalf + assist) {
            const topBlocked = this._isWallTile(targetCol, laneRow - 1) && distY > 0;
            const botBlocked = this._isWallTile(targetCol, laneRow + 1) && distY < 0;
            if (topBlocked || botBlocked) {
              const nudge = Math.sign(distY) * Math.min(Math.abs(distY) - maxClearHalf + 0.5, stepLen * 0.9);
              p.y += nudge;
            }
          }
        }
      }
    } else if (Math.abs(dirY) > 0.5 && Math.abs(dirX) < 0.35) {
      const targetRow = Math.floor((p.y + Math.sign(dirY) * (r + 4)) / ts);
      const laneCol = Math.floor(p.x / ts);
      if (this._isPassableForAxis(laneCol, targetRow)) {
        const door = this.doorGrid[targetRow]?.[laneCol];
        const doorBlocks = door && ((door.dir === 'D' && dirY < 0) || (door.dir === 'U' && dirY > 0));
        if (!doorBlocks) {
          const laneCx = laneCol * ts + ts * 0.5;
          const distX = laneCx - p.x;
          const maxClearHalf = ts * 0.5 - r;
          if (Math.abs(distX) > maxClearHalf && Math.abs(distX) <= maxClearHalf + assist) {
            const leftBlocked = this._isWallTile(laneCol - 1, targetRow) && distX > 0;
            const rightBlocked = this._isWallTile(laneCol + 1, targetRow) && distX < 0;
            if (leftBlocked || rightBlocked) {
              const nudge = Math.sign(distX) * Math.min(Math.abs(distX) - maxClearHalf + 0.5, stepLen * 0.9);
              p.x += nudge;
            }
          }
        }
      }
    }
  }

  _resolveWallCollisions(p) {
    const r = this.cfg.player.radius;
    const ts = this.tileSize;
    const c0 = Math.floor((p.x - r) / ts) - 1;
    const c1 = Math.floor((p.x + r) / ts) + 1;
    const r0 = Math.floor((p.y - r) / ts) - 1;
    const r1 = Math.floor((p.y + r) / ts) + 1;

    for (let row = r0; row <= r1; row += 1) {
      for (let col = c0; col <= c1; col += 1) {
        if (!this._isWallTile(col, row)) continue;
        const bx0 = col * ts;
        const by0 = row * ts;
        const bx1 = bx0 + ts;
        const by1 = by0 + ts;

        const closestX = clamp(p.x, bx0, bx1);
        const closestY = clamp(p.y, by0, by1);
        const dx = p.x - closestX;
        const dy = p.y - closestY;
        const distSq = dx * dx + dy * dy;

        if (distSq < r * r) {
          if (distSq > 0.0001) {
            const dist = Math.sqrt(distSq);
            const push = r - dist;
            p.x += (dx / dist) * push;
            p.y += (dy / dist) * push;
          } else {
            const penLeft = p.x - bx0;
            const penRight = bx1 - p.x;
            const penTop = p.y - by0;
            const penBot = by1 - p.y;
            const minPen = Math.min(penLeft, penRight, penTop, penBot);
            if (minPen === penLeft) p.x = bx0 - r;
            else if (minPen === penRight) p.x = bx1 + r;
            else if (minPen === penTop) p.y = by0 - r;
            else p.y = by1 + r;
          }
        }
      }
    }

    p.x = clamp(p.x, ts + r, this.mazeW - ts - r);
    p.y = clamp(p.y, ts + r, this.mazeH - ts - r);
  }

  _resolveOneWayDoors(p, prevX, prevY) {
    if (this.oneWayDoors.length === 0) return;
    const r = this.cfg.player.radius;

    for (const d of this.oneWayDoors) {
      const inVertBand = p.y + r > d.y0 + 2 && p.y - r < d.y1 - 2;
      const inHorzBand = p.x + r > d.x0 + 2 && p.x - r < d.x1 - 2;

      if (d.dir === 'R') {
        if (inVertBand && prevX >= d.x1 + r - 2 && p.x - r < d.x1) {
          p.x = d.x1 + r;
          if (p.vx < 0) p.vx = 0;
        } else if (inVertBand && prevX < d.x && p.x >= d.x) {
          this.events.push({ type: 'one_way_door', playerId: p.id, dir: d.dir, x: d.x, y: d.y });
        }
      } else if (d.dir === 'L') {
        if (inVertBand && prevX <= d.x0 - r + 2 && p.x + r > d.x0) {
          p.x = d.x0 - r;
          if (p.vx > 0) p.vx = 0;
        } else if (inVertBand && prevX > d.x && p.x <= d.x) {
          this.events.push({ type: 'one_way_door', playerId: p.id, dir: d.dir, x: d.x, y: d.y });
        }
      } else if (d.dir === 'D') {
        if (inHorzBand && prevY >= d.y1 + r - 2 && p.y - r < d.y1) {
          p.y = d.y1 + r;
          if (p.vy < 0) p.vy = 0;
        } else if (inHorzBand && prevY < d.y && p.y >= d.y) {
          this.events.push({ type: 'one_way_door', playerId: p.id, dir: d.dir, x: d.x, y: d.y });
        }
      } else if (d.dir === 'U') {
        if (inHorzBand && prevY <= d.y0 - r + 2 && p.y + r > d.y0) {
          p.y = d.y0 - r;
          if (p.vy > 0) p.vy = 0;
        } else if (inHorzBand && prevY > d.y && p.y <= d.y) {
          this.events.push({ type: 'one_way_door', playerId: p.id, dir: d.dir, x: d.x, y: d.y });
        }
      }
    }
  }

  _checkTags() {
    const chaser = this.players.find(
      (p) => p.connected && p.inRound && p.role === 'chaser' && p.freezeTimer <= 0
    );
    if (!chaser) return;

    const r = this.cfg.player.radius;
    const tagDist = r * 2 + this.cfg.player.tagRadiusPad;

    for (const runner of this.players) {
      if (!runner.connected || !runner.inRound || runner.role !== 'runner') continue;
      if (runner.freezeTimer > 0 || runner.postFreezeGrace > 0) continue;

      const dx = chaser.x - runner.x;
      const dy = chaser.y - runner.y;
      const dist = Math.hypot(dx, dy);
      if (dist > tagDist) continue;

      if (runner.activeItem?.type === 'shield') {
        const nx = dist > 0.01 ? dx / dist : 1;
        const ny = dist > 0.01 ? dy / dist : 0;
        const prevX = chaser.x;
        const prevY = chaser.y;
        chaser.x += nx * 16;
        chaser.y += ny * 16;
        this._resolveWallCollisions(chaser);
        this._resolveOneWayDoors(chaser, prevX, prevY);
        this.events.push({
          type: 'shield_block',
          chaserId: chaser.id,
          runnerId: runner.id,
          x: runner.x,
          y: runner.y
        });
        continue;
      }

      // Tertangkap: peran bertukar, pengejar lama membeku 3 detik
      chaser.role = 'runner';
      chaser.freezeTimer = this.cfg.player.freezeOnTagSec;
      chaser.sprinting = false;
      chaser.vx = 0;
      chaser.vy = 0;
      chaser.tagsMade += 1;

      runner.role = 'chaser';
      runner.sprinting = false;
      runner.freezeTimer = 0;
      runner.postFreezeGrace = 0;

      // Beri dorongan pemisah kecil agar tidak langsung tumpang tindih
      const nx = dist > 0.01 ? -dx / dist : 1;
      const ny = dist > 0.01 ? -dy / dist : 0;
      const rPrevX = runner.x;
      const rPrevY = runner.y;
      runner.x += nx * 12;
      runner.y += ny * 12;
      this._resolveWallCollisions(runner);
      this._resolveOneWayDoors(runner, rPrevX, rPrevY);

      this.events.push({
        type: 'player_tagged',
        oldChaserId: chaser.id,
        newChaserId: runner.id,
        oldChaserName: chaser.name,
        newChaserName: runner.name,
        x: runner.x,
        y: runner.y
      });
      break;
    }
  }

  _updateItemsAndPuddles(dt) {
    const itCfg = this.cfg.items;

    // Kemunculan item acak di labirin
    if (this.items.length < itCfg.maxOnField) {
      this.itemSpawnTimer -= dt;
      if (this.itemSpawnTimer <= 0) {
        this._spawnRandomItem();
        this.itemSpawnTimer = itCfg.spawnIntervalSec;
      }
    }

    // Pengambilan item (maksimal 1 item aktif per pemain)
    const pickupDist = itCfg.pickupRadius;
    for (let i = this.items.length - 1; i >= 0; i -= 1) {
      const item = this.items[i];
      for (const p of this.players) {
        if (!p.connected || !p.inRound || p.freezeTimer > 0) continue;
        if (p.activeItem !== null) continue;
        const dist = Math.hypot(p.x - item.x, p.y - item.y);
        if (dist <= pickupDist) {
          this.items.splice(i, 1);
          this._applyItemToPlayer(p, item.type);
          break;
        }
      }
    }

    // Perbarui jebakan lem di lantai
    for (let i = this.gluePuddles.length - 1; i >= 0; i -= 1) {
      const puddle = this.gluePuddles[i];
      if (puddle.armTimer > 0) {
        puddle.armTimer = Math.max(0, puddle.armTimer - dt);
      }
      puddle.remaining -= dt;
      if (puddle.remaining <= 0) {
        this.gluePuddles.splice(i, 1);
        continue;
      }

      if (puddle.armTimer <= 0) {
        const triggerDist = itCfg.glueRadius + this.cfg.player.radius * 0.4;
        for (const p of this.players) {
          if (!p.connected || !p.inRound || p.freezeTimer > 0) continue;
          const dist = Math.hypot(p.x - puddle.x, p.y - puddle.y);
          if (dist <= triggerDist) {
            const wasSlowed = p.glueSlowTimer > 0;
            p.glueSlowTimer = itCfg.glueLingerSec;
            if (!wasSlowed) {
              this.events.push({ type: 'glue_step', playerId: p.id, x: p.x, y: p.y });
            }
          }
        }
      }
    }
  }

  _spawnRandomItem() {
    if (this.openTiles.length === 0) return null;
    const minPlayerDist = this.tileSize * 2.2;
    const candidates = this.openTiles.filter((t) => {
      const nearItem = this.items.some((it) => Math.hypot(it.x - t.x, it.y - t.y) < this.tileSize * 1.5);
      if (nearItem) return false;
      const nearPuddle = this.gluePuddles.some((gd) => Math.hypot(gd.x - t.x, gd.y - t.y) < this.tileSize * 1.2);
      if (nearPuddle) return false;
      const nearPlayer = this.players.some(
        (p) => p.connected && p.inRound && Math.hypot(p.x - t.x, p.y - t.y) < minPlayerDist
      );
      return !nearPlayer;
    });

    const pool = candidates.length > 0 ? candidates : this.openTiles;
    const spot = pool[Math.floor(Math.random() * pool.length)];
    if (!spot) return null;
    const type = ITEM_TYPES[Math.floor(Math.random() * ITEM_TYPES.length)];
    const spawned = {
      uid: this.nextItemUid++,
      type,
      x: spot.x,
      y: spot.y
    };
    this.items.push(spawned);
    return spawned;
  }

  _applyItemToPlayer(p, type) {
    const itCfg = this.cfg.items;
    if (type === 'speed') {
      p.activeItem = {
        type: 'speed',
        remaining: itCfg.speedDurationSec,
        maxDuration: itCfg.speedDurationSec
      };
    } else if (type === 'shield') {
      p.activeItem = {
        type: 'shield',
        remaining: itCfg.shieldDurationSec,
        maxDuration: itCfg.shieldDurationSec
      };
    } else if (type === 'fog') {
      p.activeItem = {
        type: 'fog',
        remaining: itCfg.fogDurationSec,
        maxDuration: itCfg.fogDurationSec
      };
      this.fogTimer = Math.max(this.fogTimer, itCfg.fogDurationSec);
    } else if (type === 'glue') {
      if (this.gluePuddles.length >= itCfg.maxGluePuddles) {
        this.gluePuddles.shift();
      }
      this.gluePuddles.push({
        uid: this.nextPuddleUid++,
        x: p.x,
        y: p.y,
        armTimer: itCfg.glueArmDelaySec,
        remaining: itCfg.gluePuddleDurationSec,
        ownerId: p.id
      });
      p.activeItem = {
        type: 'glue',
        remaining: itCfg.glueActiveTagSec,
        maxDuration: itCfg.glueActiveTagSec
      };
    }

    this.events.push({
      type: 'item_pickup',
      playerId: p.id,
      itemType: type,
      x: p.x,
      y: p.y
    });
  }

  getRankedPlayers() {
    return [...this.players].sort((a, b) => {
      if (Math.abs(b.totalSurvivalSec - a.totalSurvivalSec) > 0.05) {
        return b.totalSurvivalSec - a.totalSurvivalSec;
      }
      if (b.tagsMade !== a.tagsMade) return b.tagsMade - a.tagsMade;
      return a.slot - b.slot;
    });
  }

  getMatchSummary() {
    const ranked = this.getRankedPlayers();
    const ptTable = this.cfg.match.sessionPointsByRank || [15, 10, 6, 3];
    const ranking = ranked.map((p) => p.id);
    const points = {};
    ranked.forEach((p, idx) => {
      points[p.id] = ptTable[idx] ?? 2;
    });

    const top = ranked[0];
    const second = ranked[1];
    const isDraw = Boolean(top && second && Math.abs(top.totalSurvivalSec - second.totalSurvivalSec) <= 0.15);

    const rows = ranked.map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      matchScore: Number(p.totalSurvivalSec.toFixed(1)),
      detail: `${p.totalSurvivalSec.toFixed(1)} dtk bertahan | ${p.tagsMade} tangkap`
    }));

    return {
      ranking,
      points,
      summary: {
        isDraw,
        winnerName: !isDraw && top ? top.name : null,
        headline: isDraw
          ? 'Hasil KEJAR LABIRIN Seri!'
          : top
            ? `${top.name} Juara Bertahan Terlama!`
            : 'Pertandingan Selesai',
        rows,
        totalRounds: this.totalRounds,
        mapName: this.currentMap.name
      }
    };
  }

  getControllerState(playerId) {
    const p = this.players.find((pl) => pl.id === playerId);
    if (!p) return null;
    return {
      roundNum: this.roundNum,
      totalRounds: this.totalRounds,
      timeLeftSec: Math.ceil(this.roundTimeLeft),
      scoreSec: Number(p.totalSurvivalSec.toFixed(1)),
      role: p.inRound ? p.role : 'out',
      staminaPct: Math.round((p.stamina / this.cfg.stamina.max) * 100),
      exhausted: p.exhausted,
      freezeSec: p.freezeTimer > 0 ? Number(p.freezeTimer.toFixed(1)) : 0,
      glueSlow: p.glueSlowTimer > 0,
      activeItemType: p.activeItem ? p.activeItem.type : null,
      activeItemSec: p.activeItem ? Math.ceil(p.activeItem.remaining) : 0,
      fogActive: this.fogTimer > 0,
      phase: this.phase
    };
  }
}
