<div align="center">
  <img src="assets/readme/hastixie-studio.png" width="72" alt="Hastixie Studio black cat mark" />
  <h1>UniLife 2.0 — Portfolio Edition</h1>
  <p><strong>Your University Life, Organized.</strong></p>
  <p>A local-first student workspace by <strong>Hastixie Studio</strong>.</p>
</div>

UniLife brings coursework, study sessions, habits, and budgeting into one browser workspace. Open **Explore demo** to try a fictional semester at Cedar Bay University, or start with your own records.

## Application Preview

![UniLife dashboard in Matcha showing the fictional student's schedule, assignment deadlines, habits, and focus totals](docs/screenshots/desktop-demo.png)

### Coursework and planning

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/desktop-academic.png" alt="Academic workspace with the Cedar Bay semester and three colored module covers" /><br /><strong>Academic workspace &amp; module gallery</strong></td>
    <td width="50%"><img src="docs/screenshots/desktop-assignments.png" alt="Assignment table with course deadlines, priorities, statuses, and bulk actions" /><br /><strong>Assignment management</strong></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/desktop-calendar.png" alt="Weekly calendar with a recurring lecture, assignment, and exam revision sessions" /><br /><strong>Calendar</strong></td>
    <td width="50%"><img src="docs/screenshots/desktop-exam-planner.png" alt="Statistics midterm with revision progress and a dated study plan" /><br /><strong>Exam &amp; revision planner</strong></td>
  </tr>
</table>

<details>
  <summary>More desktop views and themes</summary>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/desktop-gpa-calculator.png" alt="Grade tracker displaying cumulative GPA, semester grades, and a future GPA projection" /><br /><strong>GPA &amp; CGPA calculator</strong></td>
    <td width="50%"><img src="docs/screenshots/desktop-analytics.png" alt="Midnight analytics view showing study minutes by module and daily focus progress bars" /><br /><strong>Analytics &amp; progress charts</strong></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/desktop-notes.png" alt="Notes archive listing fictional lecture and interview notes with folders and search" /><br /><strong>Notes archive</strong></td>
    <td width="50%"><img src="docs/screenshots/desktop-note-editor.png" alt="Sakura Markdown editor previewing a graph traversal table and equations" /><br /><strong>Markdown editor</strong></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/desktop-focus-timer.png" alt="Running Pomodoro in Midnight with a Data Structures study goal and focus history" /><br /><strong>Focus timer</strong></td>
    <td width="50%"><img src="docs/screenshots/desktop-habit-tracker.png" alt="Habit tracker with dated check-ins for active recall and lecture review" /><br /><strong>Habit tracker</strong></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/desktop-budget-management.png" alt="Student budget showing MYR income, expenses, spending limits, and savings goals" /><br /><strong>Budget management</strong></td>
    <td width="50%"><img src="docs/screenshots/desktop-achievements.png" alt="Cyber theme achievements page with unlocked milestones and a reward history" /><br /><strong>Achievements</strong></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/desktop-theme-settings.png" alt="Sakura settings showing language, theme, typography, and accessibility preferences" /><br /><strong>Settings &amp; theme customization</strong></td>
  </tr>
</table>

</details>

### Mobile &amp; Persian RTL

<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/mobile-dashboard.png" alt="Mobile dashboard with the fictional semester greeting and study totals" /><br /><strong>Mobile dashboard</strong></td>
    <td width="33%"><img src="docs/screenshots/mobile-calendar.png" alt="Mobile calendar with large date cells and the fictional lecture and deadlines" /><br /><strong>Mobile calendar</strong></td>
    <td width="33%"><img src="docs/screenshots/mobile-persian.png" alt="Persian dashboard on mobile with right-to-left controls, greeting, and metrics" /><br /><strong>Persian on mobile</strong></td>
  </tr>
</table>

<details>
  <summary>See the full Persian desktop layout</summary>

  <img src="docs/screenshots/desktop-persian-rtl.png" alt="Persian dashboard in Lavender with the navigation rail on the right and translated controls" />

</details>

## What you can do

- **Plan a semester.** Organize modules, track assignments and subtasks, manage recurring events, and turn exam revision plans into calendar sessions.
- **Study and review.** Calculate GPA and CGPA, write Markdown notes with live preview, and record focused study with a Pomodoro timer and automatic breaks.
- **Track progress.** Log habits, view study analytics, manage recurring expenses and savings goals, and see XP and milestone history.
- **Make it yours.** Rearrange dashboard widgets, choose English or Persian with RTL layout, and switch between Apple Light, Midnight, Matcha, Sakura, Cyber, and Lavender.

## Architecture &amp; local data

| Layer | Technology and responsibility |
| --- | --- |
| Interface | HTML and CSS for responsive layouts, theme tokens, and RTL. Vanilla JavaScript in `Codes/script.js` handles navigation and interactions. |
| Model | `Codes/model.js` handles records, calculations, import validation, and legacy migration. `Codes/locale.js` provides Persian interface copy. |
| Persistence and offline | LocalStorage keeps personal and demo data under separate keys. A service worker caches the static application shell. |
| Build and tests | A dependency-free Node.js build outputs `dist/`. Node's test runner and headless Chrome verify the model and browser workflows. |

Records stay in the current browser. **Settings** exports and restores JSON backups. **My workspace** returns to personal records, and **Reset demo data** restores the fictional semester after confirmation. An optional HTTPS module cover is requested from its image host.

## Run locally

Use Node.js 24 and Python 3. From the repository root, run:

```sh
npm run build
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [the local workspace](http://127.0.0.1:8000/unilife.html) and select **Explore demo**. No account, API key, or database setup is required. See the [setup and hosting guide](README-UniLife.md) for more detail.

## Verification &amp; limitations

The [verification matrix](docs/VERIFICATION_MATRIX.md) records **24 of 26 showcase requirements verified (92.3%)**. The production build, syntax checks, 20 unit tests, dependency audit, and Chrome regression passed. Browser coverage includes 224 route, language, and viewport combinations, offline reload, and persistence after a browser restart.

```sh
npm run build
npm run check
npm test
npm audit --offline
node tests/browser-smoke.mjs
```

The browser suite needs Chrome. Set `UNILIFE_CHROME` if it is installed at a different path.

- Actual PWA installation and standalone launch remain unverified. Full screen-reader and physical touch checks also remain open.
- Calendar import supports all-day and floating local-time ICS events with simple recurrence. The Markdown preview supports basic equation syntax.
- Browser storage is device- and origin-specific. Export a backup before clearing site data.

<div align="center">
  <p>Made with 💚 by <strong>Hastixie Studio</strong></p>
  <a href="https://github.com/HastiKabiri"><img src="assets/readme/github.svg" width="24" alt="Hastixie Studio on GitHub" /></a>
  &nbsp;
  <a href="https://www.linkedin.com/in/hasti-kabiri-717551306/"><img src="assets/readme/linkedin.svg" width="24" alt="Hasti Kabiri on LinkedIn" /></a>
</div>
