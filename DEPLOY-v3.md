# Deploy PrepPilot v3 on your existing GitHub Pages site

1. From the current live PrepPilot site, use **Data & settings → Download backup** first.
2. Download `preppilot_v3.zip` and extract it.
3. Upload **the files inside the extracted `preppilot_v3` folder** to the root of the existing GitHub repository, replacing the older files. Keep the repository's existing GitHub Pages branch and folder settings unchanged.
4. Confirm `advanced.js` is at the same level as `index.html`, `app.js`, `cloud.js` and `styles.css`.
5. Commit and push. Once the GitHub Pages deployment completes, visit the site and hard-refresh it once. The v3 service worker uses a new cache name and updates the cached shell.
6. Check the exam tracker, deadlines view and notification centre. Your old `preppilot_data_v1` records are retained by the new app. The separate reminder store is created automatically and is included in future backups and Supabase cloud sync.

If Supabase was already connected in v2, keep using the same project URL, public anon/publishable key and login. No new SQL migration is required for v3 because the added exam fields and reminder payload are kept in the existing per-user JSON record. The private document bucket remains unchanged.

## Reminder limitation

In-app reminders and OS/browser notifications work while PrepPilot is open and checking dates. The service worker can display a received Web Push event, but this ZIP does not include a scheduled push sender/provider. It cannot guarantee notifications while the browser is completely closed.
