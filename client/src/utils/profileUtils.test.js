import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildTrophyList,
  buildWorldProgressItems,
  computeXpBarPercent,
  resolveContinueQuestTarget,
  validateDeleteAccountForm,
  validateDisplayName,
  validateProfileEditForm,
} from './profileUtils.js'

describe('profileUtils (pure)', () => {
  it('buildTrophyList marks unlocked vs locked trophies and handles unknown IDs', () => {
    const list = buildTrophyList(['first_clear', 'custom_badge'])
    assert.equal(list.length, 4)
    assert.equal(list[0].id, 'first_clear')
    assert.equal(list[0].unlocked, true)
    assert.equal(list[1].id, 'flawless')
    assert.equal(list[1].unlocked, false)
    assert.equal(list[2].id, 'five_clears')
    assert.equal(list[2].unlocked, false)
    assert.equal(list[3].title, 'Custom Badge')
    assert.equal(list[3].unlocked, true)
  })

  it('computeXpBarPercent clamps between 0 and 100 and handles zero span', () => {
    assert.equal(computeXpBarPercent(20, 40), 50)
    assert.equal(computeXpBarPercent(150, 100), 100)
    assert.equal(computeXpBarPercent(-10, 40), 0)
    assert.equal(computeXpBarPercent(10, 0), 0)
  })

  it('buildWorldProgressItems computes per-world percentages safely', () => {
    const items = buildWorldProgressItems([
      { _id: 'w1', name: 'World 1: Foundations', order: 1, completed: 3, total: 7, unlocked: true },
      { _id: 'w2', name: 'World 2: Functions', order: 2, completed: 0, total: 7, unlocked: false },
    ])
    assert.equal(items.length, 2)
    assert.equal(items[0].percent, 43)
    assert.equal(items[0].unlocked, true)
    assert.equal(items[1].percent, 0)
    assert.equal(items[1].unlocked, false)
    assert.deepEqual(buildWorldProgressItems(null), [])
  })

  it('resolveContinueQuestTarget returns /missions/:id/play or /learning-path fallback', () => {
    assert.equal(resolveContinueQuestTarget({ _id: 'm1' }), '/missions/m1/play')
    assert.equal(resolveContinueQuestTarget(null), '/learning-path')
  })

  it('validateDisplayName enforces trimmed 2-30 character bounds', () => {
    assert.equal(validateDisplayName('  A  '), 'Display name must be between 2 and 30 characters.')
    assert.equal(validateDisplayName('x'.repeat(31)), 'Display name must be between 2 and 30 characters.')
    assert.equal(validateDisplayName('  Nova Blade  '), null)
  })

  it('validateProfileEditForm enforces currentPassword on email/password change and registration password rules', () => {
    const missingPw = validateProfileEditForm({
      displayName: 'Nova',
      email: 'new@example.com',
      originalEmail: 'old@example.com',
      currentPassword: '',
    })
    assert.ok(missingPw.currentPassword)

    const shortNewPw = validateProfileEditForm({
      displayName: 'Nova',
      email: 'old@example.com',
      originalEmail: 'old@example.com',
      currentPassword: 'Password123!',
      newPassword: 'short',
      confirmNewPassword: 'short',
    })
    assert.ok(shortNewPw.newPassword)

    const mismatch = validateProfileEditForm({
      displayName: 'Nova',
      email: 'old@example.com',
      originalEmail: 'old@example.com',
      currentPassword: 'Password123!',
      newPassword: 'Password456!',
      confirmNewPassword: 'Password789!',
    })
    assert.ok(mismatch.confirmNewPassword)

    const valid = validateProfileEditForm({
      displayName: 'Nova Blade',
      email: 'new@example.com',
      originalEmail: 'old@example.com',
      currentPassword: 'Password123!',
      newPassword: 'Password456!',
      confirmNewPassword: 'Password456!',
    })
    assert.deepEqual(valid, {})
  })

  it('validateDeleteAccountForm requires currentPassword and exact DELETE word', () => {
    const invalid = validateDeleteAccountForm({ currentPassword: '', confirmation: 'delete' })
    assert.ok(invalid.currentPassword)
    assert.ok(invalid.confirmation)

    const valid = validateDeleteAccountForm({ currentPassword: 'Password123!', confirmation: 'DELETE' })
    assert.deepEqual(valid, {})
  })
})
