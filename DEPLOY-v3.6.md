# Deploy PrepPilot v3.6

## Before replacing files

1. Open your current PrepPilot installation on the device where the missing Pomodoro focus block is visible.
2. Use **Backup** and save the JSON file somewhere safe. This backup should include both `data.study` and the `pomodoro.sessions` history.
3. Keep a copy of your current GitHub repository files until the new version is confirmed.

## Deploy to GitHub Pages

1. Download and extract `preppilot_v3_6.zip`.
2. Open the `preppilot_v3_6` folder inside the extracted archive.
3. Replace the files at the root of your existing GitHub Pages repository with the contents of that folder. Upload the contents, not an extra nested `preppilot_v3_6` folder.
4. Commit and push the changes.
5. Once GitHub Pages finishes deploying, open the site and perform a hard refresh (`Ctrl + Shift + R`).
6. If you use the installed PWA, close its window completely and reopen it so the updated service-worker cache is loaded.

## What to expect after upgrade

- On startup, PrepPilot checks the saved Pomodoro focus-session history and creates any missing Study Log rows.
- Each row is keyed to the original Pomodoro session ID. Reopening or syncing the app should not create duplicates.
- The historical Friday 25-minute focus block shown in the Pomodoro chart should appear in Study Log after the upgrade **provided that session is still present in the saved Pomodoro history on that device or in the synced cloud history**.
- Study Log and Study Insights totals, subject breakdowns, heatmap and weekly matrix are calculated from the reconciled Study Log.
- Syllabus and Task Planner are now in the lower “More tools” section of the sidebar.

## Supabase

No SQL migration is required. The existing `user_data` payload continues to be used. When the account loads, local Pomodoro history is merged with the saved cloud history and any missing Study Log rows are reconciled.

## Verification checklist

1. Open Pomodoro and confirm the completed session still appears in its history.
2. Open Study Log. The same focus block should appear as a row with type **Pomodoro**, its exam/subject (if assigned), duration and one completed Pomodoro.
3. Refresh once. The row should remain and should not be duplicated.
4. Open Study Insights and check the focused-hour total and subject chart.
5. If the row does not appear, export a fresh JSON backup before changing or deleting any records. Check that the backup contains the session under `pomodoro.sessions` and whether a matching `sourcePomodoroSessionId` exists under `data.study`.

## Important

This release reconciles records present in the browser's saved Pomodoro history or the Supabase payload. It cannot recover a session that is absent from both. Keep the backup until the study history has been verified. No live test against your personal Supabase project is performed by this package build.
