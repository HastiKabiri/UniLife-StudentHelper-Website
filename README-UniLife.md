# UniLife 2.0

**Your University Life, Organized.** A student-built workspace by Hastixie Studio.

UniLife runs as a vanilla HTML, CSS, and JavaScript application. Visitors enter a personal workspace immediately. It uses browser local storage. It provides academic years, semesters and modules, assignments, calendar views, grades, exams, notes, a focus timer, habit tracking, activity reports, a budget, and local reminders.

## Demo and personal records

Home includes Explore demo, which loads a fictional semester in a separate local workspace. My workspace returns to your personal records. Reset demo data asks for confirmation before replacing demo edits with a fresh sample semester. Personal records are preserved during both operations.

## Run locally

From the repository root, run:

```powershell
python -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000/unilife.html. Serve the app over HTTP instead of opening the HTML file directly. Use the same origin to retain existing browser data. Different hosts, ports and protocols each have independent browser storage.

```powershell
npm run build
npm run check
npm test
npm audit --offline
node tests/browser-smoke.mjs
```

The browser smoke script uses Node 24 and Chrome. Set `UNILIFE_CHROME` to the executable path when using a different installation. Run the build first. The test serves dist with the configured security headers from an ephemeral loopback server, uses a temporary browser profile, and writes screenshots to `docs/screenshots` when the relevant checks reach capture.

## Data migration

Open the upgrade on the original app origin. On first load, UniLife copies the legacy task, note, and habit arrays to `unilife_workspace_v2` and retains the original keys. Old habit entries have day numbers without month or year. UniLife displays those entries separately and uses dated check-ins for new records. The migration copies compatible appearance preferences and sound volume. Profile identity is entered again to keep legacy defaults out of the new profile.

There is no SQL database or SQL migration for this release. Keep the original storage keys until you have verified the new workspace. Settings exports and imports UniLife JSON backups. Import validates the file and asks before replacing the active workspace. Demo and personal backups are labeled and must be restored in the matching workspace. Clearing site data removes browser-local records.

## Vercel

Import the repository with the project root as the Vercel root and the framework preset set to **Other**. Leave dashboard build and output overrides blank. The repository configuration runs `npm run build` and serves only the files copied to `dist/`. This keeps historical design assets and screenshots outside the public output. Root `vercel.json` rewrites `/` to `/unilife.html` and sets security headers. The root `api/get-data.js` function provides a GET-only health response. Use a preview deployment to check `/`, the manifest, module requests, `/api/get-data`, and offline startup before changing the production deployment.

No environment variables are required. The study planner drafts revision schedules from exam topics, days remaining, available time, and competing deadlines. All planning runs in the browser.

See [upgrade audit](docs/UNILIFE_V2.md) and [verification matrix](docs/VERIFICATION_MATRIX.md) for scope and test evidence.
