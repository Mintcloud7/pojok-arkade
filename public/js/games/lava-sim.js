import { LAVA_CONFIG, LAVA_ITEMS, LAVA_MAPS } from './lava-config.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function approach(current, target, maxDelta) {
  if (current < target) return Math.min(target, current + maxDelta);
  if (current > target) return Math.max(target, current - maxDelta);
  return target;
}

const ITEM_TYPES = Object.keys(LAVA_ITEMS);

/**
 * Simulasi murni game platformer 2D LANTAI LAVA.
 * Terpisah dari DOM/Canvas agar fisika lompat, runtuh platform, dorongan, dan item mudah diuji di Node.
 */
export class LavaSimulation {
  constructor(mapSelection = 'random', rawPlayers = [], config = LAVA_CONFIG) {
    this.cfg = config;
    this.worldW = this.cfg.world.width;
    this.worldH = this.cfg.world.height;
    this.mapSelection = mapSelection || 'random';
    this.totalRounds = Math.max(1, Number(this.cfg.match.totalRounds) || 5);

    this.roundNum = 1;
    this.phase = 'countdown'; // countdown | playing | round_result | waiting_reconnect | finished
    this.phaseTimer = this.cfg.match.roundCountdownSec;
    this.lastCountdownWhole = Math.ceil(this.phaseTimer);
    this.roundElapsed = 0;

    this.currentMap = LAVA_MAPS[0];
    this.lastMapId = null;
    this.lavaY = this.cfg.lava.startY;
    this.lavaFreezeTimer = 0;
    this.collapseTimer = this.cfg.platforms.collapseStartDelaySec;
    this.itemSpawnTimer = this.cfg.items.firstSpawnDelaySec;
    this.nextItemUid = 1;
    this.elimSeq = 1;

    this.platforms = [];
    this.items = [];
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
        matchScore: 0,
        roundWins: 0,
        x: 200 + idx * 180,
        y: 500,
        w: this.cfg.player.width,
        h: this.cfg.player.height,
        vx: 0,
        vy: 0,
        facing: idx < 2 ? 1 : -1,
        grounded: false,
        coyoteTimer: 0,
        jumpBufferTimer: 0,
        canJumpCut: false,
        prevJump: false,
        prevPush: false,
        pushCooldown: 0,
        pushAnimTimer: 0,
        stunTimer: 0,
        status: 'alive', // alive | sinking | eliminated
        sinkTimer: 0,
        eliminatedOrder: 0,
        activeItem: null,
        standingPlatformId: null,
        input: { left: false, right: false, jump: false, push: false }
      }));
  }

  _pickMapForRound() {
    if (this.mapSelection !== 'random') {
      const explicit = LAVA_MAPS.find((m) => m.id === this.mapSelection);
      if (explicit) return explicit;
    }
    const candidates = LAVA_MAPS.filter((m) => m.id !== this.lastMapId);
    const pool = candidates.length > 0 ? candidates : LAVA_MAPS;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    return picked || LAVA_MAPS[0];
  }

  _startRound(roundNum) {
    this.roundNum = roundNum;
    this.currentMap = this._pickMapForRound();
    this.lastMapId = this.currentMap.id;

    this.lavaY = this.cfg.lava.startY;
    this.lavaFreezeTimer = 0;
    this.roundElapsed = 0;
    this.elimSeq = 1;
    this.collapseTimer = this.cfg.platforms.collapseStartDelaySec;
    this.itemSpawnTimer = this.cfg.items.firstSpawnDelaySec;
    this.items = [];

    this.platforms = this.currentMap.platforms.map((mp) => ({
      id: mp.id,
      kind: mp.kind,
      label: mp.label || '',
      baseX: mp.x,
      baseY: mp.y,
      x: mp.x,
      y: mp.y,
      prevX: mp.x,
      prevY: mp.y,
      dx: 0,
      dy: 0,
      w: mp.w,
      h: mp.h,
      color: mp.color,
      anchor: Boolean(mp.anchor),
      fragile: Boolean(mp.fragile),
      moveAxis: mp.moveAxis || null,
      moveRange: Number(mp.moveRange) || 0,
      moveSpeed: Number(mp.moveSpeed) || 0,
      movePhase: Number(mp.movePhase) || 0,
      state: 'solid', // solid | warning | falling | gone
      warnTimer: 0,
      warnDuration: this.cfg.platforms.warningDurationSec,
      fallVy: 0
    }));

    const spawns = this.currentMap.spawns || [];
    const connectedPlayers = this.players.filter((p) => p.connected);
    this.players.forEach((p, idx) => {
      const sp = spawns[idx % Math.max(1, spawns.length)] || { x: 300 + idx * 180, platId: null };
      const plat = this.platforms.find((pl) => pl.id === sp.platId) || this.platforms[0];
      p.x = sp.x;
      p.y = (plat ? plat.y : 560) - p.h * 0.5;
      p.vx = 0;
      p.vy = 0;
      p.facing = p.x < this.worldW * 0.5 ? 1 : -1;
      p.grounded = Boolean(p.connected);
      p.coyoteTimer = p.connected ? this.cfg.player.coyoteTimeSec : 0;
      p.jumpBufferTimer = 0;
      p.canJumpCut = false;
      p.prevJump = false;
      p.prevPush = false;
      p.pushCooldown = 0;
      p.pushAnimTimer = 0;
      p.stunTimer = 0;
      p.sinkTimer = 0;
      p.eliminatedOrder = 0;
      p.activeItem = null;
      p.standingPlatformId = p.connected && plat ? plat.id : null;
      p.input = { left: false, right: false, jump: false, push: false };
      if (!p.connected || connectedPlayers.length === 0) {
        p.status = 'eliminated';
      } else {
        p.status = 'alive';
      }
    });

    this.phase = 'countdown';
    this.phaseTimer = this.cfg.match.roundCountdownSec;
    this.lastCountdownWhole = Math.ceil(this.phaseTimer);
    this.events.push({ type: 'round_start', roundNum: this.roundNum, mapId: this.currentMap.id, mapName: this.currentMap.name });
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
    p.input.left = Boolean(inp.left);
    p.input.right = Boolean(inp.right);
    p.input.jump = Boolean(inp.jump);
    p.input.push = Boolean(inp.push);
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
        p.input = { left: false, right: false, jump: false, push: false };
        p.vx = 0;
        p.vy = 0;
        if ((this.phase === 'countdown' || this.phase === 'playing') && p.status !== 'eliminated') {
          p.status = 'eliminated';
          p.activeItem = null;
          if (!p.eliminatedOrder) {
            p.eliminatedOrder = this.elimSeq;
            this.elimSeq += 1;
          }
          anyDisconnectedMidRound = true;
          this.events.push({ type: 'player_disconnect_out', playerId: p.id, name: p.name });
        }
      } else if (!wasConnected && p.connected) {
        this.events.push({ type: 'player_reconnected', playerId: p.id, name: p.name });
      }
    }

    if (anyDisconnectedMidRound && (this.phase === 'countdown' || this.phase === 'playing')) {
      this._checkRoundWinner();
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
    this.roundElapsed += safeDt;
    this._updatePlatforms(safeDt);
    this._updateLava(safeDt);
    this._updateItems(safeDt);
    this._updatePlayers(safeDt);
    this._checkRoundWinner();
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

  _triggerPlatformWarning(plat, durationSec) {
    if (!plat || plat.state !== 'solid') return;
    plat.state = 'warning';
    plat.warnDuration = durationSec;
    plat.warnTimer = durationSec;
    this.events.push({ type: 'platform_warn', platId: plat.id, x: plat.x + plat.w * 0.5, y: plat.y });
  }

  _updatePlatforms(dt) {
    const pCfg = this.cfg.platforms;

    for (const plat of this.platforms) {
      plat.prevX = plat.x;
      plat.prevY = plat.y;

      if ((plat.state === 'solid' || plat.state === 'warning') && plat.moveAxis && plat.moveRange > 0) {
        const offset = Math.sin(this.roundElapsed * plat.moveSpeed + plat.movePhase) * plat.moveRange;
        if (plat.moveAxis === 'x') {
          plat.x = plat.baseX + offset;
        } else if (plat.moveAxis === 'y') {
          plat.y = plat.baseY + offset;
        }
      }

      if (plat.state === 'warning') {
        plat.warnTimer -= dt;
        if (plat.warnTimer <= 0) {
          plat.state = 'falling';
          plat.fallVy = 24;
          this.events.push({ type: 'platform_fall', platId: plat.id, x: plat.x + plat.w * 0.5, y: plat.y });
        }
      } else if (plat.state === 'falling') {
        plat.fallVy += pCfg.fallGravity * dt;
        plat.y += plat.fallVy * dt;
        if (plat.y > Math.min(this.worldH + 90, this.lavaY + 85)) {
          plat.state = 'gone';
        }
      }

      plat.dx = plat.x - plat.prevX;
      plat.dy = plat.y - plat.prevY;
    }

    // Runtuh berkala platform non-anchor setelah jeda awal agar pemain berpindah naik.
    if (this.roundElapsed >= pCfg.collapseStartDelaySec) {
      this.collapseTimer -= dt;
      if (this.collapseTimer <= 0) {
        const shrink = Math.min(1, (this.roundElapsed - pCfg.collapseStartDelaySec) / 30);
        this.collapseTimer =
          pCfg.collapseIntervalSec - (pCfg.collapseIntervalSec - pCfg.collapseMinIntervalSec) * shrink;

        const solidSafeCount = this.platforms.filter(
          (pl) => pl.state === 'solid' && pl.y < this.lavaY - 12
        ).length;

        if (solidSafeCount > pCfg.minSafePlatforms) {
          const candidates = this.platforms
            .filter((pl) => pl.state === 'solid' && !pl.anchor && pl.y < this.lavaY - 12)
            .sort((a, b) => b.y - a.y);
          if (candidates.length > 0) {
            // Pilih dari platform terendah yang masih di atas lava agar progres tetap adil.
            const poolSize = Math.min(3, candidates.length);
            const chosen = candidates[Math.floor(Math.random() * poolSize)];
            this._triggerPlatformWarning(chosen, pCfg.warningDurationSec);
          }
        }
      }
    }
  }

  _updateLava(dt) {
    const lCfg = this.cfg.lava;
    if (this.lavaFreezeTimer > 0) {
      this.lavaFreezeTimer = Math.max(0, this.lavaFreezeTimer - dt);
      return;
    }
    if (this.roundElapsed < lCfg.riseDelaySec) return;
    const speed = this.roundElapsed >= lCfg.latePhaseSec ? lCfg.riseSpeedLate : lCfg.riseSpeedBase;
    this.lavaY = Math.max(lCfg.minTopY, this.lavaY - speed * dt);
  }

  _spawnItem() {
    const iCfg = this.cfg.items;
    if (this.items.length >= iCfg.maxOnField) return null;

    const occupiedPlatIds = new Set(this.items.map((it) => it.platId));
    const safeAbove = this.platforms.filter(
      (pl) =>
        pl.state === 'solid' &&
        pl.y >= this.cfg.world.hudTopHeight + 60 &&
        pl.y <= this.lavaY - 64 &&
        !occupiedPlatIds.has(pl.id)
    );
    if (safeAbove.length === 0) return null;

    const upperPreferred = safeAbove.filter((pl) => pl.y <= this.lavaY - 120);
    const pool = upperPreferred.length > 0 ? upperPreferred : safeAbove;
    const plat = pool[Math.floor(Math.random() * pool.length)];
    const type = ITEM_TYPES[Math.floor(Math.random() * ITEM_TYPES.length)];

    const item = {
      uid: this.nextItemUid,
      type,
      platId: plat.id,
      x: plat.x + plat.w * 0.5,
      y: plat.y - 24
    };
    this.nextItemUid += 1;
    this.items.push(item);
    this.events.push({ type: 'item_spawn', itemType: type, x: item.x, y: item.y });
    return item;
  }

  _updateItems(dt) {
    const iCfg = this.cfg.items;

    // Sinkronkan posisi item dengan platform tempatnya muncul.
    for (let i = this.items.length - 1; i >= 0; i -= 1) {
      const it = this.items[i];
      const plat = this.platforms.find((pl) => pl.id === it.platId);
      if (!plat || plat.state === 'falling' || plat.state === 'gone' || plat.y >= this.lavaY - 10) {
        this.items.splice(i, 1);
        continue;
      }
      it.x += plat.dx;
      it.y = plat.y - 24;
    }

    if (this.roundElapsed >= iCfg.firstSpawnDelaySec) {
      this.itemSpawnTimer -= dt;
      if (this.itemSpawnTimer <= 0) {
        this.itemSpawnTimer = iCfg.spawnIntervalSec;
        this._spawnItem();
      }
    }

    for (const p of this.players) {
      if (p.status !== 'alive') continue;

      if (p.activeItem) {
        if (p.activeItem.timeLeft > 0) {
          p.activeItem.timeLeft -= dt;
          if (p.activeItem.timeLeft <= 0) {
            p.activeItem = null;
          }
        }
        continue; // Maksimal satu item aktif per pemain.
      }

      for (let i = 0; i < this.items.length; i += 1) {
        const it = this.items[i];
        const dist = Math.hypot(p.x - it.x, p.y - it.y);
        if (dist <= iCfg.pickupRadius) {
          this.items.splice(i, 1);
          if (it.type === 'freeze_lava') {
            this.lavaFreezeTimer = Math.max(this.lavaFreezeTimer, iCfg.lavaFreezeSec);
            p.activeItem = { type: 'freeze_lava', timeLeft: iCfg.lavaFreezeSec, charges: 0 };
            this.events.push({ type: 'lava_freeze', playerId: p.id, x: it.x, y: it.y });
          } else if (it.type === 'shield') {
            p.activeItem = { type: 'shield', timeLeft: iCfg.shieldDurationSec, charges: 0 };
          } else {
            p.activeItem = { type: 'super_jump', timeLeft: 0, charges: 1 };
          }
          this.events.push({ type: 'item_pickup', playerId: p.id, itemType: it.type, x: it.x, y: it.y });
          break;
        }
      }
    }
  }

  _handlePush(p) {
    const pushCfg = this.cfg.push;
    p.pushCooldown = pushCfg.cooldownSec;
    p.pushAnimTimer = pushCfg.animSec;

    let nearest = null;
    let bestDist = Infinity;
    for (const other of this.players) {
      if (other.id === p.id || other.status !== 'alive') continue;
      const dx = other.x - p.x;
      const dy = Math.abs(other.y - p.y);
      if (dy > pushCfg.rangeY) continue;
      if (dx * p.facing < -14) continue;
      const absX = Math.abs(dx);
      if (absX > pushCfg.rangeX) continue;
      if (absX < bestDist) {
        bestDist = absX;
        nearest = other;
      }
    }

    if (!nearest) {
      this.events.push({ type: 'push_whiff', playerId: p.id, x: p.x + p.facing * 24, y: p.y });
      return;
    }

    if (nearest.activeItem && nearest.activeItem.type === 'shield') {
      p.vx = -p.facing * pushCfg.shieldRecoilX;
      this.events.push({
        type: 'push_blocked',
        pusherId: p.id,
        targetId: nearest.id,
        x: nearest.x,
        y: nearest.y
      });
      return;
    }

    nearest.vx = p.facing * pushCfg.forceX;
    nearest.vy = Math.min(nearest.vy, pushCfg.forceY);
    nearest.grounded = false;
    nearest.standingPlatformId = null;
    nearest.coyoteTimer = 0;
    nearest.canJumpCut = false;
    nearest.stunTimer = pushCfg.stunSec;

    this.events.push({
      type: 'push_hit',
      pusherId: p.id,
      targetId: nearest.id,
      dir: p.facing,
      x: nearest.x,
      y: nearest.y
    });
  }

  _updatePlayers(dt) {
    const pCfg = this.cfg.player;
    const wallMinX = this.cfg.world.wallMargin + pCfg.width * 0.5;
    const wallMaxX = this.worldW - this.cfg.world.wallMargin - pCfg.width * 0.5;

    for (const p of this.players) {
      if (p.status === 'sinking') {
        p.sinkTimer -= dt;
        p.y += 42 * dt;
        if (p.sinkTimer <= 0) {
          p.status = 'eliminated';
        }
        continue;
      }
      if (p.status !== 'alive') continue;

      if (p.pushCooldown > 0) p.pushCooldown = Math.max(0, p.pushCooldown - dt);
      if (p.pushAnimTimer > 0) p.pushAnimTimer = Math.max(0, p.pushAnimTimer - dt);
      if (p.stunTimer > 0) p.stunTimer = Math.max(0, p.stunTimer - dt);

      // Ikuti gerakan platform bila sedang berdiri di atas platform bergerak.
      if (p.grounded && p.standingPlatformId) {
        const standPlat = this.platforms.find((pl) => pl.id === p.standingPlatformId);
        if (standPlat && (standPlat.state === 'solid' || standPlat.state === 'warning')) {
          p.x += standPlat.dx;
          p.y += standPlat.dy;
        } else {
          p.grounded = false;
          p.standingPlatformId = null;
        }
      }

      const dir = (p.input.right ? 1 : 0) - (p.input.left ? 1 : 0);
      if (dir !== 0 && p.stunTimer <= 0) {
        p.facing = dir;
      }

      if (p.stunTimer <= 0) {
        const targetVx = dir * pCfg.moveSpeed;
        const rate = p.grounded
          ? (dir !== 0 ? pCfg.groundAccel : pCfg.groundDecel)
          : (dir !== 0 ? pCfg.airAccel : pCfg.airDecel);
        p.vx = approach(p.vx, targetVx, rate * dt);
      } else {
        p.vx = approach(p.vx, dir * pCfg.moveSpeed * 0.35, pCfg.airAccel * 0.35 * dt);
      }

      // Coyote time dan jump buffer (lompat ganda dinonaktifkan: hanya 1 lompatan per pijakan).
      if (p.grounded) {
        p.coyoteTimer = pCfg.coyoteTimeSec;
      } else if (p.coyoteTimer > 0) {
        p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
      }

      const jumpPressedEdge = p.input.jump && !p.prevJump;
      if (jumpPressedEdge) {
        p.jumpBufferTimer = pCfg.jumpBufferSec;
      } else if (p.jumpBufferTimer > 0) {
        p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
      }

      if (p.jumpBufferTimer > 0 && (p.grounded || p.coyoteTimer > 0)) {
        const hasSuper = p.activeItem && p.activeItem.type === 'super_jump';
        const mult = hasSuper ? this.cfg.items.superJumpMult : 1;
        p.vy = pCfg.jumpVelocity * mult;
        p.grounded = false;
        p.coyoteTimer = 0;
        p.jumpBufferTimer = 0;
        p.canJumpCut = true;
        p.standingPlatformId = null;
        if (hasSuper) {
          p.activeItem = null;
        }
        this.events.push({ type: hasSuper ? 'super_jump' : 'jump', playerId: p.id, x: p.x, y: p.y + p.h * 0.5 });
      }

      // Lepas tombol lompat saat masih naik untuk kendali tinggi lompatan variabel.
      if (p.canJumpCut && !p.input.jump && p.vy < 0) {
        p.vy *= pCfg.jumpCutMult;
        p.canJumpCut = false;
      }

      const grav = p.vy > 0 ? pCfg.gravity * pCfg.fallGravityMult : pCfg.gravity;
      p.vy = Math.min(pCfg.maxFallSpeed, p.vy + grav * dt);

      const prevBottom = p.y + p.h * 0.5;
      p.x = clamp(p.x + p.vx * dt, wallMinX, wallMaxX);
      if (p.x <= wallMinX || p.x >= wallMaxX) {
        if ((p.x <= wallMinX && p.vx < 0) || (p.x >= wallMaxX && p.vx > 0)) {
          p.vx = 0;
        }
      }
      p.y += p.vy * dt;

      // Tabrakan satu arah di atas perabot/platform.
      const newBottom = p.y + p.h * 0.5;
      const footHalfW = p.w * 0.42;
      let landedPlat = null;
      if (p.vy >= 0) {
        let bestTop = Infinity;
        for (const plat of this.platforms) {
          if (plat.state !== 'solid' && plat.state !== 'warning') continue;
          if (p.x + footHalfW <= plat.x || p.x - footHalfW >= plat.x + plat.w) continue;
          if (prevBottom <= plat.y + 8 && newBottom >= plat.y && plat.y < bestTop) {
            bestTop = plat.y;
            landedPlat = plat;
          }
        }
      }

      if (landedPlat) {
        p.y = landedPlat.y - p.h * 0.5;
        p.vy = 0;
        p.grounded = true;
        p.standingPlatformId = landedPlat.id;
        p.coyoteTimer = pCfg.coyoteTimeSec;
        if (landedPlat.fragile && landedPlat.state === 'solid') {
          this._triggerPlatformWarning(landedPlat, this.cfg.platforms.fragileWarnSec);
        }
      } else {
        p.grounded = false;
        p.standingPlatformId = null;
      }

      // Tombol dorong dengan cooldown anti-spam.
      const pushPressedEdge = p.input.push && !p.prevPush;
      if (pushPressedEdge && p.pushCooldown <= 0 && p.stunTimer <= 0) {
        this._handlePush(p);
      }

      p.prevJump = Boolean(p.input.jump);
      p.prevPush = Boolean(p.input.push);

      // Sentuh lava -> langsung tenggelam & tersingkir dari ronde.
      if (p.y + p.h * 0.5 >= this.lavaY + this.cfg.lava.touchMargin) {
        p.status = 'sinking';
        p.sinkTimer = pCfg.sinkDurationSec;
        p.activeItem = null;
        p.grounded = false;
        p.standingPlatformId = null;
        p.vx *= 0.2;
        p.vy = 48;
        if (!p.eliminatedOrder) {
          p.eliminatedOrder = this.elimSeq;
          this.elimSeq += 1;
        }
        this.events.push({ type: 'lava_sink', playerId: p.id, name: p.name, x: p.x, y: this.lavaY });
      }
    }
  }

  _checkRoundWinner() {
    if (this.phase !== 'countdown' && this.phase !== 'playing') return;
    const alive = this.players.filter((p) => p.status === 'alive');
    if (alive.length > 1) return;

    const winner = alive.length === 1 ? alive[0] : null;
    if (winner) {
      winner.matchScore += this.cfg.match.winRoundPoints;
      winner.roundWins += 1;
    }

    const summary = {
      roundNum: this.roundNum,
      mapId: this.currentMap.id,
      mapName: this.currentMap.name,
      winnerId: winner ? winner.id : null,
      winnerName: winner ? winner.name : null,
      winnerColor: winner ? winner.color : '#FFBE3B',
      isDraw: !winner,
      pointsAwarded: winner ? this.cfg.match.winRoundPoints : 0
    };
    this.lastRoundSummary = summary;
    this.roundHistory.push(summary);

    this.phase = 'round_result';
    this.phaseTimer = this.cfg.match.roundResultSec;
    this.events.push({ type: 'round_end', ...summary });
  }

  getRankedPlayers() {
    return [...this.players].sort((a, b) => {
      if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
      if (b.roundWins !== a.roundWins) return b.roundWins - a.roundWins;
      if (b.eliminatedOrder !== a.eliminatedOrder) return b.eliminatedOrder - a.eliminatedOrder;
      return a.slot - b.slot;
    });
  }

  getControllerState(playerId) {
    const p = this.players.find((pl) => pl.id === playerId);
    if (!p) return null;
    const cdTotal = this.cfg.push.cooldownSec;
    const pushCooldownSec = Number(p.pushCooldown.toFixed(2));
    const pushReadyRatio = cdTotal > 0 ? clamp(1 - p.pushCooldown / cdTotal, 0, 1) : 1;
    return {
      roundNum: this.roundNum,
      totalRounds: this.totalRounds,
      matchScore: p.matchScore,
      status: p.status,
      activeItemType: p.activeItem ? p.activeItem.type : null,
      activeItemTimeSec: p.activeItem ? Math.ceil(Math.max(0, p.activeItem.timeLeft)) : 0,
      pushCooldownSec,
      pushReadyRatio: Number(pushReadyRatio.toFixed(2)),
      lavaFrozen: this.lavaFreezeTimer > 0,
      phase: this.phase
    };
  }

  getMatchSummary() {
    const ranked = this.getRankedPlayers();
    const topScore = ranked[0] ? ranked[0].matchScore : 0;
    const tiedTop = ranked.filter((p) => p.matchScore === topScore).length > 1;
    const sessionPts = this.cfg.match.sessionPointsByRank;
    const points = {};

    ranked.forEach((p, idx) => {
      let earned = sessionPts[idx] ?? sessionPts[sessionPts.length - 1] ?? 3;
      if (topScore === 0) earned = 5;
      else if (tiedTop && p.matchScore === topScore) earned = sessionPts[0];
      points[p.id] = earned;
    });

    const winner = ranked[0];
    return {
      ranking: ranked.map((p) => p.id),
      points,
      summary: {
        isDraw: tiedTop,
        mapId: this.mapSelection,
        mapName: this.mapSelection === 'random' ? 'Acak Tiap Ronde' : this.currentMap.name,
        winnerName: tiedTop ? '' : (winner?.name || 'Juara'),
        headline: tiedTop
          ? 'Pertandingan LANTAI LAVA Seri!'
          : `${winner?.name || 'Juara'} Juara LANTAI LAVA!`,
        rows: ranked.map((p) => ({
          id: p.id,
          name: p.name,
          color: p.color,
          matchScore: p.matchScore,
          detail: `${p.roundWins} Menang Ronde (${p.matchScore} pts)`
        }))
      }
    };
  }
}
