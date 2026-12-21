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
};

export const SETTINGS_SCHEMA_VERSION = 1;

export interface SettingsFile {
  version: number;
  settings: AppSettings;
}