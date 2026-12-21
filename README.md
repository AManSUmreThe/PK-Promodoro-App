# Pomodoro Desktop

A lightweight, distraction-free desktop Pomodoro timer. It starts fast, uses minimal resources, and stays out of your way while you focus.

---

## Table of Contents

1. [Overview](#overview)
2. [Getting Started](#getting-started)
3. [Features](#features)
4. [Functional Requirements](#functional-requirements)
5. [Non-Functional Requirements](#non-functional-requirements)
6. [System Requirements](#system-requirements)
7. [Suggested Tech Stack](#suggested-tech-stack)
8. [Default Settings](#default-settings)
9. [Keyboard Shortcuts](#keyboard-shortcuts)
10. [Out of Scope](#out-of-scope)
11. [Roadmap](#roadmap)

---

## Getting Started

### Prerequisites

- Node.js LTS (recommended)
- Rust toolchain (for building the Tauri backend)
- Platform build tools:
  - **Windows:** Visual Studio Build Tools with C++ workload
  - **macOS:** Xcode Command Line Tools (`xcode-select --install`)
  - **Linux:** `build-essential` and WebKitGTK development packages

### Development

```bash
# Install dependencies
npm install

# Run in development mode (Vite dev server + Tauri)
npm run tauri dev

# Run tests
npm test

# Lint the codebase
npm run lint

# Build the frontend for production
npm run build
```

### Production Build

```bash
# Build frontend and package installers for all platforms
npm run tauri build

# Installers are output to src-tauri/target/release/bundle/
```

### Project Structure

| Path | Purpose |
|------|---------|
| `src/lib/timer/engine.ts` | Pure TypeScript timer engine (timestamp-based) |
| `src/lib/timer/types.ts` | Timer state and event types |
| `src/lib/storage/` | Settings and session log persistence |
| `src/lib/notify/` | Desktop notifications and sound alerts |
| `src/ui/app.ts` | Frontend application logic |
| `src/ui/styles.css` | All UI styles including Pokémon pixel theme |
| `src/ui/companion.ts` | Ball timer + walking companion animations |
| `index.html` | Application HTML |
| `src-tauri/src/main.rs` | Rust backend (commands, tray, single-instance lock) |
| `src-tauri/tauri.conf.json` | Tauri v2 configuration |
| `vite.config.ts` | Vite build configuration |

---

## Overview

The Pomodoro Technique alternates focused work sessions with short breaks. This app implements that cycle with a small, fast, offline-first desktop application.

**Design goals**

- **Lightweight:** low memory and CPU usage, small installer, instant startup.
- **Simple:** one main screen, no account, no sign-up.
- **Unobtrusive:** lives in the system tray and notifies you only when needed.
- **Private:** all data stays on your machine.

---

## Features

### Core (MVP)

- **Focus timer:** countdown for work sessions (default 25 min).
- **Short break:** default 5 min after each focus session.
- **Long break:** default 15 min after every 4 focus sessions.
- **Start / Pause / Resume / Reset / Skip** controls.
- **Auto-cycle:** optionally start the next session automatically.
- **Session counter:** shows the current position in the cycle (e.g. 2 of 4).
- **Desktop notifications** when a session or break ends.
- **Sound alerts** with a choice of a few built-in sounds and a volume control.
- **Configurable durations** for focus, short break, long break, and sessions before a long break.
- **System tray support:**
  - Remaining time shown in the tray tooltip or title.
  - Minimize to tray and quick controls from the tray menu.
- **Persistent settings** across app restarts.

### Productivity

- **Task label:** optionally name what you are working on for each session.
- **Daily stats:** completed sessions, total focus time, and a streak counter.
- **Simple history:** a view of the last 7 / 30 days.
- **Daily goal:** set a target number of sessions and track progress.

### Comfort and Customization

- **Light / Dark / System theme.**
- **Mini mode:** a small always-on-top floating timer.
- **Launch at login** (optional).
- **Close-to-tray** behavior (optional).
- **Do Not Disturb friendly:** respects OS focus modes where possible.

---

## Functional Requirements

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-1 | The user can start, pause, resume, reset, and skip a timer session. | Must |
| FR-2 | The app cycles through focus, short break, and long break per the configured rules. | Must |
| FR-3 | Durations (focus, short break, long break) and the long-break interval are user-configurable. | Must |
| FR-4 | The app shows a native desktop notification when a session ends. | Must |
| FR-5 | The app plays an audible alert when a session ends, and the user can mute or change it. | Must |
| FR-6 | The timer keeps running accurately when the window is minimized or hidden in the tray. | Must |
| FR-7 | The timer display is derived from timestamps, not tick counts, so it stays correct after sleep or suspend. | Must |
| FR-8 | Settings persist locally between launches. | Must |
| FR-9 | The tray icon shows the current state and exposes basic controls. | Should |
| FR-10 | The user can attach an optional label to a focus session. | Should |
| FR-11 | Completed sessions are logged locally with timestamp, duration, and label. | Should |
| FR-12 | The app shows daily and weekly statistics. | Should |
| FR-13 | The user can set a daily session goal. | Could |
| FR-14 | The app supports global keyboard shortcuts. | Could |
| FR-15 | The app offers a compact always-on-top mini mode. | Could |
| FR-16 | The user can export history to CSV. | Could |

---

## Non-Functional Requirements

### Performance

- Cold start in under **1 second** on a typical modern machine.
- Idle RAM usage ideally under **100 MB** (target: as low as the chosen stack allows).
- Near-zero CPU usage when idle or when the window is hidden.
- No background polling loops; use timers and events efficiently.

### Size

- Installer / binary footprint kept small (target under **30 MB**, lower if possible).

### Reliability

- Timer accuracy within **1 second** over a full session.
- Correct recovery after system sleep, hibernate, or clock changes.
- Graceful handling of a corrupted settings or history file (fall back to defaults, do not crash).

### Usability

- Fully operable by keyboard.
- Readable at a glance: large time display, clear state (Focus / Break).
- Accessible color contrast and scalable text.

### Privacy and Security

- Fully **offline**; no network access required.
- No telemetry, accounts, or ads.
- Data stored locally in the OS-standard user data directory.

### Portability

- Same codebase and behavior across supported operating systems.
- Follows platform conventions (tray/menu bar, notifications, autostart).

### Maintainability

- Timer logic separated from the UI so it can be unit tested.
- Clear module boundaries: timer engine, storage, notifications, UI.

---

## System Requirements

### Supported Platforms

| OS | Minimum |
|----|---------|
| Windows | Windows 10 or later (x64) |
| macOS | macOS 11 or later (Intel and Apple Silicon) |
| Linux | Recent distro with a system tray (GNOME needs an AppIndicator extension) |

### Hardware

- 1 GHz or faster CPU
- 256 MB free RAM
- 50 MB free disk space
- No GPU or network connection required

### Development Requirements

- Git
- A recent LTS version of Node.js (if using a web-based stack), or the Rust toolchain (if using Tauri)
- Platform build tools (e.g. Xcode Command Line Tools, Visual Studio Build Tools, or `build-essential` and WebKitGTK dev packages on Linux)

---

## Suggested Tech Stack

These are suggestions; any stack that meets the performance goals works.

| Layer | Recommended | Alternatives |
|-------|-------------|--------------|
| App shell | **Tauri** (small binary, low RAM) | Electron (heavier, familiar), Flutter Desktop, Qt |
| UI | Svelte / Vanilla JS + CSS | React, Vue |
| Timer engine | TypeScript module, timestamp-based | Rust module |
| Storage | JSON file or SQLite (local) | LocalStorage for settings only |
| Notifications | OS-native via shell plugin | |
| Packaging | Tauri bundler | electron-builder |

---

## Default Settings

| Setting | Default |
|---------|---------|
| Focus duration | 25 min |
| Short break | 5 min |
| Long break | 15 min |
| Sessions before long break | 4 |
| Auto-start next session | Off |
| Sound | On |
| Notifications | On |
| Theme | System |
| Launch at login | Off |
| Close button behavior | Minimize to tray |

---

## Keyboard Shortcuts

| Action | Shortcut |
|--------|----------|
| Start / Pause | `Space` |
| Reset | `R` |
| Skip | `S` |
| Open settings | `Ctrl/Cmd + ,` |
| Toggle mini mode | `Ctrl/Cmd + M` |
| Quit | `Ctrl/Cmd + Q` |

Global shortcuts (start/pause while the app is in the background) are optional and user-configurable.

---

## Out of Scope

To keep the app lightweight, these are intentionally excluded from the initial versions:

- Cloud sync or user accounts
- Team or social features
- Built-in task manager or project management
- Website or app blocking
- Mobile apps
- Third-party integrations (calendar, Slack, etc.)

---

## Roadmap

**v0.1.0 (MVP) — Released**
- Timer engine with focus / short break / long break cycle
- Start, pause, reset, skip
- Notifications and sound
- Configurable durations and persistent settings
- Basic tray support (Start/Pause, Skip, Show, Quit)
- Close-to-tray, single-instance lock
- Light / Dark / System + Pokémon Day / Pokémon Night themes
- Pokémon sprite animations (ball timer + walking companion)

**v0.2 — Productivity (In Progress)**
- Task labels per focus session ✅
- Session history (last 7 / 30 days) ✅ (7 days done, 30 days pending)
- Daily stats and daily goal ✅

**v0.3 — Polish (In Progress)**
- Mini always-on-top mode ✅ (Ctrl/Cmd + M)
- CSV export from session history ✅ (Stats screen → Export CSV)
- Global shortcuts (start/pause from background) — blocked: no Tauri v2 plugin yet
- Launch at login — blocked: no Tauri v2 plugin yet

**Future ideas**
- Custom sound uploads
- Weekly and monthly charts
- Optional ambient or white-noise sounds
- Localization

---

## License

To be decided (MIT is a common choice for small open-source utilities).
