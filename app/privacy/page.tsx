import LegalPage from '@/components/LegalPage'

export const metadata = { title: 'Privacy · NoktoPrep' }
const CONTACT = 'vishnuvardhan2050@gmail.com'

export default function Privacy() {
  return (
    <LegalPage title="Privacy Policy" updated="1 December 2026">
      <p>This explains what NoktoPrep stores, why, and what you can do about it. Short version: we keep only what the app needs, your board is private to you, and we never sell your data.</p>
      <h2>What we store</h2>
      <ul>
        <li><b>Account:</b> your email, name, chosen colour, timezone and (if you add one) profile photo.</li>
        <li><b>Your planner:</b> tiles, ticks, goals, tasks, notes and reminder settings.</li>
        <li><b>Optional links:</b> GitHub, LeetCode, Codeforces and CodeChef usernames, and your Google Calendar secret iCal address.</li>
        <li><b>Notifications:</b> if you turn them on, a technical address for your browser or phone so we can send reminders.</li>
      </ul>
      <h2>Who can see it</h2>
      <p>Only you. Every table is protected so each account can read and change only its own data. Your profile photo is stored at a long random link. Your calendar feed link is private; anyone you share it with can see your tiles, and you can make a new one in Edit profile.</p>
      <h2>Services we use</h2>
      <ul>
        <li><b>Supabase</b> (database, sign-in and file storage) and <b>Vercel</b> (hosting).</li>
        <li><b>Vercel Web Analytics</b>, which counts page views and visitors without cookies and without identifying you personally.</li>
        <li><b>Anthropic</b> (Claude), only when you use “Plan with NOK” or “Suggest steps”: the text you type, your tile names and times, or the goal name and its steps are sent to generate suggestions. Anthropic doesn’t use API data to train its models.</li>
        <li><b>Sentry</b> (error reports, if enabled), which receives technical details about crashes, not your tiles or goals.</li>
        <li><b>Google</b>, only if you choose Google sign-in or add a Google Calendar link.</li>
        <li>Your browser’s push service (Google, Apple or Mozilla), only if you turn on notifications.</li>
        <li>GitHub, LeetCode, Codeforces and CodeChef, which we contact for your public stats using only the usernames you give.</li>
      </ul>
      <h2>What we don’t do</h2>
      <p>No ads, no selling or renting your data, no tracking across other sites.</p>
      <h2>Your choices</h2>
      <ul>
        <li>Edit or delete any tile, goal or photo in the app at any time.</li>
        <li>Turn notifications off per device in Edit profile.</li>
        <li>Remove linked usernames or your calendar link by clearing them in Edit profile.</li>
        <li><b>Download your data</b> any time: Edit profile → Account → Download my data.</li>
        <li><b>Delete your account</b> any time: Edit profile → Account → Delete my account. This removes your account, tiles, goals, settings and photo immediately; encrypted backups roll off within 30 days.</li>
        <li>Prefer email? Write to <a className="link" href={`mailto:${CONTACT}`}>{CONTACT}</a> ({CONTACT}) and we’ll respond within 30 days.</li>
      </ul>
      <h2>Contact</h2>
      <p>Questions or concerns about your data: {CONTACT}.</p>
    </LegalPage>
  )
}
