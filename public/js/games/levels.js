// Data 50 level puzzle-platformer kooperatif BARA & TIRTA (5 Babak, grid 24 x 14, TILE = 40 -> 960 x 560 px).
// Legenda tile:
// '#' dinding/lantai batu, '.' udara, 'L' lava, 'W' air, 'G' lumpur hijau,
// 'r' permata merah (Bara), 'b' permata biru (Tirta),
// 'S' spawn Bara, 'T' spawn Tirta, 'F' pintu api (Bara), 'A' pintu air (Tirta),
// 'B' kotak dorong ringan, 'H' batu berat kooperatif (dorong berdua 2P),
// '^' pegas angin, '1' & '2' portal berpasangan.

export const BARA_CHAPTERS = [
  { id: 1, name: 'Pelataran Kuil', startId: 1, endId: 10 },
  { id: 2, name: 'Ruang Timbangan', startId: 11, endId: 20 },
  { id: 3, name: 'Aula Batu Berat', startId: 21, endId: 30 },
  { id: 4, name: 'Labirin Portal', startId: 31, endId: 40 },
  { id: 5, name: 'Puncak Kuil', startId: 41, endId: 50 }
];

export const BARA_TIRTA_LEVELS = [
  // ======================== BABAK 1: PELATARAN KUIL (1-10) ========================
  {
    id: 1,
    chapter: 1,
    name: 'Gerbang Api & Air',
    subtitle: 'Lava aman untuk Bara, air aman untuk Tirta',
    parTime: 35,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#......................#',
      '#.........F..A.........#',
      '#......##########......#',
      '#....r............b....#',
      '#..####..........####..#',
      '#.......r......b.......#',
      '#.....############.....#',
      '#......................#',
      '#.......r......b...#####',
      '#S.T...LL......WW......#',
      '########################'
    ],
    buttons: [],
    levers: [],
    platforms: [],
    pulleys: [],
    gates: []
  },
  {
    id: 2,
    chapter: 1,
    name: 'Kolam Lumpur Kuil',
    subtitle: 'Hindari lumpur hijau dan bantu lewat jalur elemen',
    parTime: 45,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#......................#',
      '#..F.A...b.GG.r........#',
      '#..##################..#',
      '#......................#',
      '#.........b.........####',
      '#.......WWWWWW.........#',
      '#....################..#',
      '#......................#',
      '#..###.......r.....#####',
      '#T.S..GG..LLLLLL.......#',
      '########################'
    ],
    buttons: [],
    levers: [],
    platforms: [],
    pulleys: [],
    gates: []
  },
  {
    id: 3,
    chapter: 1,
    name: 'Tombol Batu Pertama',
    subtitle: 'Injak tombol bergantian untuk membuka jalan dan lift',
    parTime: 55,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#......................#',
      '#.......r..b..F..A.....#',
      '#....###############...#',
      '#......................#',
      '#..###..b..r...........#',
      '#.......WW.LL..........#',
      '#....##############....#',
      '#......................#',
      '#......................#',
      '#S.T.r.........b.......#',
      '########################'
    ],
    buttons: [
      { id: 'btn1a', col: 8, row: 12, color: '#D95326', shape: 'circle' },
      { id: 'btn1b', col: 13, row: 12, color: '#D95326', shape: 'circle' },
      { id: 'btn2a', col: 17, row: 12, color: '#2B7FBF', shape: 'triangle' },
      { id: 'btn2b', col: 16, row: 8, color: '#2B7FBF', shape: 'triangle' }
    ],
    levers: [],
    gates: [
      { id: 'gate1', col: 11, row: 10, hTiles: 3, color: '#D95326', shape: 'circle', triggers: ['btn1a', 'btn1b'], mode: 'any' }
    ],
    platforms: [
      { id: 'plat1', x1: 19, y1: 12.4, x2: 19, y2: 9, wTiles: 3, hTiles: 0.55, speed: 140, color: '#2B7FBF', shape: 'triangle', triggers: ['btn2a', 'btn2b'], mode: 'any' }
    ],
    pulleys: []
  },
  {
    id: 4,
    chapter: 1,
    name: 'Tuas Penjaga Jembatan',
    subtitle: 'Tarik tuas di seberang elemen untuk menggerakkan jembatan',
    parTime: 60,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#......................#',
      '#..........r.b...F.A...#',
      '#....#################.#',
      '#......................#',
      '#..###....b............#',
      '#.......WWWWW.....b....#',
      '#..#################...#',
      '#......................#',
      '#........r..........####',
      '#S.T...LLLLL......r....#',
      '########################'
    ],
    buttons: [],
    levers: [
      { id: 'lev1', col: 15, row: 12, color: '#D95326', shape: 'circle' },
      { id: 'lev2', col: 4, row: 8, color: '#2B7FBF', shape: 'triangle' },
      { id: 'lev3', col: 8, row: 4, color: '#6E8F3C', shape: 'square' }
    ],
    gates: [
      { id: 'gate1', col: 15, row: 1, hTiles: 4, color: '#6E8F3C', shape: 'square', triggers: ['lev3'], mode: 'any' }
    ],
    platforms: [
      { id: 'plat1', x1: 14, y1: 11, x2: 8, y2: 11, wTiles: 3, hTiles: 0.55, speed: 150, color: '#D95326', shape: 'circle', triggers: ['lev1'], mode: 'any' },
      { id: 'plat2', x1: 15, y1: 7, x2: 9, y2: 7, wTiles: 3, hTiles: 0.55, speed: 150, color: '#2B7FBF', shape: 'triangle', triggers: ['lev2'], mode: 'any' }
    ],
    pulleys: []
  },
  {
    id: 5,
    chapter: 1,
    name: 'Kotak Pemberat',
    subtitle: 'Dorong kotak batu sebagai pemberat tombol dan pijakan',
    parTime: 65,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#.........r..b...F..A..#',
      '#.....##################',
      '#......................#',
      '#..###..b....r.........#',
      '#....#..WW...LL..B.....#',
      '#...################...#',
      '#......................#',
      '#..................#####',
      '#......................#',
      '#S.T..B.r.......B..b...#',
      '########################'
    ],
    buttons: [
      { id: 'btn1a', col: 10, row: 12, color: '#D95326', shape: 'circle' },
      { id: 'btn1b', col: 14, row: 12, color: '#D95326', shape: 'circle' },
      { id: 'btn2', col: 6, row: 7, color: '#2B7FBF', shape: 'square' }
    ],
    levers: [],
    gates: [
      { id: 'gate1', col: 12, row: 9, hTiles: 4, color: '#D95326', shape: 'circle', triggers: ['btn1a', 'btn1b'], mode: 'any' },
      { id: 'gate2', col: 15, row: 1, hTiles: 3, color: '#2B7FBF', shape: 'square', triggers: ['btn2'], mode: 'any' }
    ],
    platforms: [],
    pulleys: []
  },
  {
    id: 6,
    chapter: 1,
    name: 'Menara Dua Elemen',
    subtitle: 'Panjat menara terpisah dan buka jalan untuk rekanmu',
    parTime: 75,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#......................#',
      '#.......r..FA..b.......#',
      '#....##############....#',
      '#..........##..........#',
      '#..###.....##.....###..#',
      '#......r...##...b......#',
      '#....##############....#',
      '#..........##..........#',
      '#....r.....##.....b....#',
      '#S...LL....##....WW...T#',
      '########################'
    ],
    buttons: [
      { id: 'btn_R1', col: 9, row: 12, color: '#2B7FBF', shape: 'triangle' },
      { id: 'btn_R1b', col: 6, row: 8, color: '#2B7FBF', shape: 'triangle' },
      { id: 'btn_L1', col: 14, row: 12, color: '#D95326', shape: 'circle' },
      { id: 'btn_L1b', col: 14, row: 8, color: '#D95326', shape: 'circle' }
    ],
    levers: [
      { id: 'lev_R2', col: 9, row: 8, color: '#6E8F3C', shape: 'square' },
      { id: 'lev_L2', col: 14, row: 4, color: '#C98A22', shape: 'diamond' }
    ],
    gates: [
      { id: 'gate_L2', col: 6, row: 1, hTiles: 4, color: '#C98A22', shape: 'diamond', triggers: ['lev_L2'], mode: 'any' },
      { id: 'gate_R2', col: 17, row: 1, hTiles: 4, color: '#6E8F3C', shape: 'square', triggers: ['lev_R2'], mode: 'any' }
    ],
    platforms: [
      { id: 'platL', x1: 2, y1: 12.4, x2: 2, y2: 9, wTiles: 2.8, hTiles: 0.55, speed: 140, color: '#D95326', shape: 'circle', triggers: ['btn_L1', 'btn_L1b'], mode: 'any' },
      { id: 'platR', x1: 19.2, y1: 12.4, x2: 19.2, y2: 9, wTiles: 2.8, hTiles: 0.55, speed: 140, color: '#2B7FBF', shape: 'triangle', triggers: ['btn_R1', 'btn_R1b'], mode: 'any' }
    ],
    pulleys: []
  },
  {
    id: 7,
    chapter: 1,
    name: 'Angin Kuil Kuno',
    subtitle: 'Manfaatkan pegas angin untuk menjangkau tebing tinggi',
    parTime: 80,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#......................#',
      '#.......r.GG.b.....F.A.#',
      '#....###################',
      '#......................#',
      '#............b.........#',
      '#..^..#..B.WWWWW.......#',
      '#..################....#',
      '#......................#',
      '#.........r............#',
      '#S.T....LLLLLL......^..#',
      '########################'
    ],
    buttons: [
      { id: 'btn2', col: 7, row: 8, color: '#2B7FBF', shape: 'square' },
      { id: 'btn3a', col: 15, row: 4, color: '#6E8F3C', shape: 'diamond' },
      { id: 'btn3b', col: 18, row: 4, color: '#6E8F3C', shape: 'diamond' }
    ],
    levers: [
      { id: 'lev1', col: 17, row: 8, color: '#D95326', shape: 'circle' }
    ],
    gates: [
      { id: 'gate1', col: 17, row: 1, hTiles: 4, color: '#6E8F3C', shape: 'diamond', triggers: ['btn3a', 'btn3b'], mode: 'any' }
    ],
    platforms: [
      { id: 'plat1', x1: 15, y1: 11, x2: 9, y2: 11, wTiles: 3, hTiles: 0.55, speed: 155, color: '#D95326', shape: 'circle', triggers: ['lev1'], mode: 'any' },
      { id: 'plat2', x1: 16, y1: 7, x2: 12, y2: 7, wTiles: 3, hTiles: 0.55, speed: 155, color: '#2B7FBF', shape: 'square', triggers: ['btn2'], mode: 'any' }
    ],
    pulleys: []
  },
  {
    id: 8,
    chapter: 1,
    name: 'Jantung Kuil Bara & Tirta',
    subtitle: 'Gabungkan seluruh keahlian dan portal kembar kuil',
    parTime: 95,
    map: [
      '########################',
      '#..............#.......#',
      '#..............#.......#',
      '#..............#.......#',
      '#.......WW.r.1.#.2.b.FA#',
      '#...####################',
      '#......................#',
      '#.......r......b.......#',
      '#.^...LLLLL.....B......#',
      '#.##################...#',
      '#......................#',
      '#.........r....b.......#',
      '#S.T..GG..LL...WW......#',
      '########################'
    ],
    buttons: [
      { id: 'btn1a', col: 18, row: 12, color: '#2B7FBF', shape: 'triangle' },
      { id: 'btn1b', col: 18, row: 8, color: '#2B7FBF', shape: 'triangle' },
      { id: 'btn2', col: 14, row: 8, color: '#6E8F3C', shape: 'square' },
      { id: 'btn_p1', col: 5, row: 4, color: '#C98A22', shape: 'diamond' },
      { id: 'btn_p2', col: 18, row: 4, color: '#C98A22', shape: 'diamond' }
    ],
    levers: [
      { id: 'lev2', col: 4, row: 8, color: '#D95326', shape: 'circle' }
    ],
    gates: [
      { id: 'gate1', col: 12, row: 6, hTiles: 3, color: '#6E8F3C', shape: 'square', triggers: ['btn2'], mode: 'any' },
      { id: 'gate_portal', col: 12, row: 1, hTiles: 4, color: '#C98A22', shape: 'diamond', triggers: ['btn_p1', 'btn_p2'], mode: 'any' }
    ],
    platforms: [
      { id: 'plat1', x1: 20, y1: 12.4, x2: 20, y2: 9, wTiles: 3, hTiles: 0.55, speed: 145, color: '#2B7FBF', shape: 'triangle', triggers: ['btn1a', 'btn1b'], mode: 'any' },
      { id: 'plat2', x1: 3, y1: 7, x2: 7, y2: 7, wTiles: 3, hTiles: 0.55, speed: 155, color: '#D95326', shape: 'circle', triggers: ['lev2'], mode: 'any' }
    ],
    pulleys: []
  },
  {
    id: 9,
    chapter: 1,
    name: 'Tumpuan Bahu Pertama',
    subtitle: 'Berdiri di bahu rekan untuk memanjat tebing tinggi',
    parTime: 50,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#....r............b....#',
      '#...####..........####.#',
      '#......................#',
      '#..........F..A........#',
      '#........########......#',
      '#......................#',
      '#......r..........b....#',
      '#.....####.......####..#',
      '#......................#',
      '#S.T......LL..WW.......#',
      '########################'
    ],
    buttons: [
      { id: 'btn9a', col: 11, row: 12, color: '#D95326', shape: 'circle' },
      { id: 'btn9b', col: 14, row: 12, color: '#2B7FBF', shape: 'triangle' }
    ],
    levers: [
      { id: 'lev9a', col: 8, row: 9, color: '#D95326', shape: 'circle' },
      { id: 'lev9b', col: 18, row: 9, color: '#2B7FBF', shape: 'triangle' }
    ],
    gates: [
      { id: 'gate9', col: 11, row: 1, hTiles: 5, color: '#6E8F3C', shape: 'square', triggers: ['lev9a', 'lev9b'], mode: 'all' }
    ],
    platforms: [
      { id: 'plat9', x1: 2, y1: 12.3, x2: 2, y2: 8, wTiles: 2.5, hTiles: 0.55, speed: 140, color: '#C98A22', shape: 'diamond', triggers: ['btn9a', 'btn9b'], mode: 'any' }
    ],
    pulleys: []
  },
  {
    id: 10,
    chapter: 1,
    name: 'Lompat Dorong Gerbang',
    subtitle: 'Rekan di bawah melompat saat kamu di bahu untuk boost tinggi',
    parTime: 55,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#.......r......b.......#',
      '#......##########......#',
      '#......................#',
      '#..F................A..#',
      '#.####............####.#',
      '#......b........r......#',
      '#.....#####..#####.....#',
      '#......................#',
      '#......................#',
      '#S..T....LL..WW........#',
      '########################'
    ],
    buttons: [
      { id: 'btn10a', col: 4, row: 12, color: '#D95326', shape: 'circle' },
      { id: 'btn10b', col: 19, row: 12, color: '#2B7FBF', shape: 'triangle' }
    ],
    levers: [
      { id: 'lev10', col: 11, row: 3, color: '#6E8F3C', shape: 'diamond' }
    ],
    gates: [
      { id: 'gate10', col: 13, row: 1, hTiles: 3, color: '#6E8F3C', shape: 'diamond', triggers: ['lev10'], mode: 'any' }
    ],
    platforms: [
      { id: 'plat10a', x1: 2.5, y1: 11.8, x2: 2.5, y2: 8.8, wTiles: 2.8, hTiles: 0.55, speed: 145, color: '#D95326', shape: 'circle', triggers: ['btn10a', 'lev10'], mode: 'any' },
      { id: 'plat10b', x1: 18.5, y1: 11.8, x2: 18.5, y2: 8.8, wTiles: 2.8, hTiles: 0.55, speed: 145, color: '#2B7FBF', shape: 'triangle', triggers: ['btn10b', 'lev10'], mode: 'any' }
    ],
    pulleys: []
  },

  // ======================== BABAK 2: RUANG TIMBANGAN (11-20) ========================
  {
    id: 11,
    chapter: 2,
    name: 'Katrol Timbangan',
    subtitle: 'Injak platform A agar platform B terangkat bagi rekanmu',
    parTime: 55,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#..........b....r......#',
      '#.........#######......#',
      '#......................#',
      '#......F..A............#',
      '#.....#######..........#',
      '#......................#',
      '#.........r..b.........#',
      '#........######........#',
      '#......................#',
      '#S.T....WW....LL.......#',
      '########################'
    ],
    buttons: [],
    levers: [
      { id: 'lev11', col: 15, row: 3, color: '#C98A22', shape: 'diamond' }
    ],
    gates: [
      { id: 'gate11', col: 6, row: 1, hTiles: 6, color: '#C98A22', shape: 'diamond', triggers: ['lev11'], mode: 'any' }
    ],
    platforms: [],
    pulleys: [
      { id: 'pul11', xA: 2, xB: 17.5, yTop: 4.4, yBottom: 11.8, wTiles: 3, hTiles: 0.55, speed: 115, initialT: 0.5, color: '#C98A22' }
    ]
  },
  {
    id: 12,
    chapter: 2,
    name: 'Sakelar Api & Air',
    subtitle: 'Tombol API khusus Bara dan tombol AIR khusus Tirta',
    parTime: 60,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#.........F...A........#',
      '#.......#########......#',
      '#......................#',
      '#..r..............b....#',
      '#.####..........####...#',
      '#........b...r.........#',
      '#......#########.......#',
      '#......................#',
      '#......................#',
      '#S.T...LLLL..WWWW......#',
      '########################'
    ],
    buttons: [
      { id: 'btn12f', col: 9, row: 12, color: '#D95326', shape: 'circle', onlyRole: 'bara' },
      { id: 'btn12w', col: 14, row: 12, color: '#2B7FBF', shape: 'triangle', onlyRole: 'tirta' }
    ],
    levers: [
      { id: 'lev12f', col: 3, row: 6, color: '#D95326', shape: 'circle', onlyRole: 'bara' },
      { id: 'lev12w', col: 19, row: 6, color: '#2B7FBF', shape: 'triangle', onlyRole: 'tirta' }
    ],
    gates: [
      { id: 'gate12a', col: 7, row: 1, hTiles: 3, color: '#D95326', shape: 'circle', triggers: ['btn12f', 'lev12f'], mode: 'any' },
      { id: 'gate12b', col: 15, row: 1, hTiles: 3, color: '#2B7FBF', shape: 'triangle', triggers: ['btn12w', 'lev12w'], mode: 'any' }
    ],
    platforms: [
      { id: 'plat12', x1: 17, y1: 12.2, x2: 17, y2: 8.5, wTiles: 2.8, hTiles: 0.55, speed: 145, color: '#2B7FBF', shape: 'triangle', triggers: ['btn12f'], mode: 'any' },
      { id: 'plat12b', x1: 4, y1: 12.2, x2: 4, y2: 8.5, wTiles: 2.8, hTiles: 0.55, speed: 145, color: '#D95326', shape: 'circle', triggers: ['btn12w'], mode: 'any' }
    ],
    pulleys: []
  },
  {
    id: 13,
    chapter: 2,
    name: 'Tombol Waktu Berlari',
    subtitle: 'Tombol berwaktu hanya bertahan singkat, berlari bergantian',
    parTime: 60,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#.....F........A.......#',
      '#....##############....#',
      '#......................#',
      '#.........r..b.........#',
      '#.......########.......#',
      '#......................#',
      '#..r..............b....#',
      '#.####..........####...#',
      '#......................#',
      '#S.T....WW....LL.......#',
      '########################'
    ],
    buttons: [
      { id: 'btn13t', col: 11, row: 12, color: '#C98A22', shape: 'diamond', timerSec: 5 },
      { id: 'btn13u', col: 11, row: 6, color: '#6E8F3C', shape: 'square', timerSec: 5 }
    ],
    levers: [
      { id: 'lev13', col: 19, row: 9, color: '#D95326', shape: 'circle' }
    ],
    gates: [
      { id: 'gate13a', col: 8, row: 1, hTiles: 3, color: '#C98A22', shape: 'diamond', triggers: ['btn13t'], mode: 'any' },
      { id: 'gate13b', col: 14, row: 1, hTiles: 3, color: '#6E8F3C', shape: 'square', triggers: ['btn13u'], mode: 'any' }
    ],
    platforms: [
      { id: 'plat13', x1: 2, y1: 12.2, x2: 2, y2: 7, wTiles: 2.8, hTiles: 0.55, speed: 150, color: '#D95326', shape: 'circle', triggers: ['lev13'], mode: 'any' }
    ],
    pulleys: []
  },
  {
    id: 14,
    chapter: 2,
    name: 'Beban Ganda Katrol',
    subtitle: 'Gunakan kotak kayu di katrol untuk menyeimbangkan berat kalian',
    parTime: 65,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#...F.............A....#',
      '#.######.....######....#',
      '#......................#',
      '#....r......r...b......#',
      '#...###....#######.....#',
      '#......................#',
      '#......................#',
      '#...B.......b..........#',
      '#..####....####........#',
      '#S.T.....LL..WW........#',
      '########################'
    ],
    buttons: [
      { id: 'btn14', col: 13, row: 6, color: '#6E8F3C', shape: 'square' }
    ],
    levers: [],
    gates: [
      { id: 'gate14', col: 6, row: 1, hTiles: 3, color: '#6E8F3C', shape: 'square', triggers: ['btn14'], mode: 'any' }
    ],
    platforms: [],
    pulleys: [
      { id: 'pul14', xA: 19.2, xB: 7.5, yTop: 4.4, yBottom: 11.8, wTiles: 2.8, hTiles: 0.55, speed: 110, initialT: 0.5, color: '#C98A22' }
    ]
  },
  {
    id: 15,
    chapter: 2,
    name: 'Tuas Berantai Elemen',
    subtitle: 'Tarik tuas elemen berwaktu lalu bantu rekanmu melewati gerbang',
    parTime: 65,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#..........F.A.........#',
      '#........#######.......#',
      '#......................#',
      '#...r.............b....#',
      '#.#####.........#####..#',
      '#......................#',
      '#.........b...r........#',
      '#........######........#',
      '#......................#',
      '#S..T...WW...LL........#',
      '########################'
    ],
    buttons: [],
    levers: [
      { id: 'lev15f', col: 3, row: 6, color: '#D95326', shape: 'circle', onlyRole: 'bara', timerSec: 6.5 },
      { id: 'lev15w', col: 19, row: 6, color: '#2B7FBF', shape: 'triangle', onlyRole: 'tirta', timerSec: 6.5 }
    ],
    gates: [
      { id: 'gate15a', col: 8, row: 1, hTiles: 3, color: '#D95326', shape: 'circle', triggers: ['lev15f'], mode: 'any' },
      { id: 'gate15b', col: 14, row: 1, hTiles: 3, color: '#2B7FBF', shape: 'triangle', triggers: ['lev15w'], mode: 'any' }
    ],
    platforms: [],
    pulleys: [
      { id: 'pul15', xA: 6, xB: 15.2, yTop: 7.2, yBottom: 11.8, wTiles: 2.4, hTiles: 0.55, speed: 120, initialT: 0.5, color: '#C98A22' }
    ]
  },
  {
    id: 16,
    chapter: 2,
    name: 'Jungkat-Jungkit Kuil',
    subtitle: 'Naik ke tingkat tengah lalu seberangi katrol berpasangan',
    parTime: 70,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#..r..............b....#',
      '#.###............####..#',
      '#......................#',
      '#..........F.A.........#',
      '#........#######.......#',
      '#......................#',
      '#.........r...b........#',
      '#........######........#',
      '#......................#',
      '#S..T...LL....WW.......#',
      '########################'
    ],
    buttons: [
      { id: 'btn16', col: 11, row: 12, color: '#6E8F3C', shape: 'diamond' }
    ],
    levers: [
      { id: 'lev16', col: 2, row: 3, color: '#C98A22', shape: 'square' }
    ],
    gates: [
      { id: 'gate16', col: 11, row: 1, hTiles: 5, color: '#C98A22', shape: 'square', triggers: ['lev16'], mode: 'any' }
    ],
    platforms: [],
    pulleys: [
      { id: 'pul16', xA: 4.8, xB: 16.5, yTop: 4.5, yBottom: 11.8, wTiles: 2.5, hTiles: 0.55, speed: 120, initialT: 0.5, color: '#C98A22' }
    ]
  },
  {
    id: 17,
    chapter: 2,
    name: 'Lorong Cepat Lumpur',
    subtitle: 'Lumpur hijau berbahaya, aktifkan tuas berwaktu tepat waktu',
    parTime: 70,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#......r.........b.....#',
      '#.....#############....#',
      '#......................#',
      '#.......b.....r........#',
      '#..########..########..#',
      '#......................#',
      '#................F..A..#',
      '#.....GG.....#########.#',
      '#....####..............#',
      '#S.T..LL....GG...WW....#',
      '########################'
    ],
    buttons: [
      { id: 'btn17', col: 10, row: 12, color: '#2B7FBF', shape: 'triangle', timerSec: 6.5 }
    ],
    levers: [
      { id: 'lev17a', col: 17, row: 3, color: '#6E8F3C', shape: 'square', timerSec: 6.5 },
      { id: 'lev17b', col: 6, row: 3, color: '#D95326', shape: 'circle', onlyRole: 'bara' }
    ],
    gates: [
      { id: 'gate17', col: 15, row: 8, hTiles: 2, color: '#6E8F3C', shape: 'square', triggers: ['lev17a', 'lev17b'], mode: 'any' }
    ],
    platforms: [
      { id: 'plat17', x1: 11, y1: 12.2, x2: 11, y2: 8, wTiles: 2.8, hTiles: 0.55, speed: 150, color: '#2B7FBF', shape: 'triangle', triggers: ['btn17'], mode: 'any' }
    ],
    pulleys: []
  },
  {
    id: 18,
    chapter: 2,
    name: 'Tukar Elemen di Ketinggian',
    subtitle: 'Bara lewati lava dan Tirta lewati air untuk menukar posisi',
    parTime: 75,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#..b................r..#',
      '#.###.............####.#',
      '#......................#',
      '#.........F..A.........#',
      '#........######........#',
      '#......................#',
      '#..r...............b...#',
      '#.###.............###..#',
      '#......................#',
      '#T....WWWW..LLLL......S#',
      '########################'
    ],
    buttons: [
      { id: 'btn18a', col: 5, row: 12, color: '#2B7FBF', shape: 'triangle', onlyRole: 'tirta' },
      { id: 'btn18b', col: 17, row: 12, color: '#D95326', shape: 'circle', onlyRole: 'bara' }
    ],
    levers: [
      { id: 'lev18', col: 11, row: 6, color: '#C98A22', shape: 'diamond' }
    ],
    gates: [
      { id: 'gate18', col: 11, row: 1, hTiles: 5, color: '#C98A22', shape: 'diamond', triggers: ['lev18'], mode: 'any' }
    ],
    platforms: [],
    pulleys: [
      { id: 'pul18', xA: 5.2, xB: 15.5, yTop: 4.5, yBottom: 11.8, wTiles: 2.5, hTiles: 0.55, speed: 125, initialT: 0.5, color: '#C98A22' }
    ]
  },
  {
    id: 19,
    chapter: 2,
    name: 'Bahu di Atas Katrol',
    subtitle: 'Gabungkan tumpuan bahu dengan berat katrol untuk memanjat',
    parTime: 75,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#.......r......b.......#',
      '#......##########......#',
      '#......................#',
      '#......F........A......#',
      '#.....####....####.....#',
      '#......................#',
      '#.........r..b.........#',
      '#.......########.......#',
      '#......................#',
      '#S..T....LL..WW........#',
      '########################'
    ],
    buttons: [
      { id: 'btn19', col: 11, row: 9, color: '#6E8F3C', shape: 'square', timerSec: 6.5 }
    ],
    levers: [
      { id: 'lev19', col: 11, row: 3, color: '#C98A22', shape: 'diamond' }
    ],
    gates: [
      { id: 'gate19a', col: 6, row: 1, hTiles: 6, color: '#6E8F3C', shape: 'square', triggers: ['btn19', 'lev19'], mode: 'any' },
      { id: 'gate19b', col: 17, row: 1, hTiles: 6, color: '#C98A22', shape: 'diamond', triggers: ['lev19'], mode: 'any' }
    ],
    platforms: [],
    pulleys: [
      { id: 'pul19', xA: 2, xB: 19, yTop: 4.8, yBottom: 11.8, wTiles: 2.8, hTiles: 0.55, speed: 120, initialT: 0.5, color: '#C98A22' }
    ]
  },
  {
    id: 20,
    chapter: 2,
    name: 'Ujian Ruang Timbangan',
    subtitle: 'Ujian katrol, kotak, sakelar elemen, dan tombol berwaktu',
    parTime: 85,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#....r............b....#',
      '#.######........######.#',
      '#......................#',
      '#..........FA..........#',
      '#........######........#',
      '#......................#',
      '#......B...r....b......#',
      '#.....####....####.....#',
      '#......................#',
      '#S.T....LLLL..WWWW.....#',
      '########################'
    ],
    buttons: [
      { id: 'btn20f', col: 10, row: 12, color: '#D95326', shape: 'circle', onlyRole: 'bara', timerSec: 6.5 },
      { id: 'btn20w', col: 15, row: 12, color: '#2B7FBF', shape: 'triangle', onlyRole: 'tirta', timerSec: 6.5 }
    ],
    levers: [
      { id: 'lev20', col: 11, row: 6, color: '#C98A22', shape: 'diamond' }
    ],
    gates: [
      { id: 'gate20a', col: 8, row: 1, hTiles: 5, color: '#D95326', shape: 'circle', triggers: ['btn20f'], mode: 'any' },
      { id: 'gate20b', col: 14, row: 1, hTiles: 5, color: '#2B7FBF', shape: 'triangle', triggers: ['btn20w'], mode: 'any' }
    ],
    platforms: [],
    pulleys: [
      { id: 'pul20', xA: 2, xB: 19, yTop: 5.1, yBottom: 11.8, wTiles: 2.5, hTiles: 0.55, speed: 125, initialT: 0.5, color: '#C98A22' }
    ]
  },

  // ======================== BABAK 3: AULA BATU BERAT (21-30) ========================
  {
    id: 21,
    chapter: 3,
    name: 'Batu Berat Pertama',
    subtitle: 'Batu besi 2P hanya bisa didorong bersama oleh Bara & Tirta',
    parTime: 55,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#................F..A..#',
      '#..............#########',
      '#......................#',
      '#.......r...b...r...b..#',
      '#......##########......#',
      '#......................#',
      '#......................#',
      '#......................#',
      '#......................#',
      '#S.T..H...........GG...#',
      '########################'
    ],
    buttons: [
      { id: 'btn21', col: 14, row: 12, color: '#6E8F3C', shape: 'square' }
    ],
    levers: [],
    gates: [
      { id: 'gate21', col: 15, row: 1, hTiles: 3, color: '#6E8F3C', shape: 'square', triggers: ['btn21'], mode: 'any' }
    ],
    platforms: [
      { id: 'plat21', x1: 20, y1: 12.2, x2: 20, y2: 7.5, wTiles: 2.8, hTiles: 0.55, speed: 150, color: '#6E8F3C', shape: 'square', triggers: ['btn21'], mode: 'any' }
    ],
    pulleys: []
  },
  {
    id: 22,
    chapter: 3,
    name: 'Injak Serempak',
    subtitle: 'Kedua tombol harus ditekan bersamaan untuk membuka gerbang ganda',
    parTime: 60,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#..........F.A.........#',
      '#.......#########......#',
      '#......................#',
      '#....r............b....#',
      '#.######........######.#',
      '#......................#',
      '#.......r......b.......#',
      '#.....#####..#####.....#',
      '#......................#',
      '#S.T....WW....LL.......#',
      '########################'
    ],
    buttons: [
      { id: 'btn22l', col: 3, row: 6, color: '#D95326', shape: 'circle', timerSec: 6.5 },
      { id: 'btn22r', col: 19, row: 6, color: '#2B7FBF', shape: 'triangle', timerSec: 6.5 }
    ],
    levers: [],
    gates: [
      { id: 'gate22', col: 9, row: 1, hTiles: 3, color: '#C98A22', shape: 'diamond', triggers: ['btn22l', 'btn22r'], mode: 'all' }
    ],
    platforms: [
      { id: 'plat22l', x1: 2, y1: 12.2, x2: 2, y2: 8.5, wTiles: 2.5, hTiles: 0.55, speed: 145, color: '#D95326', shape: 'circle', triggers: ['btn22r'], mode: 'any' },
      { id: 'plat22r', x1: 19.5, y1: 12.2, x2: 19.5, y2: 8.5, wTiles: 2.5, hTiles: 0.55, speed: 145, color: '#2B7FBF', shape: 'triangle', triggers: ['btn22l'], mode: 'any' }
    ],
    pulleys: []
  },
  {
    id: 23,
    chapter: 3,
    name: 'Dorong Berdua ke Katrol',
    subtitle: 'Batu berat berbobot 2 pemain di atas timbangan katrol',
    parTime: 70,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#..F..A..........r..b..#',
      '#.######.......#########',
      '#......................#',
      '#.........r..b.........#',
      '#........######........#',
      '#......................#',
      '#......................#',
      '#......................#',
      '#......................#',
      '#S.T..H......GG........#',
      '########################'
    ],
    buttons: [],
    levers: [
      { id: 'lev23', col: 19, row: 3, color: '#6E8F3C', shape: 'square' }
    ],
    gates: [
      { id: 'gate23', col: 6, row: 1, hTiles: 3, color: '#6E8F3C', shape: 'square', triggers: ['lev23'], mode: 'any' }
    ],
    platforms: [],
    pulleys: [
      { id: 'pul23', xA: 6.2, xB: 15.2, yTop: 4.8, yBottom: 11.8, wTiles: 2.5, hTiles: 0.55, speed: 115, initialT: 0.5, color: '#C98A22' }
    ]
  },
  {
    id: 24,
    chapter: 3,
    name: 'Gembok Kembar Elemen',
    subtitle: 'Aktifkan sakelar api dan sakelar air serentak',
    parTime: 65,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#..........F.A.........#',
      '#.......#########......#',
      '#......................#',
      '#...b.............r....#',
      '#.#####.........#####..#',
      '#......................#',
      '#.......r.....b........#',
      '#.....###########......#',
      '#......................#',
      '#S.T...LLLL..WWWW......#',
      '########################'
    ],
    buttons: [
      { id: 'btn24f', col: 19, row: 6, color: '#D95326', shape: 'circle', onlyRole: 'bara', timerSec: 6 },
      { id: 'btn24w', col: 3, row: 6, color: '#2B7FBF', shape: 'triangle', onlyRole: 'tirta', timerSec: 6 }
    ],
    levers: [],
    gates: [
      { id: 'gate24', col: 11, row: 1, hTiles: 3, color: '#C98A22', shape: 'diamond', triggers: ['btn24f', 'btn24w'], mode: 'all' }
    ],
    platforms: [
      { id: 'plat24', x1: 11, y1: 9.5, x2: 11, y2: 5, wTiles: 3, hTiles: 0.55, speed: 150, color: '#C98A22', shape: 'diamond', triggers: ['btn24f', 'btn24w'], mode: 'all' }
    ],
    pulleys: []
  },
  {
    id: 25,
    chapter: 3,
    name: 'Jembatan Batu Berat',
    subtitle: 'Dorong batu 2P jadi pijakan memanjat dan pemberat tombol',
    parTime: 70,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#.............r..b..FA.#',
      '#............###########',
      '#......................#',
      '#..r....b..............#',
      '#.########.............#',
      '#......................#',
      '#......................#',
      '#.............####.....#',
      '#......................#',
      '#S.T..H..........LL.WW.#',
      '########################'
    ],
    buttons: [
      { id: 'btn25', col: 14, row: 12, color: '#6E8F3C', shape: 'square' }
    ],
    levers: [
      { id: 'lev25', col: 4, row: 6, color: '#C98A22', shape: 'diamond' }
    ],
    gates: [
      { id: 'gate25', col: 15, row: 1, hTiles: 3, color: '#6E8F3C', shape: 'square', triggers: ['btn25', 'lev25'], mode: 'all' }
    ],
    platforms: [
      { id: 'plat25', x1: 10, y1: 10, x2: 10, y2: 5.5, wTiles: 2.8, hTiles: 0.55, speed: 145, color: '#C98A22', shape: 'diamond', triggers: ['lev25'], mode: 'any' }
    ],
    pulleys: []
  },
  {
    id: 26,
    chapter: 3,
    name: 'Timbangan Batu & Api',
    subtitle: 'Kombinasikan batu 2P dan tuas api berwaktu',
    parTime: 75,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#...F............A.....#',
      '#.######......########.#',
      '#......................#',
      '#.......r...b...r..b...#',
      '#......#########.......#',
      '#......................#',
      '#......................#',
      '#..###..........###....#',
      '#......................#',
      '#S.T..H...........LL...#',
      '########################'
    ],
    buttons: [
      { id: 'btn26', col: 14, row: 12, color: '#6E8F3C', shape: 'square' }
    ],
    levers: [
      { id: 'lev26f', col: 10, row: 6, color: '#D95326', shape: 'circle', onlyRole: 'bara', timerSec: 6.5 },
      { id: 'lev26w', col: 13, row: 6, color: '#2B7FBF', shape: 'triangle', onlyRole: 'tirta', timerSec: 6.5 }
    ],
    gates: [
      { id: 'gate26a', col: 6, row: 1, hTiles: 3, color: '#D95326', shape: 'circle', triggers: ['lev26f'], mode: 'any' },
      { id: 'gate26b', col: 16, row: 1, hTiles: 3, color: '#2B7FBF', shape: 'triangle', triggers: ['lev26w'], mode: 'any' }
    ],
    platforms: [
      { id: 'plat26', x1: 18.5, y1: 12.2, x2: 18.5, y2: 7, wTiles: 2.8, hTiles: 0.55, speed: 150, color: '#6E8F3C', shape: 'square', triggers: ['btn26'], mode: 'any' }
    ],
    pulleys: []
  },
  {
    id: 27,
    chapter: 3,
    name: 'Sync Dua Menara',
    subtitle: 'Naiki menara masing-masing dan tarik dua tuas berbarengan',
    parTime: 75,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#.......r..FA..b.......#',
      '#.....############.....#',
      '#..........##..........#',
      '#..........##..........#',
      '#..###.....##.....###..#',
      '#......r...##...b......#',
      '#....##############....#',
      '#......................#',
      '#......................#',
      '#S..LL.....##.....WW..T#',
      '########################'
    ],
    buttons: [
      { id: 'btn27l', col: 5, row: 8, color: '#D95326', shape: 'circle', timerSec: 6 },
      { id: 'btn27r', col: 18, row: 8, color: '#2B7FBF', shape: 'triangle', timerSec: 6 }
    ],
    levers: [
      { id: 'lev27l', col: 8, row: 8, color: '#D95326', shape: 'circle' },
      { id: 'lev27r', col: 15, row: 8, color: '#2B7FBF', shape: 'triangle' }
    ],
    gates: [
      { id: 'gate27l', col: 8, row: 1, hTiles: 3, color: '#6E8F3C', shape: 'square', triggers: ['btn27l', 'btn27r'], mode: 'all' },
      { id: 'gate27r', col: 15, row: 1, hTiles: 3, color: '#6E8F3C', shape: 'square', triggers: ['btn27l', 'btn27r'], mode: 'all' }
    ],
    platforms: [
      { id: 'plat27a', x1: 2, y1: 12.2, x2: 2, y2: 8.5, wTiles: 2.5, hTiles: 0.55, speed: 145, color: '#D95326', shape: 'circle', triggers: ['lev27l'], mode: 'any' },
      { id: 'plat27b', x1: 19.5, y1: 12.2, x2: 19.5, y2: 8.5, wTiles: 2.5, hTiles: 0.55, speed: 145, color: '#2B7FBF', shape: 'triangle', triggers: ['lev27r'], mode: 'any' }
    ],
    pulleys: []
  },
  {
    id: 28,
    chapter: 3,
    name: 'Batu Berat Dua Arah',
    subtitle: 'Dorong batu berat ke kanan lalu bawa kembali ke tombol kiri',
    parTime: 80,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#.....F............A...#',
      '#....#####.....#######.#',
      '#......................#',
      '#.....r...b...r...b....#',
      '#.....############.....#',
      '#......................#',
      '#......................#',
      '#..####..........####..#',
      '#......................#',
      '#S.T.......H...........#',
      '########################'
    ],
    buttons: [
      { id: 'btn28l', col: 5, row: 12, color: '#D95326', shape: 'circle' },
      { id: 'btn28r', col: 18, row: 12, color: '#2B7FBF', shape: 'triangle' }
    ],
    levers: [
      { id: 'lev28', col: 11, row: 6, color: '#6E8F3C', shape: 'diamond' }
    ],
    gates: [
      { id: 'gate28l', col: 8, row: 1, hTiles: 3, color: '#D95326', shape: 'circle', triggers: ['btn28l'], mode: 'any' },
      { id: 'gate28r', col: 17, row: 1, hTiles: 3, color: '#2B7FBF', shape: 'triangle', triggers: ['btn28r'], mode: 'any' }
    ],
    platforms: [
      { id: 'plat28', x1: 1.5, y1: 9.5, x2: 1.5, y2: 4.8, wTiles: 2.5, hTiles: 0.55, speed: 145, color: '#6E8F3C', shape: 'diamond', triggers: ['lev28', 'btn28l', 'btn28r'], mode: 'any' }
    ],
    pulleys: []
  },
  {
    id: 29,
    chapter: 3,
    name: 'Kombinasi Bahu & Batu',
    subtitle: 'Dorong batu 2P ke posisi pas lalu injak bahu untuk lompat tinggi',
    parTime: 80,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#.....F...........A....#',
      '#...#####.......#####..#',
      '#......................#',
      '#.......r..B...b..r.b..#',
      '#......##########......#',
      '#......................#',
      '#..^..............^....#',
      '#..###..........###....#',
      '#......................#',
      '#S.T..H.........LL.WW..#',
      '########################'
    ],
    buttons: [
      { id: 'btn29a', col: 14, row: 12, color: '#6E8F3C', shape: 'square' },
      { id: 'btn29b', col: 11, row: 6, color: '#C98A22', shape: 'diamond' }
    ],
    levers: [],
    gates: [
      { id: 'gate29', col: 8, row: 1, hTiles: 3, color: '#6E8F3C', shape: 'square', triggers: ['btn29a', 'btn29b'], mode: 'all' }
    ],
    platforms: [],
    pulleys: []
  },
  {
    id: 30,
    chapter: 3,
    name: 'Ujian Aula Batu Berat',
    subtitle: 'Satukan batu berat 2P, katrol, dan tombol ganda serempak',
    parTime: 90,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#.........F..A.........#',
      '#......##########......#',
      '#......................#',
      '#..r...b..........r..b.#',
      '#.####..........#####..#',
      '#......................#',
      '#......................#',
      '#......................#',
      '#......................#',
      '#S.T..H.........LL.WW..#',
      '########################'
    ],
    buttons: [
      { id: 'btn30h', col: 13, row: 12, color: '#6E8F3C', shape: 'square' },
      { id: 'btn30l', col: 4, row: 6, color: '#D95326', shape: 'circle', onlyRole: 'bara', timerSec: 6.5 },
      { id: 'btn30r', col: 19, row: 6, color: '#2B7FBF', shape: 'triangle', onlyRole: 'tirta', timerSec: 6.5 }
    ],
    levers: [],
    gates: [
      { id: 'gate30a', col: 8, row: 1, hTiles: 3, color: '#6E8F3C', shape: 'square', triggers: ['btn30h'], mode: 'any' },
      { id: 'gate30b', col: 15, row: 1, hTiles: 3, color: '#C98A22', shape: 'diamond', triggers: ['btn30l', 'btn30r'], mode: 'all' }
    ],
    platforms: [],
    pulleys: [
      { id: 'pul30', xA: 6.5, xB: 12.2, yTop: 6.8, yBottom: 11.8, wTiles: 2.5, hTiles: 0.55, speed: 120, initialT: 0.5, color: '#C98A22' }
    ]
  },

  // ======================== BABAK 4: LABIRIN PORTAL (31-40) ========================
  {
    id: 31,
    chapter: 4,
    name: 'Gerbang Portal Kembar',
    subtitle: 'Masuki portal kuil untuk membuka gerbang ruang sebelah',
    parTime: 65,
    map: [
      '########################',
      '#...........#..........#',
      '#...........#..........#',
      '#...F.......#......A...#',
      '#.######....#...######.#',
      '#...........#..........#',
      '#.....r..1..#..2..b....#',
      '#....#######.#.#######.#',
      '#......................#',
      '#...r.............b....#',
      '#..###..........###....#',
      '#......................#',
      '#S.^....LL....WW.....^T#',
      '########################'
    ],
    buttons: [
      { id: 'btn31a', col: 5, row: 12, color: '#D95326', shape: 'circle', onlyRole: 'bara' },
      { id: 'btn31b', col: 17, row: 12, color: '#2B7FBF', shape: 'triangle', onlyRole: 'tirta' }
    ],
    levers: [
      { id: 'lev31a', col: 6, row: 6, color: '#6E8F3C', shape: 'square' },
      { id: 'lev31b', col: 18, row: 6, color: '#C98A22', shape: 'diamond' }
    ],
    gates: [
      { id: 'gate31a', col: 7, row: 1, hTiles: 3, color: '#C98A22', shape: 'diamond', triggers: ['lev31b', 'btn31b'], mode: 'any' },
      { id: 'gate31b', col: 16, row: 1, hTiles: 3, color: '#6E8F3C', shape: 'square', triggers: ['lev31a', 'btn31a'], mode: 'any' }
    ],
    platforms: [],
    pulleys: []
  },
  {
    id: 32,
    chapter: 4,
    name: 'Portal & Tumpuan Bahu',
    subtitle: 'Teleportasi ke ruang atas lalu lakukan boost untuk menjangkau pintu',
    parTime: 70,
    map: [
      '########################',
      '#..............#.......#',
      '#..............#.......#',
      '#..F..A....1...#...2...#',
      '#.##########...#..####.#',
      '#......................#',
      '#........B.r...b.......#',
      '#.......##########.....#',
      '#...r..............b...#',
      '#..###...........###...#',
      '#......................#',
      '#......................#',
      '#S..T...LL....WW.......#',
      '########################'
    ],
    buttons: [
      { id: 'btn32', col: 12, row: 6, color: '#6E8F3C', shape: 'diamond' }
    ],
    levers: [
      { id: 'lev32', col: 21, row: 3, color: '#C98A22', shape: 'square' }
    ],
    gates: [
      { id: 'gate32', col: 8, row: 1, hTiles: 3, color: '#C98A22', shape: 'square', triggers: ['lev32', 'btn32'], mode: 'all' }
    ],
    platforms: [],
    pulleys: []
  },
  {
    id: 33,
    chapter: 4,
    name: 'Waktu Singkat Portal',
    subtitle: 'Injak tombol berwaktu di dekat portal sebelum gerbang tertutup',
    parTime: 70,
    map: [
      '########################',
      '#...........#..........#',
      '#...........#..........#',
      '#....r...1..#..2...b...#',
      '#..######...#...######.#',
      '#...........#..........#',
      '#.........FA...........#',
      '#.......######.........#',
      '#....r...........b.....#',
      '#...###........###.....#',
      '#......................#',
      '#......................#',
      '#S.T....LL..WW.........#',
      '########################'
    ],
    buttons: [
      { id: 'btn33t', col: 6, row: 3, color: '#C98A22', shape: 'diamond', timerSec: 5.5 },
      { id: 'btn33u', col: 18, row: 3, color: '#6E8F3C', shape: 'square', timerSec: 5.5 }
    ],
    levers: [],
    gates: [
      { id: 'gate33', col: 11, row: 4, hTiles: 3, color: '#C98A22', shape: 'diamond', triggers: ['btn33t', 'btn33u'], mode: 'any' }
    ],
    platforms: [
      { id: 'plat33', x1: 11, y1: 12.2, x2: 11, y2: 8.5, wTiles: 3, hTiles: 0.55, speed: 150, color: '#6E8F3C', shape: 'square', triggers: ['btn33u', 'btn33t'], mode: 'any' }
    ],
    pulleys: []
  },
  {
    id: 34,
    chapter: 4,
    name: 'Katrol Lintas Portal',
    subtitle: 'Angkat rekan lewat katrol menuju portal atas',
    parTime: 75,
    map: [
      '########################',
      '#..........#...........#',
      '#..........#...........#',
      '#..F...1...#...2...A...#',
      '#.######...#....######.#',
      '#......................#',
      '#.......r..b...r..b....#',
      '#......##########......#',
      '#......................#',
      '#......................#',
      '#......................#',
      '#......................#',
      '#S.T...LL.....WW.......#',
      '########################'
    ],
    buttons: [],
    levers: [
      { id: 'lev34', col: 11, row: 6, color: '#C98A22', shape: 'diamond' }
    ],
    gates: [
      { id: 'gate34', col: 17, row: 1, hTiles: 3, color: '#C98A22', shape: 'diamond', triggers: ['lev34'], mode: 'any' }
    ],
    platforms: [],
    pulleys: [
      { id: 'pul34', xA: 2, xB: 19, yTop: 4.6, yBottom: 11.8, wTiles: 2.8, hTiles: 0.55, speed: 120, initialT: 0.5, color: '#C98A22' }
    ]
  },
  {
    id: 35,
    chapter: 4,
    name: 'Estafet Batu Berat & Portal',
    subtitle: 'Dorong batu 2P bersama untuk membuka akses ke portal kembar',
    parTime: 80,
    map: [
      '########################',
      '#..........#...........#',
      '#..........#...........#',
      '#..r...1...#...2...b...#',
      '#.#####....#.....#####.#',
      '#......................#',
      '#..........FA..........#',
      '#.......########.......#',
      '#......................#',
      '#...r.............b....#',
      '#..###..........###....#',
      '#......................#',
      '#S.T..H.........LL.WW..#',
      '########################'
    ],
    buttons: [
      { id: 'btn35', col: 13, row: 12, color: '#6E8F3C', shape: 'square' }
    ],
    levers: [
      { id: 'lev35', col: 19, row: 3, color: '#C98A22', shape: 'diamond' }
    ],
    gates: [
      { id: 'gate35a', col: 5, row: 1, hTiles: 3, color: '#6E8F3C', shape: 'square', triggers: ['btn35'], mode: 'any' },
      { id: 'gate35b', col: 12, row: 4, hTiles: 3, color: '#C98A22', shape: 'diamond', triggers: ['lev35'], mode: 'any' }
    ],
    platforms: [],
    pulleys: []
  },
  {
    id: 36,
    chapter: 4,
    name: 'Sirkuit Api Air Portal',
    subtitle: 'Lava menjaga portal dan air menjaga tombol pembuka jalan',
    parTime: 80,
    map: [
      '########################',
      '#...........#..........#',
      '#...........#..........#',
      '#....F...1..#..2..A....#',
      '#....######.#..#####...#',
      '#...........#..........#',
      '#.....r.....#....b.....#',
      '#..^LLLL....#...WWWW^..#',
      '#..#######..#..#######.#',
      '#...r..............b...#',
      '#......####..####......#',
      '#......................#',
      '#S.T...GG..B....GG.....#',
      '########################'
    ],
    buttons: [
      { id: 'btn36f', col: 7, row: 7, color: '#D95326', shape: 'circle', onlyRole: 'bara' },
      { id: 'btn36w', col: 17, row: 7, color: '#2B7FBF', shape: 'triangle', onlyRole: 'tirta' }
    ],
    levers: [],
    gates: [
      { id: 'gate36a', col: 7, row: 1, hTiles: 3, color: '#2B7FBF', shape: 'triangle', triggers: ['btn36w'], mode: 'any' },
      { id: 'gate36b', col: 16, row: 1, hTiles: 3, color: '#D95326', shape: 'circle', triggers: ['btn36f'], mode: 'any' }
    ],
    platforms: [],
    pulleys: []
  },
  {
    id: 37,
    chapter: 4,
    name: 'Portal Angin Berbalik',
    subtitle: 'Manfaatkan pegas angin dan portal untuk menaklukkan menara',
    parTime: 80,
    map: [
      '########################',
      '#..........#...........#',
      '#..........#...........#',
      '#..1..r....#....b..2...#',
      '#.#####.######.#####...#',
      '#......................#',
      '#.......r..FA..b.......#',
      '#......##########......#',
      '#......................#',
      '#.^..................^.#',
      '#.###..............###.#',
      '#......................#',
      '#S..T...LL....WW.......#',
      '########################'
    ],
    buttons: [
      { id: 'btn37l', col: 6, row: 3, color: '#D95326', shape: 'circle', timerSec: 6 },
      { id: 'btn37r', col: 17, row: 3, color: '#2B7FBF', shape: 'triangle', timerSec: 6 }
    ],
    levers: [],
    gates: [
      { id: 'gate37l', col: 9, row: 5, hTiles: 2, color: '#C98A22', shape: 'diamond', triggers: ['btn37l', 'btn37r'], mode: 'all' },
      { id: 'gate37r', col: 14, row: 5, hTiles: 2, color: '#C98A22', shape: 'diamond', triggers: ['btn37l', 'btn37r'], mode: 'all' }
    ],
    platforms: [],
    pulleys: []
  },
  {
    id: 38,
    chapter: 4,
    name: 'Gembok Waktu Lintas Ruang',
    subtitle: 'Satu tombol di ruang portal 1, satu lagi di ruang portal 2',
    parTime: 85,
    map: [
      '########################',
      '#..........#...........#',
      '#..........#...........#',
      '#..r...1...#...2...b...#',
      '#.#####.#######.#####..#',
      '#......................#',
      '#......r.F...A.b.......#',
      '#.....###########......#',
      '#......................#',
      '#..B..............B....#',
      '#.####..........####...#',
      '#......................#',
      '#S.T....WW....LL.......#',
      '########################'
    ],
    buttons: [
      { id: 'btn38a', col: 5, row: 3, color: '#D95326', shape: 'circle', timerSec: 6.5 },
      { id: 'btn38b', col: 18, row: 3, color: '#2B7FBF', shape: 'triangle', timerSec: 6.5 }
    ],
    levers: [
      { id: 'lev38', col: 11, row: 12, color: '#6E8F3C', shape: 'square' }
    ],
    gates: [
      { id: 'gate38l', col: 8, row: 5, hTiles: 2, color: '#C98A22', shape: 'diamond', triggers: ['btn38a', 'btn38b'], mode: 'all' },
      { id: 'gate38r', col: 15, row: 5, hTiles: 2, color: '#C98A22', shape: 'diamond', triggers: ['btn38a', 'btn38b'], mode: 'all' }
    ],
    platforms: [
      { id: 'plat38', x1: 11, y1: 11.8, x2: 11, y2: 8, wTiles: 2.8, hTiles: 0.55, speed: 150, color: '#6E8F3C', shape: 'square', triggers: ['lev38'], mode: 'any' }
    ],
    pulleys: []
  },
  {
    id: 39,
    chapter: 4,
    name: 'Menara Cermin Portal',
    subtitle: 'Panjat terpisah lewat portal lalu bertemu di puncak',
    parTime: 85,
    map: [
      '########################',
      '#..........#...........#',
      '#..........#...........#',
      '#...F..1...#...2..A....#',
      '#.######...#....######.#',
      '#......................#',
      '#......r........b......#',
      '#.....####....####.....#',
      '#......................#',
      '#.......r......b.......#',
      '#......####..####......#',
      '#......................#',
      '#S....LL........WW....T#',
      '########################'
    ],
    buttons: [],
    levers: [
      { id: 'lev39a', col: 8, row: 9, color: '#D95326', shape: 'circle', onlyRole: 'bara' },
      { id: 'lev39b', col: 15, row: 9, color: '#2B7FBF', shape: 'triangle', onlyRole: 'tirta' }
    ],
    gates: [
      { id: 'gate39a', col: 6, row: 1, hTiles: 3, color: '#2B7FBF', shape: 'triangle', triggers: ['lev39b'], mode: 'any' },
      { id: 'gate39b', col: 17, row: 1, hTiles: 3, color: '#D95326', shape: 'circle', triggers: ['lev39a'], mode: 'any' }
    ],
    platforms: [],
    pulleys: [
      { id: 'pul39', xA: 1.5, xB: 19.5, yTop: 4.6, yBottom: 11.8, wTiles: 2.8, hTiles: 0.55, speed: 120, initialT: 0.5, color: '#C98A22' }
    ]
  },
  {
    id: 40,
    chapter: 4,
    name: 'Ujian Labirin Portal',
    subtitle: 'Semua mekanisme portal kuil dalam satu ruangan tantangan',
    parTime: 95,
    map: [
      '########################',
      '#...........#..........#',
      '#...........#..........#',
      '#..F...1....#....2..A..#',
      '#.######....#...######.#',
      '#......................#',
      '#.......r......b.......#',
      '#......##########......#',
      '#......................#',
      '#..^r............b^....#',
      '#.####..........####...#',
      '#......................#',
      '#S.T..H.........LL.WW..#',
      '########################'
    ],
    buttons: [
      { id: 'btn40h', col: 13, row: 12, color: '#6E8F3C', shape: 'square' },
      { id: 'btn40f', col: 7, row: 6, color: '#D95326', shape: 'circle', onlyRole: 'bara', timerSec: 6.5 },
      { id: 'btn40w', col: 16, row: 6, color: '#2B7FBF', shape: 'triangle', onlyRole: 'tirta', timerSec: 6.5 }
    ],
    levers: [],
    gates: [
      { id: 'gate40a', col: 6, row: 1, hTiles: 3, color: '#6E8F3C', shape: 'square', triggers: ['btn40h', 'btn40w'], mode: 'all' },
      { id: 'gate40b', col: 17, row: 1, hTiles: 3, color: '#D95326', shape: 'circle', triggers: ['btn40h', 'btn40f'], mode: 'all' }
    ],
    platforms: [],
    pulleys: []
  },

  // ======================== BABAK 5: PUNCAK KUIL (41-50) ========================
  {
    id: 41,
    chapter: 5,
    name: 'Naik Berdua ke Puncak',
    subtitle: 'Kombinasikan pegas dan tumpuan bahu di tebing curam',
    parTime: 75,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#.........F..A.........#',
      '#.......########.......#',
      '#......................#',
      '#..r..............b....#',
      '#.#####........#####...#',
      '#......................#',
      '#.......r....b.........#',
      '#......########........#',
      '#......................#',
      '#S.T..^...LL...WW..^...#',
      '########################'
    ],
    buttons: [
      { id: 'btn41l', col: 3, row: 6, color: '#D95326', shape: 'circle', timerSec: 6 },
      { id: 'btn41r', col: 19, row: 6, color: '#2B7FBF', shape: 'triangle', timerSec: 6 }
    ],
    levers: [],
    gates: [
      { id: 'gate41', col: 11, row: 1, hTiles: 3, color: '#C98A22', shape: 'diamond', triggers: ['btn41l', 'btn41r'], mode: 'all' }
    ],
    platforms: [],
    pulleys: []
  },
  {
    id: 42,
    chapter: 5,
    name: 'Keseimbangan Ekstrem',
    subtitle: 'Dua set katrol timbangan harus diatur bergantian',
    parTime: 85,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#......r...FA...b......#',
      '#.....###########......#',
      '#......................#',
      '#..r..............b....#',
      '#.###.............####.#',
      '#......................#',
      '#......................#',
      '#......................#',
      '#......................#',
      '#S.T....LL....WW.......#',
      '########################'
    ],
    buttons: [],
    levers: [
      { id: 'lev42a', col: 3, row: 6, color: '#D95326', shape: 'circle', onlyRole: 'bara' },
      { id: 'lev42b', col: 20, row: 6, color: '#2B7FBF', shape: 'triangle', onlyRole: 'tirta' }
    ],
    gates: [
      { id: 'gate42', col: 10, row: 1, hTiles: 3, color: '#6E8F3C', shape: 'square', triggers: ['lev42a', 'lev42b'], mode: 'all' }
    ],
    platforms: [],
    pulleys: [
      { id: 'pul42a', xA: 6, xB: 9, yTop: 5.1, yBottom: 11.8, wTiles: 2.3, hTiles: 0.55, speed: 120, initialT: 0.5, color: '#D95326' },
      { id: 'pul42b', xA: 12.5, xB: 15.5, yTop: 5.1, yBottom: 11.8, wTiles: 2.3, hTiles: 0.55, speed: 120, initialT: 0.5, color: '#2B7FBF' }
    ]
  },
  {
    id: 43,
    chapter: 5,
    name: 'Ritme Tiga Detik',
    subtitle: 'Estafet tombol berwaktu untuk membawa jembatan melintasi lumpur',
    parTime: 80,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#..r.......FA......b...#',
      '#.###....######....###.#',
      '#......................#',
      '#......r........b......#',
      '#....#####....#####....#',
      '#......................#',
      '#..................^...#',
      '#...###..........####..#',
      '#......................#',
      '#S.T..GGGGGGGG.........#',
      '########################'
    ],
    buttons: [
      { id: 'btn43a', col: 6, row: 6, color: '#D95326', shape: 'circle', timerSec: 6.5 },
      { id: 'btn43b', col: 16, row: 6, color: '#2B7FBF', shape: 'triangle', timerSec: 6.5 }
    ],
    levers: [
      { id: 'lev43', col: 5, row: 12, color: '#6E8F3C', shape: 'diamond' }
    ],
    gates: [
      { id: 'gate43', col: 11, row: 1, hTiles: 3, color: '#C98A22', shape: 'diamond', triggers: ['btn43a', 'btn43b'], mode: 'all' }
    ],
    platforms: [
      { id: 'plat43', x1: 6, y1: 11.8, x2: 12, y2: 11.8, wTiles: 3, hTiles: 0.55, speed: 155, color: '#6E8F3C', shape: 'diamond', triggers: ['lev43'], mode: 'any' },
      { id: 'plat43b', x1: 11, y1: 7.5, x2: 11, y2: 5.0, wTiles: 2.5, hTiles: 0.55, speed: 150, color: '#C98A22', shape: 'diamond', triggers: ['btn43a', 'btn43b'], mode: 'all' }
    ],
    pulleys: []
  },
  {
    id: 44,
    chapter: 5,
    name: 'Bebatuan Berat Puncak',
    subtitle: 'Bawa batu berat bersama melintasi jembatan aktif',
    parTime: 85,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#................F..A..#',
      '#..............#########',
      '#......................#',
      '#.......r...b...r..b...#',
      '#.....##########.......#',
      '#......................#',
      '#......................#',
      '#...................^..#',
      '#..................###.#',
      '#S.T..H...GG...........#',
      '########################'
    ],
    buttons: [
      { id: 'btn44', col: 15, row: 12, color: '#6E8F3C', shape: 'square' }
    ],
    levers: [
      { id: 'lev44', col: 4, row: 12, color: '#C98A22', shape: 'diamond' }
    ],
    gates: [
      { id: 'gate44', col: 15, row: 1, hTiles: 3, color: '#6E8F3C', shape: 'square', triggers: ['btn44'], mode: 'any' }
    ],
    platforms: [
      { id: 'plat44', x1: 9.8, y1: 9.8, x2: 9.8, y2: 12.1, wTiles: 2.8, hTiles: 0.55, speed: 145, color: '#C98A22', shape: 'diamond', triggers: ['lev44'], mode: 'any' }
    ],
    pulleys: []
  },
  {
    id: 45,
    chapter: 5,
    name: 'Dua Jalur Dua Elemen',
    subtitle: 'Jalur api dan jalur air paralel dengan sakelar silang',
    parTime: 85,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#.........F..A.........#',
      '#.......########.......#',
      '#......................#',
      '#..r.....1..2......b...#',
      '#.#####.........#####..#',
      '#......................#',
      '#..b..............r....#',
      '#.LLLL..........WWWW...#',
      '#.####..........####...#',
      '#S.T.......GG..........#',
      '########################'
    ],
    buttons: [
      { id: 'btn45f', col: 18, row: 10, color: '#D95326', shape: 'circle', onlyRole: 'bara', timerSec: 8 },
      { id: 'btn45w', col: 4, row: 10, color: '#2B7FBF', shape: 'triangle', onlyRole: 'tirta', timerSec: 8 }
    ],
    levers: [
      { id: 'lev45', col: 11, row: 3, color: '#C98A22', shape: 'diamond' }
    ],
    gates: [
      { id: 'gate45a', col: 8, row: 1, hTiles: 3, color: '#2B7FBF', shape: 'triangle', triggers: ['btn45w'], mode: 'any' },
      { id: 'gate45b', col: 15, row: 1, hTiles: 3, color: '#D95326', shape: 'circle', triggers: ['btn45f'], mode: 'any' }
    ],
    platforms: [],
    pulleys: [
      { id: 'pul45', xA: 8.2, xB: 11.4, yTop: 4.8, yBottom: 11.8, wTiles: 2.4, hTiles: 0.55, speed: 120, initialT: 0.5, color: '#C98A22' }
    ]
  },
  {
    id: 46,
    chapter: 5,
    name: 'Lorong Kolaborasi Total',
    subtitle: 'Dorong batu 2P, gunakan katrol, dan akhiri dengan lompat boost',
    parTime: 90,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#....r...F..A...b......#',
      '#...##############.....#',
      '#......................#',
      '#..b..............r....#',
      '#.####..........#####..#',
      '#......................#',
      '#......................#',
      '#......................#',
      '#......................#',
      '#S.T..H.........LL.WW..#',
      '########################'
    ],
    buttons: [
      { id: 'btn46', col: 13, row: 12, color: '#6E8F3C', shape: 'square' }
    ],
    levers: [
      { id: 'lev46', col: 11, row: 3, color: '#C98A22', shape: 'diamond' }
    ],
    gates: [
      { id: 'gate46', col: 9, row: 1, hTiles: 3, color: '#6E8F3C', shape: 'square', triggers: ['btn46', 'lev46'], mode: 'all' }
    ],
    platforms: [],
    pulleys: [
      { id: 'pul46', xA: 6.5, xB: 13.5, yTop: 5.1, yBottom: 11.8, wTiles: 2.3, hTiles: 0.55, speed: 120, initialT: 0.5, color: '#C98A22' }
    ]
  },
  {
    id: 47,
    chapter: 5,
    name: 'Menara Ganda Berwaktu',
    subtitle: 'Dua menara simetris dengan portal dan tombol berwaktu 5 detik',
    parTime: 90,
    map: [
      '########################',
      '#..........#...........#',
      '#..........#...........#',
      '#..F...1...#...2...A...#',
      '#.######...#...######..#',
      '#......................#',
      '#...r..r........b..b...#',
      '#..#######....#######..#',
      '#......................#',
      '#..^..............^....#',
      '#.####..........####...#',
      '#......................#',
      '#S...LL....##....WW...T#',
      '########################'
    ],
    buttons: [
      { id: 'btn47a', col: 7, row: 6, color: '#D95326', shape: 'circle', onlyRole: 'bara', timerSec: 6 },
      { id: 'btn47b', col: 15, row: 6, color: '#2B7FBF', shape: 'triangle', onlyRole: 'tirta', timerSec: 6 }
    ],
    levers: [],
    gates: [
      { id: 'gate47a', col: 6, row: 1, hTiles: 3, color: '#C98A22', shape: 'diamond', triggers: ['btn47a', 'btn47b'], mode: 'all' },
      { id: 'gate47b', col: 17, row: 1, hTiles: 3, color: '#C98A22', shape: 'diamond', triggers: ['btn47a', 'btn47b'], mode: 'all' }
    ],
    platforms: [],
    pulleys: []
  },
  {
    id: 48,
    chapter: 5,
    name: 'Kuil Angin & Timbangan',
    subtitle: 'Meluncur lewat pegas langsung ke timbangan atas untuk membantu rekan',
    parTime: 90,
    map: [
      '########################',
      '#......................#',
      '#......................#',
      '#...F.............A....#',
      '#.######.......#######.#',
      '#......................#',
      '#.......r..b...r..b....#',
      '#.......#######........#',
      '#......................#',
      '#..^...............^...#',
      '#.###.............###..#',
      '#......................#',
      '#S.T....LL....WW.......#',
      '########################'
    ],
    buttons: [
      { id: 'btn48', col: 11, row: 6, color: '#6E8F3C', shape: 'square', timerSec: 6.5 }
    ],
    levers: [
      { id: 'lev48', col: 16, row: 3, color: '#C98A22', shape: 'diamond' }
    ],
    gates: [
      { id: 'gate48', col: 7, row: 1, hTiles: 3, color: '#6E8F3C', shape: 'square', triggers: ['btn48', 'lev48'], mode: 'any' }
    ],
    platforms: [],
    pulleys: [
      { id: 'pul48', xA: 5.2, xB: 15.2, yTop: 5.1, yBottom: 11.8, wTiles: 2.3, hTiles: 0.55, speed: 120, initialT: 0.5, color: '#C98A22' }
    ]
  },
  {
    id: 49,
    chapter: 5,
    name: 'Gerbang Terakhir Penjaga',
    subtitle: 'Uji sinkronisasi batu 2P, elemen terpisah, dan portal puncak',
    parTime: 95,
    map: [
      '########################',
      '#..........#...........#',
      '#..........#...........#',
      '#...F..1...#...2..A....#',
      '#.######...#...######..#',
      '#......................#',
      '#.....r.r.......b.b....#',
      '#.....#####...#####....#',
      '#......................#',
      '#......................#',
      '#.....####....####.....#',
      '#......................#',
      '#S.T..H.........LL.WW..#',
      '########################'
    ],
    buttons: [
      { id: 'btn49h', col: 14, row: 12, color: '#6E8F3C', shape: 'square' },
      { id: 'btn49f', col: 8, row: 6, color: '#D95326', shape: 'circle', onlyRole: 'bara', timerSec: 6.5 },
      { id: 'btn49w', col: 15, row: 6, color: '#2B7FBF', shape: 'triangle', onlyRole: 'tirta', timerSec: 6.5 }
    ],
    levers: [],
    gates: [
      { id: 'gate49a', col: 6, row: 1, hTiles: 3, color: '#6E8F3C', shape: 'square', triggers: ['btn49h', 'btn49f'], mode: 'all' },
      { id: 'gate49b', col: 17, row: 1, hTiles: 3, color: '#C98A22', shape: 'diamond', triggers: ['btn49h', 'btn49w'], mode: 'all' }
    ],
    platforms: [],
    pulleys: [
      { id: 'pul49', xA: 2, xB: 19, yTop: 6.8, yBottom: 11.8, wTiles: 2.5, hTiles: 0.55, speed: 125, initialT: 0.5, color: '#C98A22' }
    ]
  },
  {
    id: 50,
    chapter: 5,
    name: 'Mahkota Bara & Tirta',
    subtitle: 'Level puncak kuil: satukan seluruh teknik kerjasama Bara dan Tirta',
    parTime: 110,
    map: [
      '########################',
      '#...........#..........#',
      '#...........#..........#',
      '#..F...1....#....2..A..#',
      '#.######....#...######.#',
      '#......................#',
      '#......r.r.....b.b.....#',
      '#......#########.......#',
      '#......................#',
      '#..^.......B.......^...#',
      '#.##......###......###.#',
      '#......................#',
      '#S.T..H.........LL.WW..#',
      '########################'
    ],
    buttons: [
      { id: 'btn50h', col: 13, row: 12, color: '#6E8F3C', shape: 'square' },
      { id: 'btn50f', col: 8, row: 6, color: '#D95326', shape: 'circle', onlyRole: 'bara', timerSec: 7.5 },
      { id: 'btn50w', col: 14, row: 6, color: '#2B7FBF', shape: 'triangle', onlyRole: 'tirta', timerSec: 7.5 }
    ],
    levers: [
      { id: 'lev50', col: 11, row: 6, color: '#C98A22', shape: 'diamond' }
    ],
    gates: [
      { id: 'gate50a', col: 6, row: 1, hTiles: 3, color: '#D95326', shape: 'circle', triggers: ['btn50h', 'btn50f'], mode: 'all' },
      { id: 'gate50b', col: 17, row: 1, hTiles: 3, color: '#2B7FBF', shape: 'triangle', triggers: ['btn50h', 'btn50w'], mode: 'all' }
    ],
    platforms: [],
    pulleys: [
      { id: 'pul50', xA: 4.5, xB: 16.2, yTop: 6.8, yBottom: 11.8, wTiles: 2.3, hTiles: 0.55, speed: 125, initialT: 0.5, color: '#C98A22' }
    ]
  }
];

export function getLevelByIndex(idx) {
  const safe = Math.max(0, Math.min(BARA_TIRTA_LEVELS.length - 1, Math.trunc(Number(idx) || 0)));
  return BARA_TIRTA_LEVELS[safe];
}
