// Data lintasan dan pembangun geometri Catmull-Rom untuk NEON DRIFT.
const RAW_TRACKS = [
  {
    id: 'apex-gp',
    name: 'NEO-TOKYO GRAND PRIX',
    tag: 'DISTRIK PUSAT',
    description: 'Bulevar GP super panjang dengan trek lurus nitro raksasa, tikungan S cepat, chicane kota, dan hairpin plaza.',
    accent: '#00E5FF',
    secondaryAccent: '#4D7CFF',
    skyHorizon: '#102447',
    fogColor: '#070E1E',
    lampColor: '#8CEEFF',
    trackWidth: 214,
    sampleCount: 720,
    checkpoints: 14,
    points: [
      { x: -2500, y: -1620 },
      { x: -1100, y: -1660 },
      { x: 400, y: -1660 },
      { x: 1950, y: -1620 },
      { x: 2950, y: -1350 },
      { x: 3180, y: -520 },
      { x: 2420, y: -120 },
      { x: 1620, y: -380 },
      { x: 1080, y: 120 },
      { x: 1780, y: 580 },
      { x: 2880, y: 520 },
      { x: 3120, y: 1280 },
      { x: 2220, y: 1740 },
      { x: 960, y: 1580 },
      { x: 240, y: 1040 },
      { x: -420, y: 1580 },
      { x: -1580, y: 1680 },
      { x: -2780, y: 1420 },
      { x: -3120, y: 660 },
      { x: -2360, y: 240 },
      { x: -1620, y: -140 },
      { x: -2540, y: -560 },
      { x: -3080, y: -1160 }
    ],
    items: [
      { ratio: 0.04, offset: 0, kind: 'boost' },
      { ratio: 0.10, offset: -0.24, kind: 'megaNitro' },
      { ratio: 0.16, offset: 0.22, kind: 'emp' },
      { ratio: 0.22, offset: 0, kind: 'shield' },
      { ratio: 0.28, offset: -0.22, kind: 'oil' },
      { ratio: 0.34, offset: 0.24, kind: 'boost' },
      { ratio: 0.40, offset: 0, kind: 'overdrive' },
      { ratio: 0.47, offset: -0.24, kind: 'megaNitro' },
      { ratio: 0.53, offset: 0.22, kind: 'emp' },
      { ratio: 0.60, offset: 0, kind: 'boost' },
      { ratio: 0.66, offset: -0.22, kind: 'oil' },
      { ratio: 0.73, offset: 0.24, kind: 'shield' },
      { ratio: 0.80, offset: 0, kind: 'overdrive' },
      { ratio: 0.86, offset: -0.2, kind: 'megaNitro' },
      { ratio: 0.93, offset: 0.22, kind: 'boost' }
    ]
  },
  {
    id: 'drift-canyon',
    name: 'SHIBUYA SWITCHBACKS',
    tag: 'BLOK KOMERSIAL',
    description: 'Jalanan distrik komersial bergerigi dengan 6 hairpin blok gedung beruntun untuk rantai drift tanpa henti.',
    accent: '#FF9424',
    secondaryAccent: '#FFE033',
    skyHorizon: '#2B1830',
    fogColor: '#120A19',
    lampColor: '#FFD699',
    trackWidth: 212,
    sampleCount: 760,
    checkpoints: 14,
    points: [
      { x: -2650, y: -1560 },
      { x: -1650, y: -1640 },
      { x: -1180, y: -740 },
      { x: -580, y: -1620 },
      { x: 380, y: -1620 },
      { x: 780, y: -660 },
      { x: 1460, y: -1620 },
      { x: 2560, y: -1580 },
      { x: 3060, y: -880 },
      { x: 2220, y: -220 },
      { x: 3040, y: 420 },
      { x: 2760, y: 1420 },
      { x: 1680, y: 1640 },
      { x: 1080, y: 740 },
      { x: 420, y: 1640 },
      { x: -560, y: 1620 },
      { x: -1020, y: 680 },
      { x: -1720, y: 1640 },
      { x: -2780, y: 1440 },
      { x: -3080, y: 520 },
      { x: -2240, y: -80 },
      { x: -3040, y: -820 }
    ],
    items: [
      { ratio: 0.04, offset: 0, kind: 'megaNitro' },
      { ratio: 0.10, offset: 0.24, kind: 'boost' },
      { ratio: 0.16, offset: -0.24, kind: 'oil' },
      { ratio: 0.22, offset: 0, kind: 'overdrive' },
      { ratio: 0.28, offset: 0.22, kind: 'emp' },
      { ratio: 0.34, offset: -0.22, kind: 'shield' },
      { ratio: 0.40, offset: 0, kind: 'boost' },
      { ratio: 0.46, offset: 0.24, kind: 'megaNitro' },
      { ratio: 0.52, offset: -0.24, kind: 'oil' },
      { ratio: 0.58, offset: 0, kind: 'emp' },
      { ratio: 0.64, offset: 0.22, kind: 'overdrive' },
      { ratio: 0.70, offset: -0.22, kind: 'boost' },
      { ratio: 0.76, offset: 0, kind: 'megaNitro' },
      { ratio: 0.82, offset: 0.24, kind: 'shield' },
      { ratio: 0.88, offset: -0.22, kind: 'oil' },
      { ratio: 0.94, offset: 0, kind: 'boost' }
    ]
  },
  {
    id: 'skyline-express',
    name: 'SKYLINE MEGAPIERWAY',
    tag: 'TOL LAYANG CYBER',
    description: 'Tol layang pesisir mega panjang melintasi jembatan lurus ultra cepat dan dua semenanjung pelabuhan neon.',
    accent: '#B366FF',
    secondaryAccent: '#00E5FF',
    skyHorizon: '#1D1445',
    fogColor: '#0A081D',
    lampColor: '#D6B8FF',
    trackWidth: 218,
    sampleCount: 860,
    checkpoints: 14,
    points: [
      { x: -3120, y: -1560 },
      { x: -1350, y: -1620 },
      { x: 550, y: -1620 },
      { x: 2450, y: -1560 },
      { x: 3420, y: -1040 },
      { x: 3380, y: -160 },
      { x: 2440, y: 120 },
      { x: 1620, y: -460 },
      { x: 780, y: -360 },
      { x: 960, y: 420 },
      { x: 2180, y: 740 },
      { x: 3260, y: 1020 },
      { x: 3120, y: 1780 },
      { x: 1800, y: 1920 },
      { x: 360, y: 1640 },
      { x: -240, y: 820 },
      { x: -940, y: 780 },
      { x: -1420, y: 1680 },
      { x: -2680, y: 1840 },
      { x: -3460, y: 1180 },
      { x: -3320, y: 260 },
      { x: -2220, y: -80 },
      { x: -3220, y: -620 }
    ],
    items: [
      { ratio: 0.03, offset: 0, kind: 'boost' },
      { ratio: 0.09, offset: 0.22, kind: 'overdrive' },
      { ratio: 0.15, offset: -0.22, kind: 'megaNitro' },
      { ratio: 0.21, offset: 0, kind: 'emp' },
      { ratio: 0.27, offset: 0.24, kind: 'shield' },
      { ratio: 0.33, offset: -0.24, kind: 'boost' },
      { ratio: 0.39, offset: 0, kind: 'oil' },
      { ratio: 0.45, offset: 0.22, kind: 'megaNitro' },
      { ratio: 0.51, offset: -0.22, kind: 'overdrive' },
      { ratio: 0.57, offset: 0, kind: 'boost' },
      { ratio: 0.63, offset: 0.24, kind: 'emp' },
      { ratio: 0.69, offset: -0.24, kind: 'shield' },
      { ratio: 0.75, offset: 0, kind: 'megaNitro' },
      { ratio: 0.81, offset: 0.22, kind: 'oil' },
      { ratio: 0.88, offset: -0.22, kind: 'overdrive' },
      { ratio: 0.94, offset: 0, kind: 'boost' }
    ]
  },
  {
    id: 'nexus-interchange',
    name: 'NEXUS CROSSING PLAZA',
    tag: 'PERSIMPANGAN KOTA',
    description: 'Sirkuit persimpangan asimetris raksasa: sektor barat berkecepatan tinggi menyilang ke distrik teknis timur.',
    accent: '#FF2A9D',
    secondaryAccent: '#2BFF6E',
    skyHorizon: '#2D1036',
    fogColor: '#11071A',
    lampColor: '#FFB3DC',
    trackWidth: 210,
    sampleCount: 740,
    checkpoints: 14,
    hasIntersection: true,
    crossings: [{ x: 0, y: 0 }],
    points: [
      { x: 0, y: 0 },
      { x: 660, y: 660 },
      { x: 1420, y: 1480 },
      { x: 2560, y: 1580 },
      { x: 3180, y: 860 },
      { x: 2420, y: 160 },
      { x: 3140, y: -560 },
      { x: 2740, y: -1520 },
      { x: 1640, y: -1560 },
      { x: 860, y: -860 },
      { x: 0, y: 0 },
      { x: -720, y: 720 },
      { x: -1360, y: 1560 },
      { x: -2480, y: 1660 },
      { x: -3220, y: 920 },
      { x: -3160, y: -240 },
      { x: -2860, y: -1360 },
      { x: -1820, y: -1680 },
      { x: -1120, y: -1120 },
      { x: -540, y: -540 }
    ],
    items: [
      { ratio: 0.05, offset: 0, kind: 'boost' },
      { ratio: 0.12, offset: 0.24, kind: 'shield' },
      { ratio: 0.19, offset: -0.24, kind: 'emp' },
      { ratio: 0.26, offset: 0, kind: 'megaNitro' },
      { ratio: 0.33, offset: 0.22, kind: 'oil' },
      { ratio: 0.40, offset: -0.22, kind: 'overdrive' },
      { ratio: 0.47, offset: 0, kind: 'boost' },
      { ratio: 0.55, offset: 0.24, kind: 'emp' },
      { ratio: 0.62, offset: -0.24, kind: 'megaNitro' },
      { ratio: 0.69, offset: 0, kind: 'shield' },
      { ratio: 0.76, offset: 0.22, kind: 'oil' },
      { ratio: 0.83, offset: -0.22, kind: 'overdrive' },
      { ratio: 0.91, offset: 0, kind: 'boost' }
    ]
  },
  {
    id: 'winding',
    name: 'KOWLOON LABYRINTH',
    tag: 'LABIRIN METROPOLIS',
    description: 'Labirin jalanan kota cyber berlapis yang meliuk masuk ke jantung distrik pencakar langit tanpa persimpangan.',
    accent: '#2BFF6E',
    secondaryAccent: '#00E5FF',
    skyHorizon: '#0B2B2C',
    fogColor: '#051417',
    lampColor: '#A8FFCE',
    trackWidth: 208,
    sampleCount: 960,
    checkpoints: 16,
    points: [
      { x: -2200, y: -1640 },
      { x: -420, y: -1680 },
      { x: 1420, y: -1680 },
      { x: 2560, y: -1440 },
      { x: 2920, y: -540 },
      { x: 2900, y: 680 },
      { x: 2360, y: 1580 },
      { x: 860, y: 1660 },
      { x: -940, y: 1660 },
      { x: -2460, y: 1480 },
      { x: -2880, y: 760 },
      { x: -1960, y: 960 },
      { x: -320, y: 980 },
      { x: 1420, y: 940 },
      { x: 2080, y: 540 },
      { x: 1960, y: 120 },
      { x: 940, y: 260 },
      { x: -560, y: 260 },
      { x: -1940, y: 180 },
      { x: -2420, y: -220 },
      { x: -1340, y: -380 },
      { x: 280, y: -360 },
      { x: 1680, y: -400 },
      { x: 2080, y: -820 },
      { x: 1180, y: -1020 },
      { x: -520, y: -1020 },
      { x: -2060, y: -980 },
      { x: -2780, y: -1180 }
    ],
    items: [
      { ratio: 0.03, offset: 0, kind: 'boost' },
      { ratio: 0.08, offset: -0.24, kind: 'megaNitro' },
      { ratio: 0.14, offset: 0.22, kind: 'oil' },
      { ratio: 0.20, offset: 0, kind: 'shield' },
      { ratio: 0.26, offset: -0.22, kind: 'emp' },
      { ratio: 0.31, offset: 0.24, kind: 'overdrive' },
      { ratio: 0.37, offset: 0, kind: 'boost' },
      { ratio: 0.43, offset: -0.24, kind: 'megaNitro' },
      { ratio: 0.49, offset: 0.22, kind: 'oil' },
      { ratio: 0.55, offset: 0, kind: 'emp' },
      { ratio: 0.61, offset: -0.22, kind: 'shield' },
      { ratio: 0.66, offset: 0.24, kind: 'boost' },
      { ratio: 0.72, offset: 0, kind: 'overdrive' },
      { ratio: 0.78, offset: -0.22, kind: 'megaNitro' },
      { ratio: 0.84, offset: 0.22, kind: 'oil' },
      { ratio: 0.90, offset: 0, kind: 'emp' },
      { ratio: 0.95, offset: -0.2, kind: 'boost' }
    ]
  },
  {
    id: 'crossroads',
    name: 'MIDTOWN TWIN CROSS',
    tag: 'SIMPANG GANDA',
    description: 'Jalan arteri tiga distrik dengan DUA persimpangan empat arah aktif yang menguji timing nitro dan selip antar lawan.',
    accent: '#FF4D79',
    secondaryAccent: '#FFD43B',
    skyHorizon: '#2C1429',
    fogColor: '#120815',
    lampColor: '#FFC4D6',
    trackWidth: 208,
    sampleCount: 780,
    checkpoints: 14,
    hasIntersection: true,
    crossings: [
      { x: -1350, y: 0 },
      { x: 1350, y: 0 }
    ],
    points: [
      { x: -1350, y: 0 },
      { x: -680, y: -680 },
      { x: 0, y: -1020 },
      { x: 680, y: -680 },
      { x: 1350, y: 0 },
      { x: 2040, y: 690 },
      { x: 2920, y: 1120 },
      { x: 3560, y: 520 },
      { x: 3560, y: -520 },
      { x: 2920, y: -1120 },
      { x: 2040, y: -690 },
      { x: 1350, y: 0 },
      { x: 680, y: 680 },
      { x: 0, y: 1020 },
      { x: -680, y: 680 },
      { x: -1350, y: 0 },
      { x: -2040, y: -690 },
      { x: -2920, y: -1120 },
      { x: -3560, y: -520 },
      { x: -3560, y: 520 },
      { x: -2920, y: 1120 },
      { x: -2040, y: 690 }
    ],
    items: [
      { ratio: 0.04, offset: 0, kind: 'boost' },
      { ratio: 0.11, offset: 0.22, kind: 'shield' },
      { ratio: 0.18, offset: -0.22, kind: 'megaNitro' },
      { ratio: 0.25, offset: 0, kind: 'emp' },
      { ratio: 0.32, offset: 0.24, kind: 'oil' },
      { ratio: 0.39, offset: -0.24, kind: 'overdrive' },
      { ratio: 0.46, offset: 0, kind: 'boost' },
      { ratio: 0.54, offset: 0.22, kind: 'megaNitro' },
      { ratio: 0.61, offset: -0.22, kind: 'emp' },
      { ratio: 0.68, offset: 0, kind: 'shield' },
      { ratio: 0.75, offset: 0.24, kind: 'oil' },
      { ratio: 0.82, offset: -0.24, kind: 'overdrive' },
      { ratio: 0.89, offset: 0, kind: 'boost' },
      { ratio: 0.95, offset: 0.2, kind: 'megaNitro' }
    ]
  }
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3)
  };
}

function buildTrackGeometry(raw) {
  const pts = raw.points;
  const count = pts.length;
  const oversamplePerSeg = 40;
  const dense = [];

  for (let i = 0; i < count; i += 1) {
    const p0 = pts[(i - 1 + count) % count];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % count];
    const p3 = pts[(i + 2) % count];
    for (let s = 0; s < oversamplePerSeg; s += 1) {
      dense.push(catmullRom(p0, p1, p2, p3, s / oversamplePerSeg));
    }
  }

  const cumLen = [0];
  let totalLength = 0;
  for (let i = 1; i <= dense.length; i += 1) {
    const prev = dense[i - 1];
    const curr = dense[i % dense.length];
    totalLength += Math.hypot(curr.x - prev.x, curr.y - prev.y);
    cumLen.push(totalLength);
  }

  const n = raw.sampleCount;
  const samples = [];
  let denseIdx = 0;

  for (let i = 0; i < n; i += 1) {
    const targetS = (i / n) * totalLength;
    while (denseIdx < dense.length - 1 && cumLen[denseIdx + 1] < targetS) {
      denseIdx += 1;
    }
    const segStart = cumLen[denseIdx];
    const segEnd = cumLen[denseIdx + 1];
    const frac = segEnd > segStart ? (targetS - segStart) / (segEnd - segStart) : 0;
    const a = dense[denseIdx];
    const b = dense[(denseIdx + 1) % dense.length];
    samples.push({
      x: a.x + (b.x - a.x) * frac,
      y: a.y + (b.y - a.y) * frac,
      s: targetS,
      tx: 1,
      ty: 0,
      nx: 0,
      ny: 1,
      leftX: 0,
      leftY: 0,
      rightX: 0,
      rightY: 0,
      leftOpen: false,
      rightOpen: false,
      isCrossing: false
    });
  }

  const halfWidth = raw.trackWidth * 0.5;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < n; i += 1) {
    const prev = samples[(i - 1 + n) % n];
    const next = samples[(i + 1) % n];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const tx = dx / len;
    const ty = dy / len;
    const nx = -ty;
    const ny = tx;

    const cur = samples[i];
    cur.tx = tx;
    cur.ty = ty;
    cur.nx = nx;
    cur.ny = ny;
    cur.leftX = cur.x + nx * halfWidth;
    cur.leftY = cur.y + ny * halfWidth;
    cur.rightX = cur.x - nx * halfWidth;
    cur.rightY = cur.y - ny * halfWidth;

    if (cur.leftX < minX) minX = cur.leftX;
    if (cur.leftX > maxX) maxX = cur.leftX;
    if (cur.rightX < minX) minX = cur.rightX;
    if (cur.rightX > maxX) maxX = cur.rightX;
    if (cur.leftY < minY) minY = cur.leftY;
    if (cur.leftY > maxY) maxY = cur.leftY;
    if (cur.rightY < minY) minY = cur.rightY;
    if (cur.rightY > maxY) maxY = cur.rightY;
  }

  if (raw.hasIntersection) {
    const minIndexGap = Math.floor(n * 0.10);
    const openRadiusSq = (halfWidth * 0.96) * (halfWidth * 0.96);
    const crossRadiusSq = (halfWidth * 1.18) * (halfWidth * 1.18);

    for (let i = 0; i < n; i += 1) {
      const a = samples[i];
      for (let j = 0; j < n; j += 1) {
        const idxDiff = Math.min(Math.abs(i - j), n - Math.abs(i - j));
        if (idxDiff < minIndexGap) continue;
        const b = samples[j];

        const cdx = a.x - b.x;
        const cdy = a.y - b.y;
        if (cdx * cdx + cdy * cdy < crossRadiusSq) {
          a.isCrossing = true;
        }

        const ldx = a.leftX - b.x;
        const ldy = a.leftY - b.y;
        if (ldx * ldx + ldy * ldy < openRadiusSq) {
          a.leftOpen = true;
        }

        const rdx = a.rightX - b.x;
        const rdy = a.rightY - b.y;
        if (rdx * rdx + rdy * rdy < openRadiusSq) {
          a.rightOpen = true;
        }
      }
    }
  }

  const checkpointIndices = [];
  for (let c = 0; c < raw.checkpoints; c += 1) {
    checkpointIndices.push(Math.floor((c / raw.checkpoints) * n));
  }

  const itemSpawns = raw.items.map((item, idx) => {
    const sampleIdx = Math.floor(item.ratio * n) % n;
    const sample = samples[sampleIdx];
    const lat = (item.offset || 0) * halfWidth;
    return {
      id: `${raw.id}-item-${idx}`,
      kind: item.kind,
      x: sample.x + sample.nx * lat,
      y: sample.y + sample.ny * lat,
      angle: Math.atan2(sample.ty, sample.tx),
      sampleIdx
    };
  });

  const pad = 110;
  const bounds = {
    minX: minX - pad,
    maxX: maxX + pad,
    minY: minY - pad,
    maxY: maxY + pad,
    width: maxX - minX + pad * 2,
    height: maxY - minY + pad * 2,
    cx: (minX + maxX) * 0.5,
    cy: (minY + maxY) * 0.5
  };

  const lengthKm = (totalLength / 6000).toFixed(1);

  return {
    id: raw.id,
    name: raw.name,
    tag: raw.tag,
    description: raw.description,
    accent: raw.accent,
    secondaryAccent: raw.secondaryAccent,
    skyHorizon: raw.skyHorizon || '#102447',
    fogColor: raw.fogColor || '#070E1E',
    lampColor: raw.lampColor || '#8CEEFF',
    trackWidth: raw.trackWidth,
    halfWidth,
    hasIntersection: Boolean(raw.hasIntersection),
    crossings: Array.isArray(raw.crossings) ? raw.crossings : raw.hasIntersection ? [{ x: 0, y: 0 }] : [],
    totalLength,
    lengthLabel: `${lengthKm} KM`,
    samples,
    checkpointIndices,
    itemSpawns,
    bounds
  };
}

export const TRACKS = RAW_TRACKS.map(buildTrackGeometry);

export function getTrackById(id) {
  return TRACKS.find((t) => t.id === id) || TRACKS[0];
}

export function getTrackSummaries() {
  return TRACKS.map((t) => ({
    id: t.id,
    name: t.name,
    tag: t.tag,
    lengthLabel: t.lengthLabel,
    accent: t.accent,
    description: t.description
  }));
}
