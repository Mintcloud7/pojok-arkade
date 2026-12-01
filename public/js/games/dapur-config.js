// Konfigurasi terpusat dan peta untuk game kooperatif DAPUR KILAT.
// Semua angka durasi ronde, proses masak, pesanan, dan skor dikumpulkan di sini agar mudah di-tuning.

export const DAPUR_INGREDIENTS = {
  lettuce: {
    id: 'lettuce',
    name: 'Selada',
    shortName: 'Selada',
    canChop: true,
    canCook: false,
    rawColor: '#6AD45B',
    readyColor: '#2E8B57',
    accentDark: '#175231'
  },
  tomato: {
    id: 'tomato',
    name: 'Tomat',
    shortName: 'Tomat',
    canChop: true,
    canCook: false,
    rawColor: '#F24E3E',
    readyColor: '#D62828',
    accentDark: '#781212'
  },
  onion: {
    id: 'onion',
    name: 'Bawang',
    shortName: 'Bawang',
    canChop: true,
    canCook: false,
    rawColor: '#D4A5E8',
    readyColor: '#A96BC2',
    accentDark: '#5A2B6E'
  },
  meat: {
    id: 'meat',
    name: 'Daging',
    shortName: 'Daging',
    canChop: true,
    canCook: true,
    rawColor: '#C95A5A',
    readyColor: '#8C4327',
    accentDark: '#4A1F11'
  },
  bun: {
    id: 'bun',
    name: 'Roti',
    shortName: 'Roti',
    canChop: false,
    canCook: false,
    rawColor: '#E8A849',
    readyColor: '#E8A849',
    accentDark: '#875714'
  }
};

export const DAPUR_RECIPES = [
  {
    id: 'salad',
    name: 'SALAD',
    shortLabel: 'SALAD',
    ingredients: ['lettuce_chopped', 'tomato_chopped'],
    tokens: [
      { key: 'lettuce_chopped', label: 'Selada*', color: '#2E8B57' },
      { key: 'tomato_chopped', label: 'Tomat*', color: '#D62828' }
    ],
    cardSteps: [
      { label: 'Selada (potong)', color: '#2E8B57' },
      { label: 'Tomat (potong)', color: '#D62828' }
    ],
    needsPot: false,
    accent: '#2E8B57',
    stepsText: 'Potong Selada + Tomat -> Piring'
  },
  {
    id: 'soup',
    name: 'SUP HANGAT',
    shortLabel: 'SUP (PANCI)',
    ingredients: ['onion_chopped', 'tomato_chopped'],
    tokens: [
      { key: 'onion_chopped', label: 'Bawang*', color: '#A96BC2' },
      { key: 'tomato_chopped', label: 'Tomat*', color: '#D62828' }
    ],
    cardSteps: [
      { label: 'Bawang (potong)', color: '#A96BC2' },
      { label: 'Tomat (potong)', color: '#D62828' },
      { label: 'Masak di PANCI', color: '#E85D2A' }
    ],
    needsPot: true,
    accent: '#D96B27',
    stepsText: 'Potong Bawang + Tomat -> Masak di PANCI -> Tuang ke Piring'
  },
  {
    id: 'burger',
    name: 'BURGER',
    shortLabel: 'BURGER',
    ingredients: ['bun_ready', 'meat_cooked', 'lettuce_chopped'],
    tokens: [
      { key: 'bun_ready', label: 'Roti', color: '#E8A849' },
      { key: 'meat_cooked', label: 'Patty!', color: '#8C4327' },
      { key: 'lettuce_chopped', label: 'Selada*', color: '#2E8B57' }
    ],
    cardSteps: [
      { label: 'Roti', color: '#E8A849' },
      { label: 'Daging (masak)', color: '#8C4327' },
      { label: 'Selada (potong)', color: '#2E8B57' }
    ],
    needsPot: false,
    accent: '#B85A14',
    stepsText: 'Roti + Daging (Potong & Masak) + Selada Potong -> Piring'
  }
];

export const DAPUR_CONFIG = {
  roundDurationSec: 180,
  disconnectGraceSec: 30,

  grid: {
    cols: 14,
    rows: 9,
    tileSize: 64,
    hudTopHeight: 118
  },

  player: {
    radius: 20,
    moveSpeed: 290,
    accel: 20,
    interactReach: 56,
    bumpPush: 165,
    bumpCooldownSec: 0.16,
    stateSyncIntervalSec: 0.12
  },

  timings: {
    chopSec: 1.4,
    cookPotSec: 5.5,
    cookPanSec: 4.5,
    warnAfterCookedSec: 7.5,
    burnAfterWarnSec: 6.5,
    washSec: 1.3,
    dirtyPlateReturnSec: 4.0,
    movingObstaclePeriodSec: 9.0,
    movingObstaclePauseFrac: 0.18,
    initialPlatesCount: 4,
    tutorialDismissGraceSec: 0.7,
    liveHintUntilServed: 2
  },

  orders: {
    maxActiveByPlayers: { 2: 3, 3: 4, 4: 5 },
    initialOrdersByPlayers: { 2: 2, 3: 2, 4: 3 },
    spawnIntervalByPlayers: { 2: 28, 3: 22, 4: 18 },
    emptyRefillDelaySec: 2.0,
    timeLimitScaleByPlayers: { 2: 1.0, 3: 0.95, 4: 0.9 },
    recipeTimeLimitSec: {
      salad: 90,
      soup: 115,
      burger: 125
    },
    urgentRatio: 0.28
  },

  scoring: {
    basePoints: {
      salad: 30,
      soup: 50,
      burger: 60
    },
    fastTipThreshold: 0.5,
    fastTipBonus: 15,
    mediumTipThreshold: 0.25,
    mediumTipBonus: 8,
    wrongDishPenalty: -10,
    expiredOrderPenalty: -10,
    minScore: 0,
    sessionPointsByStars: { 0: 5, 1: 15, 2: 25, 3: 40 }
  },

  starThresholdsByMap: {
    'dapur-terbuka': [60, 145, 240],
    'dapur-terbelah': [50, 125, 210],
    'dapur-geser': [45, 115, 195]
  },

  palette: {
    bgOuter: '#142B37',
    hudBarBg: '#122A36',
    floorA: '#F6ECD9',
    floorB: '#EDE0C8',
    wallFrame: '#1E242B',
    counterTop: '#C9955B',
    counterLip: '#9D6B3B',
    movingTop: '#6B8899',
    movingLip: '#435866',
    crateTop: '#B57B43',
    boardWood: '#E8D5B2',
    stoveBody: '#3A4652',
    stoveBurner: '#1E252C',
    stoveHot: '#E85D2A',
    sinkBody: '#C4D7E0',
    sinkWater: '#4DA8DA',
    plateRack: '#DCE6EB',
    dirtyRack: '#8E8275',
    serveGold: '#F4B41A',
    serveDark: '#8C5E05',
    trashBody: '#525E69',
    ink: '#1C2730',
    cream: '#FFF8E8',
    okGreen: '#1F7A3E',
    warnAmber: '#E88A1A',
    dangerRed: '#C82834'
  }
};

// Legenda grid 14x9:
// . = lantai
// C = meja kerja
// L = rak Selada, M = rak Tomat, O = rak Bawang, K = rak Daging, U = rak Roti
// B = talenan potong
// S = kompor bebas, Q = kompor dengan panci sup awal
// W = bak cuci piring, P = rak piring bersih, R = piring kotor kembali
// D = loket penyajian, T = tempat sampah
export const DAPUR_MAPS = [
  {
    id: 'dapur-terbuka',
    name: 'Dapur Terbuka',
    tag: 'MUDAH',
    desc: 'Lantai luas tanpa sekat, ideal untuk mulai kompak bersama tim.',
    accent: '#1F7A3E',
    rows: [
      'CLMOKUCBCQQSSC',
      'C............C',
      'C............D',
      'T............D',
      'C............C',
      'B............R',
      'C............W',
      'C............P',
      'CCCBCCCCCCTCCC'
    ],
    movingCounters: [],
    spawns: [
      { col: 3.5, row: 3.0 },
      { col: 10.5, row: 3.0 },
      { col: 3.5, row: 6.0 },
      { col: 10.5, row: 6.0 }
    ]
  },
  {
    id: 'dapur-terbelah',
    name: 'Dapur Terbelah',
    tag: 'SEDANG',
    desc: 'Terbagi dua sisi dengan satu lorong sempit. Oper bahan lewat meja tengah.',
    accent: '#C97A0C',
    rows: [
      'CLMOKUCCQQCSCC',
      'C.....C......C',
      'B.....C......D',
      'C.....C......D',
      'B............C',
      'C.....C......R',
      'B.....C......W',
      'C.....C......P',
      'CCCTCCCCCCTCCC'
    ],
    movingCounters: [],
    spawns: [
      { col: 3.0, row: 2.5 },
      { col: 10.0, row: 2.5 },
      { col: 3.0, row: 6.0 },
      { col: 10.0, row: 6.0 }
    ]
  },
  {
    id: 'dapur-geser',
    name: 'Dapur Geser',
    tag: 'SULIT',
    desc: 'Dua meja pulau terus bergeser bolak-balik melintasi area dapur.',
    accent: '#B83B28',
    rows: [
      'CLMOKUCBCQQSSC',
      'C............C',
      'B............D',
      'C............D',
      'T............R',
      'C............W',
      'B............P',
      'C............C',
      'CCCBCCCCCCTCCC'
    ],
    movingCounters: [
      { id: 'island_1', row: 3, minCol: 2, maxCol: 10, widthTiles: 2, phase: 0 },
      { id: 'island_2', row: 5, minCol: 2, maxCol: 10, widthTiles: 2, phase: Math.PI }
    ],
    spawns: [
      { col: 3.5, row: 1.8 },
      { col: 10.5, row: 1.8 },
      { col: 3.5, row: 7.2 },
      { col: 10.5, row: 7.2 }
    ]
  }
];
