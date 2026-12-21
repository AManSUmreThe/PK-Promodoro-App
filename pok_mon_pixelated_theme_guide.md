# Pokémon-Inspired Pixelated Theme Guide (Windows)

A design and resource blueprint for giving **Pomodoro Desktop** a nostalgic, handheld RPG look inspired by classic Game Boy Color and Game Boy Advance Pokémon games—tailored specifically for **Windows 10 and Windows 11** while keeping the app lightweight, readable, and distraction-free.

> **Copyright Note:** If you plan to publish or distribute this app publicly, use **original, Pokémon-inspired pixel art** (e.g., custom creature sprites, generic capture orbs, and original 8-bit jingles) rather than ripped Nintendo/Game Freak assets.

## 1. Visual Direction & Core Principles

* **Era Reference:** Late Game Boy Color (Gold/Silver/Crystal) meets Game Boy Advance (FireRed/LeafGreen/Emerald).
* **Sharp Edges Everywhere:** Avoid soft drop shadows, gradients, and rounded pill buttons. Use crisp 90-degree corners, stepped pixel borders, and solid 1-color hard shadows.
* **Nearest-Neighbor Scaling (Windows DPI):** Windows displays often run at 100%, 125%, 150%, or 200% scaling. All pixel art icons and sprites must be exported and displayed using nearest-neighbor scaling so they stay razor-sharp instead of blurry.
* **Clarity First:** Keep the main timer screen uncluttered—like a clean RPG battle HUD—so the countdown remains readable at a glance.

## 2. Color Palettes

Use two variants (Day and Night) so the theme works seamlessly with the Windows Light / Dark mode setting.

### Day Mode (Overworld / Classic Dialogue Box)

| Role | Color Name | Hex | Usage |
| ----- | ----- | ----- | ----- |
| Base Background | Dialogue Cream | `#F8F8F0` | Main window background |
| Surface / Panel | Soft Parchment | `#E8E8D8` | Cards, settings panels, progress track |
| Border / Frame | Ink Charcoal | `#282828` | Double-bordered RPG frames and dividers |
| Primary Text | Deep Ink | `#181818` | Timer digits, headings, button labels |
| Secondary Text | Slate Gray | `#585858` | Subtitles, session counts, hints |
| Focus Accent | Trainer Crimson | `#D83830` | Focus state, active HP/progress bar |
| Short Break Accent | Viridian Green | `#38A848` | Short break state, healed/rest bar |
| Long Break Accent | Cerulean Blue | `#3078D8` | Long break state |
| Paused / Idle | Poké Slate | `#888890` | Paused state, inactive indicators |

### Night Mode (Johto Night / GBC Dark)

| Role | Color Name | Hex | Usage |
| ----- | ----- | ----- | ----- |
| Base Background | Midnight Navy | `#181C28` | Main window background |
| Surface / Panel | Deep Slate | `#242A3B` | Cards, settings panels, progress track |
| Border / Frame | Light Pixel Gray | `#D8DCE8` | Double-bordered RPG frames |
| Primary Text | Crisp Off-White | `#F4F6FA` | Timer digits, headings |
| Secondary Text | Muted Periwinkle | `#9AA4BC` | Subtitles, hints |
| Focus Accent | Coral Red | `#F05850` | Focus state |
| Short Break Accent | Mint Green | `#48D070` | Short break state |
| Long Break Accent | Sky Blue | `#58A8F8` | Long break state |
| Paused / Idle | Dim Steel | `#6C768E` | Paused state |

*Accessibility Check:* Ensure all text and active accents meet WCAG AA contrast against their respective backgrounds, especially in Day Mode.

## 3. Typography

Choose open-source (SIL Open Font License) pixel fonts so they can be bundled offline without licensing issues:

* **Timer Readout & Headings:** *Press Start 2P* or *Silkscreen*.
  * Use fixed-width / tabular spacing for the timer numbers so the digits never shift horizontally as seconds tick down.
  * Keep the timer large and bold so it is legible even in compact or mini always-on-top mode.
* **Labels, Menus & Settings:** *VT323* or *Segoe UI* (native Windows fallback) for smaller text (below 12px) to prevent eye strain in the Settings view.
* **Rendering:** Keep font sizes at integer multiples of the font's native pixel grid (typically 8px, 16px, 24px, 32px, 48px) so letterforms stay crisp under Windows ClearType.

## 4. UI Components & Windows Window Styling

### Window Chrome & Title Bar

* **Custom Pixel Title Bar (Optional):** Hide the default Windows title bar and draw a slim pixel-styled bar matching the Day/Night theme, with crisp pixel-art Minimize, Pin (Mini Mode), and Close buttons on the top right.
* **Native Title Bar (Simpler):** If using the standard Windows title bar, sync its dark/light mode with the app's active theme so Windows 11's Mica/dark chrome doesn't clash with Day Mode.

### Classic RPG Dialogue Frame

* Wrap the main timer area and settings panels in a **double-line pixel border** (an outer dark border, a thin inner light gap, and an inner dark border).
* Add small stepped pixel notches at the four corners to mimic handheld RPG text boxes.

### HP-Bar Progress Indicator

* Replace a smooth circular progress ring with a **horizontal RPG HP/EXP bar**.
* Display the bar inside a dark pixel frame with a small `TIME` or `FOCUS` label on the left.
* Fill the bar in discrete pixel segments rather than a smooth sub-pixel slide.
* Shift the bar color based on the active state (Crimson for Focus, Green for Short Break, Blue for Long Break).

### Session Cycle Counter (4-Session Indicator)

* Represent the 4 focus sessions before a long break using **4 pixel capture-orb icons** in a horizontal row:
  * **Completed:** Full color, crisp outline.
  * **Active:** Full color with a subtle bounce or highlight frame.
  * **Upcoming:** Empty/dimmed outline.

### Buttons & Keyboard Navigation

* Style Start, Pause, Reset, and Skip as **flat rectangular menu items** inside a command box (resembling a 2×2 RPG battle menu: *FIGHT / BAG / POKÉMON / RUN*).
* Show a **classic pixel selection triangle (`▶`)** to the left of whichever button is currently hovered or focused via keyboard (`Tab` / `Space`).
* On button press, shift the button down by 2 pixels and remove its hard drop shadow for a tactile click feel.

## 5. Windows Pixel Art & Icon Asset Checklist

Create all icons on a strict pixel grid (16×16 or 32×32) using a tool like Aseprite, Piskel, or LibreSprite.

### Windows App Icon (`.ico`)

* **Design:** A 32×32 pixel-art capture orb with a tiny timer dial or clock hands in the center.
* **Packaging:** Export as a multi-resolution `.ico` file containing **16×16, 24×24, 32×32, 48×48, and 256×256** frames (upscaled with nearest-neighbor) so it looks sharp in the Windows taskbar, Alt+Tab switcher, Start Menu, and installer.

### Windows System Tray Icons (`src-tauri/icons/tray/`)

Windows supports full-color icons in the taskbar notification area. Export crisp **32×32 PNG / `.ico`** files with a subtle dark or light 1px pixel outline so they stay visible on both dark and light Windows taskbars:

* **Idle:** Empty pixel orb outline.
* **Focus:** Red/active pixel orb.
* **Break:** Green pixel berry or potion bottle.
* **Paused:** Dimmed pixel orb with two crisp vertical pause bars.
* **Tray Tooltip:** Show remaining time and current state on hover (e.g., `Focus — 18:42 remaining`).

### Optional Companion Sprite (Main Screen)

* Place a small 32×32 pixel companion character above or beside the timer:
  * **Focus:** Determined/studying pose (optional slow 2-frame idle animation).
  * **Break:** Sitting, sipping a drink, or sleeping with tiny floating pixel `Z`s.
  * **Paused:** Standing still in a neutral frame.

## 6. 8-Bit Sound & Windows Toast Notifications

### Chiptune Audio Alerts

Use short, gentle 8-bit square-wave or triangle-wave tones (either synthesized via Web Audio or exported as tiny mono `.ogg` / `.wav` files under 15 KB each):

* **Focus Ended:** A cheerful 4-to-5 note ascending "healing" or "victory" jingle.
* **Break Ended:** A crisp 2-note "ready / menu confirm" chime.
* **UI Click (Optional):** A very soft, short 8-bit menu blip when pressing Start/Pause/Reset (must respect the app's mute toggle).

### Windows Toast Notification Copy

Keep native Windows Toast notifications brief and playful, and respect Windows Focus Assist / Do Not Disturb:

* **Focus Ended:** *"Focus session complete! Take a 5-minute rest to recover."*
* **Long Break Earned:** *"4 sessions cleared! Time for a 15-minute long break."*
* **Break Ended:** *"You're fully rested! Ready for the next focus session?"*

## 7. Performance & Accessibility Checklist

* **Tiny Footprint:** Keep all bundled pixel PNGs, `.ico` files, and fonts under 150 KB total so the app stays well within its fast cold-start and small Windows installer targets.
* **Reduced Motion:** Respect the Windows *Animation effects* (`prefers-reduced-motion`) setting by turning off any blinking cursors, bouncing orbs, or animated companion sprites.
* **Keyboard First:** Ensure the `▶` menu cursor clearly tracks keyboard focus so the entire app can be operated effortlessly with `Space`, `R`, `S`, `Ctrl + ,`, `Ctrl + M`, and `Tab`.