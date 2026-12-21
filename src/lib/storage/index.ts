import { invoke } from '@tauri-apps/api/core';
import type { AppSettings } from './types';
import { DEFAULT_SETTINGS, SETTINGS_SCHEMA_VERSION } from './types';

export { DEFAULT_SETTINGS };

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