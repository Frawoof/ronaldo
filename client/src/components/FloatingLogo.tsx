interface FloatingLogoProps {
  /**
   * floating: nổi ở góc trên bên trái, chỉ hiện trên điện thoại.
   * inline: nằm trong thanh trên cùng, chỉ hiện trên máy tính.
   */
  variant: 'floating' | 'inline'
  onClick: () => void
}


/**
 * Logo lơ lửng nhẹ. Bấm vào để về "Hôm nay".
 */
export function FloatingLogo({ variant, onClick }: FloatingLogoProps) {
  const isFloating = variant === 'floating'

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Ronaldo – về Hôm nay"
      title="Về Hôm nay"
      className={isFloating ? 'fixed left-3 top-3 z-40 lg:hidden' : 'block'}
      style={isFloating ? { marginTop: 'env(safe-area-inset-top)' } : undefined}
    >
      <span className="float-bob block">
        <span
          className={`glow-pulse flex items-center gap-2 rounded-full border border-white/40 bg-white/75 p-1.5 backdrop-blur-xl transition-transform duration-200 hover:scale-105 active:scale-95 dark:border-white/10 dark:bg-night-900/75 ${
            isFloating ? 'shadow-xl' : 'pr-4 shadow-lg'
          }`}
        >
          <img src="/favicon.svg" alt="" className="size-9 rounded-full" />
          {!isFloating && <span className="text-lg font-black italic tracking-tight text-gold">RONALDO</span>}
        </span>
      </span>
    </button>
  )
}
