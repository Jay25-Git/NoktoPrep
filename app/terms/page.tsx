import LegalPage from '@/components/LegalPage'

export const metadata = { title: 'Terms · NoktoPrep' }
const CONTACT = 'vishnuvardhan2050@gmail.com'

export default function Terms() {
  return (
    <LegalPage title="Terms of Use" updated="1 December 2026">
      <p>NoktoPrep is a personal planner for routines, goals and coding stats, run by Nokto (Hyderabad, India). By creating an account you agree to these terms.</p>
      <h2>Your account</h2>
      <ul>
        <li>Give a real email address and keep your password private. You’re responsible for activity on your account.</li>
        <li>You must be at least 13 years old to use NoktoPrep.</li>
        <li>One person per account. Don’t create accounts in bulk or with automated tools.</li>
      </ul>
      <h2>Fair use</h2>
      <ul>
        <li>Don’t try to access other people’s data, overload the service, or get around its security.</li>
        <li>Don’t upload anything illegal or anything you don’t have the right to share (for example in profile photos or notes).</li>
        <li>We may suspend accounts that break these rules.</li>
      </ul>
      <h2>Your content</h2>
      <p>Your tiles, goals, notes and photos stay yours. You let us store and show them to you so the app works. You can delete them at any time.</p>
      <h2>Connected services</h2>
      <p>When you add usernames for GitHub, LeetCode, Codeforces or CodeChef, or a Google Calendar link, NoktoPrep reads public information or the calendar you shared to show it to you. Those services have their own terms, and they may change or stop working at any time; some of them don’t offer an official way to read this data, so those stats are best-effort.</p>
      <h2>The service</h2>
      <p>NoktoPrep is provided “as is”, currently free, and may change. We work to keep it running and your data safe, but we can’t promise it will always be available or error-free. Reminders may be late or missed, so don’t rely on them for anything critical.</p>
      <h2>Ending your account</h2>
      <p>You can stop using NoktoPrep any time and delete your account yourself from Edit profile → Account. You can also email <a className="link" href={`mailto:${CONTACT}`}>{CONTACT}</a> ({CONTACT}).</p>
      <h2>Changes and contact</h2>
      <p>If these terms change in an important way, we’ll tell you in the app. Questions: {CONTACT}.</p>
    </LegalPage>
  )
}
