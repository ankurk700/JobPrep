# PrepPilot v3.5.1 — reload-loop hotfix

- Fixed a possible repeated page reload during Supabase startup. Supabase stores payloads as JSONB, where object key ordering can differ from the browser's local JSON serialization; raw string comparison could incorrectly classify identical data as changed.
- Cloud/local comparisons now use recursive, key-order-independent JSON comparison while preserving array order.
- When real cloud changes are received, the running application model, Pomodoro module and dashboard panels update in place; no full page reload is triggered.
- Versioned the service-worker shell cache to `preppilot-v3-5-1-shell` so GitHub Pages clients fetch the hotfix assets.
- No database schema or Supabase SQL migration required. Existing exam, study log, Pomodoro plans, task allocations and preferences are retained.
