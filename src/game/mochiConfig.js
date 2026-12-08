/**
 * 全10段階のお餅進化定義
 * 1段階目（Tier 0）: 薄い丸餅 → 最終段階（Tier 9）: 鏡餅
 */
export const MOCHI_TIERS = [
  {
    id: 'usumaru',
    tier: 0,
    name: '薄い丸餅',
    reading: 'うすまるもち',
    tagline: '打ち粉をまとった、平たく素朴な丸餅。すべてはここから。',
    shape: 'oval',
    width: 44,
    height: 28,
    chamfer: 13,
    radius: 22,
    score: 10,
    spawnable: true,
    weight: 32,
    accentColor: '#EDE4D3',
    particleColors: ['#FFFDF9', '#F2E7D5', '#E0D2BA'],
    density: 0.0014,
    restitution: 0.22,
    friction: 0.42,
    frictionAir: 0.012,
  },
  {
    id: 'shiratama',
    tier: 1,
    name: '白玉',
    reading: 'しらたま',
    tagline: 'つるんと艶めく、みずみずしいまんまる白玉。',
    shape: 'circle',
    radius: 23,
    score: 20,
    spawnable: true,
    weight: 28,
    accentColor: '#F5EFE2',
    particleColors: ['#FFFFFF', '#F7F1E5', '#E6DBC8'],
    density: 0.0015,
    restitution: 0.28,
    friction: 0.34,
    frictionAir: 0.012,
  },
  {
    id: 'yomogi',
    tier: 2,
    name: 'よもぎ餅',
    reading: 'よもぎもち',
    tagline: '春の香り豊かな、深緑のよもぎ練り込み餅。',
    shape: 'circle',
    radius: 29,
    score: 40,
    spawnable: true,
    weight: 22,
    accentColor: '#4E7C44',
    particleColors: ['#6EA05D', '#4A753F', '#A7C98F'],
    density: 0.0016,
    restitution: 0.24,
    friction: 0.44,
    frictionAir: 0.012,
  },
  {
    id: 'kinako',
    tier: 3,
    name: 'きなこ餅',
    reading: 'きなこもち',
    tagline: '香ばしい黄金きなこをたっぷりまとった角丸餅。',
    shape: 'pillow',
    width: 64,
    height: 54,
    chamfer: 22,
    radius: 32,
    score: 80,
    spawnable: true,
    weight: 18,
    accentColor: '#D6A14A',
    particleColors: ['#E8BA67', '#C88D32', '#F7DDA4'],
    density: 0.0017,
    restitution: 0.2,
    friction: 0.52,
    frictionAir: 0.012,
  },
  {
    id: 'isobe',
    tier: 4,
    name: '磯辺焼き',
    reading: 'いそべやき',
    tagline: '醤油の香ばしい焼き目とパリッと海苔の黄金コンビ。',
    shape: 'pillow',
    width: 78,
    height: 66,
    chamfer: 24,
    radius: 39,
    score: 150,
    spawnable: false,
    weight: 0,
    accentColor: '#9E582A',
    particleColors: ['#29382B', '#C97B3B', '#F4DFB6'],
    density: 0.0018,
    restitution: 0.18,
    friction: 0.54,
    frictionAir: 0.013,
  },
  {
    id: 'sakura',
    tier: 5,
    name: '桜餅',
    reading: 'さくらもち',
    tagline: '淡い桜色の道明寺に、香り高い桜の葉をくるり。',
    shape: 'circle',
    radius: 47,
    score: 280,
    spawnable: false,
    weight: 0,
    accentColor: '#F29BB2',
    particleColors: ['#FFB7CA', '#F27C9E', '#678C4A'],
    density: 0.0019,
    restitution: 0.2,
    friction: 0.48,
    frictionAir: 0.013,
  },
  {
    id: 'ichigo',
    tier: 6,
    name: 'いちご大福',
    reading: 'いちごだいふく',
    tagline: 'やわらかな雪平皮からのぞく、甘酸っぱい真っ赤な苺。',
    shape: 'circle',
    radius: 56,
    score: 480,
    spawnable: false,
    weight: 0,
    accentColor: '#D93B4E',
    particleColors: ['#FFF9F2', '#E24557', '#F7B7BF'],
    density: 0.002,
    restitution: 0.19,
    friction: 0.46,
    frictionAir: 0.013,
  },
  {
    id: 'ankoro',
    tier: 7,
    name: 'あんころ餅',
    reading: 'あんころもち',
    tagline: '艶やかな極上小豆あんと金箔をあしらった贅沢餅。',
    shape: 'circle',
    radius: 66,
    score: 750,
    spawnable: false,
    weight: 0,
    accentColor: '#5B2C2E',
    particleColors: ['#6E3538', '#461F22', '#F0C75E'],
    density: 0.0021,
    restitution: 0.17,
    friction: 0.5,
    frictionAir: 0.014,
  },
  {
    id: 'kohaku',
    tier: 8,
    name: '紅白祝餅',
    reading: 'こうはくいわいもち',
    tagline: '慶びを映す紅白の二色餅に、水引を結んだハレの姿。',
    shape: 'circle',
    radius: 78,
    score: 1100,
    spawnable: false,
    weight: 0,
    accentColor: '#D8433E',
    particleColors: ['#E6524B', '#FFFBF5', '#F0C75E'],
    density: 0.0022,
    restitution: 0.16,
    friction: 0.46,
    frictionAir: 0.014,
  },
  {
    id: 'kagami',
    tier: 9,
    name: '鏡餅',
    reading: 'かがみもち',
    tagline: '二段重ねに橙と四方紅。目指すは福を呼ぶ最終形態！',
    shape: 'circle',
    radius: 94,
    score: 2000,
    spawnable: false,
    weight: 0,
    accentColor: '#E59224',
    particleColors: ['#FFE082', '#F49624', '#FFFFFF', '#E24E3B'],
    density: 0.0024,
    restitution: 0.14,
    friction: 0.48,
    frictionAir: 0.015,
  },
];

export const MAX_TIER = MOCHI_TIERS.length - 1;
export const KAGAMI_CLEAR_BONUS = 5000;

export function getMochiConfig(tier) {
  return MOCHI_TIERS[Math.max(0, Math.min(MAX_TIER, tier))];
}

/**
 * 物理・配置計算用の外接半幅・半高を取得
 */
export function getMochiHalfExtents(tier) {
  const cfg = getMochiConfig(tier);
  if (cfg.shape === 'circle') {
    return { halfW: cfg.radius, halfH: cfg.radius };
  }
  return { halfW: cfg.width / 2, halfH: cfg.height / 2 };
}

/**
 * 初期投下可能なお餅（Tier 0〜3）の重み付きランダム抽選
 */
export function pickRandomSpawnTier() {
  const pool = MOCHI_TIERS.filter((m) => m.spawnable);
  const totalWeight = pool.reduce((sum, m) => sum + m.weight, 0);
  let r = Math.random() * totalWeight;
  for (const item of pool) {
    r -= item.weight;
    if (r <= 0) return item.tier;
  }
  return 0;
}
