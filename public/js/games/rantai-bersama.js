import { RANTAI_CONFIG } from './rantai-config.js';
import { buildRantaiLevel } from './rantai-level.js';

const CAT_WORLD = 0x0001;
const CAT_PLAYER = 0x0002;
const CAT_CHAIN = 0x0004;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function formatMMSS(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function createAudioFx(audioBus) {
  const ac = audioBus && audioBus.ctx ? audioBus.ctx : null;
  function tone(freq, endFreq, dur, type = 'triangle', gainPeak = 0.08) {
    if (!audioBus || !ac) return;
    try {
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq > 0 && endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(audioBus.out);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch {
      // Abaikan error WebAudio jika audio context belum aktif.
    }
  }
  return {
    jump: () => tone(240, 480, 0.12, 'triangle', 0.08),
    grab: () => tone(190, 260, 0.07, 'square', 0.05),
    checkpoint: () => {
      tone(523, 659, 0.14, 'triangle', 0.09);
      setTimeout(() => tone(659, 880, 0.18, 'triangle', 0.08), 80);
    },
    lavaReset: () => tone(260, 110, 0.34, 'sawtooth', 0.09),
    win: () => {
      tone(523, 523, 0.14, 'triangle', 0.09);
      setTimeout(() => tone(659, 659, 0.14, 'triangle', 0.09), 110);
      setTimeout(() => tone(784, 1046, 0.28, 'triangle', 0.1), 220);
    }
  };
}

// Game panjat vertikal kooperatif berantai 2-4 pemain berbasis Matter.js.
class RantaiBersamaGame {
  constructor() {
    this.id = 'rantai-bersama';
    this.name = 'RANTAI BERSAMA';
    this.Matter = null;
    this.ctx = null;
    this.canvas = null;
    this.g = null;
    this.fx = null;

    this.engine = null;
    this.level = null;
    this.platforms = [];
    this.walls = [];
    this.players = [];
    this.chains = [];

    this.running = false;
    this.paused = false;
    this.finished = false;
    this.destroyed = false;

    this.elapsedSec = 0;
    this.simTime = 0;
    this.accumulator = 0;
    this.fallCount = 0;
    this.currentCpIndex = 0;
    this.lavaY = 0;
    this.lavaResetTimer = 0;
    this.lavaVictimId = null;
    this.bannerText = '';
    this.bannerTimer = 0;
    this.winTimer = 0;
    this.stateSyncAccum = 0;

    this.camX = RANTAI_CONFIG.world.width * 0.5;
    this.camY = -180;
    this.camZoom = 1;
    this.viewW = 1280;
    this.viewH = 720;
    this.dpr = 1;

    this.hudRefs = null;
    this.lastHudSig = '';
    this.keyState = { left: false, right: false, jump: false, grab: false };
    this.boundKeyDown = null;
    this.boundKeyUp = null;
    this.boundResize = null;
  }

  async init(ctx) {
    this.Matter = window.Matter;
    if (!this.Matter) {
      throw new Error('Matter.js belum dimuat di halaman utama.');
    }

    this.ctx = ctx;
    this.canvas = ctx.canvas;
    this.g = this.canvas.getContext('2d');
    this.fx = createAudioFx(ctx.audio);

    this.destroyed = false;
    this.finished = false;
    this.paused = false;
    this.elapsedSec = 0;
    this.simTime = 0;
    this.accumulator = 0;
    this.fallCount = 0;
    this.currentCpIndex = 0;
    this.lavaResetTimer = 0;
    this.lavaVictimId = null;
    this.winTimer = 0;
    this.stateSyncAccum = 0;

    this.buildWorld();
    this.spawnPlayers(ctx.players || []);
    this.buildHud();
    this.bindEvents();
    this.resizeCanvas();
    this.snapCamera();
  }

  buildWorld() {
    const { Engine, Bodies, Composite } = this.Matter;
    const cfg = RANTAI_CONFIG;
    this.level = buildRantaiLevel(cfg);

    this.engine = Engine.create({
      gravity: { x: 0, y: cfg.physics.gravityY },
      positionIterations: cfg.physics.positionIterations,
      velocityIterations: cfg.physics.velocityIterations,
      constraintIterations: cfg.physics.constraintIterations
    });

    const wt = cfg.world.wallThickness;
    const worldW = cfg.world.width;
    const totalH = Math.abs(cfg.world.ceilingY) + 400;
    const wallCenterY = cfg.world.ceilingY + totalH * 0.5;

    const leftWall = Bodies.rectangle(wt * 0.5, wallCenterY, wt, totalH, {
      isStatic: true,
      friction: 0.05,
      restitution: 0.02,
      collisionFilter: { category: CAT_WORLD, mask: CAT_PLAYER }
    });
    const rightWall = Bodies.rectangle(worldW - wt * 0.5, wallCenterY, wt, totalH, {
      isStatic: true,
      friction: 0.05,
      restitution: 0.02,
      collisionFilter: { category: CAT_WORLD, mask: CAT_PLAYER }
    });
    const ceiling = Bodies.rectangle(worldW * 0.5, cfg.world.ceilingY - 30, worldW, 60, {
      isStatic: true,
      collisionFilter: { category: CAT_WORLD, mask: CAT_PLAYER }
    });
    this.walls = [leftWall, rightWall, ceiling];
    Composite.add(this.engine.world, this.walls);

    this.platforms = this.level.platforms.map((def) => {
      const body = Bodies.rectangle(def.x + def.w * 0.5, def.y + def.h * 0.5, def.w, def.h, {
        isStatic: true,
        friction: 0.04,
        restitution: 0.02,
        collisionFilter: { category: CAT_WORLD, mask: CAT_PLAYER }
      });
      Composite.add(this.engine.world, body);
      return {
        def,
        body,
        x: def.x,
        y: def.y,
        w: def.w,
        h: def.h,
        dx: 0,
        dy: 0
      };
    });

    this.lavaY = this.level.startFloorY + cfg.lava.startOffsetPx;
    this.showBanner('PANJAT KE PUNCAK! JANGAN BIARKAN LAVA MENYAPU', 2.8);
  }

  spawnPlayers(playerDefs) {
    const { Bodies, Body, Composite } = this.Matter;
    const cfg = RANTAI_CONFIG;
    const list = playerDefs.slice(0, 4);
    const cp = this.level.checkpoints[0];
    const spacing = 42;
    const startX = cp.x - ((list.length - 1) * spacing) * 0.5;
    const spawnY = cp.y - cfg.player.radius - 2;

    this.players = list.map((src, idx) => {
      const body = Bodies.circle(startX + idx * spacing, spawnY, cfg.player.radius, {
        density: cfg.player.density,
        friction: cfg.player.friction,
        frictionAir: cfg.player.frictionAir,
        frictionStatic: 0,
        restitution: cfg.player.restitution,
        collisionFilter: { category: CAT_PLAYER, mask: CAT_WORLD }
      });
      Body.setInertia(body, Infinity);
      Composite.add(this.engine.world, body);

      return {
        id: src.id,
        slot: Number.isInteger(src.slot) ? src.slot : idx,
        name: src.name || `Pemain ${idx + 1}`,
        color: src.color || '#FF5A5F',
        connected: src.connected !== false,
        reconnectDeadline: Number(src.reconnectDeadline) || 0,
        body,
        input: { left: false, right: false, jump: false, grab: false },
        prevJumpHeld: false,
        prevGrabHeld: false,
        usedKeyboard: false,
        grounded: true,
        groundPlat: null,
        coyoteMs: 0,
        jumpBufferMs: 0,
        grab: null,
        swept: false,
        facing: 1,
        jumpAnim: 0
      };
    });

    this.rebuildAllChains();
  }

  rebuildAllChains() {
    const { Bodies, Body, Composite, Constraint } = this.Matter;
    const cfg = RANTAI_CONFIG;

    for (const ch of this.chains) {
      for (const c of ch.constraints) Composite.remove(this.engine.world, c);
      for (const lb of ch.links) Composite.remove(this.engine.world, lb);
    }
    this.chains = [];

    const segs = cfg.chain.segmentsPerLink;
    const joints = segs + 1;
    const segLen = cfg.chain.chainLengthPx / joints;

    for (let i = 0; i < this.players.length - 1; i += 1) {
      const pA = this.players[i];
      const pB = this.players[i + 1];
      const links = [];
      const constraints = [];

      for (let s = 1; s <= segs; s += 1) {
        const u = s / joints;
        const lx = pA.body.position.x + (pB.body.position.x - pA.body.position.x) * u;
        const ly = pA.body.position.y + (pB.body.position.y - pA.body.position.y) * u + Math.sin(u * Math.PI) * 10;
        const link = Bodies.circle(lx, ly, cfg.chain.linkRadius, {
          density: cfg.chain.linkDensity,
          frictionAir: cfg.chain.linkFrictionAir,
          restitution: 0,
          collisionFilter: { category: CAT_CHAIN, mask: 0 }
        });
        Body.setInertia(link, Infinity);
        Composite.add(this.engine.world, link);
        links.push(link);
      }

      const nodes = [pA.body, ...links, pB.body];
      for (let j = 0; j < nodes.length - 1; j += 1) {
        const c = Constraint.create({
          bodyA: nodes[j],
          bodyB: nodes[j + 1],
          length: segLen,
          stiffness: cfg.chain.linkStiffness,
          damping: cfg.chain.linkDamping
        });
        Composite.add(this.engine.world, c);
        constraints.push(c);
      }

      this.chains.push({ pA, pB, links, constraints, tension: 0 });
    }
  }

  buildHud() {
    const host = this.ctx.hudContainer;
    if (!host) return;
    host.innerHTML = '';

    const bar = document.createElement('div');
    bar.className = 'rb-hud-bar';
    bar.style.cssText = [
      'position:absolute', 'top:10px', 'left:12px', 'right:12px', 'z-index:8',
      'display:flex', 'align-items:center', 'justify-content:space-between', 'gap:8px', 'flex-wrap:wrap',
      'pointer-events:none'
    ].join(';');

    const pillStyle = [
      'background:rgba(28,18,16,0.9)', 'color:#FFF4E6', 'border:2px solid #F5B73B',
      'border-radius:10px', 'padding:6px 12px', 'font-weight:800', 'font-size:0.9rem',
      'box-shadow:0 3px 0 #120B0A', 'font-family:var(--font-display,sans-serif)'
    ].join(';');

    const leftGroup = document.createElement('div');
    leftGroup.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;';

    const titlePill = document.createElement('span');
    titlePill.style.cssText = pillStyle;
    titlePill.textContent = 'RANTAI BERSAMA';

    const altPill = document.createElement('span');
    altPill.style.cssText = pillStyle;

    const cpPill = document.createElement('span');
    cpPill.style.cssText = pillStyle;

    const timerPill = document.createElement('span');
    timerPill.style.cssText = pillStyle;

    const fallPill = document.createElement('span');
    fallPill.style.cssText = pillStyle;

    const lavaPill = document.createElement('span');
    lavaPill.style.cssText = pillStyle;

    leftGroup.append(titlePill, altPill, cpPill, timerPill, fallPill, lavaPill);

    const restartBtn = document.createElement('button');
    restartBtn.type = 'button';
    restartBtn.textContent = 'Ulang Pos (R)';
    restartBtn.style.cssText = [
      'pointer-events:auto', 'cursor:pointer', 'min-height:36px', 'padding:6px 12px',
      'border-radius:10px', 'border:2px solid #191110', 'background:#D9822B',
      'color:#191110', 'font-weight:800', 'font-size:0.86rem', 'box-shadow:0 3px 0 #191110',
      'font-family:var(--font-display,sans-serif)'
    ].join(';');
    restartBtn.addEventListener('click', () => {
      if (!this.finished && !this.paused && this.lavaResetTimer <= 0) {
        this.respawnAtCheckpoint('ULANG DARI POS TERAKHIR');
      }
    });

    bar.append(leftGroup, restartBtn);
    host.appendChild(bar);
    this.hudRefs = { altPill, cpPill, timerPill, fallPill, lavaPill };
    this.updateHud();
  }

  bindEvents() {
    this.boundResize = () => this.resizeCanvas();
    window.addEventListener('resize', this.boundResize);

    const onKey = (e, down) => {
      if (this.destroyed || this.finished) return;
      if (e.key === 'r' || e.key === 'R') {
        if (down && !e.repeat && !this.paused && this.lavaResetTimer <= 0) {
          this.respawnAtCheckpoint('ULANG DARI POS TERAKHIR');
        }
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.keyState.left = down;
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.keyState.right = down;
      else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') this.keyState.jump = down;
      else if (e.key === 'Shift' || e.key === 'e' || e.key === 'E') this.keyState.grab = down;
      else return;

      if (this.players[0]) {
        this.players[0].usedKeyboard = true;
      }
    };

    this.boundKeyDown = (e) => onKey(e, true);
    this.boundKeyUp = (e) => onKey(e, false);
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
  }

  resizeCanvas() {
    if (!this.canvas || !this.g) return;
    const rect = this.canvas.parentElement
      ? this.canvas.parentElement.getBoundingClientRect()
      : { width: window.innerWidth, height: window.innerHeight };
    this.dpr = clamp(window.devicePixelRatio || 1, 1, 1.75);
    this.viewW = Math.max(320, Math.round(rect.width || window.innerWidth));
    this.viewH = Math.max(240, Math.round(rect.height || window.innerHeight));
    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);
    this.canvas.style.width = `${this.viewW}px`;
    this.canvas.style.height = `${this.viewH}px`;
  }

  snapCamera() {
    if (this.players.length === 0) return;
    let sumY = 0;
    let sumX = 0;
    for (const p of this.players) {
      sumX += p.body.position.x;
      sumY += p.body.position.y;
    }
    this.camX = sumX / this.players.length;
    this.camY = sumY / this.players.length - 80;
    this.camZoom = 1;
  }

  start() {
    this.running = true;
    this.paused = false;
  }

  pause() {
    this.paused = true;
  }

  resume() {
    this.paused = false;
  }

  onInput(playerId, input) {
    const p = this.players.find((item) => item.id === playerId);
    if (!p || !p.connected || !input) return;
    p.usedKeyboard = false;
    p.input.left = Boolean(input.left);
    p.input.right = Boolean(input.right);
    p.input.jump = Boolean(input.jump);
    p.input.grab = Boolean(input.grab);
  }

  // Sinkronkan status putus/sambung ulang (30 detik) dan hapus permanen jika slot dilepas server.
  onPlayersSync(sessionPlayers, activePlayerIds) {
    if (this.destroyed || this.players.length === 0) return;
    const map = new Map((sessionPlayers || []).filter(Boolean).map((p) => [p.id, p]));
    const activeSet = Array.isArray(activePlayerIds) ? new Set(activePlayerIds) : null;

    let removedAny = false;
    const kept = [];
    for (const p of this.players) {
      const serverPlayer = map.get(p.id);
      if (activeSet && !activeSet.has(p.id)) {
        this.releaseGrab(p);
        this.Matter.Composite.remove(this.engine.world, p.body);
        removedAny = true;
        continue;
      }
      if (serverPlayer) {
        p.connected = Boolean(serverPlayer.connected);
        p.reconnectDeadline = Number(serverPlayer.reconnectDeadline) || 0;
        p.name = serverPlayer.name || p.name;
        if (!p.connected) {
          p.input.left = false;
          p.input.right = false;
          p.input.jump = false;
          p.input.grab = false;
          this.releaseGrab(p);
        }
      }
      kept.push(p);
    }

    if (removedAny) {
      this.players = kept;
      this.rebuildAllChains();
    }
  }

  showBanner(text, sec = 2) {
    this.bannerText = text;
    this.bannerTimer = sec;
  }

  releaseGrab(p) {
    if (!p.grab) return;
    this.Matter.Composite.remove(this.engine.world, p.grab.constraint);
    p.grab = null;
  }

  findGrabSurface(p) {
    const cfg = RANTAI_CONFIG;
    const px = p.body.position.x;
    const py = p.body.position.y;
    const maxDist = cfg.player.radius + cfg.player.grabReachPx;
    let best = null;
    let bestScore = Infinity;

    for (const plat of this.platforms) {
      const left = plat.x;
      const right = plat.x + plat.w;
      const top = plat.y;
      const bottom = plat.y + plat.h;
      const cx = clamp(px, left, right);
      const cy = clamp(py, top, bottom);
      const dx = px - cx;
      const dy = py - cy;
      const dist = Math.hypot(dx, dy);

      if (dist > maxDist) continue;
      // Platform non-grip hanya bisa dipegang di tepi kiri/kanan atau sudut atas, bukan dari tengah atas lantai.
      if (plat.def.kind !== 'grip' && px > left + 12 && px < right - 12 && py < top) {
        continue;
      }

      const priorityBias = plat.def.kind === 'grip' ? -6 : 0;
      const score = dist + priorityBias;
      if (score < bestScore) {
        bestScore = score;
        let normalX = 0;
        if (px <= left + 8) normalX = -1;
        else if (px >= right - 8) normalX = 1;
        best = { plat, ax: cx, ay: cy, dist, normalX };
      }
    }

    return best;
  }

  attachGrab(p, target) {
    const { Constraint, Composite } = this.Matter;
    const cfg = RANTAI_CONFIG;
    const restLen = clamp(target.dist, cfg.player.radius * 0.7, cfg.player.radius + 3);
    const constraint = Constraint.create({
      pointA: { x: target.ax, y: target.ay },
      bodyB: p.body,
      pointB: { x: 0, y: 0 },
      length: restLen,
      stiffness: cfg.player.grabAnchorStiffness,
      damping: cfg.player.grabAnchorDamping
    });
    Composite.add(this.engine.world, constraint);
    p.grab = {
      constraint,
      plat: target.plat,
      normalX: target.normalX
    };
    this.fx.grab();
    this.ctx.net?.sendHaptic(p.id, 'grab');
  }

  updateMovingPlatforms(subDtSec) {
    const { Body } = this.Matter;
    this.simTime += subDtSec;

    for (const plat of this.platforms) {
      const d = plat.def;
      if (d.kind !== 'moving') continue;
      const prevX = plat.x;
      const prevY = plat.y;
      const span = Math.hypot(d.moveDx || 0, d.moveDy || 0) || 1;
      const omega = (d.moveSpeed || 50) / (0.5 * Math.PI * span);
      const u = 0.5 - 0.5 * Math.cos((d.phase || 0) + this.simTime * omega * Math.PI);
      const nextX = d.baseX + (d.moveDx || 0) * u;
      const nextY = d.baseY + (d.moveDy || 0) * u;

      plat.dx = nextX - prevX;
      plat.dy = nextY - prevY;
      plat.x = nextX;
      plat.y = nextY;

      Body.setPosition(plat.body, {
        x: nextX + plat.w * 0.5,
        y: nextY + plat.h * 0.5
      });
      Body.setVelocity(plat.body, { x: plat.dx, y: plat.dy });
    }
  }

  detectGroundForPlayer(p) {
    const r = RANTAI_CONFIG.player.radius;
    const px = p.body.position.x;
    const py = p.body.position.y;
    const vy = p.body.velocity.y;
    const footY = py + r;

    p.grounded = false;
    p.groundPlat = null;
    if (vy < -0.5) return;

    for (const plat of this.platforms) {
      const withinX = px >= plat.x - r * 0.48 && px <= plat.x + plat.w + r * 0.48;
      if (withinX && footY >= plat.y - 3 && footY <= plat.y + 6.5) {
        p.grounded = true;
        p.groundPlat = plat;
        return;
      }
    }
  }

  stepPlayersControl(subDtMs) {
    const { Body } = this.Matter;
    const cfg = RANTAI_CONFIG;

    for (let i = 0; i < this.players.length; i += 1) {
      const p = this.players[i];
      if (i === 0 && p.usedKeyboard && p.connected) {
        p.input.left = this.keyState.left;
        p.input.right = this.keyState.right;
        p.input.jump = this.keyState.jump;
        p.input.grab = this.keyState.grab;
      }

      if (p.jumpAnim > 0) p.jumpAnim = Math.max(0, p.jumpAnim - subDtMs / 1000);

      this.detectGroundForPlayer(p);

      // Bawa pemain dan pegangan ikut bergerak di atas platform berjalan.
      if (p.grounded && p.groundPlat && (p.groundPlat.dx !== 0 || p.groundPlat.dy !== 0)) {
        Body.setPosition(p.body, {
          x: p.body.position.x + p.groundPlat.dx,
          y: p.body.position.y + p.groundPlat.dy
        });
      }
      if (p.grab && p.grab.plat && (p.grab.plat.dx !== 0 || p.grab.plat.dy !== 0)) {
        p.grab.constraint.pointA.x += p.grab.plat.dx;
        p.grab.constraint.pointA.y += p.grab.plat.dy;
      }

      if (!p.connected || p.swept) {
        p.prevJumpHeld = false;
        p.prevGrabHeld = false;
        if (p.swept) {
          this.releaseGrab(p);
          Body.applyForce(p.body, p.body.position, {
            x: 0,
            y: -p.body.mass * cfg.lava.buoyancyAccel
          });
          Body.setVelocity(p.body, {
            x: p.body.velocity.x * cfg.lava.lavaDrag,
            y: p.body.velocity.y * cfg.lava.lavaDrag
          });
        }
        continue;
      }

      if (p.grounded) p.coyoteMs = cfg.player.coyoteMs;
      else p.coyoteMs = Math.max(0, p.coyoteMs - subDtMs);

      const jumpJustPressed = p.input.jump && !p.prevJumpHeld;
      p.prevJumpHeld = p.input.jump;
      if (jumpJustPressed) p.jumpBufferMs = cfg.player.jumpBufferMs;
      else p.jumpBufferMs = Math.max(0, p.jumpBufferMs - subDtMs);

      const moveDir = (p.input.right ? 1 : 0) - (p.input.left ? 1 : 0);
      if (moveDir !== 0) p.facing = moveDir;

      // Kelola pegangan tepi / dinding (PEGANG).
      if (p.input.grab) {
        if (!p.grab) {
          const surface = this.findGrabSurface(p);
          if (surface) this.attachGrab(p, surface);
        } else {
          const distAnchor = Math.hypot(
            p.body.position.x - p.grab.constraint.pointA.x,
            p.body.position.y - p.grab.constraint.pointA.y
          );
          if (distAnchor > cfg.player.grabMaxStretchPx) {
            this.releaseGrab(p);
          }
        }
      } else if (p.grab) {
        this.releaseGrab(p);
      }

      // Eksekusi lompat biasa atau lompat dari pegangan.
      if (p.jumpBufferMs > 0) {
        if (p.grab) {
          const pushDir = moveDir !== 0 ? moveDir : (p.grab.normalX || p.facing);
          this.releaseGrab(p);
          Body.setVelocity(p.body, {
            x: pushDir * cfg.player.wallJumpVx,
            y: -cfg.player.wallJumpVy
          });
          p.jumpBufferMs = 0;
          p.coyoteMs = 0;
          p.jumpAnim = 0.2;
          this.fx.jump();
          this.ctx.net?.sendHaptic(p.id, 'jump');
        } else if (p.coyoteMs > 0) {
          Body.setVelocity(p.body, {
            x: p.body.velocity.x,
            y: -cfg.player.jumpSpeed
          });
          p.jumpBufferMs = 0;
          p.coyoteMs = 0;
          p.grounded = false;
          p.jumpAnim = 0.2;
          this.fx.jump();
          this.ctx.net?.sendHaptic(p.id, 'jump');
        }
      }

      // Gerak horizontal kiri/kanan.
      if (!p.grab) {
        const accel = p.grounded ? cfg.player.moveAccelGround : cfg.player.moveAccelAir;
        if (moveDir !== 0) {
          const vx = p.body.velocity.x;
          if ((moveDir > 0 && vx < cfg.player.maxWalkSpeed) || (moveDir < 0 && vx > -cfg.player.maxWalkSpeed)) {
            Body.applyForce(p.body, p.body.position, {
              x: p.body.mass * accel * moveDir,
              y: 0
            });
          }
        } else if (p.grounded) {
          Body.setVelocity(p.body, {
            x: p.body.velocity.x * cfg.player.groundDrag,
            y: p.body.velocity.y
          });
        }
      }
    }
  }

  resolveChainForces() {
    const { Body } = this.Matter;
    const cfg = RANTAI_CONFIG;
    const maxDist = cfg.chain.chainLengthPx;

    for (const ch of this.chains) {
      const a = ch.pA;
      const b = ch.pB;
      const dx = b.body.position.x - a.body.position.x;
      const dy = b.body.position.y - a.body.position.y;
      const dist = Math.hypot(dx, dy);
      ch.tension = clamp(dist / maxDist, 0, 1.35);

      if (dist <= maxDist || dist < 1e-4) continue;

      const excess = Math.min(180, dist - maxDist);
      const nx = dx / dist;
      const ny = dy / dist;

      // Bobot tarikan: pemain yang memegang tepi atau berdiri teguh menahan yang jatuh.
      const aHold = Boolean(a.grab) ? 0.16 : (a.grounded ? 0.6 : 1.0);
      const bHold = Boolean(b.grab) ? 0.16 : (b.grounded ? 0.6 : 1.0);
      const sumW = aHold + bHold || 1;
      const shareA = aHold / sumW;
      const shareB = bHold / sumW;

      const accel = Math.min(cfg.chain.maxPullAccel, excess * 0.00024 * cfg.chain.tetherStiffness * 8);
      Body.applyForce(a.body, a.body.position, {
        x: a.body.mass * accel * shareA * 2 * nx,
        y: a.body.mass * accel * shareA * 2 * ny
      });
      Body.applyForce(b.body, b.body.position, {
        x: -b.body.mass * accel * shareB * 2 * nx,
        y: -b.body.mass * accel * shareB * 2 * ny
      });

      // Redam komponen kecepatan radial keluar sambil mempertahankan ayunan tangensial.
      const rvx = b.body.velocity.x - a.body.velocity.x;
      const rvy = b.body.velocity.y - a.body.velocity.y;
      const radialOut = rvx * nx + rvy * ny;
      if (radialOut > 0) {
        const damp = Math.min(cfg.chain.maxPullSpeedImpulse, radialOut * 0.36);
        Body.setVelocity(a.body, {
          x: a.body.velocity.x + nx * damp * shareA,
          y: a.body.velocity.y + ny * damp * shareA
        });
        Body.setVelocity(b.body, {
          x: b.body.velocity.x - nx * damp * shareB,
          y: b.body.velocity.y - ny * damp * shareB
        });
      }
    }
  }

  clampAllVelocities() {
    const { Body } = this.Matter;
    const cfg = RANTAI_CONFIG;
    const maxP = cfg.physics.maxBodySpeed;
    const maxL = cfg.physics.maxLinkSpeed;

    for (const p of this.players) {
      const spd = Math.hypot(p.body.velocity.x, p.body.velocity.y);
      if (spd > maxP) {
        const scale = maxP / spd;
        Body.setVelocity(p.body, {
          x: p.body.velocity.x * scale,
          y: p.body.velocity.y * scale
        });
      }
    }

    for (const ch of this.chains) {
      for (const lb of ch.links) {
        const spd = Math.hypot(lb.velocity.x, lb.velocity.y);
        if (spd > maxL) {
          const scale = maxL / spd;
          Body.setVelocity(lb, {
            x: lb.velocity.x * scale,
            y: lb.velocity.y * scale
          });
        }
      }
    }
  }

  getLavaPlayerScale() {
    const count = Math.max(1, this.players.length);
    const map = RANTAI_CONFIG.lava.playerCountSpeedScale || {};
    if (typeof map[count] === 'number') return map[count];
    return clamp(1.2 - (count - 2) * 0.24, 0.65, 1.4);
  }

  getHighestPlayerY() {
    let best = this.level.startFloorY;
    for (const p of this.players) {
      if (p.body.position.y < best) best = p.body.position.y;
    }
    return best;
  }

  stepLavaAndProgress(dt) {
    const cfg = RANTAI_CONFIG;
    if (this.finished) return;

    if (this.lavaResetTimer > 0) {
      this.lavaResetTimer -= dt;
      if (this.lavaResetTimer <= 0) {
        this.lavaResetTimer = 0;
        this.fallCount += 1;
        this.respawnAtCheckpoint();
      }
      return;
    }

    // Aktivasi checkpoint saat ada pemain menginjak ketinggian platform pos.
    for (let i = this.currentCpIndex + 1; i < this.level.checkpoints.length; i += 1) {
      const cp = this.level.checkpoints[i];
      const touched = this.players.some((p) => {
        if (p.swept) return false;
        const pos = p.body.position;
        return (
          pos.y <= cp.y + 18 &&
          pos.y >= cp.y - 90 &&
          pos.x >= cp.platformX &&
          pos.x <= cp.platformX + cp.platformW
        );
      });
      if (touched) {
        cp.activated = true;
        this.currentCpIndex = i;
        this.fx.checkpoint();
        this.showBanner(`${cp.label.toUpperCase()} TERCAPAI!`, 2.2);
        for (const p of this.players) {
          this.ctx.net?.sendHaptic(p.id, 'checkpoint');
        }
      }
    }

    // Naikkan lava bertahap dengan adaptasi jarak ke pemain tertinggi dan pemain terbawah.
    if (this.elapsedSec >= cfg.lava.graceSec) {
      const highestY = this.getHighestPlayerY();
      let lowestY = highestY;
      for (const p of this.players) {
        if (!p.swept && p.body.position.y > lowestY) lowestY = p.body.position.y;
      }

      const rampFactor = clamp(this.elapsedSec / cfg.lava.rampSec, 0, 1);
      let speed = cfg.lava.baseSpeedPx + (cfg.lava.maxNaturalSpeedPx - cfg.lava.baseSpeedPx) * rampFactor;

      const gapToHighest = this.lavaY - highestY;
      if (gapToHighest > cfg.lava.farGapPx) {
        speed = Math.min(cfg.lava.maxCatchupSpeedPx, speed + (gapToHighest - cfg.lava.farGapPx) * cfg.lava.catchupGain);
      }

      const gapToLowest = this.lavaY - lowestY;
      if (gapToLowest < cfg.lava.mercyGapPx) {
        speed = Math.max(cfg.lava.mercyMinSpeedPx, speed * clamp(gapToLowest / cfg.lava.mercyGapPx, 0.35, 1));
      }

      const countScale = this.getLavaPlayerScale();
      this.lavaY -= speed * countScale * dt;
    }

    // Jika salah satu pemain terkena lava, seluruh tim langsung gugur dan mengulang dari pos terakhir.
    const victim = this.players.find(
      (p) => p.body.position.y + cfg.player.radius * 0.5 >= this.lavaY
    );
    if (victim) {
      this.lavaVictimId = victim.id;
      for (const p of this.players) {
        p.swept = true;
        this.releaseGrab(p);
        this.ctx.net?.sendHaptic(p.id, 'hit');
      }
      this.lavaResetTimer = cfg.lava.resetDelaySec;
      this.fx.lavaReset();
      this.showBanner(`${victim.name.toUpperCase()} TERKENA LAVA! ULANG DARI POS`, 1.8);
      return;
    }

    // Cek kemenangan: seluruh pemain berada di zona puncak dan tidak tersapu lava.
    const sz = this.level.summit;
    if (sz && this.players.length > 0) {
      const allAtSummit = this.players.every((p) => {
        if (p.swept) return false;
        const pos = p.body.position;
        return (
          pos.x >= sz.zoneX &&
          pos.x <= sz.zoneX + sz.zoneW &&
          pos.y >= sz.zoneY &&
          pos.y <= sz.zoneY + sz.zoneH
        );
      });
      if (allAtSummit) {
        this.triggerVictory();
      }
    }
  }

  respawnAtCheckpoint(bannerMsg = '') {
    const { Body } = this.Matter;
    const cfg = RANTAI_CONFIG;
    const cp = this.level.checkpoints[this.currentCpIndex] || this.level.checkpoints[0];
    const spacing = 42;
    const startX = cp.x - ((this.players.length - 1) * spacing) * 0.5;
    const spawnY = cp.y - cfg.player.radius - 2;

    this.players.forEach((p, idx) => {
      this.releaseGrab(p);
      p.swept = false;
      p.grounded = true;
      p.coyoteMs = 0;
      p.jumpBufferMs = 0;
      Body.setPosition(p.body, { x: startX + idx * spacing, y: spawnY });
      Body.setVelocity(p.body, { x: 0, y: 0 });
    });

    this.lavaVictimId = null;
    this.lavaY = cp.y + cfg.lava.checkpointResetOffsetPx;
    this.rebuildAllChains();
    if (bannerMsg) this.showBanner(bannerMsg, 1.8);
  }

  triggerVictory() {
    if (this.finished) return;
    this.finished = true;
    this.fx.win();
    this.showBanner(`PUNCAK TERCAPAI! WAKTU ${formatMMSS(this.elapsedSec)}`, 2.5);
    this.winTimer = RANTAI_CONFIG.session.winBannerSec;
    for (const p of this.players) {
      this.ctx.net?.sendHaptic(p.id, 'win');
    }
  }

  finishMatch() {
    const cfg = RANTAI_CONFIG.session;
    const timeText = formatMMSS(this.elapsedSec);
    const totalPts = cfg.baseWinPoints + (this.fallCount === 0 ? cfg.cleanBonusPoints : 0);
    const points = {};
    const ranking = [];
    const rows = [];

    for (const p of this.players) {
      ranking.push(p.id);
      points[p.id] = totalPts;
      rows.push({
        id: p.id,
        name: p.name,
        color: p.color,
        detail: `${timeText} (${this.fallCount} jatuh)`,
        bestTimeSec: Number(this.elapsedSec.toFixed(2)),
        fallCount: this.fallCount
      });
    }

    this.ctx.finish({
      ranking,
      points,
      summary: {
        isCoop: true,
        won: true,
        winnerName: 'Tim Pendaki Rantai',
        headline: `Puncak Tercapai! Waktu ${timeText} | Jatuh: ${this.fallCount}x`,
        elapsedSec: Number(this.elapsedSec.toFixed(2)),
        fallCount: this.fallCount,
        rows
      }
    });
  }

  updateCamera(dt) {
    if (this.players.length === 0) return;
    const cfg = RANTAI_CONFIG.camera;
    let minY = Infinity;
    let maxY = -Infinity;
    let sumX = 0;
    for (const p of this.players) {
      const pos = p.body.position;
      if (pos.y < minY) minY = pos.y;
      if (pos.y > maxY) maxY = pos.y;
      sumX += pos.x;
    }

    const spread = Math.max(0, maxY - minY);
    const spreadT = clamp((spread - cfg.spreadZoomStartPx) / cfg.spreadZoomSpanPx, 0, 1);
    const targetZoom = cfg.maxZoom - (cfg.maxZoom - cfg.minZoom) * spreadT;
    this.camZoom += (targetZoom - this.camZoom) * Math.min(1, dt * cfg.zoomSmoothRate);

    const visibleWorldH = this.viewH / this.camZoom;
    let targetY = minY + visibleWorldH * cfg.leaderLeadRatio;
    const maxSafeBottomOffset = visibleWorldH * cfg.bottomGuardRatio;
    if (maxY - targetY > maxSafeBottomOffset) {
      targetY = maxY - maxSafeBottomOffset;
    }

    const targetX = sumX / this.players.length;
    const lerp = Math.min(1, dt * cfg.smoothRate);
    this.camX += (targetX - this.camX) * lerp;
    this.camY += (targetY - this.camY) * lerp;
  }

  updateHud() {
    if (!this.hudRefs) return;
    const alt = Math.max(0, Math.round(Math.abs(this.getHighestPlayerY() - this.level.startFloorY) / RANTAI_CONFIG.world.pixelsPerMeter));
    const maxAlt = this.level.summitMeters;
    const totalCps = this.level.checkpoints.length - 1;
    const timeStr = formatMMSS(this.elapsedSec);
    const scale = this.getLavaPlayerScale();
    const pCount = this.players.length;
    const sig = `${alt}|${this.currentCpIndex}|${timeStr}|${this.fallCount}|${scale}|${pCount}`;
    if (sig === this.lastHudSig) return;
    this.lastHudSig = sig;

    this.hudRefs.altPill.textContent = `Tinggi: ${alt}m / ${maxAlt}m`;
    this.hudRefs.cpPill.textContent = `Pos: ${this.currentCpIndex}/${totalCps}`;
    this.hudRefs.timerPill.textContent = `Waktu: ${timeStr}`;
    this.hudRefs.fallPill.textContent = `Jatuh: ${this.fallCount}`;
    if (this.hudRefs.lavaPill) {
      this.hudRefs.lavaPill.textContent = `Lava: ${Number(scale.toFixed(2))}x (${pCount}P)`;
    }
  }

  syncControllerStates(dt) {
    this.stateSyncAccum += dt;
    if (this.stateSyncAccum < 0.16 || !this.ctx.net?.sendState) return;
    this.stateSyncAccum = 0;

    const pxPerM = RANTAI_CONFIG.world.pixelsPerMeter;
    const totalCps = this.level.checkpoints.length - 1;
    const states = {};
    for (const p of this.players) {
      const alt = Math.max(0, Math.round(Math.abs(p.body.position.y - this.level.startFloorY) / pxPerM));
      const lavaDist = Math.max(0, Math.round((this.lavaY - p.body.position.y) / pxPerM));
      states[p.id] = {
        slot: p.slot,
        altitude: alt,
        maxAltitude: this.level.summitMeters,
        checkpoint: this.currentCpIndex,
        totalCheckpoints: totalCps,
        lavaGap: lavaDist,
        grabbing: Boolean(p.grab),
        swept: p.swept
      };
    }
    this.ctx.net.sendState(states);
  }

  update(dt) {
    if (!this.running || this.paused || this.destroyed) return;

    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);

    if (this.finished) {
      this.winTimer -= dt;
      if (this.winTimer <= 0) {
        this.running = false;
        this.finishMatch();
      }
      return;
    }

    this.elapsedSec += dt;
    const { fixedDt, substeps } = RANTAI_CONFIG.physics;
    this.accumulator = Math.min(0.1, this.accumulator + dt);

    const subDtSec = fixedDt / substeps;
    const subDtMs = subDtSec * 1000;

    while (this.accumulator >= fixedDt) {
      for (let s = 0; s < substeps; s += 1) {
        this.updateMovingPlatforms(subDtSec);
        this.stepPlayersControl(subDtMs);
        this.resolveChainForces();
        this.Matter.Engine.update(this.engine, subDtMs);
        this.clampAllVelocities();
      }
      this.stepLavaAndProgress(fixedDt);
      this.accumulator -= fixedDt;
    }

    this.updateCamera(dt);
    this.updateHud();
    this.syncControllerStates(dt);
  }

  render(now) {
    const g = this.g;
    if (!g || this.destroyed) return;
    const pal = RANTAI_CONFIG.palette;

    g.save();
    g.scale(this.dpr, this.dpr);

    // Latar belakang gua vulkanik datar 2D.
    g.fillStyle = pal.bg;
    g.fillRect(0, 0, this.viewW, this.viewH);

    // Transformasi kamera.
    const camCenterY = this.camY - this.viewH * 0.08 / this.camZoom;
    g.save();
    g.translate(this.viewW * 0.5, this.viewH * 0.5);
    g.scale(this.camZoom, this.camZoom);
    g.translate(-this.camX, -camCenterY);

    const visTop = camCenterY - (this.viewH * 0.65) / this.camZoom;
    const visBot = camCenterY + (this.viewH * 0.65) / this.camZoom;

    this.drawCaveBackdrop(g, visTop, visBot);
    this.drawPlatforms(g, visTop, visBot);
    this.drawCheckpointsAndSummit(g, visTop, visBot);
    this.drawChains(g);
    this.drawPlayers(g);
    this.drawLava(g, now, visBot);

    g.restore();

    // Banner informasi tengah-atas.
    if (this.bannerTimer > 0 && this.bannerText) {
      this.drawBanner(g, this.bannerText);
    }

    g.restore();
  }

  drawCaveBackdrop(g, visTop, visBot) {
    const pal = RANTAI_CONFIG.palette;
    const cfg = RANTAI_CONFIG.world;
    const wt = cfg.wallThickness;

    // Pilar gua latar jauh sebagai penunjuk gerak vertikal.
    g.fillStyle = pal.pillarFar;
    for (let x = 140; x < cfg.width - 140; x += 260) {
      g.fillRect(x, cfg.ceilingY, 54, Math.abs(cfg.ceilingY) + 400);
    }

    // Dinding kiri & kanan gua.
    g.fillStyle = pal.wall;
    g.strokeStyle = pal.wallStroke;
    g.lineWidth = 3;
    const hSpan = visBot - visTop + 200;
    g.fillRect(0, visTop - 100, wt, hSpan);
    g.strokeRect(0, visTop - 100, wt, hSpan);
    g.fillRect(cfg.width - wt, visTop - 100, wt, hSpan);
    g.strokeRect(cfg.width - wt, visTop - 100, wt, hSpan);

    // Garis penanda ketinggian setiap 10 meter.
    const pxPerM = cfg.pixelsPerMeter;
    g.fillStyle = '#B89E92';
    g.font = '700 13px sans-serif';
    g.textAlign = 'left';
    for (let m = 10; m <= this.level.summitMeters + 10; m += 10) {
      const y = cfg.startFloorY - m * pxPerM;
      if (y < visTop - 40 || y > visBot + 40) continue;
      g.fillStyle = pal.pillarNear;
      g.fillRect(wt + 8, y, cfg.width - wt * 2 - 16, 2);
      g.fillStyle = '#B89E92';
      g.fillText(`${m}m`, wt + 14, y - 6);
    }
  }

  drawPlatforms(g, visTop, visBot) {
    const pal = RANTAI_CONFIG.palette;
    for (const plat of this.platforms) {
      if (plat.y + plat.h < visTop - 80 || plat.y > visBot + 80) continue;
      const isGrip = plat.def.kind === 'grip';
      const isMoving = plat.def.kind === 'moving';
      const isSummit = Boolean(plat.def.isSummit);

      g.fillStyle = isGrip ? pal.gripBody : isMoving ? pal.movingBody : pal.platBody;
      g.fillRect(plat.x, plat.y, plat.w, plat.h);

      g.fillStyle = isSummit ? pal.summitGold : isGrip ? pal.gripAccent : isMoving ? pal.movingTop : pal.platTop;
      if (plat.h > 40) {
        // Pilar pegangan vertikal: beri garis pegangan di sisi kiri & kanan.
        g.fillRect(plat.x, plat.y, 6, plat.h);
        g.fillRect(plat.x + plat.w - 6, plat.y, 6, plat.h);
      } else {
        g.fillRect(plat.x, plat.y, plat.w, 6);
      }

      if (isGrip) {
        g.fillStyle = pal.gripDot;
        if (plat.h > 40) {
          for (let gy = plat.y + 18; gy < plat.y + plat.h - 14; gy += 24) {
            g.beginPath();
            g.arc(plat.x + plat.w * 0.5, gy, 4, 0, Math.PI * 2);
            g.fill();
          }
        } else {
          for (let gx = plat.x + 18; gx < plat.x + plat.w - 14; gx += 26) {
            g.beginPath();
            g.arc(gx, plat.y + plat.h * 0.58, 3.5, 0, Math.PI * 2);
            g.fill();
          }
        }
      }

      g.strokeStyle = pal.wallStroke;
      g.lineWidth = 3;
      g.strokeRect(plat.x, plat.y, plat.w, plat.h);
    }
  }

  drawCheckpointsAndSummit(g, visTop, visBot) {
    const pal = RANTAI_CONFIG.palette;
    for (let i = 1; i < this.level.checkpoints.length; i += 1) {
      const cp = this.level.checkpoints[i];
      if (cp.y < visTop - 120 || cp.y > visBot + 120) continue;

      g.fillStyle = pal.wallStroke;
      g.fillRect(cp.x - 3, cp.y - 54, 6, 54);
      g.fillStyle = cp.activated ? pal.cpOn : pal.cpOff;
      g.strokeStyle = pal.wallStroke;
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(cp.x + 3, cp.y - 52);
      g.lineTo(cp.x + 36, cp.y - 40);
      g.lineTo(cp.x + 3, cp.y - 28);
      g.closePath();
      g.fill();
      g.stroke();

      g.fillStyle = cp.activated ? '#FFF5CC' : '#C9B3A9';
      g.font = '800 12px sans-serif';
      g.textAlign = 'center';
      g.fillText(cp.label, cp.x, cp.y - 62);
    }

    const sz = this.level.summit;
    if (sz && sz.y >= visTop - 160 && sz.y <= visBot + 160) {
      const cx = sz.x + sz.w * 0.5;
      g.fillStyle = pal.wallStroke;
      g.fillRect(cx - 5, sz.y - 78, 10, 78);
      g.fillStyle = pal.summitGold;
      g.strokeStyle = pal.wallStroke;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(cx + 5, sz.y - 76);
      g.lineTo(cx + 58, sz.y - 58);
      g.lineTo(cx + 5, sz.y - 40);
      g.closePath();
      g.fill();
      g.stroke();

      g.fillStyle = '#FFF7D6';
      g.font = '800 16px sans-serif';
      g.textAlign = 'center';
      g.fillText('PUNCAK KAWAH - ZONA MENANG', cx, sz.y - 90);
    }
  }

  drawChains(g) {
    const pal = RANTAI_CONFIG.palette;
    for (const ch of this.chains) {
      const nodes = [ch.pA.body.position, ...ch.links.map((l) => l.position), ch.pB.body.position];
      const tense = ch.tension >= RANTAI_CONFIG.chain.tensionTintRatio;
      const fillCol = tense ? pal.chainTense : pal.chainFill;

      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.strokeStyle = pal.chainStroke;
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(nodes[0].x, nodes[0].y);
      for (let i = 1; i < nodes.length; i += 1) g.lineTo(nodes[i].x, nodes[i].y);
      g.stroke();

      g.strokeStyle = fillCol;
      g.lineWidth = 3.5;
      g.beginPath();
      g.moveTo(nodes[0].x, nodes[0].y);
      for (let i = 1; i < nodes.length; i += 1) g.lineTo(nodes[i].x, nodes[i].y);
      g.stroke();

      g.fillStyle = fillCol;
      g.strokeStyle = pal.chainStroke;
      g.lineWidth = 2;
      for (const lb of ch.links) {
        g.beginPath();
        g.arc(lb.position.x, lb.position.y, 4.8, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
    }
  }

  drawPlayers(g) {
    const r = RANTAI_CONFIG.player.radius;
    const nowSec = Date.now() / 1000;

    for (const p of this.players) {
      const { x, y } = p.body.position;

      if (p.grab) {
        g.strokeStyle = '#F5B73B';
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(p.grab.constraint.pointA.x, p.grab.constraint.pointA.y);
        g.stroke();
      }

      if (p.id === this.lavaVictimId && this.lavaResetTimer > 0) {
        g.strokeStyle = '#FFBE42';
        g.lineWidth = 5;
        g.beginPath();
        g.arc(x, y, r + 7, 0, Math.PI * 2);
        g.stroke();
      }

      g.save();
      g.translate(x, y);
      const scaleY = p.jumpAnim > 0 ? 1.12 : 1;
      const scaleX = p.jumpAnim > 0 ? 0.9 : 1;
      g.scale(scaleX, scaleY);

      g.fillStyle = p.connected ? p.color : '#7A726F';
      g.strokeStyle = '#191110';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      // Mata ekspresif sederhana menghadap arah gerak.
      const eyeOffsetX = p.facing * 4.5;
      g.fillStyle = '#FFFFFF';
      g.beginPath();
      g.arc(eyeOffsetX - 3.8, -3, 3.6, 0, Math.PI * 2);
      g.arc(eyeOffsetX + 4.2, -3, 3.6, 0, Math.PI * 2);
      g.fill();

      g.fillStyle = '#191110';
      g.beginPath();
      g.arc(eyeOffsetX - 3.3 + p.facing * 0.9, -3, 1.7, 0, Math.PI * 2);
      g.arc(eyeOffsetX + 4.7 + p.facing * 0.9, -3, 1.7, 0, Math.PI * 2);
      g.fill();

      g.restore();

      // Label nama jelas di atas kepala + indikator pegang / offline.
      g.textAlign = 'center';
      g.font = '800 13px sans-serif';
      const label = `P${p.slot + 1} ${p.name}`;
      const textW = g.measureText(label).width + 12;
      g.fillStyle = 'rgba(20, 14, 13, 0.85)';
      g.fillRect(x - textW * 0.5, y - r - 24, textW, 18);
      g.fillStyle = p.connected ? '#FFF7EE' : '#FCD34D';
      g.fillText(label, x, y - r - 11);

      if (!p.connected && p.reconnectDeadline > 0) {
        const rem = Math.max(0, Math.ceil(p.reconnectDeadline / 1000 - nowSec));
        g.fillStyle = '#B91C1C';
        g.fillRect(x - 36, y - r - 44, 72, 16);
        g.fillStyle = '#FFFFFF';
        g.font = '800 11px sans-serif';
        g.fillText(`PUTUS ${rem}d`, x, y - r - 32);
      } else if (p.grab) {
        g.fillStyle = '#F5B73B';
        g.font = '800 11px sans-serif';
        g.fillText('PEGANG', x, y + r + 13);
      }
    }
  }

  drawLava(g, now, visBot) {
    const pal = RANTAI_CONFIG.palette;
    const cfg = RANTAI_CONFIG.world;
    const t = now * 0.0022;
    const hBottom = Math.max(visBot + 300, this.lavaY + 500) - this.lavaY;

    // Gelombang belakang.
    g.fillStyle = pal.lavaBack;
    g.beginPath();
    g.moveTo(0, this.lavaY + 12);
    for (let x = 0; x <= cfg.width; x += 48) {
      g.lineTo(x, this.lavaY - 6 + Math.sin(x * 0.02 + t) * 7);
    }
    g.lineTo(cfg.width, this.lavaY + hBottom);
    g.lineTo(0, this.lavaY + hBottom);
    g.closePath();
    g.fill();

    // Lapisan utama lava datar.
    g.fillStyle = pal.lavaFront;
    g.beginPath();
    g.moveTo(0, this.lavaY);
    for (let x = 0; x <= cfg.width; x += 40) {
      g.lineTo(x, this.lavaY + Math.cos(x * 0.025 + t * 1.3) * 5);
    }
    g.lineTo(cfg.width, this.lavaY + hBottom);
    g.lineTo(0, this.lavaY + hBottom);
    g.closePath();
    g.fill();

    // Pita kerak pijar tipis di permukaan.
    g.fillStyle = pal.lavaCrust;
    g.fillRect(0, this.lavaY - 2, cfg.width, 5);
  }

  drawBanner(g, text) {
    g.save();
    g.font = '800 16px sans-serif';
    const w = Math.min(this.viewW - 40, g.measureText(text).width + 44);
    const x = (this.viewW - w) * 0.5;
    const y = 62;
    g.fillStyle = '#1E1412';
    g.strokeStyle = '#F5B73B';
    g.lineWidth = 3;
    g.fillRect(x, y, w, 38);
    g.strokeRect(x, y, w, 38);
    g.fillStyle = '#FFF6E6';
    g.textAlign = 'center';
    g.fillText(text, this.viewW * 0.5, y + 24);
    g.restore();
  }

  destroy() {
    this.destroyed = true;
    this.running = false;
    this.paused = false;

    if (this.boundKeyDown) {
      window.removeEventListener('keydown', this.boundKeyDown);
      this.boundKeyDown = null;
    }
    if (this.boundKeyUp) {
      window.removeEventListener('keyup', this.boundKeyUp);
      this.boundKeyUp = null;
    }
    if (this.boundResize) {
      window.removeEventListener('resize', this.boundResize);
      this.boundResize = null;
    }

    if (this.engine && this.Matter) {
      this.Matter.Composite.clear(this.engine.world, false);
      this.Matter.Engine.clear(this.engine);
    }
    if (this.ctx?.hudContainer) {
      this.ctx.hudContainer.innerHTML = '';
    }

    this.engine = null;
    this.level = null;
    this.platforms = [];
    this.walls = [];
    this.players = [];
    this.chains = [];
    this.hudRefs = null;
    this.ctx = null;
    this.canvas = null;
    this.g = null;
  }
}

export default new RantaiBersamaGame();
