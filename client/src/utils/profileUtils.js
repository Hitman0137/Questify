import { formatTrophyName } from './rewardPanelUtils.js'

export const TROPHY_CATALOG = [
  {
    id: 'first_clear',
    title: 'First Clear',
    description: 'Complete your first quest.',
  },
  {
    id: 'flawless',
    title: 'Flawless',
    description: 'Clear a quest with all 3 hearts.',
  },
  {
    id: 'five_clears',
    title: 'Five Clears',
    description: 'Complete 5 quests across any world.',
  },
]

export function buildTrophyList(unlockedIds) {
  const owned = new Set(Array.isArray(unlockedIds) ? unlockedIds.map(String) : [])
  const knownIds = new Set(TROPHY_CATALOG.map((t) => t.id))

  const items = TROPHY_CATALOG.map((t) => ({
    ...t,
    unlocked: owned.has(t.id),
  }))

  for (const id of owned) {
    if (!knownIds.has(id)) {
      const label = formatTrophyName(id)
      if (label) {
        items.push({
          id,
          title: label,
          description: 'Earned in battle.',
          unlocked: true,
        })
      }
    }
  }

  return items
}

export function computeXpBarPercent(xpIntoLevel, xpForNextLevel) {
  const into = Number.isFinite(Number(xpIntoLevel)) ? Math.max(0, Number(xpIntoLevel)) : 0
  const span = Number.isFinite(Number(xpForNextLevel)) ? Number(xpForNextLevel) : 0
  if (span <= 0) return 0
  return Math.min(100, Math.max(0, Math.round((into / span) * 100)))
}

export function buildWorldProgressItems(worldsProgress) {
  if (!Array.isArray(worldsProgress)) return []
  return worldsProgress
    .filter((w) => w && typeof w === 'object')
    .map((w, idx) => {
      const total = Number.isFinite(Number(w.total)) && Number(w.total) > 0 ? Math.floor(Number(w.total)) : 0
      const completed = Number.isFinite(Number(w.completed)) && Number(w.completed) >= 0
        ? Math.min(total || 0, Math.floor(Number(w.completed)))
        : 0
      const percent = total > 0 ? Math.min(100, Math.max(0, Math.round((completed / total) * 100))) : 0
      return {
        _id: w._id ? String(w._id) : `world-${idx}`,
        name: typeof w.name === 'string' && w.name.trim() ? w.name : `World ${idx + 1}`,
        order: Number.isFinite(Number(w.order)) ? Number(w.order) : idx + 1,
        completed,
        total,
        percent,
        unlocked: Boolean(w.unlocked),
      }
    })
}

export function resolveContinueQuestTarget(nextQuest) {
  if (nextQuest && typeof nextQuest === 'object' && typeof nextQuest._id === 'string' && nextQuest._id.trim()) {
    return `/missions/${encodeURIComponent(nextQuest._id.trim())}/play`
  }
  return '/learning-path'
}

const PROFILE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const utf8Encoder = new TextEncoder()

export function validateDisplayName(displayName) {
  if (typeof displayName !== 'string') {
    return 'Display name must be between 2 and 30 characters.'
  }
  const trimmed = displayName.trim()
  if (trimmed.length < 2 || trimmed.length > 30) {
    return 'Display name must be between 2 and 30 characters.'
  }
  return null
}

export function validateProfileEditForm({
  displayName = '',
  email = '',
  currentPassword = '',
  newPassword = '',
  confirmNewPassword = '',
  originalEmail = '',
}) {
  const errors = {}
  const trimmedName = typeof displayName === 'string' ? displayName.trim() : ''
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''
  const normalizedOriginalEmail =
    typeof originalEmail === 'string' ? originalEmail.trim().toLowerCase() : ''

  if (trimmedName.length > 0) {
    const nameError = validateDisplayName(trimmedName)
    if (nameError) errors.displayName = nameError
  }

  if (!normalizedEmail || !PROFILE_EMAIL_REGEX.test(normalizedEmail)) {
    errors.email = 'Please provide a valid email address.'
  }

  const emailChanged = Boolean(normalizedOriginalEmail && normalizedEmail !== normalizedOriginalEmail)
  const wantsPasswordChange = Boolean(newPassword || confirmNewPassword)

  if (wantsPasswordChange) {
    if (!newPassword || newPassword.trim().length === 0) {
      errors.newPassword = 'Password cannot be empty or whitespace only.'
    } else {
      const byteLength = utf8Encoder.encode(newPassword).length
      if (byteLength < 8 || byteLength > 72) {
        errors.newPassword = 'Password must be between 8 and 72 bytes.'
      }
    }

    if (!confirmNewPassword) {
      errors.confirmNewPassword = 'Please confirm your new password.'
    } else if (confirmNewPassword !== newPassword) {
      errors.confirmNewPassword = 'Passwords do not match.'
    }
  }

  if ((emailChanged || wantsPasswordChange) && !currentPassword) {
    errors.currentPassword = 'Current password is required to change email or password.'
  }

  return errors
}

export function validateDeleteAccountForm({ currentPassword = '', confirmation = '' }) {
  const errors = {}
  if (!currentPassword) {
    errors.currentPassword = 'Current password is required.'
  }
  if (confirmation !== 'DELETE') {
    errors.confirmation = 'Type DELETE to confirm account deletion.'
  }
  return errors
}
