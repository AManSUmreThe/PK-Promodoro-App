export interface AppSettings {
  focusDuration: number;        // seconds
  shortBreakDuration: number;   // seconds
  longBreakDuration: number;    // seconds
  sessionsBeforeLongBreak: number;
  autoStart: boolean;
  soundEnabled: boolean;
  notificationsEnabled: boolean;
  theme: 'light' | 'dark' | 'system';
  closeToTray: boolean;
  dailyGoal: number;            // target focus sessions per day
}

export const DEFAULT_SETTINGS: AppSettings = {
  focusDuration: 25 * 60,        // 25 minutes
  shortBreakDuration: 5 * 60,    // 5 minutes
  longBreakDuration: 15 * 60,    // 15 minutes
  sessionsBeforeLongBreak: 4,
  autoStart: false,
  soundEnabled: true,
  notificationsEnabled: true,
  theme: 'system',
  closeToTray: false,
  dailyGoal: 4,
};

export const SETTINGS_SCHEMA_VERSION = 1;

export interface SettingsFile {
  version: number;
  settings: AppSettings;
}

export interface SessionLogEntry {
  id: string;
  sessionType: 'focus' | 'shortBreak' | 'longBreak';
  label: string | null;
  durationSeconds: number;     // planned duration
  completedSeconds: number;    // actual time spent
  startedAt: number;           // wall-clock start timestamp
  endedAt: number;             // wall-clock end timestamp
  date: string;                // YYYY-MM-DD for grouping
}

export interface SessionLogFile {
  version: number;
  entries: SessionLogEntry[];
}

export const SESSION_LOG_SCHEMA_VERSION = 1;
export const SESSION_LOG_STORAGE_KEY = 'promodoro-sessions';