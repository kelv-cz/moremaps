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
