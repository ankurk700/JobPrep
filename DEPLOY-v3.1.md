# PrepPilot v3.1 hotfix deployment

## First: repair Supabase table privileges

1. Open Supabase Dashboard → SQL Editor.
2. Open `supabase-permissions-fix.sql` from this ZIP.
3. Paste the whole script into SQL Editor and run it.
4. Confirm it completes without errors.

The script grants only `SELECT`, `INSERT`, and `UPDATE` on `public.user_data`, and `SELECT`, `INSERT`, and `DELETE` on `public.exam_documents` to the `authenticated` role. It revokes those two tables from `anon` and `PUBLIC`. RLS remains enabled; users can still access only rows where `user_id = auth.uid()`. Do not disable RLS and do not use the service-role key in the website.

## Second: update GitHub Pages

1. Back up PrepPilot data from Data & settings before replacing files.
2. Extract this ZIP.
3. Replace repository contents with the contents of the `preppilot_v3` folder.
4. Commit and push to the branch/folder used by GitHub Pages.
5. After deployment, open the site and hard refresh. The cache is versioned as `preppilot-v3-1-shell`; if an installed PWA still shows old files, close its app window and reopen it once.

## Verify

- Refresh the website while signed in: the login overlay should not flash.
- Open Data & settings: status should show `Connected · signed in as ...`.
- Add or edit an exam and wait for sync confirmation.
- Open the document vault; it should load without `42501` errors.

If `permission denied` remains, check that the SQL was run in the same Supabase project whose URL is configured in PrepPilot.
