// Pemantau FPS untuk kualitas adaptif serta kontrol prefers-reduced-motion.
export class PerfMonitor {
  constructor() {
    this.tier = 'high'; // high | medium | low
    this.fps = 60;
    this.lowFpsStreak = 0;
    this.highFpsStreak = 0;
    this.frameCount = 0;
    this.windowStart = performance.now();

    this.mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.systemReducedMotion = this.mediaQuery.matches;
    this.reducedMotionOverride = null;
    this.listeners = new Set();

    this._onMediaChange = (e) => {
      this.systemReducedMotion = e.matches;
      this.reducedMotionOverride = null;
      this.applyAttributes();
      this.emit();
    };
    if (typeof this.mediaQuery.addEventListener === 'function') {
      this.mediaQuery.addEventListener('change', this._onMediaChange);
    }

    this.applyAttributes();
  }

  isReducedMotion() {
    if (this.reducedMotionOverride !== null) {
      return this.reducedMotionOverride;
    }
    return this.systemReducedMotion;
  }

  getTier() {
    return this.tier;
  }

  getState() {
    return {
      tier: this.tier,
      fps: this.fps,
      reducedMotion: this.isReducedMotion(),
      manualReducedMotion: this.reducedMotionOverride === true
    };
  }

  setMotionPaused(paused) {
    this.reducedMotionOverride = Boolean(paused);
    this.applyAttributes();
    this.emit();
  }

  toggleMotionPaused() {
    this.setMotionPaused(!this.isReducedMotion());
    return this.isReducedMotion();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    const state = this.getState();
    for (const fn of this.listeners) {
      fn(state);
    }
  }

  applyAttributes() {
    const root = document.documentElement;
    root.dataset.perfTier = this.tier;
    root.dataset.reducedMotion = this.isReducedMotion() ? 'true' : 'false';
  }

  sampleFrame(nowMs) {
    this.frameCount += 1;
    const elapsed = nowMs - this.windowStart;
    if (elapsed < 1000) return;

    this.fps = Math.round((this.frameCount * 1000) / elapsed);
    this.frameCount = 0;
    this.windowStart = nowMs;

    if (this.fps < 45) {
      this.lowFpsStreak += 1;
      this.highFpsStreak = 0;
      if (this.lowFpsStreak >= 3) {
        this.lowFpsStreak = 0;
        if (this.tier === 'high') {
          this.tier = 'medium';
          this.applyAttributes();
          this.emit();
        } else if (this.tier === 'medium') {
          this.tier = 'low';
          this.applyAttributes();
          this.emit();
        }
      }
    } else if (this.fps >= 55) {
      this.lowFpsStreak = 0;
      this.highFpsStreak += 1;
      if (this.highFpsStreak >= 8 && this.tier !== 'high') {
        this.highFpsStreak = 0;
        this.tier = this.tier === 'low' ? 'medium' : 'high';
        this.applyAttributes();
        this.emit();
      }
    } else {
      this.lowFpsStreak = 0;
      this.highFpsStreak = 0;
    }
  }

  resetStreak() {
    this.frameCount = 0;
    this.lowFpsStreak = 0;
    this.highFpsStreak = 0;
    this.windowStart = performance.now();
  }
}
