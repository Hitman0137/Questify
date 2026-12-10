import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { InlineText, LessonBlocks } from '../components/LessonText'
import QuizResultView from '../components/QuizResultView'
import ReplayNoticeModal from '../components/ReplayNoticeModal'
import { useAuth } from '../hooks/useAuth'
import { startQuiz, submitQuiz } from '../services/quizService'
import { parseAuthError } from '../utils/authError'
import {
  buildSubmitPayload,
  classifyQuizError,
  countAnswered,
  shouldShowReplayNotice,
} from '../utils/quizUtils'

export default function QuizPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { refreshUser } = useAuth()
  const [status, setStatus] = useState('loading') // loading | inProgress | submitting | result | error
  const [mission, setMission] = useState(null)
  const [questions, setQuestions] = useState([])
  const [showReplayNotice, setShowReplayNotice] = useState(false)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [answers, setAnswers] = useState({})
  const [result, setResult] = useState(null)
  const [errorKind, setErrorKind] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [showUnansweredWarning, setShowUnansweredWarning] = useState(false)
  const [reloadCount, setReloadCount] = useState(0)

  const questionHeadingRef = useRef(null)

  const handleRetryLoad = useCallback(() => {
    setReloadCount((c) => c + 1)
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadQuiz() {
      setStatus('loading')
      setMission(null)
      setQuestions([])
      setShowReplayNotice(false)
      setCurrentIndex(0)
      setAnswers({})
      setResult(null)
      setErrorKind(null)
      setErrorMessage('')
      setSubmitError('')
      setShowUnansweredWarning(false)

      try {
        const data = await startQuiz(id)
        if (cancelled) return
        setMission(data?.mission || null)
        setQuestions(Array.isArray(data?.questions) ? data.questions : [])
        setShowReplayNotice(shouldShowReplayNotice(data))
        setStatus('inProgress')
      } catch (err) {
        if (cancelled) return
        const { kind } = classifyQuizError(err)
        setErrorKind(kind)
        if (kind === 'network' || kind === 'unknown') {
          const parsed = parseAuthError(err)
          setErrorMessage(parsed.banner || 'Unable to load the quiz. Please try again.')
        }
        setStatus('error')
      }
    }

    loadQuiz()

    return () => {
      cancelled = true
    }
  }, [id, reloadCount])

  useEffect(() => {
    if (status === 'inProgress' && !showReplayNotice && questionHeadingRef.current) {
      questionHeadingRef.current.focus()
    }
  }, [status, showReplayNotice, currentIndex])

  const currentQuestion = questions[currentIndex] || null
  const totalQuestions = questions.length
  const answeredCount = countAnswered(questions, answers)
  const unansweredCount = totalQuestions - answeredCount
  const isLastQuestion = currentIndex === totalQuestions - 1

  const handleSelectOption = (questionId, optionIndex) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }))
    setShowUnansweredWarning(false)
    setSubmitError('')
  }

  const handleSubmit = async () => {
    if (status === 'submitting') return

    if (unansweredCount > 0 && !showUnansweredWarning) {
      setShowUnansweredWarning(true)
      return
    }

    setStatus('submitting')
    setSubmitError('')

    try {
      const payload = buildSubmitPayload(answers)
      const data = await submitQuiz(id, payload)
      setResult(data)
      setStatus('result')
      if (Number.isInteger(data?.completion?.xpAwarded) && data.completion.xpAwarded > 0) {
        refreshUser()
      }
    } catch (err) {
      const parsed = parseAuthError(err)
      setSubmitError(parsed.banner || 'Unable to submit your answers. Please try again.')
      setStatus('inProgress')
    }
  }

  if (status === 'loading') {
    return (
      <section
        aria-label="Loading Quiz"
        role="status"
        aria-live="polite"
        className="space-y-gutter-lg"
      >
        <p className="font-label text-xs uppercase tracking-widest text-neon-cyan animate-pulse motion-reduce:animate-none">
          Entering Boss Battle...
        </p>
        <div className="arcade-card p-gutter-lg h-36 animate-pulse motion-reduce:animate-none" />
        <div className="arcade-card p-gutter-lg h-56 animate-pulse motion-reduce:animate-none" />
      </section>
    )
  }

  if (status === 'error' && errorKind === 'locked') {
    return (
      <section
        aria-labelledby="quiz-locked-heading"
        role="status"
        aria-live="polite"
        className="arcade-card p-gutter-xl text-center space-y-gutter-md"
      >
        <p className="font-label text-xs uppercase tracking-widest text-neon-crimson">
          Access Denied
        </p>
        <h1 id="quiz-locked-heading" className="font-headline text-3xl text-text-primary">
          Quest locked
        </h1>
        <p className="font-body text-sm text-text-secondary">
          Complete the previous quest to unlock this Boss Battle.
        </p>
        <div>
          <Link
            to="/learning-path"
            className="inline-flex items-center justify-center min-h-[44px] arcade-btn bg-primary text-on-primary text-xs uppercase px-5 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base"
          >
            Back to World Map
          </Link>
        </div>
      </section>
    )
  }

  if (status === 'error' && errorKind === 'notAvailable') {
    return (
      <section
        aria-labelledby="quiz-unavailable-heading"
        role="status"
        aria-live="polite"
        className="arcade-card p-gutter-xl text-center space-y-gutter-md"
      >
        <p className="font-label text-xs uppercase tracking-widest text-neon-gold">
          Boss Battle Pending
        </p>
        <h1 id="quiz-unavailable-heading" className="font-headline text-3xl text-text-primary">
          Quiz coming soon for this quest
        </h1>
        <p className="font-body text-sm text-text-secondary">
          Questions for this quest are not published yet. Review the lesson or explore other quests.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            to={`/missions/${encodeURIComponent(id)}`}
            className="inline-flex items-center justify-center min-h-[44px] arcade-btn bg-primary text-on-primary text-xs uppercase px-5 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base"
          >
            Back to Quest
          </Link>
          <Link
            to="/learning-path"
            className="inline-flex items-center justify-center min-h-[44px] rounded-md border border-outline-variant px-5 py-3 font-label text-xs uppercase tracking-wider text-text-secondary hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base"
          >
            Back to World Map
          </Link>
        </div>
      </section>
    )
  }

  if (status === 'error' && (errorKind === 'notFound' || errorKind === 'invalid')) {
    return (
      <section
        aria-labelledby="quiz-missing-heading"
        role="status"
        aria-live="polite"
        className="arcade-card p-gutter-xl text-center space-y-gutter-md"
      >
        <p className="font-label text-xs uppercase tracking-widest text-neon-gold">
          {errorKind === 'invalid' ? 'Invalid Quest ID' : 'Not Found'}
        </p>
        <h1 id="quiz-missing-heading" className="font-headline text-3xl text-text-primary">
          {errorKind === 'invalid' ? 'Invalid quest link' : 'Quest not found'}
        </h1>
        <p className="font-body text-sm text-text-secondary">
          {errorKind === 'invalid'
            ? 'This quest address is not valid. Choose a quest from the World Map.'
            : 'We could not find that quest. Return to the World Map to pick an available quest.'}
        </p>
        <div>
          <Link
            to="/learning-path"
            className="inline-flex items-center justify-center min-h-[44px] arcade-btn bg-primary text-on-primary text-xs uppercase px-5 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base"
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
        aria-labelledby="quiz-error-heading"
        role="status"
        aria-live="polite"
        className="arcade-card p-gutter-xl text-center space-y-gutter-md"
      >
        <p className="font-label text-xs uppercase tracking-widest text-error">
          Battle Load Failed
        </p>
        <h1 id="quiz-error-heading" className="font-headline text-2xl text-text-primary">
          Unable to start Boss Battle
        </h1>
        <p className="font-body text-sm text-text-secondary">{errorMessage}</p>
        <div>
          <button
            type="button"
            onClick={handleRetryLoad}
            className="min-h-[44px] arcade-btn bg-primary text-on-primary text-xs uppercase px-5 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base"
          >
            Retry
          </button>
        </div>
      </section>
    )
  }

  if (status === 'result' && result) {
    return (
      <QuizResultView
        mission={mission}
        result={result}
        questions={questions}
        onRetry={handleRetryLoad}
        backToQuestPath={`/missions/${encodeURIComponent(id)}`}
      />
    )
  }

  if (status === 'inProgress' && showReplayNotice) {
    return (
      <ReplayNoticeModal
        onConfirm={() => setShowReplayNotice(false)}
        onCancel={() => navigate(`/missions/${encodeURIComponent(id)}`)}
      />
    )
  }

  const progressPercent =
    totalQuestions > 0 ? Math.round(((currentIndex + 1) / totalQuestions) * 100) : 0
  const selectedForCurrent = currentQuestion ? answers[currentQuestion.id] : undefined

  return (
    <article className="space-y-gutter-lg min-w-0 overflow-x-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to={`/missions/${encodeURIComponent(id)}`}
          className="inline-flex items-center gap-2 min-h-[44px] font-label text-xs uppercase tracking-wider text-neon-cyan nav-link-glow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base rounded"
        >
          <span aria-hidden="true">&larr;</span> Back to Quest
        </Link>

        <span className="font-label text-xs uppercase tracking-wider text-text-muted tabular-nums">
          {answeredCount} / {totalQuestions} answered
        </span>
      </div>

      <header className="arcade-card p-gutter-lg space-y-3 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-label text-xs uppercase tracking-widest text-neon-gold break-words">
            {mission?.gameName || 'Boss Battle'}
            {mission?.title ? ` — ${mission.title}` : ''}
          </p>
          <span className="font-label text-xs uppercase tracking-wider text-neon-cyan tabular-nums">
            Question {currentIndex + 1} of {totalQuestions}
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Quiz progress"
          aria-valuenow={currentIndex + 1}
          aria-valuemin={1}
          aria-valuemax={totalQuestions}
          className="h-2.5 w-full rounded-full bg-surface-highest overflow-hidden"
        >
          <div
            className="h-full bg-neon-cyan transition-[width] duration-200 motion-reduce:transition-none"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </header>

      {currentQuestion && (
        <section className="arcade-card p-gutter-lg sm:p-gutter-xl space-y-gutter-lg min-w-0">
          <h1
            ref={questionHeadingRef}
            tabIndex={-1}
            className="font-headline text-xl sm:text-2xl text-text-primary focus:outline-none"
          >
            Question {currentIndex + 1} of {totalQuestions}
          </h1>

          <LessonBlocks body={currentQuestion.prompt} />

          <fieldset className="space-y-3 min-w-0">
            <legend className="font-label text-xs uppercase tracking-wider text-text-muted mb-2">
              Choose one answer
            </legend>

            <div className="grid grid-cols-1 gap-3">
              {currentQuestion.options.map((optionText, optionIdx) => {
                const inputId = `q-${currentQuestion.id}-opt-${optionIdx}`
                const isSelected = selectedForCurrent === optionIdx

                return (
                  <label
                    key={inputId}
                    htmlFor={inputId}
                    className={`flex items-start gap-3 min-h-[44px] p-3.5 rounded-md border cursor-pointer transition-colors motion-reduce:transition-none focus-within:ring-2 focus-within:ring-neon-cyan focus-within:ring-offset-2 focus-within:ring-offset-bg-base ${
                      isSelected
                        ? 'border-neon-cyan bg-neon-cyan/15 text-text-primary'
                        : 'border-outline-variant bg-surface-low text-text-secondary hover:border-neon-cyan/50 hover:text-text-primary'
                    }`}
                  >
                    <input
                      id={inputId}
                      type="radio"
                      name={`question-${currentQuestion.id}`}
                      value={optionIdx}
                      checked={isSelected}
                      disabled={status === 'submitting'}
                      onChange={() => handleSelectOption(currentQuestion.id, optionIdx)}
                      className="mt-1 h-4 w-4 shrink-0 accent-neon-cyan focus:outline-none"
                    />
                    <span className="font-body text-sm sm:text-base break-words min-w-0">
                      <InlineText text={optionText} />
                    </span>
                  </label>
                )
              })}
            </div>
          </fieldset>

          {showUnansweredWarning && unansweredCount > 0 && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-md border border-neon-gold bg-neon-gold/10 p-3 font-body text-sm text-neon-gold"
            >
              You have {unansweredCount} unanswered{' '}
              {unansweredCount === 1 ? 'question' : 'questions'}. Unanswered questions count as
              wrong. Click Submit again to submit anyway, or use Back to review.
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              aria-live="assertive"
              className="rounded-md border border-neon-crimson bg-neon-crimson/10 p-3 font-body text-sm text-neon-crimson"
            >
              {submitError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              disabled={currentIndex === 0 || status === 'submitting'}
              onClick={() => {
                setCurrentIndex((idx) => Math.max(0, idx - 1))
                setShowUnansweredWarning(false)
              }}
              className="min-h-[44px] rounded-md border border-outline-variant px-5 py-2.5 font-label text-xs uppercase tracking-wider text-text-secondary hover:text-text-primary disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base"
            >
              Back
            </button>

            {!isLastQuestion ? (
              <button
                type="button"
                disabled={status === 'submitting'}
                onClick={() => {
                  setCurrentIndex((idx) => Math.min(totalQuestions - 1, idx + 1))
                  setShowUnansweredWarning(false)
                }}
                className="min-h-[44px] arcade-btn bg-primary text-on-primary text-xs uppercase px-5 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base"
              >
                Next
              </button>
            ) : (
              <button
                type="button"
                disabled={status === 'submitting'}
                onClick={handleSubmit}
                className="min-h-[44px] arcade-btn bg-primary text-on-primary text-xs uppercase px-6 py-2.5 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base"
              >
                {status === 'submitting' ? 'Submitting...' : 'Submit'}
              </button>
            )}
          </div>
        </section>
      )}
    </article>
  )
}
