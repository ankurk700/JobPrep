# Deploy PrepPilot v3.5.1 hotfix

1. Download and extract the hotfix ZIP.
2. Replace the files in the root of your existing GitHub Pages repository with the contents of this `preppilot_v3_5` folder. Keep the existing repository path and ensure `index.html`, `app.js`, `cloud.js`, `pomodoro.js`, `sw.js` and the other assets remain together at the same level.
3. Commit and push the changes.
4. Open the site once in a normal browser tab and hard-refresh with `Ctrl + Shift + R`.
5. If you use the installed PWA and it continues showing the old build, close the PWA window completely, open the website in the browser once, wait for it to load the new build, then reopen the PWA.

## What this hotfix changes

- Removes the automatic page reload after cloud data import.
- Compares cloud and local JSON values without relying on object key order.
- Refreshes the app's live in-memory data, Pomodoro module and dashboard views in place.
- Uses a new service-worker cache version.

## Data and Supabase

No database migration is needed. The hotfix does not delete, clear, or rewrite cloud records unless they genuinely differ from local values during normal sync. It retains the existing v3.5 exam-linked Pomodoro planner and Study-log integration. Download a JSON backup before deployment as a precaution.
