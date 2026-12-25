# Layout and Animation Fixes

Fixes for three problems in the pixel themes of Pomodoro Desktop:

1. The Espeon and Umbreon faces are cut off (and a sliver shows by the tail).
2. The animations look janky.
3. The buttons are misaligned.

---

## 1. Cut faces

**Cause:** The walker sprites are about 135 px wide, but the strips were cut into 130 px cells, which shaved off the nose and tail.

**Fix:**

1. Replace `espeon-walk.png` and `umbreon-walk.png` with the new strips. Frames are now **144 px wide** (170 px tall for Espeon, 165 px for Umbreon), with a 4 px transparent gutter around each sprite so neighbouring frames cannot bleed in.
2. Update the walker CSS for the new frame size, and stop using pixelated scaling, which distorts art that is downscaled by 0.5:

```css
.walker {
  width: 72px;                                   /* 144 x 0.5 */
  height: calc(var(--walker-fh) * 0.5);
  background-size: 360px 100%;                   /* 720 x 0.5 */
  image-rendering: auto;                         /* was: pixelated */
}

[data-theme="pokemon-day"]   { --walker-fh: 170px; }
[data-theme="pokemon-night"] { --walker-fh: 165px; }

@keyframes walk-cycle {
  to { background-position-x: -360px; }
}
```

If you rename the themes (for example to `pixel-day` and `pixel-night`), change the two theme selectors to match.

---

## 2. Janky animation

### 2.1 Walker: feet slide across the floor

**Cause:** The legs cycle faster than the sprite travels, so it looks like skating.

**Fix:** Tie the patrol time to the window width so the sprite always moves at the same ground speed (60 px/s):

```ts
function syncWalker() {
  const w = document.querySelector('.walker') as HTMLElement;
  const range = window.innerWidth - 72;                         // 72 = sprite width
  w.style.setProperty('--range', range + 'px');
  w.style.setProperty('--patrol', (range * 2 / 60) + 's');      // round trip
}
addEventListener('resize', syncWalker);
syncWalker();
```

Use the variable in the animation shorthand:

```css
.walker {
  animation:
    walk-cycle 0.7s steps(5) infinite,
    patrol var(--patrol, 14s) linear infinite;
}
```

If the feet still slide, change `60` to `50` (slower travel) or `70` (faster travel) until the steps look planted.

### 2.2 Ball: shake looks inconsistent

**Cause:** Frames 1 to 3 of the ball strip are drawn differently from each other, so stepping through them looks erratic.

**Fix:** Keep the ball on frame 0 and shake it by rotating the element. Frame 4 stays as the sparkle (caught) frame.

```css
.ball { transform-origin: 50% 90%; }

@keyframes ball-shake {
  0%, 100% { transform: rotate(0); }
  15%      { transform: rotate(-14deg); }
  35%      { transform: rotate(12deg); }
  55%      { transform: rotate(-8deg); }
  75%      { transform: rotate(5deg); }
}

.ball.is-shaking { animation: ball-shake 0.7s ease-in-out 2; }
```

Remove the old `ball-shake` keyframes that stepped through `background-position` with `steps(4)`. Keep the `.is-caught` rule that shows frame 4.

---

## 3. Misaligned buttons

**Cause:** The START, RESET, SKIP and SETTINGS stack sits about 46 px left of centre, while the Settings and Stats row below it is centred. Settings also appears twice.

**Fix:**

```css
.battle-menu {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  width: min(100%, 360px);
  margin: 16px auto 0;          /* auto side margins centre the block */
}

.battle-menu .btn {
  width: 100%;
  margin: 0;
  box-sizing: border-box;
  border: 2px solid currentColor;   /* same border on every button so heights match */
}
```

Then remove the duplicate Settings button: delete either the one in the battle menu or the one in the footer row. Keep Stats in the footer.

The selectors (`.battle-menu`, `.btn`) come from `issues.md`. If the layout does not change, check the class names in `index.html` and `styles.css` and adjust them.

---

## 4. Test checklist

- [ ] Espeon and Umbreon show the full muzzle and tail in every frame.
- [ ] No sliver of a neighbouring frame appears, including with Windows display scaling at 125% and 150%.
- [ ] The walker's feet look planted while it walks, and resizing the window keeps that true.
- [ ] The walker flips cleanly at each edge.
- [ ] The ball rocks smoothly three times (at 25%, 50% and 75%) and shows the sparkle at the end of a session.
- [ ] The button block is centred under the ball in both the day and night themes.
- [ ] Only one Settings button is visible.
- [ ] Tab through the buttons: the focus order is START, RESET, SKIP, SETTINGS, then Stats.
- [ ] With the OS "reduce motion" setting on, the walker stays still and the ball does not shake.

---

## 5. Rebuilding the strips later

If you replace the sprite sheets, use the updated `build_sprites.py` (needs `pip install pillow numpy scipy`). Its `cc` mode picks each sprite out as a whole shape, so sprites that touch or overlap are never clipped:

```
python build_sprites.py walkers-sheet.png espeon-walk.png  --split cc --box 41,40,703,203  --rows 1 --row 0 --cols 5 --pad 4
python build_sprites.py walkers-sheet.png umbreon-walk.png --split cc --box 49,218,703,376 --rows 1 --row 0 --cols 5 --pad 4
```

`--box` limits the search area so the sun and moon icons are left out. The script prints the frame size, so update the CSS values in section 1 if you use different art.
