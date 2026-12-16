# PrepPilot — Government Exam Tracker

A responsive, offline-first web app for tracking government-exam applications, key dates, preparation status, syllabus coverage, study sessions, mock tests and tasks.

## Run it locally

1. Download and unzip the project.
2. Open `index.html` in a modern browser (Chrome, Edge, Firefox or Safari).
3. Start updating the prefilled **RBI Grade A** entry or add another exam.

No Node.js, build step, database or paid service is required.

## Host it free with GitHub Pages

1. Sign in to GitHub and create a new **public** repository, for example `preppilot`.
2. Upload `index.html`, `styles.css`, `app.js` and this `README.md` to the repository root.
3. Open the repository's **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**, select the `main` branch and `/ (root)`, then save.
5. GitHub Pages will publish the site at a URL similar to `https://YOUR-USERNAME.github.io/preppilot/`.

You can also deploy the folder to Netlify or Cloudflare Pages as a static site. No server-side runtime is needed.

## Where your information is saved

- The app saves entries in the browser's `localStorage` on the device and browser where you use it.
- The hosting provider serves the website files; it does **not** receive your exam or study entries.
- A different device or browser has a separate data store. Use **Data & settings → Download backup** and **Restore a backup** to move your data between devices.
- Export backups regularly. Clearing browser/site data can erase the local tracker data.
- The first launch includes an editable RBI Grade A starter exam with no dates filled in. Enter dates only after checking the official notification.

## Included modules

- **Overview:** summary cards, upcoming exam milestones, subject progress, recent study and upcoming tasks.
- **Exam tracker:** notification, application window/deadline, exam date, admit card, expected result, application status, preparation status, priority and official link.
- **Syllabus:** exam-wise subject/topic status, priority, confidence rating and target date.
- **Study log:** hours, Pomodoros, topic covered, notes and a 7-day activity chart.
- **Mock tests:** score, maximum marks, percentage, percentile, accuracy, section-wise scores and review notes.
- **Task planner:** due dates, priorities, status and completion checkboxes.
- **Data & settings:** JSON backup/restore and CSV exports.

## Important limitation

This version intentionally avoids a login or cloud database so it can be hosted for free as a simple static site. It does not automatically sync between devices. To add secure cross-device sync, connect a backend such as Supabase and configure authentication and access rules.
