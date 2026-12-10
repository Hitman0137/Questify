import { Link } from 'react-router-dom'
import { normalizeCompletion } from '../utils/quizUtils'
import { InlineText, LessonBlocks } from './LessonText'

export default function QuizResultView({
  mission,
  result,
  questions = [],
  onRetry,
  backToQuestPath = '/learning-path',
}) {
  const passed = Boolean(result?.passed)
  const score = Number.isFinite(result?.score) ? result.score : 0
  const total = Number.isFinite(result?.total) ? result.total : questions.length
  const percent = Number.isFinite(result?.percent) ? result.percent : 0
  const requiredScore = Number.isFinite(result?.requiredScore) ? result.requiredScore : 60
  const resultsList = Array.isArray(result?.results) ? result.results : []
  const completion = normalizeCompletion(result?.completion)

  const questionById = new Map(questions.map((q) => [String(q.id ?? q._id), q]))

  return (
    <section
      aria-labelledby="quiz-result-heading"
      role="status"
      aria-live="polite"
      className="space-y-gutter-xl min-w-0 overflow-x-hidden"
    >
      <header className="arcade-card p-gutter-lg sm:p-gutter-xl space-y-4 text-center min-w-0">
        <p
          className={`font-label text-xs uppercase tracking-widest ${
            passed ? 'text-neon-emerald' : 'text-neon-crimson'
          }`}
        >
          {passed ? 'Victory' : 'Defeated'}
        </p>

        <h1 id="quiz-result-heading" className="font-headline text-3xl sm:text-4xl text-text-primary break-words">
          {passed ? 'Boss Battle Cleared!' : 'Keep Training, Hero'}
        </h1>

        {mission?.title && (
          <p className="font-body text-sm text-text-secondary break-words">
            {mission.gameName ? `${mission.gameName} — ` : ''}
            {mission.title}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
          <div className="rounded-lg border border-outline-variant bg-surface-low px-5 py-3">
            <p className="font-label text-[11px] uppercase tracking-wider text-text-muted">Score</p>
            <p className="font-headline text-2xl text-neon-cyan tabular-nums">
              {score} / {total}
            </p>
          </div>

          <div className="rounded-lg border border-outline-variant bg-surface-low px-5 py-3">
            <p className="font-label text-[11px] uppercase tracking-wider text-text-muted">Accuracy</p>
            <p
              className={`font-headline text-2xl tabular-nums ${
                passed ? 'text-neon-emerald' : 'text-neon-crimson'
              }`}
            >
              {percent}%
            </p>
          </div>

          <div className="rounded-lg border border-outline-variant bg-surface-low px-5 py-3">
            <p className="font-label text-[11px] uppercase tracking-wider text-text-muted">Required</p>
            <p className="font-headline text-2xl text-neon-gold tabular-nums">{requiredScore}%</p>
          </div>
        </div>

        {passed && completion && (
          <div className="rounded-lg border border-neon-emerald/40 bg-neon-emerald/10 px-4 py-3 space-y-2 max-w-md mx-auto">
            <p className="font-headline text-lg text-neon-emerald">Quest complete!</p>

            {completion.xpAwarded > 0 ? (
              <p className="font-label text-xs uppercase tracking-wider text-neon-gold tabular-nums">
                +{completion.xpAwarded} XP
              </p>
            ) : completion.alreadyCompleted ? (
              <p className="font-body text-xs sm:text-sm text-text-secondary">
                Already completed, no extra XP
              </p>
            ) : null}

            {completion.nextMission && (
              <div className="pt-1 space-y-2">
                <p className="font-body text-xs sm:text-sm text-text-primary break-words">
                  Unlocked next quest:{' '}
                  <span className="text-neon-cyan font-semibold">
                    {completion.nextMission.gameName
                      ? `${completion.nextMission.gameName} — ${completion.nextMission.title}`
                      : completion.nextMission.title}
                  </span>
                </p>
                <Link
                  to={`/missions/${encodeURIComponent(completion.nextMission.id)}`}
                  className="inline-flex items-center justify-center min-h-[44px] arcade-btn bg-primary text-on-primary text-xs uppercase px-5 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base"
                >
                  Continue to Next Quest
                </Link>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onRetry}
            className="min-h-[44px] arcade-btn bg-primary text-on-primary text-xs uppercase px-5 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base"
          >
            Retry quiz
          </button>

          <Link
            to={backToQuestPath}
            className="inline-flex items-center justify-center min-h-[44px] rounded-md border border-neon-cyan/60 px-5 py-3 font-label text-xs uppercase tracking-wider text-neon-cyan hover:bg-neon-cyan/10 transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base"
          >
            Back to Quest
          </Link>

          <Link
            to="/learning-path"
            className="inline-flex items-center justify-center min-h-[44px] rounded-md border border-outline-variant px-5 py-3 font-label text-xs uppercase tracking-wider text-text-secondary hover:text-text-primary transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base"
          >
            Back to World Map
          </Link>
        </div>
      </header>

      {resultsList.length > 0 && (
        <section aria-labelledby="quiz-review-heading" className="space-y-gutter-md min-w-0">
          <h2 id="quiz-review-heading" className="font-headline text-2xl text-text-primary">
            Battle Review
          </h2>

          <div className="space-y-gutter-md">
            {resultsList.map((entry, idx) => {
              const q = questionById.get(String(entry.questionId))
              const isCorrect = Boolean(entry.correct)

              return (
                <article
                  key={entry.questionId || idx}
                  className={`arcade-card p-gutter-lg space-y-3 border ${
                    isCorrect ? 'border-neon-emerald/40' : 'border-neon-crimson/40'
                  } min-w-0`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-label text-xs uppercase tracking-wider text-text-muted">
                      Question {q?.order ?? idx + 1}
                    </span>
                    <span
                      className={`font-label text-[11px] uppercase tracking-widest px-2.5 py-0.5 rounded-full border ${
                        isCorrect
                          ? 'border-neon-emerald bg-neon-emerald/15 text-neon-emerald'
                          : 'border-neon-crimson bg-neon-crimson/15 text-neon-crimson'
                      }`}
                    >
                      {isCorrect ? 'Correct' : 'Incorrect'}
                    </span>
                  </div>

                  {q?.prompt && <LessonBlocks body={q.prompt} />}

                  {!isCorrect && entry.explanation && (
                    <div className="rounded-md bg-surface-low border border-outline-variant/60 p-3 space-y-1">
                      <p className="font-label text-[11px] uppercase tracking-wider text-neon-gold">
                        Explanation
                      </p>
                      <p className="font-body text-sm text-text-secondary break-words">
                        <InlineText text={entry.explanation} />
                      </p>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        </section>
      )}
    </section>
  )
}
