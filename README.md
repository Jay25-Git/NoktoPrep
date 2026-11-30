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
- **Profile**: upload a profile photo (auto square-cropped), change your name and colour
- Ticks are stored per day, so daily things reset every morning
- No public sign-up: only accounts you create can log in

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
Already ran an older `schema.sql`? Run the files in `supabase/migrations` in order (002, 003 optional, 004, 005, 006) in the SQL Editor.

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
