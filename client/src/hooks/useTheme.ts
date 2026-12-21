import { useEffect, useState } from 'react'


export type Theme = 'dark' | 'light'

const storageKey = 'ronaldo.theme'


/**
 * Mặc định tối. Người dùng đổi thì lưu lại cho lần sau.
 */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(readSavedTheme)

  useEffect(() => {
    applyTheme(theme)
    localStorage.setItem(storageKey, theme)
  }, [theme])

  const toggleTheme = () => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))

  return { theme, toggleTheme }
}


export function readSavedTheme(): Theme {
  return localStorage.getItem(storageKey) === 'light' ? 'light' : 'dark'
}


export function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle('dark', theme === 'dark')

  const themeColor = theme === 'dark' ? '#0b0f14' : '#f6f7f9'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeColor)
}
