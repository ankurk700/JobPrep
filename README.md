# PrepPilot v3.6 — Study Insights & Reconciled Study Log

This release repairs the Pomodoro-to-Study-Log integration by reconciling completed Pomodoro focus sessions into the Study Log using stable session IDs. It also adds daily/weekly/monthly goals, study insights (heatmap, subject breakdown, time-of-day analysis and weekly subject matrix), filters, and reorganized navigation. No Supabase SQL migration is required.

See `DEPLOY-v3.6.md` for deployment guidance and `CHANGELOG-v3.6.md` for details.

## v3.5.1 hotfix

A cloud-startup reload loop was fixed. Cloud/local payloads are now compared independent of JSON object key order, and cloud data is applied to the live UI without reloading the page. No Supabase migration required. See `DEPLOY-v3.5.1.md`.

# PrepPilot v3.5 — Government Exam Preparation Command Centre

## What's new in v3.5 — exam-linked Pomodoro planning

- Select an exam from your existing Exam tracker and add subject/topic tasks with planned Pomodoro allocations.
- Example: RBI Grade A → Quantitative Aptitude (4 Pomodoros), General Awareness (3 Pomodoros). Start each task directly from the plan.
- Every completed focus block updates the task count and automatically creates a main Study-log entry linked to the exam, subject and task.
- Choose from four completion sounds, adjust volume from 10% to 100%, and preview the sound before a session. PrepPilot controls its own generated audio level; the operating-system and video-player mix still affects final audibility.
- Independently enable automatic break start after focus and automatic focus start after a break.
- Full JSON backup now includes Pomodoro task plans, timer preferences and history.


PrepPilot is a desktop-first, responsive tracker for government recruitment and competitive examinations across India. It can remain hosted on GitHub Pages. Personal records are stored locally until Supabase is connected; with Supabase configured, a private user account syncs the tracker across browsers and devices.


## What's new in v3.4 — Pomodoro reliability

- The timer uses an absolute finish timestamp rather than subtracting one second per interval callback, so background-tab throttling no longer slows elapsed time.
- A dedicated Web Worker also watches the deadline; the main page timer remains as a fallback and keeps the visible clock refreshed.
- An active focus/break phase is saved and restored after refresh. A phase that passed its deadline while PrepPilot was closed is completed when PrepPilot is opened again.
- Enable optional browser/OS alerts for focus and break completion and an optional completion chime directly in the Pomodoro section.
- Notifications use the service worker when available, supporting persistent notifications on mobile browsers as well as desktop.
- No Supabase migration is required; existing Pomodoro history storage is retained.

## What's new in v3.2

- **Readable interface:** larger default text, improved line-height, spacing, and control dimensions across dashboard cards, tables, forms, and navigation.
- **Light / dark themes:** switch from the top bar or Data & settings; the preference is remembered on this device.
- **Reading comfort:** optional larger text setting.
- **Desktop sidebar:** collapse to an icon rail and restore it when needed.
- **Accessibility polish:** visible keyboard focus rings, more deliberate hover feedback, and reduced-motion support.

## What's new in v3

- **Broad exam coverage:** UPSC and central services, State PSCs, SSC, banking and insurance, railways, defence, CAPF and police, teaching, regulatory bodies, PSU/engineering, judiciary, state government, research/fellowships and any custom category you type.
- **Expanded exam/application records:** recruitment category, national/state level, state or region, recruitment year/cycle, conducting body, stage/papers, preparation status, priority, application status, submission date, registration number, fee status and amount, exam city/centre and reporting/shift details.
- **More milestones:** notification date, application opening/deadline, correction-window deadline, admit-card expected/released dates, exam date and expected result date.
- **Application pipeline:** quick counts for tracked exams, applications submitted, applications needing action and upcoming examinations; filter by preparation status, recruitment category and application status.
- **Deadlines & calendar tab:** chronological milestone list, overdue and upcoming filters, and export to an `.ics` calendar file for Google Calendar, Outlook, Apple Calendar or other calendar software.
- **Notification centre:** in-app reminder history, configurable reminder lead times (30, 14, 7, 3, 1 days and the day of the event), mark-as-read and clear-read controls.
- **Desktop / phone browser notifications:** after permission is granted, notifications can appear as OS-level browser notifications while PrepPilot is open. This build does not yet include a server-side push scheduler, so it cannot guarantee alerts while the website/browser is fully closed.
- **Authentication startup:** the login overlay remains hidden while the browser restores its Supabase session, preventing a flash of the login page on normal refresh.
- **Installable desktop PWA:** an install prompt is shown where supported by the browser. The same site remains responsive on mobile.
- Existing Supabase email/password sign-in, private cloud sync, private exam document storage, syllabus, study log, Pomodoro timer, mock-test analysis, planner and backups are retained.

## Deploy/update on GitHub Pages (v3.2)

1. Download and extract the project ZIP.
2. Back up the existing PrepPilot data using **Data & settings → Download backup**.
3. Replace the files in your existing GitHub repository with the contents of this folder. Include `advanced.js`, `ui-enhancements.js`, `sw.js`, PWA icons, manifest, the Supabase SQL file and all existing JS/CSS/HTML assets.
4. Commit and push the changes. GitHub Pages will redeploy automatically.
5. Reload the hosted site. If the previous version remains cached, close the installed PWA/site tab, reopen the site, and hard-refresh once. The service-worker cache is versioned for v3.2 so the new styles and UI script are fetched.

## Supabase setup (v2/v3/v3.1)

The existing Supabase schema is sufficient for v3: the new fields and reminder settings are saved in the private `user_data.payload` JSONB record, so no new SQL migration is required if the v2 SQL has already been applied.

For a fresh project:

1. Create a project at https://supabase.com/dashboard.
2. Copy the Project URL and anon/publishable key from Project Settings → API.
3. Open Supabase SQL Editor and run the complete `supabase-setup.sql` file.
4. In PrepPilot, open **Data & settings → Private cloud account** and save the Project URL and anon/publishable key.
5. Create an account or sign in. For one-person use, disable new user sign-ups in Supabase Auth after creating your own account.
6. Use the same project URL, public key and account on any additional device/browser.

Never put the Supabase service-role key, database password or any secret key in GitHub or browser code. The public website source is visible; privacy comes from the database's Row Level Security policies and the private Storage bucket.

## Reminder behaviour and limitations

- In-app reminders are stored in your user data and shown in the Notification Centre.
- The reminder engine checks tracked milestones when the page opens, returns to the foreground and periodically while the site is open.
- You can select several reminder lead times. For each event, it chooses the next applicable threshold as the event approaches, avoiding a burst of all earlier reminders if you open PrepPilot late.
- Browser/OS notifications require HTTPS (GitHub Pages provides this), a supported browser and notification permission. They are shown while the app is open.
- `sw.js` includes a handler for incoming Web Push events, but no push delivery provider or scheduled server-side sender has been configured. True background push while the browser is closed is therefore **not active yet**. Do not rely on this build as the sole reminder for an application deadline.
- Exam dates are user-maintained. Always verify every deadline and date against the official recruiting-body notification.

## Documents

The documents panel supports PDF/JPG/PNG files up to 12 MB and expects Supabase to be configured. The `admit-cards` Storage bucket is private. Files are viewed using short-lived signed URLs. Do not upload passwords, identity credentials or unnecessary sensitive documents.

## Backups and migration

- v1/v2 backups can be imported from **Data & settings → Restore a backup**; the importer retains old fields and adds the new reminder settings with defaults.
- Download JSON backups regularly. Calendar and table exports are separate from the JSON backup.
- Pomodoro history is stored separately by the timer module and is included in Supabase sync; export it separately from the Pomodoro tab when you want a CSV copy.

## Run locally

Serve the directory on localhost (for example using VS Code Live Server). Supabase authentication, PWA and browser notifications require localhost or HTTPS rather than a plain network file path.


## v3.2 UI preferences

Theme, text scale and collapsed-sidebar preferences are device-local settings. They do not contain exam data and do not modify Supabase records. v3.2 does not require a SQL migration. See `DEPLOY-v3.2.md` for the focused update guide.

## v3.4 Pomodoro reliability

The Pomodoro timer now calculates remaining time from an absolute end timestamp, so throttled background-tab callbacks do not slow the countdown. A dedicated Web Worker checks the deadline, and timer state survives a refresh. Optional browser/OS notifications and a completion chime can be enabled directly from the Pomodoro screen. See `DEPLOY-v3.4.md` for deployment and notification-permission steps.

Browser notifications can appear while PrepPilot is open in another tab/window. Alerts after the browser/PWA is fully closed require a separate server-side Web Push scheduler and are not included yet. No Supabase SQL migration is required.
