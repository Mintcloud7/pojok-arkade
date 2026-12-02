import { IKAN_CONFIG, IKAN_ITEMS, IKAN_THEMES } from './ikan-config.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function randRange(min, max) {
  return min + Math.random() * (max - min);
}

const ITEM_TYPES = Object.keys(IKAN_ITEMS);

/**
 * Simulasi murni game 2D IKAN MAKAN IKAN.
 * Terpisah dari DOM/Canvas agar pertumbuhan ukuran, tabrakan, sembunyi rumput laut,
 * dash, item, hiu, NPC, dan putus koneksi mudah diuji secara otomatis di Node.
 */
export class IkanSimulation {
  constructor(themeSelection = 'random', rawPlayers = [], config = IKAN_CONFIG) {
    this.cfg = config;
    this.oceanW = this.cfg.world.oceanW;
    this.oceanH = this.cfg.world.oceanH;
    this.themeSelection = themeSelection || 'random';
    this.totalRounds = Math.max(1, Number(this.cfg.match.totalRounds) || 3);

    this.roundNum = 1;
    this.phase = 'countdown'; // countdown | playing | round_result | waiting_reconnect | finished
    this.phaseTimer = this.cfg.match.roundCountdownSec;
    this.lastCountdownWhole = Math.ceil(this.phaseTimer);
    this.roundTimeLeft = this.cfg.match.roundDurationSec;

    this.currentTheme = IKAN_THEMES[0];
    this.lastThemeId = null;

    this.npcs = [];
    this.npcRespawnQueue = [];
    this.items = [];
    this.shark = null;
    this.sharkNextTimer = this.cfg.shark.firstDelaySec;
    this.itemSpawnTimer = this.cfg.items.firstSpawnDelaySec;

    this.nextNpcUid = 1;
    this.nextItemUid = 1;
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
        status: 'out', // alive | respawning | out
        x: 150 + idx * 180,
        y: 250,
        vx: 0,
        vy: 0,
        facingX: idx % 2 === 0 ? 1 : -1,
        facingY: 0,
        size: this.cfg.player.startSize,
        dashTimer: 0,
        dashCooldown: 0,
        prevDash: false,
        respawnTimer: 0,
        spawnInvulnTimer: 0,
        hiddenInWeed: false,
        activeItem: null,
        roundFishEaten: 0,
        totalFishEaten: 0,
        roundPlayerKills: 0,
        totalPlayerKills: 0,
        matchScore: 0,
        roundWins: 0,
        maxSizeReached: this.cfg.player.startSize,
        input: { x: 0, y: 0, dash: false }
      }));
  }

  getBaseSpeedForSize(size) {
    const pCfg = this.cfg.player;
    const span = Math.max(1, pCfg.maxSize - pCfg.minSize);
    const t = clamp((size - pCfg.minSize) / span, 0, 1);
    return pCfg.smallSpeed + (pCfg.largeSpeed - pCfg.smallSpeed) * t;
  }

  canEat(attackerSize, preySize) {
    const pCfg = this.cfg.player;
    return attackerSize >= preySize * pCfg.eatSizeRatio && (attackerSize - preySize) >= pCfg.eatMinDiff;
  }

  applyGrowth(player, rawGain) {
    const gCfg = this.cfg.growth;
    const pCfg = this.cfg.player;
    const factor = player.size >= gCfg.diminishStartSize ? gCfg.diminishFactor : 1;
    player.size = clamp(player.size + rawGain * factor, pCfg.minSize, pCfg.maxSize);
    if (player.size > player.maxSizeReached) {
      player.maxSizeReached = player.size;
    }
  }

  _pickThemeForRound() {
    if (this.themeSelection !== 'random') {
      const explicit = IKAN_THEMES.find((t) => t.id === this.themeSelection);
      if (explicit) return explicit;
    }
    const candidates = IKAN_THEMES.filter((t) => t.id !== this.lastThemeId);
    const pool = candidates.length > 0 ? candidates : IKAN_THEMES;
    return pool[Math.floor(Math.random() * pool.length)] || IKAN_THEMES[0];
  }

  _startRound(roundNum) {
    this.roundNum = roundNum;
    this.currentTheme = this._pickThemeForRound();
    this.lastThemeId = this.currentTheme.id;

    this.roundTimeLeft = this.cfg.match.roundDurationSec;
    this.npcs = [];
    this.npcRespawnQueue = [];
    this.items = [];
    this.shark = null;
    this.sharkNextTimer = this.cfg.shark.firstDelaySec;
    this.itemSpawnTimer = this.cfg.items.firstSpawnDelaySec;

    const spawns = [...(this.currentTheme.spawns || [])];
    for (let i = spawns.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = spawns[i];
      spawns[i] = spawns[j];
      spawns[j] = tmp;
    }

    let spIdx = 0;
    for (const p of this.players) {
      p.vx = 0;
      p.vy = 0;
      p.size = this.cfg.player.startSize;
      p.dashTimer = 0;
      p.dashCooldown = 0;
      p.prevDash = false;
      p.respawnTimer = 0;
      p.hiddenInWeed = false;
      p.activeItem = null;
      p.roundFishEaten = 0;
      p.roundPlayerKills = 0;
      p.input = { x: 0, y: 0, dash: false };

      if (!p.connected) {
        p.inRound = false;
        p.status = 'out';
        p.spawnInvulnTimer = 0;
        continue;
      }

      const sp = spawns[spIdx % Math.max(1, spawns.length)] || { x: 140 + spIdx * 180, y: 320 };
      spIdx += 1;
      p.inRound = true;
      p.status = 'alive';
      p.x = sp.x;
      p.y = sp.y;
      p.facingX = sp.x > this.oceanW * 0.5 ? -1 : 1;
      p.facingY = 0;
      p.spawnInvulnTimer = this.cfg.player.spawnInvulnSec;
    }

    for (let i = 0; i < this.cfg.npc.smallCount; i += 1) {
      this._spawnNpc('small', false);
    }
    for (let i = 0; i < this.cfg.npc.mediumCount; i += 1) {
      this._spawnNpc('medium', false);
    }

    this.phase = 'countdown';
    this.phaseTimer = this.cfg.match.roundCountdownSec;
    this.lastCountdownWhole = Math.ceil(this.phaseTimer);
    this.events.push({
      type: 'round_start',
      roundNum: this.roundNum,
      themeId: this.currentTheme.id,
      themeName: this.currentTheme.name
    });
  }

  _isSpotClearOfRocks(x, y, radius) {
    const rocks = this.currentTheme.rocks || [];
    for (const rk of rocks) {
      if (Math.hypot(x - rk.x, y - rk.y) < radius + rk.r + 8) return false;
    }
    return true;
  }

  _spawnNpc(tier, fromEdge = true) {
    const nCfg = this.cfg.npc;
    const isSmall = tier === 'small';
    const size = isSmall
      ? randRange(nCfg.smallSizeMin, nCfg.smallSizeMax)
      : randRange(nCfg.mediumSizeMin, nCfg.mediumSizeMax);
    const speed = isSmall
      ? randRange(nCfg.smallSpeedMin, nCfg.smallSpeedMax)
      : randRange(nCfg.mediumSpeedMin, nCfg.mediumSpeedMax);
    const palette = isSmall ? nCfg.smallPalette : nCfg.mediumPalette;
    const color = palette[Math.floor(Math.random() * palette.length)] || '#FBBF24';

    let x = this.oceanW * 0.5;
    let y = this.oceanH * 0.5;
    let vx = speed;
    let vy = 0;

    if (fromEdge) {
      const fromLeft = Math.random() < 0.5;
      x = fromLeft ? size + 4 : this.oceanW - size - 4;
      y = randRange(size + 36, this.oceanH - size - 36);
      const angle = (fromLeft ? 0 : Math.PI) + randRange(-0.45, 0.45);
      vx = Math.cos(angle) * speed;
      vy = Math.sin(angle) * speed;
    } else {
      for (let tries = 0; tries < 25; tries += 1) {
        const cx = randRange(size + 30, this.oceanW - size - 30);
        const cy = randRange(size + 30, this.oceanH - size - 30);
        if (!this._isSpotClearOfRocks(cx, cy, size)) continue;
        const nearPlayer = this.players.some(
          (p) => p.connected && p.inRound && Math.hypot(p.x - cx, p.y - cy) < 110
        );
        if (nearPlayer && tries < 18) continue;
        x = cx;
        y = cy;
        break;
      }
      const angle = randRange(0, Math.PI * 2);
      vx = Math.cos(angle) * speed;
      vy = Math.sin(angle) * speed;
    }

    const npc = {
      uid: this.nextNpcUid++,
      tier,
      x,
      y,
      vx,
      vy,
      size,
      speed,
      color,
      turnTimer: randRange(1.4, 3.6)
    };
    this.npcs.push(npc);
    return npc;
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
    p.input.dash = Boolean(inp.dash);
  }

  syncPlayers(playersMeta = []) {
    const metaById = new Map((playersMeta || []).filter(Boolean).map((m) => [m.id, m]));
    let anyDisconnectedMidRound = false;

    for (const p of this.players) {
      const m = metaById.get(p.id);
      if (!m) continue;
      const wasConnected = p.connected;
      p.connected = Boolean(m.connected);
      if (m.name) p.name = m.name;

      if (wasConnected && !p.connected) {
        p.input = { x: 0, y: 0, dash: false };
        p.vx = 0;
        p.vy = 0;
        p.dashTimer = 0;
        p.activeItem = null;
        p.hiddenInWeed = false;
        if ((this.phase === 'countdown' || this.phase === 'playing') && p.inRound) {
          p.inRound = false;
          p.status = 'out';
          anyDisconnectedMidRound = true;
          this.events.push({ type: 'player_disconnect_out', playerId: p.id, name: p.name });
        }
      } else if (!wasConnected && p.connected) {
        this.events.push({ type: 'player_reconnected', playerId: p.id, name: p.name });
      }
    }

    if (anyDisconnectedMidRound && (this.phase === 'countdown' || this.phase === 'playing')) {
      const remaining = this.players.filter((pl) => pl.connected && pl.inRound);
      if (remaining.length < 1) {
        this._finishRound('insufficient_players');
      }
    }

    if (this.phase === 'waiting_reconnect') {
      const connectedCount = this.players.filter((p) => p.connected).length;
      if (connectedCount >= 1 && this.roundNum < this.totalRounds) {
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

    this._updatePlayers(safeDt);
    this._updateNpcs(safeDt);
    this._updateShark(safeDt);
    this._updateItems(safeDt);
    this._resolveEatingAndCollisions();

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
    if (connectedCount < 1) {
      this.phase = 'waiting_reconnect';
      return;
    }
    this._startRound(this.roundNum + 1);
  }

  _finishRound(reason) {
    const active = this.players.filter((p) => p.connected && p.inRound);
    const ordered = [...active].sort((a, b) => {
      if (Math.abs(b.size - a.size) > 0.1) return b.size - a.size;
      if (b.roundFishEaten !== a.roundFishEaten) return b.roundFishEaten - a.roundFishEaten;
      return a.slot - b.slot;
    });

    const rankPts = this.cfg.match.roundRankPoints || [20, 12, 6, 2];
    const eatBonus = this.cfg.match.eatBonusPerFish ?? 1;
    const roundGained = new Map();

    ordered.forEach((p, idx) => {
      const gained = (rankPts[idx] ?? 2) + p.roundFishEaten * eatBonus;
      p.matchScore += gained;
      if (idx === 0) p.roundWins += 1;
      roundGained.set(p.id, gained);
    });

    const roundWinner = ordered[0] || null;
    const standings = this.getRankedPlayers().map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      size: Number(p.size.toFixed(1)),
      roundFishEaten: p.roundFishEaten,
      roundGained: roundGained.get(p.id) || 0,
      matchScore: p.matchScore,
      connected: p.connected
    }));

    const summary = {
      roundNum: this.roundNum,
      reason,
      themeId: this.currentTheme.id,
      themeName: this.currentTheme.name,
      winnerId: roundWinner ? roundWinner.id : null,
      winnerName: roundWinner ? roundWinner.name : null,
      winnerSize: roundWinner ? Number(roundWinner.size.toFixed(1)) : 0,
      standings
    };

    this.roundHistory.push(summary);
    this.lastRoundSummary = summary;
    this.phase = 'round_result';
    this.phaseTimer = this.cfg.match.roundResultSec;
    this.events.push({
      type: 'round_end',
      roundNum: this.roundNum,
      winnerId: summary.winnerId,
      winnerName: summary.winnerName,
      themeName: summary.themeName
    });
  }

  _pickSafestRespawn(excludeId) {
    const candidates = [
      ...(this.currentTheme.spawns || []),
      { x: this.oceanW * 0.5, y: 95 },
      { x: this.oceanW * 0.5, y: this.oceanH - 95 },
      { x: 140, y: this.oceanH * 0.5 },
      { x: this.oceanW - 140, y: this.oceanH * 0.5 }
    ];
    let best = candidates[0] || { x: 140, y: 140 };
    let bestScore = -Infinity;

    for (const c of candidates) {
      if (!this._isSpotClearOfRocks(c.x, c.y, this.cfg.player.startSize + 4)) continue;
      let minThreat = Infinity;
      for (const p of this.players) {
        if (!p.connected || !p.inRound || p.status !== 'alive' || p.id === excludeId) continue;
        const d = Math.hypot(p.x - c.x, p.y - c.y);
        if (d < minThreat) minThreat = d;
      }
      if (this.shark && (this.shark.state === 'patrol' || this.shark.state === 'leaving')) {
        const ds = Math.hypot(this.shark.x - c.x, this.shark.y - c.y);
        if (ds < minThreat) minThreat = ds;
      }
      if (minThreat > bestScore) {
        bestScore = minThreat;
        best = c;
      }
    }
    return best;
  }

  _resolveRocksAndBounds(entity, radius, bounceFactor) {
    const rocks = this.currentTheme.rocks || [];
    for (const rk of rocks) {
      const dx = entity.x - rk.x;
      const dy = entity.y - rk.y;
      const dist = Math.hypot(dx, dy);
      const minD = radius + rk.r;
      if (dist < minD) {
        const nx = dist > 0.001 ? dx / dist : 1;
        const ny = dist > 0.001 ? dy / dist : 0;
        entity.x = rk.x + nx * minD;
        entity.y = rk.y + ny * minD;
        const vn = entity.vx * nx + entity.vy * ny;
        if (vn < 0) {
          entity.vx -= (1 + bounceFactor) * vn * nx;
          entity.vy -= (1 + bounceFactor) * vn * ny;
        }
      }
    }

    if (entity.x < radius) {
      entity.x = radius;
      if (entity.vx < 0) entity.vx = -entity.vx * bounceFactor;
    } else if (entity.x > this.oceanW - radius) {
      entity.x = this.oceanW - radius;
      if (entity.vx > 0) entity.vx = -entity.vx * bounceFactor;
    }

    if (entity.y < radius) {
      entity.y = radius;
      if (entity.vy < 0) entity.vy = -entity.vy * bounceFactor;
    } else if (entity.y > this.oceanH - radius) {
      entity.y = this.oceanH - radius;
      if (entity.vy > 0) entity.vy = -entity.vy * bounceFactor;
    }
  }

  _updatePlayers(dt) {
    const pCfg = this.cfg.player;
    const seaweeds = this.currentTheme.seaweeds || [];

    for (const p of this.players) {
      if (!p.connected || !p.inRound) continue;

      if (p.status === 'respawning') {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          const spot = this._pickSafestRespawn(p.id);
          p.status = 'alive';
          p.size = pCfg.startSize;
          p.x = spot.x;
          p.y = spot.y;
          p.vx = 0;
          p.vy = 0;
          p.dashTimer = 0;
          p.dashCooldown = 0;
          p.spawnInvulnTimer = pCfg.spawnInvulnSec;
          p.hiddenInWeed = false;
          this.events.push({ type: 'player_respawn', playerId: p.id, x: p.x, y: p.y });
        }
        continue;
      }

      if (p.status !== 'alive') continue;

      if (p.spawnInvulnTimer > 0) p.spawnInvulnTimer = Math.max(0, p.spawnInvulnTimer - dt);
      if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
      if (p.dashTimer > 0) p.dashTimer = Math.max(0, p.dashTimer - dt);

      if (p.activeItem) {
        p.activeItem.remaining -= dt;
        if (p.activeItem.remaining <= 0) {
          p.activeItem = null;
        }
      }

      const rawX = p.input.x;
      const rawY = p.input.y;
      const mag = Math.hypot(rawX, rawY);
      let nx = 0;
      let ny = 0;
      if (mag >= 0.08) {
        if (mag > 1) {
          nx = rawX / mag;
          ny = rawY / mag;
        } else {
          nx = rawX;
          ny = rawY;
        }
        const fMag = Math.hypot(nx, ny);
        if (fMag > 0.01) {
          p.facingX = nx / fMag;
          p.facingY = ny / fMag;
        }
      }

      const wantsDash = p.input.dash && !p.prevDash;
      p.prevDash = p.input.dash;
      if (wantsDash && p.dashCooldown <= 0 && p.dashTimer <= 0) {
        p.dashTimer = pCfg.dashDurationSec;
        p.dashCooldown = pCfg.dashCooldownSec;
        this.events.push({ type: 'dash', playerId: p.id, x: p.x, y: p.y });
      }

      let speed = this.getBaseSpeedForSize(p.size);
      if (p.activeItem?.type === 'speed') {
        speed *= this.cfg.items.speedMult;
      }

      let tvx = nx * speed;
      let tvy = ny * speed;
      if (p.dashTimer > 0) {
        const dashSpd = speed * pCfg.dashSpeedMult;
        tvx = p.facingX * dashSpd;
        tvy = p.facingY * dashSpd;
      }

      const blend = Math.min(1, pCfg.accel * dt);
      p.vx += (tvx - p.vx) * blend;
      p.vy += (tvy - p.vy) * blend;
      if (mag < 0.08 && p.dashTimer <= 0 && Math.hypot(p.vx, p.vy) < 4) {
        p.vx = 0;
        p.vy = 0;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      this._resolveRocksAndBounds(p, p.size, pCfg.edgeBounce);

      p.hiddenInWeed =
        p.size <= this.cfg.obstacles.hideMaxSize &&
        p.dashTimer <= 0 &&
        seaweeds.some((w) => Math.hypot(p.x - w.x, p.y - w.y) <= w.r);
    }
  }

  _updateNpcs(dt) {
    for (let i = this.npcRespawnQueue.length - 1; i >= 0; i -= 1) {
      this.npcRespawnQueue[i].timer -= dt;
      if (this.npcRespawnQueue[i].timer <= 0) {
        const tier = this.npcRespawnQueue[i].tier;
        this.npcRespawnQueue.splice(i, 1);
        this._spawnNpc(tier, true);
      }
    }

    const magnetHolders = this.players.filter(
      (p) => p.connected && p.inRound && p.status === 'alive' && p.activeItem?.type === 'magnet'
    );
    const itCfg = this.cfg.items;

    for (const npc of this.npcs) {
      npc.turnTimer -= dt;
      if (npc.turnTimer <= 0) {
        npc.turnTimer = randRange(1.6, 3.8);
        const curAng = Math.atan2(npc.vy, npc.vx);
        const nextAng = curAng + randRange(-0.85, 0.85);
        npc.vx = Math.cos(nextAng) * npc.speed;
        npc.vy = Math.sin(nextAng) * npc.speed;
      }

      for (const mh of magnetHolders) {
        if (!this.canEat(mh.size, npc.size)) continue;
        const dx = mh.x - npc.x;
        const dy = mh.y - npc.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1 && dist <= itCfg.magnetRadius) {
          const pull = itCfg.magnetPullSpeed * dt;
          npc.x += (dx / dist) * pull;
          npc.y += (dy / dist) * pull;
        }
      }

      npc.x += npc.vx * dt;
      npc.y += npc.vy * dt;
      this._resolveRocksAndBounds(npc, npc.size, 0.92);
    }
  }

  _updateShark(dt) {
    const sCfg = this.cfg.shark;

    if (!this.shark) {
      this.sharkNextTimer -= dt;
      if (this.sharkNextTimer <= 0) {
        const side = Math.random() < 0.5 ? 'left' : 'right';
        const warnY = clamp(randRange(130, this.oceanH - 130), 110, this.oceanH - 110);
        this.shark = {
          state: 'warning',
          entrySide: side,
          warnY,
          timer: sCfg.warnDurationSec,
          x: side === 'left' ? -sCfg.size : this.oceanW + sCfg.size,
          y: warnY,
          vx: side === 'left' ? sCfg.speed : -sCfg.speed,
          vy: 0,
          size: sCfg.size
        };
        this.events.push({ type: 'shark_warn', side, y: warnY });
      }
      return;
    }

    const sh = this.shark;
    sh.timer -= dt;

    if (sh.state === 'warning') {
      if (sh.timer <= 0) {
        sh.state = 'patrol';
        sh.timer = sCfg.patrolDurationSec;
        sh.x = sh.entrySide === 'left' ? -sh.size * 0.8 : this.oceanW + sh.size * 0.8;
        sh.y = sh.warnY;
      }
      return;
    }

    if (sh.state === 'patrol') {
      // Pilih pemain terbesar yang terlihat dan tidak berpelindung sebagai target lembut
      let target = null;
      let bestSize = -1;
      for (const p of this.players) {
        if (!p.connected || !p.inRound || p.status !== 'alive') continue;
        if (p.hiddenInWeed || p.spawnInvulnTimer > 0 || p.activeItem?.type === 'shield') continue;
        if (p.size > bestSize) {
          bestSize = p.size;
          target = p;
        }
      }

      if (target) {
        const desiredAngle = Math.atan2(target.y - sh.y, target.x - sh.x);
        const curAngle = Math.atan2(sh.vy, sh.vx);
        let diff = desiredAngle - curAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const maxTurn = sCfg.turnRate * dt;
        const nextAngle = curAngle + clamp(diff, -maxTurn, maxTurn);
        sh.vx = Math.cos(nextAngle) * sCfg.speed;
        sh.vy = Math.sin(nextAngle) * sCfg.speed;
      }

      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;

      // Hindari tabrakan batu karang secara halus dan jaga tetap di dalam batas vertikal
      for (const rk of this.currentTheme.rocks || []) {
        const dx = sh.x - rk.x;
        const dy = sh.y - rk.y;
        const dist = Math.hypot(dx, dy);
        const minD = sh.size * 0.58 + rk.r;
        if (dist < minD) {
          const nx = dist > 0.01 ? dx / dist : 1;
          const ny = dist > 0.01 ? dy / dist : 0;
          sh.x = rk.x + nx * minD;
          sh.y = rk.y + ny * minD;
        }
      }
      if (sh.y < sh.size * 0.7) {
        sh.y = sh.size * 0.7;
        sh.vy = Math.abs(sh.vy);
      } else if (sh.y > this.oceanH - sh.size * 0.7) {
        sh.y = this.oceanH - sh.size * 0.7;
        sh.vy = -Math.abs(sh.vy);
      }
      if (sh.x < 40 && sh.vx < 0) sh.vx = Math.abs(sh.vx);
      else if (sh.x > this.oceanW - 40 && sh.vx > 0) sh.vx = -Math.abs(sh.vx);

      if (sh.timer <= 0) {
        sh.state = 'leaving';
        const exitRight = sh.x > this.oceanW * 0.5;
        sh.vx = (exitRight ? 1 : -1) * sCfg.speed * 1.3;
        sh.vy = 0;
      }
      return;
    }

    // Fase leaving
    sh.x += sh.vx * dt;
    sh.y += sh.vy * dt;
    if (sh.x < -sh.size - 45 || sh.x > this.oceanW + sh.size + 45) {
      this.shark = null;
      this.sharkNextTimer = sCfg.intervalSec;
    }
  }

  _updateItems(dt) {
    const itCfg = this.cfg.items;

    if (this.items.length < itCfg.maxOnField) {
      this.itemSpawnTimer -= dt;
      if (this.itemSpawnTimer <= 0) {
        this._spawnRandomItem();
        this.itemSpawnTimer = itCfg.spawnIntervalSec;
      }
    }

    for (let i = this.items.length - 1; i >= 0; i -= 1) {
      const it = this.items[i];
      for (const p of this.players) {
        if (!p.connected || !p.inRound || p.status !== 'alive') continue;
        if (p.activeItem !== null) continue;
        const dist = Math.hypot(p.x - it.x, p.y - it.y);
        if (dist <= p.size + itCfg.pickupRadiusPad) {
          this.items.splice(i, 1);
          this._applyItemToPlayer(p, it.type);
          break;
        }
      }
    }
  }

  _spawnRandomItem() {
    let x = this.oceanW * 0.5;
    let y = this.oceanH * 0.5;
    let found = false;
    for (let tries = 0; tries < 25; tries += 1) {
      const cx = randRange(70, this.oceanW - 70);
      const cy = randRange(70, this.oceanH - 70);
      if (!this._isSpotClearOfRocks(cx, cy, 22)) continue;
      const nearItem = this.items.some((it) => Math.hypot(it.x - cx, it.y - cy) < 90);
      if (nearItem) continue;
      const nearPlayer = this.players.some(
        (p) => p.connected && p.inRound && p.status === 'alive' && Math.hypot(p.x - cx, p.y - cy) < 105
      );
      if (nearPlayer && tries < 18) continue;
      x = cx;
      y = cy;
      found = true;
      break;
    }
    if (!found) return null;

    const type = ITEM_TYPES[Math.floor(Math.random() * ITEM_TYPES.length)];
    const item = { uid: this.nextItemUid++, type, x, y };
    this.items.push(item);
    return item;
  }

  _applyItemToPlayer(p, type) {
    const itCfg = this.cfg.items;
    const dur = type === 'shield'
      ? itCfg.shieldDurationSec
      : type === 'speed'
        ? itCfg.speedDurationSec
        : itCfg.magnetDurationSec;

    p.activeItem = { type, remaining: dur, maxDuration: dur };
    this.events.push({ type: 'item_pickup', playerId: p.id, itemType: type, x: p.x, y: p.y });
  }

  _eliminatePlayer(prey, predatorId, predatorName, byShark = false) {
    prey.status = 'respawning';
    prey.respawnTimer = this.cfg.player.respawnSec;
    prey.activeItem = null;
    prey.hiddenInWeed = false;
    prey.dashTimer = 0;
    prey.vx = 0;
    prey.vy = 0;

    this.events.push({
      type: 'player_eaten',
      preyId: prey.id,
      preyName: prey.name,
      predatorId,
      predatorName,
      byShark,
      x: prey.x,
      y: prey.y
    });
  }

  _resolveEatingAndCollisions() {
    const alivePlayers = this.players.filter(
      (p) => p.connected && p.inRound && p.status === 'alive'
    );

    // 1. Pemain vs NPC
    for (let i = this.npcs.length - 1; i >= 0; i -= 1) {
      const npc = this.npcs[i];
      let removed = false;

      for (const p of alivePlayers) {
        if (p.status !== 'alive') continue;
        const dx = p.x - npc.x;
        const dy = p.y - npc.y;
        const dist = Math.hypot(dx, dy);
        if (dist > p.size * 0.92 + npc.size * 0.86) continue;

        if (this.canEat(p.size, npc.size)) {
          const gain = npc.tier === 'small' ? this.cfg.growth.smallNpcGain : this.cfg.growth.mediumNpcGain;
          this.applyGrowth(p, gain);
          p.roundFishEaten += 1;
          p.totalFishEaten += 1;
          this.npcs.splice(i, 1);
          this.npcRespawnQueue.push({ tier: npc.tier, timer: this.cfg.npc.respawnDelaySec });
          this.events.push({ type: 'eat_npc', playerId: p.id, tier: npc.tier, x: npc.x, y: npc.y });
          removed = true;
          break;
        }

        if (this.canEat(npc.size, p.size)) {
          if (p.activeItem?.type === 'shield') {
            const nx = dist > 0.01 ? dx / dist : 1;
            const ny = dist > 0.01 ? dy / dist : 0;
            const sep = p.size + npc.size + 6;
            p.x = npc.x + nx * sep;
            p.y = npc.y + ny * sep;
            this._resolveRocksAndBounds(p, p.size, this.cfg.player.edgeBounce);
            this.events.push({ type: 'shield_block', protectorId: p.id, x: p.x, y: p.y });
          } else if (!p.hiddenInWeed && p.spawnInvulnTimer <= 0) {
            this._eliminatePlayer(p, null, 'Ikan Sedang', false);
          }
        }
      }

      if (removed) continue;

      // Hiu makan NPC yang dilewati
      if (this.shark && (this.shark.state === 'patrol' || this.shark.state === 'leaving')) {
        const dSh = Math.hypot(this.shark.x - npc.x, this.shark.y - npc.y);
        if (dSh <= this.shark.size * 0.72 + npc.size * 0.8) {
          this.npcs.splice(i, 1);
          this.npcRespawnQueue.push({ tier: npc.tier, timer: this.cfg.npc.respawnDelaySec });
        }
      }
    }

    // 2. Pemain vs Hiu
    if (this.shark && (this.shark.state === 'patrol' || this.shark.state === 'leaving')) {
      const sh = this.shark;
      for (const p of alivePlayers) {
        if (p.status !== 'alive') continue;
        const dx = p.x - sh.x;
        const dy = p.y - sh.y;
        const dist = Math.hypot(dx, dy);
        if (dist > sh.size * 0.68 + p.size * 0.68) continue;
        if (p.spawnInvulnTimer > 0 || p.hiddenInWeed) continue;

        if (p.activeItem?.type === 'shield') {
          const nx = dist > 0.01 ? dx / dist : 1;
          const ny = dist > 0.01 ? dy / dist : 0;
          const sep = sh.size * 0.75 + p.size + 10;
          p.x = sh.x + nx * sep;
          p.y = sh.y + ny * sep;
          p.vx = nx * 240;
          p.vy = ny * 240;
          this._resolveRocksAndBounds(p, p.size, this.cfg.player.edgeBounce);
          this.events.push({ type: 'shield_block', protectorId: p.id, byShark: true, x: p.x, y: p.y });
          continue;
        }

        this._eliminatePlayer(p, 'shark', 'Hiu Pemangsa', true);
      }
    }

    // 3. Pemain vs Pemain (makan atau saling dorong bila ukuran dekat)
    for (let i = 0; i < alivePlayers.length; i += 1) {
      const a = alivePlayers[i];
      if (a.status !== 'alive') continue;
      for (let j = i + 1; j < alivePlayers.length; j += 1) {
        const b = alivePlayers[j];
        if (b.status !== 'alive') continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const touchDist = (a.size + b.size) * 0.88;
        if (dist > touchDist) continue;

        let pred = null;
        let prey = null;
        if (this.canEat(a.size, b.size)) {
          pred = a;
          prey = b;
        } else if (this.canEat(b.size, a.size)) {
          pred = b;
          prey = a;
        }

        if (pred && prey) {
          if (prey.activeItem?.type === 'shield') {
            const nx = dist > 0.01 ? dx / dist : 1;
            const ny = dist > 0.01 ? dy / dist : 0;
            const sign = prey === b ? 1 : -1;
            const sep = a.size + b.size + 8;
            prey.x += sign * nx * Math.max(8, sep - dist);
            prey.y += sign * ny * Math.max(8, sep - dist);
            this._resolveRocksAndBounds(prey, prey.size, this.cfg.player.edgeBounce);
            this.events.push({
              type: 'shield_block',
              protectorId: prey.id,
              attackerId: pred.id,
              x: prey.x,
              y: prey.y
            });
            continue;
          }

          if (prey.spawnInvulnTimer > 0 || prey.hiddenInWeed) {
            this._separatePlayers(a, b, dx, dy, dist);
            continue;
          }

          this.applyGrowth(pred, this.cfg.growth.playerEatBonus);
          pred.roundFishEaten += 1;
          pred.totalFishEaten += 1;
          pred.roundPlayerKills += 1;
          pred.totalPlayerKills += 1;
          this._eliminatePlayer(prey, pred.id, pred.name, false);
          continue;
        }

        this._separatePlayers(a, b, dx, dy, dist);
      }
    }
  }

  _separatePlayers(a, b, dx, dy, dist) {
    const nx = dist > 0.01 ? dx / dist : 1;
    const ny = dist > 0.01 ? dy / dist : 0;
    const minSep = a.size + b.size + 2;
    const overlap = Math.max(0, minSep - dist);
    const total = a.size + b.size;
    const aShare = b.size / total;
    const bShare = a.size / total;

    a.x -= nx * overlap * aShare;
    a.y -= ny * overlap * aShare;
    b.x += nx * overlap * bShare;
    b.y += ny * overlap * bShare;

    const push = this.cfg.player.bumpPushForce;
    a.vx -= nx * push * aShare;
    a.vy -= ny * push * aShare;
    b.vx += nx * push * bShare;
    b.vy += ny * push * bShare;

    this._resolveRocksAndBounds(a, a.size, this.cfg.player.edgeBounce);
    this._resolveRocksAndBounds(b, b.size, this.cfg.player.edgeBounce);
  }

  getRankedPlayers() {
    return [...this.players].sort((a, b) => {
      if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
      if (Math.abs(b.size - a.size) > 0.1) return b.size - a.size;
      if (b.totalFishEaten !== a.totalFishEaten) return b.totalFishEaten - a.totalFishEaten;
      return a.slot - b.slot;
    });
  }

  getSizeOrderedPlayers() {
    return [...this.players].sort((a, b) => {
      if (Math.abs(b.size - a.size) > 0.1) return b.size - a.size;
      if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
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
    const isDraw = Boolean(top && second && top.matchScore === second.matchScore && top.roundWins === second.roundWins);

    const rows = ranked.map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      matchScore: p.matchScore,
      detail: `${p.matchScore} pts | ${p.totalFishEaten} ikan | Maks ${Math.round(p.maxSizeReached)} cm`
    }));

    return {
      ranking,
      points,
      summary: {
        isDraw,
        winnerName: !isDraw && top ? top.name : null,
        headline: isDraw
          ? 'Hasil IKAN MAKAN IKAN Seri!'
          : top
            ? `${top.name} Raja Lautan!`
            : 'Pertandingan Selesai',
        rows,
        totalRounds: this.totalRounds,
        themeName: this.currentTheme.name
      }
    };
  }

  getControllerState(playerId) {
    const p = this.players.find((pl) => pl.id === playerId);
    if (!p) return null;
    const dashCdMax = this.cfg.player.dashCooldownSec || 2.6;
    const dashReadyRatio = p.dashCooldown <= 0 ? 1 : clamp(1 - p.dashCooldown / dashCdMax, 0, 1);

    return {
      roundNum: this.roundNum,
      totalRounds: this.totalRounds,
      timeLeftSec: Math.ceil(this.roundTimeLeft),
      sizeCm: Math.round(p.size),
      maxSizeCm: this.cfg.player.maxSize,
      fishEaten: p.roundFishEaten,
      matchScore: p.matchScore,
      status: p.inRound ? p.status : 'out',
      respawnSec: p.respawnTimer > 0 ? Math.ceil(p.respawnTimer) : 0,
      hiddenInWeed: p.hiddenInWeed,
      dashCooldownSec: Number(p.dashCooldown.toFixed(1)),
      dashReadyRatio: Number(dashReadyRatio.toFixed(2)),
      activeItemType: p.activeItem ? p.activeItem.type : null,
      activeItemSec: p.activeItem ? Math.ceil(p.activeItem.remaining) : 0,
      sharkAlert: Boolean(this.shark),
      phase: this.phase
    };
  }
}
