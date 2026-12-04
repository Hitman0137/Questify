export default function AuthLoadingScreen() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-[40vh] flex items-center justify-center"
    >
      <p className="font-label text-xs tracking-widest uppercase text-neon-cyan animate-pulse drop-shadow-[0_0_10px_rgba(34,211,238,0.65)]">
        Verifying Hero Session...
      </p>
    </div>
  )
}
