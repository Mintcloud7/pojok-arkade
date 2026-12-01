// Konfigurasi tunggal game RANTAI BERSAMA agar semua parameter fisika, rantai, lava, dan kamera mudah di-tuning.
export const RANTAI_CONFIG = {
  world: {
    width: 960,
    wallThickness: 48,
    pixelsPerMeter: 36,
    chunkHeight: 360,
    chunkCount: 12,
    startFloorY: 0,
    ceilingY: -4420
  },

  physics: {
    fixedDt: 1 / 60,
    substeps: 2,
    positionIterations: 10,
    velocityIterations: 8,
    constraintIterations: 8,
    gravityY: 1.4,
    maxBodySpeed: 20,
    maxLinkSpeed: 22
  },

  player: {
    radius: 17,
    density: 0.0045,
    friction: 0.02,
    frictionAir: 0.014,
    restitution: 0.04,
    moveAccelGround: 0.0052,
    moveAccelAir: 0.003,
    maxWalkSpeed: 6.2,
    groundDrag: 0.8,
    jumpSpeed: 12.2,
    coyoteMs: 120,
    jumpBufferMs: 125,
    wallJumpVx: 6.8,
    wallJumpVy: 11.8,
    grabReachPx: 14,
    grabAnchorStiffness: 0.72,
    grabAnchorDamping: 0.35,
    grabMaxStretchPx: 46
  },

  chain: {
    segmentsPerLink: 6,
    chainLengthPx: 148,
    linkRadius: 4.5,
    linkDensity: 0.001,
    linkFrictionAir: 0.06,
    linkStiffness: 0.78,
    linkDamping: 0.25,
    tetherStiffness: 0.14,
    maxPullAccel: 0.0046,
    maxPullSpeedImpulse: 1.85,
    tensionTintRatio: 0.85
  },

  lava: {
    startOffsetPx: 235,
    checkpointResetOffsetPx: 270,
    graceSec: 3.5,
    baseSpeedPx: 20,
    maxNaturalSpeedPx: 44,
    playerCountSpeedScale: {
      1: 1.35,
      2: 1.2,
      3: 0.92,
      4: 0.72
    },
    rampSec: 150,
    farGapPx: 440,
    catchupGain: 0.065,
    maxCatchupSpeedPx: 70,
    mercyGapPx: 135,
    mercyMinSpeedPx: 12,
    sweepDepthPx: 8,
    rescueMarginPx: 16,
    buoyancyAccel: 0.0028,
    lavaDrag: 0.85,
    resetDelaySec: 0.65
  },

  camera: {
    smoothRate: 6.5,
    zoomSmoothRate: 4.5,
    leaderLeadRatio: 0.15,
    minZoom: 0.72,
    maxZoom: 1.0,
    spreadZoomStartPx: 260,
    spreadZoomSpanPx: 360,
    bottomGuardRatio: 0.36
  },

  session: {
    disconnectGraceSec: 30,
    winBannerSec: 1.15,
    baseWinPoints: 40,
    cleanBonusPoints: 10
  },

  palette: {
    bg: '#211717',
    pillarFar: '#2A1D1C',
    pillarNear: '#332422',
    wall: '#3D2B27',
    wallStroke: '#191110',
    platBody: '#573F37',
    platTop: '#785A4F',
    gripBody: '#634334',
    gripAccent: '#D9822B',
    gripDot: '#F5BC5C',
    movingBody: '#6C4B3B',
    movingTop: '#C47B38',
    lavaBack: '#C73412',
    lavaFront: '#EC521B',
    lavaCrust: '#FFBE42',
    chainFill: '#D8E0E8',
    chainStroke: '#1A1414',
    chainTense: '#FF8C42',
    cpOff: '#5A4A44',
    cpOn: '#F5B73B',
    summitGold: '#F4C146'
  }
};
