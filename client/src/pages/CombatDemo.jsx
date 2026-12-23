import { useCallback, useEffect, useRef, useState } from 'react'
import { W1_PALETTE } from '../game/assets/manifestLoader'
import {
  MAX_DISPLAY_LIVES,
  SPECIAL_STYLE,
  TOTAL_QUEST_COUNT,
} from '../game/combat/combatConfig'
import { createDemoOutcomeProvider } from '../game/combat/outcomeProvider'
import { getActiveBullets } from '../game/combat/projectiles'
import { worldToScreenX } from '../game/combat/worldScroll'
import WaveBattleStage from '../game/battle/WaveBattleStage'
import { drawNineSlicePanel } from '../game/battle/canvasDraw'
import {
  computeIntegerScale,
  roundPos,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  WALKING_LINE_Y,
} from '../game/engine/scaling'
import Hearts from '../game/ui/Hearts'
import SpecialMeter from '../game/ui/SpecialMeter'

const QUESTION_BOX = { x: 60, y: 42, w: 360, h: 132 }
const OPTION_BOXES = [
  { x: 74, y: 84, w: 332, h: 22 },
  { x: 74, y: 110, w: 332, h: 22 },
  { x: 74, y: 136, w: 332, h: 22 },
]

/**
 * DEMO ONLY: Dev-only showcase for Day 20B combat hit detection & scrolling quest flow.
 * DEMO OUTCOME PROVIDER: replaced by the server battle session on Days 23-25.
 */
export default function CombatDemo() {
  const [questIndex, setQuestIndex] = useState(1)
  const [phase, setPhase] = useState('APPROACH')
  const [displayLives, setDisplayLives] = useState(MAX_DISPLAY_LIVES)
  const [specialMeter, setSpecialMeter] = useState(0)
  const [showHitboxes, setShowHitboxes] = useState(false)
  const [slowMotion, setSlowMotion] = useState(false)
  const [autoPlay, setAutoPlay] = useState(false)
  const [specialStyle, setSpecialStyle] = useState(SPECIAL_STYLE)
  const [resetNonce, setResetNonce] = useState(0)

  const directorRef = useRef(null)
  const outcomeProviderRef = useRef(createDemoOutcomeProvider())
  const specialQuestionRef = useRef(null)
  const stageBoxRef = useRef(null)
  const showHitboxesRef = useRef(showHitboxes)
  const autoPlayRef = useRef(autoPlay)
  const outcomeArmedQuestRef = useRef(null)

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    showHitboxesRef.current = showHitboxes
  }, [showHitboxes])

  useEffect(() => {
    autoPlayRef.current = autoPlay
  }, [autoPlay])

  useEffect(() => {
    const provider = outcomeProviderRef.current
    return () => {
      provider.clear()
    }
  }, [])

  const triggerOutcome = useCallback((correct) => {
    const dir = directorRef.current
    if (!dir || dir.state.phase !== 'ENGAGED') return
    outcomeProviderRef.current.resolveDemoOutcome(dir.state.questIndex, correct)
  }, [])

  const triggerSpecial = useCallback(() => {
    const dir = directorRef.current
    if (!dir || dir.state.phase !== 'ENGAGED' || dir.state.specialMeter < 5) return
    if (dir.enterSpecialQuestion()) {
      specialQuestionRef.current = outcomeProviderRef.current.getSpecialQuestion(dir.state.questIndex)
      setPhase('SPECIAL_QUESTION')
    }
  }, [])

  const answerSpecialQuestion = useCallback((choiceIndex) => {
    const dir = directorRef.current
    if (!dir || dir.state.phase !== 'SPECIAL_QUESTION') return
    outcomeProviderRef.current.requestSpecialOutcome(dir.state.questIndex, choiceIndex).then((res) => {
      specialQuestionRef.current = null
      dir.submitSpecialOutcome(res)
      setSpecialMeter(res.specialMeter)
    })
  }, [])

  const handleDebugFillMeter = useCallback(() => {
    const dir = directorRef.current
    const val = outcomeProviderRef.current.debugFillMeter()
    setSpecialMeter(val)
    if (dir) dir.setSpecialMeter(val)
  }, [])

  const handleToggleSpecialStyle = useCallback(() => {
    setSpecialStyle((prev) => {
      const next = prev === 'beam' ? 'barrage' : 'beam'
      directorRef.current?.setSpecialStyle(next)
      return next
    })
  }, [])

  const handleReset = useCallback(() => {
    outcomeProviderRef.current.clear()
    specialQuestionRef.current = null
    outcomeArmedQuestRef.current = null
    setQuestIndex(1)
    setPhase('APPROACH')
    setDisplayLives(MAX_DISPLAY_LIVES)
    setSpecialMeter(0)
    setResetNonce((n) => n + 1)
  }, [])

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return
      const key = e.key.toLowerCase()
      if (key === 'c') triggerOutcome(true)
      else if (key === 'w') triggerOutcome(false)
      else if (key === 's') triggerSpecial()
      else if (key === '1') answerSpecialQuestion(0)
      else if (key === '2') answerSpecialQuestion(1)
      else if (key === '3') answerSpecialQuestion(2)
      else if (key === 'h') setShowHitboxes((v) => !v)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [triggerOutcome, triggerSpecial, answerSpecialQuestion])

  const handleDirectorReady = useCallback(({ director }) => {
    directorRef.current = director
    outcomeProviderRef.current.clear()
    specialQuestionRef.current = null
    outcomeArmedQuestRef.current = null
  }, [])

  const handleFrameTick = useCallback(
    ({ dir }) => {
      const st = dir.state
      // Arm DEMO OUTCOME PROVIDER once per ENGAGED turn
      if (st.phase === 'ENGAGED' && outcomeArmedQuestRef.current !== st.questIndex) {
        const armedQuest = st.questIndex
        outcomeArmedQuestRef.current = armedQuest
        outcomeProviderRef.current.requestAttackOutcome(armedQuest).then((res) => {
          outcomeArmedQuestRef.current = null
          dir.submitOutcome(res)
          setSpecialMeter(res.specialMeter)
        })
        if (autoPlayRef.current) {
          triggerOutcome(true)
        }
      } else if (st.phase === 'ENGAGED' && autoPlayRef.current && outcomeArmedQuestRef.current === st.questIndex) {
        triggerOutcome(true)
      }
    },
    [triggerOutcome]
  )

  const handleStateChange = useCallback((st) => {
    setQuestIndex(Math.min(TOTAL_QUEST_COUNT + 1, st.questIndex))
    setPhase(st.phase)
    setDisplayLives(st.displayLives)
    setSpecialMeter(st.specialMeter)
  }, [])

  const renderOverlay = useCallback((ctx, { dir, state: st, bundle, players }) => {
    // Special question 9-slice overlay on canvas
    if (st.phase === 'SPECIAL_QUESTION' && specialQuestionRef.current) {
      const q = specialQuestionRef.current
      const panelSp = bundle.getSprite('ui_question_panel')
      drawNineSlicePanel(ctx, panelSp, QUESTION_BOX.x, QUESTION_BOX.y, QUESTION_BOX.w, QUESTION_BOX.h, 8)
      ctx.fillStyle = W1_PALETTE.cream
      ctx.font = '8px monospace'
      ctx.fillText('SPECIAL QUESTION (Press 1-3 or Click)', QUESTION_BOX.x + 14, QUESTION_BOX.y + 18)
      ctx.fillStyle = W1_PALETTE.white
      ctx.fillText(q.prompt.slice(0, 56), QUESTION_BOX.x + 14, QUESTION_BOX.y + 33)

      for (let i = 0; i < Math.min(3, q.options.length); i++) {
        const box = OPTION_BOXES[i]
        ctx.fillStyle = W1_PALETTE.outline
        ctx.fillRect(box.x, box.y, box.w, box.h)
        ctx.fillStyle = W1_PALETTE.steel_dark
        ctx.fillRect(box.x + 1, box.y + 1, box.w - 2, box.h - 2)
        ctx.fillStyle = W1_PALETTE.cream
        ctx.fillText(`${i + 1}. ${q.options[i]}`, box.x + 8, box.y + 14)
      }
    }

    // Optional Hitbox Debug Overlay (H)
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

      const heroHb = dir.getHeroHurtbox()
      if (heroHb) {
        ctx.strokeStyle = W1_PALETTE.visor_cyan
        ctx.strokeRect(worldToScreenX(heroHb.x, st.cameraX) + 0.5, heroHb.y + 0.5, heroHb.width, heroHb.height)
      }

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

      ctx.fillStyle = W1_PALETTE.white
      ctx.font = '8px monospace'
      ctx.fillText(
        `hero anim: ${players.hero.animName} f${players.hero.localFrame + 1}/${players.hero.animCount} state: ${st.phase}`,
        8,
        32
      )
      ctx.fillText(`special style: ${st.specialStyle}`, 8, 42)
      ctx.fillText(
        `retaliate: spawn ${st.retaliateSpawnMs ?? 'none'} contact ${st.retaliateContactMs ?? 'none'} fallback ${st.retaliateFallbackUsed ? 'yes' : 'no'}`,
        8,
        52
      )
      if (st.heroHurtMissingWarning) {
        ctx.fillStyle = W1_PALETTE.light_orange
        ctx.fillText('warn: hero sidecar missing hurt anim (using idle+flash)', 8, 62)
      }
    }
  }, [])

  const handleStageClick = useCallback(
    (e) => {
      const dir = directorRef.current
      if (!dir || dir.state.phase !== 'SPECIAL_QUESTION' || !stageBoxRef.current) return
      const rect = stageBoxRef.current.getBoundingClientRect()
      const scaleLayout = computeIntegerScale(rect.width, rect.height, STAGE_WIDTH, STAGE_HEIGHT)
      const sx = (e.clientX - rect.left - scaleLayout.offsetX) / scaleLayout.scale
      const sy = (e.clientY - rect.top - scaleLayout.offsetY) / scaleLayout.scale
      for (let i = 0; i < OPTION_BOXES.length; i++) {
        const b = OPTION_BOXES[i]
        if (sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h) {
          answerSpecialQuestion(i)
          break
        }
      }
    },
    [answerSpecialQuestion]
  )

  const canUseSpecial = specialMeter >= 5 && phase === 'ENGAGED'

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
          onClick={() => triggerOutcome(true)}
          disabled={phase !== 'ENGAGED'}
          className="px-2 py-1 border border-neon-mint text-xs disabled:opacity-40"
        >
          Answer correct (C)
        </button>
        <button
          type="button"
          onClick={() => triggerOutcome(false)}
          disabled={phase !== 'ENGAGED'}
          className="px-2 py-1 border border-neon-coral text-xs disabled:opacity-40"
        >
          Answer wrong (W)
        </button>
        <button
          type="button"
          onClick={triggerSpecial}
          disabled={!canUseSpecial}
          className="px-2 py-1 border border-neon-amber text-xs disabled:opacity-40"
        >
          SPECIAL (S)
        </button>
        <button
          type="button"
          onClick={handleDebugFillMeter}
          className="px-2 py-1 border border-neon-amber/60 text-xs"
        >
          Debug: fill meter
        </button>
        <button
          type="button"
          onClick={handleToggleSpecialStyle}
          className="px-2 py-1 border border-neon-cyan/60 text-xs"
        >
          Toggle special style ({specialStyle})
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

      <div
        ref={stageBoxRef}
        onClick={handleStageClick}
        className="relative w-full h-[62vh] min-h-[300px] border border-surface-high rounded overflow-hidden"
      >
        <WaveBattleStage
          totalQuests={TOTAL_QUEST_COUNT}
          initialQuestIndex={1}
          includeBossAtEnd
          autoRestartOnFail
          pauseOnBossIncoming
          outcomeProvider={outcomeProviderRef.current}
          reducedMotion={reducedMotion}
          timeScale={slowMotion ? 0.25 : 1}
          resetNonce={resetNonce}
          onDirectorReady={handleDirectorReady}
          onFrameTick={handleFrameTick}
          onStateChange={handleStateChange}
          renderOverlay={renderOverlay}
          ariaLabel="Combat Demo Stage"
        />
        <div className="absolute top-1 right-2 flex items-center gap-1.5 pointer-events-none">
          <span className="px-1 py-0.5 bg-black/80 border border-neon-amber/60 text-[9px] font-mono text-neon-amber">
            DEMO
          </span>
          <SpecialMeter value={specialMeter} max={5} />
        </div>
      </div>
    </section>
  )
}
