# NoktoPrep

A daily planner for friends. Every daily thing is a colour tile with its time and a tick to mark it done. Each account is private: you only see your own tiles, ticks, goals and stats (enforced by Supabase row level security).

**Stack:** Next.js 16 (App Router, TypeScript) · Supabase (Postgres, Auth, Realtime) · deploys on Vercel.

## Features
- **Dashboard** (home page): greeting, progress rings per person, what each of you is doing now or next, up next list, goals due soonest, this week chart, 10-week consistency heatmap and top streaks
- **Today / Tomorrow**: tiles grouped into Morning, Afternoon, Evening, Night and Anytime
- **Next 7 days**: the everyday routine plus one-off things per day
- **Day view**: tiles on a timeline, one column per person
- Filter by **Everyone** or one person
- Tap a tile to edit its time, repeat (every day / one day), owner, colour, notes and checklist
- **Repeat on chosen days**: every day, weekdays, weekends, or any days you pick
- **Today's progress**: a bar per person, e.g. "4 of 7"
- **Streaks**: days in a row each routine tile was done (planned days only)
- **Now marker**: the current tile is highlighted, and Day view has a live time line
- **Goals**: either a **task list** (e.g. GSoC 2027 → pick org, first PR, proposal, each with an optional due date) or a **number** target (e.g. Merge 8 PRs) with +/−; deadline countdown and a Reached list
- **Stats**: each person's last 7 days, weekly %, and best current streaks
- **Copy to friend**: copy any tile to the other person's plan
- **Coding**: link GitHub, LeetCode, Codeforces and CodeChef usernames (public stats, no passwords) to see contribution graphs, solved counts by difficulty, streaks, Codeforces rating history and a combined coding heatmap. Optional `GITHUB_TOKEN` env var raises GitHub limits.
- **Install as an app**: add NoktoPrep to your phone/laptop home screen (Install app button; on iPhone: Share → Add to Home Screen)
- **Reminders**: push notifications before each timed tile (per-tile: off, at start, 5/10/30 min) and an optional evening check-in
- **Google Calendar**: a private subscribe link puts your tiles in Google Calendar; paste Google’s secret iCal address to see your events in Today and Day view
- **Profile**: upload a profile photo (auto square-cropped), change your name and colour
- Ticks are stored per day, so daily things reset every morning
- **Landing page** at `/` for signed-out visitors (features, how it works, free-beta pricing, FAQ)
- **Your data**: download everything as JSON or delete your account yourself (Edit profile → Account)
- **Reliability**: branded error pages, `/api/health` for uptime monitors, per-user API rate limits, optional Sentry error tracking, optional Cloudflare Turnstile bot check, weekly encrypted DB backups (see `docs/BACKUPS.md`)
- **Accounts**: email sign-up with verification, Google sign-in, forgot/reset password, a 2-step welcome with starter routines (Student / Developer / Blank), Terms and Privacy pages

## Project layout
```
app/
  page.tsx              planner (signed-in only)
  login/                login page + server action
  auth/signout/         sign-out route
components/             Planner, Dashboard, Tile, DayView, Detail, Goals, Stats, Progress, ProfileSettings
lib/
  supabase/             browser + server Supabase clients
  board.ts              loads profiles, items, ticks, goals
  schedule.ts           repeats, streaks, "now"
  time.ts, types.ts
proxy.ts                refreshes the session, redirects signed-out users to /login
supabase/schema.sql     tables, row-level security, realtime (new projects)
supabase/migrations/    updates for existing projects
```

## Setup

### Updating an existing project
Already ran an older `schema.sql`? Run the files in `supabase/migrations` in order (002, 003 optional, 004 to 012), or simply run `supabase/RUN_THIS_TOMORROW.sql` once in the SQL Editor.

### 1. Supabase
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New query**, paste all of `supabase/schema.sql`, and click **Run**.
3. In the **Authentication** settings, turn off sign-ups for new users, so only you can create accounts.
4. Create the users: **Authentication → Users → Add user → Create new user**. Enter email and password and tick **Auto Confirm User**. Do this for you and your friend.
5. Set names and colours in the **SQL Editor** (change the emails):
   ```sql
   update public.profiles set name = 'Jay', color = '#2f6df0'
   where id = (select id from auth.users where email = 'jay@example.com');

   update public.profiles set name = 'Friend', color = '#ec5a3c'
   where id = (select id from auth.users where email = 'friend@example.com');
   ```

### 2. Run it on your PC (Windows PowerShell)
```powershell
cd "C:\Users\vishn\Nokto Work\NoktoPrep"
copy env.example .env.local
notepad .env.local
```
Paste your **Project URL** and **publishable key** from Supabase **Connect → App Frameworks → Next.js**, then save.

```powershell
npm install
npm run dev
```
Open http://localhost:3000 and sign in.

### 3. Deploy on Vercel
1. Push to GitHub.
2. On [vercel.com](https://vercel.com): **Add New → Project → Import** `Jay25-Git/NoktoPrep`.
3. Under **Environment Variables**, add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (the older `NEXT_PUBLIC_SUPABASE_ANON_KEY` name also works).
4. Click **Deploy**.

## Adding more people later
Create another user in Supabase (step 1.4), then set their name (step 1.5). They show up as a new column automatically.

## Notifications, home-screen app and calendar: one-time setup

1. Run `supabase/migrations/010_notifications_calendar.sql` in the Supabase SQL Editor.
2. Generate push keys (once): `npx web-push generate-vapid-keys`
3. Add these environment variables to `.env.local` **and** to Netlify (Site configuration → Environment variables):

| Variable | Where it comes from | Secret? |
|---|---|---|
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | "Public Key" from step 2 | no |
| `VAPID_PRIVATE_KEY` | "Private Key" from step 2 | **yes** |
| `VAPID_SUBJECT` | `mailto:` + your email | no |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API Keys → secret key | **yes** |
| `CRON_SECRET` | any long random string | **yes** |

4. Redeploy. Netlify runs `netlify/functions/reminders-cron.mts` every 5 minutes, which calls `/api/cron/reminders`.
5. In the app: Edit profile → Notifications → **Turn on for this device** → **Send a test**.

Reminders are sent by the deployed site (the cron doesn’t run on localhost), but **Send a test** works locally too.
