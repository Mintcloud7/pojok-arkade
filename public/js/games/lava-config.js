// Konfigurasi terpusat dan peta ruangan untuk game 2D LANTAI LAVA.
// Semua angka fisika lompat, kecepatan lava, runtuh platform, cooldown dorong, item, dan jumlah ronde dikumpulkan di sini.

export const LAVA_CONFIG = {
  world: {
    width: 1280,
    height: 720,
    hudTopHeight: 66,
    wallMargin: 44,
    spectatorY: 118
  },

  match: {
    totalRounds: 5,
    roundCountdownSec: 2.2,
    roundResultSec: 3.6,
    winRoundPoints: 1,
    sessionPointsByRank: [15, 10, 6, 3],
    tutorialDismissGraceSec: 0.6
  },

  player: {
    width: 34,
    height: 44,
    moveSpeed: 340,
    groundAccel: 2600,
    groundDecel: 2800,
    airAccel: 1850,
    airDecel: 600,
    gravity: 1650,
    fallGravityMult: 1.32,
    maxFallSpeed: 880,
    jumpVelocity: -670,
    jumpCutMult: 0.48,
    coyoteTimeSec: 0.12,
    jumpBufferSec: 0.12,
    maxJumps: 1,
    stateSyncIntervalSec: 0.1,
    sinkDurationSec: 0.85
  },

  push: {
    cooldownSec: 1.35,
    rangeX: 80,
    rangeY: 56,
    forceX: 520,
    forceY: -220,
    stunSec: 0.24,
    animSec: 0.22,
    shieldRecoilX: 190
  },

  lava: {
    startY: 662,
    riseDelaySec: 4.0,
    riseSpeedBase: 11.5,
    riseSpeedLate: 17.0,
    latePhaseSec: 26.0,
    minTopY: 168,
    waveAmp: 6,
    waveFreq: 0.022,
    waveSpeed: 3.2,
    touchMargin: 6
  },

  platforms: {
    collapseStartDelaySec: 6.5,
    collapseIntervalSec: 4.6,
    collapseMinIntervalSec: 2.6,
    warningDurationSec: 2.5,
    fragileWarnSec: 2.1,
    fallGravity: 1100,
    minSafePlatforms: 2
  },

  items: {
    firstSpawnDelaySec: 4.5,
    spawnIntervalSec: 7.2,
    maxOnField: 2,
    pickupRadius: 34,
    shieldDurationSec: 6.5,
    superJumpMult: 1.38,
    lavaFreezeSec: 5.5
  },

  palette: {
    wallBg: '#273545',
    wallStripe: '#2F4052',
    wallTrim: '#1A2530',
    hudBarBg: '#12222E',
    lavaCore: '#E84418',
    lavaCrest: '#FFBE3B',
    lavaDeep: '#A61D0D',
    lavaIce: '#67E8F9',
    lavaIceDeep: '#0E7490',
    ink: '#1C2730',
    cream: '#FFF8E8',
    warnTint: '#FF5A36',
    okGreen: '#22C55E',
    gold: '#F4B41A',
    dangerRed: '#EF4444'
  }
};

export const LAVA_ITEMS = {
  shield: {
    id: 'shield',
    label: 'Perisai',
    shortLabel: 'PERISAI',
    desc: 'Tahan dorongan lawan beberapa detik',
    color: '#38BDF8',
    badgeText: 'S'
  },
  super_jump: {
    id: 'super_jump',
    label: 'Lompat Super',
    shortLabel: 'LOMPAT+',
    desc: 'Satu kali lompatan ekstra tinggi',
    color: '#3BD16F',
    badgeText: '^'
  },
  freeze_lava: {
    id: 'freeze_lava',
    label: 'Beku Lava',
    shortLabel: 'BEKU',
    desc: 'Hentikan kenaikan lava sementara',
    color: '#67E8F9',
    badgeText: '*'
  }
};

export const LAVA_MAPS = [
  {
    id: 'ruang-tamu',
    name: 'Ruang Tamu',
    tag: 'KLASIK',
    desc: 'Sofa tengah lebar, meja kopi, dan rak gantung yang bergetar saat lava naik.',
    accent: '#D9381E',
    bgColor: '#273545',
    spawns: [
      { x: 170, platId: 'rt_lchair' },
      { x: 560, platId: 'rt_sofa' },
      { x: 720, platId: 'rt_sofa' },
      { x: 1110, platId: 'rt_rchair' }
    ],
    platforms: [
      { id: 'rt_lchair', kind: 'kursi', label: 'Kursi', x: 105, y: 576, w: 126, h: 26, color: '#D96B43' },
      { id: 'rt_ltable', kind: 'meja', label: 'Meja', x: 280, y: 586, w: 158, h: 22, color: '#B57B43' },
      { id: 'rt_sofa', kind: 'sofa', label: 'Sofa', x: 495, y: 578, w: 290, h: 30, color: '#C84B31' },
      { id: 'rt_rtable', kind: 'meja', label: 'Meja', x: 842, y: 586, w: 158, h: 22, color: '#B57B43' },
      { id: 'rt_rchair', kind: 'kursi', label: 'Kursi', x: 1049, y: 576, w: 126, h: 26, color: '#D96B43' },

      { id: 'rt_lcrate', kind: 'kotak', label: 'Kotak', x: 158, y: 492, w: 124, h: 24, color: '#C9955B', fragile: true },
      { id: 'rt_ldesk', kind: 'meja', label: 'Meja', x: 340, y: 486, w: 148, h: 22, color: '#9D6B3B' },
      { id: 'rt_mott', kind: 'sofa', label: 'Sofa Gerak', x: 572, y: 490, w: 136, h: 24, color: '#E07A5F', moveAxis: 'x', moveRange: 85, moveSpeed: 0.9 },
      { id: 'rt_rdesk', kind: 'meja', label: 'Meja', x: 792, y: 486, w: 148, h: 22, color: '#9D6B3B' },
      { id: 'rt_rcrate', kind: 'kotak', label: 'Kotak', x: 998, y: 492, w: 124, h: 24, color: '#C9955B', fragile: true },

      { id: 'rt_lshelf', kind: 'rak', label: 'Rak', x: 86, y: 398, w: 156, h: 22, color: '#7D5A44' },
      { id: 'rt_lfc', kind: 'kotak', label: 'Kotak', x: 308, y: 396, w: 132, h: 24, color: '#C9955B', fragile: true },
      { id: 'rt_midsofa', kind: 'sofa', label: 'Sofa Atas', x: 526, y: 394, w: 228, h: 26, color: '#3D5A80' },
      { id: 'rt_rfc', kind: 'kotak', label: 'Kotak', x: 840, y: 396, w: 132, h: 24, color: '#C9955B', fragile: true },
      { id: 'rt_rshelf', kind: 'rak', label: 'Rak', x: 1038, y: 398, w: 156, h: 22, color: '#7D5A44' },

      { id: 'rt_ulshelf', kind: 'rak', label: 'Rak Tetap', x: 196, y: 304, w: 162, h: 22, color: '#6D4C3D', anchor: true },
      { id: 'rt_umshelf', kind: 'rak', label: 'Rak Gerak', x: 560, y: 302, w: 160, h: 22, color: '#8F6A4E', moveAxis: 'x', moveRange: 130, moveSpeed: 1.05 },
      { id: 'rt_urshelf', kind: 'rak', label: 'Rak Tetap', x: 922, y: 304, w: 162, h: 22, color: '#6D4C3D', anchor: true },

      { id: 'rt_topleftrak', kind: 'rak', label: 'Lemari', x: 356, y: 214, w: 174, h: 22, color: '#8C583A', anchor: true },
      { id: 'rt_topmid', kind: 'kursi', label: 'Bangku', x: 584, y: 226, w: 112, h: 22, color: '#D96B43' },
      { id: 'rt_toprightrak', kind: 'rak', label: 'Lemari', x: 750, y: 214, w: 174, h: 22, color: '#8C583A', anchor: true }
    ]
  },
  {
    id: 'perpustakaan',
    name: 'Ruang Belajar',
    tag: 'BERTINGKAT',
    desc: 'Rak buku bertingkat, troli buku bergerak, dan kursi tangga yang naik-turun.',
    accent: '#B85D19',
    bgColor: '#2B2B3F',
    spawns: [
      { x: 160, platId: 'pb_ldesk' },
      { x: 470, platId: 'pb_csofa' },
      { x: 810, platId: 'pb_csofa' },
      { x: 1120, platId: 'pb_rdesk' }
    ],
    platforms: [
      { id: 'pb_ldesk', kind: 'meja', label: 'Meja Tulis', x: 96, y: 582, w: 170, h: 22, color: '#A46A3E' },
      { id: 'pb_csofa', kind: 'sofa', label: 'Sofa Baca', x: 400, y: 578, w: 480, h: 28, color: '#2F6E6D' },
      { id: 'pb_rdesk', kind: 'meja', label: 'Meja Tulis', x: 1014, y: 582, w: 170, h: 22, color: '#A46A3E' },

      { id: 'pb_llad', kind: 'kursi', label: 'Tangga', x: 130, y: 490, w: 120, h: 22, color: '#C9955B', moveAxis: 'y', moveRange: 28, moveSpeed: 1.1 },
      { id: 'pb_lcart', kind: 'kotak', label: 'Troli', x: 345, y: 490, w: 138, h: 24, color: '#B87B44', moveAxis: 'x', moveRange: 80, moveSpeed: 0.95 },
      { id: 'pb_cbox', kind: 'kotak', label: 'Tumpuk Buku', x: 576, y: 488, w: 128, h: 24, color: '#8D5B4C', fragile: true },
      { id: 'pb_rcart', kind: 'kotak', label: 'Troli', x: 797, y: 490, w: 138, h: 24, color: '#B87B44', moveAxis: 'x', moveRange: 80, moveSpeed: 0.95, movePhase: Math.PI },
      { id: 'pb_rlad', kind: 'kursi', label: 'Tangga', x: 1030, y: 490, w: 120, h: 22, color: '#C9955B', moveAxis: 'y', moveRange: 28, moveSpeed: 1.1, movePhase: Math.PI },

      { id: 'pb_lrak', kind: 'rak', label: 'Rak Buku', x: 92, y: 394, w: 178, h: 22, color: '#6E473B' },
      { id: 'pb_lchr', kind: 'kursi', label: 'Kursi', x: 334, y: 398, w: 128, h: 22, color: '#C87D4B', fragile: true },
      { id: 'pb_crak', kind: 'rak', label: 'Rak Panjang', x: 528, y: 394, w: 224, h: 22, color: '#7D5446' },
      { id: 'pb_rchr', kind: 'kursi', label: 'Kursi', x: 818, y: 398, w: 128, h: 22, color: '#C87D4B', fragile: true },
      { id: 'pb_rrak', kind: 'rak', label: 'Rak Buku', x: 1010, y: 394, w: 178, h: 22, color: '#6E473B' },

      { id: 'pb_uleft', kind: 'meja', label: 'Balkon', x: 176, y: 300, w: 158, h: 22, color: '#8B5E3C', anchor: true },
      { id: 'pb_umid', kind: 'rak', label: 'Rak Geser', x: 562, y: 300, w: 156, h: 22, color: '#9D6B3B', moveAxis: 'x', moveRange: 135, moveSpeed: 1.12 },
      { id: 'pb_uright', kind: 'meja', label: 'Balkon', x: 946, y: 300, w: 158, h: 22, color: '#8B5E3C', anchor: true },

      { id: 'pb_top_l', kind: 'rak', label: 'Loteng Kiri', x: 340, y: 214, w: 156, h: 22, color: '#7A543E', anchor: true },
      { id: 'pb_top_c', kind: 'sofa', label: 'Sofa Loteng', x: 568, y: 216, w: 144, h: 24, color: '#2F6E6D' },
      { id: 'pb_top_r', kind: 'rak', label: 'Loteng Kanan', x: 784, y: 214, w: 156, h: 22, color: '#7A543E', anchor: true }
    ]
  },
  {
    id: 'gudang-loteng',
    name: 'Gudang Loteng',
    tag: 'LINCAH',
    desc: 'Banyak tumpukan kotak rapuh, palet geser cepat, dan balok atap sempit.',
    accent: '#7A49B8',
    bgColor: '#252E3A',
    spawns: [
      { x: 175, platId: 'gl_box1' },
      { x: 430, platId: 'gl_bench1' },
      { x: 850, platId: 'gl_bench2' },
      { x: 1105, platId: 'gl_box4' }
    ],
    platforms: [
      { id: 'gl_box1', kind: 'kotak', label: 'Kotak', x: 112, y: 582, w: 126, h: 24, color: '#C9955B' },
      { id: 'gl_bench1', kind: 'meja', label: 'Meja Kerja', x: 325, y: 578, w: 205, h: 22, color: '#7D6B5D' },
      { id: 'gl_midbox', kind: 'kotak', label: 'Peti', x: 582, y: 586, w: 116, h: 24, color: '#B57B43', fragile: true },
      { id: 'gl_bench2', kind: 'meja', label: 'Meja Kerja', x: 750, y: 578, w: 205, h: 22, color: '#7D6B5D' },
      { id: 'gl_box4', kind: 'kotak', label: 'Kotak', x: 1042, y: 582, w: 126, h: 24, color: '#C9955B' },

      { id: 'gl_pal1', kind: 'kotak', label: 'Palet', x: 185, y: 490, w: 132, h: 22, color: '#A47148', moveAxis: 'x', moveRange: 75, moveSpeed: 1.15 },
      { id: 'gl_chr1', kind: 'kursi', label: 'Kursi', x: 416, y: 492, w: 116, h: 22, color: '#D96B43', fragile: true },
      { id: 'gl_csofa', kind: 'sofa', label: 'Sofa Lama', x: 576, y: 488, w: 128, h: 26, color: '#7A49B8' },
      { id: 'gl_chr2', kind: 'kursi', label: 'Kursi', x: 748, y: 492, w: 116, h: 22, color: '#D96B43', fragile: true },
      { id: 'gl_pal2', kind: 'kotak', label: 'Palet', x: 963, y: 490, w: 132, h: 22, color: '#A47148', moveAxis: 'x', moveRange: 75, moveSpeed: 1.15, movePhase: Math.PI },

      { id: 'gl_lrak', kind: 'rak', label: 'Rak Besi', x: 96, y: 396, w: 148, h: 22, color: '#64748B' },
      { id: 'gl_lbox', kind: 'kotak', label: 'Peti Rapuh', x: 308, y: 396, w: 124, h: 24, color: '#C9955B', fragile: true },
      { id: 'gl_mrak', kind: 'rak', label: 'Rak Geser', x: 562, y: 394, w: 156, h: 22, color: '#64748B', moveAxis: 'x', moveRange: 95, moveSpeed: 1.2 },
      { id: 'gl_rbox', kind: 'kotak', label: 'Peti Rapuh', x: 848, y: 396, w: 124, h: 24, color: '#C9955B', fragile: true },
      { id: 'gl_rrak', kind: 'rak', label: 'Rak Besi', x: 1036, y: 396, w: 148, h: 22, color: '#64748B' },

      { id: 'gl_fbox_l', kind: 'kotak', label: 'Peti', x: 192, y: 304, w: 132, h: 24, color: '#C9955B', anchor: true },
      { id: 'gl_u_mid1', kind: 'meja', label: 'Balok', x: 432, y: 302, w: 136, h: 20, color: '#8C6239' },
      { id: 'gl_u_mid2', kind: 'meja', label: 'Balok', x: 712, y: 302, w: 136, h: 20, color: '#8C6239' },
      { id: 'gl_fbox_r', kind: 'kotak', label: 'Peti', x: 956, y: 304, w: 132, h: 24, color: '#C9955B', anchor: true },

      { id: 'gl_top_l', kind: 'rak', label: 'Atap Kiri', x: 332, y: 214, w: 162, h: 22, color: '#64748B', anchor: true },
      { id: 'gl_top_m', kind: 'rak', label: 'Balok Geser', x: 576, y: 220, w: 128, h: 20, color: '#7D6B5D', moveAxis: 'x', moveRange: 95, moveSpeed: 1.25 },
      { id: 'gl_top_r', kind: 'rak', label: 'Atap Kanan', x: 786, y: 214, w: 162, h: 22, color: '#64748B', anchor: true }
    ]
  }
];

export const LAVA_MAP_OPTIONS = [
  {
    id: 'random',
    name: 'Acak Tiap Ronde',
    tag: 'ACAK',
    desc: 'Setiap ronde berpindah acak di antara 3 ruangan berbeda.',
    accent: '#D9381E'
  },
  ...LAVA_MAPS.map((m) => ({
    id: m.id,
    name: m.name,
    tag: m.tag,
    desc: m.desc,
    accent: m.accent
  }))
];
