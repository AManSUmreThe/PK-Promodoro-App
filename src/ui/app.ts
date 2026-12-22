import { TimerEngine } from '../lib/timer/engine';
import {
  loadSettings,
  saveSettings,
  saveSessionLogEntry,
  loadSessionLog,
  computeDailyStats,
  computeStreak,
  computeWeeklyStats,
  DEFAULT_SETTINGS,
} from '../lib/storage';
import { listen } from '@tauri-apps/api/event';
import { WebviewWindow } from '@tauri-apps/api/webviewWindow';
import { createCompanion } from './companion';
import { invoke } from '@tauri-apps/api/core';
import type { TimerState, SessionType } from '../lib/timer/types';
import type { AppSettings } from '../lib/storage/types';
import type { Phase } from './companion';
import {
  notifySessionEnd,
  playAlert,
  setSound,
  type AlertSound,
} from '../lib/notify';

type TauriWindow = Window & {
  __tauri?: {
    webviewWindow?: {
      getCurrent?: () => {
        show?: () => void;
      };
    };
  };
  __promodoroEngine?: TimerEngine;
  __promodoroSettings?: AppSettings;
};

/**
 * Pomodoro Desktop — Core UI (M2 + M3)
 *
 * Connects the pure TypeScript TimerEngine to the DOM.
 * Handles rendering, keyboard shortcuts, theming, and settings persistence.
 */

// ---------- DOM Elements ----------

const app = document.getElementById('app');
if (!app) {
  throw new Error('#app element not found');
}

const screenTimer = document.getElementById('screen-timer') as HTMLElement;
const screenSettings = document.getElementById(
  'screen-settings'
) as HTMLElement;
const screenStats = document.getElementById('screen-stats') as HTMLElement;

const timeDisplay = document.getElementById('time-display') as HTMLElement;
const stateLabel = document.getElementById('state-label') as HTMLElement;
const sessionLabelWrap = document.getElementById(
  'session-label-wrap'
) as HTMLElement;
const inputSessionLabel = document.getElementById(
  'input-session-label'
) as HTMLInputElement;

// Stats display elements
const statFocusSessions = document.getElementById(
  'stat-focus-sessions'
) as HTMLElement;
const statFocusMinutes = document.getElementById(
  'stat-focus-minutes'
) as HTMLElement;
const statTotalSessions = document.getElementById(
  'stat-total-sessions'
) as HTMLElement;
const statDailyGoal = document.getElementById(
  'stat-daily-goal'
) as HTMLElement;
const statStreak = document.getElementById('stat-streak') as HTMLElement;
const historyList = document.getElementById('history-list') as HTMLElement;
const progressFill = document.getElementById(
  'progress-fill'
) as unknown as SVGElement;
const btnStartPause = document.getElementById(
  'btn-start-pause'
) as HTMLButtonElement;
const btnReset = document.getElementById('btn-reset') as HTMLButtonElement;
const btnSkip = document.getElementById('btn-skip') as HTMLButtonElement;
const btnSettings = document.getElementById('btn-settings') as HTMLButtonElement;
const btnStats = document.getElementById('btn-stats') as HTMLButtonElement;
const btnWidget = document.getElementById('btn-widget') as HTMLButtonElement;
const btnExportCsv = document.getElementById(
  'btn-export-csv'
) as HTMLButtonElement;
const btnBackToTimer = document.getElementById(
  'btn-back-to-timer'
) as HTMLButtonElement;
const btnBackToTimerFromStats = document.getElementById(
  'btn-back-to-timer-from-stats'
) as HTMLButtonElement;
const btnSaveSettings = document.getElementById(
  'btn-save-settings'
) as HTMLButtonElement;
const btnResetSettings = document.getElementById(
  'btn-reset-settings'
) as HTMLButtonElement;

// Settings inputs
const inputFocusDuration = document.getElementById(
  'input-focus-duration'
) as HTMLInputElement;
const inputShortBreak = document.getElementById(
  'input-short-break'
) as HTMLInputElement;
const inputLongBreak = document.getElementById(
  'input-long-break'
) as HTMLInputElement;
const inputSessionsBeforeLong = document.getElementById(
  'input-sessions-before-long'
) as HTMLInputElement;
const inputAutoStart = document.getElementById(
  'input-auto-start'
) as HTMLInputElement;
const inputSoundEnabled = document.getElementById(
  'input-sound-enabled'
) as HTMLInputElement;
const inputNotificationsEnabled = document.getElementById(
  'input-notifications-enabled'
) as HTMLInputElement;
const inputTheme = document.getElementById('input-theme') as HTMLSelectElement;
const inputCloseToTray = document.getElementById(
  'input-close-to-tray'
) as HTMLInputElement;
const inputDailyGoal = document.getElementById(
  'input-daily-goal'
) as HTMLInputElement;

// ---------- Pokemon pixel UI elements ----------
const companionSprite = document.getElementById(
  'companion-sprite'
) as HTMLImageElement;
const sessionOrbImgs = document.querySelectorAll(
  '.session-orb'
) as NodeListOf<HTMLImageElement>;
const hpBarFill = document.getElementById(
  'hp-bar-fill'
) as HTMLDivElement;
const battleMenu = document.getElementById('battle-menu') as HTMLElement;
const btnStartPauseBattle = document.getElementById(
  'btn-start-pause-battle'
) as HTMLButtonElement;
const btnResetBattle = document.getElementById(
  'btn-reset-battle'
) as HTMLButtonElement;
const btnSkipBattle = document.getElementById(
  'btn-skip-battle'
) as HTMLButtonElement;

// ---------- Engine ----------

const engine = new TimerEngine();

// Companion (ball timer + walker) for Pokémon themes
const ballEl = document.getElementById('ball') as HTMLElement;
const updateCompanion = createCompanion(ballEl);
let lastSecond = -1;
let currentSessionLabel = '';

let settings: AppSettings = { ...DEFAULT_SETTINGS };

// ---------- Theme ----------

type Theme = 'light' | 'dark' | 'system' | 'pokemon-day' | 'pokemon-night';

function isPokemonTheme(theme: Theme): boolean {
  return theme === 'pokemon-day' || theme === 'pokemon-night';
}

function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  if (theme === 'system') {
    root.removeAttribute('data-theme');
    root.style.colorScheme = window.matchMedia('(prefers-color-scheme: dark)')
      .matches
      ? 'dark'
      : 'light';
  } else {
    root.setAttribute('data-theme', theme);
    root.style.colorScheme = theme;
  }
  updatePixelUI(isPokemonTheme(theme));
}

function updatePixelUI(_enable: boolean): void {
  // Visibility is now CSS-driven via [data-theme^="pokemon"] selectors.
  // This function is kept for API compatibility; no JS toggling needed.
  // Companion sprite source is updated in render() where state is available.
}

function updateThemeSelect(theme: Theme): void {
  inputTheme.value = theme;
}

window
  .matchMedia('(prefers-color-scheme: dark)')
  .addEventListener('change', () => {
    if (settings.theme === 'system') {
      applyTheme('system');
    }
  });

// ---------- Formatting ----------

function formatTime(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

function sessionLabel(type: SessionType | null): string {
  switch (type) {
    case 'focus': return 'Focus';
    case 'shortBreak': return 'Short Break';
    case 'longBreak': return 'Long Break';
    default: return 'Idle';
  }
}

function sessionColorClass(type: SessionType | null): string {
  switch (type) {
    case 'focus': return 'focus';
    case 'shortBreak':
    case 'longBreak': return 'break';
    default: return '';
  }
}

function sessionDurationSeconds(type: SessionType): number {
  const cfg = engine.getConfig();
  switch (type) {
    case 'focus': return cfg.focusDuration;
    case 'shortBreak': return cfg.shortBreakDuration;
    case 'longBreak': return cfg.longBreakDuration;
  }
}

// ---------- Render ----------

function render(state: TimerState): void {
  timeDisplay.textContent = formatTime(state.remainingTime);

  const label = sessionLabel(state.sessionType);
  stateLabel.textContent = label;
  stateLabel.setAttribute('aria-live', 'polite');

  // Show task label input only during focus sessions (v0.2)
  if (state.sessionType === 'focus' && state.status === 'running') {
    sessionLabelWrap.style.display = 'block';
  } else {
    sessionLabelWrap.style.display = 'none';
  }

  timerCardClasses(state);

  // Session indicator: text (normal themes) or capture orbs (pixel themes)
  if (state.sessionType && state.sessionIndex > 0) {
    const sessionIndicator = document.getElementById(
      'session-indicator'
    ) as HTMLElement;
    if (sessionIndicator && !sessionIndicator.hidden) {
      sessionIndicator.textContent = `Session ${state.sessionIndex}`;
      sessionIndicator.hidden = false;
    }

    // Update capture orbs (pixel theme)
    updateCaptureOrbs(state.sessionIndex);
  } else {
    const sessionIndicator = document.getElementById(
      'session-indicator'
    ) as HTMLElement;
    if (sessionIndicator && !sessionIndicator.hidden) {
      sessionIndicator.hidden = true;
    }
    // All orbs upcoming when idle
    sessionOrbImgs.forEach((img) => {
      img.className = 'session-orb upcoming';
    });
  }

  // Progress: circular ring (normal) or HP bar (pixel)
  const totalDuration = state.sessionType
    ? sessionDurationSeconds(state.sessionType)
    : 0;
  const remaining = Math.max(0, state.remainingTime);
  const elapsed = totalDuration > 0 ? totalDuration - remaining : 0;

  if (!document.documentElement.dataset.theme?.startsWith('pokemon')) {
    // Circular progress ring
    const circumference = 2 * Math.PI * 120;
    const offset = circumference - (elapsed / totalDuration) * circumference;
    if (progressFill) {
      progressFill.style.strokeDashoffset = String(offset);
    }
  } else {
    // HP bar fill
    if (hpBarFill) {
      const pct = totalDuration > 0 ? (remaining / totalDuration) * 100 : 0;
      hpBarFill.style.width = `${Math.max(0, pct)}%`;
    }
  }

  // Companion sprite (pixel theme)
  if (companionSprite && !companionSprite.hidden) {
    if (state.sessionType === 'focus') {
      companionSprite.src = '/assets/companion/companion-focus.svg';
    } else if (state.sessionType === 'shortBreak' || state.sessionType === 'longBreak') {
      companionSprite.src = '/assets/companion/companion-break.svg';
    } else {
      companionSprite.src = '/assets/companion/companion-paused.svg';
    }
  }

  // Buttons
  const running = state.status === 'running';
  const paused = state.status === 'paused';

  btnStartPause.textContent = paused ? 'Resume' : 'Start';
  btnStartPause.className = running ? 'btn primary danger' : 'btn primary';
  btnStartPause.disabled = false;
  btnStartPause.title = paused ? 'Pause (Space)' : 'Start (Space)';

  // Battle menu buttons (pixel theme)
  if (battleMenu && !battleMenu.hidden) {
    btnStartPauseBattle.textContent = paused ? 'Resume' : 'Start';
    btnStartPauseBattle.className = running ? 'btn primary danger' : 'btn primary';
    btnStartPauseBattle.disabled = false;
    btnResetBattle.disabled = state.status === 'idle' && state.remainingTime === 0;
    btnSkipBattle.disabled = state.status === 'idle';
  }

  btnReset.disabled = state.status === 'idle' && state.remainingTime === 0;
  btnSkip.disabled = state.status === 'idle';

  document.title = running || paused
    ? `Pomodoro — ${formatTime(state.remainingTime)}`
    : 'Pomodoro Desktop';
}

/**
 * Render the stats screen with today's stats, streak, weekly breakdown,
 * goal progress bar, weekly bar chart, and recent 30-day history (v0.2).
 */
async function renderStats(): Promise<void> {
  const entries = await loadSessionLog();
  const today = new Date().toISOString().split('T')[0];
  const daily = computeDailyStats(entries, today);
  const streak = computeStreak(entries, today);
  const weekly = computeWeeklyStats(entries);

  statFocusSessions.textContent = String(daily.focusSessions);
  statFocusMinutes.textContent = String(daily.focusMinutes);
  statTotalSessions.textContent = String(daily.totalSessions);
  statDailyGoal.textContent = `${daily.focusSessions}/${settings.dailyGoal}`;
  statStreak.textContent = `${streak} day${streak !== 1 ? 's' : ''}`;

  // Goal progress bar
  const goalProgressEl = document.getElementById('goal-progress-percent');
  const goalFillEl = document.getElementById('goal-progress-fill');
  if (goalProgressEl && goalFillEl) {
    const pct = settings.dailyGoal > 0
      ? Math.min(100, Math.round((daily.focusSessions / settings.dailyGoal) * 100))
      : 0;
    goalProgressEl.textContent = `${pct}%`;
    goalFillEl.style.width = `${pct}%`;
  }

  // Weekly breakdown (last 4 weeks)
  const weeklyEl = document.getElementById('weekly-stats');
  if (weeklyEl) {
    const recentWeeks = weekly.slice(0, 4);
    weeklyEl.innerHTML = '';
    if (recentWeeks.length === 0) {
      weeklyEl.innerHTML =
        '<div style="color:var(--color-text-secondary);font-style:italic;padding:16px;">No sessions yet.</div>';
    } else {
      for (const week of recentWeeks) {
        const weekStart = new Date(week.weekStart + 'T00:00:00');
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 6);
        const weekLabel = `${weekStart.toISOString().split('T')[0]} → ${weekEnd.toISOString().split('T')[0]}`;

        const entryEl = document.createElement('div');
        entryEl.className = 'history-entry';
        entryEl.innerHTML = `
          <div>
            <span class="history-date">${weekLabel}</span>
          </div>
          <div class="history-stats">
            <div class="history-stat">
              <span class="history-stat-value">${week.focusSessions}</span>
              <span class="history-stat-label">sessions</span>
            </div>
            <div class="history-stat">
              <span class="history-stat-value">${week.focusMinutes}m</span>
              <span class="history-stat-label">focus</span>
            </div>
          </div>
        `;
        weeklyEl.appendChild(entryEl);
      }
    }
  }

  // Weekly bar chart (visual bars)
  const weeklyBarChart = document.getElementById('weekly-bar-chart');
  if (weeklyBarChart) {
    const recentWeeks = weekly.slice(0, 4);
    weeklyBarChart.innerHTML = '';
    if (recentWeeks.length === 0) {
      weeklyBarChart.innerHTML =
        '<div style="color:var(--color-text-secondary);font-style:italic;padding:16px;">No sessions yet.</div>';
    } else {
      const maxMinutes = Math.max(1, ...recentWeeks.map((w) => w.focusMinutes));
      for (const week of recentWeeks) {
        const weekStart = new Date(week.weekStart + 'T00:00:00');
        const monthDay = weekStart.toISOString().split('T')[0].slice(5); // MM-DD
        const heightPct = Math.max(10, Math.round((week.focusMinutes / maxMinutes) * 100));

        const barEl = document.createElement('div');
        barEl.className = 'bar-chart-bar';
        barEl.innerHTML = `
          <div class="bar-chart-bar-fill" style="height:${heightPct}%;"></div>
          <div class="bar-chart-bar-label">${monthDay}</div>
        `;
        weeklyBarChart.appendChild(barEl);
      }
    }
  }

  // Recent activity: last 30 days with data
  const datesWithEntries = [...new Set(entries.map((e) => e.date))].sort();
  const recentDates = datesWithEntries.slice(-30);

  historyList.innerHTML = '';
  const allDayStats = recentDates.map((date) => computeDailyStats(entries, date));
  const maxDayMinutes = Math.max(1, ...allDayStats.map((s) => s.focusMinutes));

  for (let i = 0; i < recentDates.length; i++) {
    const date = recentDates[i];
    const dayStats = allDayStats[i];
    const dayEntries = entries.filter((e) => e.date === date);
    const focusEntry = dayEntries.find((e) => e.sessionType === 'focus');
    const heightPct = Math.max(8, Math.round((dayStats.focusMinutes / maxDayMinutes) * 100));

    const entryEl = document.createElement('div');
    entryEl.className = 'history-entry';
    entryEl.innerHTML = `
      <div>
        <span class="history-date">${date}</span>
      </div>
      <div class="history-stats">
        <div class="history-stat">
          <span class="history-stat-value">${dayStats.focusSessions}</span>
          <span class="history-stat-label">focus</span>
        </div>
        <div class="history-stat">
          <span class="history-stat-value">${dayStats.focusMinutes}m</span>
          <span class="history-stat-label">focus</span>
        </div>
      </div>
      <div class="activity-bar">
        <div class="activity-fill" style="height:${heightPct}%;"></div>
      </div>
      ${
        focusEntry?.label
          ? `<div style="font-size:0.8rem;color:var(--color-text-secondary);font-style:italic;">"${focusEntry.label}"</div>`
          : ''
      }
    `;
    historyList.appendChild(entryEl);
  }

  if (recentDates.length === 0) {
    historyList.innerHTML =
      '<div style="color:var(--color-text-secondary);font-style:italic;padding:16px;">No sessions yet.</div>';
  }
}

function updateCaptureOrbs(sessionIndex: number): void {
  sessionOrbImgs.forEach((img, idx) => {
    const orbNum = idx + 1;
    if (orbNum < sessionIndex) {
      img.className = 'session-orb completed';
      img.src = '/assets/icons/orb-completed.svg';
    } else if (orbNum === sessionIndex) {
      img.className = 'session-orb active';
      img.src = '/assets/icons/orb-active.svg';
    } else {
      img.className = 'session-orb upcoming';
      img.src = '/assets/icons/orb-upcoming.svg';
    }
  });
}

function timerCardClasses(state: TimerState): void {
  const card = document.getElementById('timer-card') as HTMLElement;
  card.className = 'timer-card';
  if (state.status === 'paused') card.classList.add('paused');
  else if (state.sessionType) card.classList.add(sessionColorClass(state.sessionType));
}

// ---------- Settings ----------

function populateSettingsUI(s: AppSettings): void {
  inputFocusDuration.value = String(s.focusDuration / 60);
  inputShortBreak.value = String(s.shortBreakDuration / 60);
  inputLongBreak.value = String(s.longBreakDuration / 60);
  inputSessionsBeforeLong.value = String(s.sessionsBeforeLongBreak);
  inputAutoStart.checked = s.autoStart;
  inputSoundEnabled.checked = s.soundEnabled;
  inputNotificationsEnabled.checked = s.notificationsEnabled;
  inputCloseToTray.checked = s.closeToTray;
  inputDailyGoal.value = String(s.dailyGoal);
  updateThemeSelect(s.theme);
}

function readSettingsUI(): AppSettings {
  return {
    focusDuration: parseInt(inputFocusDuration.value, 10) * 60,
    shortBreakDuration: parseInt(inputShortBreak.value, 10) * 60,
    longBreakDuration: parseInt(inputLongBreak.value, 10) * 60,
    sessionsBeforeLongBreak: parseInt(inputSessionsBeforeLong.value, 10),
    autoStart: inputAutoStart.checked,
    soundEnabled: inputSoundEnabled.checked,
    notificationsEnabled: inputNotificationsEnabled.checked,
    theme: inputTheme.value as AppSettings['theme'],
    closeToTray: inputCloseToTray.checked,
    dailyGoal: parseInt(inputDailyGoal.value, 10) || 4,
  };
}

async function loadAndApplySettings(): Promise<void> {
  settings = await loadSettings();
  populateSettingsUI(settings);

  // Apply engine config
  engine.updateConfig({
    focusDuration: settings.focusDuration,
    shortBreakDuration: settings.shortBreakDuration,
    longBreakDuration: settings.longBreakDuration,
    sessionsBeforeLongBreak: settings.sessionsBeforeLongBreak,
    autoStart: settings.autoStart,
  });

  // Apply sound state
  setSound({ volume: 0.6, muted: !settings.soundEnabled });

  // Apply theme
  applyTheme(settings.theme);

  // Apply close-to-tray setting to Rust backend (M-002)
  try {
    await invoke('set_close_to_tray', { enabled: settings.closeToTray });
  } catch {
    // Command not available — ignore
  }
}

async function persistSettings(s: AppSettings): Promise<void> {
  settings = s;
  await saveSettings(settings);
  engine.updateConfig({
    focusDuration: settings.focusDuration,
    shortBreakDuration: settings.shortBreakDuration,
    longBreakDuration: settings.longBreakDuration,
    sessionsBeforeLongBreak: settings.sessionsBeforeLongBreak,
    autoStart: settings.autoStart,
  });
  setSound({ volume: 0.6, muted: !settings.soundEnabled });
  applyTheme(settings.theme);
}

// Wire sound / notifications toggles live (they also affect engine listener)
inputSoundEnabled.addEventListener('change', () => {
  setSound({ volume: 0.6, muted: !inputSoundEnabled.checked });
  settings.soundEnabled = inputSoundEnabled.checked;
  saveSettings(settings);
});

inputNotificationsEnabled.addEventListener('change', () => {
  settings.notificationsEnabled = inputNotificationsEnabled.checked;
  saveSettings(settings);
});

inputCloseToTray.addEventListener('change', async () => {
  settings.closeToTray = inputCloseToTray.checked;
  await saveSettings(settings);
  try {
    await invoke('set_close_to_tray', { enabled: settings.closeToTray });
  } catch {
    // Command not available — ignore
  }
});

inputSessionLabel.addEventListener('input', () => {
  currentSessionLabel = inputSessionLabel.value.trim();
});

// ---------- Engine Listener ----------

let lastTrayTitle = '';

async function updateTrayTitle(state: TimerState): Promise<void> {
  const title = state.status === 'idle'
    ? 'Pomodoro Desktop'
    : `Pomodoro — ${formatTime(state.remainingTime)}`;
  if (title === lastTrayTitle) return;
  lastTrayTitle = title;
  try {
    await invoke('set_tray_title', { title });
  } catch {
    // Tray not available — ignore
  }
}

engine.addListener((event) => {
  const state = event.state;

  // Companion (ball + walker) update — at most once per second
  const seconds = Math.ceil(state.remainingTime);
  if (seconds !== lastSecond) {
    lastSecond = seconds;

    const totalDuration = state.sessionType
      ? sessionDurationSeconds(state.sessionType)
      : 0;
    const progress =
      totalDuration > 0 ? (totalDuration - state.remainingTime) / totalDuration : 0;
    const phase = (state.sessionType ?? 'idle') as Phase;
    const running = state.status === 'running';

    updateCompanion(phase, running, progress);
  }

  render(event.state);

  // Keep tray tooltip in sync with remaining time (FR-9)
  updateTrayTitle(event.state);

  if (event.type === 'sessionComplete' && event.session) {
    const { session } = event;
    // Play alert sound for the session that just completed (FR-5)
    const completedType: AlertSound =
      session.type === 'focus' ? 'focus' : 'break';
    playAlert(completedType);

    // Native desktop notification (FR-4) — fire and forget
    void notifySessionEnd(session.type, state.sessionsCompleted);

    // Log the completed session (FR-10, FR-11)
    const date = new Date(session.endedAt).toISOString().split('T')[0];
    void saveSessionLogEntry({
      id: `${session.startedAt}-${session.type}`,
      sessionType: session.type,
      label: currentSessionLabel || null,
      durationSeconds: session.durationSeconds,
      completedSeconds: session.completedSeconds,
      startedAt: session.startedAt,
      endedAt: session.endedAt,
      date,
    });

    // Clear the label after logging so it doesn't carry over
    currentSessionLabel = '';
    const labelInput = document.getElementById(
      'input-session-label'
    ) as HTMLInputElement | null;
    if (labelInput) labelInput.value = '';
  }
});

// ---------- Timer Loop (setInterval, not requestAnimationFrame) ----------
//
// requestAnimationFrame pauses when a window is hidden/minimized, which would
// stop the timer, tray title updates, and session-end notifications while
// running from the tray (FR-6, N-002 Part B). setInterval keeps ticking even
// when hidden (browsers throttle but do not stop it for background tabs).
// The engine itself is timestamp-based (endsAt), so tick() computes the
// correct remaining time regardless of call frequency.

let intervalId: ReturnType<typeof setInterval> | null = null;
const TICK_INTERVAL_MS = 250;

function tick(): void {
  engine.tick(Date.now());
}

function startLoop(): void {
  if (intervalId === null) {
    tick(); // immediate first tick
    intervalId = setInterval(tick, TICK_INTERVAL_MS);
  }
}

function stopLoop(): void {
  if (intervalId !== null) {
    clearInterval(intervalId);
    intervalId = null;
  }
}

function syncLoop(): void {
  const state = engine.getState();
  if (state.status === 'running') {
    startLoop();
  } else {
    stopLoop();
  }
}

// ---------- Button Handlers ----------

btnStartPause.addEventListener('click', () => {
  const state = engine.getState();
  if (state.status === 'running') {
    engine.pause();
  } else {
    engine.start();
  }
  syncLoop();
});

btnReset.addEventListener('click', () => {
  engine.reset();
  syncLoop();
});

btnSkip.addEventListener('click', () => {
  engine.skip();
  syncLoop();
});

btnStartPauseBattle.addEventListener('click', () => {
  const state = engine.getState();
  if (state.status === 'running') {
    engine.pause();
  } else {
    engine.start();
  }
  syncLoop();
});

btnResetBattle.addEventListener('click', () => {
  engine.reset();
  syncLoop();
});

btnSkipBattle.addEventListener('click', () => {
  engine.skip();
  syncLoop();
});

// ---------- Screen Navigation ----------

btnSettings.addEventListener('click', () => {
  screenTimer.hidden = true;
  screenSettings.hidden = false;
  screenTimer.classList.remove('active');
  screenSettings.classList.add('active');
});

btnStats.addEventListener('click', () => {
  screenTimer.hidden = true;
  screenStats.hidden = false;
  screenTimer.classList.remove('active');
  screenStats.classList.add('active');
  renderStats();
});

btnBackToTimer.addEventListener('click', () => {
  screenSettings.hidden = true;
  screenTimer.hidden = false;
  screenSettings.classList.remove('active');
  screenTimer.classList.add('active');
});

btnBackToTimerFromStats.addEventListener('click', () => {
  screenStats.hidden = true;
  screenTimer.hidden = false;
  screenStats.classList.remove('active');
  screenTimer.classList.add('active');
});

btnExportCsv.addEventListener('click', async () => {
  const entries = await loadSessionLog();
  if (entries.length === 0) {
    return;
  }

  const headers = [
    'Date',
    'Session Type',
    'Label',
    'Planned Duration (min)',
    'Completed Duration (min)',
    'Started At',
    'Ended At',
  ];

  const rows = entries.map((e) => [
    e.date,
    e.sessionType,
    e.label ?? '',
    Math.round(e.durationSeconds / 60 * 100) / 100,
    Math.round(e.completedSeconds / 60 * 100) / 100,
    new Date(e.startedAt).toISOString(),
    new Date(e.endedAt).toISOString(),
  ]);

  const csvContent = [
    headers.join(','),
    ...rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `promodoro-sessions-${new Date().toISOString().split('T')[0]}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
});

btnSaveSettings.addEventListener('click', async () => {
  const s = readSettingsUI();
  await persistSettings(s);
  screenSettings.hidden = true;
  screenTimer.hidden = false;
  screenSettings.classList.remove('active');
  screenTimer.classList.add('active');
  render(engine.getState());
});

btnResetSettings.addEventListener('click', async () => {
  await persistSettings({ ...DEFAULT_SETTINGS });
  populateSettingsUI(settings);
});

// ---------- Keyboard Shortcuts ----------

document.addEventListener('keydown', (e: KeyboardEvent) => {
  const target = e.target as HTMLElement;
  if (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.isContentEditable
  ) {
    return;
  }

  // Ctrl/Cmd + , -> open settings
  if (e.key === ',' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    screenTimer.hidden = true;
    screenSettings.hidden = false;
    screenTimer.classList.remove('active');
    screenSettings.classList.add('active');
    return;
  }

  switch (e.key) {
    case ' ':
      e.preventDefault();
      {
        const state = engine.getState();
        if (state.status === 'running') engine.pause();
        else engine.start();
        syncLoop();
      }
      break;
    case 'r':
    case 'R':
      e.preventDefault();
      engine.reset();
      syncLoop();
      break;
    case 's':
    case 'S':
      e.preventDefault();
      engine.skip();
      syncLoop();
      break;
    case 'm':
    case 'M':
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        toggleMiniMode();
      }
      break;
    case 'p':
    case 'P':
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        toggleWidgetMode();
      }
      break;
  }
});

btnWidget.addEventListener('click', () => {
  toggleWidgetMode();
});

/**
 * Toggle mini always-on-top mode (v0.3).
 * Compacts the UI and pins the window on top of other windows.
 */
async function toggleMiniMode(): Promise<void> {
  const isMini = document.documentElement.dataset.miniMode === 'true';
  const next = !isMini;

  if (next) {
    document.documentElement.dataset.miniMode = 'true';
    try {
      const win = WebviewWindow.getCurrent();
      await win.setAlwaysOnTop(true);
    } catch {
      // Tauri not available in plain browser — CSS-only mini mode
    }
  } else {
    document.documentElement.dataset.miniMode = 'false';
    try {
      const win = WebviewWindow.getCurrent();
      await win.setAlwaysOnTop(false);
    } catch {
      // Tauri not available in plain browser
    }
  }
}

/**
 * Toggle popup widget mode (v0.3).
 * Makes the window borderless, always-on-top, and compact so it can float
 * above other windows like a desktop widget.
 */
async function toggleWidgetMode(): Promise<void> {
  const isWidget = document.documentElement.dataset.widgetMode === 'true';
  const next = !isWidget;

  try {
    const win = WebviewWindow.getCurrent();
    await invoke('set_widget_mode', { window: win, enabled: next });
  } catch {
    // Tauri not available in plain browser — CSS-only widget mode
  }

  if (next) {
    document.documentElement.dataset.widgetMode = 'true';
    document.documentElement.dataset.miniMode = 'false';
    try {
      const win = WebviewWindow.getCurrent();
      await win.setFocus();
      // Position widget near top-right of screen by default
      await invoke('set_window_position', {
        window: win,
        x: 20,
        y: 20,
      });
    } catch {
      // Best-effort positioning
    }
  } else {
    document.documentElement.dataset.widgetMode = 'false';
  }
}

/**
 * Sync walker patrol timing so feet don't slide.
 * Calculates patrol time based on window width so the sprite moves at
 * a consistent 60 px/s ground speed regardless of window size.
 */
function syncWalker(): void {
  const walker = document.querySelector('.walker') as HTMLElement;
  if (!walker) return;

  const spriteWidth = 72; // 144px frame × 0.5 scale
  const range = window.innerWidth - spriteWidth;
  walker.style.setProperty('--range', `${range}px`);
  walker.style.setProperty('--patrol', `${range * 2 / 60}s`);
}

window.addEventListener('resize', syncWalker);
syncWalker();

// ---------- Visibility Handling ----------

document.addEventListener('visibilitychange', () => {
  const state = engine.getState();
  if (document.hidden && state.status === 'running') {
    engine.pause();
  }
});

// ---------- Tray Actions (FR-9) ----------

async function setupTrayListener(): Promise<void> {
  try {
    await listen('tray-action', (event) => {
      const action = event.payload;
      switch (action) {
        case 'toggle': {
          const state = engine.getState();
          if (state.status === 'running') engine.pause();
          else engine.start();
          syncLoop();
          break;
        }
        case 'skip':
          engine.skip();
          syncLoop();
          break;
        case 'show':
          try {
            (window as TauriWindow).__tauri?.webviewWindow?.getCurrent?.()?.show?.();
          } catch {
            // ignore
          }
          break;
        case 'quit':
          try {
            invoke('quit_app');
          } catch {
            window.close();
          }
          break;
      }
    });
  } catch {
    // Tauri not available in plain browser — tray events won't work, but app still functions
  }
}

// ---------- Close-to-Tray Handling ----------

// Close-to-tray is intercepted on the Rust side (on_window_event in main.rs).
// The frontend only persists the setting and sends it to the backend.
// No beforeunload handler is needed here.

// ---------- Global Shortcut Listener (v0.3) ----------

async function setupGlobalShortcutListener(): Promise<void> {
  try {
    await listen('global-shortcut', (_event) => {
      const state = engine.getState();
      if (state.status === 'running') {
        engine.pause();
      } else {
        engine.start();
      }
      syncLoop();
    });
  } catch {
    // Tauri not available in plain browser — global shortcuts won't work
  }
}

// ---------- Init ----------

(async function init() {
  await loadAndApplySettings();
  setupTrayListener();
  setupGlobalShortcutListener();
  render(engine.getState());
  syncLoop();
  (window as TauriWindow).__promodoroEngine = engine;
  (window as TauriWindow).__promodoroSettings = settings;
})();