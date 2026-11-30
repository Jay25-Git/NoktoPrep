import Link from 'next/link'
import ThemeToggle from './ThemeToggle'

const SAMPLE_TILES = [
  { t: 'Solve 1 LeetCode', time: '7', ap: 'am', end: '8am', c: '#c2416b', done: true, meta: 'every day · 12-day streak' },
  { t: 'Deep work', time: '10', ap: 'am', end: '1pm', c: '#8c1c3a', done: true, meta: 'weekdays · 2/3' },
  { t: 'Open source PR', time: '3', ap: 'pm', end: '5pm', c: '#8e5a7a', done: false, meta: 'weekdays', now: true },
  { t: 'Gym', time: '6:30', ap: 'pm', end: '7:30pm', c: '#4f6577', done: false, meta: 'Mon–Sat' },
]

// A fixed pseudo-random pattern so the preview graph looks real but never changes.
const HEAT = Array.from({ length: 26 * 7 }, (_, i) => {
  const x = Math.sin(i * 12.9898) * 43758.5453
  const r = x - Math.floor(x)
  const ramp = i / (26 * 7)
  return r < 0.22 - ramp * 0.15 ? 0 : Math.min(4, Math.floor(r * 3 + ramp * 2.2))
})

const FEATURES = [
  { h: 'A board of tiles', p: 'Your routine as colour tiles grouped by morning, afternoon, evening and night. Tick them off, see streaks build.' },
  { h: 'Goals that break down', p: 'Number goals like “300 LeetCode problems” or task-list goals like “Get into GSoC” with steps and due dates.' },
  { h: 'Your coding in one graph', p: 'GitHub contributions, Codeforces rating, plus LeetCode and CodeChef (beta) in one green heatmap. Usernames only, no passwords.' },
  { h: 'Reminders that show up', p: 'A nudge before each tile starts and an evening check-in, on your phone or laptop. Install it like an app.' },
  { h: 'Google Calendar, both ways', p: 'See your classes and meetings next to your tiles, and put your routine into Google Calendar with one link.' },
  { h: 'Private by default', p: 'Your board is yours alone, protected in the database itself. No ads, no selling data. Export or delete any time.' },
]

const FAQ = [
  { q: 'Is it free?', a: 'Yes. Everything is free while NoktoPrep is in beta.' },
  { q: 'Do you need my LeetCode or GitHub password?', a: 'No. Only your public username. NoktoPrep reads the same stats anyone can see on your profile.' },
  { q: 'Can other people see my plan?', a: 'No. Each account can only read its own data. Not even other users of NoktoPrep can see your tiles or goals.' },
  { q: 'Does it work on my phone?', a: 'Yes. Open it in your phone browser and add it to your home screen to use it like an app, with reminders.' },
  { q: 'Can I delete my account?', a: 'Yes, in one click from Edit profile. You can also download all your data first.' },
]

export default function Landing() {
  return (
    <div className="lp">
      <header className="lp-nav">
        <Link href="/" className="auth-brand">NoktoPrep<span className="dot" aria-hidden /></Link>
        <nav aria-label="Sections">
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
          <a href="#faq">FAQ</a>
        </nav>
        <div className="lp-nav-r">
          <Link href="/login" className="lp-signin">Sign in</Link>
          <Link href="/signup" className="go lp-cta">Get started</Link>
          <ThemeToggle />
        </div>
      </header>

      <section className="lp-hero">
        <div className="lp-copy">
          <p className="eyebrow">Routines · goals · streaks</p>
          <h1>Your day, planned.<br />Your streak, kept<span className="dot" aria-hidden /></h1>
          <p className="lp-lead">
            NoktoPrep turns your routine into tiles you tick, tracks goals like GSoC or 300 problems solved, and pulls your GitHub and coding activity into one green graph.
          </p>
          <div className="lp-actions">
            <Link href="/signup" className="go">Get started free</Link>
            <Link href="/login" className="ghost-btn lp-ghost">I have an account</Link>
          </div>
          <p className="note">Free during beta · No credit card · Works on phone and laptop</p>
        </div>

        <div className="lp-shot" aria-label="Preview of the NoktoPrep app with sample data">
          <div className="lp-shot-bar"><span /><span /><span /><em>Today</em></div>
          <div className="lp-progress">
            <b>Morning to evening</b>
            <span className="lp-pbar"><span style={{ width: '50%' }} /></span>
            <small>2 of 4 done</small>
          </div>
          <div className="lp-tiles">
            {SAMPLE_TILES.map((x) => (
              <div key={x.t} className={`lp-tile${x.done ? ' done' : ''}`} style={{ ['--c' as string]: x.c }}>
                <span className="lp-ck">{x.done ? '✓' : ''}</span>
                {x.now && <span className="badge">Now</span>}
                <span className="lp-tm">{x.time}<small>{x.ap}</small> <small className="to">– {x.end}</small></span>
                <b>{x.t}</b>
                <small className="lp-meta">{x.meta}</small>
              </div>
            ))}
          </div>
          <div className="lp-heat">
            <small>212 ticks in the last 6 months</small>
            <div className="lp-heat-grid">
              {HEAT.map((lv, i) => <span key={i} style={{ background: `var(--g${lv})` }} />)}
            </div>
          </div>
          <p className="lp-sample">Sample data</p>
        </div>
      </section>

      <section id="features" className="lp-sec">
        <h2>Everything your day needs, nothing it doesn’t</h2>
        <div className="lp-feats">
          {FEATURES.map((f, i) => (
            <div key={f.h} className="lp-feat">
              <span className="lp-num">{String(i + 1).padStart(2, '0')}</span>
              <h3>{f.h}</h3>
              <p>{f.p}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how" className="lp-sec">
        <h2>Set up in a minute</h2>
        <ol className="lp-steps">
          <li><b>Create an account</b><span>Email or Google. Pick a starter routine (Student or Developer) or start blank.</span></li>
          <li><b>Make it yours</b><span>Edit tiles, set reminder times, add goals with steps and due dates.</span></li>
          <li><b>Link your profiles</b><span>Add GitHub, LeetCode or Codeforces usernames to see your coding streak next to your routine.</span></li>
        </ol>
      </section>

      <section className="lp-sec lp-price">
        <div className="lp-plan">
          <p className="eyebrow">Pricing</p>
          <h2>Free while in beta</h2>
          <ul>
            <li>Unlimited tiles, goals and tasks</li>
            <li>Streaks, stats and heatmaps</li>
            <li>GitHub, LeetCode, Codeforces, CodeChef</li>
            <li>Reminders and Google Calendar links</li>
            <li>Install on phone and laptop</li>
          </ul>
          <Link href="/signup" className="go">Create your free account</Link>
        </div>
      </section>

      <section id="faq" className="lp-sec">
        <h2>Questions</h2>
        <div className="lp-faq">
          {FAQ.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <footer className="lp-foot">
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
