export const WORLD_THEMES = {
  'neon-foundations': {
    themeId: 'neon-foundations',
    skyColor: '#070b14',
    groundColor: '#111827',
    groundLineColor: '#22d3ee',
    heroPrimary: '#4f5e32',
    heroAccent: '#5fd3e8',
    enemyPrimary: '#a8481b',
    enemyAccent: '#e8742a',
    bossPrimary: '#6d28d9',
    bossAccent: '#a855f7',
    labelColor: '#22d3ee',
  },
  'emerald-functions': {
    themeId: 'emerald-functions',
    skyColor: '#041410',
    groundColor: '#0c241d',
    groundLineColor: '#34d399',
    heroPrimary: '#15803d',
    heroAccent: '#6ee7b7',
    enemyPrimary: '#0f766e',
    enemyAccent: '#2dd4bf',
    bossPrimary: '#047857',
    bossAccent: '#10b981',
    labelColor: '#34d399',
  },
  'violet-modern': {
    themeId: 'violet-modern',
    skyColor: '#10081c',
    groundColor: '#1e1033',
    groundLineColor: '#c084fc',
    heroPrimary: '#6d28d9',
    heroAccent: '#e879f9',
    enemyPrimary: '#7e22ce',
    enemyAccent: '#a855f7',
    bossPrimary: '#581c87',
    bossAccent: '#f472b6',
    labelColor: '#c084fc',
  },
  'amber-async': {
    themeId: 'amber-async',
    skyColor: '#171004',
    groundColor: '#291c09',
    groundLineColor: '#fbbf24',
    heroPrimary: '#b45309',
    heroAccent: '#fde047',
    enemyPrimary: '#c2410c',
    enemyAccent: '#fb923c',
    bossPrimary: '#9a3412',
    bossAccent: '#f59e0b',
    labelColor: '#fbbf24',
  },
  'crimson-browser': {
    themeId: 'crimson-browser',
    skyColor: '#18060c',
    groundColor: '#2b0d17',
    groundLineColor: '#fb7185',
    heroPrimary: '#be123c',
    heroAccent: '#fda4af',
    enemyPrimary: '#9f1239',
    enemyAccent: '#f43f5e',
    bossPrimary: '#881337',
    bossAccent: '#fb7185',
    labelColor: '#fb7185',
  },
  'capstone-nexus': {
    themeId: 'capstone-nexus',
    skyColor: '#07131a',
    groundColor: '#102430',
    groundLineColor: '#38bdf8',
    heroPrimary: '#0284c7',
    heroAccent: '#7dd3fc',
    enemyPrimary: '#0369a1',
    enemyAccent: '#38bdf8',
    bossPrimary: '#0c4a6e',
    bossAccent: '#facc15',
    labelColor: '#38bdf8',
  },
}

export function getWorldTheme(worldConfigOrThemeId) {
  if (!worldConfigOrThemeId) return WORLD_THEMES['neon-foundations']
  const key =
    typeof worldConfigOrThemeId === 'string'
      ? worldConfigOrThemeId
      : worldConfigOrThemeId.themeId
  if (key && WORLD_THEMES[key]) return WORLD_THEMES[key]
  const num = Number(
    typeof worldConfigOrThemeId === 'object' ? worldConfigOrThemeId.worldNumber : worldConfigOrThemeId
  )
  if (Number.isInteger(num) && WORLD_ART_CONFIGS[num]?.themeId) {
    return WORLD_THEMES[WORLD_ART_CONFIGS[num].themeId] || WORLD_THEMES['neon-foundations']
  }
  return WORLD_THEMES['neon-foundations']
}

export function getTheme(worldConfigOrThemeId) {
  return getWorldTheme(worldConfigOrThemeId)
}

const W1_ART_CONFIG = {
  manifestWorld: 'w1',
  heroSprite: 'hero_w1_sergeant',
  heroName: 'Sergeant Bit',
  enemySprite: 'enemy_w1_typo_bug',
  altEnemySprite: 'enemy_w1_nan_slime',
  enemySprites: ['enemy_w1_nan_slime', 'enemy_w1_typo_bug'],
  enemyKinds: ['nan_slime', 'typo_bug'],
  enemyNames: ['NaN Slime', 'Typo Bug'],
  bossSprite: 'boss_w1_syntax_golem',
  bossName: 'Syntax Golem',
  backgrounds: ['bg_w1_far', 'bg_w1_mid', 'bg_w1_near'],
  groundTexture: 'bg_w1_ground',
  fxHitSpark: 'fx_hit_spark',
  fxSmokePuff: 'fx_smoke_puff',
  fxShockwave: 'fx_shockwave',
  fxSpecialProj: 'fx_special_byte_proj',
  fxSpecialHit: 'fx_special_byte_hit',
}

export const WORLD_ART_CONFIGS = {
  1: { ...W1_ART_CONFIG, themeId: 'neon-foundations' },
  2: {
    ...W1_ART_CONFIG,
    themeId: 'emerald-functions',
    heroName: 'Ranger Func',
    enemyNames: ['Scope Wisp', 'Closure Mite'],
    bossName: 'Recursion Hydra',
  },
  3: {
    ...W1_ART_CONFIG,
    themeId: 'violet-modern',
    heroName: 'Vanguard ES',
    enemyNames: ['Spread Phantom', 'Destruct Drone'],
    bossName: 'Module Titan',
  },
  4: {
    ...W1_ART_CONFIG,
    themeId: 'amber-async',
    heroName: 'Chrono Runner',
    enemyNames: ['Race Gremlin', 'Callback Shade'],
    bossName: 'Promise Leviathan',
  },
  5: {
    ...W1_ART_CONFIG,
    themeId: 'crimson-browser',
    heroName: 'DOM Warden',
    enemyNames: ['Bubble Imp', 'Layout Glitch'],
    bossName: 'Shadow DOM Sovereign',
  },
  6: {
    ...W1_ART_CONFIG,
    themeId: 'capstone-nexus',
    heroName: 'Apex Coder',
    enemyNames: ['Stack Sentinel', 'Runtime Drake'],
    bossName: 'Nexus Overlord',
  },
}

export function getWorldEnemySpec(worldConfig, waveIndex = 1, isBoss = false) {
  const art = getWorldArtConfig(worldConfig)
  if (isBoss) {
    return {
      spriteKey: art.bossSprite,
      kind: 'syntax_golem',
      name: worldConfig?.bossName || art.bossName || 'Boss',
      isBoss: true,
    }
  }
  const sprites = Array.isArray(art.enemySprites) && art.enemySprites.length > 0
    ? art.enemySprites
    : [art.altEnemySprite || art.enemySprite, art.enemySprite]
  const kinds = Array.isArray(art.enemyKinds) && art.enemyKinds.length > 0
    ? art.enemyKinds
    : ['nan_slime', 'typo_bug']
  const names = Array.isArray(worldConfig?.enemyNames) && worldConfig.enemyNames.length > 0
    ? worldConfig.enemyNames
    : art.enemyNames || ['Bug Enemy']

  const idx = Math.max(0, (Number.isInteger(waveIndex) ? waveIndex : 1) - 1)
  return {
    spriteKey: sprites[idx % sprites.length],
    kind: kinds[idx % kinds.length],
    name: names[idx % names.length],
    isBoss: false,
  }
}

export function getWorldArtConfig(worldConfig) {
  const num = Number(worldConfig?.worldNumber)
  if (Number.isInteger(num) && WORLD_ART_CONFIGS[num]) {
    return WORLD_ART_CONFIGS[num]
  }
  return WORLD_ART_CONFIGS[1]
}
