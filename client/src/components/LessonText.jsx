import { parseInlineSegments, parseLessonBody } from '../utils/lessonText'

export function InlineSegments({ segments }) {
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

export function InlineText({ text }) {
  const segments = parseInlineSegments(text)
  return <InlineSegments segments={segments} />
}

export function LessonBlocks({ body }) {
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
