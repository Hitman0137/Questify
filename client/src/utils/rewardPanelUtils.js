const TROPHY_LABELS = {
  first_clear: 'First Clear',
  flawless: 'Flawless',
  five_clears: 'Five Clears',
}

export function formatTrophyName(id) {
  if (typeof id !== 'string' || !id.trim()) return ''
  const trimmed = id.trim()
  if (TROPHY_LABELS[trimmed]) return TROPHY_LABELS[trimmed]
  return trimmed
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

export function formatRewardPanel(reward) {
  if (!reward || typeof reward !== 'object') return null

  const xpAwarded = Number.isFinite(reward.xpAwarded) && reward.xpAwarded >= 0
    ? Math.floor(reward.xpAwarded)
    : 0
  const stars = Number.isFinite(reward.stars)
    ? Math.min(3, Math.max(1, Math.floor(reward.stars)))
    : 1
  const level = Number.isFinite(reward.level) && reward.level >= 1
    ? Math.floor(reward.level)
    : 1
  const leveledUp = Boolean(reward.leveledUp)
  const cappedByDailyLimit = Boolean(reward.cappedByDailyLimit)
  const trophiesUnlocked = Array.isArray(reward.trophiesUnlocked)
    ? reward.trophiesUnlocked.map(formatTrophyName).filter(Boolean)
    : []

  return {
    xpAwarded,
    xpLabel: `+${xpAwarded} XP`,
    stars,
    level,
    leveledUp,
    levelUpNote: leveledUp ? `Level Up! Level ${level}` : '',
    trophiesUnlocked,
    cappedByDailyLimit,
    cappedNote: cappedByDailyLimit ? 'Daily XP limit reached (capped today)' : '',
  }
}
