// Konfigurasi terpusat dan 3 peta labirin untuk game 2D top-down KEJAR LABIRIN.
// Semua angka kecepatan, stamina, durasi ronde, jeda beku, item, dan jumlah ronde dikumpulkan di sini agar mudah di-tuning.

export const LABIRIN_CONFIG = {
  world: {
    width: 1280,
    height: 720,
    tileSize: 50,
    cols: 19,
    rows: 13,
    mazeOffsetX: 24,
    mazeOffsetY: 35,
    sidePanelX: 990,
    sidePanelW: 266,
    bottomGutter: 35
  },

  match: {
    totalRounds: 3,
    roundDurationSec: 90,
    roundCountdownSec: 2.4,
    roundResultSec: 4.5,
    sessionPointsByRank: [15, 10, 6, 3],
    tutorialDismissGraceSec: 0.6
  },

  player: {
    radius: 14,
    runnerSpeed: 198,
    chaserSpeed: 222,
    sprintSpeed: 288,
    accel: 26,
    cornerAssistPx: 14,
    tagRadiusPad: 2,
    freezeOnTagSec: 3.0,
    postFreezeGraceSec: 1.2,
    reassignFreezeSec: 1.5,
    stateSyncIntervalSec: 0.1
  },

  stamina: {
    max: 100,
    drainPerSec: 42,
    regenPerSec: 18,
    regenDelaySec: 0.55,
    minToStart: 15,
    thawMinStamina: 60
  },

  items: {
    firstSpawnDelaySec: 4.0,
    spawnIntervalSec: 6.5,
    maxOnField: 3,
    pickupRadius: 24,
    speedDurationSec: 4.5,
    speedMult: 1.38,
    shieldDurationSec: 5.0,
    glueArmDelaySec: 0.85,
    gluePuddleDurationSec: 12.0,
    glueRadius: 24,
    glueSlowMult: 0.48,
    glueLingerSec: 0.4,
    glueActiveTagSec: 2.2,
    maxGluePuddles: 4,
    fogDurationSec: 4.5,
    fogVisionRadius: 132
  },

  palette: {
    bgOuter: '#14212B',
    floorLight: '#F3EFE6',
    floorAlt: '#EAE4D7',
    wallDark: '#1E293B',
    wallTop: '#2B3A52',
    wallBorder: '#0F172A',
    doorBg: '#0E7490',
    doorArrow: '#FEF08A',
    chaserRed: '#E11D48',
    chaserAura: '#FB7185',
    freezeIce: '#38BDF8',
    panelBg: '#101C26',
    panelCard: '#192A38',
    ink: '#1C2730',
    cream: '#FFF8E8',
    gold: '#F4B41A',
    okGreen: '#22C55E',
    warnAmber: '#F59E0B'
  }
};

export const LABIRIN_ITEMS = {
  speed: {
    id: 'speed',
    label: 'Sepatu Kilat',
    shortLabel: 'KILAT',
    desc: 'Kecepatan lari meningkat sebentar.',
    color: '#F59E0B'
  },
  shield: {
    id: 'shield',
    label: 'Perisai',
    shortLabel: 'PERISAI',
    desc: 'Kebal dari tangkapan pengejar beberapa detik.',
    color: '#0EA5E9'
  },
  glue: {
    id: 'glue',
    label: 'Jebakan Lem',
    shortLabel: 'LEM',
    desc: 'Menaruh genangan lem di lantai yang memperlambat siapa pun yang menginjak.',
    color: '#84CC16'
  },
  fog: {
    id: 'fog',
    label: 'Kabut',
    shortLabel: 'KABUT',
    desc: 'Menggelapkan sebagian area pandang pengejar selama beberapa detik.',
    color: '#8B5CF6'
  }
};

// Legenda grid 19x13:
// # = dinding tebal
// . = lantai lorong terbuka
// >, <, ^, v = pintu satu arah (hanya bisa dilewati sesuai arah panah)
export const LABIRIN_MAPS = [
  {
    id: 'labirin-putar',
    name: 'Labirin 1: Jalur Putar',
    tag: 'MUDAH - MEMUTAR',
    desc: 'Banyak jalur memutar dan lorong lebar untuk mengecoh pengejar.',
    accent: '#0E7490',
    rows: [
      '###################',
      '#........#........#',
      '#.###.##.#.##.###.#',
      '#.#.............#.#',
      '#.#.###.###.###.#.#',
      '#...#.........#...#',
      '###.#.#.###.#.#.###',
      '#...#.........#...#',
      '#.#.###.###.###.#.#',
      '#.#.............#.#',
      '#.###.##.#.##.###.#',
      '#........#........#',
      '###################'
    ],
    chaserSpawn: { col: 1, row: 1 },
    runnerSpawns: [
      { col: 17, row: 11 },
      { col: 17, row: 1 },
      { col: 1, row: 11 }
    ]
  },
  {
    id: 'labirin-pintu',
    name: 'Labirin 2: Pintu Satu Arah',
    tag: 'SEDANG - PINTAS',
    desc: 'Dilengkapi jalan pintas tengah dan 4 pintu satu arah.',
    accent: '#D97706',
    rows: [
      '###################',
      '#.......#.........#',
      '#.#####.#.#######.#',
      '#.#.....>.......#.#',
      '#.#.###.#.###.#.#.#',
      '#...#.......#.#...#',
      '#.#^###.#.###v###.#',
      '#...#.#.......#...#',
      '#.#.#.###.#.###.#.#',
      '#.#.......<.....#.#',
      '#.#######.#.#####.#',
      '#.........#.......#',
      '###################'
    ],
    chaserSpawn: { col: 1, row: 1 },
    runnerSpawns: [
      { col: 17, row: 11 },
      { col: 17, row: 1 },
      { col: 1, row: 11 }
    ]
  },
  {
    id: 'labirin-buntu',
    name: 'Labirin 3: Lorong Buntu',
    tag: 'SULIT - BUNTU',
    desc: 'Lorong berliku ketat dengan banyak jalan buntu yang menjebak.',
    accent: '#9333EA',
    rows: [
      '###################',
      '#...#...#.#...#...#',
      '###.#.#.#.#.#.#.###',
      '#.....#.....#.....#',
      '#.###.###.###.###.#',
      '#.#...#.....#...#.#',
      '#.#####.###.#####.#',
      '#.#...#.....#...#.#',
      '#.###.###.###.###.#',
      '#.....#.....#.....#',
      '###.#.#.#.#.#.#.###',
      '#...#...#.#...#...#',
      '###################'
    ],
    chaserSpawn: { col: 1, row: 1 },
    runnerSpawns: [
      { col: 17, row: 9 },
      { col: 15, row: 3 },
      { col: 3, row: 9 }
    ]
  }
];

export const LABIRIN_MAP_OPTIONS = [
  {
    id: 'random',
    name: 'Acak Tiap Ronde',
    tag: 'ACAK',
    desc: 'Setiap ronde berpindah acak di antara 3 labirin berbeda.',
    accent: '#0E7490'
  },
  ...LABIRIN_MAPS.map((m) => ({
    id: m.id,
    name: m.name,
    tag: m.tag,
    desc: m.desc,
    accent: m.accent
  }))
];
