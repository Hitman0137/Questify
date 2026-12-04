// TEMPORARY display-only constant; authoritative level and XP rules come from the server on Day 20.
export const XP_PER_LEVEL = 100

export function getXpDisplayProgress(xp) {
  const totalXp = Math.max(0, Number(xp) || 0)
  const xpInLevel = totalXp % XP_PER_LEVEL
  const rawPercent = Math.round((xpInLevel / XP_PER_LEVEL) * 100)
  const xpPercent = Math.min(100, Math.max(0, rawPercent))
  return { totalXp, xpInLevel, xpPercent }
}
