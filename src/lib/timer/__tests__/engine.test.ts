import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { TimerEngine } from '../engine';
import type { TimerConfig } from '../types';

describe('TimerEngine', () => {
  let now: number;

  beforeEach(() => {
    now = 1_000_000_000_000; // fixed fake timestamp
    vi.useFakeTimers();
    vi.setSystemTime(now);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const config: TimerConfig = {
    focusDuration: 60,        // 1 minute for tests
    shortBreakDuration: 30,
    longBreakDuration: 90,
    sessionsBeforeLongBreak: 2,
    autoStart: false,
  };

  describe('initial state', () => {
    it('starts idle with no session', () => {
      const e = new TimerEngine(config);
      const s = e.getState();
      expect(s.status).toBe('idle');
      expect(s.sessionType).toBeNull();
      expect(s.sessionIndex).toBe(0);
      expect(s.sessionsCompleted).toBe(0);
      expect(s.remainingTime).toBe(0);
      expect(s.endsAt).toBeNull();
    });
  });

  describe('start', () => {
    it('starts a focus session with correct remaining time', () => {
      const e = new TimerEngine(config);
      e.start(now);
      const s = e.getState();
      expect(s.status).toBe('running');
      expect(s.sessionType).toBe('focus');
      expect(s.remainingTime).toBe(60);
      expect(s.endsAt).toBe(now + 60 * 1000);
    });

    it('is a no-op if already running', () => {
      const e = new TimerEngine(config);
      e.start(now);
      const firstEndsAt = e.getState().endsAt;
      e.start(now + 1000);
      expect(e.getState().endsAt).toBe(firstEndsAt);
    });

    it('resumes when paused', () => {
      const e = new TimerEngine(config);
      e.start(now);
      e.pause(now + 10_000); // pause after 10 seconds
      expect(e.getState().status).toBe('paused');
      expect(e.getState().remainingTime).toBe(50);

      e.start(now + 20_000); // resume 10 seconds later (start() handles resume from paused)
      const s = e.getState();
      expect(s.status).toBe('running');
      expect(s.pausedAt).toBeNull();
      // endsAt should be shifted forward by the pause duration (10 seconds)
      expect(s.endsAt).toBe(now + 60 * 1000 + 10_000);
    });
  });

  describe('pause', () => {
    it('pauses a running session and computes remaining time', () => {
      const e = new TimerEngine(config);
      e.start(now);
      e.pause(now + 15_000); // 15 seconds elapsed
      const s = e.getState();
      expect(s.status).toBe('paused');
      expect(s.remainingTime).toBe(45);
      expect(s.pausedAt).toBe(now + 15_000);
    });

    it('is a no-op if not running', () => {
      const e = new TimerEngine(config);
      e.pause(now);
      expect(e.getState().status).toBe('idle');
    });
  });

  describe('reset', () => {
    it('resets to idle state', () => {
      const e = new TimerEngine(config);
      e.start(now);
      e.reset();
      const s = e.getState();
      expect(s.status).toBe('idle');
      expect(s.sessionType).toBeNull();
      expect(s.endsAt).toBeNull();
    });
  });

  describe('skip', () => {
    it('skips to the next session type', () => {
      const e = new TimerEngine(config);
      e.start(now);
      e.skip(now);
      const s = e.getState();
      expect(s.sessionType).toBe('shortBreak');
      expect(s.status).toBe('running');
      expect(s.remainingTime).toBe(30);
    });

    it('skips focus after break', () => {
      const e = new TimerEngine(config);
      e.start(now);
      e.skip(now); // focus -> shortBreak
      e.skip(now); // shortBreak -> focus
      const s = e.getState();
      expect(s.sessionType).toBe('focus');
    });
  });

  describe('cycle logic', () => {
    it('alternates focus and short break before long break', () => {
      const e = new TimerEngine(config); // sessionsBeforeLongBreak = 2
      e.start(now);        // focus #1 (sessionIndex=1)
      e.skip(now);         // shortBreak (sessionIndex=1)
      e.skip(now);         // focus #2 (sessionIndex=2)
      e.skip(now);         // shortBreak again (focus #2 not yet completed)
      const s = e.getState();
      expect(s.sessionType).toBe('shortBreak');
      expect(s.sessionIndex).toBe(2);
    });

    it('inserts long break after N focus sessions complete', () => {
      const e = new TimerEngine(config); // sessionsBeforeLongBreak = 2
      e.start(now);                      // focus #1
      e.tick(now + 60 * 1000 + 100);     // focus #1 completes -> sessionsCompleted=1
      e.skip(now);                       // shortBreak (1 % 2 != 0)
      e.skip(now);                       // focus #2 (sessionIndex=2)
      e.tick(now + 60 * 1000 + 100);     // focus #2 completes -> sessionsCompleted=2
      e.skip(now);                       // longBreak (2 % 2 === 0 && > 0)
      const s = e.getState();
      expect(s.sessionType).toBe('longBreak');
      expect(s.remainingTime).toBe(90);
    });

    it('resets session index after long break', () => {
      const e = new TimerEngine(config);
      e.start(now);
      e.tick(now + 60 * 1000 + 100); // focus #1 completes
      e.skip(now);                   // shortBreak
      e.skip(now);                   // focus #2
      e.tick(now + 60 * 1000 + 100); // focus #2 completes -> sessionsCompleted=2
      e.skip(now);                   // longBreak (sessionIndex reset to 0)
      e.skip(now);                   // focus again (cycle reset, sessionIndex=1)
      const s = e.getState();
      expect(s.sessionType).toBe('focus');
      expect(s.sessionIndex).toBe(1);
    });
  });

  describe('session completion', () => {
    it('emits sessionComplete when time expires', () => {
      const e = new TimerEngine(config);
      const events: string[] = [];
      e.addListener((ev) => events.push(ev.type));

      e.start(now);
      e.tick(now + 60 * 1000 + 100); // advance past the 1-minute session

      expect(events).toContain('sessionComplete');
      const s = e.getState();
      expect(s.status).toBe('idle');
      expect(s.sessionType).toBeNull();
    });

    it('increments sessionsCompleted on focus completion', () => {
      const e = new TimerEngine(config);
      e.start(now);
      e.tick(now + 60 * 1000 + 100);
      expect(e.getState().sessionsCompleted).toBe(1);
    });

    it('does not increment sessionsCompleted on break completion', () => {
      const e = new TimerEngine(config);
      e.start(now);
      e.tick(now + 60 * 1000 + 100); // focus complete
      expect(e.getState().sessionsCompleted).toBe(1);

      // Now idle; start a break and complete it
      e.skip(Date.now());
      e.tick(Date.now() + 30 * 1000 + 100);
      expect(e.getState().sessionsCompleted).toBe(1); // unchanged
    });
  });

  describe('auto-start', () => {
    it('auto-starts next session when enabled', () => {
      const e = new TimerEngine({ ...config, autoStart: true });
      const events: string[] = [];
      e.addListener((ev) => events.push(ev.type));

      e.start(now);
      e.tick(now + 60 * 1000 + 100); // focus complete

      // Should have auto-started a short break
      const s = e.getState();
      expect(s.sessionType).toBe('shortBreak');
      expect(s.status).toBe('running');
    });
  });

  describe('sleep / wake', () => {
    it('computes correct remaining time after a large time jump', () => {
      const e = new TimerEngine(config);
      e.start(now);
      // Simulate the computer sleeping for 30 seconds while running
      e.tick(now + 30 * 1000);
      const s = e.getState();
      expect(s.status).toBe('running');
      expect(s.remainingTime).toBeCloseTo(30, 0); // 60 - 30 = 30 seconds left
    });

    it('marks session complete if sleep exceeds session duration', () => {
      const e = new TimerEngine(config);
      e.start(now);
      const events: string[] = [];
      e.addListener((ev) => events.push(ev.type));

      // Sleep for longer than the session
      e.tick(now + 120 * 1000);

      expect(events).toContain('sessionComplete');
      expect(e.getState().status).toBe('idle');
    });
  });
});