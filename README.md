# PrepPilot v2 — Government Exam Preparation Dashboard

A responsive, mobile-friendly exam preparation tracker. The project remains a static website and can continue to be hosted on GitHub Pages. Supabase is an optional backend for email/password authentication, private cloud sync, and private admit-card/document storage.

## What's new in v2

- **Private account:** Supabase email/password sign-up and sign-in.
- **Cross-device sync:** exam records, syllabus, study logs, mocks, tasks, and Pomodoro history sync to a private per-user database row.
- **Private exam documents:** upload PDF/JPG/PNG admit cards, application forms, receipts and notifications to a private Storage bucket. Files are opened through short-lived signed URLs.
- **Exam countdowns:** remaining days to exam date and application deadline; deadlines within seven days are highlighted.
- **Pomodoro focus room:** configurable focus/short/long sessions, pause/reset/skip, subject and intention notes, daily totals, streak, 7-day chart, history and CSV export.
- **PWA support:** installable from a supported mobile browser and basic static-shell caching.
- **Browser reminders:** application deadlines, expected admit-card dates and exam dates within seven days can trigger a browser notification when the app is open. This version does not provide guaranteed background push notifications while the browser is closed.
- Existing overview, exam tracker, syllabus, study log, mock tests, planner, JSON backup/restore and CSV exports remain.

## Deploy/update on GitHub Pages

1. Download and extract this project.
2. Replace the files in your existing GitHub repository with the contents of this folder (including `supabase-setup.sql`, `manifest.webmanifest`, icons and `sw.js`).
3. Commit the changes. GitHub Pages will redeploy automatically.
4. Open the site once on desktop and on your phone. On mobile, use the browser menu → **Add to Home Screen** / **Install app**.
5. Use HTTPS (GitHub Pages provides HTTPS) for authentication, file uploads, notifications and PWA features.

## Configure Supabase (one-time)

### 1. Create a project

1. Create a free project at https://supabase.com/dashboard.
2. In Project Settings → API (or API Keys), copy the **Project URL** and the **anon / publishable key**.
3. Never put the `service_role` or secret key into this website. The browser must only use the public anon/publishable key.

### 2. Create private tables and Storage bucket

1. In Supabase, open **SQL Editor** → **New query**.
2. Open `supabase-setup.sql` from this project, copy the entire script into the SQL editor and run it.
3. The script creates `user_data`, `exam_documents`, a private `admit-cards` bucket, and Row Level Security (RLS) policies. The policies restrict each signed-in user to rows and files belonging to their own auth user ID.
4. Verify that RLS is enabled on both public tables and that the `admit-cards` bucket is not public.

### 3. Connect PrepPilot

1. Open your hosted PrepPilot URL.
2. Choose **Continue in this browser only** to reach the dashboard the first time.
3. Open **Data & settings → Private cloud account**.
4. Paste the Supabase Project URL and anon/publishable key, then click **Save connection**.
5. Sign up using your email and a strong password. If email confirmation is enabled in Supabase, confirm the email first, return to PrepPilot and sign in.
6. Your existing local tracker data is copied to your new account when the cloud row is first created. If your account already has cloud data, that cloud data is loaded to this browser.
7. Repeat the sign-in on your phone using the same project URL/key and account. Records and Pomodoro history will sync across devices.

### 4. Configure email confirmation URLs

In Supabase → Authentication → URL Configuration, add your exact GitHub Pages URL to **Site URL** and **Redirect URLs**, for example `https://YOUR-USERNAME.github.io/YOUR-REPOSITORY/`. Do not use the example literally; enter your own hosted URL.

## Privacy and security notes

- GitHub Pages serves the application code publicly. It does not store your tracker records or uploaded admit cards.
- The Supabase anon/publishable key is not a password. It is expected to be visible to browser clients. **RLS policies are the security boundary**; keep them enabled and do not add permissive public policies.
- Never add a Supabase `service_role` key, database password, or other secret to the repository or browser settings.
- Admit-card documents are stored in a **private** bucket. The app creates a temporary signed URL when you click View.
- This is a single-user personal tracker design, but Supabase sign-up is open by default. If you want only one account, disable new user sign-ups in Supabase Authentication settings after creating your account.
- Use the JSON backup in Data & settings regularly. Pomodoro sessions have a separate CSV export. Keep local backups somewhere safe.
- If you already had records in v1, the first new account will upload the current browser's local data. Keep your v1 backup until you have confirmed the records are visible on another device.

## Reminders: important limitation

The current notification feature checks for upcoming dates when PrepPilot is open and permission has been granted. It is not a server-side scheduler and cannot guarantee notifications if the browser/app is closed or the phone suspends it. Reliable push notifications require a push subscription plus a server-side scheduled function/worker; that can be added as a separate upgrade.

## Run locally

You can open `index.html` directly for local-only mode. For Supabase auth, PWA and notifications, serve the folder over localhost or HTTPS (for example with VS Code Live Server).

## Exam information fields

Each exam record can include conducting body, stage/papers, prep priority/status, notification date, application opening/deadline, application status, optional registration number, application fee, exam city/centre, shift/reporting time, exam date, admit-card expected/released dates, expected result date, official notification URL, application portal URL, admit-card URL and notes. Countdown badges appear beside exam and application deadline dates.
