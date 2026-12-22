# Pomodoro Desktop v0.2.0 — Productivity Release

## What's New

### Task Labels (FR-10)
Optionally attach a custom label to each focus session. Labels are stored with the session log and shown in Stats history.

### Session Log (FR-11)
All completed sessions are stored locally with timestamp, duration, session type, and label. Data never leaves your machine.

### Daily Stats (FR-12)
See today's focus sessions, focus minutes, total sessions, and streak counter right on the Stats screen.

### Daily Goal (FR-13)
Set a target number of focus sessions per day (default: 4) and track progress with a goal progress bar on the Stats screen.

### Stats Screen Enhancements
- **Goal progress bar** — visual indicator of daily goal progress
- **Weekly bar chart** — focus minutes per week across the last 4 weeks
- **Activity sparklines** — daily activity bars in the 30-day history
- **CSV export** — download your session history as a `.csv` file

## Polish & Bug Fixes

- Battle menu buttons centered with consistent heights (duplicate Settings button removed)
- Espeon/Umbreon walker sprites now show full muzzle/tail (no clipped frames)
- Ball shake uses smooth rotation animation instead of erratic frame stepping
- Walker patrol timing syncs on window resize (no foot sliding at any window size)
- Reduced motion respected across all animations
- Settings/Stats buttons reliably toggle their screens

## What's Still Coming (v0.3)

- Global keyboard shortcuts (start/pause from any app) — blocked on Tauri v2 plugin availability
- Launch at login — blocked on Tauri v2 plugin availability

## Installers

Built via `npm run tauri build` — MSI and NSIS installers available from CI releases.
