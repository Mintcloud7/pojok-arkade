import { DAPUR_CONFIG, DAPUR_INGREDIENTS, DAPUR_MAPS, DAPUR_RECIPES } from './dapur-config.js';

const CRATE_BY_CHAR = {
  L: 'lettuce',
  M: 'tomato',
  O: 'onion',
  K: 'meat',
  U: 'bun'
};

const SOLID_CHARS = new Set(['C', 'L', 'M', 'O', 'K', 'U', 'B', 'S', 'Q', 'W', 'P', 'R', 'D', 'T']);
const PLATE_RECIPES = DAPUR_RECIPES.filter((r) => !r.needsPot);

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function createIngredientItem(type) {
  return {
    kind: 'ingredient',
    type,
    state: type === 'bun' ? 'ready' : 'raw',
    chopProgress: type === 'bun' ? 1 : 0,
    cookTime: 0,
    warnState: 'none'
  };
}

function createPotItem() {
  return {
    kind: 'pot',
    ingredients: [],
    cookTime: 0,
    state: 'empty', // empty | filling | cooking | cooked | burnt
    warnState: 'none'
  };
}

function createPlateItem(dirty = false) {
  return {
    kind: 'plate',
    dirty: Boolean(dirty),
    ingredients: [],
    dish: null
  };
}

function getReadyIngredientToken(item) {
  if (!item || item.kind !== 'ingredient') return null;
  if (item.type === 'bun' && item.state === 'ready') return 'bun_ready';
  if (item.type === 'meat' && item.state === 'cooked') return 'meat_cooked';
  if (item.state === 'chopped' && item.type !== 'meat') return `${item.type}_chopped`;
  return null;
}

function isPlateEmptyClean(item) {
  return Boolean(
    item &&
    item.kind === 'plate' &&
    !item.dirty &&
    !item.dish &&
    Array.isArray(item.ingredients) &&
    item.ingredients.length === 0
  );
}

function potIsCleanEmpty(pot) {
  return Boolean(
    pot &&
    pot.kind === 'pot' &&
    pot.state === 'empty' &&
    pot.ingredients.length === 0
  );
}

function canAcceptSoupIngredient(pot, token) {
  if (!pot || pot.kind !== 'pot') return false;
  if (pot.state === 'cooked' || pot.state === 'burnt') return false;
  if (token !== 'onion_chopped' && token !== 'tomato_chopped') return false;
  return !pot.ingredients.includes(token);
}

function addIngredientToPot(pot, token) {
  if (!canAcceptSoupIngredient(pot, token)) return false;
  pot.ingredients.push(token);
  pot.state = pot.ingredients.length >= 2 ? 'cooking' : 'filling';
  return true;
}

function computeMatchingPlateRecipe(tokens) {
  for (const r of PLATE_RECIPES) {
    if (
      tokens.length === r.ingredients.length &&
      r.ingredients.every((req) => tokens.includes(req))
    ) {
      return r.id;
    }
  }
  return null;
}

function canAddTokenToPlate(plate, token) {
  if (!plate || plate.kind !== 'plate' || plate.dirty || plate.dish === 'soup') return false;
  if (!token || plate.ingredients.includes(token)) return false;
  const candidate = [...plate.ingredients, token];
  return PLATE_RECIPES.some((r) => candidate.every((t) => r.ingredients.includes(t)));
}

function addTokenToPlate(plate, token) {
  if (!canAddTokenToPlate(plate, token)) return false;
  plate.ingredients.push(token);
  plate.dish = computeMatchingPlateRecipe(plate.ingredients);
  return true;
}

function resetPot(pot) {
  pot.ingredients = [];
  pot.cookTime = 0;
  pot.state = 'empty';
  pot.warnState = 'none';
}

function clearPlateFood(plate) {
  plate.ingredients = [];
  plate.dish = null;
}

/** Formats any held item into a concise Indonesian label for the mobile controller HUD. */
export function formatHeldItemLabel(item) {
  if (!item) return 'Tangan Kosong';
  if (item.kind === 'plate') {
    if (item.dirty) return 'Piring Kotor';
    if (item.dish === 'salad') return 'SALAD Siap!';
    if (item.dish === 'soup') return 'SUP Siap!';
    if (item.dish === 'burger') return 'BURGER Siap!';
    if (item.ingredients.length > 0) return `Piring (${item.ingredients.length} isi)`;
    return 'Piring Bersih';
  }
  if (item.kind === 'pot') {
    if (item.state === 'burnt') return 'Panci GOSONG!';
    if (item.state === 'cooked') return 'Sup Matang!';
    if (item.ingredients.length > 0) return `Panci (${item.ingredients.length}/2)`;
    return 'Panci Kosong';
  }
  if (item.kind === 'ingredient') {
    const info = DAPUR_INGREDIENTS[item.type];
    const base = info ? info.name : item.type;
    if (item.state === 'burnt') return `${base} GOSONG!`;
    if (item.state === 'cooked') return `${base} Matang`;
    if (item.state === 'chopped') return `${base} Potong`;
    if (item.state === 'ready') return base;
    return `${base} Mentah`;
  }
  return 'Benda';
}

function resolveCircleRect(circle, rx, ry, rw, rh, radius) {
  const closestX = clamp(circle.x, rx, rx + rw);
  const closestY = clamp(circle.y, ry, ry + rh);
  const dx = circle.x - closestX;
  const dy = circle.y - closestY;
  const distSq = dx * dx + dy * dy;
  if (distSq >= radius * radius) return false;

  if (distSq > 0.0001) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    circle.x += (dx / dist) * push;
    circle.y += (dy / dist) * push;
    return true;
  }

  // Center is inside rect: push out along nearest edge.
  const leftPen = circle.x - rx;
  const rightPen = rx + rw - circle.x;
  const topPen = circle.y - ry;
  const botPen = ry + rh - circle.y;
  const minPen = Math.min(leftPen, rightPen, topPen, botPen);
  if (minPen === leftPen) circle.x = rx - radius;
  else if (minPen === rightPen) circle.x = rx + rw + radius;
  else if (minPen === topPen) circle.y = ry - radius;
  else circle.y = ry + rh + radius;
  return true;
}

/**
 * Pure top-down 2D cooperative kitchen simulation for DAPUR KILAT.
 * Decoupled from DOM/Canvas so physics, recipes, orders, and collisions are testable in Node.
 */
export class DapurSimulation {
  constructor(mapId, players = [], config = DAPUR_CONFIG) {
    this.cfg = config;
    this.mapDef = DAPUR_MAPS.find((m) => m.id === mapId) || DAPUR_MAPS[0];
    this.levelDiff = this.mapDef.difficulty || {};
    this.levelNumber = Number(this.mapDef.level) || Math.max(1, DAPUR_MAPS.findIndex((m) => m.id === this.mapDef.id) + 1);
    const mapIdx = DAPUR_MAPS.findIndex((m) => m.id === this.mapDef.id);
    this.hasNextLevel = mapIdx >= 0 && mapIdx < DAPUR_MAPS.length - 1;
    this.cols = this.cfg.grid.cols;
    this.rows = this.cfg.grid.rows;
    this.tileSize = this.cfg.grid.tileSize;
    this.worldW = this.cols * this.tileSize;
    this.worldH = this.rows * this.tileSize;

    this.elapsedSec = 0;
    this.timeLeft = this.cfg.roundDurationSec;
    this.finished = false;
    this.score = 0;
    this.ordersSuccess = 0;
    this.ordersFailed = 0;
    this.nextOrderId = 1;
    this.orderSpawnTimer = 0;
    this.dirtyPlateTile = null;
    this.cleanPlateTile = null;
    this.pendingDirtyReturns = [];
    this.orders = [];
    this.events = [];

    this._buildTiles();
    this._buildMovingCounters();
    this._buildPlayers(players);
    this._seedInitialOrders();
  }

  _getInitialPlates() {
    return Math.max(2, Number(this.levelDiff.initialPlates) || this.cfg.timings.initialPlatesCount);
  }

  _getMaxActiveOrders() {
    const base = this.cfg.orders.maxActiveByPlayers[this.playerCountKey] || 4;
    return clamp(base + (Number(this.levelDiff.maxActiveDelta) || 0), 2, 5);
  }

  _getSpawnIntervalSec() {
    const base = this.cfg.orders.spawnIntervalByPlayers[this.playerCountKey] || 24;
    return base * (Number(this.levelDiff.spawnIntervalMult) || 1);
  }

  _getBurnTimings(doneAt) {
    const t = this.cfg.timings;
    const graceMult = Number(this.levelDiff.burnGraceMult) || 1;
    const warnAt = doneAt + t.warnAfterCookedSec * graceMult;
    const burnAt = warnAt + t.burnAfterWarnSec * graceMult;
    return { doneAt, warnAt, burnAt };
  }

  _buildTiles() {
    const ts = this.tileSize;
    this.tiles = [];
    this.stoves = [];
    for (let r = 0; r < this.rows; r += 1) {
      const rowStr = this.mapDef.rows[r] || '.'.repeat(this.cols);
      const rowArr = [];
      for (let c = 0; c < this.cols; c += 1) {
        const ch = rowStr[c] || '.';
        const tile = {
          r,
          c,
          ch,
          solid: SOLID_CHARS.has(ch),
          x: c * ts,
          y: r * ts,
          cx: (c + 0.5) * ts,
          cy: (r + 0.5) * ts,
          crateType: CRATE_BY_CHAR[ch] || null,
          item: ch === 'Q' ? createPotItem() : null,
          cleanPlates: ch === 'P' ? this._getInitialPlates() : 0,
          dirtyPlates: 0,
          washProgress: 0
        };
        if (ch === 'S' || ch === 'Q') {
          this.stoves.push(tile);
        }
        if (ch === 'R' && !this.dirtyPlateTile) {
          this.dirtyPlateTile = tile;
        }
        if (ch === 'P' && !this.cleanPlateTile) {
          this.cleanPlateTile = tile;
        }
        rowArr.push(tile);
      }
      this.tiles.push(rowArr);
    }
  }

  _buildMovingCounters() {
    const ts = this.tileSize;
    const list = Array.isArray(this.mapDef.movingCounters) ? this.mapDef.movingCounters : [];
    this.movingCounters = list.map((def) => {
      const mc = {
        id: def.id,
        row: def.row,
        minX: def.minCol * ts,
        maxX: def.maxCol * ts,
        y: def.row * ts,
        w: def.widthTiles * ts,
        h: ts,
        phase: def.phase || 0,
        x: 0,
        cx: 0,
        cy: (def.row + 0.5) * ts,
        item: null
      };
      this._updateMovingCounterPos(mc, 0);
      return mc;
    });
  }

  _updateMovingCounterPos(mc, timeSec) {
    const speedMult = Math.max(0.5, Number(this.levelDiff.movingSpeedMult) || 1);
    const period = Math.max(1.5, this.cfg.timings.movingObstaclePeriodSec / speedMult);
    const pauseFrac = clamp(this.cfg.timings.movingObstaclePauseFrac || 0, 0, 0.4);
    const theta = (timeSec / period) * Math.PI * 2 + mc.phase;
    const raw = 0.5 - 0.5 * Math.cos(theta);
    // Remap smooth wave so moving island pauses briefly near min/max endpoints for easy interaction.
    let t = (raw - pauseFrac * 0.5) / (1 - pauseFrac);
    t = clamp(t, 0, 1);
    mc.x = mc.minX + (mc.maxX - mc.minX) * t;
    mc.cx = mc.x + mc.w * 0.5;
  }

  _buildPlayers(rawPlayers) {
    const ts = this.tileSize;
    const spawns = this.mapDef.spawns;
    this.players = (rawPlayers || []).filter(Boolean).slice(0, 4).map((rp, idx) => {
      const sp = spawns[idx % spawns.length];
      return {
        id: rp.id,
        slot: Number.isInteger(rp.slot) ? rp.slot : idx,
        name: rp.name || `Pemain ${idx + 1}`,
        color: rp.color || '#FF5A5F',
        connected: rp.connected !== false,
        reconnectDeadline: rp.reconnectDeadline || 0,
        x: sp.col * ts,
        y: sp.row * ts,
        vx: 0,
        vy: 0,
        fx: 0,
        fy: 1,
        held: null,
        input: { x: 0, y: 0, grab: false, action: false },
        prevGrab: false,
        bumpCooldown: 0,
        workFeedbackTimer: 0
      };
    });
    this.playerCountKey = clamp(this.players.length || 2, 2, 4);
  }

  _seedInitialOrders() {
    const count = this.cfg.orders.initialOrdersByPlayers[this.playerCountKey] || 2;
    for (let i = 0; i < count; i += 1) {
      this._spawnOrder(i === 0 ? DAPUR_RECIPES[0].id : null);
    }
    this.orderSpawnTimer = this._getSpawnIntervalSec();
  }

  _pickWeightedRecipe(lastId) {
    const pool = DAPUR_RECIPES.filter((r) => r.id !== lastId);
    const source = pool.length > 0 ? pool : DAPUR_RECIPES;
    const weights = this.levelDiff.recipeWeights || {};
    let totalWeight = 0;
    for (const r of source) {
      totalWeight += Math.max(1, Number(weights[r.id]) || 1);
    }
    let roll = Math.random() * totalWeight;
    for (const r of source) {
      roll -= Math.max(1, Number(weights[r.id]) || 1);
      if (roll <= 0) return r;
    }
    return source[source.length - 1];
  }

  _spawnOrder(forcedRecipeId = null) {
    const maxOrders = this._getMaxActiveOrders();
    if (this.orders.length >= maxOrders) return null;

    let recipe = forcedRecipeId
      ? DAPUR_RECIPES.find((r) => r.id === forcedRecipeId)
      : null;
    if (!recipe) {
      // Pilih resep berbobot sesuai level dan hindari resep kembar beruntun.
      const lastId = this.orders.length > 0 ? this.orders[this.orders.length - 1].recipeId : null;
      recipe = this._pickWeightedRecipe(lastId);
    }

    const baseLimit = this.cfg.orders.recipeTimeLimitSec[recipe.id] || 90;
    const scale = this.cfg.orders.timeLimitScaleByPlayers[this.playerCountKey] || 1;
    const levelTimeMult = Number(this.levelDiff.orderTimeMult) || 1;
    const totalTime = Math.max(35, Math.round(baseLimit * scale * levelTimeMult));

    const order = {
      id: this.nextOrderId,
      recipeId: recipe.id,
      name: recipe.name,
      timeLeft: totalTime,
      totalTime
    };
    this.nextOrderId += 1;
    this.orders.push(order);
    this.events.push({ type: 'order_new', orderId: order.id, recipeId: order.recipeId });
    return order;
  }

  syncPlayers(playersMeta = []) {
    const metaById = new Map((playersMeta || []).filter(Boolean).map((m) => [m.id, m]));
    for (const p of this.players) {
      const m = metaById.get(p.id);
      if (!m) continue;
      const wasConnected = p.connected;
      p.connected = Boolean(m.connected);
      p.reconnectDeadline = m.reconnectDeadline || 0;
      if (m.name) p.name = m.name;
      if (!p.connected) {
        p.vx = 0;
        p.vy = 0;
        p.input = { x: 0, y: 0, grab: false, action: false };
        p.prevGrab = false;
      } else if (!wasConnected && p.connected) {
        p.reconnectDeadline = 0;
      }
    }
  }

  setPlayerInput(playerId, rawInput) {
    const p = this.players.find((pl) => pl.id === playerId);
    if (!p || !p.connected) return;
    const inp = rawInput && typeof rawInput === 'object' ? rawInput : {};
    p.input.x = clamp(Number(inp.x) || 0, -1, 1);
    p.input.y = clamp(Number(inp.y) || 0, -1, 1);
    p.input.grab = Boolean(inp.grab);
    p.input.action = Boolean(inp.action);
  }

  drainEvents() {
    if (this.events.length === 0) return [];
    const out = this.events;
    this.events = [];
    return out;
  }

  findTargetForPlayer(p) {
    const reach = this.cfg.player.interactReach;
    const probeX = p.x + p.fx * (reach * 0.72);
    const probeY = p.y + p.fy * (reach * 0.72);

    // 1. Check moving counters first so items carried past on sliding islands are easy to grab.
    for (const mc of this.movingCounters) {
      const cx = clamp(probeX, mc.x, mc.x + mc.w);
      const cy = clamp(probeY, mc.y, mc.y + mc.h);
      const distProbe = Math.hypot(probeX - cx, probeY - cy);
      const pcx = clamp(p.x, mc.x, mc.x + mc.w);
      const pcy = clamp(p.y, mc.y, mc.y + mc.h);
      const distPlayer = Math.hypot(p.x - pcx, p.y - pcy);
      if (distProbe <= 24 && distPlayer <= reach) {
        return { kind: 'moving', counter: mc, x: mc.cx, y: mc.cy };
      }
    }

    // 2. Check the grid tile directly under the player's facing probe.
    const ts = this.tileSize;
    const c0 = clamp(Math.floor(probeX / ts), 0, this.cols - 1);
    const r0 = clamp(Math.floor(probeY / ts), 0, this.rows - 1);
    const directTile = this.tiles[r0]?.[c0];
    if (directTile && directTile.solid) {
      return { kind: 'tile', tile: directTile, x: directTile.cx, y: directTile.cy };
    }

    // 3. Fallback: pick best solid tile around player aligned with facing direction.
    const pr = clamp(Math.floor(p.y / ts), 0, this.rows - 1);
    const pc = clamp(Math.floor(p.x / ts), 0, this.cols - 1);
    let bestTile = null;
    let bestScore = -Infinity;
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if (dr === 0 && dc === 0) continue;
        const tile = this.tiles[pr + dr]?.[pc + dc];
        if (!tile || !tile.solid) continue;
        const cx = clamp(p.x, tile.x, tile.x + ts);
        const cy = clamp(p.y, tile.y, tile.y + ts);
        const dist = Math.hypot(p.x - cx, p.y - cy);
        if (dist > reach) continue;
        const dirLen = Math.hypot(tile.cx - p.x, tile.cy - p.y) || 1;
        const dot = ((tile.cx - p.x) * p.fx + (tile.cy - p.y) * p.fy) / dirLen;
        if (dot < 0.25) continue;
        const score = dot * 2 - dist / reach;
        if (score > bestScore) {
          bestScore = score;
          bestTile = tile;
        }
      }
    }
    return bestTile ? { kind: 'tile', tile: bestTile, x: bestTile.cx, y: bestTile.cy } : null;
  }

  _tryCombineHeldWithTarget(p, targetObj, getItem, setItem) {
    const held = p.held;
    const target = getItem();
    if (!held || !target) return false;

    // 1. Cooked soup pot + clean empty plate (either order).
    if (held.kind === 'pot' && held.state === 'cooked' && isPlateEmptyClean(target)) {
      target.dish = 'soup';
      resetPot(held);
      this.events.push({ type: 'plate_item', x: targetObj.x, y: targetObj.y });
      return true;
    }
    if (isPlateEmptyClean(held) && target.kind === 'pot' && target.state === 'cooked') {
      held.dish = 'soup';
      resetPot(target);
      this.events.push({ type: 'plate_item', x: targetObj.x, y: targetObj.y });
      return true;
    }

    // 2. Pot + chopped soup ingredient (either order).
    const heldToken = getReadyIngredientToken(held);
    const targetToken = getReadyIngredientToken(target);
    if (heldToken && target.kind === 'pot' && addIngredientToPot(target, heldToken)) {
      p.held = null;
      this.events.push({ type: 'pot_add', x: targetObj.x, y: targetObj.y });
      return true;
    }
    if (targetToken && held.kind === 'pot' && addIngredientToPot(held, targetToken)) {
      setItem(null);
      this.events.push({ type: 'pot_add', x: targetObj.x, y: targetObj.y });
      return true;
    }

    // 3. Clean plate + ready food ingredient (either order).
    if (heldToken && target.kind === 'plate' && addTokenToPlate(target, heldToken)) {
      p.held = null;
      this.events.push({ type: 'plate_item', x: targetObj.x, y: targetObj.y });
      return true;
    }
    if (targetToken && held.kind === 'plate' && addTokenToPlate(held, targetToken)) {
      setItem(null);
      this.events.push({ type: 'plate_item', x: targetObj.x, y: targetObj.y });
      return true;
    }

    // 4. Swap items if both are incompatible and target counter accepts held item.
    return false;
  }

  _canPlaceOnStove(item) {
    if (!item) return false;
    if (item.kind === 'pot') return true;
    return item.kind === 'ingredient' && item.type === 'meat' && item.state !== 'raw';
  }

  _serveDish(p, plate, serveTile) {
    const matchIdx = this.orders.findIndex((o) => o.recipeId === plate.dish);
    const scCfg = this.cfg.scoring;

    if (matchIdx >= 0) {
      const order = this.orders.splice(matchIdx, 1)[0];
      const base = scCfg.basePoints[order.recipeId] || 30;
      const ratio = order.totalTime > 0 ? order.timeLeft / order.totalTime : 0;
      let tip = 0;
      if (ratio >= scCfg.fastTipThreshold) tip = scCfg.fastTipBonus;
      else if (ratio >= scCfg.mediumTipThreshold) tip = scCfg.mediumTipBonus;

      const gained = base + tip;
      this.score = Math.max(scCfg.minScore, this.score + gained);
      this.ordersSuccess += 1;
      this.pendingDirtyReturns.push(this.cfg.timings.dirtyPlateReturnSec);
      p.held = null;
      this.events.push({
        type: 'serve_ok',
        playerId: p.id,
        recipeId: order.recipeId,
        points: gained,
        tip,
        x: serveTile.cx,
        y: serveTile.cy
      });

      if (this.orders.length === 0) {
        this.orderSpawnTimer = Math.min(this.orderSpawnTimer, this.cfg.orders.emptyRefillDelaySec);
      }
      return true;
    }

    // Dish served does not match any active order (incomplete assembly or wrong recipe).
    this.score = Math.max(scCfg.minScore, this.score + scCfg.wrongDishPenalty);
    this.ordersFailed += 1;
    this.pendingDirtyReturns.push(this.cfg.timings.dirtyPlateReturnSec);
    p.held = null;
    this.events.push({
      type: 'serve_fail',
      playerId: p.id,
      points: scCfg.wrongDishPenalty,
      x: serveTile.cx,
      y: serveTile.cy
    });
    return true;
  }

  handleGrab(p) {
    const target = this.findTargetForPlayer(p);
    if (!target) return false;

    if (target.kind === 'moving') {
      const mc = target.counter;
      if (!p.held && mc.item) {
        p.held = mc.item;
        mc.item = null;
        this.events.push({ type: 'grab', x: mc.cx, y: mc.cy });
        return true;
      }
      if (p.held && !mc.item) {
        mc.item = p.held;
        p.held = null;
        this.events.push({ type: 'drop', x: mc.cx, y: mc.cy });
        return true;
      }
      if (p.held && mc.item) {
        return this._tryCombineHeldWithTarget(p, target, () => mc.item, (v) => { mc.item = v; });
      }
      return false;
    }

    const tile = target.tile;
    const ch = tile.ch;

    // Trash Bin (T): dispose burnt/unwanted ingredients, or rinse food off clean pot/plate without losing tools.
    if (ch === 'T') {
      if (!p.held) return false;
      if (p.held.kind === 'ingredient') {
        p.held = null;
        this.events.push({ type: 'trash', x: tile.cx, y: tile.cy });
        return true;
      }
      if (p.held.kind === 'pot' && !potIsCleanEmpty(p.held)) {
        resetPot(p.held);
        this.events.push({ type: 'trash', x: tile.cx, y: tile.cy });
        return true;
      }
      if (p.held.kind === 'plate' && !p.held.dirty && !isPlateEmptyClean(p.held)) {
        clearPlateFood(p.held);
        this.events.push({ type: 'trash', x: tile.cx, y: tile.cy });
        return true;
      }
      return false;
    }

    // Serving Window (D): accept any clean plate that has a completed dish.
    if (ch === 'D') {
      if (p.held && p.held.kind === 'plate' && !p.held.dirty && p.held.dish) {
        return this._serveDish(p, p.held, tile);
      }
      return false;
    }

    // Clean Plate Rack (P): grab clean plate, return clean empty plate, or plate food directly using a stack plate.
    if (ch === 'P') {
      if (!p.held && tile.cleanPlates > 0) {
        tile.cleanPlates -= 1;
        p.held = createPlateItem(false);
        this.events.push({ type: 'grab', x: tile.cx, y: tile.cy });
        return true;
      }
      if (p.held && isPlateEmptyClean(p.held)) {
        tile.cleanPlates += 1;
        p.held = null;
        this.events.push({ type: 'drop', x: tile.cx, y: tile.cy });
        return true;
      }
      const token = getReadyIngredientToken(p.held);
      if (token && tile.cleanPlates > 0) {
        const plate = createPlateItem(false);
        if (addTokenToPlate(plate, token)) {
          tile.cleanPlates -= 1;
          p.held = plate;
          this.events.push({ type: 'plate_item', x: tile.cx, y: tile.cy });
          return true;
        }
      }
      return false;
    }

    // Dirty Plate Return (R): pick up dirty plate.
    if (ch === 'R') {
      if (!p.held && tile.dirtyPlates > 0) {
        tile.dirtyPlates -= 1;
        p.held = createPlateItem(true);
        this.events.push({ type: 'grab', x: tile.cx, y: tile.cy });
        return true;
      }
      return false;
    }

    // Sink (W): drop dirty plate in sink to be washed with AKSI.
    if (ch === 'W') {
      if (p.held && p.held.kind === 'plate' && p.held.dirty) {
        tile.dirtyPlates += 1;
        p.held = null;
        this.events.push({ type: 'drop', x: tile.cx, y: tile.cy });
        return true;
      }
      return false;
    }

    // Ingredient Crates (L, M, O, K, U): spawn raw ingredient (or place bun directly onto a compatible plate).
    if (tile.crateType) {
      if (!p.held) {
        p.held = createIngredientItem(tile.crateType);
        this.events.push({ type: 'grab', x: tile.cx, y: tile.cy });
        return true;
      }
      if (tile.crateType === 'bun' && p.held.kind === 'plate' && addTokenToPlate(p.held, 'bun_ready')) {
        this.events.push({ type: 'plate_item', x: tile.cx, y: tile.cy });
        return true;
      }
      return false;
    }

    // Counters (C), Cutting Boards (B), Stoves (S, Q)
    if (ch === 'C' || ch === 'B' || ch === 'S' || ch === 'Q') {
      if (!p.held && tile.item) {
        p.held = tile.item;
        tile.item = null;
        this.events.push({ type: 'grab', x: tile.cx, y: tile.cy });
        return true;
      }
      if (p.held && !tile.item) {
        if ((ch === 'S' || ch === 'Q') && !this._canPlaceOnStove(p.held)) {
          return false;
        }
        tile.item = p.held;
        p.held = null;
        this.events.push({ type: 'drop', x: tile.cx, y: tile.cy });
        return true;
      }
      if (p.held && tile.item) {
        return this._tryCombineHeldWithTarget(p, target, () => tile.item, (v) => { tile.item = v; });
      }
    }

    return false;
  }

  handleHoldAction(p, dt) {
    if (!p.connected || p.held) return false;
    const target = this.findTargetForPlayer(p);
    if (!target || target.kind !== 'tile') return false;
    const tile = target.tile;

    // Chopping at Cutting Board (B)
    if (tile.ch === 'B' && tile.item && tile.item.kind === 'ingredient' && tile.item.state === 'raw' && tile.item.type !== 'bun') {
      tile.item.chopProgress += dt / this.cfg.timings.chopSec;
      p.workFeedbackTimer -= dt;
      if (p.workFeedbackTimer <= 0) {
        p.workFeedbackTimer = 0.28;
        this.events.push({ type: 'chop_tick', x: tile.cx, y: tile.cy });
      }
      if (tile.item.chopProgress >= 1) {
        tile.item.chopProgress = 1;
        tile.item.state = 'chopped';
        this.events.push({ type: 'chop_done', playerId: p.id, x: tile.cx, y: tile.cy });
      }
      return true;
    }

    // Washing dirty plates at Sink (W)
    if (tile.ch === 'W' && tile.dirtyPlates > 0) {
      tile.washProgress += dt / this.cfg.timings.washSec;
      p.workFeedbackTimer -= dt;
      if (p.workFeedbackTimer <= 0) {
        p.workFeedbackTimer = 0.34;
        this.events.push({ type: 'wash_tick', x: tile.cx, y: tile.cy });
      }
      if (tile.washProgress >= 1) {
        tile.washProgress = 0;
        tile.dirtyPlates -= 1;
        if (this.cleanPlateTile) {
          this.cleanPlateTile.cleanPlates += 1;
        }
        this.events.push({ type: 'wash_done', playerId: p.id, x: tile.cx, y: tile.cy });
      }
      return true;
    }

    return false;
  }

  _updateStoves(dt) {
    const t = this.cfg.timings;
    for (const tile of this.stoves) {
      const item = tile.item;
      if (!item) continue;

      if (item.kind === 'pot' && (item.state === 'cooking' || item.state === 'cooked')) {
        item.cookTime += dt;
        const { doneAt, warnAt, burnAt } = this._getBurnTimings(t.cookPotSec);

        if (item.cookTime >= burnAt && item.state !== 'burnt') {
          item.state = 'burnt';
          item.warnState = 'burnt';
          this.events.push({ type: 'burnt', x: tile.cx, y: tile.cy });
        } else if (item.cookTime >= warnAt && item.warnState === 'none') {
          item.warnState = 'warn';
          this.events.push({ type: 'burn_warn', x: tile.cx, y: tile.cy });
        } else if (item.cookTime >= doneAt && item.state === 'cooking') {
          item.state = 'cooked';
          this.events.push({ type: 'cook_done', x: tile.cx, y: tile.cy });
        }
      } else if (item.kind === 'ingredient' && item.type === 'meat' && (item.state === 'chopped' || item.state === 'cooked')) {
        item.cookTime += dt;
        const { doneAt, warnAt, burnAt } = this._getBurnTimings(t.cookPanSec);

        if (item.cookTime >= burnAt && item.state !== 'burnt') {
          item.state = 'burnt';
          item.warnState = 'burnt';
          this.events.push({ type: 'burnt', x: tile.cx, y: tile.cy });
        } else if (item.cookTime >= warnAt && item.warnState === 'none') {
          item.warnState = 'warn';
          this.events.push({ type: 'burn_warn', x: tile.cx, y: tile.cy });
        } else if (item.cookTime >= doneAt && item.state === 'chopped') {
          item.state = 'cooked';
          this.events.push({ type: 'cook_done', x: tile.cx, y: tile.cy });
        }
      }
    }
  }

  _resolveStaticWallsForPlayer(p) {
    const r = this.cfg.player.radius;
    const ts = this.tileSize;
    p.x = clamp(p.x, r, this.worldW - r);
    p.y = clamp(p.y, r, this.worldH - r);

    const minC = clamp(Math.floor((p.x - r) / ts) - 1, 0, this.cols - 1);
    const maxC = clamp(Math.floor((p.x + r) / ts) + 1, 0, this.cols - 1);
    const minR = clamp(Math.floor((p.y - r) / ts) - 1, 0, this.rows - 1);
    const maxR = clamp(Math.floor((p.y + r) / ts) + 1, 0, this.rows - 1);

    for (let row = minR; row <= maxR; row += 1) {
      for (let col = minC; col <= maxC; col += 1) {
        const tile = this.tiles[row][col];
        if (tile && tile.solid) {
          resolveCircleRect(p, tile.x, tile.y, ts, ts, r);
        }
      }
    }
  }

  _updatePlayersAndCollisions(dt) {
    const pCfg = this.cfg.player;
    const r = pCfg.radius;
    const blend = clamp(pCfg.accel * dt, 0, 1);

    for (const p of this.players) {
      if (p.bumpCooldown > 0) p.bumpCooldown = Math.max(0, p.bumpCooldown - dt);

      if (!p.connected) {
        p.vx = 0;
        p.vy = 0;
      } else {
        let ix = p.input.x;
        let iy = p.input.y;
        const mag = Math.hypot(ix, iy);
        if (mag > 1) {
          ix /= mag;
          iy /= mag;
        }
        if (mag > 0.14) {
          const flen = Math.hypot(ix, iy);
          p.fx = ix / flen;
          p.fy = iy / flen;
        }
        const tvx = ix * pCfg.moveSpeed;
        const tvy = iy * pCfg.moveSpeed;
        p.vx += (tvx - p.vx) * blend;
        p.vy += (tvy - p.vy) * blend;

        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }

      this._resolveStaticWallsForPlayer(p);
      for (const mc of this.movingCounters) {
        resolveCircleRect(p, mc.x, mc.y, mc.w, mc.h, r);
      }
      this._resolveStaticWallsForPlayer(p);
    }

    // Player-vs-player separation with gentle elastic bump impulse.
    for (let i = 0; i < this.players.length; i += 1) {
      const a = this.players[i];
      for (let j = i + 1; j < this.players.length; j += 1) {
        const b = this.players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = r * 2;
        const distSq = dx * dx + dy * dy;
        if (distSq >= minDist * minDist) continue;

        const dist = distSq > 0.0001 ? Math.sqrt(distSq) : 0.01;
        const nx = distSq > 0.0001 ? dx / dist : 1;
        const ny = distSq > 0.0001 ? dy / dist : 0;
        const overlap = minDist - dist;

        if (a.connected && b.connected) {
          a.x -= nx * overlap * 0.5;
          a.y -= ny * overlap * 0.5;
          b.x += nx * overlap * 0.5;
          b.y += ny * overlap * 0.5;
          if (a.bumpCooldown <= 0 && b.bumpCooldown <= 0) {
            a.vx -= nx * pCfg.bumpPush;
            a.vy -= ny * pCfg.bumpPush;
            b.vx += nx * pCfg.bumpPush;
            b.vy += ny * pCfg.bumpPush;
            a.bumpCooldown = pCfg.bumpCooldownSec;
            b.bumpCooldown = pCfg.bumpCooldownSec;
          }
        } else if (a.connected && !b.connected) {
          a.x -= nx * overlap;
          a.y -= ny * overlap;
        } else if (!a.connected && b.connected) {
          b.x += nx * overlap;
          b.y += ny * overlap;
        }
      }
    }

    // Final safety clamp against counters after player separation.
    for (const p of this.players) {
      this._resolveStaticWallsForPlayer(p);
      for (const mc of this.movingCounters) {
        resolveCircleRect(p, mc.x, mc.y, mc.w, mc.h, r);
      }
      this._resolveStaticWallsForPlayer(p);

      if (p.connected) {
        if (p.input.grab && !p.prevGrab) {
          this.handleGrab(p);
        }
        if (p.input.action) {
          this.handleHoldAction(p, dt);
        } else {
          p.workFeedbackTimer = 0;
        }
      }
      p.prevGrab = Boolean(p.input.grab);
    }
  }

  _updateOrdersAndPlates(dt) {
    // Return dirty plates back to R after serving delay.
    for (let i = this.pendingDirtyReturns.length - 1; i >= 0; i -= 1) {
      this.pendingDirtyReturns[i] -= dt;
      if (this.pendingDirtyReturns[i] <= 0) {
        this.pendingDirtyReturns.splice(i, 1);
        if (this.dirtyPlateTile) {
          this.dirtyPlateTile.dirtyPlates += 1;
          this.events.push({ type: 'dirty_return', x: this.dirtyPlateTile.cx, y: this.dirtyPlateTile.cy });
        }
      }
    }

    // Tick active order timers & apply expiry penalty.
    for (let i = this.orders.length - 1; i >= 0; i -= 1) {
      const ord = this.orders[i];
      ord.timeLeft -= dt;
      if (ord.timeLeft <= 0) {
        this.orders.splice(i, 1);
        const pen = this.cfg.scoring.expiredOrderPenalty;
        this.score = Math.max(this.cfg.scoring.minScore, this.score + pen);
        this.ordersFailed += 1;
        this.events.push({ type: 'order_expired', orderId: ord.id, recipeId: ord.recipeId, points: pen });
      }
    }

    // Spawn new orders based on level & player count cadence.
    this.orderSpawnTimer -= dt;
    const maxOrders = this._getMaxActiveOrders();
    if (this.orders.length === 0 && this.orderSpawnTimer > this.cfg.orders.emptyRefillDelaySec) {
      this.orderSpawnTimer = this.cfg.orders.emptyRefillDelaySec;
    }
    if (this.orderSpawnTimer <= 0) {
      if (this.orders.length < maxOrders) {
        this._spawnOrder();
      }
      this.orderSpawnTimer = this._getSpawnIntervalSec();
    }
  }

  step(dt) {
    if (this.finished) return;
    const safeDt = Math.min(0.05, Math.max(0.0001, dt));
    this.elapsedSec += safeDt;
    this.timeLeft = Math.max(0, this.timeLeft - safeDt);

    for (const mc of this.movingCounters) {
      this._updateMovingCounterPos(mc, this.elapsedSec);
    }

    this._updatePlayersAndCollisions(safeDt);
    this._updateStoves(safeDt);
    this._updateOrdersAndPlates(safeDt);

    if (this.timeLeft <= 0) {
      this.finished = true;
      this.events.push({ type: 'round_end', score: this.score });
    }
  }

  computeStars() {
    const thresholds = this.cfg.starThresholdsByMap[this.mapDef.id] || [60, 140, 230];
    let stars = 0;
    for (let i = 0; i < thresholds.length; i += 1) {
      if (this.score >= thresholds[i]) stars = i + 1;
    }
    return stars;
  }

  getSummary() {
    const stars = this.computeStars();
    const thresholds = this.cfg.starThresholdsByMap[this.mapDef.id] || [60, 140, 230];
    return {
      mapId: this.mapDef.id,
      mapName: this.mapDef.name,
      level: this.levelNumber,
      hasNextLevel: this.hasNextLevel,
      score: this.score,
      stars,
      thresholds,
      ordersSuccess: this.ordersSuccess,
      ordersFailed: this.ordersFailed,
      sessionPoints: this.cfg.scoring.sessionPointsByStars[stars] ?? 5
    };
  }

  _resolveTargetGrabHint(p, target) {
    if (!target) return 'Ambil / Taruh';
    const tile = target.kind === 'tile' ? target.tile : null;
    const item = tile ? tile.item : target.counter?.item || null;

    if (tile) {
      if (tile.ch === 'D' && p.held?.kind === 'plate' && !p.held.dirty && p.held.dish) return 'SAJIKAN!';
      if (tile.ch === 'T' && p.held) return 'BUANG';
      if (tile.ch === 'W' && p.held?.kind === 'plate' && p.held.dirty) return 'TARUH DI CUCI';
      if (tile.ch === 'P') {
        if (!p.held && tile.cleanPlates > 0) return 'AMBIL PIRING';
        if (getReadyIngredientToken(p.held) && tile.cleanPlates > 0) return 'TARUH KE PIRING';
      }
      if (tile.ch === 'R' && !p.held && tile.dirtyPlates > 0) return 'AMBIL KOTOR';
      if (tile.crateType) {
        if (!p.held) {
          const info = DAPUR_INGREDIENTS[tile.crateType];
          return info ? `AMBIL ${info.shortName.toUpperCase()}` : 'AMBIL';
        }
        if (tile.crateType === 'bun' && p.held.kind === 'plate' && canAddTokenToPlate(p.held, 'bun_ready')) {
          return 'TAMBAH ROTI';
        }
      }
    }

    if (p.held && item) {
      if ((p.held.kind === 'pot' && p.held.state === 'cooked' && isPlateEmptyClean(item)) ||
          (isPlateEmptyClean(p.held) && item.kind === 'pot' && item.state === 'cooked')) {
        return 'TUANG SUP!';
      }
      const heldTok = getReadyIngredientToken(p.held);
      const itemTok = getReadyIngredientToken(item);
      if (heldTok && item.kind === 'pot' && canAcceptSoupIngredient(item, heldTok)) return 'MASUK KE PANCI';
      if (itemTok && p.held.kind === 'pot' && canAcceptSoupIngredient(p.held, itemTok)) return 'MASUK KE PANCI';
      if (heldTok && item.kind === 'plate' && canAddTokenToPlate(item, heldTok)) return 'TARUH KE PIRING';
      if (itemTok && p.held.kind === 'plate' && canAddTokenToPlate(p.held, itemTok)) return 'AMBIL KE PIRING';
    }

    if (!p.held && item) {
      if (item.kind === 'pot') return 'AMBIL PANCI';
      if (item.kind === 'plate') return 'AMBIL PIRING';
      return 'AMBIL';
    }

    if (p.held && !item) {
      if (tile && (tile.ch === 'S' || tile.ch === 'Q')) {
        if (!this._canPlaceOnStove(p.held)) return 'Bukan Kompor';
        return p.held.kind === 'ingredient' ? 'MASAK DI KOMPOR' : 'TARUH PANCI';
      }
      if (tile && tile.ch === 'B' && p.held.kind === 'ingredient' && p.held.state === 'raw' && p.held.type !== 'bun') {
        return 'TARUH DI POTONG';
      }
      if (!tile || tile.ch === 'C' || tile.ch === 'B') return 'TARUH';
    }
    return 'Ambil / Taruh';
  }

  /** Returns a one-line next-step cooking guide during the first few orders to help new players. */
  getLiveHint() {
    if (this.ordersSuccess >= (this.cfg.timings.liveHintUntilServed ?? 2)) {
      return '';
    }
    const items = [];
    for (let r = 0; r < this.rows; r += 1) {
      for (let c = 0; c < this.cols; c += 1) {
        const tile = this.tiles[r][c];
        if (tile.item) items.push({ tile, item: tile.item });
      }
    }
    for (const mc of this.movingCounters) {
      if (mc.item) items.push({ tile: null, item: mc.item });
    }

    const hasBurnt = items.some((x) => x.item.state === 'burnt') ||
      this.players.some((p) => p.held && p.held.state === 'burnt');
    if (hasBurnt) {
      return 'Ada masakan GOSONG! Ambil lalu buang di tempat BUANG agar bisa dipakai lagi.';
    }
    if (this.players.some((p) => p.held?.kind === 'plate' && !p.held.dirty && p.held.dish)) {
      return 'Hidangan sudah siap! Bawa piring ke kotak kuning SAJI lalu tekan AMBIL / TARUH.';
    }
    if (items.some((x) => x.item.kind === 'pot' && x.item.state === 'cooked')) {
      return 'Sup sudah matang! Ambil PIRING bersih lalu tekan AMBIL / TARUH ke PANCI untuk menuang.';
    }
    if (items.some((x) => x.tile?.ch === 'B' && x.item.kind === 'ingredient' && x.item.state === 'raw' && x.item.type !== 'bun')) {
      return 'Ada bahan di papan POTONG! Berdiri di depannya (tangan kosong) lalu tahan tombol AKSI.';
    }
    if (this.players.some((p) => p.held?.kind === 'ingredient' && p.held.state === 'raw' && p.held.type !== 'bun')) {
      return 'Bawa bahan ke papan POTONG, taruh, lalu tahan tombol AKSI untuk memotong.';
    }
    if (this.players.some((p) => p.held?.kind === 'ingredient' && p.held.type === 'meat' && p.held.state === 'chopped')) {
      return 'Daging sudah dipotong! Taruh di KOMPOR untuk dimasak menjadi patty.';
    }
    const hasReadyPiece = items.some((x) => Boolean(getReadyIngredientToken(x.item))) ||
      this.players.some((p) => Boolean(getReadyIngredientToken(p.held)));
    if (hasReadyPiece) {
      return 'Bahan siap dirakit! Ambil PIRING untuk Salad/Burger, atau masukkan Bawang + Tomat ke PANCI untuk Sup.';
    }
    const hasDirty = (this.dirtyPlateTile && this.dirtyPlateTile.dirtyPlates > 0) ||
      this.tiles.some((row) => row.some((t) => t.ch === 'W' && t.dirtyPlates > 0));
    if (hasDirty) {
      return 'Ada piring kotor! Bawa dari KOTOR ke bak CUCI, lalu tahan tombol AKSI.';
    }

    const first = this.orders[0];
    if (first?.recipeId === 'salad') {
      return 'Pesanan SALAD: Ambil SELADA & TOMAT -> potong di POTONG (tahan AKSI) -> gabung di PIRING -> SAJI!';
    }
    if (first?.recipeId === 'soup') {
      return 'Pesanan SUP: Potong BAWANG & TOMAT -> masukkan ke PANCI di KOMPOR -> tuang ke PIRING -> SAJI!';
    }
    if (first?.recipeId === 'burger') {
      return 'Pesanan BURGER: Potong & masak DAGING di KOMPOR + potong SELADA + ROTI -> rakit di PIRING -> SAJI!';
    }
    return 'Ambil bahan sesuai kartu pesanan di atas, olah di dapur, lalu sajikan di loket SAJI!';
  }

  getControllerState(playerId) {
    const p = this.players.find((pl) => pl.id === playerId);
    if (!p) return null;

    let actionHint = 'Potong / Cuci';
    let canAction = false;

    const target = this.findTargetForPlayer(p);
    if (target && target.kind === 'tile') {
      const tile = target.tile;
      if (tile.ch === 'B' && tile.item?.kind === 'ingredient' && tile.item.state === 'raw' && tile.item.type !== 'bun' && !p.held) {
        actionHint = 'TAHAN: POTONG!';
        canAction = true;
      } else if (tile.ch === 'W' && tile.dirtyPlates > 0 && !p.held) {
        actionHint = 'TAHAN: CUCI!';
        canAction = true;
      }
    }

    let holdingLabel = formatHeldItemLabel(p.held);
    if (p.held?.kind === 'plate' && !p.held.dirty && p.held.dish) {
      holdingLabel = `${holdingLabel} -> SAJI`;
    }

    return {
      holdingLabel,
      score: this.score,
      timeLeftSec: Math.ceil(this.timeLeft),
      grabHint: this._resolveTargetGrabHint(p, target),
      actionHint,
      canAction
    };
  }
}
