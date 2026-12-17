# PrepPilot v3.4

This release fixes background-tab Pomodoro timing and adds completion alerts.

- The Pomodoro countdown uses an absolute end time instead of subtracting one second per browser interval callback.
- A lightweight dedicated Web Worker checks the deadline, with a page timer as a fallback.
- Timer phases persist across refreshes and are recovered when PrepPilot is reopened.
- Optional browser/OS notifications and a completion chime can be enabled in the Pomodoro screen.
- Notification delivery uses `ServiceWorkerRegistration.showNotification()` when available, including for mobile browsers.
- The existing Pomodoro history key is preserved; no Supabase database migration is required.

See `DEPLOY-v3.4.md` before replacing the files in your GitHub Pages repository.

A regular web page cannot guarantee a timer notification after the browser/PWA is fully closed. For that, PrepPilot would need a server-side scheduled Web Push service, which is not part of this release.
