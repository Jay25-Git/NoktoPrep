'use client'

import { useEffect, useState } from 'react'

type Theme = 'light' | 'dark'
const KEY = 'np-theme'

/** Runs before the page paints (inlined in layout.tsx) so there's no flash of the wrong theme. */
export const themeBootScript = `try{var t=localStorage.getItem('${KEY}');if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.dataset.theme=t;sessionStorage.removeItem('np-busy')}catch(e){document.documentElement.dataset.theme='light'}`

export default function ThemeToggle({ className = '' }: { className?: string }) {
  const [theme, setTheme] = useState<Theme | null>(null)

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')
  }, [])

  const flip = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    try {
      localStorage.setItem(KEY, next)
    } catch {}
    const meta = document.querySelector('meta[name="theme-color"]')
    meta?.setAttribute('content', next === 'dark' ? '#0c0c14' : '#ffffff')
    setTheme(next)
  }

  const dark = theme === 'dark'
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      className={`theme-switch${dark ? ' on' : ''} ${className}`}
      onClick={flip}
      aria-label="Dark mode"
      title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      <span className="ts-knob" aria-hidden>
        {dark ? (
          <svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /></svg>
        ) : (
          <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.6" /><path d="M12 3v1.8M12 19.2V21M3 12h1.8M19.2 12H21M5.6 5.6l1.3 1.3M17.1 17.1l1.3 1.3M5.6 18.4l1.3-1.3M17.1 6.9l1.3-1.3" /></svg>
        )}
      </span>
    </button>
  )
}
