import { getLocalTodayDateString } from './storage';

export interface DailyReminderConfig {
  enabled: boolean;
  hour: number; // 0-23, default 19 (7 PM)
  minute: number; // 0-59, default 30 -> 7:30 PM
  lastNotifiedDate?: string; // YYYY-MM-DD
}

export const REMINDER_STORAGE_KEY = 'SALARYBRO_DAILY_REMINDER_V1';

export const DEFAULT_REMINDER_CONFIG: DailyReminderConfig = {
  enabled: true,
  hour: 19,
  minute: 30,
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
    return {
      enabled: typeof parsed?.enabled === 'boolean' ? parsed.enabled : true,
      hour,
      minute,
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

export function playSoftReminderChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(660, now);
    osc1.frequency.exponentialRampToValueAtTime(880, now + 0.16);
    gain1.gain.setValueAtTime(0.08, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.44);

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Ignore autoplay restriction errors silently
  }
}

export async function triggerBrowserTimeNotification(options: {
  title: string;
  body: string;
  tag?: string;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  const notifOptions: NotificationOptions = {
    body: options.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: options.tag || `salarybro-daily-reminder-${getLocalTodayDateString()}`,
    requireInteraction: true,
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(options.title, notifOptions);
        return true;
      }
    }
  } catch {
    // Fallback to direct Notification API
  }

  try {
    const n = new Notification(options.title, notifOptions);
    n.onclick = () => {
      window.focus();
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}
