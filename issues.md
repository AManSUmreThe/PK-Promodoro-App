# Pomodoro Desktop — Issues & Bug Tracker

## Summary

| Severity | Count |
|----------|-------|
| Blocker | 1 |
| Critical | 2 |
| Major | 3 |
| Minor | 4 |
| Enhancement | 5 |

---

## Blocker

### B-001: Windows app icon causes tauri-build failure (RC.EXE)

**Status:** Open  
**Priority:** Blocker  
**Component:** Packaging / Rust backend  
**Reported:** During M5 implementation

**Description:**  
`tauri-build` automatically searches for `src-tauri/icons/icon.ico` on Windows during `cargo build`. The manually generated `.ico` file was rejected by `RC.EXE` with error `RC2176: old DIB ... pass it through SDKPAINT`. This is because `System.Drawing.Bitmap.Save(ImageFormat::Icon)` does not produce the exact bottom-up DIB format that Windows Resource Compiler expects inside an ICO container.

**Impact:**  
`cargo build` fails on Windows. The app cannot be packaged without resolving this.

**Workarounds attempted:**
- Generated `.ico` via .NET `System.Drawing.Bitmap.Save(ImageFormat::Icon)` → RC.EXE rejects format
- Removed `icon.ico` and removed `"icon"` field from `tauri.conf.json` → `tauri-build` still auto-searches `icons/icon.ico` and fails with "not found"

**Suggested fixes:**
1. Delete `src-tauri/icons/icon.ico` and the entire `src-tauri/icons/` folder if `tauri-build` allows builds without it (untested).
2. Create a valid 32×32 ICO using a proper icon editor (GIMP, Aseprite, or online converter) that RC.EXE accepts.
3. Skip custom app icon for v0.1.0 and use Tauri's default icon.

**Related:** M6 — Packaging & Release

---

## Critical

### C-001: Image generation API unavailable (empty balance)

**Status:** Open  
**Priority:** Critical  
**Component:** Asset acquisition  
**Reported:** During M5.5 — Pixel Theme asset creation

**Description:**  
All 9 `tools.generate_image` calls failed because the OpenCode image model requires a paid balance. Pixel art assets (app icon, tray icons, capture orbs, companion sprite) could not be generated via AI.

**Impact:**  
No PNG/Pixel art assets were created via AI. Fallback: all assets were created programmatically as SVGs (scalable, sharp, tiny file size).

**Current state:**  
SVG versions exist for:
- Tray icons: `idle.svg`, `focus.svg`, `break.svg`, `paused.svg`
- Capture orbs: `orb-completed.svg`, `orb-active.svg`, `orb-upcoming.svg`
- Companion sprites: `companion-focus.svg`, `companion-break.svg`, `companion-paused.svg`

PNG tray icons were also generated via .NET `System.Drawing` (32×32 PNGs).

**Suggested fixes:**  
None required — SVGs work for frontend UI. App icon `.ico` still needed for Windows installer (see B-001).

---

### C-002: Tauri v2 tray API differences caused compilation errors

**Status:** Resolved (in code)  
**Priority:** Critical  
**Component:** Rust backend — system tray  
**Reported:** During M5 implementation

**Description:**  
Tauri v2 tray API differs significantly from v1:
- `Menu`, `MenuItem` are in `tauri::menu`, NOT `tauri::tray`
- `TrayEvent` does not exist; use `TrayIconEvent` with `MenuItemClick` / `DoubleClick` variants
- `on_tray_event` does not exist; use `on_menu_event` for menu clicks and `on_tray_icon_event` for icon events
- `TrayIconBuilder::new().id("main")` takes no arguments — `.id()` is a getter, not a setter

**Fix applied:**  
`src-tauri/src/main.rs` was rewritten to use the correct v2 API:
```rust
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{TrayIcon, TrayIconBuilder, TrayIconEvent};
...
.on_menu_event(|app, event| { ... })
```

---

## Major

### M-001: Single-instance lock not implemented

**Status:** Open  
**Priority:** Major  
**Component:** Rust backend  
**Decision:** D6 (from PLAN.md)

**Description:**  
The `tauri-plugin-single-instance` crate (v3.0.0-alpha.3) conflicts with Tauri v2 core (`tauri = "2"`), causing dependency resolution failure. Multiple app instances can currently run simultaneously.

**Impact:**  
User could start multiple Pomodoro instances, causing duplicate notifications and conflicting tray icons.

**Suggested fixes:**  
1. Find a Tauri v2-compatible single-instance plugin (check `tauri-plugin-single-instance` for v2 release).
2. Implement single-instance via named mutex or file lock in Rust `main()`.
3. Document the limitation for v0.1.0.

**Related:** PLAN.md decision D6

---

### M-002: Close-to-tray behavior not fully implemented

**Status:** Open  
**Priority:** Major  
**Component:** Frontend UI + Rust backend  
**Decision:** D5 (from PLAN.md)

**Description:**  
The `beforeunload` handler in `app.ts` is a no-op placeholder. Tauri v2 window close events need to be intercepted to hide instead of quit when close-to-tray is enabled.

**Impact:**  
Closing the window quits the app instead of minimizing to tray. Users on Windows expect close-to-tray behavior.

**Suggested fixes:**  
1. Add a Tauri command `hide_window` that calls `window.hide()`.
2. Listen to `tauri://webviewwindow-close-requested` or use `on_window_event` in Rust setup.
3. Wire the setting "Close button behavior: Minimize to tray" from settings to actual behavior.

**Related:** PLAN.md decision D5

---

### M-003: Global keyboard shortcuts not implemented

**Status:** Open  
**Priority:** Major  
**Component:** Rust backend + Frontend  
**Roadmap:** v0.3 — Global shortcuts

**Description:**  
Global shortcuts (start/pause while app is in background) require Tauri's global-shortcut plugin or native OS APIs. Not yet implemented.

**Impact:**  
User cannot control the timer when the app window is hidden/minimized to tray (except via tray menu).

**Note:** Wayland on Linux may block global shortcuts (documented risk in PLAN.md).

---

## Minor

### N-001: Duplicate button IDs in HTML (controls row vs battle menu)

**Status:** Open  
**Priority:** Minor  
**Component:** Frontend UI  
**Reported:** During M5.5 — Pixel Theme integration

**Description:**  
The battle menu buttons (`btn-start-pause-battle`, etc.) were given unique IDs after a refactor, but the original `controls` row buttons still share logical IDs. Need to verify no duplicate `id` attributes remain in the DOM.

**Impact:**  
`document.getElementById` may return the wrong element if duplicates exist. Currently battle menu buttons have `-battle` suffix, so this should be resolved — verify in testing.

---

### N-002: `set_tray_title` invoked on every tick (performance)

**Status:** Open  
**Priority:** Minor  
**Component:** Frontend + Rust backend

**Description:**  
`updateTrayTitle()` is called on every `tick()` event (animation frame, ~60fps) when the timer is running. It has a `lastTrayTitle` dedup check, but the invoke call still crosses the Tauri bridge every frame when the time changes (every second).

**Impact:**  
Negligible for modern machines, but unnecessary IPC traffic. Could be optimized to only update when seconds change.

**Suggested fix:**  
Throttle to once per second, or only call when `remainingTime` seconds value changes.

---

### N-003: Settings theme select includes Pokémon options but CSS may not fully apply

**Status:** Open  
**Priority:** Minor  
**Component:** Frontend CSS

**Description:**  
`pokemon-day` and `pokemon-night` theme options were added to the settings dropdown and CSS variables defined. However, the pixel theme components (HP bar, battle menu, capture orbs, companion sprite) are conditionally rendered based on `data-theme`. Need end-to-end verification that switching themes swaps all UI elements correctly.

**Impact:**  
User may select Pokémon theme and see mixed UI (e.g., circular ring still visible alongside HP bar).

---

### N-004: No `dist/` directory committed — frontend build output is gitignored

**Status:** Open  
**Priority:** Minor  
**Component:** Build / CI

**Description:**  
`vite build` outputs to `../src-tauri/target/release/bundle` which is inside the Rust `target/` directory (gitignored). The frontend must be built before `cargo build` can bundle it.

**Impact:**  
CI/CD must run `npm run build` before `cargo build --release`. Forgotten builds will package an empty or stale frontend.

**Suggested fix:**  
Document the build order in CI workflow and README:
```
npm run build  # produces frontend assets
cargo build --release  # bundles them into the binary
```

---

## Enhancement

### E-001: Add keyboard navigation visual indicator (▶ triangle) for battle menu

**Status:** Implemented (CSS only)  
**Priority:** Enhancement  
**Component:** Frontend CSS

**Description:**  
The `.battle-menu .btn::before { content: "▶ "; }` selector shows a selection triangle on hover/focus. Verified in CSS but not yet tested with actual keyboard Tab navigation.

**Verification needed:**  
Tab through battle menu buttons and confirm ▶ appears on focused button.

---

### E-002: Add `prefers-reduced-motion` support for companion sprite

**Status:** Open  
**Priority:** Enhancement  
**Component:** Frontend CSS + JavaScript

**Description:**  
The Pokémon theme guide specifies respecting Windows *Animation effects* setting. Companion sprite idle animation (2-frame bounce) should be disabled when `prefers-reduced-motion: reduce`.

**Current state:**  
Companion sprite is a static SVG (no animation implemented yet). No `prefers-reduced-motion` media query in CSS.

---

### E-003: Task label input not implemented (v0.2 feature)

**Status:** Open  
**Priority:** Enhancement  
**Roadmap:** v0.2 — Productivity

**Description:**  
FR-10: User can attach optional label to focus session. Not yet implemented.

---

### E-004: Session history / daily stats not implemented (v0.2 feature)

**Status:** Open  
**Priority:** Enhancement  
**Roadmap:** v0.2 — Productivity

**Description:**  
FR-11, FR-12: Completed session logging and daily/weekly statistics. Storage layer exists (`src/lib/storage/`) but no session log or stats calculations implemented.

---

### E-005: CSV export not implemented (v0.3 feature)

**Status:** Open  
**Priority:** Enhancement  
**Roadmap:** v0.3 — Polish

**Description:**  
FR-16: Export history to CSV. Not yet implemented.

---

## Testing Checklist (Pre-Release)

- [ ] Timer accuracy within 1 second over a full 25-minute session
- [ ] Timer survives system sleep/wake (timestamp-based, not tick-counting)
- [ ] Corrupted settings file falls back to defaults without crashing
- [ ] Settings persist across app restart
- [ ] Notification appears at session end (all 3 OSes)
- [ ] Sound alert plays at session end, mute toggle works
- [ ] Tray menu: Start/Pause, Skip, Show Window, Quit all work
- [ ] Tray tooltip shows remaining time
- [ ] App can run entirely from tray for a full cycle
- [ ] Keyboard shortcuts: Space (start/pause), R (reset), S (skip), Ctrl+Cmd+, (settings)
- [ ] Light / Dark / System theme switching
- [ ] Pokémon Day / Pokémon Night theme switching
- [ ] Cold start under 1 second
- [ ] Idle RAM under 100 MB
- [ ] Installer under 30 MB

---

## Known Working Features

| Feature | Status |
|---|---|
| Timer engine (start/pause/resume/reset/skip) | ✅ Tested (18/18 unit tests) |
| Cycle logic (focus/shortBreak/longBreak) | ✅ Tested |
| Timestamp-based sleep/wake recovery | ✅ Tested with fake clock |
| Settings persistence (JSON, corrupt-file fallback) | ✅ Implemented |
| Native notifications (notify-rust) | ✅ Implemented |
| Web Audio API sound alerts | ✅ Implemented |
| System tray menu (Start/Pause, Skip, Show, Quit) | ✅ Implemented |
| Tray tooltip with remaining time | ✅ Implemented |
| Light/Dark/System theme | ✅ Implemented |
| Pokémon Day/Night theme (CSS + assets) | ✅ Implemented (CSS + SVGs) |
| Fonts bundled (Press Start 2P, VT323) | ✅ Bundled (~271 KB) |
| `npm run build` succeeds | ✅ Verified |
| `npm test` passes (18/18) | ✅ Verified |
| `cargo build` succeeds | ✅ Verified (without custom ICO) |

---

## File References

- `README.md` — Product specification
- `PLAN.md` — Implementation plan with milestones M0–M6
- `progress.md` — Implementation progress log
- `src-tauri/src/main.rs` — Rust backend (commands, tray, notifications)
- `src-tauri/tauri.conf.json` — Tauri v2 configuration
- `src/lib/timer/engine.ts` — Pure TypeScript timer engine
- `src/lib/timer/__tests__/engine.test.ts` — 18 unit tests
- `src/lib/storage/` — Settings persistence layer
- `src/lib/notify/` — Notifications + Web Audio sound
- `src/ui/app.ts` — Frontend application logic
- `src/ui/styles.css` — All CSS including Pokémon pixel theme
- `index.html` — Application HTML
- `src-tauri/icons/` — Tray icons (SVG + PNG), app icon (ICO — problematic)
- `src/assets/fonts/` — Press Start 2P, VT323 (SIL OFL)
- `src/assets/companion-*.svg` — Companion sprite SVGs
