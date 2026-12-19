# PrepPilot v3.6 — Reconciled Study Log & Study Insights

## Pomodoro ↔ Study Log reconciliation

- Treats completed Pomodoro focus sessions as the source records and reconciles each session into the main Study Log using its stable session ID.
- Backfills missing Study Log rows from saved Pomodoro history when the app starts, after cloud data is applied, after Pomodoro history is imported, and immediately after a focus block completes.
- Uses an idempotent ID check so reloading or syncing does not create duplicate Study Log rows.
- Preserves Pomodoro-derived Study Log rows while merging older cloud payloads, and merges local Pomodoro session/task records rather than blindly replacing them with a stale cloud copy.
- Study Log rows include exam, subject, task/topic, focused duration, Pomodoro count, completion timestamp and a Pomodoro source marker.
- Deleting a Pomodoro-derived Study Log row also removes its corresponding Pomodoro history session and adjusts its planned task count, keeping the two views consistent.

## Study analytics and UI

- Adds a Study Insights workspace with date-range and exam filters.
- Adds focused-hour, active-day, average-hours and study-streak metrics.
- Adds a 91-day activity heatmap, subject-hours breakdown, time-of-day distribution and six-week subject matrix.
- Adds editable daily, weekly and monthly study-hour goals to the Study Log.
- Study Log has filters for exam, subject and date range, a combined manual/Pomodoro session timeline and CSV export.
- Moves Syllabus and Task Planner to a lower-priority “More tools” group at the bottom of the sidebar.

## Compatibility

- No Supabase SQL migration is required.
- Existing localStorage keys and Supabase payload shape are retained.
- The service-worker cache version is incremented so installed PWAs fetch the new app shell.
