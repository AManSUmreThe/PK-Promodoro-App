import { invoke } from '@tauri-apps/api/core';
import type { SessionType } from '../timer/types';

/**
 * Pomodoro Desktop — Notifications & Sound (M4)
 *
 * Handles:
 * - Native desktop notifications via Tauri command (notify-rust backend)
 * - Fallback to document.title when notifications are unavailable
 * - Programmatic alert sounds via Web Audio API (no external files, no license issues)
 * - Volume control and mute
 * - Different messages for focus-ended vs break-ended sessions (FR-4, FR-5)
 */

// ---------- Sound (Web Audio API) ----------

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext {
  if (!audioCtx) {
    const Ctor = (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext || window.AudioContext;
    audioCtx = new Ctor();
  }
  return audioCtx;
}

export type AlertSound = 'focus' | 'break' | 'beep';

interface SoundOptions {
  volume: number; // 0.0 to 1.0
  muted: boolean;
}

const DEFAULT_SOUND: SoundOptions = { volume: 0.6, muted: false };

let soundState: SoundOptions = { ...DEFAULT_SOUND };

export function setSound(options: Partial<SoundOptions>): void {
  soundState = { ...soundState, ...options };
}

export function getSound(): SoundOptions {
  return { ...soundState };
}

/**
 * Play an alert sound when a session ends.
 * Falls back silently if Web Audio is unavailable or muted.
 */
export function playAlert(type: AlertSound = 'beep'): void {
  if (soundState.muted) return;

  try {
    const ctx = getAudioContext();
    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    const now = ctx.currentTime;

    switch (type) {
      case 'focus': // focus-ended: rising two-note chime
        playTone(ctx, 660, now, 0.15, 'sine', soundState.volume);
        playTone(ctx, 880, now + 0.15, 0.3, 'sine', soundState.volume * 0.7);
        break;

      case 'break': // break-ended: softer descending tone
        playTone(ctx, 520, now, 0.4, 'triangle', soundState.volume);
        break;

      case 'beep': // simple beep
      default:
        playTone(ctx, 800, now, 0.15, 'square', soundState.volume);
    }
  } catch {
    // Web Audio not available — fail silently
  }
}

function playTone(
  ctx: AudioContext,
  frequency: number,
  startTime: number,
  duration: number,
  type: OscillatorType,
  volume: number,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  gain.gain.value = volume;
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, startTime);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration);
}

// ---------- Notifications ----------

let notificationSupported = false;
let permissionChecked = false;

/**
 * Show a native desktop notification when a session ends.
 * Falls back to updating document.title if notifications fail.
 */
export async function notifySessionEnd(
  sessionType: SessionType | null,
  sessionIndex: number | null,
): Promise<void> {
  const title = 'Pomodoro Desktop';
  const body = sessionEndMessage(sessionType, sessionIndex);

  if (!permissionChecked) {
    // Probe whether the backend notify command works
    try {
      await invoke('notify', { title, body: 'Pomodoro is ready' });
      notificationSupported = true;
    } catch {
      notificationSupported = false;
    }
    permissionChecked = true;
  }

  if (notificationSupported) {
    try {
      await invoke('notify', { title, body });
      return;
    } catch {
      // Fall through to fallback
    }
  }

  // Fallback: update document title so the user notices even without notifications
  document.title = `Pomodoro — ${body}`;
}

/**
 * Different message for focus-ended vs break-ended sessions.
 */
function sessionEndMessage(
  sessionType: SessionType | null,
  sessionIndex: number | null,
): string {
  const indexPart = sessionIndex !== null ? ` (session ${sessionIndex})` : '';
  switch (sessionType) {
    case 'focus':
      return `Focus session complete${indexPart} — time for a break!`;
    case 'shortBreak':
      return `Short break over${indexPart} — ready to focus again?`;
    case 'longBreak':
      return `Long break over${indexPart} — ready to focus again?`;
    default:
      return `Session complete${indexPart}`;
  }
}