# Deploy PrepPilot v3.4

1. Download a fresh PrepPilot JSON backup. The Pomodoro history is also available from **Pomodoro → Export CSV**; export it too as a precaution.
2. Extract `preppilot_v3_4.zip`.
3. Upload the **contents** of the `preppilot_v3_4` folder to the root of the same GitHub Pages repository, replacing the previous files.
4. Commit and push the changes.
5. Open PrepPilot over its HTTPS GitHub Pages URL and hard-refresh (`Ctrl + Shift + R`).
6. If you installed PrepPilot as a PWA, close it fully and reopen it after the new service worker activates. If old assets remain, clear the site's cached files/service-worker data and reload.
7. Open **Pomodoro** and click **Enable browser notifications**. Allow notifications in the browser/OS prompt. Keep **Notify me** enabled. The completion sound can be independently switched off.

## What to expect

- Starting a timer and switching to another browser tab will not pause elapsed time. The display is recomputed from the saved end timestamp when updates run.
- A desktop/OS notification should appear when a focus or break phase finishes while PrepPilot remains open in another tab or window.
- If the browser suspends the page or its worker aggressively, the alert may be delayed until the worker/page is scheduled again, but the countdown will still catch up correctly.
- Refreshing or reopening PrepPilot restores a running timer. If its deadline passed while the page was closed, the phase is completed when the page starts again.
- Browser notifications require a supported browser, HTTPS and permission. Keep OS Focus Assist / Do Not Disturb settings in mind.

## Important limitation

This release does **not** send alerts after the browser/PWA has been completely closed, after the operating system has terminated the app, or while the device is powered off. That requires a server-side push scheduler and Web Push subscription flow. No Supabase migration is needed for v3.4.
