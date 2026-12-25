# Pomodoro Desktop — Proposed UI Changes (v0.3)

## Problem Statement

### Layout Issues
1. **Static layout** — The timer card uses fixed dimensions (`max-width: 560px`, fixed padding `48px 32px`), which doesn't adapt to different screen sizes.
2. **Requires scrolling** — Content overflows on smaller windows because the layout doesn't reflow responsively.
3. **Centered-only** — Everything is `align-items: center` which wastes horizontal space on wide screens and feels cramped on narrow ones.

### Animation Issues (Umbreon / Espeon Walker)
4. **Noses clipping at frame edges** — The walker sprite strips (`espeon-walk.png`, `umbreon-walk.png`) have frames where parts of the sprite (nose/tail) extend beyond the frame boundary, causing them to be cut off as the sprite walks across the screen.
5. **Walker goes off-screen** — The patrol animation translates beyond the visible area on narrow windows.

## Proposed Solution

### Tailwind CSS Migration
Replace the hand-written CSS in `src/ui/styles.css` with Tailwind CSS utility classes while preserving the pixel-art aesthetic for Pokémon themes.

| Component | Current Approach | Proposed Tailwind |
|-----------|-----------------|-------------------|
| Root container | Fixed `max-width: 560px`, centered flex | `max-w-screen-xl mx-auto px-4 sm:px-6 lg:px-8` |
| Timer card | Fixed padding `48px 32px`, static radius | `p-8 sm:p-12 rounded-[16px] sm:rounded-[24px]` |
| Time display | `clamp(3rem, 12vw, 7rem)` fixed | `text-6xl sm:text-8xl lg:text-9xl font-mono font-light` |
| Controls row | Fixed gap `12px`, centered | `flex gap-4 sm:gap-6 justify-center flex-wrap` |
| Battle menu | Fixed `min(100%, 360px)` | `grid grid-cols-2 gap-2 w-full sm:max-w-xs` |
| Stats screen | Fixed sections, potential overflow | `overflow-y-auto h-full sm:h-auto md:max-h-[600px]` |
| Buttons | Custom CSS classes | `btn`, `btn-primary`, `btn-secondary` utility patterns |

### Responsive Breakpoints
- **Mobile (< 640px)**: Stacked layout, smaller timer, compact controls
- **Tablet (640px–1024px)**: Two-column where appropriate, medium timer
- **Desktop (> 1024px)**: Full layout, large timer, wide controls

### Animation Fixes
1. **Walker sprite clipping** — Add transparent padding/gutter around each frame in the sprite strip, or increase `--walker-fh` / `--walker-scale` to ensure full sprite visibility.
2. **Walker patrol bounds** — Constrain `--range` to `max(0, 100vw - spriteWidth)` so the walker never goes off-screen.
3. **Ball shake** — Already uses rotation keyframes (fixed in prior commit); verify no clipping at rotation extremes.

### Files to Modify
| File | Changes |
|------|---------|
| `package.json` | Add `tailwindcss`, `postcss`, `autoprefixer` dev dependencies |
| `tailwind.config.js` | New — Tailwind config with pixel theme extensions |
| `postcss.config.js` | New — PostCSS config with Tailwind + Autoprefixer |
| `src/ui/styles.css` | Replace custom CSS with Tailwind directives + theme overrides |
| `index.html` | Replace class names with Tailwind utility classes |
| `vite.config.ts` | Add PostCSS/Tailwind processing to build pipeline |

### Theme Preservation
- Keep `data-theme` attribute switching (light/dark/system/pokemon-day/pokemon-night)
- Keep CSS custom properties for colors that Tailwind can't easily express
- Preserve `image-rendering: pixelated` for pixel art elements

## Acceptance Criteria
- [ ] No horizontal scrolling on screens wider than 320px
- [ ] Timer card adapts to screen width (mobile → desktop)
- [ ] Walker sprite shows complete frames (no clipped nose/tail)
- [ ] Walker stays within visible bounds on all window sizes
- [ ] All existing keyboard shortcuts still work
- [ ] All 18 timer engine tests still pass
- [ ] `tsc --noEmit` passes with no errors
- [ ] `npm run tauri build` produces working installers
