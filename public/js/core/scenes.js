// Mengatur transisi adegan hub, partikel latar ambien (berhenti saat main), dan mode idle 60 detik.
export class SceneManager {
  constructor({ sceneEls, ambientCanvas, perf, onIdleIndex }) {
    this.sceneEls = sceneEls;
    this.ambientCanvas = ambientCanvas;
    this.ambientCtx = ambientCanvas ? ambientCanvas.getContext('2d') : null;
    this.perf = perf;
    this.onIdleIndex = onIdleIndex;

    this.currentScene = 'lobby';
    this.particles = [];
    this.ambientRaf = null;
    this.lastTick = performance.now();

    this.lastActivityAt = performance.now();
    this.idleActive = false;
    this.idleCardIdx = 0;
    this.idleNextSwitchAt = 0;

    this.initParticles();
    this.bindParallax();
    this.startAmbientLoop();

    this.perf.subscribe(() => {
      this.syncAmbientState();
    });
  }

  initParticles() {
    const colors = ['#FFD166', '#FFF8E8', '#FF8A5B', '#72C2A8'];
    this.particles = [];
    for (let i = 0; i < 48; i += 1) {
      this.particles.push({
        x: Math.random(),
        y: Math.random(),
        vx: (Math.random() - 0.5) * 0.012,
        vy: -0.008 - Math.random() * 0.016,
        radius: 1.4 + Math.random() * 2.2,
        alpha: 0.16 + Math.random() * 0.34,
        color: colors[i % colors.length]
      });
    }
  }

  bindParallax() {
    const bgLayers = document.querySelector('.hub-backdrop');
    if (!bgLayers) return;

    window.addEventListener('pointermove', (e) => {
      if (this.currentScene === 'playing' || this.currentScene === 'paused') return;
      if (this.perf.isReducedMotion() || this.perf.getTier() === 'low') return;
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      bgLayers.style.setProperty('--px', nx.toFixed(3));
      bgLayers.style.setProperty('--py', ny.toFixed(3));
    }, { passive: true });
  }

  markActivity() {
    this.lastActivityAt = performance.now();
    if (this.idleActive) {
      this.idleActive = false;
      this.onIdleIndex?.(null);
    }
  }

  setScene(nextScene) {
    const mapped = nextScene === 'paused' ? 'playing' : nextScene;
    if (this.currentScene === mapped) return;

    const prevEl = this.sceneEls[this.currentScene];
    const nextEl = this.sceneEls[mapped];

    if (prevEl) {
      prevEl.classList.remove('is-active');
      prevEl.classList.add('is-leaving');
      window.setTimeout(() => {
        if (!prevEl.classList.contains('is-active')) {
          prevEl.classList.remove('is-leaving');
          prevEl.hidden = true;
        }
      }, 300);
    }

    if (nextEl) {
      nextEl.hidden = false;
      // Paksa reflow singkat agar transisi fade/slide berjalan bersih.
      void nextEl.offsetWidth;
      nextEl.classList.remove('is-leaving');
      nextEl.classList.add('is-active');
    }

    this.currentScene = mapped;
    document.body.dataset.scene = mapped;
    this.markActivity();
    this.syncAmbientState();
  }

  isAmbientAllowed() {
    if (this.currentScene === 'playing') return false;
    if (this.perf.isReducedMotion()) return false;
    if (this.perf.getTier() === 'low') return false;
    return true;
  }

  syncAmbientState() {
    if (this.isAmbientAllowed()) {
      if (!this.ambientRaf) {
        this.lastTick = performance.now();
        this.startAmbientLoop();
      }
    } else {
      this.stopAmbientLoop();
    }
  }

  stopAmbientLoop() {
    if (this.ambientRaf) {
      cancelAnimationFrame(this.ambientRaf);
      this.ambientRaf = null;
    }
    if (this.ambientCtx && this.ambientCanvas) {
      this.ambientCtx.clearRect(0, 0, this.ambientCanvas.width, this.ambientCanvas.height);
    }
  }

  startAmbientLoop() {
    if (this.ambientRaf) return;
    const step = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTick) / 1000));
      this.lastTick = now;

      this.perf.sampleFrame(now);
      this.checkIdleAttract(now);

      if (this.isAmbientAllowed()) {
        this.renderParticles(dt);
        this.ambientRaf = requestAnimationFrame(step);
      } else {
        this.stopAmbientLoop();
      }
    };
    this.ambientRaf = requestAnimationFrame(step);
  }

  checkIdleAttract(now) {
    if (this.currentScene !== 'menu' || this.perf.isReducedMotion()) {
      if (this.idleActive) {
        this.idleActive = false;
        this.onIdleIndex?.(null);
      }
      return;
    }

    if (!this.idleActive && now - this.lastActivityAt >= 60000) {
      this.idleActive = true;
      this.idleCardIdx = 0;
      this.idleNextSwitchAt = now + 4200;
      this.onIdleIndex?.(this.idleCardIdx);
    } else if (this.idleActive && now >= this.idleNextSwitchAt) {
      this.idleCardIdx = (this.idleCardIdx + 1) % 3;
      this.idleNextSwitchAt = now + 4200;
      this.onIdleIndex?.(this.idleCardIdx);
    }
  }

  renderParticles(dt) {
    if (!this.ambientCtx || !this.ambientCanvas) return;
    const rect = this.ambientCanvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    if (this.ambientCanvas.width !== w || this.ambientCanvas.height !== h) {
      this.ambientCanvas.width = w;
      this.ambientCanvas.height = h;
    }

    const ctx = this.ambientCtx;
    ctx.clearRect(0, 0, w, h);

    const limit = this.perf.getTier() === 'medium' ? 20 : 48;
    for (let i = 0; i < limit; i += 1) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y < -0.02) {
        p.y = 1.02;
        p.x = Math.random();
      }
      if (p.x < -0.02) p.x = 1.02;
      if (p.x > 1.02) p.x = -0.02;

      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.save();
      ctx.translate(p.x * w, p.y * h);
      ctx.rotate(0.785);
      const s = p.radius * 1.9;
      ctx.fillRect(-s * 0.5, -s * 0.5, s, s);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
}
