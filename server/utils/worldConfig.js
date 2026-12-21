export const WORLD_CONFIGS = {
  'world-1-foundations': {
    worldNumber: 1,
    worldSlug: 'world-1-foundations',
    worldName: 'World 1: Foundations',
    heroName: 'Syntax Knight',
    enemyNames: ['Memory Imp', 'Logic Golem', 'Loop Wraith'],
    bossName: 'The Syntax Sentinel',
    themeId: 'neon-foundations',
  },
  'world-2-functions-data': {
    worldNumber: 2,
    worldSlug: 'world-2-functions-data',
    worldName: 'World 2: Functions & Data',
    heroName: 'Callweaver',
    enemyNames: ['Scope Shade', 'Array Drone', 'Crate Mimic'],
    bossName: 'The Call Master',
    themeId: 'emerald-functions',
  },
  'world-3-modern-js': {
    worldNumber: 3,
    worldSlug: 'world-3-modern-js',
    worldName: 'World 3: Modern JS',
    heroName: 'Hyperion',
    enemyNames: ['Closure Phantom', 'Context Shifter', 'Prototype Hound'],
    bossName: 'The Prototype Warden',
    themeId: 'violet-modern',
  },
  'world-4-async-js': {
    worldNumber: 4,
    worldSlug: 'world-4-async-js',
    worldName: 'World 4: Async JS',
    heroName: 'Chrono Runner',
    enemyNames: ['Callback Echo', 'Promise Sentinel', 'Queue Viper'],
    bossName: 'The Async Leviathan',
    themeId: 'amber-async',
  },
  'world-5-browser-js': {
    worldNumber: 5,
    worldSlug: 'world-5-browser-js',
    worldName: 'World 5: Browser JS',
    heroName: 'DOM Vanguard',
    enemyNames: ['Tree Stalker', 'Pulse Spark', 'Storage Guardian'],
    bossName: 'The Browser Overlord',
    themeId: 'crimson-browser',
  },
};

const BY_WORLD_NUMBER = Object.values(WORLD_CONFIGS).reduce((acc, cfg) => {
  acc[cfg.worldNumber] = cfg;
  return acc;
}, {});

export function getWorldConfig(worldOrSlug) {
  if (!worldOrSlug) return WORLD_CONFIGS['world-1-foundations'];
  if (typeof worldOrSlug === 'string') {
    return WORLD_CONFIGS[worldOrSlug] || WORLD_CONFIGS['world-1-foundations'];
  }
  if (typeof worldOrSlug === 'number') {
    return BY_WORLD_NUMBER[worldOrSlug] || WORLD_CONFIGS['world-1-foundations'];
  }
  if (typeof worldOrSlug === 'object') {
    if (worldOrSlug.slug && WORLD_CONFIGS[worldOrSlug.slug]) {
      return WORLD_CONFIGS[worldOrSlug.slug];
    }
    if (Number.isInteger(worldOrSlug.order) && BY_WORLD_NUMBER[worldOrSlug.order]) {
      return BY_WORLD_NUMBER[worldOrSlug.order];
    }
  }
  return WORLD_CONFIGS['world-1-foundations'];
}
