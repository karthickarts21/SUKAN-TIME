import { getLocalTodayDateString } from './storage';

export type ReminderSoundMode = 'device' | 'chime' | 'both';

export interface DailyReminderConfig {
  enabled: boolean;
  hour: number; // 0-23, default 19 (7 PM)
  minute: number; // 0-59, default 30 -> 7:30 PM
  soundMode?: ReminderSoundMode; // 'device' uses the phone's system notification sound
  lastNotifiedDate?: string; // YYYY-MM-DD
}

export const REMINDER_STORAGE_KEY = 'SALARYBRO_DAILY_REMINDER_V1';

export const DEFAULT_REMINDER_CONFIG: DailyReminderConfig = {
  enabled: true,
  hour: 19,
  minute: 30,
  soundMode: 'device',
};

export function loadReminderConfig(): DailyReminderConfig {
  try {
    const raw = localStorage.getItem(REMINDER_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_REMINDER_CONFIG };
    const parsed = JSON.parse(raw);
    const hour =
      typeof parsed?.hour === 'number' && parsed.hour >= 0 && parsed.hour <= 23
        ? parsed.hour
        : DEFAULT_REMINDER_CONFIG.hour;
    const minute =
      typeof parsed?.minute === 'number' && parsed.minute >= 0 && parsed.minute <= 59
        ? parsed.minute
        : DEFAULT_REMINDER_CONFIG.minute;
    const soundMode: ReminderSoundMode =
      parsed?.soundMode === 'chime' || parsed?.soundMode === 'both' || parsed?.soundMode === 'device'
        ? parsed.soundMode
        : 'device';
    return {
      enabled: typeof parsed?.enabled === 'boolean' ? parsed.enabled : true,
      hour,
      minute,
      soundMode,
      lastNotifiedDate:
        typeof parsed?.lastNotifiedDate === 'string' ? parsed.lastNotifiedDate : undefined,
    };
  } catch {
    return { ...DEFAULT_REMINDER_CONFIG };
  }
}

export function saveReminderConfig(config: DailyReminderConfig): void {
  try {
    localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(config));
  } catch (err) {
    console.error('Failed to save daily reminder config:', err);
  }
}

export function formatReminderTime12h(hour: number, minute: number): string {
  const period = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const mStr = String(minute).padStart(2, '0');
  return `${h12}:${mStr} ${period}`;
}

export function formatTimeInputValue(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission;
  }
}

let activeAudioCtx: AudioContext | null = null;
let activeStopTimer: number | null = null;

export function stopReminderSound(): void {
  if (activeStopTimer !== null) {
    window.clearTimeout(activeStopTimer);
    activeStopTimer = null;
  }
  if (activeAudioCtx) {
    try {
      activeAudioCtx.close().catch(() => {});
    } catch {
      // Ignore close error
    }
    activeAudioCtx = null;
  }
}

export function playSoftReminderChime(durationMs = 6000): void {
  if (typeof window === 'undefined') return;
  stopReminderSound();
  try {
    // Gentle vibration alert on supported mobile devices
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([260, 140, 260, 140, 320, 200, 260, 140, 360]);
    }
  } catch {
    // Ignore vibration errors
  }

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    activeAudioCtx = ctx;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const totalSeconds = Math.max(5, Math.min(7, durationMs / 1000));
    const notes = [587.33, 739.99, 880, 1174.66]; // D5 - F#5 - A5 - D6 pleasant chime triad
    const phraseInterval = 1.5;
    const phraseCount = Math.ceil(totalSeconds / phraseInterval);

    for (let p = 0; p < phraseCount; p++) {
      const phraseStart = now + p * phraseInterval;
      if (phraseStart >= now + totalSeconds) break;

      notes.forEach((freq, idx) => {
        const noteStart = phraseStart + idx * 0.14;
        if (noteStart >= now + totalSeconds) return;
        const noteDur = idx === notes.length - 1 ? 0.65 : 0.34;

        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, noteStart);

        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(freq * 2, noteStart);

        const overtoneGain = ctx.createGain();
        overtoneGain.gain.setValueAtTime(0.025, noteStart);

        gain.gain.setValueAtTime(0.0001, noteStart);
        gain.gain.linearRampToValueAtTime(0.14, noteStart + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0008, noteStart + noteDur);

        osc.connect(gain);
        overtone.connect(overtoneGain);
        overtoneGain.connect(gain);
        gain.connect(ctx.destination);

        osc.start(noteStart);
        overtone.start(noteStart);
        osc.stop(noteStart + noteDur + 0.05);
        overtone.stop(noteStart + noteDur + 0.05);
      });
    }

    activeStopTimer = window.setTimeout(() => {
      stopReminderSound();
    }, totalSeconds * 1000 + 400);
  } catch {
    // Ignore autoplay restriction errors silently
  }
}

export async function triggerBrowserTimeNotification(options: {
  title: string;
  body: string;
  tag?: string;
  targetUrl?: string;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  const tag = options.tag || `salarybro-daily-reminder-${getLocalTodayDateString()}`;
  const targetUrl = options.targetUrl || '/#attendance';

  // Explicitly set silent: false, renotify: true, and vibrate so mobile OS plays
  // the device's configured default notification sound setting every time it fires.
  const fullOptions: NotificationOptions & {
    renotify?: boolean;
    vibrate?: number[];
  } = {
    body: options.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag,
    silent: false,
    renotify: true,
    vibrate: [200, 100, 200, 100, 250],
    requireInteraction: false,
    data: { url: targetUrl },
  };

  const minimalOptions: NotificationOptions = {
    body: options.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag,
    silent: false,
    data: { url: targetUrl },
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        try {
          await reg.showNotification(options.title, fullOptions);
          return true;
        } catch {
          await reg.showNotification(options.title, minimalOptions);
          return true;
        }
      }
    }
  } catch {
    // Fallback to direct Notification API
  }

  try {
    let n: Notification;
    try {
      n = new Notification(options.title, fullOptions);
    } catch {
      n = new Notification(options.title, minimalOptions);
    }
    n.onclick = () => {
      window.focus();
      if (targetUrl.includes('#')) {
        window.location.hash = targetUrl.slice(targetUrl.indexOf('#'));
      }
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}
