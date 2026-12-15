import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  createAnimPlayer,
  createPlaceholderSprite,
  loadWorldManifest,
  validateSidecar,
} from '../game/assets/manifestLoader.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const manifestDir = path.resolve(__dirname, '../../public/assets/manifest')

test('validateSidecar accepts all real World 1 sidecars', () => {
  const files = fs.readdirSync(manifestDir).filter((f) => f.endsWith('.json') && f !== 'w1.json')
  assert.ok(files.length >= 10)
  for (const f of files) {
    const sc = JSON.parse(fs.readFileSync(path.join(manifestDir, f), 'utf-8'))
    const res = validateSidecar(sc, sc.frameWidth * sc.frameCount, sc.frameHeight)
    assert.equal(res.valid, true, `${f} failed validation: ${res.reason}`)
  }
})

test('validateSidecar rejects out-of-bounds strip and pivot outside cell', () => {
  const badStrip = {
    frameWidth: 48,
    frameHeight: 48,
    frameCount: 4,
    pivot: { x: 24, y: 44 },
    animations: { idle: { start: 2, count: 4 } },
  }
  assert.equal(validateSidecar(badStrip, 192, 48).valid, false)

  const badPivot = {
    frameWidth: 48,
    frameHeight: 48,
    frameCount: 4,
    pivot: { x: 60, y: 44 },
  }
  assert.equal(validateSidecar(badPivot, 192, 48).valid, false)
})

test('createPlaceholderSprite respects fake sidecar dimensions with no hard-coding', () => {
  const fake = {
    frameWidth: 72,
    frameHeight: 88,
    frameCount: 9,
    pivot: { x: 36, y: 82 },
    fps: 12,
    animations: { idle: { start: 0, count: 3 }, cast: { start: 3, count: 6 } },
  }
  const ph = createPlaceholderSprite('custom_fake', fake)
  assert.equal(ph.frameWidth, 72)
  assert.equal(ph.frameHeight, 88)
  assert.equal(ph.frameCount, 9)
  assert.equal(ph.width, 72 * 9)
  assert.deepEqual(ph.pivot, { x: 36, y: 82 })
})

test('createAnimPlayer falls back from missing animation to idle and warns once', () => {
  const slimeSidecar = JSON.parse(fs.readFileSync(path.join(manifestDir, 'enemy_w1_nan_slime.json'), 'utf-8'))
  const warnings = []
  const player = createAnimPlayer(slimeSidecar, 'run', {
    onFallback: (req, res) => warnings.push(`${req}->${res}`),
  })
  assert.equal(player.animName, 'idle')
  assert.deepEqual(warnings, ['run->idle'])
})

test('loadWorldManifest falls back to placeholders on missing/malformed manifest or sidecar', async () => {
  const failingFetch = async () => ({ ok: false, status: 404, json: async () => ({}) })
  const bundle = await loadWorldManifest('w1', failingFetch)
  assert.ok(bundle.getWarnings().length > 0)
  const hero = bundle.getSprite('hero_w1_sergeant')
  assert.equal(hero.isPlaceholder, true)
  assert.equal(hero.frameWidth, 96)

  const malformedFetch = async (url) => {
    if (url.endsWith('w1.json')) {
      return {
        ok: true,
        json: async () => ({
          assets: [{ path: 'enemies/enemy_w1_nan_slime.png', sidecar: 'manifest/enemy_w1_nan_slime.json' }],
        }),
      }
    }
    return { ok: true, json: async () => { throw new SyntaxError('Bad JSON') } }
  }
  const b2 = await loadWorldManifest('w1', malformedFetch)
  assert.equal(b2.getSprite('enemy_w1_nan_slime').isPlaceholder, true)
  assert.ok(b2.getWarnings().length >= 1)
})
