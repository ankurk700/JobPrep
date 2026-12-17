# Deploy PrepPilot v3.5

1. Download the v3.5 ZIP and extract the `preppilot_v3_5` folder.
2. In your existing GitHub Pages repository, replace the deployed project files with the contents of that folder. Keep the files at the same repository root/location as the prior release.
3. Commit and push the changes.
4. Open PrepPilot and hard-refresh with `Ctrl + Shift + R`. If using the installed PWA, close it fully and reopen it once so the v3.5 service-worker cache is activated.
5. Open Pomodoro, choose an exam, create subject tasks, and use **Test sound** to confirm the selected sound and volume.

## Existing data and Supabase

- No Supabase SQL migration is required. The Pomodoro plan, session history and preferences are stored in the existing `preppilot_pomodoro_v1` JSON record, already included in the private `_pomodoro` field synced by the existing cloud integration.
- Completed focus sessions are also added to the existing main Study log record. The main Study log entry includes a source session ID so it will not duplicate when restored or reprocessed.
- Download a full JSON backup before replacing files. v3.5 also includes Pomodoro data in the full backup and restores it when the backup contains a Pomodoro section.
- Sound volume controls the PrepPilot-generated audio signal, not the operating-system output volume or the volume of another app. Browser/OS audio mixing and muted tabs can still affect audibility.
- Automatic phase starts are off by default and can be enabled independently.
