export type Phase = 'idle' | 'focus' | 'shortBreak' | 'longBreak';

/**
 * Returns an update function. Call it whenever the displayed second changes
 * (not every animation frame).
 *
 * progress = elapsed time of the current session, from 0 to 1.
 */
export function createCompanion(ball: HTMLElement) {
  let lastBucket = -1; // -1 = not initialised yet

  // Remove the class when a shake burst ends so it can be retriggered
  ball.addEventListener('animationend', () => {
    ball.classList.remove('is-shaking');
  });

  function shake() {
    ball.classList.remove('is-shaking');
    void ball.offsetWidth; // force a reflow so the animation restarts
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
      lastBucket = bucket; // first call, reset or skip: no shake
      return;
    }
    if (bucket > lastBucket && running) shake();
    lastBucket = bucket;
  };
}
