// SAMPLE PLACEHOLDER DATA ONLY — real progress, quests, recommendations,
// trophies, and analytics are wired on Days 8–14, 19, 20, and 22.

export const DASHBOARD_PLACEHOLDER = {
  dailyQuest: {
    title: 'Daily Warmup: Type Coercion',
    rewardXp: 50,
    objective: 'Complete 1 Quest Arena battle today to keep your streak alive.',
    to: '/quest-arena',
    ctaLabel: 'Open Quest Arena',
  },
  continueQuest: {
    questLabel: 'World 1 • Quest 1',
    title: 'Variables & Data Types',
    gameName: 'Memory Vaults',
    progressPercent: 40,
    to: '/quest-arena',
    ctaLabel: 'Continue Quest',
  },
  recommendedQuests: [
    {
      id: 'rec-1',
      tag: 'NEXT QUEST',
      title: 'Quest 1: Variables & Data Types',
      detail: 'Start in World 1: Foundations',
      to: '/quest-arena',
    },
    {
      id: 'rec-2',
      tag: 'WORLD MAP',
      title: 'Explore World 1–5 Curriculum',
      detail: 'View all 27 Quests and World Bosses',
      to: '/learning-path',
    },
    {
      id: 'rec-3',
      tag: 'AI GUIDE',
      title: 'Ask Byte About Closures',
      detail: 'Open AI Guide cyber-mentor',
      to: '/ai-assistant',
    },
  ],
  trophies: [
    { id: 'first-spark', title: 'First Spark', unlocked: true },
    { id: 'streak-3', title: 'Streak x3', unlocked: false },
    { id: 'boss-slayer', title: 'Boss Slayer', unlocked: false },
    { id: 'js-master', title: 'JS Master', unlocked: false },
  ],
  stats: {
    questsCleared: '0 / 27',
    worldProgress: 'World 1: 0 / 6',
    accuracy: '—',
  },
}
