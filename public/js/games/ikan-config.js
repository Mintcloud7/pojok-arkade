// Konfigurasi terpusat dan 3 tema lautan untuk game 2D IKAN MAKAN IKAN.
// Semua angka kecepatan, laju pertumbuhan, ukuran maksimum, cooldown dash, jumlah NPC, durasi ronde, dan jumlah ronde dikumpulkan di sini agar mudah di-tuning.

export const IKAN_CONFIG = {
  world: {
    width: 1760,
    height: 950,
    oceanX: 14,
    oceanY: 14,
    oceanW: 1444,
    oceanH: 922,
    sidePanelX: 1470,
    sidePanelW: 276,
    sidePanelH: 874,
    maxBubbles: 28
  },

  match: {
    totalRounds: 3,
    roundDurationSec: 120,
    roundCountdownSec: 2.4,
    roundResultSec: 4.5,
    roundRankPoints: [20, 12, 6, 2],
    eatBonusPerFish: 1,
    sessionPointsByRank: [15, 10, 6, 3],
    tutorialDismissGraceSec: 0.6
  },

  player: {
    startSize: 18,
    minSize: 18,
    maxSize: 54,
    smallSpeed: 330,
    largeSpeed: 195,
    accel: 12,
    edgeBounce: 0.25,
    eatSizeRatio: 1.12,
    eatMinDiff: 2.5,
    bumpPushForce: 210,
    respawnSec: 3.0,
    spawnInvulnSec: 2.0,
    dashDurationSec: 0.28,
    dashSpeedMult: 2.25,
    dashCooldownSec: 2.6,
    stateSyncIntervalSec: 0.1
  },

  growth: {
    smallNpcGain: 2.2,
    mediumNpcGain: 3.8,
    playerEatBonus: 6.5,
    diminishStartSize: 44,
    diminishFactor: 0.55
  },

  obstacles: {
    hideMaxSize: 28
  },

  npc: {
    smallCount: 22,
    mediumCount: 10,
    smallSizeMin: 10,
    smallSizeMax: 13,
    mediumSizeMin: 20,
    mediumSizeMax: 26,
    smallSpeedMin: 60,
    smallSpeedMax: 98,
    mediumSpeedMin: 54,
    mediumSpeedMax: 84,
    respawnDelaySec: 0.6,
    smallPalette: ['#FBBF24', '#F472B6', '#34D399', '#A7F3D0', '#FDE047'],
    mediumPalette: ['#FB923C', '#C084FC', '#38BDF8', '#F87171']
  },

  shark: {
    firstDelaySec: 18,
    intervalSec: 24,
    warnDurationSec: 2.2,
    patrolDurationSec: 10.0,
    size: 64,
    speed: 190,
    turnRate: 2.2
  },

  items: {
    firstSpawnDelaySec: 4.5,
    spawnIntervalSec: 6.0,
    maxOnField: 4,
    pickupRadiusPad: 18,
    shieldDurationSec: 5.5,
    speedDurationSec: 5.0,
    speedMult: 1.42,
    magnetDurationSec: 6.0,
    magnetRadius: 210,
    magnetPullSpeed: 185
  },

  palette: {
    bgOuter: '#0C1E2C',
    panelBg: '#0E2030',
    panelCard: '#152F42',
    ink: '#1C2730',
    cream: '#FFF8E8',
    gold: '#F4B41A',
    dangerRed: '#EF4444',
    okGreen: '#22C55E'
  }
};

export const IKAN_ITEMS = {
  shield: {
    id: 'shield',
    label: 'Gelembung Pelindung',
    shortLabel: 'PELINDUNG',
    desc: 'Kebal dimakan pemain besar maupun hiu selama beberapa detik.',
    color: '#38BDF8'
  },
  speed: {
    id: 'speed',
    label: 'Arus Cepat',
    shortLabel: 'CEPAT',
    desc: 'Kecepatan berenang meningkat sementara.',
    color: '#F59E0B'
  },
  magnet: {
    id: 'magnet',
    label: 'Magnet Ikan',
    shortLabel: 'MAGNET',
    desc: 'Menarik ikan kecil di sekitar ke arahmu.',
    color: '#EC4899'
  }
};

export const IKAN_THEMES = [
  {
    id: 'laut-dangkal',
    name: 'Laut Dangkal',
    tag: 'CERAH - LUAS',
    desc: 'Air biru cerah dengan lorong renang luas dan 5 rumpun rumput laut.',
    accent: '#0284C7',
    waterTop: '#38BDF8',
    waterMid: '#0284C7',
    waterBot: '#075985',
    sandColor: '#E5C687',
    rockColor: '#7C6F64',
    rockHighlight: '#A89984',
    weedColor: '#22C55E',
    weedLight: '#4ADE80',
    sunShafts: true,
    rocks: [
      { x: 430, y: 335, r: 48 },
      { x: 1014, y: 345, r: 50 },
      { x: 722, y: 640, r: 54 }
    ],
    seaweeds: [
      { x: 300, y: 745, r: 56 },
      { x: 1144, y: 745, r: 56 },
      { x: 330, y: 175, r: 52 },
      { x: 1114, y: 175, r: 52 },
      { x: 722, y: 205, r: 52 }
    ],
    spawns: [
      { x: 145, y: 145 },
      { x: 1299, y: 777 },
      { x: 1299, y: 145 },
      { x: 145, y: 777 }
    ]
  },
  {
    id: 'taman-karang',
    name: 'Taman Karang',
    tag: 'TERUMBU - PADAT',
    desc: 'Terumbu karang luas penuh celah dan 6 rumpun rumput laut untuk bersembunyi.',
    accent: '#0D9488',
    waterTop: '#2DD4BF',
    waterMid: '#0F766E',
    waterBot: '#134E4A',
    sandColor: '#D6B88D',
    rockColor: '#C25951',
    rockHighlight: '#E07A6F',
    weedColor: '#16A34A',
    weedLight: '#4ADE80',
    sunShafts: true,
    rocks: [
      { x: 365, y: 285, r: 46 },
      { x: 1079, y: 285, r: 46 },
      { x: 722, y: 461, r: 54 },
      { x: 395, y: 665, r: 44 },
      { x: 1049, y: 665, r: 44 }
    ],
    seaweeds: [
      { x: 225, y: 461, r: 54 },
      { x: 1219, y: 461, r: 54 },
      { x: 722, y: 180, r: 56 },
      { x: 722, y: 745, r: 56 },
      { x: 545, y: 345, r: 48 },
      { x: 899, y: 585, r: 48 }
    ],
    spawns: [
      { x: 145, y: 145 },
      { x: 1299, y: 777 },
      { x: 1299, y: 145 },
      { x: 145, y: 777 }
    ]
  },
  {
    id: 'laut-dalam',
    name: 'Laut Dalam',
    tag: 'GELAP - MISTERIUS',
    desc: 'Perairan biru tua dengan batu basal terjal dan rumput laut berpendar.',
    accent: '#4338CA',
    waterTop: '#1D4ED8',
    waterMid: '#1E3A8A',
    waterBot: '#0F172A',
    sandColor: '#334155',
    rockColor: '#334155',
    rockHighlight: '#475569',
    weedColor: '#10B981',
    weedLight: '#34D399',
    sunShafts: false,
    rocks: [
      { x: 475, y: 270, r: 52 },
      { x: 969, y: 270, r: 52 },
      { x: 475, y: 652, r: 52 },
      { x: 969, y: 652, r: 52 }
    ],
    seaweeds: [
      { x: 722, y: 461, r: 62 },
      { x: 230, y: 461, r: 54 },
      { x: 1214, y: 461, r: 54 },
      { x: 722, y: 170, r: 52 },
      { x: 722, y: 752, r: 52 }
    ],
    spawns: [
      { x: 145, y: 145 },
      { x: 1299, y: 777 },
      { x: 1299, y: 145 },
      { x: 145, y: 777 }
    ]
  }
];

export const IKAN_THEME_OPTIONS = [
  {
    id: 'random',
    name: 'Acak Tiap Ronde',
    tag: 'ACAK',
    desc: 'Setiap ronde berpindah acak di antara 3 tema lautan.',
    accent: '#0284C7'
  },
  ...IKAN_THEMES.map((t) => ({
    id: t.id,
    name: t.name,
    tag: t.tag,
    desc: t.desc,
    accent: t.accent
  }))
];
