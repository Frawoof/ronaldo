import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'


export interface SortOption<TValue extends string> {
  value: TValue
  label: string
  icon: string
}


interface SortSelectProps<TValue extends string> {
  options: SortOption<TValue>[]
  value: TValue
  onChange: (value: TValue) => void
}


/** Ô chọn cách sắp xếp, tự vẽ thay cho <select> mặc định (trên Windows nhìn rất thô). */
export function SortSelect<TValue extends string>({ options, value, onChange }: SortSelectProps<TValue>) {
  const [isOpen, setIsOpen] = useState(false)
  const [highlightIndex, setHighlightIndex] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const listId = useId()

  const selectedOption = options.find((option) => option.value === value) ?? options[0]


  // Bấm ra ngoài thì đóng
  useEffect(() => {
    if (!isOpen) {
      return
    }

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    document.addEventListener('pointerdown', closeOnOutsideClick)

    return () => document.removeEventListener('pointerdown', closeOnOutsideClick)
  }, [isOpen])


  const open = () => {
    setHighlightIndex(options.findIndex((option) => option.value === value))
    setIsOpen(true)
  }


  const choose = (nextValue: TValue) => {
    onChange(nextValue)
    setIsOpen(false)
    buttonRef.current?.focus()
  }


  const handleKeyDown = (event: KeyboardEvent) => {
    if (!isOpen) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
        event.preventDefault()
        open()
      }

      return
    }

    if (event.key === 'Escape') {
      event.preventDefault()
      setIsOpen(false)
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      setHighlightIndex((index) => (index + 1) % options.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setHighlightIndex((index) => (index - 1 + options.length) % options.length)
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      choose(options[highlightIndex].value)
    } else if (event.key === 'Tab') {
      setIsOpen(false)
    }
  }


  return (
    <div ref={containerRef} className="relative flex shrink-0 items-center gap-2 text-sm" onKeyDown={handleKeyDown}>
      <span className="hidden text-slate-500 sm:inline dark:text-slate-400">Sắp xếp</span>

      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listId}
        aria-label={`Sắp xếp: ${selectedOption.label}`}
        onClick={() => (isOpen ? setIsOpen(false) : open())}
        className={`group inline-flex h-9 items-center gap-2 rounded-full border bg-white pl-3 pr-2.5 font-medium text-slate-700 shadow-sm transition-all duration-200 hover:-translate-y-px hover:border-gold/60 hover:shadow-md hover:shadow-gold/10 active:translate-y-0 active:scale-[0.97] dark:bg-night-900 dark:text-slate-200 ${
          isOpen ? 'border-gold ring-2 ring-gold/25' : 'border-slate-300 dark:border-night-700'
        }`}
      >
        <span aria-hidden="true" className="text-base leading-none">{selectedOption.icon}</span>
        <span className="hidden sm:inline">{selectedOption.label}</span>

        <svg
          viewBox="0 0 20 20"
          aria-hidden="true"
          className={`size-4 text-slate-400 transition-transform duration-300 group-hover:text-gold ${isOpen ? 'rotate-180 text-gold' : ''}`}
        >
          <path d="M5 7.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {isOpen && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Sắp xếp"
          className="dropdown-in absolute right-0 top-full z-40 mt-2 w-56 origin-top-right overflow-hidden rounded-2xl border border-slate-200 bg-white/95 p-1.5 shadow-xl shadow-black/10 backdrop-blur-md dark:border-night-700 dark:bg-night-900/95 dark:shadow-black/40"
        >
          {options.map((option, index) => {
            const isSelected = option.value === value
            const isHighlighted = index === highlightIndex

            return (
              <li
                key={option.value}
                role="option"
                aria-selected={isSelected}
                onPointerEnter={() => setHighlightIndex(index)}
                onClick={() => choose(option.value)}
                style={{ animationDelay: `${index * 35}ms` }}
                className={`dropdown-item flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 transition-colors duration-150 ${
                  isHighlighted ? 'bg-gold/12 text-gold-dark dark:bg-gold/10 dark:text-gold' : 'text-slate-700 dark:text-slate-200'
                } ${isSelected ? 'font-semibold' : ''}`}
              >
                <span
                  aria-hidden="true"
                  className={`grid size-7 place-items-center rounded-lg text-base transition-transform duration-200 ${
                    isHighlighted ? 'scale-110 bg-gold/20' : 'bg-slate-100 dark:bg-night-800'
                  }`}
                >
                  {option.icon}
                </span>

                <span className="flex-1">{option.label}</span>

                {isSelected && (
                  <svg viewBox="0 0 20 20" aria-hidden="true" className="size-4 text-gold">
                    <path d="M4.5 10.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
