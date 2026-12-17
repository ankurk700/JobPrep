# PrepPilot v3.4 — Pomodoro reliability and alerts

## Fixed
- Replaced decrement-on-interval countdown logic with an absolute end timestamp. Background-tab timer throttling can no longer make the Pomodoro lose elapsed time.
- Timer phase and deadline are saved locally and restored after refresh/reopen. If a phase deadline passed while the page was away, it is completed once when PrepPilot next runs.
- Added a dedicated lightweight Web Worker deadline watcher with an interval fallback. The worker checks the absolute deadline rather than counting down ticks.
- Added duplicate-completion protection across multiple open PrepPilot tabs using the persisted phase ID.

## Added
- Optional system notifications at the end of focus sessions and breaks.
- A notification-permission button directly in the Pomodoro screen.
- Optional completion chime and an in-page completion banner.
- Pomodoro notification and sound preferences are stored alongside Pomodoro history and are included in existing cloud sync because the same storage key is retained.
- Updated the service-worker cache and precache list to include `pomodoro-worker.js`.

## Notification limits
- With PrepPilot open (even in a background tab), browser/OS notifications can appear after permission is granted. Exact delivery timing depends on browser scheduling and device power settings.
- A regular tab/PWA cannot run a local timer after the browser or app has been fully closed or the device is powered off. That would require a server-side scheduled push system; it is not included in this release.
- Browser/OS notification permission must be enabled by the user. On mobile, persistent notifications are sent through the service worker.

No Supabase SQL migration is required.
