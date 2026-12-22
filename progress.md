# Pomodoro Desktop — Implementation Progress

Stack: Tauri v2 + Svelte/Vanilla TS + TypeScript + Rust

## Completed

### M0 — Project Setup ✅
- Tauri v2 backend compiles (`cargo build` succeeds)
- `ping` command registered and working
- `tauri.conf.json` configured for Tauri v2 schema
- App icon generated for Windows build
- `tauri dev` runs successfully (Vite served separately on :5173)
- `npm run build` succeeds (tiny footprint: ~7.8KB JS, ~5.3KB CSS)

### M1 — Timer Engine ✅
- Pure TypeScript, no UI/OS dependencies (`src/lib/timer/engine.ts`)
- Timestamp-based (`endsAt`), not tick-counting — correct across sleep/suspend
- State machine: idle/running/paused × focus/shortBreak/longBreak
- Actions: start, pause, resume, reset, skip
- Cycle logic: long break after N focus sessions, session counter
- `tick()` method for animation-frame-driven updates
- **18/18 unit tests pass** (`npm test` green): normal cycle, pause/resume, skip, reset, sleep/wake jump, custom durations, auto-start on/off

### M2 — Core UI ✅
- Large time display, state label (Focus / Break), session indicator
- Start / Pause / Resume, Reset, Skip buttons
- Progress ring (CSS/SVG)
- Keyboard shortcuts (Space / R / S), guarded against firing while typing in inputs
- Light / Dark / System theme via CSS variables + `data-theme` attribute
- Basic accessibility: ARIA labels, focus order, contrast colors
- Full focus → break → focus cycle works from UI via mouse and keyboard
- App running successfully via `tauri dev`

### M3 — Settings & Persistence ✅
- Storage types defined (`src/lib/storage/types.ts`): `AppSettings`, defaults, schema versioning
- Frontend storage module (`src/lib/storage/index.ts`): `loadSettings` / `saveSettings` with corrupt-file fallback to defaults
- Tauri backend commands: `storage_read`, `storage_write` using OS app-data directory
- Settings screen wired into UI: durations, auto-start, sound, notifications, theme
- Settings persist and apply to engine config on save; survive restart; corrupt file → defaults

## Next Steps

### M3 — Settings & Persistence (1 day)
- Settings screen: durations, long-break interval, auto-start, sound, notifications, theme
- Persist to JSON in OS app-data directory (via Tauri path APIs)
- Versioned schema with migration hook
- Fall back to defaults if file missing or corrupt
- Persist and restore running-session state on launch

### M4 — Notifications & Sound ✅
- Native desktop notifications via Tauri command (`notify-rust` backend) + fallback to document.title
- Programmatic alert sounds via Web Audio API (no external files/license issues): rising chime for focus, descending tone for break, simple beep
- Volume/mute control tied to settings checkbox
- Different message for focus-ended vs break-ended sessions (FR-4, FR-5)
- Wired into `sessionComplete` engine event

### M5 — System Tray & Window Behavior ✅
- System tray icon with menu (Start/Pause, Skip, Show Window, Quit)
- Tray tooltip shows remaining time (updated via `set_tray_title` Tauri command)
- Frontend listens to `tray-action` events for tray controls
- `quit_app` command for clean shutdown from tray
- notify-rust for cross-platform native notifications

### Phase 1 — Build Unblocking ✅
- B-001: Fixed Windows ICO (proper bottom-up DIB format accepted by RC.EXE)
- N-004: Vite outputs to `dist/`, `tauri.conf.json` uses `beforeBuildCommand`/`beforeDevCommand`
- C-002: Tauri v2 tray API verified in code
- C-001: Closed (won't fix — SVG fallback works)

### Phase 2 — Desktop Behavior ✅
- M-001: Single-instance lock via TCP port bind (port 47123)
- N-002 Part A: Tray title throttled via `lastTrayTitle` (only changes once per second)
- N-002 Part B: Switched from `requestAnimationFrame` to `setInterval(250ms)` — timer keeps running when window hidden
- M-002: Close-to-tray implemented (Rust `AppState` with `AtomicBool`, `on_window_event` close interception, frontend setting wired)

### Phase 3 — UI Correctness ✅
- N-001: No duplicate element IDs in index.html
- N-003: Theme-driven visibility via CSS `[data-theme^="pokemon"]` selectors
- E-001: Battle menu focus indicator (▶ on :focus-visible/:hover)
- E-002: `prefers-reduced-motion` CSS rule added

### Phase 5 — Pokémon Sprite Animations ✅
- Sprite strips copied to `src/assets/sprites/` (ball-shake.png, espeon-walk.png, umbreon-walk.png)
- `src/ui/companion.ts` — `createCompanion()` drives ball shake at 25%/50%/75% of focus session; sparkle frame on break/complete
- `index.html` — `.ball-timer > #ball.ball` replaces progress ring; `.walk-lane > .walker` walks bottom edge (both hidden outside Pokémon themes)
- `src/ui/styles.css` — ball-shake keyframes, walk-cycle + patrol keyframes, day→espeon / night→umbreon image mapping, reduced-motion overrides
- `src/ui/app.ts` — companion wired to engine listener with once-per-second guard; updates `data-phase`/`data-running` on `<body>`
- `tsc --noEmit` passes; ESLint clean

### Phase 4 — Release Verification ✅
- GitHub Actions CI workflow (`.github/workflows/ci.yml`) — lint + tests + frontend build on push/PR
- GitHub Actions release workflow (`.github/workflows/release.yml`) — builds installers for Windows, macOS, Linux on tag push
- ESLint config (`.eslintrc.json`) — lint rules pass with 0 errors, 0 warnings
- `.gitignore` updated — `dist/`, `node_modules/`, `.env`, IDE folders
- `npm run build` — succeeds (~16KB JS, ~15KB CSS)
- `npm test` — 18/18 timer engine tests pass
- `npm run lint` — passes clean (0 errors, 0 warnings)
- `cargo build` — succeeds with `icon: ["icons/icon.ico"]` in `tauri.conf.json` (B-001 resolved)
- Vite `outDir: 'dist'` + Tauri `frontendDist: "../../dist"` + `beforeBuildCommand` (N-004 resolved)
- No duplicate element IDs in `index.html` (N-001 resolved)
- `set_tray_title` throttled via `lastTrayTitle` guard (N-002 Part A resolved)
- Timer uses `setInterval(250ms)`, keeps running when window hidden (N-002 Part B resolved)
- Single-instance lock via TCP port 47123 (M-001 resolved)
- Close-to-tray via `on_window_event` CloseRequested (M-002 resolved)
- Tauri v2 tray API (Menu/MenuItem in `tauri::menu`, `on_menu_event`) (C-002 resolved)
- `prefers-reduced-motion` CSS rules (E-002 resolved)

### M6 — Packaging & Release (v0.1.0) ✅
- App icon set and metadata (ICO created, referenced in tauri.conf.json bundle.icon)
- CI/CD workflows configured — tag-based releases triggered
- Build installers: .msi/.exe, .dmg, .AppImage/.deb — workflow triggered via tag push
- Code signing / notarization — planned, not yet implemented
- Tag v0.1.0 — done and pushed to origin

### v0.2 — Productivity ✅ (Completed)
- Task label input per focus session (FR-10) — input field on timer screen, cleared after session logs
- Session log storage (FR-11) — `loadSessionLog`, `saveSessionLogEntry` in `src/lib/storage/index.ts`
  - SessionLogEntry: id, sessionType, label, durationSeconds, completedSeconds, startedAt, endedAt, date
  - Stored as JSON array under `promodoro-sessions` key in OS app-data dir
- Daily stats computation (FR-12) — `computeDailyStats`, `computeStreak` in storage layer
- Daily goal setting (FR-13) — `dailyGoal` in AppSettings (default 4), configurable in settings screen
- Stats screen — today's stats with goal progress bar, weekly breakdown (last 4 weeks) with bar chart,
  recent 30-day history with activity sparklines, CSV export
- Engine: `startedAt` tracked in TimerState, `CompletedSession` emitted on sessionComplete event
- `npm run build`, `npm test` (18/18), `npm run lint`, `tsc --noEmit` all pass

### v0.3 — Polish (In Progress)
- Mini always-on-top mode (FR-15) ✅
  - `body[data-mini-mode="true"]` CSS compacts UI (smaller timer, hidden hints, compact buttons)
  - Ctrl/Cmd + M keyboard shortcut toggles mini mode
  - `WebviewWindow.setAlwaysOnTop()` pins window above others
  - Reduced motion respected
- Popup widget mode (FR-15 extended) ✅
  - Ctrl/Cmd + P keyboard shortcut toggles widget mode (borderless, always-on-top, compact 320×120)
  - `set_widget_mode`, `get_widget_mode`, `set_window_position` Rust commands
  - Widget shows only time + state label, hides all controls
- CSV export (FR-16) ✅
  - "Export CSV" button on stats screen
  - Exports session log with date, type, label, durations, timestamps
  - Downloads as `.csv` file with date-stamped filename
- Global shortcuts (FR-14) — Blocked: no `tauri-plugin-global-shortcut` for Tauri v2 yet
- Launch at login — Blocked: no auto-launch plugin for Tauri v2 yet

## Key Decisions (D1–D6)
- D1: Sleep mid-session → keep counting wall-clock time; notify on wake if ended
- D2: Quit mid-session → restore if still within end time, else discard
- D3: Skipped/reset session → does NOT count toward stats
- D4: Day boundary → local midnight
- D5: No tray (stock GNOME) → disable close-to-tray, quit normally
- D6: Multiple instances → no; single-instance lock via TCP port bind (port 47123) — Tauri v2 plugin incompatible with tauri v2 core, used fallback per plan