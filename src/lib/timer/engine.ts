import type {
  CompletedSession,
  SessionType,
  TimerConfig,
  TimerState,
  TimerEvent,
  TimerListener,
} from './types';
import { DEFAULT_CONFIG } from './types';

/**
 * Pure, timestamp-based Pomodoro timer engine.
 *
 * Design principles:
 * - No UI or OS dependencies (pure TypeScript).
 * - Timestamps, not tick counts: remaining time is derived from `endsAt`
 *   and the clock passed to `tick()`, so it stays correct across sleep,
 *   suspend, and clock changes.
 * - Event-driven: listeners are notified on tick, sessionComplete, and
 *   stateChange.
 * - The UI calls `tick()` on each animation frame; tests call it directly
 *   with a fake clock for deterministic verification.
 */
export class TimerEngine {
  private config: TimerConfig;
  private state: TimerState;
  private listeners: Set<TimerListener> = new Set();
  /** Focus sessions started in the current cycle (1-based). Resets after long break. */
  private focusSessionsStarted: number = 0;
  /** The type of the session that most recently completed. */
  private lastCompletedType: SessionType | null = null;

  constructor(config: TimerConfig = DEFAULT_CONFIG) {
    this.config = config;
    this.state = this.initialState();
  }

  // ---------- Public API ----------

  getState(): TimerState {
    return { ...this.state };
  }

  getConfig(): TimerConfig {
    return { ...this.config };
  }

  updateConfig(partial: Partial<TimerConfig>): void {
    this.config = { ...this.config, ...partial };
  }

  addListener(listener: TimerListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(type: TimerEvent['type'], session?: CompletedSession): void {
    const event: TimerEvent = { type, state: this.getState(), session };
    this.listeners.forEach((l) => l(event));
  }

  /**
   * Start a session. If already running, this is a no-op.
   * If paused, this resumes.
   * If idle, starts a new focus session.
   */
  start(now: number = Date.now()): void {
    if (this.state.status === 'running') return;

    if (this.state.status === 'paused') {
      this.resume(now);
      return;
    }

    // Idle -> start a new focus session
    this.beginSession('focus', this.config.focusDuration, now);
  }

  /**
   * Pause the current running session.
   */
  pause(now: number = Date.now()): void {
    if (this.state.status !== 'running') return;

    this.state.status = 'paused';
    this.state.pausedAt = now;
    this.state.remainingTime = Math.max(0, this.state.endsAt! - now) / 1000;
    this.emit('stateChange');
  }

  /**
   * Reset the timer to idle, discarding any in-progress session.
   */
  reset(): void {
    this.state = this.initialState();
    this.focusSessionsStarted = 0;
    this.lastCompletedType = null;
    this.emit('stateChange');
  }

  /**
   * Skip the current session and move to the next one in the cycle.
   */
  skip(now: number = Date.now()): void {
    // When running, skip the current session; when idle, continue from the last completed type.
    const basis = this.state.status === 'running' ? this.state.sessionType : this.lastCompletedType;
    const next = this.nextSessionType(basis);
    const duration = this.sessionDuration(next);
    this.beginSession(next, duration, now);
    this.emit('stateChange');
  }

  /**
   * Advance the timer state by computing remaining time from the clock.
   * Call this on each animation frame (or directly in tests with a fake clock).
   * Returns true if a session just completed.
   */
  tick(now: number = Date.now()): boolean {
    if (this.state.status !== 'running' || this.state.endsAt === null) {
      return false;
    }

    this.state.remainingTime = Math.max(0, (this.state.endsAt - now) / 1000);
    this.emit('tick');

    if (this.state.remainingTime <= 0) {
      this.checkCompletion(now);
      return true;
    }

    return false;
  }

  /**
   * Advance the clock by `deltaMs` milliseconds (convenience for tests).
   */
  advance(deltaMs: number): void {
    this.tick(Date.now() + deltaMs);
  }

  // ---------- Internal ----------

  private initialState(): TimerState {
    return {
      status: 'idle',
      sessionType: null,
      sessionIndex: 0,
      sessionsCompleted: 0,
      remainingTime: 0,
      endsAt: null,
      pausedAt: null,
      startedAt: null,
    };
  }

  private beginSession(sessionType: SessionType, durationSeconds: number, now: number): void {
    if (sessionType === 'focus') {
      this.focusSessionsStarted += 1;
      this.state.sessionIndex = this.focusSessionsStarted;
    } else if (sessionType === 'shortBreak') {
      this.state.sessionIndex = this.focusSessionsStarted;
    } else if (sessionType === 'longBreak') {
      this.state.sessionIndex = 0;
      this.focusSessionsStarted = 0; // reset for next cycle
    }

    this.state.status = 'running';
    this.state.sessionType = sessionType;
    this.state.remainingTime = durationSeconds;
    this.state.endsAt = now + durationSeconds * 1000;
    this.state.startedAt = now;
    this.state.pausedAt = null;
    this.emit('stateChange');
  }

  private resume(now: number): void {
    if (this.state.status !== 'paused') return;

    // Shift endsAt forward by the time spent paused
    const pauseDuration = now - this.state.pausedAt!;
    this.state.endsAt = this.state.endsAt! + pauseDuration;
    this.state.status = 'running';
    this.state.pausedAt = null;
    this.emit('stateChange');
  }

  /**
   * Determine the next session type. `completedType` is the session that just
   * finished (or null if this is the very first session).
   */
  private nextSessionType(completedType: SessionType | null): SessionType {
    const focusSessionsCompleted = this.state.sessionsCompleted;

    // Long break only follows a completed focus session that completes a cycle
    if (
      completedType === 'focus' &&
      focusSessionsCompleted > 0 &&
      focusSessionsCompleted % this.config.sessionsBeforeLongBreak === 0
    ) {
      return 'longBreak';
    }

    // First session ever -> focus
    if (completedType === null) {
      return 'focus';
    }

    // Alternate: after focus -> short break, after break -> focus
    return completedType === 'focus' ? 'shortBreak' : 'focus';
  }

  private sessionDuration(type: SessionType): number {
    switch (type) {
      case 'focus': return this.config.focusDuration;
      case 'shortBreak': return this.config.shortBreakDuration;
      case 'longBreak': return this.config.longBreakDuration;
    }
  }

  private checkCompletion(now: number): void {
    if (this.state.status !== 'running') return;
    if (this.state.endsAt === null || now < this.state.endsAt) return;

    const completedType = this.state.sessionType!;
    const startedAt = this.state.startedAt!;
    const durationSeconds = this.sessionDuration(completedType);
    const completedSeconds = Math.max(0, Math.min(durationSeconds, (now - startedAt) / 1000));

    // Session complete
    this.state.status = 'idle';
    this.state.remainingTime = 0;
    this.state.endsAt = null;
    this.state.startedAt = null;

    // Update cycle counters
    if (completedType === 'focus') {
      this.state.sessionsCompleted += 1;
      // sessionIndex stays as-is; it was set by beginSession
    } else if (completedType === 'longBreak') {
      this.state.sessionIndex = 0;
      // focusSessionsStarted was already reset when longBreak began
    }

    this.lastCompletedType = completedType;
    this.state.sessionType = null;

    this.emit('sessionComplete', {
      type: completedType,
      durationSeconds,
      completedSeconds,
      startedAt,
      endedAt: now,
    });

    // Auto-start next session if enabled
    if (this.config.autoStart) {
      const next = this.nextSessionType(completedType);
      const duration = this.sessionDuration(next);
      this.beginSession(next, duration, now);
      this.emit('stateChange');
    } else {
      this.emit('stateChange');
    }
  }
}