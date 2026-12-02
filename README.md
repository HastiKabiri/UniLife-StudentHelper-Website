<div align="center">
  <h1>UniLife 2.0 — Portfolio Edition</h1>
  <p><strong>Your University Life, Organized.</strong></p>
  <p><img src="https://raw.githubusercontent.com/devicons/devicon/v2.17.0/icons/html5/html5-original.svg" width="42" alt="HTML5" /> &nbsp; <img src="https://raw.githubusercontent.com/devicons/devicon/v2.17.0/icons/css3/css3-original.svg" width="42" alt="CSS3" /> &nbsp; <img src="https://raw.githubusercontent.com/devicons/devicon/v2.17.0/icons/javascript/javascript-original.svg" width="42" alt="JavaScript" /></p>
</div>

UniLife is an interactive portfolio project built with HTML, CSS, and vanilla JavaScript. Organize a semester, manage assignments and exams, plan revision, and record focused study.

[Open UniLife](https://unihelper-unilife.vercel.app/)

## Preview

![UniLife dashboard showing the fictional student workspace](docs/screenshots/desktop-demo.png)

Open **Explore demo** from Home to try a fictional semester. Your personal workspace and demo edits are stored separately in the current browser. Settings includes JSON backup and restore.

## What you can explore

- Organize academic years, semesters, and modules. Switch between the module gallery, list, and table. Track assignment deadlines, priorities, and checklists across four views, and update or delete selected assignments together.
- Schedule recurring classes and exams, move or skip individual occurrences, and import supported ICS files. Exam revision drafts appear in the calendar after you save them. Calculate GPA using percentages, letter grades, and weighted assessments.
- Recover local note drafts and preview Markdown tables and equations. Run a Pomodoro with an automatic break and optional ambient sound. Log habits across selectable history ranges and visualize study and academic activity.
- Manage recurring expenses, import UniLife transaction CSV files, view achievement milestones and reward history, and customize dashboard widgets, themes, and language.

## Architecture and privacy

The application is a dependency-free HTML, CSS, and JavaScript workspace. `Codes/script.js` handles UI and interactions, `Codes/model.js` handles calculations and stored data, and `Codes/locale.js` contains Persian interface translations. The app stores personal and fictional demo records under separate LocalStorage keys. A service worker caches the static shell for offline use. Core functionality requires no account, credentials, or server.

Records stay in the browser on this origin. An optional HTTPS module cover is loaded from its image host. Back up your workspace in Settings before clearing browser data or moving to another browser. Use **My workspace** to leave the demo, or **Reset demo data** to restore its initial fictional records after confirmation.

## Screenshots

[Academic workspace](docs/screenshots/desktop-academic.png) · [Calendar](docs/screenshots/desktop-calendar.png) · [Assignments](docs/screenshots/desktop-assignments.png) · [Notes](docs/screenshots/desktop-notes.png) · [Note editor](docs/screenshots/desktop-note-editor.png) · [Analytics](docs/screenshots/desktop-analytics.png) · [Mobile calendar](docs/screenshots/mobile-calendar.png) · [Persian RTL](docs/screenshots/mobile-persian.png)

## Getting started

From the repository root, run:

```sh
npm run build
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [localhost:8000/unilife.html](http://localhost:8000/unilife.html). See [workspace and deployment documentation](README-UniLife.md) and [feature verification](docs/VERIFICATION_MATRIX.md).

## Verification and limitations

Run `npm run check`, `npm test`, and `npm audit --offline`. Build first, then run `node tests/browser-smoke.mjs` with Chrome available. The [verification matrix](docs/VERIFICATION_MATRIX.md) lists exact coverage and remaining limitations, including the limits of ICS interoperability, Markdown and equation syntax, and browser accessibility and installation testing.

## Manual hosting

Run `npm run build` and publish the contents of `dist/` to an HTTPS static host at the domain root. Configure the host to serve `unilife.html` for `/`. Keep the asset paths intact and serve `sw.js` as JavaScript from the root. Confirm manifest, asset, and offline startup behavior after publishing.

## Credits

Technology icons are from [Devicon](https://github.com/devicons/devicon).

---
<div align="center">
  <img src="assets/readme/hastixie-studio.png" width="90" alt="Official Hastixie Studio black cat logo" />
  <p>Made with 💚 by <strong>Hastixie Studio</strong></p>
  <p>
    <a href="https://github.com/HastiKabiri"><img src="assets/readme/github.svg" width="24" alt="GitHub" /></a>
    &nbsp;
    <a href="https://www.linkedin.com/in/hasti-kabiri-717551306/"><img src="assets/readme/linkedin.svg" width="24" alt="LinkedIn" /></a>
  </p>
  <sub>© 2026 Hastixie Studio</sub>
</div>
