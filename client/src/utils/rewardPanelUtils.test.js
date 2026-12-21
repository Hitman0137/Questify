import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { formatRewardPanel, formatTrophyName } from './rewardPanelUtils.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

describe('rewardPanelUtils', () => {
  it('returns null when reward is missing', () => {
    assert.equal(formatRewardPanel(null), null)
    assert.equal(formatRewardPanel(undefined), null)
  })

  it('maps reward fields to display values including stars 1-3, level-up, trophies, and capped note', () => {
    const panel = formatRewardPanel({
      xpAwarded: 42,
      stars: 3,
      level: 2,
      leveledUp: true,
      trophiesUnlocked: ['first_clear', 'flawless'],
      cappedByDailyLimit: true,
    })

    assert.deepEqual(panel, {
      xpAwarded: 42,
      xpLabel: '+42 XP',
      stars: 3,
      level: 2,
      leveledUp: true,
      levelUpNote: 'Level Up! Level 2',
      trophiesUnlocked: ['First Clear', 'Flawless'],
      cappedByDailyLimit: true,
      cappedNote: 'Daily XP limit reached (capped today)',
    })
  })

  it('clamps stars to 1..3 and formats unknown trophy names safely', () => {
    const panel = formatRewardPanel({
      xpAwarded: 0,
      stars: 0,
      level: 1,
      leveledUp: false,
      trophiesUnlocked: ['five_clears', 'custom_badge'],
      cappedByDailyLimit: false,
    })

    assert.equal(panel.stars, 1)
    assert.equal(panel.xpLabel, '+0 XP')
    assert.equal(panel.levelUpNote, '')
    assert.equal(panel.cappedNote, '')
    assert.deepEqual(panel.trophiesUnlocked, ['Five Clears', 'Custom Badge'])
    assert.equal(formatTrophyName(''), '')
  })

  it('changed client files contain no eval or Function constructor', () => {
    const filesToCheck = [
      path.resolve(__dirname, '../pages/PlayQuest.jsx'),
      path.resolve(__dirname, './battleSessionUtils.js'),
      path.resolve(__dirname, './rewardPanelUtils.js'),
      path.resolve(__dirname, '../services/missionService.js'),
      path.resolve(__dirname, '../context/AuthContext.jsx'),
    ]

    for (const filePath of filesToCheck) {
      const src = fs.readFileSync(filePath, 'utf-8')
      assert.equal(/\beval\s*\(/.test(src), false, `Found eval( in ${filePath}`)
      assert.equal(/\bnew\s+Function\b|\bFunction\s*\(/.test(src), false, `Found Function( in ${filePath}`)
    }
  })
})
