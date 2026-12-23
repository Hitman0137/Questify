import { Component, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import BattleScene, { BattleSceneErrorBoundary } from '../game/battle/BattleScene'
import {
  computeEnemyHpFromBattle,
  computeWaveProgress,
  createServerOutcomeProvider,
  getQuestionDisplayState,
  mapServerResponseToSceneEvents,
  shouldEmitSyncOnMount,
} from '../game/battle/serverBattleAdapter'
import { useWarpNavigate } from '../game/transition/useWarpNavigate'
import { runCode } from '../game/sandbox/sandboxRunner'
import { AuthContext } from '../context/authContextValue'
import {
  getPlayMission,
  postBattleAnswer,
  postBattleAttack,
  postBossAnswer,
  postBossCombo,
  startBattleSession,
  startBossSession,
} from '../services/missionService'
import { getWorlds } from '../services/worldService'
import { parseAuthError } from '../utils/authError'
import {
  applyBattleAttackFailure,
  applyBattleAttackResponse,
  applyBattleStartResponse,
  createInitialBattleState,
  isBattleCleared,
  isBattleFinished,
  shouldSyncBattleMode,
} from '../utils/battleSessionUtils'
import {
  applyBossError,
  applyBossSessionResponse,
  canSubmitBossAnswer,
  createInitialBossState,
  shouldUseBossMode,
} from '../utils/bossSessionUtils'
import {
  applyMcBattleError,
  applyMcBattleResponse,
  canSubmitMcAnswer,
  createInitialMcState,
  isMcPlayMode,
} from '../utils/mcBattleUtils'
import { formatRewardPanel } from '../utils/rewardPanelUtils'
import { classifyMissionError, resolveNextQuestChoice } from '../utils/missionUtils'
import {
  formatTestCaseSummary,
  insertSpacesAtSelection,
  parseBlankTemplate,
} from '../utils/questPlayUtils'

class PlayQuestErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) {
      return (
        <section
          role="alert"
          className="arcade-card p-gutter-xl text-center space-y-gutter-md max-w-xl mx-auto"
        >
          <p className="font-label text-xs uppercase tracking-widest text-error">
            Quest Error
          </p>
          <h1 className="font-headline text-2xl text-text-primary">
            Something went wrong in the battle view
          </h1>
          <p className="font-body text-sm text-text-secondary">
            Click Retry to reload this quest safely.
          </p>
          <div>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false })
                this.props.onRetry?.()
              }}
              className="arcade-btn bg-primary text-on-primary text-xs uppercase px-5 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
            >
              Retry
            </button>
          </div>
        </section>
      )
    }
    return this.props.children
  }
}

export default function PlayQuest(props) {
  const [boundaryKey, setBoundaryKey] = useState(0)
  return (
    <PlayQuestErrorBoundary onRetry={() => setBoundaryKey((k) => k + 1)}>
      <PlayQuestInner key={boundaryKey} {...props} />
    </PlayQuestErrorBoundary>
  )
}

function PlayQuestInner({ onAttackResult } = {}) {
  const { id } = useParams()
  const navigate = useNavigate()
  const warpNavigate = useWarpNavigate()
  const auth = useContext(AuthContext)
  const [status, setStatus] = useState('loading')
  const [errorKind, setErrorKind] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [reloadCount, setReloadCount] = useState(0)

  const [playData, setPlayData] = useState(null)

  const [codeValue, setCodeValue] = useState('')
  const textareaRef = useRef(null)
  const [sandboxRunning, setSandboxRunning] = useState(false)
  const [sandboxResult, setSandboxResult] = useState(null)
  const [battleState, setBattleState] = useState(() => createInitialBattleState())
  const [mcState, setMcState] = useState(() => createInitialMcState())
  const [mcChoice, setMcChoice] = useState(null)
  const [mcBlankAnswers, setMcBlankAnswers] = useState([])
  const [mcCodeValue, setMcCodeValue] = useState('')
  const [mcSandboxRunning, setMcSandboxRunning] = useState(false)
  const [mcSandboxResult, setMcSandboxResult] = useState(null)
  const [mcSubmitting, setMcSubmitting] = useState(false)
  const [bossState, setBossState] = useState(() => createInitialBossState())
  const [bossChoice, setBossChoice] = useState(null)
  const [bossSubmitting, setBossSubmitting] = useState(false)
  const [battleAnimating, setBattleAnimating] = useState(false)
  const [animatingAdvance, setAnimatingAdvance] = useState(false)
  const [pendingMcQuestion, setPendingMcQuestion] = useState(null)
  const [pendingBossQuestion, setPendingBossQuestion] = useState(null)
  const [streak, setStreak] = useState(0)
  const [battleEvent, setBattleEvent] = useState(null)
  const battleEventSeqRef = useRef(0)
  const syncedQuestRef = useRef(null)

  const [nextQuestState, setNextQuestState] = useState({
    loading: false,
    navigating: false,
    choice: null,
  })

  const mission = playData?.mission || {}
  const isBossMission = shouldUseBossMode(mission)
  const isMcMode = isMcPlayMode(playData)
  const activeBattle = isBossMission ? bossState : isMcMode ? mcState : battleState
  const battleFinished = isBattleFinished(activeBattle)
  const battleCleared = isBattleCleared(activeBattle)
  const enemyHpInfo = computeEnemyHpFromBattle({
    mode: isMcMode ? 'mc' : 'code',
    battleState: activeBattle,
    isBoss: isBossMission,
  })
  const waveInfo = computeWaveProgress({
    mode: isMcMode ? 'mc' : 'code',
    battleState: activeBattle,
    isBoss: isBossMission,
  })
  const mcControlsLocked = battleFinished || battleAnimating || animatingAdvance || mcSubmitting || mcSandboxRunning
  const bossControlsLocked = battleFinished || battleAnimating || animatingAdvance || bossSubmitting
  const codeControlsLocked = battleFinished || battleAnimating || sandboxRunning
  const displayedMcQuestion = getQuestionDisplayState({
    currentQuestion: mcState.question,
    pendingQuestion: pendingMcQuestion,
    animatingAdvance,
  })
  const displayedBossQuestion = getQuestionDisplayState({
    currentQuestion: bossState.question,
    pendingQuestion: pendingBossQuestion,
    animatingAdvance,
  })

  const serverOutcomes = useMemo(
    () =>
      createServerOutcomeProvider({
        mode: isMcMode ? 'mc' : 'code',
        isBoss: isBossMission,
        getState: () => activeBattle,
        requestOutcome: async (payload) => {
          if (isBossMission) {
            return postBossAnswer(id, payload)
          }
          if (isMcMode) {
            return postBattleAnswer(id, payload)
          }
          return postBattleAttack(id, payload)
        },
      }),
    [activeBattle, id, isBossMission, isMcMode]
  )

  const handleRetry = useCallback(() => {
    setReloadCount((c) => c + 1)
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadPlay() {
      setStatus('loading')
      setErrorKind(null)
      setErrorMessage('')
      setPlayData(null)
      setSandboxRunning(false)
      setSandboxResult(null)
      setBattleState(createInitialBattleState())
      setMcState(createInitialMcState())
      setMcChoice(null)
      setMcBlankAnswers([])
      setMcCodeValue('')
      setMcSandboxRunning(false)
      setMcSandboxResult(null)
      setMcSubmitting(false)
      setBossState(createInitialBossState())
      setBossChoice(null)
      setBossSubmitting(false)
      setBattleAnimating(false)
      setAnimatingAdvance(false)
      setPendingMcQuestion(null)
      setPendingBossQuestion(null)
      setStreak(0)
      setBattleEvent(null)
      syncedQuestRef.current = null
      setNextQuestState({ loading: false, navigating: false, choice: null })

      try {
        const data = await getPlayMission(id)
        if (cancelled) return

        setPlayData(data)
        setCodeValue(data?.exercise?.starterCode || '')
        setStatus('ready')
      } catch (err) {
        if (cancelled) return
        const { kind } = classifyMissionError(err)
        setErrorKind(kind)
        if (kind === 'network' || kind === 'unknown') {
          const parsed = parseAuthError(err)
          setErrorMessage(parsed.banner || 'Unable to load this quest. Please try again.')
        }
        setStatus('error')
      }
    }

    loadPlay()
    return () => {
      cancelled = true
    }
  }, [id, reloadCount])

  const tests = useMemo(
    () => (Array.isArray(playData?.exercise?.tests) ? playData.exercise.tests : []),
    [playData]
  )

  const handleCodeKeyDown = (e) => {
    if (e.key !== 'Tab') return
    e.preventDefault()
    const el = e.currentTarget
    const updated = insertSpacesAtSelection(
      codeValue,
      el.selectionStart,
      el.selectionEnd,
      '  '
    )
    setCodeValue(updated.value)
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.selectionStart = updated.selectionStart
        textareaRef.current.selectionEnd = updated.selectionEnd
      }
    })
  }

  useEffect(() => {
    if (status !== 'ready') return
    if (!shouldEmitSyncOnMount(syncedQuestRef.current, id)) return
    syncedQuestRef.current = id
    let cancelled = false
    const isBossMission = shouldUseBossMode(playData?.mission)
    const mcMode = isMcPlayMode(playData)

    async function syncStart() {
      try {
        if (isBossMission) {
          const data = await startBossSession(id)
          if (!cancelled) {
            const nextBoss = applyBossSessionResponse(createInitialBossState(), data)
            setBossState(nextBoss)
            setBossChoice(null)
            battleEventSeqRef.current += 1
            setBattleEvent({
              id: battleEventSeqRef.current,
              events: [
                {
                  type: 'SYNC',
                  lives: nextBoss.lives,
                  waveIndex: 1,
                  totalWaves: 1,
                  enemyHp: nextBoss.bossHp,
                  cleared: isBattleCleared(nextBoss),
                  defeated: nextBoss.defeated,
                },
              ],
            })
          }
        } else if (mcMode) {
          const data = await startBattleSession(id)
          if (!cancelled) {
            const nextMc = applyMcBattleResponse(createInitialMcState(), data)
            setMcState(nextMc)
            setMcChoice(null)
            setMcBlankAnswers(
              nextMc.question?.type === 'blanks'
                ? Array.from({ length: nextMc.question.blankCount || 0 }, () => '')
                : []
            )
            setMcCodeValue(nextMc.question?.type === 'code' ? (nextMc.question.starterCode || '') : '')
            setMcSandboxResult(null)
            const wave = computeWaveProgress({ mode: 'mc', battleState: nextMc, isBoss: false })
            battleEventSeqRef.current += 1
            setBattleEvent({
              id: battleEventSeqRef.current,
              events: [
                {
                  type: 'SYNC',
                  lives: nextMc.lives,
                  waveIndex: wave.currentEnemyIndex,
                  totalWaves: wave.totalEnemies,
                  cleared: isBattleCleared(nextMc),
                  defeated: nextMc.defeated,
                },
              ],
            })
          }
        } else {
          const data = await startBattleSession(id)
          if (!cancelled) {
            const nextBattle = applyBattleStartResponse(createInitialBattleState(), data)
            setBattleState(nextBattle)
            battleEventSeqRef.current += 1
            setBattleEvent({
              id: battleEventSeqRef.current,
              events: [
                {
                  type: 'SYNC',
                  lives: nextBattle.lives,
                  waveIndex: 1,
                  totalWaves: 1,
                  cleared: isBattleCleared(nextBattle),
                  defeated: nextBattle.defeated,
                },
              ],
            })
          }
        }
      } catch {
        // Battle start failure never blocks step 3
      }
    }

    syncStart()
    return () => {
      cancelled = true
    }
  }, [id, status, playData])

  const refreshProgress = auth?.refreshProgress

  useEffect(() => {
    if (status !== 'ready' || !battleCleared) return undefined
    let cancelled = false

    async function loadNextQuestChoice() {
      setNextQuestState((prev) => ({ ...prev, loading: true }))
      try {
        if (typeof refreshProgress === 'function') {
          await refreshProgress()
        }
        const worldsData = await getWorlds()
        if (cancelled) return
        const choice = resolveNextQuestChoice(worldsData?.worlds, id)
        setNextQuestState({ loading: false, navigating: false, choice })
      } catch {
        if (cancelled) return
        setNextQuestState((prev) => ({ ...prev, loading: false }))
      }
    }

    loadNextQuestChoice()
    return () => {
      cancelled = true
    }
  }, [battleCleared, id, refreshProgress, status])

  const handleNextQuest = async () => {
    if (nextQuestState.navigating) return
    setNextQuestState((prev) => ({ ...prev, navigating: true }))
    try {
      if (typeof auth?.refreshProgress === 'function') {
        await auth.refreshProgress()
      }
      const worldsData = await getWorlds()
      const choice = resolveNextQuestChoice(worldsData?.worlds, id)
      setNextQuestState({ loading: false, navigating: false, choice })
      if (choice.kind === 'next' && choice.target) {
        warpNavigate(choice.target, {
          world: `w${choice.worldOrder}`,
          variant: choice.mission?.isBoss ? 'boss' : 'default',
        })
        return
      }
    } catch {
      // Fallback to World Map on network error
    }
    setNextQuestState((prev) => ({ ...prev, navigating: false }))
    navigate('/learning-path')
  }

  const handleReplay = () => {
    setReloadCount((c) => c + 1)
  }

  const handleTryAgain = async () => {
    const isBossMission = shouldUseBossMode(playData?.mission)
    const mcMode = isMcPlayMode(playData)
    try {
      if (isBossMission) {
        const data = await startBossSession(id)
        setBossState((prev) => applyBossSessionResponse(prev, data))
        setBossChoice(null)
      } else if (mcMode) {
        const data = await startBattleSession(id)
        const nextMc = applyMcBattleResponse(createInitialMcState(), data)
        setMcState(nextMc)
        setMcChoice(null)
        setMcBlankAnswers(
          nextMc.question?.type === 'blanks'
            ? Array.from({ length: nextMc.question.blankCount || 0 }, () => '')
            : []
        )
        setMcCodeValue(nextMc.question?.type === 'code' ? (nextMc.question.starterCode || '') : '')
        setMcSandboxResult(null)
      } else {
        const data = await startBattleSession(id)
        setBattleState((prev) => applyBattleStartResponse(prev, data))
      }
      setSandboxResult(null)
      setStreak(0)
      setBattleAnimating(false)
      setAnimatingAdvance(false)
      setPendingMcQuestion(null)
      setPendingBossQuestion(null)
      setNextQuestState({ loading: false, navigating: false, choice: null })
      battleEventSeqRef.current += 1
      setBattleEvent({
        id: battleEventSeqRef.current,
        events: [{ type: 'RESET', lives: 3, maxLives: 3, waveIndex: 1 }],
      })
    } catch {
      if (isBossMission) {
        setBossState((prev) =>
          applyBossError(prev, 'Unable to restart boss battle right now.')
        )
      } else if (mcMode) {
        setMcState((prev) =>
          applyMcBattleError(prev, 'Unable to restart battle right now.')
        )
      } else {
        setBattleState((prev) =>
          applyBattleAttackFailure(prev, 'Unable to restart battle session right now.')
        )
      }
    }
  }

  const handleSelectMcChoice = (idx) => {
    if (mcControlsLocked) return
    setMcChoice(idx)
  }

  const handleBattleAnimationFinished = useCallback(() => {
    setAnimatingAdvance(false)
    setPendingMcQuestion((pending) => {
      if (pending !== null) {
        setMcState((prev) => ({ ...prev, question: pending }))
        setMcBlankAnswers(
          pending?.type === 'blanks'
            ? Array.from({ length: pending.blankCount || 0 }, () => '')
            : []
        )
        setMcCodeValue(pending?.type === 'code' ? (pending.starterCode || '') : '')
        setMcSandboxResult(null)
      }
      return null
    })
    setPendingBossQuestion((pending) => {
      if (pending !== null) {
        setBossState((prev) => ({ ...prev, question: pending }))
      }
      return null
    })
  }, [])

  const applyMcServerOutcome = (data) => {
    const nextMc = applyMcBattleResponse(mcState, data)
    const isAdvancing =
      data?.correct === true && nextMc.status !== 'cleared' && !data?.alreadyFinal
    if (isAdvancing) {
      setAnimatingAdvance(true)
      setPendingMcQuestion(nextMc.question)
      setMcState({ ...nextMc, question: mcState.question })
    } else {
      setMcState(nextMc)
      if (!data?.correct && nextMc.question?.type === 'code') {
        setMcSandboxResult((prev) => prev)
      }
    }
    setMcChoice(null)
    const useSpecial = data?.correct === true && !data?.alreadyFinal && streak >= 5
    if (!data?.alreadyFinal) {
      if (data?.correct === true) {
        setStreak((s) => (useSpecial ? 0 : Math.min(5, s + 1)))
      } else if (data?.correct === false) {
        setStreak(0)
      }
    }
    if (data?.reward && typeof auth?.refreshProgress === 'function') {
      auth.refreshProgress()
    }
    const mapped = mapServerResponseToSceneEvents({
      mode: 'mc',
      isBoss: false,
      prevState: mcState,
      nextState: nextMc,
      response: data,
      special: useSpecial,
    })
    if (mapped.events.length > 0) {
      battleEventSeqRef.current += 1
      setBattleEvent({ id: battleEventSeqRef.current, events: mapped.events })
    }
  }

  const handleSubmitMcAnswer = async () => {
    if (mcControlsLocked || !canSubmitMcAnswer(mcState, mcChoice)) return
    setMcSubmitting(true)
    try {
      const data = await postBattleAnswer(id, { choice: mcChoice })
      applyMcServerOutcome(data)
    } catch {
      setMcState((prev) => applyMcBattleError(prev))
    } finally {
      setMcSubmitting(false)
    }
  }

  const canSubmitMcBlanks =
    !mcControlsLocked &&
    displayedMcQuestion?.type === 'blanks' &&
    mcBlankAnswers.length > 0 &&
    mcBlankAnswers.every((v) => typeof v === 'string' && v.trim().length > 0)

  const handleSubmitMcBlanks = async () => {
    if (!canSubmitMcBlanks) return
    setMcSubmitting(true)
    try {
      const data = await postBattleAnswer(id, { answers: mcBlankAnswers })
      applyMcServerOutcome(data)
    } catch {
      setMcState((prev) => applyMcBattleError(prev))
    } finally {
      setMcSubmitting(false)
    }
  }

  const handleExecuteMixedCode = async (mode) => {
    if (mcControlsLocked || displayedMcQuestion?.type !== 'code') return
    const qTests = Array.isArray(displayedMcQuestion.tests) ? displayedMcQuestion.tests : []
    setMcSandboxRunning(true)
    try {
      const outcome = await runCode(mcCodeValue, qTests)
      const results = Array.isArray(outcome?.results) ? outcome.results : []
      const total = qTests.length
      const passedCount = results.filter((r) => r?.pass).length
      const allPassed = !outcome?.timedOut && !outcome?.error && total > 0 && passedCount === total

      setMcSandboxResult({
        mode,
        allPassed,
        timedOut: Boolean(outcome?.timedOut),
        results,
        output: Array.isArray(outcome?.output) ? outcome.output : [],
        error: outcome?.error || null,
        attackSummary: shouldSyncBattleMode(mode)
          ? `Attack result: ${passedCount}/${total} tests passed`
          : null,
      })

      if (shouldSyncBattleMode(mode)) {
        try {
          const data = await postBattleAnswer(id, { passedCount, total })
          applyMcServerOutcome(data)
        } catch {
          setMcState((prev) => applyMcBattleError(prev))
        }
      }
    } catch {
      setMcSandboxResult({
        mode,
        allPassed: false,
        timedOut: false,
        results: [],
        output: [],
        error: 'Sandbox worker error',
        attackSummary: null,
      })
    } finally {
      setMcSandboxRunning(false)
    }
  }

  const handleSelectBossChoice = (idx) => {
    if (bossControlsLocked) return
    setBossChoice(idx)
  }

  const handleSubmitBossAnswer = async () => {
    if (bossControlsLocked || !canSubmitBossAnswer(bossState, bossChoice, isMcMode)) return
    setBossSubmitting(true)
    try {
      const data = await postBossAnswer(id, {
        phase: bossState.phase,
        choice: bossChoice,
      })
      const nextBoss = applyBossSessionResponse(bossState, data)
      const isAdvancing =
        data?.correct === true && nextBoss.status !== 'cleared' && !data?.alreadyFinal
      if (isAdvancing) {
        setAnimatingAdvance(true)
        setPendingBossQuestion(nextBoss.question)
        setBossState({ ...nextBoss, question: bossState.question })
      } else {
        setBossState(nextBoss)
      }
      setBossChoice(null)
      const useSpecial = data?.correct === true && !data?.alreadyFinal && streak >= 5
      if (!data?.alreadyFinal) {
        if (data?.correct === true) {
          setStreak((s) => (useSpecial ? 0 : Math.min(5, s + 1)))
        } else if (data?.correct === false) {
          setStreak(0)
        }
      }
      if (data?.reward && typeof auth?.refreshProgress === 'function') {
        auth.refreshProgress()
      }
      const mapped = mapServerResponseToSceneEvents({
        mode: isMcMode ? 'mc' : 'code',
        isBoss: true,
        prevState: bossState,
        nextState: nextBoss,
        response: data,
        special: useSpecial,
      })
      if (mapped.events.length > 0) {
        battleEventSeqRef.current += 1
        setBattleEvent({ id: battleEventSeqRef.current, events: mapped.events })
      }
    } catch {
      setBossState((prev) => applyBossError(prev))
    } finally {
      setBossSubmitting(false)
    }
  }

  const handleExecuteSandbox = async (mode) => {
    if (codeControlsLocked) return
    setSandboxRunning(true)
    try {
      const outcome = await runCode(codeValue, tests)
      const results = Array.isArray(outcome?.results) ? outcome.results : []
      const total = tests.length
      const passedCount = results.filter((r) => r?.pass).length
      const allPassed = !outcome?.timedOut && !outcome?.error && total > 0 && passedCount === total

      let attackSummary = null
      if (shouldSyncBattleMode(mode)) {
        const payload = { allPassed, passedCount, total }
        if (typeof onAttackResult === 'function') {
          onAttackResult(payload)
        }
        attackSummary = `Attack result: ${passedCount}/${total} tests passed`
        try {
          let attackData = null
          let prevState = null
          let nextState = null
          const bossMode = shouldUseBossMode(playData?.mission)
          if (bossMode) {
            prevState = bossState
            attackData = await postBossCombo(id, { passedCount, total })
            nextState = applyBossSessionResponse(prevState, attackData)
            setBossState(nextState)
          } else {
            prevState = battleState
            attackData = await postBattleAttack(id, { passedCount, total })
            nextState = applyBattleAttackResponse(prevState, attackData)
            setBattleState(nextState)
          }
          const useSpecial = allPassed && !attackData?.alreadyFinal && streak >= 5
          if (!attackData?.alreadyFinal) {
            if (allPassed) {
              setStreak((s) => (useSpecial ? 0 : Math.min(5, s + 1)))
            } else {
              setStreak(0)
            }
          }
          if (attackData?.reward && typeof auth?.refreshProgress === 'function') {
            auth.refreshProgress()
          }
          const mapped = mapServerResponseToSceneEvents({
            mode: 'code',
            isBoss: bossMode,
            prevState,
            nextState,
            response: { ...attackData, passedCount, total },
            special: useSpecial,
          })
          if (mapped.events.length > 0) {
            battleEventSeqRef.current += 1
            setBattleEvent({ id: battleEventSeqRef.current, events: mapped.events })
          }
        } catch {
          if (shouldUseBossMode(playData?.mission)) {
            setBossState((prev) => applyBossError(prev))
          } else {
            setBattleState((prev) => applyBattleAttackFailure(prev))
          }
        }
      }

      setSandboxResult({
        mode,
        allPassed,
        timedOut: Boolean(outcome?.timedOut),
        results,
        output: Array.isArray(outcome?.output) ? outcome.output : [],
        error: outcome?.error || null,
        attackSummary,
      })
    } catch {
      setSandboxResult({
        mode,
        timedOut: false,
        results: [],
        output: [],
        error: 'Sandbox worker error',
        attackSummary: null,
      })
    } finally {
      setSandboxRunning(false)
    }
  }

  const keyDownHandlerRef = useRef(null)

  useEffect(() => {
    keyDownHandlerRef.current = (e) => {
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.metaKey || e.ctrlKey || e.altKey) return

      const digit = Number(e.key)
      if (Number.isInteger(digit) && digit >= 1 && digit <= 4) {
        const idx = digit - 1
        if (isBossMission && (bossState.phase < 3 || isMcMode) && !bossControlsLocked) {
          const choices = bossState.question?.choices
          if (Array.isArray(choices) && idx < choices.length) {
            e.preventDefault()
            setBossChoice(idx)
          }
        } else if (isMcMode && !isBossMission && !mcControlsLocked) {
          const choices = mcState.question?.choices
          if (Array.isArray(choices) && idx < choices.length) {
            e.preventDefault()
            setMcChoice(idx)
          }
        }
        return
      }

      if (e.key === 'Enter') {
        if (
          isBossMission &&
          (bossState.phase < 3 || isMcMode) &&
          !bossControlsLocked &&
          canSubmitBossAnswer(bossState, bossChoice, isMcMode)
        ) {
          e.preventDefault()
          handleSubmitBossAnswer()
        } else if (
          isMcMode &&
          !isBossMission &&
          !mcControlsLocked &&
          canSubmitMcAnswer(mcState, mcChoice)
        ) {
          e.preventDefault()
          handleSubmitMcAnswer()
        }
      }
    }
  })

  useEffect(() => {
    if (status !== 'ready') return undefined
    const onKeyDown = (e) => {
      keyDownHandlerRef.current?.(e)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [status])

  if (status === 'loading') {
    return (
      <section
        aria-label="Loading Quest Play"
        role="status"
        aria-live="polite"
        className="space-y-gutter-lg"
      >
        <p className="font-label text-xs uppercase tracking-widest text-neon-cyan animate-pulse motion-reduce:animate-none">
          Loading Quest Flow...
        </p>
        <div className="arcade-card p-gutter-lg h-36 animate-pulse motion-reduce:animate-none" />
        <div className="arcade-card p-gutter-lg h-48 animate-pulse motion-reduce:animate-none" />
      </section>
    )
  }

  // Locked, foreign, or missing missions render the identical not-found screen
  if (
    status === 'error' &&
    (errorKind === 'notFound' || errorKind === 'locked' || errorKind === 'invalid')
  ) {
    return (
      <section
        aria-labelledby="play-missing-heading"
        role="status"
        aria-live="polite"
        className="arcade-card p-gutter-xl text-center space-y-gutter-md"
      >
        <p className="font-label text-xs uppercase tracking-widest text-neon-gold">
          Not Found
        </p>
        <h1 id="play-missing-heading" className="font-headline text-3xl text-text-primary">
          Quest not found
        </h1>
        <p className="font-body text-sm text-text-secondary">
          We could not find that quest. Return to the World Map to pick an available quest.
        </p>
        <div>
          <Link
            to="/learning-path"
            className="inline-block arcade-btn bg-primary text-on-primary text-xs uppercase px-5 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base"
          >
            Back to World Map
          </Link>
        </div>
      </section>
    )
  }

  if (status === 'error') {
    return (
      <section
        aria-labelledby="play-error-heading"
        role="status"
        aria-live="polite"
        className="arcade-card p-gutter-xl text-center space-y-gutter-md"
      >
        <p className="font-label text-xs uppercase tracking-widest text-error">
          Load Failed
        </p>
        <h1 id="play-error-heading" className="font-headline text-2xl text-text-primary">
          Unable to enter Quest
        </h1>
        <p className="font-body text-sm text-text-secondary">{errorMessage}</p>
        <div>
          <button
            type="button"
            onClick={handleRetry}
            className="arcade-btn bg-primary text-on-primary text-xs uppercase px-5 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base"
          >
            Retry
          </button>
        </div>
      </section>
    )
  }

  const rewardPanel = formatRewardPanel(activeBattle.reward)

  return (
    <article className="w-full space-y-2.5 overflow-x-hidden min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to={`/missions/${encodeURIComponent(id)}`}
          className="inline-flex items-center gap-2 font-label text-xs uppercase tracking-wider text-neon-cyan nav-link-glow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base rounded"
        >
          <span aria-hidden="true">&larr;</span> Back to Quest Arena
        </Link>
      </div>

      <header className="arcade-card px-4 py-2.5 min-w-0">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {mission.gameName && (
            <span className="font-label text-[11px] uppercase tracking-widest text-neon-gold">
              {mission.gameName}
            </span>
          )}
          {mission.isBoss && (
            <span className="font-label text-[10px] uppercase tracking-widest px-2.5 py-0.5 rounded-full border border-neon-magenta bg-neon-magenta/15 text-neon-magenta">
              Boss Battle
            </span>
          )}
          <h1 className="font-headline text-2xl sm:text-3xl text-text-primary break-words">
            {mission.title || 'Quest'}
          </h1>
        </div>
      </header>

      <div className="grid grid-cols-1 min-[1100px]:grid-cols-[minmax(0,1fr)_440px] xl:grid-cols-[minmax(0,1fr)_480px] gap-4 items-stretch min-w-0 min-[1100px]:h-[calc(100vh-8.75rem)] min-[1100px]:min-h-[420px]">
          <div className="w-full h-full min-w-0">
            <BattleSceneErrorBoundary>
              <BattleScene
                lives={activeBattle.lives}
                maxLives={activeBattle.maxLives}
                waveIndex={waveInfo.currentEnemyIndex}
                totalWaves={waveInfo.totalEnemies}
                enemyHp={enemyHpInfo.hp}
                enemyMaxHp={enemyHpInfo.maxHp}
                defeated={activeBattle.defeated}
                cleared={battleCleared}
                battleEvent={battleEvent}
                isBoss={isBossMission}
                bossHp={isBossMission ? bossState.bossHp : null}
                bossMaxHp={bossState.maxBossHp}
                streak={streak}
                worldConfig={playData?.worldConfig || null}
                serverOutcomes={serverOutcomes}
                onAnimatingChange={setBattleAnimating}
                onAnimationFinished={handleBattleAnimationFinished}
                stageOverlay={
                  activeBattle.defeated ? (
                    <div
                      role="status"
                      aria-live="polite"
                      className="rounded-md bg-surface-low border border-neon-crimson/70 p-4 space-y-3"
                    >
                      <h3 className="font-headline text-xl text-neon-crimson">Defeated</h3>
                      <p className="font-body text-sm text-text-secondary">
                        You ran out of hearts. Start a fresh attempt!
                      </p>
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={handleTryAgain}
                          className="arcade-btn bg-primary text-on-primary text-xs uppercase px-4 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
                        >
                          Try again
                        </button>
                      </div>
                    </div>
                  ) : battleCleared && !battleAnimating ? (
                    <div
                      role="status"
                      aria-live="polite"
                      className="rounded-md bg-surface-low border border-neon-emerald/70 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-headline text-2xl text-neon-emerald">Victory!</h3>
                        {rewardPanel && (
                          <div
                            aria-label={`${rewardPanel.stars} of 3 stars`}
                            className="flex items-center gap-1 font-label text-base text-neon-gold"
                          >
                            {Array.from({ length: 3 }, (_, idx) => (
                              <span key={idx} aria-hidden="true">
                                {idx < rewardPanel.stars ? '★' : '☆'}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      {rewardPanel ? (
                        <>
                          <p className="font-label text-sm uppercase tracking-wider text-neon-cyan">
                            {rewardPanel.xpLabel}
                          </p>
                          {rewardPanel.leveledUp && (
                            <p className="font-body text-sm text-neon-gold">{rewardPanel.levelUpNote}</p>
                          )}
                          {rewardPanel.trophiesUnlocked.length > 0 && (
                            <p className="font-body text-sm text-text-primary">
                              Trophies unlocked: {rewardPanel.trophiesUnlocked.join(', ')}
                            </p>
                          )}
                          {rewardPanel.cappedByDailyLimit && (
                            <p className="font-body text-xs text-text-secondary">
                              {rewardPanel.cappedNote}
                            </p>
                          )}
                        </>
                      ) : (
                        <p className="font-body text-sm text-text-secondary">
                          Quest cleared! Choose your next quest or return to the World Map.
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={handleNextQuest}
                          disabled={nextQuestState.navigating}
                          className="arcade-btn bg-primary text-on-primary text-xs uppercase px-4 py-2 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
                        >
                          {nextQuestState.navigating
                            ? 'Loading...'
                            : nextQuestState.choice?.kind === 'world_map'
                              ? 'Back to World Map'
                              : 'Next Quest'}
                        </button>
                        <button
                          type="button"
                          onClick={handleReplay}
                          className="font-label text-xs uppercase tracking-wider px-4 py-2 rounded-md border border-neon-cyan text-neon-cyan hover:bg-neon-cyan/10 transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
                        >
                          Replay
                        </button>
                        <Link
                          to="/learning-path"
                          className="font-label text-xs uppercase tracking-wider px-4 py-2 rounded-md border border-outline-variant text-text-secondary hover:border-neon-cyan hover:text-neon-cyan transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
                        >
                          World Map
                        </Link>
                      </div>
                    </div>
                  ) : null
                }
              />
            </BattleSceneErrorBoundary>
          </div>

          <section
            aria-label="Quest Controls"
            className="arcade-card p-4 sm:p-5 min-w-0 min-[1100px]:h-full min-[1100px]:flex min-[1100px]:flex-col gap-3"
          >
            {activeBattle.serverNote && (
              <p role="status" className="font-body text-xs text-neon-gold shrink-0">
                {activeBattle.serverNote}
              </p>
            )}

            {isMcMode && !isBossMission && (
              <>
                <div className="min-[1100px]:overflow-y-auto min-[1100px]:flex-1 min-h-0 space-y-4 pr-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-headline text-2xl text-neon-cyan">
                      {displayedMcQuestion?.type === 'code'
                        ? 'Code Challenge'
                        : displayedMcQuestion?.type === 'blanks'
                          ? 'Fill in the Blanks'
                          : 'Quiz Challenge'}
                    </h2>
                    <span className="font-label text-xs uppercase tracking-wider text-neon-gold">
                      {mcState.currentIndex} of {mcState.totalQuestions} correct
                      {mcState.question?.concept ? ` · ${mcState.question.concept}` : ''}
                    </span>
                  </div>
                  <p className="font-body text-sm sm:text-base text-text-primary break-words">
                    {displayedMcQuestion?.prompt || 'Loading question...'}
                  </p>

                  {displayedMcQuestion?.type === 'blanks' ? (
                    <div className="rounded-md bg-surface-lowest border border-outline-variant/70 p-4 font-code text-xs sm:text-sm text-neon-emerald whitespace-pre-wrap leading-relaxed overflow-x-auto">
                      {parseBlankTemplate(displayedMcQuestion.codeTemplate).map((seg, sIdx) => {
                        if (seg.type === 'text') {
                          return <span key={sIdx}>{seg.value}</span>
                        }
                        return (
                          <input
                            key={sIdx}
                            type="text"
                            aria-label={`Blank ${seg.blankIndex + 1}`}
                            disabled={mcControlsLocked}
                            value={mcBlankAnswers[seg.blankIndex] || ''}
                            onChange={(e) => {
                              const val = e.target.value
                              setMcBlankAnswers((prev) =>
                                prev.map((item, idx) => (idx === seg.blankIndex ? val : item))
                              )
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && canSubmitMcBlanks) {
                                e.preventDefault()
                                handleSubmitMcBlanks()
                              }
                            }}
                            className="inline-block w-28 mx-1 px-2 py-0.5 rounded bg-surface border border-neon-cyan/60 font-code text-xs sm:text-sm text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
                          />
                        )
                      })}
                    </div>
                  ) : displayedMcQuestion?.type === 'code' ? (
                    <>
                      <div className="space-y-1.5">
                        <label
                          htmlFor="mixed-code-editor"
                          className="block font-label text-xs uppercase tracking-wider text-text-secondary"
                        >
                          Your Solution
                        </label>
                        <textarea
                          id="mixed-code-editor"
                          value={mcCodeValue}
                          disabled={battleFinished}
                          readOnly={battleFinished}
                          onChange={(e) => setMcCodeValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key !== 'Tab') return
                            e.preventDefault()
                            const el = e.currentTarget
                            const updated = insertSpacesAtSelection(
                              mcCodeValue,
                              el.selectionStart,
                              el.selectionEnd,
                              '  '
                            )
                            setMcCodeValue(updated.value)
                          }}
                          rows={6}
                          spellCheck={false}
                          className="w-full rounded-md bg-surface-lowest border border-outline-variant/80 p-3 font-code text-xs sm:text-sm text-neon-emerald disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
                        />
                      </div>
                      {Array.isArray(displayedMcQuestion.tests) && displayedMcQuestion.tests.length > 0 && (
                        <ul className="space-y-1">
                          {displayedMcQuestion.tests.map((tc, idx) => {
                            const tcResult = mcSandboxResult?.results?.[idx]
                            return (
                              <li
                                key={idx}
                                className="flex flex-wrap items-center justify-between gap-2 rounded bg-surface-low border border-outline-variant/50 px-2.5 py-1.5 font-code text-xs text-text-secondary break-words"
                              >
                                <span>{formatTestCaseSummary(tc)}</span>
                                {tcResult && (
                                  <span className={`font-label text-[10px] uppercase ${tcResult.pass ? 'text-neon-emerald' : 'text-neon-crimson'}`}>
                                    {tcResult.pass ? 'PASS' : 'FAIL'}
                                  </span>
                                )}
                              </li>
                            )
                          })}
                        </ul>
                      )}
                      {mcSandboxResult && (
                        <div role="status" aria-live="polite" className="rounded-md bg-surface-low border border-outline-variant/70 p-3 space-y-2">
                          {mcSandboxResult.attackSummary && (
                            <p className="font-label text-xs uppercase tracking-wider text-neon-gold">
                              {mcSandboxResult.attackSummary}
                            </p>
                          )}
                          {mcSandboxResult.error && (
                            <p className="font-code text-xs text-neon-crimson break-words">
                              {mcSandboxResult.error}
                            </p>
                          )}
                          {mcSandboxResult.output.length > 0 && (
                            <pre className="rounded bg-surface-lowest border border-outline-variant/50 p-2 font-code text-xs text-neon-emerald overflow-x-auto">
                              {mcSandboxResult.output.join('\n')}
                            </pre>
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    Array.isArray(displayedMcQuestion?.choices) && (
                      <div className="grid grid-cols-1 gap-2">
                        {displayedMcQuestion.choices.map((choiceText, idx) => {
                          const selected = mcChoice === idx
                          return (
                            <button
                              key={idx}
                              type="button"
                              disabled={mcControlsLocked}
                              onClick={() => handleSelectMcChoice(idx)}
                              className={`text-left rounded-md border px-3.5 py-2.5 font-body text-sm transition-colors motion-reduce:transition-none disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan ${
                                selected
                                  ? 'border-neon-cyan bg-neon-cyan/15 text-neon-cyan'
                                  : 'border-outline-variant/70 bg-surface text-text-primary hover:border-neon-cyan/60'
                              }`}
                            >
                              {choiceText}
                            </button>
                          )
                        })}
                      </div>
                    )
                  )}
                  {mcState.feedback && (
                    <p role="status" className="font-body text-xs text-neon-gold">
                      {mcState.feedback}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-outline-variant/40 shrink-0">
                  {displayedMcQuestion?.type === 'blanks' ? (
                    <button
                      type="button"
                      disabled={!canSubmitMcBlanks}
                      onClick={handleSubmitMcBlanks}
                      className="arcade-btn bg-primary text-on-primary text-xs uppercase px-5 py-2.5 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
                    >
                      {mcSubmitting ? 'Checking...' : 'Submit Answer'}
                    </button>
                  ) : displayedMcQuestion?.type === 'code' ? (
                    <>
                      <button
                        type="button"
                        disabled={mcControlsLocked}
                        onClick={() => handleExecuteMixedCode('run')}
                        className="font-label text-xs uppercase tracking-wider px-4 py-2.5 rounded-md border border-neon-cyan text-neon-cyan hover:bg-neon-cyan/10 disabled:opacity-50 disabled:cursor-not-allowed transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
                      >
                        {mcSandboxRunning ? 'Running...' : 'Run'}
                      </button>
                      <button
                        type="button"
                        disabled={mcControlsLocked}
                        onClick={() => handleExecuteMixedCode('attack')}
                        className="arcade-btn bg-primary text-on-primary text-xs uppercase px-5 py-2.5 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
                      >
                        {mcSandboxRunning ? 'Running...' : 'Attack'}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={mcControlsLocked || !canSubmitMcAnswer(mcState, mcChoice)}
                      onClick={handleSubmitMcAnswer}
                      className="arcade-btn bg-primary text-on-primary text-xs uppercase px-5 py-2.5 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
                    >
                      {mcSubmitting ? 'Checking...' : 'Submit Answer'}
                    </button>
                  )}
                </div>
              </>
            )}

            {isBossMission && (bossState.phase < 3 || isMcMode) && (
              <>
                <div className="min-[1100px]:overflow-y-auto min-[1100px]:flex-1 min-h-0 space-y-4 pr-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-label text-xs uppercase tracking-wider text-neon-gold">
                      Phase {bossState.phase} of 3
                      {bossState.question?.concept ? ` · ${bossState.question.concept}` : ''}
                    </span>
                    <span className="font-label text-xs uppercase tracking-wider text-neon-magenta">
                      Boss HP {battleCleared ? 0 : Math.max(1, bossState.bossHp)}/{bossState.maxBossHp}
                    </span>
                  </div>
                  <p className="font-body text-sm sm:text-base text-text-primary break-words">
                    {displayedBossQuestion?.prompt || 'Loading boss phase...'}
                  </p>
                  {Array.isArray(displayedBossQuestion?.choices) && (
                    <div className="grid grid-cols-1 gap-2">
                      {displayedBossQuestion.choices.map((choiceText, idx) => {
                        const selected = bossChoice === idx
                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={bossControlsLocked}
                            onClick={() => handleSelectBossChoice(idx)}
                            className={`text-left rounded-md border px-3.5 py-2.5 font-body text-sm transition-colors motion-reduce:transition-none disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan ${
                              selected
                                ? 'border-neon-cyan bg-neon-cyan/15 text-neon-cyan'
                                : 'border-outline-variant/70 bg-surface text-text-primary hover:border-neon-cyan/60'
                            }`}
                          >
                            {choiceText}
                          </button>
                        )
                      })}
                    </div>
                  )}
                  {bossState.feedback && (
                    <p role="status" className="font-body text-xs text-neon-gold">
                      {bossState.feedback}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end pt-3 border-t border-outline-variant/40 shrink-0">
                  <button
                    type="button"
                    disabled={bossControlsLocked || !canSubmitBossAnswer(bossState, bossChoice, isMcMode)}
                    onClick={handleSubmitBossAnswer}
                    className="arcade-btn bg-primary text-on-primary text-xs uppercase px-5 py-2.5 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
                  >
                    {bossSubmitting ? 'Checking...' : 'Submit Answer'}
                  </button>
                </div>
              </>
            )}

            {!isMcMode && (!isBossMission || bossState.phase === 3) && (
              <>
                <div className="min-[1100px]:overflow-y-auto min-[1100px]:flex-1 min-h-0 space-y-4 pr-1">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 id="code-step-heading" className="font-headline text-2xl text-neon-cyan">
                      {isBossMission ? `Boss Battle — Phase ${bossState.phase}/3` : 'Code Challenge'}
                    </h2>
                    {isBossMission && (
                      <span className="font-label text-xs uppercase tracking-wider text-neon-magenta">
                        Boss HP {battleCleared ? 0 : Math.max(1, bossState.bossHp)}/{bossState.maxBossHp}
                      </span>
                    )}
                  </div>

                  {playData?.exercise?.prompt && (
                    <p className="font-body text-sm sm:text-base text-text-primary break-words">
                      {playData.exercise.prompt}
                    </p>
                  )}

                  <div className="space-y-2">
                    <label
                      htmlFor="quest-code-editor"
                      className="block font-label text-xs uppercase tracking-wider text-text-secondary"
                    >
                      Your Solution (Tab inserts 2 spaces)
                    </label>
                    <textarea
                      id="quest-code-editor"
                      ref={textareaRef}
                      value={codeValue}
                      disabled={battleFinished}
                      readOnly={battleFinished}
                      onChange={(e) => setCodeValue(e.target.value)}
                      onKeyDown={handleCodeKeyDown}
                      rows={8}
                      spellCheck={false}
                      className="w-full rounded-md bg-surface-lowest border border-outline-variant/80 p-3 font-code text-xs sm:text-sm text-neon-emerald disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
                    />
                  </div>

                  {tests.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="font-label text-xs uppercase tracking-wider text-text-secondary">
                        Public Tests (Read-Only)
                      </h3>
                      <ul className="space-y-1.5">
                        {tests.map((tc, idx) => {
                          const tcResult = sandboxResult?.results?.[idx]
                          return (
                            <li
                              key={idx}
                              className="flex flex-wrap items-center justify-between gap-2 rounded bg-surface-low border border-outline-variant/50 px-3 py-2 font-code text-xs text-text-secondary break-words"
                            >
                              <span>{formatTestCaseSummary(tc)}</span>
                              {tcResult && (
                                <span
                                  className={`font-label text-[11px] uppercase ${
                                    tcResult.pass ? 'text-neon-emerald' : 'text-neon-crimson'
                                  }`}
                                >
                                  {tcResult.pass ? 'PASS' : 'FAIL'}
                                </span>
                              )}
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  )}

                  {sandboxResult && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="rounded-md bg-surface-low border border-outline-variant/70 p-4 space-y-3"
                    >
                      {sandboxResult.attackSummary && (
                        <div className="space-y-1">
                          <p className="font-label text-xs uppercase tracking-wider text-neon-gold">
                            {sandboxResult.attackSummary}
                          </p>
                          <p className="font-body text-xs text-text-secondary">
                            {sandboxResult.allPassed
                              ? 'All public tests passed — direct hit!'
                              : 'Tests failed — enemy counter-attacked (-1 heart).'}
                          </p>
                        </div>
                      )}

                      {sandboxResult.error && (
                        <p className="font-code text-xs text-neon-crimson break-words">
                          {sandboxResult.timedOut
                            ? 'Time limit exceeded: check for an endless loop'
                            : sandboxResult.error}
                        </p>
                      )}

                      <div className="space-y-1">
                        <p className="font-label text-[11px] uppercase tracking-wider text-text-muted">
                          Console Output
                        </p>
                        {sandboxResult.output.length === 0 ? (
                          <p className="font-code text-xs text-text-muted">(no output)</p>
                        ) : (
                          <pre className="rounded bg-surface-lowest border border-outline-variant/50 p-3 font-code text-xs text-neon-emerald overflow-x-auto">
                            {sandboxResult.output.join('\n')}
                          </pre>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-outline-variant/40 shrink-0">
                  <button
                    type="button"
                    disabled={codeControlsLocked}
                    onClick={() => handleExecuteSandbox('run')}
                    className="font-label text-xs uppercase tracking-wider px-4 py-2.5 rounded-md border border-neon-cyan text-neon-cyan hover:bg-neon-cyan/10 disabled:opacity-50 disabled:cursor-not-allowed transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
                  >
                    {sandboxRunning ? 'Running...' : 'Run'}
                  </button>
                  <button
                    type="button"
                    disabled={codeControlsLocked}
                    onClick={() => handleExecuteSandbox('attack')}
                    className="arcade-btn bg-primary text-on-primary text-xs uppercase px-5 py-2.5 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
                  >
                    {sandboxRunning ? 'Running...' : 'Attack'}
                  </button>
                  {sandboxRunning && (
                    <span role="status" aria-live="polite" className="font-label text-xs text-neon-cyan">
                      Running...
                    </span>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
    </article>
  )
}
