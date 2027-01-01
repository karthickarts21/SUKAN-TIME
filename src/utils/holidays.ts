import { AllMonthsData, CompanyHoliday, MonthData } from '../types';
import { getDaysInMonth, getMonthIndex, getYearFromDate } from './dateUtils';

const COMPANY_HOLIDAYS_CACHE_KEY = 'SALARYBRO_COMPANY_HOLIDAYS';

export function loadCachedCompanyHolidays(): CompanyHoliday[] {
  try {
    const raw = localStorage.getItem(COMPANY_HOLIDAYS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (h): h is CompanyHoliday =>
          Boolean(h) &&
          typeof h.date === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(h.date) &&
          typeof h.name === 'string' &&
          h.name.trim().length > 0
      )
      .sort((a, b) => a.date.localeCompare(b.date));
  } catch {
    return [];
  }
}

export function saveCachedCompanyHolidays(holidays: CompanyHoliday[]): void {
  try {
    localStorage.setItem(COMPANY_HOLIDAYS_CACHE_KEY, JSON.stringify(holidays));
  } catch {
    // ignore storage quota errors
  }
}

export function formatHolidayDateKey(year: number, monthIndex0: number, day: number): string {
  const m = String(monthIndex0 + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

/**
 * Returns an in-memory copy of MonthData whose date year is aligned to targetYear
 * without mutating stored Firestore records. Prevents mismatched weekly-off/holiday
 * counts when comparing multiple staff members in the same month & year.
 */
export function withMonthYear(
  monthData: MonthData,
  monthName: string,
  targetYear: number
): MonthData {
  const mIdx = getMonthIndex(monthName);
  const mStr = String(mIdx + 1).padStart(2, '0');
  const maxDay = getDaysInMonth(monthName, targetYear);
  const existingDay = parseInt((monthData.date || '').split('-')[2] || '1', 10);
  const safeDay = !isNaN(existingDay) && existingDay >= 1 ? Math.min(existingDay, maxDay) : 1;
  const alignedDate = `${targetYear}-${mStr}-${String(safeDay).padStart(2, '0')}`;
  if (monthData.date === alignedDate) return monthData;
  return { ...monthData, date: alignedDate };
}

/**
 * Returns a day-number -> holiday name map for a given month and year.
 */
export function getHolidayNamesForMonth(
  holidays: CompanyHoliday[],
  monthName: string,
  year: number,
  syncedDays?: number[]
): Record<number, string> {
  const mIdx = getMonthIndex(monthName);
  const monthNumStr = String(mIdx + 1).padStart(2, '0');
  const exactPrefix = `${year}-${monthNumStr}-`;
  const result: Record<number, string> = {};

  // 1. Exact year + month match
  for (const h of holidays || []) {
    if (h?.date && h.date.startsWith(exactPrefix) && h.name?.trim()) {
      const day = parseInt(h.date.slice(8, 10), 10);
      if (day >= 1 && day <= 31) {
        result[day] = h.name.trim();
      }
    }
  }

  // 2. If caller passes syncedDays (from user's own Firestore manualHolidays),
  // match Admin holidays in the same calendar month when rawMonthData.date has a stale year.
  if (Array.isArray(syncedDays) && syncedDays.length > 0) {
    const syncedSet = new Set(syncedDays);
    for (const h of holidays || []) {
      if (!h?.date || !h.name?.trim()) continue;
      if (h.date.slice(5, 7) !== monthNumStr) continue;
      const day = parseInt(h.date.slice(8, 10), 10);
      if (syncedSet.has(day) && !result[day]) {
        result[day] = h.name.trim();
      }
    }
  }

  return result;
}

/**
 * Returns sorted holiday day numbers strictly from Admin-declared holidays for a given month/year.
 */
export function getHolidayDayNumbersForMonth(
  holidays: CompanyHoliday[],
  monthName: string,
  year: number,
  syncedDays?: number[]
): number[] {
  const map = getHolidayNamesForMonth(holidays, monthName, year, syncedDays);
  return Object.keys(map)
    .map((k) => parseInt(k, 10))
    .filter((n) => !isNaN(n))
    .sort((a, b) => a - b);
}

/**
 * Overlays global Admin-declared holidays onto a MonthData object without mutating raw stored data.
 * When strictGlobal is true (once Firestore /holidays has loaded), even an empty holidays array
 * strictly overrides any stale per-user manualHolidays so every user matches the DB identically.
 */
export function applyAdminHolidaysToMonthData(
  monthData: MonthData,
  monthName: string,
  year: number,
  holidays: CompanyHoliday[],
  options?: { strictGlobal?: boolean }
): MonthData {
  const strictGlobal = Boolean(options?.strictGlobal);

  // Before global list finishes loading, preserve any holidays already synced in the user's month doc
  if (!strictGlobal && (!holidays || holidays.length === 0)) {
    return monthData;
  }

  const adminDays = getHolidayDayNumbersForMonth(
    holidays || [],
    monthName,
    year,
    strictGlobal ? undefined : monthData.manualHolidays
  );
  const adminSet = new Set(adminDays);

  const filteredLeaves = Array.isArray(monthData.manualLeaves)
    ? monthData.manualLeaves.filter((d) => !adminSet.has(d))
    : [];
  const filteredHalfDays = Array.isArray(monthData.manualHalfDays)
    ? monthData.manualHalfDays.filter((d) => !adminSet.has(d))
    : [];

  let updatedDailyEntries = monthData.dailyEntries;
  if (monthData.dailyEntries) {
    let changed = false;
    const cloned = { ...monthData.dailyEntries };
    for (const d of adminDays) {
      const existingRec = cloned[d] || (cloned as Record<string, any>)[String(d)];
      if (existingRec && (!existingRec.isHoliday || existingRec.isLeave || existingRec.isHalfDay)) {
        cloned[d] = {
          ...existingRec,
          isHoliday: true,
          isLeave: false,
          isHalfDay: false,
        };
        changed = true;
      }
    }
    if (strictGlobal) {
      for (const [k, rec] of Object.entries(cloned)) {
        const dayNum = parseInt(k, 10);
        if (rec && rec.isHoliday && !adminSet.has(dayNum)) {
          cloned[dayNum] = {
            ...rec,
            isHoliday: false,
          };
          changed = true;
        }
      }
    }
    if (changed) {
      updatedDailyEntries = cloned;
    }
  }

  return {
    ...monthData,
    manualHolidays: adminDays,
    manualLeaves: filteredLeaves,
    manualHalfDays: filteredHalfDays,
    dailyEntries: updatedDailyEntries,
  };
}

/**
 * Applies global Admin-declared holidays across all months in an AllMonthsData map.
 */
export function applyAdminHolidaysToAllMonths(
  allMonths: AllMonthsData,
  holidays: CompanyHoliday[],
  fallbackYear?: number,
  options?: { strictGlobal?: boolean }
): AllMonthsData {
  const next: AllMonthsData = {};
  for (const [mName, mData] of Object.entries(allMonths || {})) {
    const yr = mData?.date ? getYearFromDate(mData.date) : fallbackYear || new Date().getFullYear();
    next[mName] = applyAdminHolidaysToMonthData(mData, mName, yr, holidays, options);
  }
  return next;
}
