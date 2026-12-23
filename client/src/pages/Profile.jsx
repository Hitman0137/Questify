import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import FormMessage from '../components/FormMessage'
import GameButton from '../components/GameButton'
import GameInput from '../components/GameInput'
import { useAuth } from '../hooks/useAuth'
import { deleteMyAccount, updateMyProfile } from '../services/authService'
import { getMyProgress } from '../services/missionService'
import { parseAuthError } from '../utils/authError'
import {
  buildTrophyList,
  buildWorldProgressItems,
  computeXpBarPercent,
  validateDeleteAccountForm,
  validateProfileEditForm,
} from '../utils/profileUtils'

export default function Profile() {
  const { user, status: authStatus, refreshUser, logout } = useAuth()
  const navigate = useNavigate()
  const [progress, setProgress] = useState(null)
  const [loadStatus, setLoadStatus] = useState('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  // Edit profile form state
  const [syncedUserKey, setSyncedUserKey] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [editErrors, setEditErrors] = useState({})
  const [editStatus, setEditStatus] = useState(null)
  const [isSavingProfile, setIsSavingProfile] = useState(false)

  // Danger zone delete account dialog state
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')
  const [deleteConfirmation, setDeleteConfirmation] = useState('')
  const [deleteErrors, setDeleteErrors] = useState({})
  const [deleteBanner, setDeleteBanner] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)

  const userKey = user ? `${user.id || ''}|${user.displayName || ''}|${user.email || ''}` : ''
  if (user && userKey !== syncedUserKey) {
    setSyncedUserKey(userKey)
    setDisplayName(user.displayName || '')
    setEmail(user.email || '')
  }

  const handleEditSubmit = async (e) => {
    e.preventDefault()
    if (isSavingProfile) return

    setEditStatus(null)
    const errors = validateProfileEditForm({
      displayName,
      email,
      currentPassword,
      newPassword,
      confirmNewPassword,
      originalEmail: user?.email || '',
    })
    setEditErrors(errors)
    if (Object.keys(errors).length > 0) return

    const payload = {}
    const trimmedName = displayName.trim()
    if (trimmedName) payload.displayName = trimmedName
    const normalizedEmail = email.trim().toLowerCase()
    if (normalizedEmail !== (user?.email || '').toLowerCase()) {
      payload.email = normalizedEmail
    }
    if (newPassword) {
      payload.newPassword = newPassword
    }
    if (payload.email || payload.newPassword) {
      payload.currentPassword = currentPassword
    }

    if (Object.keys(payload).length === 0) {
      setEditStatus({ type: 'info', text: 'No changes to save.' })
      return
    }

    setIsSavingProfile(true)
    try {
      await updateMyProfile(payload)
      await refreshUser()
      setCurrentPassword('')
      setNewPassword('')
      setConfirmNewPassword('')
      setEditStatus({ type: 'success', text: 'Profile updated successfully.' })
    } catch (err) {
      const code = err?.response?.data?.error?.code
      if (code === 'INVALID_CREDENTIALS') {
        setEditErrors({ currentPassword: 'Current password is incorrect.' })
      } else if (code === 'EMAIL_TAKEN') {
        setEditErrors({ email: 'An account with this email already exists.' })
      } else {
        const msg = err?.response?.data?.error?.message || parseAuthError(err).banner
        setEditStatus({ type: 'error', text: msg || 'Failed to update profile.' })
      }
    } finally {
      setIsSavingProfile(false)
    }
  }

  const handleDeleteAccount = async (e) => {
    e.preventDefault()
    if (isDeleting) return

    setDeleteBanner('')
    const errors = validateDeleteAccountForm({
      currentPassword: deletePassword,
      confirmation: deleteConfirmation,
    })
    setDeleteErrors(errors)
    if (Object.keys(errors).length > 0) return

    setIsDeleting(true)
    try {
      await deleteMyAccount({
        currentPassword: deletePassword,
        confirmation: deleteConfirmation,
      })
      logout()
      navigate('/login', {
        replace: true,
        state: { infoMessage: 'Account deleted' },
      })
    } catch (err) {
      const code = err?.response?.data?.error?.code
      if (code === 'INVALID_CREDENTIALS') {
        setDeleteErrors({ currentPassword: 'Current password is incorrect.' })
      } else {
        const msg = err?.response?.data?.error?.message || parseAuthError(err).banner
        setDeleteBanner(msg || 'Failed to delete account.')
      }
    } finally {
      setIsDeleting(false)
    }
  }

  const handleRetry = useCallback(() => {
    setReloadCount((c) => c + 1)
  }, [])

  useEffect(() => {
    if (authStatus !== 'authenticated') return undefined
    let cancelled = false

    async function load() {
      setLoadStatus('loading')
      setErrorMessage('')
      try {
        const data = await getMyProgress()
        if (cancelled) return
        setProgress(data || null)
        setLoadStatus('ready')
      } catch (err) {
        if (cancelled) return
        const parsed = parseAuthError(err)
        setErrorMessage(parsed.banner || 'Unable to load your profile. Please try again.')
        setLoadStatus('error')
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [authStatus, reloadCount])

  if (authStatus === 'loading' || loadStatus === 'loading') {
    return (
      <section aria-label="Loading Profile" role="status" aria-live="polite" className="space-y-gutter-lg">
        <div className="arcade-card p-gutter-lg h-32 animate-pulse motion-reduce:animate-none" />
        <div className="arcade-card p-gutter-lg h-48 animate-pulse motion-reduce:animate-none" />
      </section>
    )
  }

  if (loadStatus === 'error') {
    return (
      <section
        aria-labelledby="profile-error-heading"
        role="status"
        aria-live="polite"
        className="arcade-card p-gutter-xl text-center space-y-gutter-md"
      >
        <p className="font-label text-xs uppercase tracking-widest text-error">
          Load Failed
        </p>
        <h1 id="profile-error-heading" className="font-headline text-2xl text-text-primary">
          Unable to load Profile
        </h1>
        <p className="font-body text-sm text-text-secondary">{errorMessage}</p>
        <div>
          <button
            type="button"
            onClick={handleRetry}
            className="arcade-btn bg-primary text-on-primary text-xs uppercase px-5 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
          >
            Retry
          </button>
        </div>
      </section>
    )
  }

  const level = progress?.level ?? 1
  const totalXp = progress?.totalXp ?? 0
  const xpIntoLevel = progress?.xpIntoLevel ?? 0
  const xpForNextLevel = progress?.xpForNextLevel ?? 40
  const xpPercent = computeXpBarPercent(xpIntoLevel, xpForNextLevel)
  const clears = progress?.clears ?? 0
  const totalMissions = progress?.totalMissions ?? 0
  const trophies = buildTrophyList(progress?.trophies)
  const worldsProgress = buildWorldProgressItems(progress?.worldsProgress)

  return (
    <section aria-labelledby="profile-heading" className="space-y-gutter-xl">
      <div>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 font-label text-xs uppercase tracking-wider text-neon-cyan nav-link-glow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan rounded"
        >
          <span aria-hidden="true">&larr;</span> Back to Hero HQ
        </Link>
      </div>

      <header className="arcade-card p-gutter-lg sm:p-gutter-xl space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="font-label text-xs uppercase tracking-widest text-neon-cyan">
              Hero Profile
            </p>
            <h1 id="profile-heading" className="font-headline text-3xl sm:text-4xl text-text-primary">
              {user?.displayName || user?.username || 'Hero'}
            </h1>
            {user?.displayName && user?.username && (
              <p className="font-code text-xs text-text-muted">@{user.username}</p>
            )}
            <p className="font-body text-sm text-text-secondary">{user?.email || 'No email on file'}</p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="rounded-md bg-surface-low border border-outline-variant px-4 py-2 text-center">
              <p className="font-label text-[10px] uppercase text-text-muted">Level</p>
              <p className="font-label text-base text-neon-gold tabular-nums">LV {level}</p>
            </div>
            <div className="rounded-md bg-surface-low border border-outline-variant px-4 py-2 text-center">
              <p className="font-label text-[10px] uppercase text-text-muted">Total XP</p>
              <p className="font-label text-base text-neon-cyan tabular-nums">{totalXp}</p>
            </div>
            <div className="rounded-md bg-surface-low border border-outline-variant px-4 py-2 text-center">
              <p className="font-label text-[10px] uppercase text-text-muted">Cleared</p>
              <p className="font-label text-base text-neon-emerald tabular-nums">
                {clears} / {totalMissions}
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between font-label text-xs">
            <span className="text-text-secondary">Level {level} Progress</span>
            <span className="text-neon-cyan tabular-nums">
              {xpIntoLevel} / {xpForNextLevel} XP
            </span>
          </div>
          <div
            className="xp-bar-track h-2.5 w-full"
            role="progressbar"
            aria-valuenow={xpIntoLevel}
            aria-valuemin={0}
            aria-valuemax={xpForNextLevel}
            aria-label="Level XP progress"
          >
            <div
              className="xp-bar-fill h-full motion-reduce:transition-none"
              style={{ width: `${xpPercent}%` }}
            />
          </div>
        </div>
      </header>

      <section aria-labelledby="profile-trophies-heading" className="arcade-card p-gutter-lg space-y-gutter-md">
        <h2 id="profile-trophies-heading" className="font-headline text-2xl text-text-primary">
          Trophies
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {trophies.map((trophy) => (
            <div
              key={trophy.id}
              className={`rounded-md border p-3.5 space-y-1 ${
                trophy.unlocked
                  ? 'border-neon-gold/70 bg-surface-low text-neon-gold'
                  : 'border-outline-variant bg-surface-lowest text-text-muted opacity-75'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-label text-xs">
                  <span aria-hidden="true">{trophy.unlocked ? '🏆 ' : '🔒 '}</span>
                  {trophy.title}
                </p>
                <span className="font-label text-[10px] uppercase">
                  {trophy.unlocked ? 'Unlocked' : 'Locked'}
                </span>
              </div>
              <p className="font-body text-xs text-text-secondary">{trophy.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="profile-worlds-heading" className="arcade-card p-gutter-lg space-y-gutter-md">
        <h2 id="profile-worlds-heading" className="font-headline text-2xl text-text-primary">
          Progress per World
        </h2>
        {worldsProgress.length === 0 ? (
          <p className="font-body text-sm text-text-secondary">No world progress recorded yet.</p>
        ) : (
          <ul className="space-y-3">
            {worldsProgress.map((w) => (
              <li
                key={w._id}
                className="rounded-md bg-surface-low border border-outline-variant/70 p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-headline text-lg text-text-primary">{w.name}</span>
                  <div className="flex items-center gap-3 font-label text-xs">
                    <span className={w.unlocked ? 'text-neon-cyan' : 'text-text-muted'}>
                      {w.unlocked ? 'Unlocked' : 'Locked'}
                    </span>
                    <span className="text-neon-gold tabular-nums">
                      {w.completed} / {w.total}
                    </span>
                  </div>
                </div>
                <div
                  className="xp-bar-track h-2 w-full"
                  role="progressbar"
                  aria-valuenow={w.completed}
                  aria-valuemin={0}
                  aria-valuemax={w.total}
                  aria-label={`${w.name} progress`}
                >
                  <div
                    className="xp-bar-fill h-full motion-reduce:transition-none"
                    style={{ width: `${w.percent}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="profile-edit-heading" className="arcade-card p-gutter-lg space-y-gutter-md">
        <h2 id="profile-edit-heading" className="font-headline text-2xl text-text-primary">
          Edit profile
        </h2>
        <form onSubmit={handleEditSubmit} className="space-y-4 max-w-xl" noValidate>
          {editStatus && <FormMessage type={editStatus.type} message={editStatus.text} />}
          <GameInput
            id="profile-display-name"
            name="displayName"
            label="Display Name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="2-30 characters"
            error={editErrors.displayName}
            disabled={isSavingProfile}
          />
          <GameInput
            id="profile-email"
            name="email"
            type="email"
            label="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={editErrors.email}
            disabled={isSavingProfile}
            required
          />
          <GameInput
            id="profile-new-password"
            name="newPassword"
            type="password"
            label="New Password (optional)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="8-72 bytes"
            autoComplete="new-password"
            showPasswordToggle
            error={editErrors.newPassword}
            disabled={isSavingProfile}
          />
          <GameInput
            id="profile-confirm-password"
            name="confirmNewPassword"
            type="password"
            label="Confirm New Password"
            value={confirmNewPassword}
            onChange={(e) => setConfirmNewPassword(e.target.value)}
            autoComplete="new-password"
            showPasswordToggle
            error={editErrors.confirmNewPassword}
            disabled={isSavingProfile}
          />
          <GameInput
            id="profile-current-password"
            name="currentPassword"
            type="password"
            label="Current Password (required for email/password change)"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            autoComplete="current-password"
            showPasswordToggle
            error={editErrors.currentPassword}
            disabled={isSavingProfile}
          />
          <GameButton type="submit" loading={isSavingProfile} loadingText="Saving...">
            Save Changes
          </GameButton>
        </form>
      </section>

      <section
        aria-labelledby="profile-danger-heading"
        className="arcade-card border-neon-crimson/60 p-gutter-lg space-y-gutter-md"
      >
        <h2 id="profile-danger-heading" className="font-headline text-2xl text-error">
          Danger zone
        </h2>
        <p className="font-body text-sm text-text-secondary">
          Permanently delete your account, progress, XP, and trophies. This action cannot be undone.
        </p>
        <div>
          <button
            type="button"
            onClick={() => {
              setDeletePassword('')
              setDeleteConfirmation('')
              setDeleteErrors({})
              setDeleteBanner('')
              setDeleteDialogOpen(true)
            }}
            className="rounded-md border-2 border-neon-crimson bg-error-container/40 px-4 py-2.5 font-label text-xs uppercase tracking-wider text-error hover:bg-error-container/70 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-crimson"
          >
            Delete Account
          </button>
        </div>
      </section>

      {deleteDialogOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        >
          <div className="arcade-card border-neon-crimson max-w-md w-full p-gutter-lg space-y-4">
            <h3 id="delete-dialog-title" className="font-headline text-2xl text-error">
              Confirm Account Deletion
            </h3>
            <p className="font-body text-sm text-text-secondary">
              Enter your current password and type <span className="font-code text-error">DELETE</span> to permanently remove your account.
            </p>
            <form onSubmit={handleDeleteAccount} className="space-y-4" noValidate>
              {deleteBanner && <FormMessage type="error" message={deleteBanner} />}
              <GameInput
                id="delete-current-password"
                name="deleteCurrentPassword"
                type="password"
                label="Current Password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                autoComplete="current-password"
                showPasswordToggle
                error={deleteErrors.currentPassword}
                disabled={isDeleting}
                required
              />
              <GameInput
                id="delete-confirmation"
                name="deleteConfirmation"
                label="Type DELETE to confirm"
                value={deleteConfirmation}
                onChange={(e) => setDeleteConfirmation(e.target.value)}
                placeholder="DELETE"
                error={deleteErrors.confirmation}
                disabled={isDeleting}
                required
              />
              <div className="flex flex-wrap items-center justify-end gap-3">
                <GameButton
                  type="button"
                  variant="secondary"
                  disabled={isDeleting}
                  onClick={() => setDeleteDialogOpen(false)}
                >
                  Cancel
                </GameButton>
                <button
                  type="submit"
                  disabled={isDeleting}
                  className="rounded-md border-2 border-neon-crimson bg-error-container px-4 py-2.5 font-label text-xs uppercase tracking-wider text-error hover:brightness-110 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isDeleting ? 'Deleting...' : 'Permanently Delete'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  )
}
