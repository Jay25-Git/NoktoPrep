'use client'

import { useEffect, useState } from 'react'

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

/** Registers the service worker and offers "Install app" (or iPhone instructions) until installed. */
export default function PwaSetup() {
  const [prompt, setPrompt] = useState<BIPEvent | null>(null)
  const [installed, setInstalled] = useState(true)
  const [ios, setIos] = useState(false)
  const [showHelp, setShowHelp] = useState(false)

  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {})
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
    setInstalled(standalone)
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone)
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setPrompt(e as BIPEvent)
    }
    const onInstalled = () => {
      setInstalled(true)
      setPrompt(null)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  if (installed || (!prompt && !ios)) return null
  return (
    <>
      <button
        type="button"
        className="install-btn"
        onClick={async () => {
          if (prompt) {
            await prompt.prompt()
            const { outcome } = await prompt.userChoice
            if (outcome === 'accepted') setInstalled(true)
            setPrompt(null)
          } else setShowHelp(true)
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden><path d="M12 3v12M7 10l5 5 5-5M5 21h14" /></svg>
        Install app
      </button>
      {showHelp && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="ios-h" onClick={() => setShowHelp(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h2 id="ios-h">Add to Home Screen<span className="dot" aria-hidden /></h2>
            <ol className="steps">
              <li>Open this page in <b>Safari</b>.</li>
              <li>Tap the <b>Share</b> button (square with an arrow).</li>
              <li>Scroll and tap <b>Add to Home Screen</b>, then <b>Add</b>.</li>
            </ol>
            <p className="note">On iPhone, notifications only work after you open NoktoPrep from the Home Screen icon.</p>
            <div className="sheetfoot"><button type="button" className="go" onClick={() => setShowHelp(false)}>Got it</button></div>
          </div>
        </div>
      )}
    </>
  )
}
