# PrepPilot v3.5 — Exam-linked Pomodoro planning

- Added exam selector and per-exam Pomodoro task plans. Create subject/topic tasks and allocate a target number of focus blocks (for example, Quant = 4 and General Awareness = 3).
- Added task progress counts, remaining Pomodoros, Start/Continue actions and task removal.
- Completed focus blocks increment the linked planned task and are automatically written to the main Study log with date, exam, subject, task/topic, focused hours and Pomodoro count. A source session ID prevents duplicate Study-log entries.
- Added four selectable completion sounds (Bright bell, Digital alert, Three-note chime and Alternating alarm), a 10–100% volume slider and a Test sound button.
- Added independent options to auto-start a break after focus and auto-start focus after a break. Both are off by default.
- Existing absolute-deadline timing, browser notifications, pause/resume, refresh recovery and session history are retained.
- Pomodoro plans, sound preferences, automatic phase preferences and session history remain inside the existing `preppilot_pomodoro_v1` record and therefore continue to use the existing Supabase `_pomodoro` payload. No database migration is required.
- Full JSON backup/export and restore now include Pomodoro tasks, settings and history.
