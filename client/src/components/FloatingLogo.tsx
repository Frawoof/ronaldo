/**
 * Logo nổi ở góc trên bên trái, lơ lửng nhẹ. Bấm vào để về "Hôm nay".
 */
export function FloatingLogo({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Ronaldo – về Hôm nay"
      title="Về Hôm nay"
      className="fixed left-3 top-3 z-40 lg:left-5 lg:top-5"
      style={{ marginTop: 'env(safe-area-inset-top)' }}
    >
      <span className="float-bob block">
        <span className="glow-pulse flex items-center gap-2 rounded-full border border-white/40 bg-white/75 p-1.5 pr-1.5 shadow-xl backdrop-blur-xl transition-transform duration-200 hover:scale-105 active:scale-95 lg:pr-4 dark:border-white/10 dark:bg-night-900/75">
          <img src="/favicon.svg" alt="" className="size-9 rounded-full" />
          <span className="hidden text-lg font-black italic tracking-tight text-gold lg:inline">RONALDO</span>
        </span>
      </span>
    </button>
  )
}
