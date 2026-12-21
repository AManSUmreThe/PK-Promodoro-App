export type SessionType = 'focus' | 'shortBreak' | 'longBreak';
export type TimerStatus = 'idle' | 'running' | 'paused';

export interface TimerConfig {
  focusDuration: number;        // seconds
  shortBreakDuration: number;   // seconds
  longBreakDuration: number;    // seconds
  sessionsBeforeLongBreak: number;
  autoStart: boolean;
}

export interface TimerState {
  status: TimerStatus;
  sessionType: SessionType | null;
  sessionIndex: number;        // 1-based position within current cycle
  sessionsCompleted: number;   // total focus sessions completed
  remainingTime: number;       // seconds remaining
  endsAt: number | null;       // wall-clock timestamp when session ends
  pausedAt: number | null;     // wall-clock timestamp when paused
  startedAt: number | null;    // wall-clock timestamp when session started
}

export interface CompletedSession {
  type: SessionType;
  durationSeconds: number;     // planned duration
  completedSeconds: number;    // actual time spent
  startedAt: number;           // wall-clock start timestamp
  endedAt: number;             // wall-clock end timestamp
}

export interface TimerEvent {
  type: 'tick' | 'sessionComplete' | 'stateChange';
  state: TimerState;
  session?: CompletedSession;  // populated on sessionComplete
}

export type TimerListener = (event: TimerEvent) => void;

export const DEFAULT_CONFIG: TimerConfig = {
  focusDuration: 25 * 60,        // 25 minutes
  shortBreakDuration: 5 * 60,    // 5 minutes
  longBreakDuration: 15 * 60,    // 15 minutes
  sessionsBeforeLongBreak: 4,
  autoStart: false,
};