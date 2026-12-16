# PrepPilot v3.3 — Navigation, reading scale and dashboard interaction

## What's new

- Sidebar now has an independent vertical scroll area with a visible, subtle scrollbar. The navigation, privacy note and Data & Settings remain reachable on short desktop viewports and mobile drawer layouts.
- Replaced the two-option text setting with an adjustable 85%–130% slider in 5% steps, plus decrease, increase and reset controls.
- The adjustable reading scale applies to the whole interface consistently, rather than scaling only selected sidebar elements. It is saved locally per browser/device.
- Added a rotating motivational reminder to the Overview dashboard. Users can generate another quote, copy it, or start a focus session directly from the dashboard.
- Added a small Pomodoro bridge function for the dashboard shortcut. Existing focus sessions are not restarted if a focus timer is already running.
- Bumped the service-worker cache name so GitHub Pages/PWA clients fetch the updated interface assets.

## Data and compatibility

- No Supabase schema or SQL migration is required.
- No exam, syllabus, study-log, mock, task, account or document records are changed.
- Existing theme and sidebar preferences are preserved.
- Existing text-size preference migrates automatically: `normal` becomes 100%, and `large` becomes 110% unless a newer percentage setting already exists.
- Reading-scale preference is stored locally in `preppilot_text_scale_v2`; it is device/browser-specific, like the previous appearance setting.

## Notes

The text-size control scales the overall interface (text and controls together) to keep the layout coherent. Browser push notification delivery remains unchanged from v3.2.
