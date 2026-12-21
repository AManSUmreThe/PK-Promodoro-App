import { invoke } from '@tauri-apps/api/core';
import type { AppSettings, SessionLogEntry } from './types';
import {
  DEFAULT_SETTINGS,
  SESSION_LOG_SCHEMA_VERSION,
  SESSION_LOG_STORAGE_KEY,
  SETTINGS_SCHEMA_VERSION,
} from './types';

export { DEFAULT_SETTINGS };
export type { SessionLogEntry };

const STORAGE_KEY = 'promodoro-settings';

/**
 * Read persisted settings from the OS app-data directory.
 * Falls back to defaults if the file is missing or corrupt.
 */
export async function loadSettings(): Promise<AppSettings> {
  try {
    const stored = await invoke<string | null>('storage_read', { key: STORAGE_KEY });
    if (!stored) return { ...DEFAULT_SETTINGS };

    const parsed = JSON.parse(stored) as { version?: number; settings?: AppSettings };
    if (!parsed.settings || parsed.version !== SETTINGS_SCHEMA_VERSION) {
      return { ...DEFAULT_SETTINGS };
    }

    // Merge with defaults to ensure any new keys are present
    return { ...DEFAULT_SETTINGS, ...parsed.settings };
  } catch {
    // Corrupt file → fall back to defaults (FR-8: graceful handling)
    return { ...DEFAULT_SETTINGS };
  }
}

/**
 * Persist settings to the OS app-data directory.
 */
export async function saveSettings(settings: AppSettings): Promise<void> {
  try {
    await invoke('storage_write', {
      key: STORAGE_KEY,
      value: JSON.stringify({
        version: SETTINGS_SCHEMA_VERSION,
        settings,
      }),
    });
  } catch {
    // Tauri not available in plain browser — settings won't persist, but app still works
  }
}

/**
 * Read the session log from the OS app-data directory.
 * Returns an empty array if the file is missing or corrupt.
 */
export async function loadSessionLog(): Promise<SessionLogEntry[]> {
  try {
    const stored = await invoke<string | null>('storage_read', {
      key: SESSION_LOG_STORAGE_KEY,
    });
    if (!stored) return [];

    const parsed = JSON.parse(stored) as {
      version?: number;
      entries?: SessionLogEntry[];
    };
    if (!parsed.entries || parsed.version !== SESSION_LOG_SCHEMA_VERSION) {
      return [];
    }

    return parsed.entries;
  } catch {
    // Corrupt file → return empty log
    return [];
  }
}

/**
 * Append a session log entry and persist the full log.
 */
export async function saveSessionLogEntry(entry: SessionLogEntry): Promise<void> {
  try {
    const existing = await loadSessionLog();
    const updated: SessionLogEntry[] = [...existing, entry];
    await invoke('storage_write', {
      key: SESSION_LOG_STORAGE_KEY,
      value: JSON.stringify({
        version: SESSION_LOG_SCHEMA_VERSION,
        entries: updated,
      }),
    });
  } catch {
    // Tauri not available in plain browser — session won't be logged, but app still works
  }
}

/**
 * Compute daily stats from the session log for a given date (YYYY-MM-DD).
 */
export function computeDailyStats(
  entries: SessionLogEntry[],
  date: string,
): {
  focusSessions: number;
  focusMinutes: number;
  totalSessions: number;
} {
  const dayEntries = entries.filter((e) => e.date === date);
  const focusEntries = dayEntries.filter((e) => e.sessionType === 'focus');

  return {
    focusSessions: focusEntries.length,
    focusMinutes: Math.round(
      focusEntries.reduce((sum, e) => sum + e.completedSeconds, 0) / 60
    ),
    totalSessions: dayEntries.length,
  };
}

/**
 * Compute the current streak (consecutive days with at least one focus session).
 */
export function computeStreak(entries: SessionLogEntry[], today: string): number {
  const datesWithFocus = new Set(
    entries
      .filter((e) => e.sessionType === 'focus')
      .map((e) => e.date)
  );

  let streak = 0;
  const checkDate = new Date(today);

  while (datesWithFocus.has(checkDate.toISOString().split('T')[0])) {
    streak += 1;
    checkDate.setDate(checkDate.getDate() - 1);
  }

  return streak;
}

/**
 * Compute weekly stats: sessions and minutes per week (Monday-start weeks).
 * Returns entries sorted by week start date descending.
 */
export function computeWeeklyStats(
  entries: SessionLogEntry[],
): {
  weekStart: string;
  focusSessions: number;
  focusMinutes: number;
  totalSessions: number;
}[] {
  const byWeek = new Map<
    string,
    { focusSessions: number; focusMinutes: number; totalSessions: number }
  >();

  for (const entry of entries) {
    const date = new Date(entry.date + 'T00:00:00');
    const day = date.getDay(); // 0 = Sunday
    const mondayOffset = (day + 6) % 7; // days since Monday
    date.setDate(date.getDate() - mondayOffset);
    const weekStart = date.toISOString().split('T')[0];

    const existing = byWeek.get(weekStart) || {
      focusSessions: 0,
      focusMinutes: 0,
      totalSessions: 0,
    };

    if (entry.sessionType === 'focus') {
      existing.focusSessions += 1;
      existing.focusMinutes += Math.round(entry.completedSeconds / 60);
    }
    existing.totalSessions += 1;

    byWeek.set(weekStart, existing);
  }

  return [...byWeek.entries()]
    .map(([weekStart, stats]) => ({ weekStart, ...stats }))
    .sort((a, b) => b.weekStart.localeCompare(a.weekStart));
}