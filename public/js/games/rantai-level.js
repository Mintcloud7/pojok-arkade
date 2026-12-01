import { RANTAI_CONFIG } from './rantai-config.js';

// 12 potongan (chunk) platform vertikal yang dirangkai dari dasar gua (y = 0) menuju puncak (y = -4180).
// Semua koordinat platform memakai sudut kiri-atas (x, y, w, h) dengan y ke atas bernilai negatif.
export const RANTAI_CHUNKS = [
  {
    id: 1,
    name: 'Dasar Kawah',
    yBottom: 0,
    yTop: -360,
    platforms: [
      { x: 48, y: 0, w: 864, h: 56, kind: 'solid' },
      { x: 560, y: -88, w: 220, h: 24, kind: 'solid' },
      { x: 240, y: -176, w: 230, h: 24, kind: 'solid' },
      { x: 500, y: -268, w: 210, h: 24, kind: 'solid' },
      { x: 740, y: -350, w: 28, h: 120, kind: 'grip' },
      { x: 260, y: -354, w: 200, h: 24, kind: 'solid' }
    ]
  },
  {
    id: 2,
    name: 'Teras Batu Pijar',
    yBottom: -360,
    yTop: -720,
    platforms: [
      { x: 520, y: -444, w: 190, h: 24, kind: 'solid' },
      { x: 760, y: -560, w: 30, h: 130, kind: 'grip' },
      { x: 540, y: -540, w: 170, h: 24, kind: 'solid' },
      { x: 230, y: -632, w: 220, h: 24, kind: 'solid' },
      { x: 480, y: -718, w: 210, h: 24, kind: 'solid' }
    ]
  },
  {
    id: 3,
    name: 'Jurang Pegangan',
    yBottom: -720,
    yTop: -1080,
    platforms: [
      { x: 200, y: -808, w: 190, h: 24, kind: 'grip' },
      { x: 120, y: -960, w: 28, h: 155, kind: 'grip' },
      { x: 240, y: -904, w: 170, h: 24, kind: 'solid' },
      { x: 470, y: -992, w: 180, h: 24, kind: 'grip' },
      { x: 320, y: -1080, w: 320, h: 28, kind: 'solid' }
    ],
    checkpoint: { id: 1, x: 480, y: -1080, platformX: 320, platformW: 320, label: 'Pos 1 (30m)' }
  },
  {
    id: 4,
    name: 'Lorong Ayunan',
    yBottom: -1080,
    yTop: -1440,
    platforms: [
      { x: 560, y: -1168, w: 180, h: 24, kind: 'solid' },
      { x: 770, y: -1290, w: 28, h: 135, kind: 'grip' },
      { x: 540, y: -1260, w: 170, h: 24, kind: 'grip' },
      { x: 270, y: -1352, w: 190, h: 24, kind: 'solid' },
      { x: 140, y: -1440, w: 190, h: 24, kind: 'solid' }
    ]
  },
  {
    id: 5,
    name: 'Jembatan Bergerak',
    yBottom: -1440,
    yTop: -1800,
    platforms: [
      { x: 310, y: -1530, w: 160, h: 22, kind: 'moving', moveDx: 170, moveDy: 0, moveSpeed: 58, phase: 0 },
      { x: 640, y: -1622, w: 190, h: 24, kind: 'solid' },
      { x: 850, y: -1740, w: 28, h: 128, kind: 'grip' },
      { x: 430, y: -1712, w: 170, h: 24, kind: 'grip' },
      { x: 200, y: -1800, w: 200, h: 24, kind: 'solid' }
    ]
  },
  {
    id: 6,
    name: 'Punggung Belerang',
    yBottom: -1800,
    yTop: -2160,
    platforms: [
      { x: 460, y: -1890, w: 180, h: 24, kind: 'solid' },
      { x: 700, y: -1982, w: 140, h: 24, kind: 'grip' },
      { x: 480, y: -2074, w: 160, h: 24, kind: 'solid' },
      { x: 280, y: -2160, w: 340, h: 28, kind: 'solid' }
    ],
    checkpoint: { id: 2, x: 450, y: -2160, platformX: 280, platformW: 340, label: 'Pos 2 (60m)' }
  },
  {
    id: 7,
    name: 'Cerobong Pegangan',
    yBottom: -2160,
    yTop: -2520,
    platforms: [
      { x: 130, y: -2250, w: 200, h: 24, kind: 'solid' },
      { x: 350, y: -2420, w: 30, h: 175, kind: 'grip' },
      { x: 430, y: -2342, w: 150, h: 24, kind: 'grip' },
      { x: 640, y: -2432, w: 160, h: 24, kind: 'solid' },
      { x: 440, y: -2520, w: 170, h: 24, kind: 'solid' }
    ]
  },
  {
    id: 8,
    name: 'Batu Terpisah Magma',
    yBottom: -2520,
    yTop: -2880,
    platforms: [
      { x: 220, y: -2612, w: 140, h: 24, kind: 'solid' },
      { x: 430, y: -2702, w: 130, h: 24, kind: 'grip' },
      { x: 630, y: -2792, w: 130, h: 24, kind: 'solid' },
      { x: 450, y: -2880, w: 150, h: 24, kind: 'grip' }
    ]
  },
  {
    id: 9,
    name: 'Tangga Magma',
    yBottom: -2880,
    yTop: -3240,
    platforms: [
      { x: 210, y: -2970, w: 150, h: 24, kind: 'solid' },
      { x: 130, y: -3120, w: 28, h: 150, kind: 'grip' },
      { x: 250, y: -3062, w: 140, h: 24, kind: 'grip' },
      { x: 470, y: -3152, w: 150, h: 24, kind: 'solid' },
      { x: 340, y: -3240, w: 340, h: 28, kind: 'solid' }
    ],
    checkpoint: { id: 3, x: 510, y: -3240, platformX: 340, platformW: 340, label: 'Pos 3 (90m)' }
  },
  {
    id: 10,
    name: 'Lintasan Ayun Tinggi',
    yBottom: -3240,
    yTop: -3600,
    platforms: [
      { x: 680, y: -3332, w: 150, h: 24, kind: 'grip' },
      { x: 380, y: -3422, w: 150, h: 22, kind: 'moving', moveDx: 140, moveDy: 0, moveSpeed: 64, phase: 1.4 },
      { x: 160, y: -3512, w: 160, h: 24, kind: 'solid' },
      { x: 390, y: -3600, w: 160, h: 24, kind: 'grip' }
    ]
  },
  {
    id: 11,
    name: 'Dinding Terjal Kawah',
    yBottom: -3600,
    yTop: -3960,
    platforms: [
      { x: 630, y: -3692, w: 140, h: 24, kind: 'solid' },
      { x: 820, y: -3835, w: 30, h: 155, kind: 'grip' },
      { x: 560, y: -3784, w: 130, h: 24, kind: 'grip' },
      { x: 310, y: -3874, w: 140, h: 24, kind: 'solid' },
      { x: 160, y: -3960, w: 160, h: 24, kind: 'grip' }
    ]
  },
  {
    id: 12,
    name: 'Puncak Kawah',
    yBottom: -3960,
    yTop: -4320,
    platforms: [
      { x: 400, y: -4050, w: 150, h: 24, kind: 'solid' },
      { x: 620, y: -4120, w: 130, h: 24, kind: 'grip' },
      { x: 250, y: -4180, w: 460, h: 32, kind: 'solid', isSummit: true }
    ],
    summit: { x: 250, y: -4180, w: 460, h: 32, zoneX: 260, zoneY: -4270, zoneW: 440, zoneH: 94 }
  }
];

// Susun level lengkap beserta koordinat spawn, checkpoint awal, dan zona kemenangan.
export function buildRantaiLevel(config = RANTAI_CONFIG) {
  const platforms = [];
  const checkpoints = [
    {
      id: 0,
      x: 340,
      y: config.world.startFloorY,
      platformX: config.world.wallThickness,
      platformW: config.world.width - config.world.wallThickness * 2,
      label: 'Dasar Kawah (0m)',
      activated: true
    }
  ];
  let summit = null;

  for (const chunk of RANTAI_CHUNKS) {
    for (const p of chunk.platforms) {
      platforms.push({
        ...p,
        chunkId: chunk.id,
        baseX: p.x,
        baseY: p.y
      });
    }
    if (chunk.checkpoint) {
      checkpoints.push({
        ...chunk.checkpoint,
        activated: false
      });
    }
    if (chunk.summit) {
      summit = { ...chunk.summit };
    }
  }

  const summitY = summit ? summit.y : -4180;
  const summitMeters = Math.round(Math.abs(summitY - config.world.startFloorY) / config.world.pixelsPerMeter);

  return {
    width: config.world.width,
    wallThickness: config.world.wallThickness,
    startFloorY: config.world.startFloorY,
    ceilingY: config.world.ceilingY,
    summitY,
    summitMeters,
    summit,
    platforms,
    checkpoints
  };
}
