'use client'

import { useEffect, useRef } from 'react'

/**
 * NOK — NoktoPrep's mascot. A little burgundy ball that lives on the page:
 * looks at the pointer, glances when you scroll, hops onto tiles and cards and rolls along them,
 * sits on the "Ask AI" button when it's home, and reacts to the AI (think / happy).
 *
 * Talk to it from anywhere:  window.dispatchEvent(new CustomEvent('nok', { detail: 'think' | 'happy' | 'idle' }))
 */
type Mood = 'idle' | 'think' | 'happy' | 'sleep'
type Anchor = { el: Element | null; kind: 'el' | 'floor' }

const BOXES = '.tile, .card, .hero, .dcard, .goal, .st-kpi, .lx-panel, .lx-extra, .lx-plan, .lx-tile, .ai-ask, .lc'
const HOME = '.ai-fab'

export default function Nok({ onClick, label = 'NOK, your planning buddy' }: { onClick?: () => void; label?: string }) {
  const wrap = useRef<HTMLDivElement>(null)
  const ball = useRef<HTMLButtonElement>(null)
  const skin = useRef<HTMLSpanElement>(null)
  const face = useRef<HTMLSpanElement>(null)
  const shadow = useRef<HTMLSpanElement>(null)
  const clickRef = useRef(onClick)
  clickRef.current = onClick

  useEffect(() => {
    const W = wrap.current!
    const B = ball.current!
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const small = () => innerWidth <= 700
    const R = () => (small() ? 17 : 21)

    // ---------- state ----------
    let anchor: Anchor = { el: null, kind: 'floor' }
    let fx = 0.5 // position along the anchor's top edge (0..1)
    let x = innerWidth - 90
    let y = innerHeight - 20 // ball bottom point
    let rot = 0
    // crouch → hop (in the air) → land (squash) → bounce (tiny rebound) → rest
    let mode: 'rest' | 'crouch' | 'hop' | 'land' | 'bounce' | 'roll' = 'rest'
    let hop = { sx: 0, sy: 0, t: 0, dur: 600, h: 60 }
    let phaseUntil = 0
    let stretch = 0 // -1 squash … +1 stretch, from vertical speed
    let roll = { from: 0, to: 0, t: 0, dur: 1000 }
    let restUntil = performance.now() + 2500
    let atHome = true
    let mood: Mood = 'idle'
    let moodUntil = 0
    let lastActive = performance.now()
    let mouse = { x: -1, y: -1, at: 0 }
    let scrollDir = 0
    let scrollAt = 0
    let lastScrollY = scrollY
    let squashUntil = 0
    let raf = 0
    let blinkAt = performance.now() + 2000

    const setMood = (m: Mood, ms = 0) => {
      mood = m
      moodUntil = ms ? performance.now() + ms : 0
      W.dataset.mood = m
    }

    const visible = (r: DOMRect) => r.width > 60 && r.top > 70 && r.top < innerHeight - 40 && r.left > -10 && r.right < innerWidth + 10
    const homeAnchor = (): Anchor => {
      const fab = document.querySelector(HOME)
      if (fab && visible(fab.getBoundingClientRect())) return { el: fab, kind: 'el' }
      return { el: null, kind: 'floor' }
    }
    const sheetAnchor = (): Anchor | null => {
      const s = document.querySelector('.ai-sheet.on')
      return s ? { el: s, kind: 'el' } : null
    }
    const pointOf = (a: Anchor, f: number) => {
      if (a.kind === 'floor' || !a.el || !a.el.isConnected) {
        const w = small() ? 120 : 200
        const left = innerWidth - w - 24
        return { x: left + f * w, y: innerHeight - (small() ? 84 : 14), ok: true }
      }
      const r = a.el.getBoundingClientRect()
      const pad = R() + 4
      const left = r.left + pad
      const width = Math.max(1, r.width - pad * 2)
      return { x: left + f * width, y: r.top + 1, ok: visible(r) }
    }

    const hopTo = (a: Anchor, f: number, crouch = true) => {
      anchor = a
      fx = f
      startJump(crouch)
    }
    const startJump = (crouch: boolean) => {
      const p = pointOf(anchor, fx)
      const d = Math.hypot(p.x - x, p.y - y)
      const up = Math.max(0, y - p.y) // extra height needed to get onto something higher
      hop = { sx: x, sy: y, t: 0, dur: Math.min(820, 300 + Math.sqrt(d) * 16), h: Math.min(220, 34 + d * 0.22 + up * 0.9) }
      if (crouch) {
        mode = 'crouch'
        phaseUntil = performance.now() + 130
      } else mode = 'hop'
    }
    const rollTo = (f: number) => {
      const a = pointOf(anchor, fx)
      const b = pointOf(anchor, f)
      roll = { from: fx, to: f, t: 0, dur: Math.max(520, Math.abs(b.x - a.x) * 11) }
      mode = 'roll'
    }

    const pickBox = () => {
      const all = Array.from(document.querySelectorAll(BOXES)).filter((el) => {
        const r = el.getBoundingClientRect()
        return visible(r) && r.width > 120 && !el.closest('.ai-sheet, .modal, .detail.on')
      })
      return all.length ? all[Math.floor(Math.random() * all.length)] : null
    }

    // ---------- decide what to do next ----------
    const nextMove = (now: number) => {
      const sheet = sheetAnchor()
      if (sheet && anchor.el !== sheet.el) return hopTo(sheet, 0.88)
      if (sheet) {
        restUntil = now + 1500
        return
      }
      if (reduce) {
        const h = homeAnchor()
        if (anchor.el !== h.el || anchor.kind !== h.kind) hopTo(h, 0.5)
        restUntil = now + 4000
        return
      }
      if (atHome) {
        if (Math.random() < 0.7) {
          const box = pickBox()
          if (box) {
            atHome = false
            return hopTo({ el: box, kind: 'el' }, 0.15 + Math.random() * 0.7)
          }
        }
        // small roll on the home spot
        rollTo(Math.min(0.9, Math.max(0.1, fx + (Math.random() - 0.5) * 0.6)))
        return
      }
      const r = Math.random()
      if (r < 0.45) return rollTo(Math.random() < 0.5 ? 0.08 + Math.random() * 0.2 : 0.72 + Math.random() * 0.2)
      if (r < 0.65) {
        const box = pickBox()
        if (box && box !== anchor.el) return hopTo({ el: box, kind: 'el' }, 0.2 + Math.random() * 0.6)
      }
      atHome = true
      hopTo(homeAnchor(), 0.5)
    }

    // ---------- frame loop ----------
    let last = performance.now()
    const frame = (now: number) => {
      const dt = Math.min(48, now - last)
      last = now
      const r = R()
      const prevX = x

      // keep home pointing at the right thing (the FAB can appear/disappear)
      if (atHome && mode === 'rest') {
        const h = sheetAnchor() ?? homeAnchor()
        if (h.el !== anchor.el || h.kind !== anchor.kind) hopTo(h, 0.5)
      }
      // our box scrolled away or was removed → go home
      if (mode === 'rest' && anchor.kind === 'el' && (!anchor.el?.isConnected || !pointOf(anchor, fx).ok) && !anchor.el?.classList.contains('ai-sheet')) {
        atHome = true
        hopTo(homeAnchor(), 0.5)
      }

      stretch = 0
      if (mode === 'crouch') {
        // wind up: squash down before take-off
        stretch = -1
        if (now > phaseUntil) {
          hop.sx = x
          hop.sy = y
          mode = 'hop'
        }
      } else if (mode === 'hop') {
        hop.t = Math.min(1, hop.t + dt / hop.dur)
        const t = hop.t
        const p = pointOf(anchor, fx)
        // horizontal speed is constant, height is a gravity parabola → reads as a real jump, not a glide
        x = hop.sx + (p.x - hop.sx) * t
        y = hop.sy + (p.y - hop.sy) * t - hop.h * 4 * t * (1 - t)
        const vy = Math.abs(1 - 2 * t) // fastest at take-off and landing, still at the top
        stretch = Math.min(1, vy * 1.1)
        if (t >= 1) {
          mode = 'land'
          phaseUntil = now + 130
        }
      } else if (mode === 'land') {
        stretch = -1.25
        const p = pointOf(anchor, fx)
        x = p.x
        y = p.y
        if (now > phaseUntil) {
          mode = 'bounce'
          hop = { sx: x, sy: y, t: 0, dur: 210, h: 9 }
        }
      } else if (mode === 'bounce') {
        hop.t = Math.min(1, hop.t + dt / hop.dur)
        const t = hop.t
        const p = pointOf(anchor, fx)
        x = p.x
        y = p.y - hop.h * 4 * t * (1 - t)
        stretch = t > 0.85 ? -0.4 : 0.2
        if (t >= 1) {
          mode = 'rest'
          restUntil = now + 1600 + Math.random() * 3400
        }
      } else if (mode === 'roll') {
        roll.t = Math.min(1, roll.t + dt / roll.dur)
        const t = roll.t
        const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2
        fx = roll.from + (roll.to - roll.from) * e
        const p = pointOf(anchor, fx)
        x = p.x
        // travel along a box in little bouncy hops
        const phase = Math.abs(Math.sin((t * roll.dur) / 170))
        y = p.y - phase * r * 0.55
        stretch = phase < 0.18 ? -0.8 : phase > 0.8 ? 0 : 0.5
        if (t >= 1) {
          mode = 'rest'
          restUntil = now + 1500 + Math.random() * 3000
        }
      } else {
        const p = pointOf(anchor, fx)
        x = p.x
        y = p.y
        if (now > restUntil && mood !== 'think') nextMove(now)
      }
      rot += (x - prevX) / r // radians rolled

      // moods
      if (moodUntil && now > moodUntil) setMood('idle')
      if (mood === 'idle' && now - lastActive > 45000) setMood('sleep')

      // where to look
      const cx = x
      const cy = y - r
      let lx = 0
      let ly = 0
      if (mood === 'think') {
        lx = 0.5
        ly = -0.8
      } else if (now - scrollAt < 700) {
        ly = scrollDir
      } else if (now - mouse.at < 4000 && mouse.x >= 0) {
        const dx = mouse.x - cx
        const dy = mouse.y - cy
        const d = Math.max(1, Math.hypot(dx, dy))
        const k = Math.min(1, d / 120)
        lx = (dx / d) * k
        ly = (dy / d) * k
      } else if (mode !== 'rest') {
        lx = Math.sign(x - prevX) * 0.8
      }

      // blink
      if (now > blinkAt) {
        W.classList.add('blink')
        setTimeout(() => W.classList.remove('blink'), 140)
        blinkAt = now + 2200 + Math.random() * 3800
      }

      // render
      let k = stretch
      if (k === 0 && now < squashUntil) k = -1
      if (k === 0 && now - scrollAt < 300) k = 0.35
      const squash = k < 0 ? `scale(${1 - k * 0.22},${1 + k * 0.22})` : `scale(${1 - k * 0.12},${1 + k * 0.16})`
      const moving = mode !== 'rest' && Math.abs(x - prevX) > 0.4
      W.classList.toggle('moving', moving)
      if (moving) W.classList.toggle('left', x < prevX)
      W.style.transform = `translate3d(${x - r}px, ${y - 2 * r}px, 0)`
      W.style.setProperty('--r', `${r}px`)
      B.style.transform = squash
      if (skin.current) skin.current.style.transform = `rotate(${rot}rad)`
      if (face.current) face.current.style.transform = `translate(${lx * r * 0.32}px, ${ly * r * 0.26}px)`
      if (face.current) face.current.style.setProperty('--px', `${lx * 3}px`), face.current.style.setProperty('--py', `${ly * 3}px`)
      if (shadow.current) {
        const ground = mode === 'rest' || mode === 'crouch' ? y : pointOf(anchor, fx).y
        const lift = Math.max(0, ground - y)
        shadow.current.style.transform = `translate3d(0, ${lift}px, 0) scale(${Math.max(0.35, 1 - lift / 160)})`
        shadow.current.style.opacity = String(Math.max(0.15, 0.5 - lift / 300))
      }
      raf = requestAnimationFrame(frame)
    }

    // ---------- inputs ----------
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      mouse = { x: e.clientX, y: e.clientY, at: performance.now() }
      wake()
    }
    const onScroll = () => {
      scrollDir = scrollY > lastScrollY ? 1 : -1
      lastScrollY = scrollY
      scrollAt = performance.now()
      wake()
    }
    const wake = () => {
      lastActive = performance.now()
      if (mood === 'sleep') setMood('idle')
    }
    const onNok = (e: Event) => {
      const d = (e as CustomEvent).detail as Mood
      if (d === 'think') setMood('think')
      else if (d === 'happy') {
        setMood('happy', 2600)
        if (mode === 'rest') {
          hop = { sx: x, sy: y, t: 0, dur: 460, h: 48 }
          mode = 'crouch'
          phaseUntil = performance.now() + 120
        }
      } else setMood('idle')
      wake()
    }
    const onKey = () => wake()

    setMood('idle')
    anchor = homeAnchor()
    const p = pointOf(anchor, 0.5)
    x = p.x
    y = p.y - 220
    hopTo(anchor, 0.5, false) // drop in
    raf = requestAnimationFrame(frame)
    addEventListener('pointermove', onMove, { passive: true })
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('keydown', onKey)
    addEventListener('nok', onNok)
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('pointermove', onMove)
      removeEventListener('scroll', onScroll)
      removeEventListener('keydown', onKey)
      removeEventListener('nok', onNok)
    }
  }, [])

  return (
    <div ref={wrap} className="nok" data-mood="idle" aria-hidden={!onClick}>
      <span ref={shadow} className="nok-shadow" />
      <span className="nok-lines" aria-hidden><i /><i /><i /></span>
      <span className="nok-think" aria-hidden><i /><i /><i /></span>
      <button
        ref={ball}
        type="button"
        className="nok-ball"
        aria-label={label}
        tabIndex={onClick ? 0 : -1}
        onClick={() => {
          window.dispatchEvent(new CustomEvent('nok', { detail: 'happy' }))
          clickRef.current?.()
        }}
      >
        <span ref={skin} className="nok-skin" />
        <span ref={face} className="nok-face">
          <i className="nok-eye" />
          <i className="nok-eye" />
          <i className="nok-mouth" />
        </span>
        <span className="nok-shine" />
      </button>
    </div>
  )
}
