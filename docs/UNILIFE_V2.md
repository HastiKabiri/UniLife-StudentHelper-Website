# UniLife 2.0 upgrade

## Baseline audit

Baseline main ref: edc9cce17b50faf3d57fa9efdf4b437bc6ef6534. The bundled Git executable was later recovered and the local branch fast-forwarded to ccfbbad before the showcase commit. Existing source consists of a static HTML entry, a vanilla CSS/JS pair, a trivial Vercel JSON endpoint, a nested Vercel rewrite, original assets, and historical UI captures. There is no configured database, object storage, real identity provider, or build pipeline.

The legacy entry referred to CSS and JS at the wrong paths. The welcome and sign-in views provided local navigation and profile mutation with hardcoded identity defaults. Habit records used undated day numbers. Focus decremented an interval counter, task creation ignored reminder and start controls, notes rendered unsanitized HTML and used fixed dates, and feedback only displayed a local success screen. Profile preferences and guest records were browser-local. Existing storage keys are retained for migration recovery.

## Phases

- [x] 0. Inventory code, identify security and persistence risks, record baseline ref.
- [ ] 1. Workspace architecture, design tokens, navigation and local storage.
- [ ] 2. Daily overview, academic structure, tasks, calendar, grades and exams.
- [ ] 3. Notes, focus, habits and analytics.
- [ ] 4. Budget, achievements and notifications.
- [ ] 5. Deterministic study planner, personalization, localization and PWA.
- [ ] 6. Verification, accessibility and deployment documentation.

See the verification matrix for the state of individual workspaces.

## Revised portfolio scope

The application opens directly to a personal workspace. The fictional demo is optional, with independent local data and a confirmed reset. JSON backup and restore replace the active workspace only after validation and confirmation. Accounts, cloud persistence, cross-device sync, and hosted AI are outside the portfolio scope. The original checklist remains a historical record. The verification matrix records both denominators.
