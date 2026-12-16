# Deploy PrepPilot v3.2

1. Download a JSON backup from the existing PrepPilot website before replacing files.
2. Extract this release ZIP.
3. Upload the **contents** of the `preppilot_v3_2` folder to the root of your existing GitHub Pages repository, replacing the previous app files.
4. Keep your existing Supabase project URL/key configured in Data & settings. No SQL migration is required for this visual update.
5. Commit and push, then hard-refresh the deployed page (`Ctrl+Shift+R`).
6. Use the moon/sun button in the top bar to switch themes. For text size and desktop sidebar settings, open Data & settings.

Theme and text-size preferences are saved in the current browser/device. They are not exam data and do not sync through Supabase.

This is a front-end visual upgrade only. It does not change the database schema, RLS policies, sign-in flow, or stored tracker records.
