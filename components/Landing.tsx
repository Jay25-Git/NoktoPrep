import Link from 'next/link'
import ThemeToggle from './ThemeToggle'
import Intro from './landing/Intro'
import Reveal from './landing/Reveal'
import Nok from './Nok'

const TILES = [
  { t: 'Solve 1 LeetCode', time: '7', ap: 'am', end: '8am', c: '#c2416b', meta: 'every day · 12-day streak' },
  { t: 'Deep work', time: '10', ap: 'am', end: '1pm', c: '#8c1c3a', meta: 'weekdays · 2/3' },
  { t: 'Open source PR', time: '3', ap: 'pm', end: '5pm', c: '#8e5a7a', meta: 'weekdays', now: true },
  { t: 'Gym', time: '6:30', ap: 'pm', end: '7:30pm', c: '#4f6577', meta: 'Mon–Sat' },
  { t: 'Read 20 pages', time: '10', ap: 'pm', end: '10:30pm', c: '#b08d57', meta: 'every day' },
  { t: 'Revise notes', time: '9:30', ap: 'pm', end: '10pm', c: '#c76b4e', meta: 'weekdays' },
]

// Fixed pseudo-random pattern so the graphs look real but never change between renders.
const heat = (n: number, seed: number) =>
  Array.from({ length: n }, (_, i) => {
    const x = Math.sin((i + seed) * 12.9898) * 43758.5453
    const r = x - Math.floor(x)
    const ramp = i / n
    return r < 0.24 - ramp * 0.16 ? 0 : Math.min(4, Math.floor(r * 3 + ramp * 2.2))
  })
const HERO_HEAT = heat(30 * 7, 1)
const BIG_HEAT = heat(40 * 7, 7)

const PLATFORMS = ['GitHub', 'LeetCode', 'Codeforces', 'CodeChef', 'Google Calendar', 'Phone & laptop', 'Light & dark']

const SHOWCASES = [
  {
    id: 'tiles',
    eyebrow: 'Your day',
    h: 'A routine you can actually see',
    p: 'Every daily thing is a colour tile with its time. Morning, afternoon, evening and night line up on one board. Tick a tile and it fades; tick it again tomorrow and the streak grows.',
    points: ['Repeat every day, weekdays, weekends or your own days', 'A “Now” badge on whatever you should be doing', 'Checklists inside any tile'],
  },
  {
    id: 'goals',
    eyebrow: 'Your goals',
    h: 'Big goals, broken into steps',
    p: 'Set a number goal like 300 problems solved, or a task-list goal like getting into GSoC with each step and its due date. Progress fills as you tick.',
    points: ['Due-date countdowns that turn red when late', 'Tick the next step from the dashboard', 'Reached goals move to their own list'],
  },
  {
    id: 'coding',
    eyebrow: 'Your coding',
    h: 'All your coding in one green graph',
    p: 'Add your GitHub and Codeforces usernames (plus LeetCode and CodeChef in beta). NoktoPrep pulls in contributions, problems solved, ratings and streaks, and puts them next to your routine.',
    points: ['Combined coding streak across platforms', 'LeetCode Easy / Medium / Hard breakdown', 'Codeforces and CodeChef rating history'],
  },
  {
    id: 'remind',
    eyebrow: 'Your phone',
    h: 'Reminders that actually show up',
    p: 'Install NoktoPrep on your phone or laptop like an app. Get a nudge before a tile starts and one evening check-in if anything is still unticked.',
    points: ['Per-tile reminder: at start, 5, 10 or 30 min before', 'Evening check-in at the time you choose', 'Works on Android, iPhone, Windows and Mac'],
  },
]

const EXTRAS = [
  { h: 'Google Calendar', p: 'Your classes appear next to your tiles, and your routine goes into Google Calendar with one link.' },
  { h: 'Private by default', p: 'Only you can read your board, enforced in the database itself. No ads, nothing sold.' },
  { h: 'Stats that motivate', p: 'Weekly completion, best streaks and a year of green squares, like a contribution graph for your life.' },
  { h: 'Starter routines', p: 'Begin with a Student or Developer routine and make it yours in a minute.' },
  { h: 'Your data, your call', p: 'Download everything as a file or delete your account yourself, any time.' },
  { h: 'Light and dark', p: 'A clean white grid by day, a calm black grid by night.' },
]

const FAQ = [
  { q: 'Is it free?', a: 'Yes. Everything is free while NoktoPrep is in beta.' },
  { q: 'Do you need my LeetCode or GitHub password?', a: 'No. Only your public username. NoktoPrep reads the same stats anyone can see on your profile.' },
  { q: 'Can other people see my plan?', a: 'No. Each account can only read its own data. Not even other NoktoPrep users can see your tiles or goals.' },
  { q: 'Does it work on my phone?', a: 'Yes. Open it in your phone’s browser and add it to your home screen to use it like an app, with reminders.' },
  { q: 'Can I delete my account?', a: 'Yes, from Edit profile. You can download all your data first.' },
]

function Tile({ x, i }: { x: (typeof TILES)[number]; i: number }) {
  return (
    <div className="lx-tile" style={{ ['--c' as string]: x.c, ['--i' as string]: i }}>
      <span className="lx-ck" />
      {x.now && <span className="badge">Now</span>}
      <span className="lx-tm">{x.time}<small>{x.ap}</small> <small className="to">– {x.end}</small></span>
      <b>{x.t}</b>
      <small className="lx-meta">{x.meta}</small>
    </div>
  )
}

function Heat({ cells, cols }: { cells: number[]; cols: number }) {
  return (
    <div className="lx-heat" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {Array.from({ length: cols }, (_, c) => (
        <div key={c} className="lx-heat-col" style={{ ['--c' as string]: c }}>
          {cells.slice(c * 7, c * 7 + 7).map((lv, r) => <span key={r} style={{ background: `var(--g${lv})` }} />)}
        </div>
      ))}
    </div>
  )
}

function ShowVisual({ id }: { id: string }) {
  if (id === 'tiles')
    return (
      <div className="lx-panel lx-board">
        <div className="lx-panel-top"><b>Today</b><small>Monday</small></div>
        <div className="lx-tiles six">{TILES.map((x, i) => <Tile key={x.t} x={x} i={i} />)}</div>
      </div>
    )
  if (id === 'goals')
    return (
      <div className="lx-panel lx-goal">
        <div className="lx-goal-head"><b>Get into GSoC 2027</b><small className="late-ok">110 days left</small></div>
        <div className="lx-goal-bar"><span /></div>
        <div className="lx-goal-num"><b>3</b> / 5 tasks</div>
        <ul>
          {['Pick an organisation', 'Set up the project locally', 'Get the first PR merged', 'Write the proposal draft', 'Mentor review'].map((t, i) => (
            <li key={t} style={{ ['--i' as string]: i }} className={i < 3 ? 'will-tick' : ''}>
              <span className="box" />
              {t}
              {i === 3 && <small>Due in 12 days</small>}
            </li>
          ))}
        </ul>
      </div>
    )
  if (id === 'coding')
    return (
      <div className="lx-panel lx-coding">
        <div className="lx-kpis">
          <div><b>23</b><small>day coding streak</small></div>
          <div><b>412</b><small>GitHub contributions</small></div>
          <div><b>186</b><small>LeetCode solved</small></div>
          <div><b className="cf">1612</b><small>Codeforces · expert</small></div>
        </div>
        <Heat cells={BIG_HEAT} cols={40} />
        <div className="lx-lc">
          <span style={{ ['--w' as string]: '62%', ['--c' as string]: '#1cb8b8' }}>Easy 104</span>
          <span style={{ ['--w' as string]: '30%', ['--c' as string]: '#ffb800' }}>Medium 71</span>
          <span style={{ ['--w' as string]: '8%', ['--c' as string]: '#f63737' }}>Hard 11</span>
        </div>
      </div>
    )
  return (
    <div className="lx-phone-wrap">
      <div className="lx-phone">
        <div className="lx-phone-notch" />
        <div className="lx-phone-time">5:50</div>
        <div className="lx-notif n1"><span className="ic" /><div><b>Gym in 10 min</b><small>Starts at 6pm–7pm.</small></div></div>
        <div className="lx-notif n2"><span className="ic" /><div><b>2 things left today</b><small>Read 20 pages, Revise notes.</small></div></div>
        <div className="lx-phone-dock"><span /><span /><span className="np" /><span /></div>
      </div>
    </div>
  )
}

export default function Landing() {
  return (
    <div className="lx">
      <Intro />
      <Reveal />
      <Nok />

      <header className="lx-nav">
        <Link href="/" className="auth-brand">NoktoPrep<span className="dot" aria-hidden /></Link>
        <nav aria-label="Sections">
          <a href="#tiles">Routine</a>
          <a href="#goals">Goals</a>
          <a href="#coding">Coding</a>
          <a href="#faq">FAQ</a>
        </nav>
        <div className="lx-nav-r">
          <Link href="/login" className="lx-signin">Sign in</Link>
          <Link href="/signup" className="go lx-cta">Get started</Link>
          <ThemeToggle />
        </div>
      </header>

      <section className="lx-hero">
        <div className="lx-hero-copy">
          <p className="eyebrow">Routines · goals · streaks</p>
          <h1>
            <span className="lx-line">Your day, planned.</span>
            <span className="lx-line">Your streak, <span className="nw">kept<span className="dot" aria-hidden /></span></span>
          </h1>
          <p className="lx-lead">
            The planner for students and developers. Turn your routine into tiles you tick, break big goals like GSoC into steps, and see your GitHub and coding activity grow into one green graph.
          </p>
          <div className="lx-actions">
            <Link href="/signup" className="go">Get started free</Link>
            <Link href="/login" className="ghost-btn lx-ghost">I have an account</Link>
          </div>
          <p className="note">Free during beta · No credit card · Phone and laptop</p>
        </div>
        <div className="lx-hero-visual" aria-label="Preview of NoktoPrep with sample data">
          <div className="lx-panel lx-hero-panel">
            <div className="lx-panel-top"><b>Today</b><small>2 of 4 done</small></div>
            <div className="lx-progress"><span /></div>
            <div className="lx-tiles">{TILES.slice(0, 4).map((x, i) => <Tile key={x.t} x={x} i={i} />)}</div>
            <p className="lx-heat-label">212 ticks in the last 7 months</p>
            <Heat cells={HERO_HEAT} cols={30} />
          </div>
          <div className="lx-float f1"><b>12</b><small>day streak</small></div>
          <div className="lx-float f2"><span className="dotg" />GitHub +5 today</div>
          <p className="lx-sample">Sample data</p>
        </div>
        <a href="#tiles" className="lx-scroll" aria-label="Scroll to features"><span /></a>
      </section>

      <div className="lx-strip" aria-label="Works with">
        <div className="lx-strip-track">
          {[...PLATFORMS, ...PLATFORMS].map((p, i) => <span key={i}>{p}<i className="dot" aria-hidden /></span>)}
        </div>
      </div>

      {SHOWCASES.map((s, i) => (
        <section key={s.id} id={s.id} className={`lx-show${i % 2 ? ' flip' : ''}`} data-reveal>
          <div className="lx-show-copy">
            <p className="eyebrow">{s.eyebrow}</p>
            <h2>{s.h}</h2>
            <p className="lx-lead">{s.p}</p>
            <ul className="lx-points">{s.points.map((pt) => <li key={pt}>{pt}</li>)}</ul>
          </div>
          <div className="lx-show-visual">
            <ShowVisual id={s.id} />
          </div>
        </section>
      ))}

      <section className="lx-sec" data-reveal>
        <p className="eyebrow">And more</p>
        <h2>Small things that make it stick</h2>
        <div className="lx-extras">
          {EXTRAS.map((e, i) => (
            <div key={e.h} className="lx-extra" style={{ ['--i' as string]: i }}>
              <h3>{e.h}</h3>
              <p>{e.p}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="lx-sec" data-reveal>
        <p className="eyebrow">Get going</p>
        <h2>Set up in a minute</h2>
        <ol className="lx-steps">
          <li><b>Create an account</b><span>Email or Google. Pick a Student or Developer starter routine, or start blank.</span></li>
          <li><b>Make it yours</b><span>Edit tiles, set reminder times, add goals with steps and due dates.</span></li>
          <li><b>Link your profiles</b><span>Add GitHub, LeetCode or Codeforces to see your coding streak next to your routine.</span></li>
        </ol>
      </section>

      <section className="lx-sec lx-price" data-reveal>
        <div className="lx-plan">
          <p className="eyebrow">Pricing</p>
          <h2>Free while in beta</h2>
          <ul className="lx-points">
            <li>Unlimited tiles, goals and tasks</li>
            <li>Streaks, stats and heatmaps</li>
            <li>GitHub, Codeforces, LeetCode and CodeChef</li>
            <li>Reminders and Google Calendar links</li>
            <li>Install on phone and laptop</li>
          </ul>
          <Link href="/signup" className="go">Create your free account</Link>
        </div>
      </section>

      <section id="faq" className="lx-sec" data-reveal>
        <p className="eyebrow">FAQ</p>
        <h2>Questions</h2>
        <div className="lx-faq">
          {FAQ.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="lx-final" data-reveal>
        <h2>Start your streak <span className="nw">today<span className="dot" aria-hidden /></span></h2>
        <p>Free, private, and set up in a minute.</p>
        <Link href="/signup" className="go">Get started free</Link>
      </section>

      <footer className="lx-foot">
        <span>© 2026 Nokto · Hyderabad</span>
        <nav aria-label="Legal">
          <Link href="/terms">Terms</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/login">Sign in</Link>
        </nav>
      </footer>
    </div>
  )
}
