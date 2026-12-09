import { useState } from 'react'
import { Link } from 'react-router-dom'
import { parseLessonBody } from '../utils/lessonText'
import { shapeMissionForDisplay } from '../utils/missionUtils'

function InlineSegments({ segments }) {
  return segments.map((seg, idx) =>
    seg.type === 'code' ? (
      <code
        key={idx}
        className="font-code text-xs sm:text-sm px-1.5 py-0.5 rounded bg-surface-highest/80 text-neon-cyan border border-outline-variant/50 break-words"
      >
        {seg.text}
      </code>
    ) : (
      <span key={idx}>{seg.text}</span>
    )
  )
}

function LessonBlocks({ body }) {
  const blocks = parseLessonBody(body)

  return (
    <div className="space-y-3 min-w-0">
      {blocks.map((block, idx) => {
        if (block.type === 'code') {
          return (
            <pre
              key={idx}
              className="w-full max-w-full overflow-x-auto rounded-md bg-surface-lowest border border-outline-variant/70 p-4 font-code text-xs sm:text-sm text-neon-emerald"
            >
              <code>{block.code}</code>
            </pre>
          )
        }

        if (block.type === 'list') {
          return (
            <ul
              key={idx}
              className="list-disc pl-5 space-y-1.5 font-body text-sm sm:text-base text-text-secondary break-words"
            >
              {block.items.map((itemSegments, itemIdx) => (
                <li key={itemIdx} className="break-words">
                  <InlineSegments segments={itemSegments} />
                </li>
              ))}
            </ul>
          )
        }

        return (
          <p
            key={idx}
            className="font-body text-sm sm:text-base text-text-secondary break-words"
          >
            <InlineSegments segments={block.segments} />
          </p>
        )
      })}
    </div>
  )
}

export default function MissionDetailView({ mission: rawMission }) {
  const mission = shapeMissionForDisplay(rawMission)
  const [showHint, setShowHint] = useState(false)

  const isBoss = mission.isBoss
  const isCompleted = mission.status === 'completed'

  return (
    <article className="space-y-gutter-xl overflow-x-hidden min-w-0">
      <div>
        <Link
          to="/learning-path"
          className="inline-flex items-center gap-2 font-label text-xs uppercase tracking-wider text-neon-cyan nav-link-glow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base rounded"
        >
          <span aria-hidden="true">&larr;</span> Back to World Map
        </Link>
      </div>

      <header className="arcade-card p-gutter-lg sm:p-gutter-xl space-y-4 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {mission.world && (mission.world.name || mission.world.gameName) && (
            <span className="font-label text-[11px] uppercase tracking-widest text-neon-gold">
              {mission.world.order ? `World ${mission.world.order}: ` : ''}
              {mission.world.gameName || mission.world.name}
              {mission.world.gameName &&
              mission.world.name &&
              mission.world.gameName !== mission.world.name
                ? ` (${mission.world.name})`
                : ''}
            </span>
          )}

          {isBoss && (
            <span className="font-label text-[10px] uppercase tracking-widest px-2.5 py-0.5 rounded-full border border-neon-magenta bg-neon-magenta/15 text-neon-magenta">
              Boss Battle
            </span>
          )}

          <span
            className={`font-label text-[10px] uppercase tracking-widest px-2.5 py-0.5 rounded-full border ${
              isCompleted
                ? 'border-neon-emerald bg-neon-emerald/15 text-neon-emerald'
                : 'border-neon-cyan bg-neon-cyan/15 text-neon-cyan'
            }`}
          >
            {isCompleted ? 'Completed' : 'Unlocked'}
          </span>
        </div>

        <div className="space-y-1 min-w-0">
          {mission.gameName && (
            <p className="font-label text-xs uppercase tracking-wider text-text-muted break-words">
              {mission.gameName}
            </p>
          )}
          <h1 className="font-headline text-3xl sm:text-4xl text-text-primary drop-shadow-[0_0_14px_rgba(34,211,238,0.28)] break-words">
            {mission.title}
          </h1>
        </div>

        {mission.description && (
          <p className="font-body text-sm sm:text-base text-text-secondary break-words">
            {mission.description}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-4 pt-1 font-label text-xs">
          <span className="text-neon-gold tabular-nums">+{mission.xpReward} XP</span>
          <span className="text-text-secondary tabular-nums">
            Required score: {mission.requiredScore}%
          </span>
        </div>

        {mission.topicTags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {mission.topicTags.map((tag) => (
              <span
                key={tag}
                className="font-code text-[11px] px-2.5 py-0.5 rounded bg-surface-highest/80 text-text-secondary border border-outline-variant/60 break-words"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </header>

      <section aria-labelledby="lesson-sections-heading" className="space-y-gutter-md min-w-0">
        <h2
          id="lesson-sections-heading"
          className="font-headline text-2xl text-text-primary"
        >
          Quest Briefing
        </h2>

        {mission.lessonSections.length === 0 ? (
          <div className="arcade-card p-gutter-lg">
            <p className="font-body text-sm text-text-secondary">
              Lesson coming soon.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-gutter-md">
            {mission.lessonSections.map((section, index) => (
              <section
                key={`${section.heading}-${index}`}
                className="arcade-card p-gutter-lg space-y-2 min-w-0"
              >
                <h3 className="font-headline text-xl text-neon-cyan break-words">
                  {section.heading}
                </h3>
                {section.isOutline ? (
                  <p className="font-label text-xs uppercase tracking-wider text-neon-gold">
                    Lesson coming soon
                  </p>
                ) : (
                  <LessonBlocks body={section.body} />
                )}
              </section>
            ))}
          </div>
        )}
      </section>

      {mission.exercise && (
        <section aria-labelledby="exercise-heading" className="space-y-gutter-md min-w-0">
          <h2 id="exercise-heading" className="font-headline text-2xl text-text-primary">
            Practice Exercise
          </h2>

          <div className="arcade-card p-gutter-lg space-y-4 min-w-0">
            {mission.exercise.prompt && (
              <p className="font-body text-sm sm:text-base text-text-primary break-words">
                {mission.exercise.prompt}
              </p>
            )}

            {mission.exercise.starterCode && (
              <pre className="w-full max-w-full overflow-x-auto rounded-md bg-surface-lowest border border-outline-variant/70 p-4 font-code text-xs sm:text-sm text-neon-emerald">
                <code>{mission.exercise.starterCode}</code>
              </pre>
            )}

            {mission.exercise.hint && (
              <div className="space-y-2">
                <button
                  type="button"
                  aria-expanded={showHint}
                  onClick={() => setShowHint((prev) => !prev)}
                  className="font-label text-xs uppercase tracking-wider px-3.5 py-2 rounded-md border border-neon-cyan/60 text-neon-cyan hover:bg-neon-cyan/10 transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base"
                >
                  {showHint ? 'Hide hint' : 'Show hint'}
                </button>

                {showHint && (
                  <p
                    role="status"
                    aria-live="polite"
                    className="font-body text-sm text-text-secondary rounded-md bg-surface-low border border-outline-variant/50 p-3 break-words"
                  >
                    {mission.exercise.hint}
                  </p>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      <section aria-label="Boss Battle Quiz" className="arcade-card p-gutter-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-headline text-xl text-text-primary">Boss Battle</h2>
          <p className="font-body text-xs sm:text-sm text-text-secondary">
            Quiz challenges unlock in the next phase.
          </p>
        </div>

        <button
          type="button"
          disabled
          aria-disabled="true"
          className="arcade-btn bg-surface-highest text-text-muted text-xs uppercase px-5 py-3 opacity-60 cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan"
        >
          Start quiz (Coming soon)
        </button>
      </section>
    </article>
  )
}
