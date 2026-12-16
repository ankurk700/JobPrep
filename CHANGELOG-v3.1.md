# PrepPilot v3.1 — Supabase permission and login startup fixes

- Added explicit minimum SQL table grants for the signed-in `authenticated` role.
- Added `supabase-permissions-fix.sql` for existing projects that show Postgres `42501 permission denied` errors.
- Revoked table access from `anon` and `PUBLIC` for the two private PrepPilot tables; RLS policies still enforce per-user row isolation.
- Hid the authentication overlay during Supabase session restoration to prevent the login screen flashing on refresh.
- Centralised session activation and avoided duplicate cloud loads from password sign-in plus auth events.
- Kept the app visible on database errors while showing a clear setup message; failed first-time cloud upserts no longer get reported as successful connections.
- Bumped the service-worker cache version so GitHub Pages clients fetch the updated authentication script.
