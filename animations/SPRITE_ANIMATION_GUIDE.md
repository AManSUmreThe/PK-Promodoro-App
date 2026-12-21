# Sprite Animation Guide: Shaking Ball Timer and Walking Companion

How to turn the two sprite sheets into animations for the Pomodoro app:

- **Shaking ball** is the timer visual in the pixel themes. It shakes at 25%, 50% and 75% of a focus session and shows the sparkle frame when the session is complete.
- **Espeon** walks along the bottom of the window in the **day** theme, **Umbreon** in the **night** theme.

Everything uses plain CSS sprite animation (`steps()` on a horizontal strip). There is no animation library and no JavaScript animation loop, which keeps idle CPU near zero.

---

## 1. What you get

| File | Contents | Frame size | Frames |
|------|----------|-----------|--------|
| `ball-shake.png` | Middle row of the ball sheet | 132 x 123 px | 5 |
| `espeon-walk.png` | Top row of the walker sheet | 132 x 164 px | 5 |
| `umbreon-walk.png` | Bottom row of the walker sheet | 132 x 159 px | 5 |

Each file is a transparent horizontal strip with equally sized frames, so frame *n* starts at `n x 132 px`.

**Ball strip frames**

| Frame | Use |
|-------|-----|
| 0 | Resting (also the first shake frame) |
| 1 | Wobble, lid tilted one way |
| 2 | Wobble, ball rotated |
| 3 | Wobble, lid tilted the other way |
| 4 | Sparkle ("caught", session complete) |

Frames 0 to 3 are the shake loop; frame 4 is a static reward frame.

---

## 2. Rebuilding the strips (optional)

Skip this if you use the three PNGs above. Do it if you replace the sheets or want other rows.

Requirements: Python 3 with `pip install pillow numpy`. Save `build_sprites.py` in `tools/`.

### 2.1 Look at what the script sees

```
python tools/build_sprites.py balls-sheet.png --probe
python tools/build_sprites.py walkers-sheet.png --probe
```

For these sheets the results were:

- **Ball sheet (768 x 768):** 3 rows of 5 clearly separated frames.
- **Walker sheet (800 x 416):** 2 rows, but the frames in each row **touch each other**, so each row reports as one wide block (about 656 px). The small sun and moon icons at the right edge are reported as extra columns.

### 2.2 Export the strips

The ball frames have gaps between them, so the default `gap` mode works:

```
python tools/build_sprites.py balls-sheet.png ball-shake.png --rows 3 --row 1 --cols 5 --preview ball-shake-preview.gif --fps 6
```

The walker frames touch, so cut them on a fixed spacing (`grid` mode). `--box` limits the search area so the sun and moon icons are excluded, and each row needs its own box because the rows start at slightly different x positions:

```
python tools/build_sprites.py walkers-sheet.png espeon-walk.png --split grid --box 41,40,703,203 --rows 1 --row 0 --cols 5 --pitch 130 --preview espeon-preview.gif --fps 8

python tools/build_sprites.py walkers-sheet.png umbreon-walk.png --split grid --box 49,218,703,376 --rows 1 --row 0 --cols 5 --pitch 130 --preview umbreon-preview.gif --fps 8
```

The script prints the frame size and the matching CSS values. Open the preview GIFs to check the loop.

### 2.3 Troubleshooting

| Symptom | Fix |
|---------|-----|
| `found N column band(s) but --cols is 5` | Frames touch. Use `--split grid --pitch N` as above. |
| A sliver of the neighbouring frame shows at an edge | Change `--pitch` by 1 px (try 129 to 132) and re-check the preview. |
| The sun or moon icon appears in a strip | Lower the right edge of `--box` so it stops before the icon. |
| The ball jitters between frames | Gap mode centres each frame, so slightly different frame shapes can drift; use `--split grid` to keep the sheet's own alignment. |
| `found 1 row(s) but --rows is 3` | Run `--probe` and set `--rows` and `--box` to match. |

---

## 3. Add the assets

Copy the three strips into the project:

```
src/assets/sprites/ball-shake.png
src/assets/sprites/espeon-walk.png
src/assets/sprites/umbreon-walk.png
```

Vite bundles any file referenced by a CSS `url()`, so no extra config is needed. Optional: run `oxipng` or `pngquant` on the strips to cut their size (about 100 to 130 KB each now).

---

## 4. HTML

Add the two decorative elements to `index.html`. They are `aria-hidden` because the real time text stays in the DOM for screen readers.

```html
<!-- Replaces the progress ring in the pixel themes -->
<div class="ball-timer" aria-hidden="true">
  <div id="ball" class="ball"></div>
</div>

<!-- Walking lane along the bottom edge of the window -->
<div class="walk-lane" aria-hidden="true">
  <div class="walker"></div>
</div>
```

Keep the existing time display (for example under the ball). Remove or hide the static `companion-*.svg` image so the walker replaces it.

---

## 5. CSS

Add to `src/ui/styles.css`.

```css
/* ---------- Pixel sprites: shared ---------- */
:root {
  /* Art is about 4 screen px per art pixel, so 0.5, 1 and 1.5 stay crisp.
     Other values work but may soften the edges. */
  --ball-scale: 1;
  --walker-scale: 0.5;
}

.ball-timer,
.walk-lane { display: none; }

[data-theme^="pokemon"] .ball-timer { display: grid; place-items: center; }
[data-theme^="pokemon"] .walk-lane  { display: block; }

/* Hide the circular ring when the ball is the timer */
[data-theme^="pokemon"] .progress-ring { display: none; }

/* ---------- Ball ---------- */
.ball {
  --fw: 132px;           /* frame width  */
  --fh: 123px;           /* frame height */
  --step: calc(var(--fw) * var(--ball-scale));

  width: var(--step);
  height: calc(var(--fh) * var(--ball-scale));
  background: url("../assets/sprites/ball-shake.png") 0 0 / calc(var(--step) * 5) 100% no-repeat;
  image-rendering: pixelated;
}

@keyframes ball-shake {
  from { background-position-x: 0; }
  to   { background-position-x: calc(var(--step) * -4); } /* frames 0 to 3 */
}

/* One burst = two wobble cycles, then it returns to the resting frame */
.ball.is-shaking { animation: ball-shake 0.9s steps(4) 2; }

/* Sparkle frame (frame 4) */
.ball.is-caught { background-position-x: calc(var(--step) * -4); }

/* ---------- Walker ---------- */
[data-theme="pokemon-day"] {
  --walker-img: url("../assets/sprites/espeon-walk.png");
  --walker-fh: 164px;
}
[data-theme="pokemon-night"] {
  --walker-img: url("../assets/sprites/umbreon-walk.png");
  --walker-fh: 159px;
}

.walk-lane {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  height: calc(var(--walker-fh, 164px) * var(--walker-scale));
  overflow: hidden;
  pointer-events: none;
}

.walker {
  --fw: 132px;
  --step: calc(var(--fw) * var(--walker-scale));
  --range: calc(100vw - var(--step));       /* how far it can travel */

  width: var(--step);
  height: calc(var(--walker-fh, 164px) * var(--walker-scale));
  background-image: var(--walker-img);
  background-repeat: no-repeat;
  background-size: calc(var(--step) * 5) 100%;
  image-rendering: pixelated;

  /* leg cycle + left-to-right patrol */
  animation:
    walk-cycle 0.7s steps(5) infinite,
    patrol 18s linear infinite;
}

@keyframes walk-cycle {
  from { background-position-x: 0; }
  to   { background-position-x: calc(var(--step) * -5); }
}

/* The sheet faces right: flip it when it walks back */
@keyframes patrol {
  0%     { transform: translateX(0)             scaleX(1);  }
  49.99% { transform: translateX(var(--range))  scaleX(1);  }
  50%    { transform: translateX(var(--range))  scaleX(-1); }
  99.99% { transform: translateX(0)             scaleX(-1); }
  100%   { transform: translateX(0)             scaleX(1);  }
}

/* ---------- Timer state ---------- */
/* Stand still while idle or paused */
body[data-running="false"] .walker { animation-play-state: paused; }

/* Walk faster during breaks */
body[data-phase="shortBreak"] .walker,
body[data-phase="longBreak"]  .walker {
  animation-duration: 0.45s, 12s;
}

/* ---------- Accessibility ---------- */
@media (prefers-reduced-motion: reduce) {
  .walker { animation: none; transform: none; }
  .ball.is-shaking { animation: none; }
}
```

How it works:

- `steps(5)` makes the background jump between frames instead of sliding. `-5` frames is the end of the strip, and the next loop restarts at frame 0.
- Two animations run on the walker at once because they change different properties: the leg cycle changes `background-position`, the patrol changes `transform`.
- The sprites face right, so the patrol flips the sprite with `scaleX(-1)` for the walk back.
- `animation-duration` lists one value per animation, in order: leg cycle first, then patrol.

---

## 6. TypeScript: drive the ball from the timer

Create `src/ui/companion.ts`.

```ts
export type Phase = 'idle' | 'focus' | 'shortBreak' | 'longBreak';

/**
 * Returns an update function. Call it whenever the displayed second changes
 * (not every animation frame).
 *
 * progress = elapsed time of the current session, from 0 to 1.
 */
export function createCompanion(ball: HTMLElement) {
  let lastBucket = -1;   // -1 = not initialised yet

  // Remove the class when a shake burst ends so it can be retriggered
  ball.addEventListener('animationend', () => {
    ball.classList.remove('is-shaking');
  });

  function shake() {
    ball.classList.remove('is-shaking');
    void ball.offsetWidth;            // force a reflow so the animation restarts
    ball.classList.add('is-shaking');
  }

  return function update(phase: Phase, running: boolean, progress: number) {
    document.body.dataset.phase = phase;
    document.body.dataset.running = String(running);

    // Breaks, or a finished session: show the sparkle frame
    const caught = phase === 'shortBreak' || phase === 'longBreak' || progress >= 1;
    ball.classList.toggle('is-caught', caught);
    if (caught) {
      ball.classList.remove('is-shaking');
      lastBucket = 0;
      return;
    }

    // 0 until 25%, then 1, 2, 3 at 25%, 50%, 75%
    const bucket = phase === 'focus' ? Math.min(3, Math.floor(progress * 4)) : 0;

    if (lastBucket === -1 || bucket < lastBucket) {
      lastBucket = bucket;            // first call, reset or skip: no shake
      return;
    }
    if (bucket > lastBucket && running) shake();
    lastBucket = bucket;
  };
}
```

Wire it up in `src/ui/app.ts`:

```ts
import { createCompanion } from './companion';

const updateCompanion = createCompanion(
  document.getElementById('ball') as HTMLElement
);

let lastSecond = -1;

function onTick(state /* from your timer engine */) {
  const seconds = Math.ceil(state.remainingMs / 1000);
  if (seconds === lastSecond) return;          // at most once per second
  lastSecond = seconds;

  const progress = 1 - state.remainingMs / state.totalMs;
  updateCompanion(state.phase, state.running, progress);

  // ...existing time display and tray title updates
}

// Also call it once after a state change (start, pause, reset, skip, load)
```

Notes:

- The mapping of 3 shakes then a sparkle echoes the classic catch sequence, and it gives the 25-minute focus session visible milestones without constant motion.
- `phase` and `running` must use your engine's actual state names. Adjust the `Phase` type or map them before calling.
- Running this on every animation frame is unnecessary. The once-per-second guard also fits the tray-title throttling in issue N-002.

---

## 7. Theme names

The CSS above uses your current theme values (`pokemon-day`, `pokemon-night`) and the prefix selector `[data-theme^="pokemon"]`. If you rename the themes (for example to `pixel-day` and `pixel-night`, as suggested in `ISSUE_RESOLUTION_PLAN.md`), change those four places:

1. The prefix in `[data-theme^="pokemon"]` (three rules)
2. `[data-theme="pokemon-day"]`
3. `[data-theme="pokemon-night"]`
4. The theme values in the settings dropdown

---

## 8. Test checklist

Quick console tests (open dev tools in the app):

```js
const ball = document.getElementById('ball');
ball.classList.add('is-shaking');            // one shake burst
ball.classList.toggle('is-caught');          // sparkle frame on/off
document.body.dataset.running = 'false';     // walker freezes
document.body.dataset.running = 'true';      // walker moves again
document.body.dataset.phase = 'shortBreak';  // walker speeds up
```

Then check:

- [ ] Day theme shows Espeon, night theme shows Umbreon, and switching themes at runtime swaps the sprite immediately.
- [ ] Other themes show no ball and no walker.
- [ ] The walker flips when it reaches each edge and is not cut off at the edges.
- [ ] The walker stops when the timer is paused or idle, and walks faster in breaks.
- [ ] With a short test session (for example 20 seconds), the ball shakes at about 5, 10 and 15 seconds, then shows the sparkle at the end.
- [ ] Skip and reset clear the sparkle and do not trigger a shake.
- [ ] Restoring a running session after restart does not shake immediately.
- [ ] With the OS "reduce motion" setting on, the walker stays still and the ball does not shake.
- [ ] Idle CPU stays near zero with the window hidden to the tray (CSS animations pause with the hidden window; verify on your build).
- [ ] The time text is still readable and selectable, and screen readers skip the sprites.

---

## 9. Optional extras

- **Shake variety:** the ball sheet has two more rows with slightly different wobbles. Export them with `--row 0` and `--row 2` as `ball-shake-b.png` and `ball-shake-c.png`, then pick one at random each time you add `is-shaking` by switching a CSS class.
- **Theme icons:** the sun and moon at the right edge of the walker sheet can be cropped out as small theme indicators for the settings dropdown.
- **Window sizes:** at `--walker-scale: 0.5` the walker is 66 x 82 px, which suits a compact window. Increase to `1` for a larger window.

---

## 10. Asset note

These sprites show characters from a third-party franchise. That is fine for a personal build, but do not bundle them in a public release or installer. Replace the ball and the two walkers with original art of the same strip format (5 equal frames, same CSS values) before publishing; nothing else in this guide changes.
