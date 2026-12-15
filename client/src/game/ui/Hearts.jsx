import { getHeartsState } from './visualHelpers'

/**
 * Purely presentational Hearts display (no network, no storage, no game logic).
 */
export default function Hearts({ lives = 3, maxLives = 3, className = '' }) {
  const hearts = getHeartsState(lives, maxLives)
  const activeCount = hearts.filter(Boolean).length

  return (
    <div
      className={`inline-flex items-center gap-1 ${className}`}
      aria-label={`Lives: ${activeCount} of ${hearts.length}`}
    >
      {hearts.map((full, idx) => (
        <span
          key={idx}
          aria-hidden="true"
          className="inline-block w-4 h-4 border border-[#1B1F1A]"
          style={{
            backgroundColor: full ? '#D9344A' : '#2F3A25',
            boxShadow: full ? 'inset 2px 2px 0 #FF8FA3, inset -2px -2px 0 #8E1F34' : 'none',
          }}
        />
      ))}
    </div>
  )
}
