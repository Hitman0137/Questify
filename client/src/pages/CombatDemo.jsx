import { useCallback, useEffect, useRef, useState } from 'react'
import { createAnimPlayer, loadWorldManifest, W1_PALETTE } from '../game/assets/manifestLoader'
import {
  HERO_SCREEN_X,
  MAX_DISPLAY_LIVES,
  TOTAL_QUEST_COUNT,
} from '../game/combat/combatConfig'
import { createEncounterDirector } from '../game/combat/encounterDirector'
import { computeOpaqueBoundsFromPixels } from '../game/combat/hitboxes'
import { createDemoOutcomeProvider } from '../game/combat/outcomeProvider'
import { drawNormalBullet, getActiveBullets } from '../game/combat/projectiles'
import {
  createWorldProps,
  drawWorldProp,
  getGroundTileOffset,
  worldToScreenX,
} from '../game/combat/worldScroll'
import GameCanvas from '../game/engine/GameCanvas'
import {
  computeGroundedY,
  GROUND_TILE_PERIOD,
  roundPos,
  STAGE_WIDTH,
  WALKING_LINE_Y,
} from '../game/engine/scaling'
import Hearts from '../game/ui/Hearts'
import { drawHealthBar } from '../game/ui/visualHelpers'

function extractIdleFrameBounds(sprite) {
  if (!sprite?.image || typeof document === 'undefined') return null
  try {
    const off = document.createElement('canvas')
    off.width = sprite.frameWidth
    off.height = sprite.frameHeight
    const octx = off.getContext('2d')
    if (!octx) return null
    const idleStart = sprite.animations?.idle?.start || 0
    octx.drawImage(
      sprite.image,
      idleStart * sprite.frameWidth,
      0,
      sprite.frameWidth,
      sprite.frameHeight,
      0,
      0,
      sprite.frameWidth,
      sprite.frameHeight
    )
    const imgData = octx.getImageData(0, 0, sprite.frameWidth, sprite.frameHeight)
    return computeOpaqueBoundsFromPixels(imgData.data, sprite.frameWidth, sprite.frameHeight)
  } catch {
    return null
  }
}

/**
 * DEMO ONLY: Dev-only showcase for Day 20B combat hit detection & scrolling quest flow.
 * DEMO OUTCOME PROVIDER: replaced by the server battle session on Days 23-25.
 */
export default function CombatDemo() {
  const [questIndex, setQuestIndex] = useState(1)
  const [phase, setPhase] = useState('APPROACH')
  const [displayLives, setDisplayLives] = useState(MAX_DISPLAY_LIVES)
  const [showHitboxes, setShowHitboxes] = useState(false)
  const [slowMotion, setSlowMotion] = useState(false)
  const [autoPlay, setAutoPlay] = useState(false)

  const bundleRef = useRef(null)
  const directorRef = useRef(null)
  const playersRef = useRef({})
  const fxListRef = useRef([])
  const propsRef = useRef(createWorldProps())
  const outcomeProviderRef = useRef(createDemoOutcomeProvider())
  const showHitboxesRef = useRef(showHitboxes)
  const slowMotionRef = useRef(slowMotion)
  const autoPlayRef = useRef(autoPlay)
  const pendingKindRef = useRef('normal')
  const outcomeArmedQuestRef = useRef(null)

  useEffect(() => {
    showHitboxesRef.current = showHitboxes
  }, [showHitboxes])

  useEffect(() => {
    slowMotionRef.current = slowMotion
  }, [slowMotion])

  useEffect(() => {
    autoPlayRef.current = autoPlay
  }, [autoPlay])

  const initDirector = useCallback((bundle) => {
    const spriteKeys = [
      'hero_w1_sergeant',
      'enemy_w1_nan_slime',
      'enemy_w1_typo_bug',
      'boss_w1_syntax_golem',
    ]
    const sidecars = {}
    const pixelBoundsBySprite = {}
    for (const k of spriteKeys) {
      const sp = bundle.getSprite(k)
      sidecars[k] = sp
      pixelBoundsBySprite[k] = extractIdleFrameBounds(sp)
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    directorRef.current = createEncounterDirector({
      sidecars,
      pixelBoundsBySprite,
      reducedMotion,
    })

    playersRef.current = {
      hero: createAnimPlayer(bundle.getSprite('hero_w1_sergeant'), 'idle'),
      enemy_w1_nan_slime: createAnimPlayer(bundle.getSprite('enemy_w1_nan_slime'), 'idle'),
      enemy_w1_typo_bug: createAnimPlayer(bundle.getSprite('enemy_w1_typo_bug'), 'idle'),
      boss_w1_syntax_golem: createAnimPlayer(bundle.getSprite('boss_w1_syntax_golem'), 'idle'),
      projSpecial: createAnimPlayer(bundle.getSprite('fx_special_byte_proj'), 'idle', { loop: true }),
    }
    fxListRef.current = []
    outcomeProviderRef.current.clear()
    outcomeArmedQuestRef.current = null
    setQuestIndex(1)
    setPhase('APPROACH')
    setDisplayLives(MAX_DISPLAY_LIVES)
  }, [])

  useEffect(() => {
    let active = true
    const provider = outcomeProviderRef.current
    loadWorldManifest('w1').then((bundle) => {
      if (!active) return
      bundleRef.current = bundle
      initDirector(bundle)
    })
    return () => {
      active = false
      provider.clear()
    }
  }, [initDirector])

  const triggerOutcome = useCallback((correct, kind = 'normal') => {
    const dir = directorRef.current
    if (!dir || dir.state.phase !== 'ENGAGED') return
    pendingKindRef.current = kind
    outcomeProviderRef.current.resolveDemoOutcome(dir.state.questIndex, correct)
  }, [])

  const handleReset = useCallback(() => {
    if (bundleRef.current) {
      initDirector(bundleRef.current)
    }
  }, [initDirector])

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return
      const key = e.key.toLowerCase()
      if (key === 'c') triggerOutcome(true, 'normal')
      else if (key === 'w') triggerOutcome(false, 'normal')
      else if (key === 's') triggerOutcome(true, 'special')
      else if (key === 'h') setShowHitboxes((v) => !v)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [triggerOutcome])

  const onUpdate = useCallback((rawDt) => {
    const dir = directorRef.current
    const bundle = bundleRef.current
    const players = playersRef.current
    if (!dir || !bundle || !players.hero) return

    const dt = slowMotionRef.current ? rawDt * 0.25 : rawDt
    const st = dir.state
    const enemyPlayer = players[st.enemy.spriteKey]

    // Arm DEMO OUTCOME PROVIDER once per ENGAGED turn
    if (st.phase === 'ENGAGED' && outcomeArmedQuestRef.current !== st.questIndex) {
      const armedQuest = st.questIndex
      outcomeArmedQuestRef.current = armedQuest
      outcomeProviderRef.current.requestAttackOutcome(armedQuest).then(({ correct }) => {
        outcomeArmedQuestRef.current = null
        dir.submitOutcome({ correct, kind: pendingKindRef.current })
      })
      if (autoPlayRef.current) {
        triggerOutcome(true, 'normal')
      }
    } else if (st.phase === 'ENGAGED' && autoPlayRef.current && outcomeArmedQuestRef.current === st.questIndex) {
      triggerOutcome(true, 'normal')
    }

    const heroLoop = st.heroAnim === 'idle' || st.heroAnim === 'run'
    players.hero.setAnimation(st.heroAnim, heroLoop)
    players.hero.step(dt)

    if (enemyPlayer) {
      const enemyLoop = st.enemyAnim === 'idle'
      enemyPlayer.setAnimation(st.enemyAnim, enemyLoop)
      enemyPlayer.step(dt)
    }
    players.projSpecial.step(dt)

    dir.step(dt, { enemyDieFinished: Boolean(enemyPlayer?.finished) })

    // Spawn visual FX events emitted by director
    for (const ev of st.fxEvents) {
      if (ev.type === 'deflect_spark') {
        fxListRef.current.push({ kind: 'deflect_spark', worldX: ev.worldX, y: ev.y, timer: 0.18 })
      } else {
        const key =
          ev.type === 'special_hit'
            ? 'fx_special_byte_hit'
            : ev.type === 'smoke_puff'
              ? 'fx_smoke_puff'
              : 'fx_hit_spark'
        fxListRef.current.push({
          kind: 'sprite',
          spriteKey: key,
          player: createAnimPlayer(bundle.getSprite(key), 'idle', { loop: false }),
          worldX: ev.worldX,
          y: ev.y,
        })
      }
    }

    fxListRef.current = fxListRef.current.filter((fx) => {
      if (fx.kind === 'deflect_spark') {
        fx.timer -= dt
        return fx.timer > 0
      }
      fx.player.step(dt)
      return !fx.player.finished
    })

    setQuestIndex(Math.min(TOTAL_QUEST_COUNT + 1, st.questIndex))
    setPhase(st.phase)
    setDisplayLives(st.displayLives)
  }, [triggerOutcome])

  const onRender = useCallback((ctx) => {
    const dir = directorRef.current
    const bundle = bundleRef.current
    const players = playersRef.current
    if (!dir || !bundle || !players.hero) return

    const st = dir.state
    const shakeX = st.shakeFrames > 0 ? (st.shakeFrames % 2 === 0 ? 2 : -1) : 0
    const shakeY = (st.stageShakeY || 0) + (st.shakeFrames > 0 ? (st.shakeFrames % 2 === 0 ? 1 : -1) : 0)

    // 1. Fixed far background + optional mid/near
    const farTex = bundle.getTexture('bg_w1_far')
    if (farTex?.image) ctx.drawImage(farTex.image, 0, shakeY)
    for (const midName of ['bg_w1_mid', 'bg_w1_near']) {
      const tex = bundle.getTexture(midName)
      if (tex?.image) ctx.drawImage(tex.image, 0, shakeY)
    }

    // 2. Ground band scrolling 1:1 with 32 px period
    const groundTex = bundle.getTexture('bg_w1_ground')
    const gx = getGroundTileOffset(st.cameraX)
    if (groundTex?.image) {
      ctx.drawImage(groundTex.image, -gx + shakeX, WALKING_LINE_Y + shakeY)
      if (gx > 0) {
        ctx.drawImage(
          groundTex.image,
          0,
          0,
          GROUND_TILE_PERIOD,
          70,
          STAGE_WIDTH - gx + shakeX,
          WALKING_LINE_Y + shakeY,
          GROUND_TILE_PERIOD,
          70
        )
      }
    } else {
      ctx.fillStyle = W1_PALETTE.olive
      ctx.fillRect(0, WALKING_LINE_Y + shakeY, STAGE_WIDTH, 70)
    }

    // 3. Deterministic props standing on y = 200
    for (const prop of propsRef.current) {
      const sx = worldToScreenX(prop.worldX, st.cameraX) + shakeX
      drawWorldProp(ctx, prop, sx, WALKING_LINE_Y + shakeY)
    }

    // 4. Hero (fixed screen x = 72)
    const heroSp = bundle.getSprite('hero_w1_sergeant')
    if (heroSp?.image) {
      const dx = roundPos(HERO_SCREEN_X - heroSp.pivot.x) + shakeX
      const dy = computeGroundedY(heroSp.pivot.y, WALKING_LINE_Y) + shakeY
      ctx.drawImage(
        heroSp.image,
        players.hero.frameIndex * heroSp.frameWidth,
        0,
        heroSp.frameWidth,
        heroSp.frameHeight,
        dx,
        dy,
        heroSp.frameWidth,
        heroSp.frameHeight
      )
    }

    // 5. Current enemy
    const enemy = st.enemy
    const enemySp = bundle.getSprite(enemy.spriteKey)
    const enemyPlayer = players[enemy.spriteKey]
    if (enemy && enemy.state !== 'removed' && enemySp?.image && enemyPlayer) {
      const exScreen = worldToScreenX(enemy.worldX, st.cameraX)
      const fIdx = st.motion.forceIdle0 ? 0 : enemyPlayer.frameIndex
      const dx = roundPos(exScreen - enemySp.pivot.x) + shakeX
      const dy = computeGroundedY(enemySp.pivot.y, WALKING_LINE_Y) + roundPos(st.motion.yOff) + shakeY
      ctx.drawImage(
        enemySp.image,
        fIdx * enemySp.frameWidth,
        0,
        enemySp.frameWidth,
        enemySp.frameHeight,
        dx,
        dy,
        enemySp.frameWidth,
        enemySp.frameHeight
      )

      // Runtime enemy health bar above enemy
      const hb = dir.getEnemyHurtbox()
      if (hb && enemy.hp > 0) {
        const barX = worldToScreenX(hb.x + hb.width / 2, st.cameraX) - 18
        const barY = Math.max(26, hb.y - 10)
        drawHealthBar(ctx, barX, barY, 36, 5, enemy.hp, enemy.maxHp, W1_PALETTE.orange)
      }
    }

    // 6. Projectiles
    for (const b of getActiveBullets(st.pool)) {
      if (b.kind === 'special') {
        const sp = bundle.getSprite('fx_special_byte_proj')
        if (sp?.image) {
          ctx.drawImage(
            sp.image,
            players.projSpecial.frameIndex * sp.frameWidth,
            0,
            sp.frameWidth,
            sp.frameHeight,
            worldToScreenX(b.x, st.cameraX),
            roundPos(b.y - sp.pivot.y / 2),
            sp.frameWidth,
            sp.frameHeight
          )
          continue
        }
      }
      drawNormalBullet(ctx, b, st.cameraX)
    }

    // 7. FX
    for (const fx of fxListRef.current) {
      const sx = worldToScreenX(fx.worldX, st.cameraX)
      if (fx.kind === 'deflect_spark') {
        ctx.fillStyle = W1_PALETTE.visor_cyan
        ctx.fillRect(sx - 3, roundPos(fx.y) - 1, 6, 2)
        ctx.fillRect(sx - 1, roundPos(fx.y) - 3, 2, 6)
      } else {
        const sp = bundle.getSprite(fx.spriteKey)
        if (sp?.image) {
          ctx.drawImage(
            sp.image,
            fx.player.frameIndex * sp.frameWidth,
            0,
            sp.frameWidth,
            sp.frameHeight,
            roundPos(sx - sp.pivot.x),
            roundPos(fx.y - sp.pivot.y),
            sp.frameWidth,
            sp.frameHeight
          )
        }
      }
    }

    // 8. Top HUD bar (y 0..24): Q n/6 pips + boss pip
    ctx.fillStyle = W1_PALETTE.outline
    ctx.fillRect(8, 5, 134, 15)
    ctx.fillStyle = W1_PALETTE.steel_dark
    ctx.fillRect(9, 6, 132, 13)
    ctx.fillStyle = W1_PALETTE.cream
    ctx.font = '8px monospace'
    const qLabel = st.questIndex > TOTAL_QUEST_COUNT ? 'BOSS' : `Q ${st.questIndex}/${TOTAL_QUEST_COUNT}`
    ctx.fillText(qLabel, 13, 15)

    for (let i = 1; i <= TOTAL_QUEST_COUNT + 1; i++) {
      const px = 62 + (i - 1) * 11
      const isBossPip = i === TOTAL_QUEST_COUNT + 1
      ctx.fillStyle =
        i < st.questIndex
          ? W1_PALETTE.light_olive
          : i === st.questIndex
            ? isBossPip
              ? W1_PALETTE.orange
              : W1_PALETTE.visor_cyan
            : W1_PALETTE.steel
      ctx.fillRect(px, 9, 8, 7)
    }

    // Status banners
    if (st.phase === 'QUEST_FAILED') {
      ctx.fillStyle = W1_PALETTE.outline
      ctx.fillRect(175, 84, 130, 22)
      ctx.fillStyle = W1_PALETTE.orange
      ctx.fillRect(177, 86, 126, 18)
      ctx.fillStyle = W1_PALETTE.white
      ctx.fillText('QUEST FAILED', 202, 98)
    } else if (st.phase === 'BOSS_INCOMING') {
      ctx.fillStyle = W1_PALETTE.outline
      ctx.fillRect(175, 84, 130, 22)
      ctx.fillStyle = W1_PALETTE.steel_dark
      ctx.fillRect(177, 86, 126, 18)
      ctx.fillStyle = W1_PALETTE.light_orange
      ctx.fillText('BOSS INCOMING', 198, 98)
    }

    // 9. Optional Hitbox Debug Overlay (H)
    if (showHitboxesRef.current) {
      ctx.strokeStyle = W1_PALETTE.visor_cyan
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(0, WALKING_LINE_Y + 0.5)
      ctx.lineTo(STAGE_WIDTH, WALKING_LINE_Y + 0.5)
      ctx.stroke()

      const muzzle = dir.getMuzzleWorldPos()
      const mx = worldToScreenX(muzzle.x, st.cameraX)
      ctx.fillStyle = W1_PALETTE.white
      ctx.fillRect(mx - 1, muzzle.y - 1, 3, 3)

      const hb = dir.getEnemyHurtbox()
      if (hb) {
        ctx.strokeStyle = W1_PALETTE.light_olive
        ctx.strokeRect(worldToScreenX(hb.x, st.cameraX) + 0.5, hb.y + 0.5, hb.width, hb.height)
      }
      const db = dir.getEnemyDeflectBox()
      if (db) {
        ctx.strokeStyle = W1_PALETTE.orange
        ctx.strokeRect(worldToScreenX(db.x, st.cameraX) + 0.5, db.y + 0.5, db.width, db.height)
      }
      for (const b of getActiveBullets(st.pool)) {
        ctx.strokeStyle = W1_PALETTE.cream
        ctx.strokeRect(worldToScreenX(b.x, st.cameraX) + 0.5, roundPos(b.y) + 0.5, b.width, b.height)
      }
    }
  }, [])

  return (
    <section className="space-y-3 py-4">
      <div className="p-3 border border-neon-amber/60 bg-surface-low rounded text-xs font-label text-neon-amber">
        DEMO ONLY — DEMO OUTCOME PROVIDER: replaced by the server battle session on Days 23-25.
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Hearts lives={displayLives} maxLives={MAX_DISPLAY_LIVES} />
        <span className="text-xs font-mono text-text-secondary px-2">
          {questIndex > TOTAL_QUEST_COUNT ? 'BOSS' : `Q${questIndex}/6`} · {phase}
        </span>
        <button
          type="button"
          onClick={() => triggerOutcome(true, 'normal')}
          disabled={phase !== 'ENGAGED'}
          className="px-2 py-1 border border-neon-mint text-xs disabled:opacity-40"
        >
          Answer correct (C)
        </button>
        <button
          type="button"
          onClick={() => triggerOutcome(false, 'normal')}
          disabled={phase !== 'ENGAGED'}
          className="px-2 py-1 border border-neon-coral text-xs disabled:opacity-40"
        >
          Answer wrong (W)
        </button>
        <button
          type="button"
          onClick={() => triggerOutcome(true, 'special')}
          disabled={phase !== 'ENGAGED'}
          className="px-2 py-1 border border-neon-amber text-xs disabled:opacity-40"
        >
          Fire special (S)
        </button>
        <button
          type="button"
          onClick={() => setAutoPlay((v) => !v)}
          className="px-2 py-1 border border-neon-cyan text-xs"
        >
          Auto-play: {autoPlay ? 'ON' : 'OFF'}
        </button>
        <button type="button" onClick={handleReset} className="px-2 py-1 border border-steel text-xs">
          Reset
        </button>
        <button
          type="button"
          onClick={() => setShowHitboxes((v) => !v)}
          className="px-2 py-1 border border-neon-cyan text-xs"
        >
          Show hitboxes (H): {showHitboxes ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          onClick={() => setSlowMotion((v) => !v)}
          className="px-2 py-1 border border-steel text-xs"
        >
          Slow motion 0.25x: {slowMotion ? 'ON' : 'OFF'}
        </button>
      </div>

      <div className="relative w-full h-[62vh] min-h-[300px] border border-surface-high rounded overflow-hidden">
        <GameCanvas onUpdate={onUpdate} onRender={onRender} ariaLabel="Combat Demo Stage" />
      </div>
    </section>
  )
}
