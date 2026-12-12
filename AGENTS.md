# RAWMaps Codex Instructions

Before doing any work in this project, read these local project notes first:

- `C:\zaloha\codex-rawmaps\README.md`
- `C:\zaloha\codex-rawmaps\PROJECT.md`
- `C:\zaloha\codex-rawmaps\NEXT_THREAD.md`

Treat those files as the project map for RAWMaps. Do not rediscover the app from scratch.

Key rules:

- RAWMaps lives in `X:\moremaps.org\www` and is served from `vps:/www/moremaps.org/www`.
- Search only likely root files first: `index.html`, `css.css`, `rm.js`, `ui.js`, `world.js`, `space.js`, `routes.js`, `router.js`, `lazy.js`, `globe.js`, `measure.js`, `titles.js`, `support.js`.
- Do not recursively scan large folders such as `tiles`, `images`, or `data` unless the task specifically needs them.
- Before editing existing project files, create a backup under `C:\zaloha\codex-rawmaps\backups\rawmaps-YYYYMMDD-HHMMSS-<task>\` and verify nonzero file size.
- Do not write project files on `X:` with direct `Set-Content`.
- Prefer local temp copy, edit there, then copy back with `Copy-Item` or `C:\rclone\rclone.exe copyto`.
- After editing JavaScript, run `node --check`.
- After important changes, verify the VPS copy with `C:\rclone\rclone.exe lsl vps:/www/moremaps.org/www/<file>`.
- The user prefers direct execution for ordinary CSS/JS changes. Do not ask confirmation for trivial edits; make the change, verify, and report concisely.

## Mandatory production browser verification (all agents, including GitHub-only sessions)

- Read this file before changing Moremaps. The local Windows paths above apply only when that environment is available.
- For CSS/UI, popup, map interaction, projection and performance changes, verify the actual deployed application at https://moremaps.org using Playwright/Chromium, not only isolated HTML or source-code checks.
- Use the existing GitHub Actions browser infrastructure: `.github/workflows/moremaps-browser.yml` and `tests/playwright.config.cjs`. For small changes prefer a narrowly scoped regression test rather than triggering the entire 90-minute suite.
- A GitHub-only agent can trigger a push-enabled test by committing its targeted test/workflow and retrieve the run, job logs and artifacts with the GitHub connector. Check that the tested production asset version matches the intended deployment. Do not claim a run has completed until its results have actually been retrieved.
- Check narrow and wide layouts as applicable; measure actual rendered geometry, clipping and interactions. Test representative affected map types, including both projections when sharing code. For performance, distinguish measured browser results from estimates; GitHub's software GPU is not a mobile hardware benchmark.
- Do not report a visual fix as verified based on syntax checks, simulated DOM, isolated layouts, successful deployment or an uncompleted test. If testing is blocked, report the exact blocker and the available test/run link. Never invent test counts or results.
- Keep this verification part of the task; do not make the user repeatedly request it.
