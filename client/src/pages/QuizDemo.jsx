import { useState } from 'react'
import { InlineText, LessonBlocks } from '../components/LessonText'
import QuizResultView from '../components/QuizResultView'
import ReplayNoticeModal from '../components/ReplayNoticeModal'

const DEMO_MISSION = {
  id: 'demo-mission-1',
  slug: 'variables-data-types',
  title: 'Variables & Data Types',
  gameName: 'Memory Vaults',
  isBoss: false,
  requiredScore: 60,
}

const DEMO_QUESTIONS = [
  {
    id: 'demo-q1',
    order: 1,
    prompt: 'Which keyword should you use by default when declaring a variable whose binding will not be reassigned?',
    options: ['`var`', '`let`', '`const`', '`static`'],
  },
  {
    id: 'demo-q2',
    order: 2,
    prompt: 'What does the following code log to the console?\n\n```js\nlet score = 42;\nscore = score + 8;\nconsole.log(score);\n```',
    options: ['50', '42', '428', 'undefined'],
  },
]

const PASSED_RESULT = {
  attemptId: 'demo-attempt-pass',
  score: 2,
  total: 2,
  percent: 100,
  requiredScore: 60,
  passed: true,
  results: [
    { questionId: 'demo-q1', correct: true },
    { questionId: 'demo-q2', correct: true },
  ],
  completion: {
    newlyCompleted: true,
    alreadyCompleted: false,
    xpAwarded: 100,
    nextMission: {
      id: 'demo-mission-2',
      slug: 'operators',
      title: 'Operators',
      gameName: 'Logic Gates',
    },
  },
}

const PASSED_REPLAY_RESULT = {
  attemptId: 'demo-attempt-replay',
  score: 2,
  total: 2,
  percent: 100,
  requiredScore: 60,
  passed: true,
  results: [
    { questionId: 'demo-q1', correct: true },
    { questionId: 'demo-q2', correct: true },
  ],
  completion: {
    newlyCompleted: false,
    alreadyCompleted: true,
    xpAwarded: 0,
    nextMission: {
      id: 'demo-mission-2',
      slug: 'operators',
      title: 'Operators',
      gameName: 'Logic Gates',
    },
  },
}

const FAILED_RESULT = {
  attemptId: 'demo-attempt-fail',
  score: 1,
  total: 2,
  percent: 50,
  requiredScore: 60,
  passed: false,
  results: [
    { questionId: 'demo-q1', correct: true },
    {
      questionId: 'demo-q2',
      correct: false,
      explanation: 'Because `score` is declared with `let`, it can be reassigned. Adding `8` to `42` produces `50`.',
    },
  ],
  completion: {
    newlyCompleted: false,
    alreadyCompleted: false,
    xpAwarded: 0,
    nextMission: null,
  },
}

export default function QuizDemo() {
  const [mode, setMode] = useState('question')
  const [selected, setSelected] = useState(2)
  const q = DEMO_QUESTIONS[1]

  return (
    <div className="space-y-gutter-lg min-w-0 overflow-x-hidden">
      <div
        role="region"
        aria-label="Quiz Demo Fixture Switcher"
        className="arcade-card p-3 flex flex-wrap items-center gap-2"
      >
        <span className="font-label text-[10px] uppercase tracking-widest text-neon-gold px-2">
          Dev Fixtures:
        </span>
        {[
          { key: 'question', label: 'Question Screen' },
          { key: 'replayModal', label: 'Replay Modal' },
          { key: 'passed', label: 'Passed (+XP)' },
          { key: 'replay', label: 'Passed (Replay)' },
          { key: 'failed', label: 'Failed Result' },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setMode(item.key)}
            aria-pressed={mode === item.key}
            className={`font-label text-[11px] uppercase px-3 py-1.5 rounded border transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan ${
              mode === item.key
                ? 'border-neon-cyan bg-neon-cyan/15 text-neon-cyan'
                : 'border-outline-variant text-text-secondary hover:text-text-primary'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {mode === 'question' && (
        <section className="arcade-card p-gutter-lg sm:p-gutter-xl space-y-gutter-lg min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-label text-xs uppercase tracking-widest text-neon-gold">
              {DEMO_MISSION.gameName} — {DEMO_MISSION.title}
            </p>
            <span className="font-label text-xs uppercase tracking-wider text-neon-cyan tabular-nums">
              Question 2 of 5
            </span>
          </div>

          <div
            role="progressbar"
            aria-label="Demo quiz progress"
            aria-valuenow={2}
            aria-valuemin={1}
            aria-valuemax={5}
            className="h-2.5 w-full rounded-full bg-surface-highest overflow-hidden"
          >
            <div className="h-full bg-neon-cyan" style={{ width: '40%' }} />
          </div>

          <h1 className="font-headline text-xl sm:text-2xl text-text-primary">
            Question 2 of 5
          </h1>

          <LessonBlocks body={q.prompt} />

          <fieldset className="space-y-3 min-w-0">
            <legend className="font-label text-xs uppercase tracking-wider text-text-muted mb-2">
              Choose one answer
            </legend>
            <div className="grid grid-cols-1 gap-3">
              {q.options.map((opt, idx) => (
                <label
                  key={idx}
                  className={`flex items-start gap-3 min-h-[44px] p-3.5 rounded-md border cursor-pointer ${
                    selected === idx
                      ? 'border-neon-cyan bg-neon-cyan/15 text-text-primary'
                      : 'border-outline-variant bg-surface-low text-text-secondary'
                  }`}
                >
                  <input
                    type="radio"
                    name="demo-q"
                    checked={selected === idx}
                    onChange={() => setSelected(idx)}
                    className="mt-1 h-4 w-4 shrink-0 accent-neon-cyan"
                  />
                  <span className="font-body text-sm sm:text-base break-words">
                    <InlineText text={opt} />
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </section>
      )}

      {mode === 'replayModal' && (
        <ReplayNoticeModal
          onConfirm={() => setMode('question')}
          onCancel={() => setMode('question')}
        />
      )}

      {mode === 'passed' && (
        <QuizResultView
          mission={DEMO_MISSION}
          result={PASSED_RESULT}
          questions={DEMO_QUESTIONS}
          onRetry={() => setMode('question')}
          backToQuestPath="/dev/mission-demo"
        />
      )}

      {mode === 'replay' && (
        <QuizResultView
          mission={DEMO_MISSION}
          result={PASSED_REPLAY_RESULT}
          questions={DEMO_QUESTIONS}
          onRetry={() => setMode('question')}
          backToQuestPath="/dev/mission-demo"
        />
      )}

      {mode === 'failed' && (
        <QuizResultView
          mission={DEMO_MISSION}
          result={FAILED_RESULT}
          questions={DEMO_QUESTIONS}
          onRetry={() => setMode('question')}
          backToQuestPath="/dev/mission-demo"
        />
      )}
    </div>
  )
}
