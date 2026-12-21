# Issue Resolution Plan: Pomodoro Desktop

Companion to `issues.md`, `PLAN.md` and `progress.md`. This plan sequences the 15 tracked issues so that v0.1.0 can ship, and parks the rest on the v0.2 and v0.3 roadmap.

---

## 1. Goals

1. **Unblock the Windows build and packaging** (B-001, N-004).
2. **Make the app behave like a real tray app** (M-001, M-002, N-002).
3. **Close correctness and accessibility gaps** in the UI (N-001, N-003, E-001, E-002).
4. **Verify everything against the pre-release checklist** and the README targets.
5. **Keep roadmap items out of v0.1.0** (M-003, E-003, E-004, E-005).

---

## 2. Triage: Proposed Re-prioritization

Several issues are labeled by severity but are really roadmap items or non-problems. Re-triaging keeps the v0.1.0 scope honest.

| ID | Current | Proposed | Target | Reason |
|----|---------|----------|--------|--------|
| B-001 | Blocker | Blocker | v0.1.0 | `cargo build` fails on Windows |
| C-001 | Critical | **Closed (won't fix)** | n/a | SVG fallback works; the only remaining need (app icon) is covered by B-001 |
| C-002 | Critical (resolved) | **Resolved, needs verification** | v0.1.0 | Fixed in code; confirm on all three OSes and in CI |
| M-001 | Major | Major | v0.1.0 | Duplicate instances cause duplicate notifications and tray icons |
| M-002 | Major | Major | v0.1.0 | Close-to-tray is a default behavior in the README |
| M-003 | Major | **Enhancement** | v0.3 | Roadmap feature, not a defect |
| N-001 | Minor | Minor | v0.1.0 | Quick verification |
| N-002 | Minor | Minor (**may escalate**, see 4.5) | v0.1.0 | Possible bigger issue with hidden-window timing |
| N-003 | Minor | Minor | v0.1.0 | Theme must swap cleanly |
| N-004 | Minor | **Major** | v0.1.0 | The build output path is wrong, and release builds can ship a stale or empty frontend |
| E-001 | Enhancement | Minor (verify only) | v0.1.0 | Already implemented, needs a keyboard test |
| E-002 | Enhancement | Minor | v0.1.0 | Small CSS change with real accessibility value |
| E-003 | Enhancement | Enhancement | v0.2 | Task labels |
| E-004 | Enhancement | Enhancement | v0.2 | Session history and stats |
| E-005 | Enhancement | Enhancement | v0.3 | CSV export |

---

## 3. Execution Order

Dependencies drive the order. B-001 and N-004 block every packaged build, and N-002 must be checked before the tray-only test in M-002 can be trusted.

```
Phase 1  Unblock build        B-001 → N-004 → C-002 verify → C-001 close
Phase 2  Desktop behavior     M-001 → N-002 (incl. hidden-window check) → M-002
Phase 3  UI correctness       N-001 → N-003 → E-001 → E-002
Phase 4  Release verification Testing checklist, CI, size/RAM/startup measurements
Phase 5  Deferred             M-003, E-003, E-004, E-005
```

| Phase | Issues | Estimate |
|-------|--------|----------|
| 1 | B-001, N-004, C-002, C-001 | 0.5 to 1 day |
| 2 | M-001, N-002, M-002 | 1 to 1.5 days |
| 3 | N-001, N-003, E-001, E-002 | 1 day |
| 4 | Verification and release | 1 to 1.5 days |
| 5 | Deferred | Per roadmap |

Total to v0.1.0: roughly **3.5 to 5 days** of focused work.

---

## 4. Per-Issue Resolution

### Phase 1: Unblock the Build

#### B-001: Windows icon breaks `tauri-build`

**Root cause:** The `.ico` was produced by `System.Drawing.Bitmap.Save(ImageFormat.Icon)`, which does not write a DIB layout that `RC.EXE` accepts. Deleting the file does not help because `tauri-build` requires `icons/icon.ico` on Windows.

**Steps**

1. **Reproduce first.** `issues.md` is inconsistent here: "Known Working Features" says `cargo build` succeeds without a custom ICO, while the workaround notes say removal still fails. Reproduce on a clean checkout and record the exact error.
2. Prepare a square source image, ideally **1024×1024 PNG** with transparency (export the app icon artwork; any of Inkscape, resvg or sharp can render an SVG to PNG).
3. Delete the bad `src-tauri/icons/icon.ico`.
4. Generate the full icon set with Tauri's own tool, which writes a valid `.ico`, `.icns` and PNG sizes:
   ```bash
   npm run tauri icon ./app-icon.png
   ```
5. Check that `bundle.icon` in `tauri.conf.json` lists the generated files.
6. Run `cargo build` on Windows.

**Fallbacks (in order)**

- ImageMagick: `magick app-icon.png -define icon:auto-resize=256,128,64,48,32,16 src-tauri/icons/icon.ico`
- Ship v0.1.0 with Tauri's default template icon and replace it in a patch release.

**Acceptance**

- [ ] `cargo build` and `npm run tauri build` succeed on Windows with no `RC2176` error.
- [ ] The installer and the running app show the new icon.
- [ ] The icon set is committed.

---

#### N-004: Frontend build output path

**Root cause:** `vite build` writes to `../src-tauri/target/release/bundle`. That is Tauri's *bundler output* directory inside the Rust `target/` folder. `cargo clean` deletes it, the bundler writes there too, and it is gitignored, so a forgotten build packages a stale or empty frontend. Documenting the build order (the suggestion in `issues.md`) treats the symptom, not the cause.

**Steps**

1. Set Vite's output to a normal directory, such as `dist/`:
   ```ts
   // vite.config.ts
   export default defineConfig({
     build: { outDir: 'dist' },
   });
   ```
2. Point Tauri at it and let Tauri run the build for you:
   ```json
   {
     "build": {
       "beforeDevCommand": "npm run dev",
       "beforeBuildCommand": "npm run build",
       "frontendDist": "../dist"
     }
   }
   ```
3. Add `dist/` to `.gitignore`.
4. Release with `npm run tauri build`, which runs `beforeBuildCommand` automatically.
5. Document the commands in the README, and have CI call `npm run tauri build` rather than `cargo build --release` on its own.

**Acceptance**

- [ ] `npm run tauri build` from a clean checkout produces installers containing the current frontend.
- [ ] Deleting `src-tauri/target` and rebuilding does not lose frontend assets.
- [ ] CI uses the same command.

---

#### C-002: Tauri v2 tray API (resolved)

**Status:** Fixed in `main.rs`. Only verification and regression protection remain.

**Steps**

- [ ] Confirm the `tray-icon` feature is enabled for `tauri` in `Cargo.toml`.
- [ ] Confirm the tray builder uses a stable ID (check the v2 API: `TrayIconBuilder::with_id`).
- [ ] Add a short note to `progress.md` listing the v1 to v2 API differences so they are not reintroduced.
- [ ] Run the tray on Windows, macOS and Linux (see 5. Verification).

**Acceptance:** Tray appears and menu items work on all three OSes in CI or manual testing.

---

#### C-001: Image generation unavailable

**Decision:** Close as *won't fix*. SVG assets cover all in-app UI needs.

**Remaining follow-ups**

- [ ] Confirm the tray uses the **PNG** icons. Tauri tray icons need raster images; the SVGs are for the frontend only.
- [ ] Make sure the app icon source from B-001 is the only open asset task.

---

### Phase 2: Desktop Behavior

#### M-001: Single-instance lock

**Root cause:** The crate version in use (`tauri-plugin-single-instance` 3.0.0-alpha.3) does not match `tauri = "2"`.

**Steps**

1. Replace the alpha with the **2.x release line** of `tauri-plugin-single-instance` to match Tauri 2.
2. Register it **first** in the builder, and focus the existing window when a second launch is attempted:
   ```rust
   use tauri::Manager;

   tauri::Builder::default()
       .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
           if let Some(w) = app.get_webview_window("main") {
               let _ = w.unminimize();
               let _ = w.show();
               let _ = w.set_focus();
           }
       }))
       // ...other plugins and setup
   ```
3. If no compatible release resolves, fall back to a lock file or named mutex in `main()` and document the limitation.

**Acceptance**

- [ ] Launching the app twice leaves one process and one tray icon.
- [ ] The second launch brings the existing window to the front, including when it is hidden in the tray.

---

#### N-002: `set_tray_title` called every frame (and a possible bigger problem)

**Part A: Throttle IPC**

- [ ] Compute the displayed whole-seconds value from the remaining time.
- [ ] Call `set_tray_title` only when that value changes (once per second), keeping the existing `lastTrayTitle` guard.

**Part B: Check hidden-window timing (potentially important)**

The issue says `tick()` runs on animation frames (~60 fps). Browsers and webviews generally **pause `requestAnimationFrame` when a window is hidden or minimized**. If the tray title, tooltip and end-of-session notification depend on that loop, they may stop updating once the window is hidden to the tray, which would break "run entirely from the tray".

**Steps**

1. Verify: start a focus session with a short duration, hide the window to the tray, and watch the tray title and the end-of-session notification.
2. If it fails, move the time source off animation frames:
   - Simplest: drive the engine from `setInterval` (about 250 ms) and render from that.
   - Most robust: schedule the session-end event and tray updates **in Rust** from the stored `endsAt` timestamp, so they work even if the webview is throttled.
3. Keep the engine itself timestamp-based (already tested with a fake clock).

**Acceptance**

- [ ] `set_tray_title` is called at most once per second.
- [ ] With the window hidden, the tray time keeps updating and the session-end notification and sound still fire on time.

---

#### M-002: Close-to-tray

**Root cause:** The `beforeunload` handler is a placeholder, so closing the window quits the app.

**Steps**

1. Keep the setting available to Rust. Add managed state with two flags and a command the frontend calls when the setting changes:
   ```rust
   struct AppState {
       close_to_tray: AtomicBool,
       tray_available: AtomicBool,
   }

   #[tauri::command]
   fn set_close_to_tray(state: tauri::State<AppState>, enabled: bool) {
       state.close_to_tray.store(enabled, Ordering::Relaxed);
   }
   ```
2. Intercept the close request on the Rust side, so it works even if the webview is busy:
   ```rust
   .on_window_event(|window, event| {
       if let tauri::WindowEvent::CloseRequested { api, .. } = event {
           let s = window.state::<AppState>();
           if s.close_to_tray.load(Ordering::Relaxed)
               && s.tray_available.load(Ordering::Relaxed)
           {
               api.prevent_close();
               let _ = window.hide();
           }
       }
   })
   ```
3. Set `tray_available` after tray creation succeeds. If creation fails (for example stock GNOME), closing the window must **quit** (decision D5), otherwise the app becomes unreachable.
4. Load the saved setting at startup, and send the new value on every settings change.
5. Make sure **Quit** in the tray menu really exits (`app.exit(0)`) and does not just hide the window.
6. Remove the no-op `beforeunload` handler.

**Acceptance**

- [ ] With the setting on, the close button hides the window; the timer keeps running; tray "Show Window" restores it.
- [ ] With the setting off, the close button quits.
- [ ] Tray "Quit" always exits.
- [ ] With no tray available, the close button quits.
- [ ] The setting survives restart.

---

### Phase 3: UI Correctness and Accessibility

#### N-001: Duplicate element IDs

**Steps**

- [ ] Static check:
  ```bash
  grep -o 'id="[^"]*"' index.html | sort | uniq -d
  ```
  Output must be empty.
- [ ] Search `app.ts` for elements created dynamically with an `id` and check for collisions.
- [ ] Add a small unit or DOM test (Vitest with jsdom) that loads `index.html` and asserts all IDs are unique, so it cannot regress.
- [ ] Confirm that the controls row and the battle menu both trigger the same actions, and that all `getElementById` calls resolve to the intended element.

**Acceptance:** No duplicate IDs; test added and passing in CI.

---

#### N-003: Theme switching end to end

**Steps**

1. Define the matrix: themes (light, dark, system, pokemon-day, pokemon-night) against components (time display, progress indicator, controls, battle menu, HP bar, orbs, companion sprite, settings, fonts).
2. Make visibility **theme-driven in CSS** (for example `[data-theme^="pokemon"]` shows the HP bar and hides the ring, and the reverse otherwise), so that no JavaScript state can leave a mixed UI.
3. Switch themes at runtime (not just on load) and when the timer is running, paused and in each break state.
4. Capture a screenshot per theme and state for the release notes and for regression comparison.
5. **Naming and IP check before any public release:** "Pokémon" is a third-party trademark. Rename the themes to something generic (for example "Pixel Day" and "Pixel Night") and confirm the sprites, orbs and wording are original and do not resemble existing characters or items. Keep the OFL font licenses in the repo.

**Acceptance**

- [ ] Every theme swaps all components with no leftover elements from the previous theme.
- [ ] Theme choice persists across restart.
- [ ] Theme names and assets are safe to distribute.

---

#### E-001: Battle menu focus indicator

**Steps**

- [ ] Tab through every battle menu button and confirm the ▶ marker appears on the focused one.
- [ ] Apply the marker on `:focus-visible` as well as `:hover`.
- [ ] Make sure the marker does not shift the layout and that the menu has a visible focus style if a theme hides it.
- [ ] Consider marking the pseudo-element as decorative so screen readers do not read the triangle.

**Acceptance:** Keyboard-only navigation clearly shows the current button.

---

#### E-002: `prefers-reduced-motion`

**Steps**

1. Add a global rule:
   ```css
   @media (prefers-reduced-motion: reduce) {
     *, *::before, *::after {
       animation-duration: 0.01ms !important;
       animation-iteration-count: 1 !important;
       transition-duration: 0.01ms !important;
     }
   }
   ```
2. Cover progress ring and HP bar transitions, not only the sprite.
3. When the sprite idle animation is added, wrap it in `@media (prefers-reduced-motion: no-preference)`.
4. Test by toggling the OS animation setting (on Windows: Settings, Accessibility, Visual effects, Animation effects).

**Acceptance:** With reduced motion on, no decorative animation plays; the timer remains fully usable.

---

### Phase 5: Deferred (not in v0.1.0)

| ID | Item | Release | Notes and prerequisites |
|----|------|---------|-------------------------|
| M-003 | Global shortcuts | v0.3 | Use the Tauri global-shortcut plugin; add the plugin permissions to the capabilities file; handle registration failures; treat as best-effort on Wayland; make the keys configurable |
| E-003 | Task label | v0.2 | Optional field stored with each completed session |
| E-004 | Session log and stats | v0.2 | Decide first: skipped or reset sessions do not count (D3); day boundary is local midnight (D4). Storage layer already exists |
| E-005 | CSV export | v0.3 | Depends on E-004 |

---

## 5. Verification

Maps the pre-release checklist in `issues.md` to how each item gets checked.

| Checklist item | How | Automated? |
|----------------|-----|------------|
| Timer accuracy over 25 minutes | Compare against a wall clock over a full session | Manual |
| Sleep and wake recovery | Unit tests exist (fake clock); also do a real sleep test on each OS | Unit + manual |
| Corrupt settings fall back to defaults | Corrupt the file, launch | Unit + manual |
| Settings persist | Change, restart | Manual |
| Notification at session end (3 OSes) | Short-duration session, window hidden | Manual |
| Sound and mute | Same session | Manual |
| Tray menu actions | Click each item | Manual |
| Tray shows remaining time | Per-OS: title on macOS; tooltip where supported (Linux and Windows differ) | Manual |
| Full cycle from the tray | Hide the window, complete focus then break | Manual (also validates N-002 Part B) |
| Keyboard shortcuts | Space, R, S, settings; confirm they do not fire while typing in an input | Manual |
| Light, dark, system, pixel themes | See N-003 | Manual + screenshots |
| Cold start under 1 s | Measure on release build | Manual script |
| Idle RAM under 100 MB | Task manager or `ps`, release build | Manual |
| Installer under 30 MB | Check built installer sizes | CI step |

**Also add to CI**

- Lint, unit tests, DOM ID test.
- `npm run tauri build` on Windows, macOS and Linux runners.
- Artifact upload so installers can be smoke-tested on clean machines.

**Cleanups in `issues.md`**

- The shortcut in the checklist reads "Ctrl+Cmd+,"; it should be "Ctrl/Cmd+,".
- Update statuses as items close, and record the results of this plan in `progress.md`.

---

## 6. Risks

| Risk | Mitigation |
|------|------------|
| `tauri icon` output still rejected on a given machine | Use the ImageMagick fallback, then the default icon for v0.1.0 |
| No compatible single-instance plugin version | Lock-file or mutex fallback in `main()` |
| Hidden-window timers throttled (N-002 Part B) | Move end-of-session scheduling and tray updates into Rust |
| Close-to-tray strands users on desktops without a tray | `tray_available` flag; quit on close when no tray |
| Third-party branding in theme names and assets | Rename and review before public release (N-003) |
| Unsigned installers trigger OS warnings | Plan signing and notarization (see M6 in `PLAN.md`); document the workaround for unsigned builds |

---

## 7. Definition of Done for v0.1.0

- [ ] B-001, N-004, M-001, M-002, N-001, N-002, N-003 closed with acceptance criteria met.
- [ ] C-002 verified on Windows, macOS and Linux; C-001 closed.
- [ ] E-001 and E-002 verified.
- [ ] Pre-release checklist fully ticked.
- [ ] README targets (startup, RAM, size) measured and recorded.
- [ ] CI builds installers for all three platforms from a clean checkout.
- [ ] `issues.md` and `progress.md` updated; deferred items (M-003, E-003 to E-005) re-labeled for v0.2 and v0.3.
