# Deploy PrepPilot v3.3 to GitHub Pages

1. Download and extract `preppilot_v3_3.zip`.
2. Keep a fresh JSON backup from PrepPilot before replacing the repository files.
3. Upload the **contents** of the extracted `preppilot_v3_3` folder to the same GitHub repository and replace the previous version's files.
4. Commit and push to the branch configured for GitHub Pages.
5. Open the deployed site and perform a hard refresh (`Ctrl + Shift + R`).
6. If you use the installed PWA, close it fully and reopen it after the service worker updates. If it still shows the previous layout, clear the site's cached files/service-worker data and reload.

## What changed

- Independently scrollable sidebar.
- Adjustable 85%–130% interface/text scale in Data & Settings.
- Random motivational quote card on Overview with New quote, Copy and Start focus session actions.
- Updated service-worker cache version.

## Database

No Supabase SQL changes or database migration are required for v3.3. Keep your existing Supabase project URL, publishable/anon key, login setup and RLS policies unchanged.

## Preference storage

Theme, sidebar collapse and text scale remain local browser preferences. The text-scale setting is stored separately per browser/device; it does not change your Supabase account data.
