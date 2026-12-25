import { Period, TimeEntry } from '../types';

/**
 * Pad a number with leading zero to ensure 2 digits (e.g., 9 -> "09")
 */
export function pad2(num: number): string {
  return num.toString().padStart(2, '0');
}

/**
 * Converts HH:MM string + AM/PM period into total minutes from midnight (0 to 1439).
 * Returns null if the input string is invalid.
 */
export function parseTimeToMinutes(timeStr: string, period: Period): number | null {
  if (!timeStr || typeof timeStr !== 'string') return null;

  const parts = timeStr.trim().split(':');
  if (parts.length < 2) return null;

  let hours = parseInt(parts[0], 10);
  let minutes = parseInt(parts[1], 10);

  if (isNaN(hours) || isNaN(minutes)) return null;
  if (hours < 0 || hours > 24 || minutes < 0 || minutes > 59) return null;

  // If already in 24h format (hours > 12)
  if (hours > 12) {
    return hours * 60 + minutes;
  }

  // Convert standard 12-hour format
  if (hours === 12) {
    hours = period === 'AM' ? 0 : 12;
  } else {
    if (period === 'PM') {
      hours += 12;
    }
  }

  return hours * 60 + minutes;
}

/**
 * Convert 12-hour time ("HH:MM" + Period 'AM'|'PM') to 24-hour time string ("HH:MM").
 */
export function convert12To24(timeStr: string, period: Period): string {
  if (!timeStr) return '';
  const parts = timeStr.trim().split(':');
  if (parts.length < 2) return timeStr;
  let h = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  if (isNaN(h) || isNaN(m)) return timeStr;
  if (period === 'AM') {
    if (h === 12) h = 0;
  } else {
    if (h !== 12) h += 12;
  }
  return `${pad2(h)}:${pad2(m)}`;
}

/**
 * Convert 24-hour time ("HH:MM") to 12-hour time object { timeStr: "HH:MM", period: Period }.
 */
export function convert24To12(time24: string): { timeStr: string; period: Period } {
  if (!time24) return { timeStr: '', period: 'AM' };
  const parts = time24.trim().split(':');
  if (parts.length < 2) return { timeStr: time24, period: 'AM' };
  let h = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  if (isNaN(h) || isNaN(m)) return { timeStr: time24, period: 'AM' };
  const period: Period = (h >= 12 && h < 24) ? 'PM' : 'AM';
  let h12 = h % 12;
  if (h12 === 0) h12 = 12;
  return {
    timeStr: `${pad2(h12)}:${pad2(m)}`,
    period,
  };
}

/**
 * Formats a time entry for display according to the chosen time format ('12h' or '24h').
 */
export function formatTimeDisplay(timeStr: string, period: Period, timeFormat: '12h' | '24h' = '12h'): string {
  if (!timeStr) return '-';
  if (timeFormat === '24h') {
    return convert12To24(timeStr, period);
  }
  return `${timeStr} ${period}`;
}

/**
 * Calculates duration between start and end time.
 * If end time is earlier than start time, assumes overnight (end time is next day).
 * Returns duration formatted as "XX H YY M" and total minutes.
 */
export function calculateDuration(entry: TimeEntry): { formatted: string; minutes: number } {
  if (!entry.startTime || !entry.endTime) {
    return { formatted: '00 H 00 M', minutes: 0 };
  }

  const startMin = parseTimeToMinutes(entry.startTime, entry.startPeriod);
  const endMin = parseTimeToMinutes(entry.endTime, entry.endPeriod);

  if (startMin === null || endMin === null) {
    return { formatted: '00 H 00 M', minutes: 0 };
  }

  let diff = endMin - startMin;

  // Handle overnight / next day
  if (diff < 0) {
    diff += 24 * 60;
  }

  const hours = Math.floor(diff / 60);
  const minutes = diff % 60;

  return {
    formatted: `${pad2(hours)} H ${pad2(minutes)} M`,
    minutes: diff,
  };
}

/**
 * Formats a total duration in minutes into "XX H YY M"
 */
export function formatTotalMinutes(totalMinutes: number): string {
  if (isNaN(totalMinutes) || totalMinutes <= 0) {
    return '00 H 00 M';
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return `${pad2(hours)} H ${pad2(minutes)} M`;
}

/**
 * Formats signed OT minutes into "+XX H YY M" or "-XX H YY M" or "00 H 00 M"
 */
export function formatSignedOtMinutes(otMinutes: number): string {
  if (isNaN(otMinutes) || otMinutes === 0) {
    return '00 H 00 M';
  }
  const isNeg = otMinutes < 0;
  const absM = Math.abs(otMinutes);
  const hours = Math.floor(absM / 60);
  const mins = absM % 60;
  const sign = isNeg ? '-' : '+';
  return `${sign}${pad2(hours)} H ${pad2(mins)} M`;
}

/**
 * Calculates Overtime (OT) by subtracting standard duty minutes (default 8 Hours 30 Minutes = 510 mins).
 * If totalMinutes < standardMinutes, returns negative formatted "-XX H YY M".
 */
export function calculateOvertime(totalMinutes: number, standardMinutes = 510): { formatted: string; minutes: number } {
  if (totalMinutes <= 0) {
    return { formatted: '00 H 00 M', minutes: 0 };
  }
  const otMinutes = totalMinutes - standardMinutes;
  if (otMinutes === 0) {
    return { formatted: '00 H 00 M', minutes: 0 };
  }
  return {
    formatted: formatSignedOtMinutes(otMinutes),
    minutes: otMinutes,
  };
}

/**
 * Sums the durations of all 4 sections and calculates OT (deducting 8.30 hours).
 */
export function calculateTotalDuration(sections: [TimeEntry, TimeEntry, TimeEntry, TimeEntry] | TimeEntry[]): {
  durations: [string, string, string, string];
  totalFormatted: string;
  totalMinutes: number;
  otFormatted: string;
  otMinutes: number;
} {
  const sec1 = calculateDuration(sections[0] || { startTime: '', startPeriod: 'AM', endTime: '', endPeriod: 'PM' });
  const sec2 = calculateDuration(sections[1] || { startTime: '', startPeriod: 'PM', endTime: '', endPeriod: 'PM' });
  const sec3 = calculateDuration(sections[2] || { startTime: '', startPeriod: 'AM', endTime: '', endPeriod: 'PM' });
  const sec4 = calculateDuration(sections[3] || { startTime: '', startPeriod: 'PM', endTime: '', endPeriod: 'PM' });

  const totalMin = sec1.minutes + sec2.minutes + sec3.minutes + sec4.minutes;
  const ot = calculateOvertime(totalMin, 510); // Deduct 8 Hours 30 Minutes (510 minutes)

  return {
    durations: [sec1.formatted, sec2.formatted, sec3.formatted, sec4.formatted],
    totalFormatted: formatTotalMinutes(totalMin),
    totalMinutes: totalMin,
    otFormatted: ot.formatted,
    otMinutes: ot.minutes,
  };
}

/**
 * Validates a time input string (e.g. "09:00" or "9:30")
 */
export function formatTimeInput(input: string): string {
  // Replace non-numeric and non-colon characters
  const clean = input.replace(/[^\d:]/g, '');
  return clean;
}

export interface EarlyIncentiveResult {
  amount: number; // 150, -150, or 0
  formatted: string; // "+150", "-150", "0"
  reason: string;
  hasEntries: boolean;
}

export interface EarlyIncentiveRuleOptions {
  earlyStartCutoff?: string; // 24h "HH:MM", default "09:30"
  earlyEndCutoff?: string;   // 24h "HH:MM", default "18:30"
  earlyBonusAmount?: number; // default 150
  latePenaltyAmount?: number;// default 150
}

function parseCutoffToMinutes(hhmm: string | undefined, fallbackMinutes: number): number {
  if (!hhmm || typeof hhmm !== 'string') return fallbackMinutes;
  const parts = hhmm.trim().split(':');
  if (parts.length !== 2) return fallbackMinutes;
  const h = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  if (isNaN(h) || isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return fallbackMinutes;
  return h * 60 + m;
}

function formatMinutesAs12h(totalMins: number): string {
  const h24 = Math.floor(totalMins / 60) % 24;
  const mins = totalMins % 60;
  const period: Period = h24 >= 12 ? 'PM' : 'AM';
  let h12 = h24 % 12;
  if (h12 === 0) h12 = 12;
  return `${h12}:${pad2(mins)} ${period}`;
}

/**
 * Calculates Early Incentive using configurable rules (defaults: 9:30 AM, 6:30 PM, +150, -150).
 */
export function calculateEarlyIncentive(
  sections: TimeEntry[],
  dutyMinutes: number = 510,
  rules?: EarlyIncentiveRuleOptions
): EarlyIncentiveResult {
  const startCutoff = parseCutoffToMinutes(rules?.earlyStartCutoff, 570); // 9:30 AM
  const endCutoff = parseCutoffToMinutes(rules?.earlyEndCutoff, 1110);    // 6:30 PM
  const bonusAmt =
    typeof rules?.earlyBonusAmount === 'number' && !isNaN(rules.earlyBonusAmount) && rules.earlyBonusAmount >= 0
      ? Math.round(rules.earlyBonusAmount)
      : 150;
  const penaltyAmt =
    typeof rules?.latePenaltyAmount === 'number' && !isNaN(rules.latePenaltyAmount) && rules.latePenaltyAmount >= 0
      ? Math.round(rules.latePenaltyAmount)
      : 150;
  const startLabel = formatMinutesAs12h(startCutoff);
  const endLabel = formatMinutesAs12h(endCutoff);
  let firstStartMinutes: number | null = null;
  let latestEndMinutes: number | null = null;
  let hasEntries = false;

  for (const s of sections) {
    if (s.startTime) {
      hasEntries = true;
      const m = parseTimeToMinutes(s.startTime, s.startPeriod);
      if (m !== null && (firstStartMinutes === null || m < firstStartMinutes)) {
        firstStartMinutes = m;
      }
    }
    if (s.endTime) {
      hasEntries = true;
      const m = parseTimeToMinutes(s.endTime, s.endPeriod);
      if (m !== null && (latestEndMinutes === null || m > latestEndMinutes)) {
        latestEndMinutes = m;
      }
    }
  }

  if (!hasEntries || firstStartMinutes === null) {
    return {
      amount: 0,
      formatted: '0',
      reason: 'Enter shift start & end times',
      hasEntries: false,
    };
  }

  // Requirement: half day kku "Early Incentive" -150 varanum
  // Check if worked duration qualifies as a Half Day (< half duty threshold)
  const totals = calculateTotalDuration(sections);
  const halfDutyMinsThreshold = Math.floor(dutyMinutes / 2);
  const isHalfDay = totals.totalMinutes > 0 && totals.totalMinutes < halfDutyMinsThreshold;

  if (isHalfDay) {
    return {
      amount: -penaltyAmt,
      formatted: penaltyAmt > 0 ? `-${penaltyAmt}` : '0',
      reason: `Half Day shift (-${penaltyAmt})`,
      hasEntries: true,
    };
  }

  const isStartOnTime = firstStartMinutes <= startCutoff || firstStartMinutes === startCutoff + 720;
  const isStartAfterCutoff = !isStartOnTime;

  const isEndOnTime = latestEndMinutes !== null && latestEndMinutes >= endCutoff;
  const isEndBeforeCutoff = latestEndMinutes !== null && latestEndMinutes < endCutoff;

  // 1. On-time start & stayed until end cutoff -> +bonusAmt
  if (isStartOnTime && isEndOnTime) {
    return {
      amount: bonusAmt,
      formatted: bonusAmt > 0 ? `+${bonusAmt}` : '0',
      reason: `Reported by ${startLabel} & worked until ${endLabel} (+${bonusAmt})`,
      hasEntries: true,
    };
  }

  // 2. Late arrival & stayed until end cutoff -> -penaltyAmt
  if (isStartAfterCutoff && isEndOnTime) {
    return {
      amount: -penaltyAmt,
      formatted: penaltyAmt > 0 ? `-${penaltyAmt}` : '0',
      reason: `Late arrival after ${startLabel} (-${penaltyAmt})`,
      hasEntries: true,
    };
  }

  // 3. On-time start & left before end cutoff -> -penaltyAmt
  if (isStartOnTime && isEndBeforeCutoff) {
    return {
      amount: -penaltyAmt,
      formatted: penaltyAmt > 0 ? `-${penaltyAmt}` : '0',
      reason: `Shift ended before ${endLabel} (-${penaltyAmt})`,
      hasEntries: true,
    };
  }

  // 4. Late arrival & left before end cutoff -> -(penaltyAmt * 2)
  if (isStartAfterCutoff && isEndBeforeCutoff) {
    const doublePenalty = penaltyAmt * 2;
    return {
      amount: -doublePenalty,
      formatted: doublePenalty > 0 ? `-${doublePenalty}` : '0',
      reason: `Late arrival after ${startLabel} & left before ${endLabel} (-${doublePenalty})`,
      hasEntries: true,
    };
  }

  // Only start time entered so far:
  if (isStartOnTime && latestEndMinutes === null) {
    return {
      amount: bonusAmt,
      formatted: bonusAmt > 0 ? `+${bonusAmt}` : '0',
      reason: `Started by ${startLabel} (+${bonusAmt} pending end time)`,
      hasEntries: true,
    };
  }

  if (isStartAfterCutoff && latestEndMinutes === null) {
    return {
      amount: -penaltyAmt,
      formatted: penaltyAmt > 0 ? `-${penaltyAmt}` : '0',
      reason: `Started after ${startLabel} (-${penaltyAmt})`,
      hasEntries: true,
    };
  }

  return {
    amount: 0,
    formatted: '0',
    reason: 'Standard shift',
    hasEntries: true,
  };
}

/**
 * Calculates Bill Incentive: billCount * billRate (default 30)
 */
export function calculateBillIncentive(billCount: number, billRate: number = 30): number {
  if (isNaN(billCount) || billCount <= 0) return 0;
  const rate = isNaN(billRate) || billRate < 0 ? 30 : billRate;
  return Math.round(billCount * rate);
}

/**
 * Returns the earliest start time in minutes from midnight for a set of sessions.
 * Returns null if no valid start time is logged.
 */
export function getEarliestStartMinutes(sections: TimeEntry[]): number | null {
  let firstStartMinutes: number | null = null;
  for (const s of sections) {
    if (s.startTime) {
      const m = parseTimeToMinutes(s.startTime, s.startPeriod);
      if (m !== null && (firstStartMinutes === null || m < firstStartMinutes)) {
        firstStartMinutes = m;
      }
    }
  }
  return firstStartMinutes;
}

/**
 * Returns true if the arrival time is strictly after 9:40 AM (> 580 minutes from midnight).
 * 9:40 AM = 9 * 60 + 40 = 580 minutes.
 */
export function isLateArrivalAfter940(sections: TimeEntry[]): boolean {
  const startM = getEarliestStartMinutes(sections);
  if (startM === null) return false;
  // 9:40 AM = 580 mins. If morning arrival after 9:40 AM (and not 9:30 PM / 1290)
  return startM > 580 && startM < 1200;
}

/**
 * Returns the current time formatted in 12-hour "HH:MM" + Period ('AM' | 'PM').
 */
export function getCurrent12HourTime(now: Date = new Date()): { time: string; period: Period } {
  const hours24 = now.getHours();
  const minutes = now.getMinutes();
  const period: Period = hours24 >= 12 ? 'PM' : 'AM';
  let hours12 = hours24 % 12;
  if (hours12 === 0) hours12 = 12;
  return {
    time: `${pad2(hours12)}:${pad2(minutes)}`,
    period,
  };
}

/**
 * Returns the index (0..3) of the first session that has been punched in (startTime set)
 * but not yet punched out (endTime empty). Returns -1 if none is open.
 */
export function findActiveOpenSessionIndex(sections?: TimeEntry[]): number {
  if (!Array.isArray(sections)) return -1;
  for (let i = 0; i < Math.min(4, sections.length); i++) {
    const s = sections[i];
    if (s && typeof s.startTime === 'string' && s.startTime.trim() !== '' && (!s.endTime || s.endTime.trim() === '')) {
      return i;
    }
  }
  return -1;
}

/**
 * Returns the index (0..3) of the first completely empty session slot.
 * Returns -1 if all 4 sessions already have data.
 */
export function findNextEmptySessionIndex(sections?: TimeEntry[]): number {
  if (!Array.isArray(sections)) return 0;
  for (let i = 0; i < 4; i++) {
    const s = sections[i];
    if (!s || ((!s.startTime || s.startTime.trim() === '') && (!s.endTime || s.endTime.trim() === ''))) {
      return i;
    }
  }
  return -1;
}

/**
 * Computes elapsed minutes from a session's startTime + startPeriod up to `now`.
 */
export function calculateElapsedMinutesSince(
  startTime: string,
  startPeriod: Period,
  now: Date = new Date()
): number {
  const startMin = parseTimeToMinutes(startTime, startPeriod);
  if (startMin === null) return 0;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  let diff = nowMin - startMin;
  if (diff < 0) {
    // Handle overnight wrap within a shift window
    const wrapped = diff + 24 * 60;
    return wrapped <= 16 * 60 ? wrapped : 0;
  }
  return diff;
}

