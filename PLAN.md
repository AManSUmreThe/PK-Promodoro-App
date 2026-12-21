# Implementation Plan: Pomodoro Desktop

Companion to `README.md`. Assumes the suggested stack (Tauri + Svelte + TypeScript). Estimates are for one developer working part-time; adjust to your pace.

---

## Guiding Principles

- **Timer engine first.** Build and test the core logic as a pure TypeScript module with no UI or OS dependencies.
- **Timestamps, not ticks.** Store `endsAt` (or `startedAt` + accumulated pause time) and compute remaining time on each render.
- **Thin vertical slices.** Each milestone ends with something runnable.
- **Decide the open questions early** (see "Decisions Needed Before M1").

---

## Decisions Needed Before M1

| # | Question | Suggested default |
|---|----------|-------------------|
| D1 | If the computer sleeps mid-session, does the timer keep counting wall-clock time or pause? | Keep counting; if the session has ended on wake, mark it complete and notify |
| D2 | If the app quits mid-session, restore the running session on next launch? | Restore if still within its end time, otherwise discard |
| D3 | Does a skipped or reset focus session count toward stats? | No; only sessions that run to completion count |
| D4 | What is the "day" boundary for stats and streaks? | Local midnight |
| D5 | What happens if no system tray is available (e.g. stock GNOME)? | Disable close-to-tray and quit normally |
| D6 | Allow multiple app instances? | No; single-instance lock |

---

## Milestones

### M0: Project Setup (0.5 to 1 day)

- [ ] Initialize repo, `.gitignore`, license, and README/PLAN
- [ ] Scaffold Tauri + Svelte + TypeScript
- [ ] Add linting and formatting (ESLint, Prettier, `cargo fmt`, `clippy`)
- [ ] Add test runner (Vitest) and a CI workflow that runs lint and tests
- [ ] Define folder structure: `src/lib/timer`, `src/lib/storage`, `src/lib/notify`, `src/ui`, `src-tauri`

**Done when:** `npm run tauri dev` opens an empty window and CI is green.

---

### M1: Timer Engine (1 to 2 days)

- [ ] State machine: `idle`, `focus`, `shortBreak`, `longBreak`, with `running` and `paused` substates
- [ ] Actions: `start`, `pause`, `resume`, `reset`, `skip`
- [ ] Cycle logic: long break after N focus sessions; session counter
- [ ] Timestamp-based remaining-time calculation
- [ ] Event emitter or store: `tick`, `sessionComplete`, `stateChange`
- [ ] Unit tests with a fake clock covering: normal cycle, pause and resume, skip, reset, sleep and wake jump, custom durations, auto-start on and off

**Done when:** all engine tests pass and the engine has no imports from UI or Tauri.

---

### M2: Core UI (1 to 2 days)

- [ ] Main screen: large time display, state label (Focus / Break), session indicator (e.g. 2 of 4)
- [ ] Start / Pause / Resume, Reset, Skip buttons
- [ ] Progress ring or bar
- [ ] Keyboard shortcuts (guarded so they do not fire while typing in an input)
- [ ] Light / dark / system theme via CSS variables
- [ ] Basic accessibility: focus order, ARIA labels, contrast check

**Done when:** a full focus, break, focus cycle works from the UI using mouse and keyboard.

---

### M3: Settings and Persistence (1 day)

- [ ] Settings model with defaults and validation (min and max durations)
- [ ] Settings screen: durations, long-break interval, auto-start, sound, notifications, theme
- [ ] Persist to JSON in the OS app-data directory (via Tauri path APIs)
- [ ] Versioned schema with a migration hook
- [ ] Fall back to defaults if the file is missing or corrupt
- [ ] Persist and restore running-session state (decision D2)

**Done when:** changed settings survive a restart and a corrupted file does not crash the app.

---

### M4: Notifications and Sound (1 day)

- [ ] Native notification on session end (Tauri notification plugin), with permission handling
- [ ] Bundled alert sounds (check licenses), volume control, mute
- [ ] Different message for focus-ended vs break-ended
- [ ] Verify behavior when the window is hidden or minimized

**Done when:** an alert is audible and visible at the end of each session on all three OSes.

---

### M5: System Tray and Window Behavior (1 to 2 days)

- [ ] Tray icon with state-dependent icon (focus / break / paused)
- [ ] Tray menu: start/pause, skip, show window, quit
- [ ] Remaining time in tray title (macOS) and tooltip where supported
- [ ] Close-to-tray option, with fallback when no tray exists (decision D5)
- [ ] Single-instance lock (decision D6)
- [ ] Confirm the timer stays accurate while hidden

**Done when:** the app can run entirely from the tray for a full cycle.

---

### M6: Packaging and Release (1 to 2 days)

- [ ] App icon set and metadata
- [ ] Build installers: `.msi` or `.exe`, `.dmg`, `.AppImage` and `.deb`
- [ ] GitHub Actions release workflow for all three platforms
- [ ] Measure and record: cold start time, idle RAM, installer size against README targets
- [ ] Code signing and notarization plan (macOS notarization, Windows SmartScreen)
- [ ] Tag **v0.1.0**

**Done when:** installers from CI install and run on clean machines.

---

## v0.2: Productivity

| Task | Notes |
|------|-------|
| Task label input | Optional; stored with each completed session |
| Session log | Append-only local store (SQLite or JSON lines) |
| Daily stats | Sessions, focus minutes, streak (uses D3 and D4) |
| History view | Last 7 and 30 days |
| Daily goal | Target sessions and progress indicator |

## v0.3: Polish

| Task | Notes |
|------|-------|
| Mini always-on-top mode | Note Wayland limitations on Linux |
| Global shortcuts | User-configurable; may not work on Wayland |
| Launch at login | Per-OS autostart plugin |
| CSV export | From the session log |

---

## Testing Strategy

- **Unit:** timer engine, settings validation, stats calculations (fake clock, no I/O).
- **Integration:** storage read/write, corrupt-file recovery, migration.
- **Manual checklist per release:** sleep and wake, hide to tray, notification permission denied, system clock change, low-DPI and high-DPI, light and dark theme.
- **Performance check:** measure against the README targets at M6 and before each release.

---

## Risks and Mitigations

| Risk | Mitigation |
|------|------------|
| Linux tray support varies by desktop environment | Detect support, fall back to normal window behavior, document the AppIndicator requirement |
| Wayland blocks global shortcuts and always-on-top | Treat as best-effort, document limitations |
| Timer drift or wrong time after sleep | Timestamp-based design plus fake-clock tests |
| Unsigned binaries trigger OS warnings | Plan signing and notarization early; document the workaround for unsigned builds |
| WebView differences across OSes | Keep CSS simple; test on all three platforms in CI where possible |

---

## Suggested Order Summary

`M0 Setup` → `M1 Engine` → `M2 UI` → `M3 Settings` → `M4 Alerts` → `M5 Tray` → `M6 Release (v0.1.0)` → `v0.2` → `v0.3`
