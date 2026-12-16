import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { createAnimPlayer, loadWorldManifest, W1_PALETTE } from '../game/assets/manifestLoader'
import { stepDemoEnemyMotion } from '../game/demo/demoMotion'
import GameCanvas from '../game/engine/GameCanvas'
import { computeGroundedY, GROUND_TILE_PERIOD, roundPos, STAGE_WIDTH, WALKING_LINE_Y } from '../game/engine/scaling'
import { WarpContext } from '../game/transition/warpContextValue'
import Hearts from '../game/ui/Hearts'
import SpecialMeter from '../game/ui/SpecialMeter'
import { drawHealthBar } from '../game/ui/visualHelpers'

/**
 * DEMO ONLY: Dev-only showcase for Day 20 pixel engine, manifest loader,
 * SpecialMeter/Hearts visuals, and code-driven enemy motion.
 * Local counters and demoMotion are NOT game logic and must not be reused.
 */
export default function GameDemo() {
  const warpCtx = useContext(WarpContext)
  const [walkAll, setWalkAll] = useState(false)
  const [groundScroll, setGroundScroll] = useState(false)
  const [meterValue, setMeterValue] = useState(3)
  const [lives, setLives] = useState(3)
  const [showQuestion, setShowQuestion] = useState(false)
  const [warnings, setWarnings] = useState([])
  const [heroAnim, setHeroAnim] = useState('idle')

  const bundleRef = useRef(null)
  const playersRef = useRef({})
  const walkAllRef = useRef(walkAll)
  const groundScrollRef = useRef(groundScroll)
  const reducedMotionRef = useRef(false)
  const demoStateRef = useRef({
    logicTick: 0,
    logicAcc: 0,
    groundOffset: 0,
    stageShakeY: 0,
    projActive: false,
    projX: 96,
    hitActive: false,
    hitX: 240,
    enemies: {
      nan_slime: { x: 240, rawX: 240, yOff: 0, step: 0, forceIdle0: false, shakeTimer: 0, stageShakeY: 0 },
      typo_bug: { x: 315, rawX: 315, yOff: 0, step: 0, forceIdle0: false, shakeTimer: 0, stageShakeY: 0 },
      syntax_golem: { x: 405, rawX: 405, yOff: 0, step: 0, forceIdle0: false, shakeTimer: 0, stageShakeY: 0 },
    },
  })

  useEffect(() => {
    walkAllRef.current = walkAll
  }, [walkAll])

  useEffect(() => {
    groundScrollRef.current = groundScroll
  }, [groundScroll])

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      reducedMotionRef.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    }
    let active = true
    loadWorldManifest('w1').then((bundle) => {
      if (!active) return
      bundleRef.current = bundle
      const fallbackMsgs = [...bundle.getWarnings()]
      const onFallback = (req, res) => {
        const msg = `Animation "${req}" missing -> fell back to "${res}"`
        if (!fallbackMsgs.includes(msg)) fallbackMsgs.push(msg)
      }
      playersRef.current = {
        hero: createAnimPlayer(bundle.getSprite('hero_w1_sergeant'), 'idle', { onFallback }),
        slime: createAnimPlayer(bundle.getSprite('enemy_w1_nan_slime'), 'idle', { onFallback }),
        bug: createAnimPlayer(bundle.getSprite('enemy_w1_typo_bug'), 'idle', { onFallback }),
        golem: createAnimPlayer(bundle.getSprite('boss_w1_syntax_golem'), 'idle', { onFallback }),
        proj: createAnimPlayer(bundle.getSprite('fx_special_byte_proj'), 'idle', { loop: true, onFallback }),
        hit: createAnimPlayer(bundle.getSprite('fx_special_byte_hit'), 'idle', { loop: false, onFallback }),
      }
      setWarnings(fallbackMsgs)
    })
    return () => {
      active = false
    }
  }, [])

  const triggerHeroAnim = (name) => {
    setHeroAnim(name)
    playersRef.current.hero?.setAnimation(name, name === 'idle' || name === 'run')
  }

  const fireSpecialDemo = () => {
    const heroSprite = bundleRef.current?.getSprite('hero_w1_sergeant')
    const hasUltimate = Boolean(heroSprite?.animations?.ultimate)
    const animName = hasUltimate ? 'ultimate' : 'attack'
    setHeroAnim(animName)
    playersRef.current.hero?.setAnimation(animName, false)
    demoStateRef.current.projActive = true
    demoStateRef.current.projX = 96
    demoStateRef.current.hitActive = false
    setShowQuestion(true)
  }

  const onUpdate = useCallback((dt) => {
    const p = playersRef.current
    if (!p.hero) return
    p.hero.step(dt)
    p.slime.step(dt)
    p.bug.step(dt)
    p.golem.step(dt)
    p.proj.step(dt)
    if (demoStateRef.current.hitActive) {
      p.hit.step(dt)
      if (p.hit.finished) demoStateRef.current.hitActive = false
    }
    if (p.hero.finished) {
      p.hero.setAnimation('idle', true)
    }

    const st = demoStateRef.current
    if (st.projActive) {
      st.projX += 5
      if (st.projX >= 232) {
        st.projActive = false
        st.hitActive = true
        p.hit.reset()
      }
    }

    st.logicAcc += dt
    while (st.logicAcc >= 0.1) {
      st.logicAcc -= 0.1
      st.logicTick += 1
      if (groundScrollRef.current) {
        st.groundOffset = (st.groundOffset + 3) % GROUND_TILE_PERIOD
      }
      if (walkAllRef.current) {
        const bundle = bundleRef.current
        st.enemies.nan_slime = stepDemoEnemyMotion('nan_slime', st.enemies.nan_slime, {
          reducedMotion: reducedMotionRef.current,
          spriteWidth: bundle?.getSprite('enemy_w1_nan_slime')?.frameWidth || 48,
        })
        st.enemies.typo_bug = stepDemoEnemyMotion('typo_bug', st.enemies.typo_bug, {
          reducedMotion: reducedMotionRef.current,
          spriteWidth: bundle?.getSprite('enemy_w1_typo_bug')?.frameWidth || 48,
        })
        st.enemies.syntax_golem = stepDemoEnemyMotion('syntax_golem', st.enemies.syntax_golem, {
          reducedMotion: reducedMotionRef.current,
          spriteWidth: bundle?.getSprite('boss_w1_syntax_golem')?.frameWidth || 112,
        })
        st.stageShakeY = st.enemies.syntax_golem.stageShakeY
      } else {
        st.stageShakeY = 0
      }
    }
  }, [])

  const onRender = useCallback((ctx) => {
    const bundle = bundleRef.current
    const p = playersRef.current
    if (!bundle || !p.hero) return

    const st = demoStateRef.current
    const shakeY = st.stageShakeY || 0

    for (const bgName of ['bg_w1_far', 'bg_w1_mid', 'bg_w1_near']) {
      const tex = bundle.getTexture(bgName)
      if (tex?.image) ctx.drawImage(tex.image, 0, shakeY)
    }

    const groundTex = bundle.getTexture('bg_w1_ground')
    if (groundTex?.image) {
      const gx = roundPos(st.groundOffset)
      ctx.drawImage(groundTex.image, -gx, WALKING_LINE_Y + shakeY)
      if (gx > 0) {
        ctx.drawImage(groundTex.image, 0, 0, GROUND_TILE_PERIOD, 70, STAGE_WIDTH - gx, WALKING_LINE_Y + shakeY, GROUND_TILE_PERIOD, 70)
      }
    } else {
      ctx.fillStyle = W1_PALETTE.olive
      ctx.fillRect(0, WALKING_LINE_Y + shakeY, STAGE_WIDTH, 70)
    }

    const drawActor = (spriteKey, player, x, yOff = 0, force0 = false) => {
      const sp = bundle.getSprite(spriteKey)
      if (!sp?.image) return
      const fIdx = force0 ? 0 : player.frameIndex
      const dx = roundPos(x - sp.pivot.x)
      const dy = computeGroundedY(sp.pivot.y, WALKING_LINE_Y) + roundPos(yOff) + shakeY
      ctx.drawImage(
        sp.image,
        fIdx * sp.frameWidth,
        0,
        sp.frameWidth,
        sp.frameHeight,
        dx,
        dy,
        sp.frameWidth,
        sp.frameHeight
      )
    }

    drawActor('hero_w1_sergeant', p.hero, 72)
    drawActor('enemy_w1_nan_slime', p.slime, st.enemies.nan_slime.x, st.enemies.nan_slime.yOff, st.enemies.nan_slime.forceIdle0)
    drawActor('enemy_w1_typo_bug', p.bug, st.enemies.typo_bug.x, st.enemies.typo_bug.yOff)
    drawActor('boss_w1_syntax_golem', p.golem, st.enemies.syntax_golem.x, st.enemies.syntax_golem.yOff)

    if (st.projActive) {
      const projSp = bundle.getSprite('fx_special_byte_proj')
      if (projSp?.image) {
        ctx.drawImage(
          projSp.image,
          p.proj.frameIndex * projSp.frameWidth,
          0,
          projSp.frameWidth,
          projSp.frameHeight,
          roundPos(st.projX),
          164,
          projSp.frameWidth,
          projSp.frameHeight
        )
      }
    }
    if (st.hitActive) {
      const hitSp = bundle.getSprite('fx_special_byte_hit')
      if (hitSp?.image) {
        ctx.drawImage(
          hitSp.image,
          p.hit.frameIndex * hitSp.frameWidth,
          0,
          hitSp.frameWidth,
          hitSp.frameHeight,
          roundPos(st.hitX - hitSp.pivot.x),
          roundPos(172 - hitSp.pivot.y),
          hitSp.frameWidth,
          hitSp.frameHeight
        )
      }
    }

    // Runtime code-drawn health bars in top safe bar (y 0..24)
    drawHealthBar(ctx, 12, 8, 96, 8, 80, 100)
    drawHealthBar(ctx, 372, 8, 96, 8, 65, 100, W1_PALETTE.orange)

    // Special button on ground band safe zone
    const btnSp = bundle.getSprite('ui_special_button')
    if (btnSp?.image) {
      ctx.drawImage(btnSp.image, btnSp.frameWidth, 0, btnSp.frameWidth, btnSp.frameHeight, 12, 232, btnSp.frameWidth, btnSp.frameHeight)
    }
  }, [])

  return (
    <section className="space-y-4 py-4">
      <div className="p-3 border border-neon-amber/60 bg-surface-low rounded text-xs font-label text-neon-amber">
        DEMO ONLY — Local counters and enemy movement helper are for Day 20 visual inspection only and are NOT game logic.
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <SpecialMeter value={meterValue} max={5} />
        <Hearts lives={lives} maxLives={3} />
        <button type="button" onClick={() => setMeterValue((v) => Math.min(5, v + 1))} className="px-2 py-1 border border-neon-cyan text-xs">
          +Meter
        </button>
        <button type="button" onClick={() => setMeterValue(0)} className="px-2 py-1 border border-steel text-xs">
          Reset Meter
        </button>
        <button type="button" onClick={() => setLives((v) => (v > 0 ? v - 1 : 3))} className="px-2 py-1 border border-neon-coral text-xs">
          Cycle Lives
        </button>
        <button type="button" onClick={() => setWalkAll((w) => !w)} className="px-2 py-1 border border-neon-mint text-xs">
          Walk all: {walkAll ? 'ON' : 'OFF'}
        </button>
        <button type="button" onClick={() => setGroundScroll((g) => !g)} className="px-2 py-1 border border-neon-mint text-xs">
          Ground scroll: {groundScroll ? 'ON' : 'OFF'}
        </button>
        <button type="button" onClick={() => triggerHeroAnim(heroAnim === 'idle' ? 'run' : 'idle')} className="px-2 py-1 border border-neon-cyan text-xs">
          Hero: {heroAnim}
        </button>
        <button type="button" onClick={fireSpecialDemo} className="px-2 py-1 border border-neon-amber text-xs">
          Fire Special
        </button>
        <button type="button" onClick={() => warpCtx?.previewWarp?.('w1')} className="px-2 py-1 border border-neon-cyan text-xs">
          Replay warp
        </button>
        <button type="button" onClick={() => warpCtx?.previewWarp?.('w1', { reducedMotion: true })} className="px-2 py-1 border border-neon-cyan text-xs">
          Replay warp (reduced motion)
        </button>
        <button type="button" onClick={() => warpCtx?.previewWarp?.('w1', { variant: 'boss' })} className="px-2 py-1 border border-neon-cyan text-xs">
          Replay boss warp
        </button>
      </div>

      <div className="relative w-full h-[60vh] min-h-[300px] border border-surface-high rounded overflow-hidden">
        <GameCanvas onUpdate={onUpdate} onRender={onRender} ariaLabel="World 1 Demo Stage" />
        {showQuestion && (
          <div className="absolute inset-x-0 bottom-4 mx-auto max-w-md p-3 bg-[#3A4048] border-2 border-[#5FD3E8] text-[#EFE6C0] text-xs font-label">
            <div className="flex justify-between items-center mb-1">
              <span>SPECIAL QUESTION (DEMO PANEL)</span>
              <button type="button" onClick={() => setShowQuestion(false)} className="underline">Close</button>
            </div>
            <p>Which keyword declares a block-scoped constant in JavaScript?</p>
          </div>
        )}
      </div>

      {warnings.length > 0 && (
        <div className="p-2 border border-surface-high bg-surface-low text-xs font-mono text-text-secondary">
          <div className="font-bold text-neon-cyan mb-1">Dev Manifest Overlay</div>
          {warnings.map((w, i) => (
            <div key={i}>{w}</div>
          ))}
        </div>
      )}
    </section>
  )
}
