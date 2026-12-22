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
}

export function getWorldTheme(worldConfigOrThemeId) {
  if (!worldConfigOrThemeId) return WORLD_THEMES['neon-foundations']
  const key =
    typeof worldConfigOrThemeId === 'string'
      ? worldConfigOrThemeId
      : worldConfigOrThemeId.themeId
  return WORLD_THEMES[key] || WORLD_THEMES['neon-foundations']
}

const W1_ART_CONFIG = {
  manifestWorld: 'w1',
  heroSprite: 'hero_w1_sergeant',
  enemySprite: 'enemy_w1_typo_bug',
  altEnemySprite: 'enemy_w1_nan_slime',
  bossSprite: 'boss_w1_syntax_golem',
  backgrounds: ['bg_w1_far', 'bg_w1_mid', 'bg_w1_near'],
  groundTexture: 'bg_w1_ground',
  fxHitSpark: 'fx_hit_spark',
  fxSmokePuff: 'fx_smoke_puff',
  fxShockwave: 'fx_shockwave',
}

export const WORLD_ART_CONFIGS = {
  1: W1_ART_CONFIG,
  2: { ...W1_ART_CONFIG },
  3: { ...W1_ART_CONFIG },
  4: { ...W1_ART_CONFIG },
  5: { ...W1_ART_CONFIG },
}

export function getWorldArtConfig(worldConfig) {
  const num = Number(worldConfig?.worldNumber)
  if (Number.isInteger(num) && WORLD_ART_CONFIGS[num]) {
    return WORLD_ART_CONFIGS[num]
  }
  return WORLD_ART_CONFIGS[1]
}
