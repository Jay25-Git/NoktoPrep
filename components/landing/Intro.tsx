'use client'

import { useEffect, useState } from 'react'

const KEY = 'np-intro-seen'
const LETTERS = 'NoktoPrep'.split('')
// Hand-placed scatter (fixed so server and browser render the same): [left %, top %, tilt deg, delay order]
const SPOTS: [number, number, number, number][] = [
  [4, 7, -8, 0], [31, 3, 5, 3], [61, 11, -4, 6], [83, 4, 9, 1],
  [2, 43, 6, 5], [85, 39, -7, 2], [15, 76, -5, 7], [64, 73, 7, 4],
]
const TILES = [
  { c: '#b08d57', t: '6:00', ap: 'am', n: 'Wake up' },
  { c: '#4f6577', t: '6:30', ap: 'am', n: 'Gym' },
  { c: '#2da44e', t: '8', ap: 'am', n: 'Drink water' },
  { c: '#c2416b', t: '9', ap: 'am', n: 'Solve 1 LeetCode' },
  { c: '#8c1c3a', t: '11', ap: 'am', n: 'Deep work' },
  { c: '#8e5a7a', t: '4', ap: 'pm', n: 'Open source PR' },
  { c: '#c76b4e', t: '8', ap: 'pm', n: 'Coding contest' },
  { c: '#6a5acd', t: '10', ap: 'pm', n: 'Read 20 pages' },
]

/**
 * Opening motion: grid draws in → wordmark rises letter by letter → burgundy dot drops and settles →
 * tiles flash in → the curtain wipes up to reveal the page. ~3s, once per browser session, skippable,
 * and skipped entirely for people who prefer reduced motion.
 */
export default function Intro() {
  const [state, setState] = useState<'checking' | 'playing' | 'leaving' | 'done'>('checking')

  useEffect(() => {
    let seen = false
    const force = new URLSearchParams(window.location.search).has('intro')
    try {
      seen = !force && sessionStorage.getItem(KEY) === '1'
    } catch {}
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (seen || (reduce && !force)) {
      setState('done')
      return
    }
    setState('playing')
    document.documentElement.classList.add('intro-lock')
    const t1 = setTimeout(() => setState('leaving'), 4250)
    const t2 = setTimeout(() => {
      try {
        sessionStorage.setItem(KEY, '1')
      } catch {}
      setState('done')
      document.documentElement.classList.remove('intro-lock')
    }, 5000)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
      document.documentElement.classList.remove('intro-lock')
    }
  }, [])

  const skip = () => {
    try {
      sessionStorage.setItem(KEY, '1')
    } catch {}
    setState('leaving')
    setTimeout(() => {
      setState('done')
      document.documentElement.classList.remove('intro-lock')
    }, 650)
  }

  if (state === 'done') return null
  // While checking, cover the page so it doesn't flash before the intro (no-JS users never see this).
  return (
    <div className={`intro ${state}`} aria-hidden={state !== 'playing'} role="presentation">
      <div className="intro-grid">
        {Array.from({ length: 12 }, (_, i) => <span key={`v${i}`} className="ig-v" style={{ left: `${(i + 1) * 8}%`, animationDelay: `${i * 35}ms` }} />)}
        {Array.from({ length: 8 }, (_, i) => <span key={`h${i}`} className="ig-h" style={{ top: `${(i + 1) * 11}%`, animationDelay: `${120 + i * 35}ms` }} />)}
      </div>
      <div className="intro-tiles">
        {TILES.map((x, i) => (
          <span key={i} style={{ ['--c' as string]: x.c, ['--r' as string]: `${SPOTS[i][2]}deg`, animationDelay: `${1700 + SPOTS[i][3] * 150}ms`, left: `${SPOTS[i][0]}%`, top: `${SPOTS[i][1]}%` }}>
            <i className={i % 3 !== 2 ? 'ck on' : 'ck'} style={{ animationDelay: `${2300 + SPOTS[i][3] * 150}ms` }} />
            <b>{x.t}<small>{x.ap}</small></b>
            <em>{x.n}</em>
          </span>
        ))}
      </div>
      <div className="intro-mark">
        <h1 aria-label="NoktoPrep">
          {LETTERS.map((l, i) => (
            <span key={i} style={{ animationDelay: `${500 + i * 90}ms` }}>{l}</span>
          ))}
          <i className="intro-dot" />
        </h1>
        <p>Plan your days · keep your streaks</p>
        <div className="intro-bar"><span /></div>
      </div>
      {state === 'playing' && (
        <button type="button" className="intro-skip" onClick={skip}>
          Skip intro
        </button>
      )}
    </div>
  )
}
