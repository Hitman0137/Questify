// TEMPORARY Day 2 theme verification page — to be removed in a later phase.
export default function ThemePreview() {
  return (
    <section className="flex flex-col gap-gutter-xl">
      <div>
        <span className="inline-block px-gutter-sm py-gutter-xs rounded-full bg-tertiary-container text-neon-gold font-label text-xs mb-gutter-sm">
          TEMPORARY THEME PREVIEW
        </span>
        <h1 className="font-headline text-4xl font-bold text-text-primary">
          Questify Neon Arcade Theme
        </h1>
        <p className="font-body text-base text-text-secondary mt-gutter-sm max-w-2xl">
          Body copy uses clean Inter for effortless reading during JavaScript lessons, while
          headings use Pixelify Sans and HUD badges use Silkscreen.
        </p>
      </div>

      <article className="arcade-card p-gutter-lg flex flex-col gap-gutter-md max-w-xl">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-2xl font-bold text-text-primary">
            Quest 1: Memory Vaults
          </h2>
          <span className="px-gutter-sm py-gutter-xs rounded-full bg-secondary-container text-surface-lowest font-label text-xs">
            +100 XP
          </span>
        </div>

        <p className="font-body text-sm text-text-secondary">
          Sample Quest card using dark tonal surfaces, cyan neon border glow, and crisp code blocks:
        </p>

        <pre className="p-gutter-md rounded-md bg-surface-lowest border border-outline-variant font-code text-xs text-neon-emerald overflow-x-auto">
          <code>{`const heroName = "Nova";\nlet heroLevel = 1;`}</code>
        </pre>

        <div className="flex flex-col gap-gutter-xs">
          <div className="flex justify-between font-label text-xs text-text-secondary">
            <span>LV. 4 HERO XP</span>
            <span className="text-neon-gold tabular-nums">320 / 500 XP</span>
          </div>
          <div className="xp-bar-track h-3 w-full">
            <div className="xp-bar-fill h-full w-2/3" />
          </div>
        </div>

        <div className="flex flex-wrap gap-gutter-md pt-gutter-sm">
          <button
            type="button"
            className="arcade-btn px-gutter-lg py-gutter-sm bg-primary text-on-primary text-xs cursor-pointer"
          >
            ENTER QUEST ARENA
          </button>
          <button
            type="button"
            className="px-gutter-lg py-gutter-sm rounded-md bg-surface-high text-text-primary border border-outline-variant font-label text-xs hover:border-neon-cyan cursor-pointer"
          >
            ASK AI GUIDE
          </button>
          <button
            type="button"
            disabled
            className="px-gutter-lg py-gutter-sm rounded-md bg-surface-highest text-text-muted font-label text-xs opacity-60 cursor-not-allowed"
          >
            LOCKED
          </button>
        </div>
      </article>
    </section>
  )
}
