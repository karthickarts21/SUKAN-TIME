import { DayRecord, MonthData, SalarySettings, MonthSalaryCalculation, WeeklyHoursSummary } from '../types';
import { getDaysInMonth, getMonthIndex, getYearFromDate, isPastOrToday } from './dateUtils';
import { calculateEarlyIncentive, calculateTotalDuration, formatSignedOtMinutes, formatTotalMinutes } from './timeCalculator';
import { loadAdvanceLoans, getAdvanceLoanPaid, getAdvanceLoanRemaining, MONTHS } from './storage';

export const SALARY_SETTINGS_KEY = 'BROTIME_SALARY_SETTINGS';

/**
 * Returns true once the local clock reaches 12:00 AM at the START of the month's last date
 * (e.g., Dec 31 00:00:00.000, Nov 30 00:00:00.000, Feb 28/29 00:00:00.000).
 * Ensures full salary calculates even if the user is on leave on the last day.
 */
export function isMonthEndMidnightPassed(
  year: number,
  monthIndex: number,
  now: Date = new Date()
): boolean {
  const lastDayOfMonth = new Date(year, monthIndex + 1, 0).getDate();
  const lastDayStartMidnight = new Date(year, monthIndex, lastDayOfMonth, 0, 0, 0, 0);
  return now.getTime() >= lastDayStartMidnight.getTime();
}

export const DEFAULT_SALARY_SETTINGS: SalarySettings = {
  basicSalary: 0,
  dailyDutyHours: '08:30',
  weeklyOff: 'Sunday',
  overtimeMultiplier: 1,
  defaultPf: 0,
  defaultEsi: 0,
  defaultAdvance: 0,
  defaultOtherDeduction: 0,
  bankTransferAmount: 0,
  bankTransferMode: 'basic',
  timeFormat: '12h',
  isDarkMode: false,
  billRate: 30,
  earlyStartCutoff: '09:30',
  earlyEndCutoff: '18:30',
  earlyBonusAmount: 150,
  latePenaltyAmount: 150,
  freeLeaveBonusDays: 2,
};

export function getBillRate(settings?: SalarySettings): number {
  const rate = settings?.billRate;
  return typeof rate === 'number' && !isNaN(rate) && rate >= 0 ? rate : 30;
}

export function getFreeLeaveBonusDays(settings?: SalarySettings): number {
  const days = settings?.freeLeaveBonusDays;
  return typeof days === 'number' && !isNaN(days) && days >= 0 ? Math.round(days) : 2;
}

export function getEarlyIncentiveOptions(settings?: SalarySettings) {
  return {
    earlyStartCutoff: settings?.earlyStartCutoff || '09:30',
    earlyEndCutoff: settings?.earlyEndCutoff || '18:30',
    earlyBonusAmount:
      typeof settings?.earlyBonusAmount === 'number' && !isNaN(settings.earlyBonusAmount) && settings.earlyBonusAmount >= 0
        ? settings.earlyBonusAmount
        : 150,
    latePenaltyAmount:
      typeof settings?.latePenaltyAmount === 'number' && !isNaN(settings.latePenaltyAmount) && settings.latePenaltyAmount >= 0
        ? settings.latePenaltyAmount
        : 150,
  };
}

/**
 * Loads salary settings from localStorage or returns defaults
 */
export function loadSalarySettings(): SalarySettings {
  try {
    const raw = localStorage.getItem(SALARY_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SALARY_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      basicSalary: typeof parsed.basicSalary === 'number' && !isNaN(parsed.basicSalary) && parsed.basicSalary >= 0
        ? parsed.basicSalary
        : 0,
      dailyDutyHours: typeof parsed.dailyDutyHours === 'string' && parsed.dailyDutyHours.trim()
        ? parsed.dailyDutyHours.trim()
        : '08:30',
      weeklyOff: typeof parsed.weeklyOff === 'string' && parsed.weeklyOff.trim()
        ? parsed.weeklyOff.trim()
        : 'Sunday',
      overtimeMultiplier: typeof parsed.overtimeMultiplier === 'number' && parsed.overtimeMultiplier > 0
        ? parsed.overtimeMultiplier
        : 1,
      defaultPf: typeof parsed.defaultPf === 'number' && !isNaN(parsed.defaultPf) && parsed.defaultPf >= 0
        ? parsed.defaultPf
        : 0,
      defaultEsi: typeof parsed.defaultEsi === 'number' && !isNaN(parsed.defaultEsi) && parsed.defaultEsi >= 0
        ? parsed.defaultEsi
        : 0,
      defaultAdvance: typeof parsed.defaultAdvance === 'number' && !isNaN(parsed.defaultAdvance) && parsed.defaultAdvance >= 0
        ? parsed.defaultAdvance
        : 0,
      defaultOtherDeduction: typeof parsed.defaultOtherDeduction === 'number' && !isNaN(parsed.defaultOtherDeduction) && parsed.defaultOtherDeduction >= 0
        ? parsed.defaultOtherDeduction
        : 0,
      bankTransferAmount: typeof parsed.bankTransferAmount === 'number' && !isNaN(parsed.bankTransferAmount) && parsed.bankTransferAmount >= 0
        ? parsed.bankTransferAmount
        : (typeof parsed.basicSalary === 'number' && parsed.basicSalary > 0 ? parsed.basicSalary : 0),
      bankTransferMode: parsed.bankTransferMode || 'basic',
      timeFormat: parsed.timeFormat === '24h' ? '24h' : '12h',
      isDarkMode: Boolean(parsed.isDarkMode),
      billRate: typeof parsed.billRate === 'number' && !isNaN(parsed.billRate) && parsed.billRate >= 0
        ? parsed.billRate
        : 30,
      earlyStartCutoff: typeof parsed.earlyStartCutoff === 'string' && /^\d{2}:\d{2}$/.test(parsed.earlyStartCutoff)
        ? parsed.earlyStartCutoff
        : '09:30',
      earlyEndCutoff: typeof parsed.earlyEndCutoff === 'string' && /^\d{2}:\d{2}$/.test(parsed.earlyEndCutoff)
        ? parsed.earlyEndCutoff
        : '18:30',
      earlyBonusAmount: typeof parsed.earlyBonusAmount === 'number' && !isNaN(parsed.earlyBonusAmount) && parsed.earlyBonusAmount >= 0
        ? parsed.earlyBonusAmount
        : 150,
      latePenaltyAmount: typeof parsed.latePenaltyAmount === 'number' && !isNaN(parsed.latePenaltyAmount) && parsed.latePenaltyAmount >= 0
        ? parsed.latePenaltyAmount
        : 150,
      freeLeaveBonusDays: typeof parsed.freeLeaveBonusDays === 'number' && !isNaN(parsed.freeLeaveBonusDays) && parsed.freeLeaveBonusDays >= 0
        ? Math.round(parsed.freeLeaveBonusDays)
        : 2,
    };
  } catch (err) {
    console.error('Failed to load salary settings', err);
    return { ...DEFAULT_SALARY_SETTINGS };
  }
}

/**
 * Saves salary settings to localStorage
 */
export function saveSalarySettings(settings: SalarySettings): void {
  try {
    localStorage.setItem(SALARY_SETTINGS_KEY, JSON.stringify(settings));
  } catch (err) {
    console.error('Failed to save salary settings', err);
  }
}

/**
 * Converts "HH:MM" (e.g. "08:30") to total minutes (e.g. 510)
 */
export function parseDutyHoursToMinutes(dutyHoursStr: string): number {
  if (!dutyHoursStr) return 510;
  const parts = dutyHoursStr.split(':');
  if (parts.length === 2) {
    const h = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    if (!isNaN(h) && !isNaN(m)) {
      return h * 60 + m;
    }
  }
  const num = parseFloat(dutyHoursStr);
  if (!isNaN(num)) {
    return Math.round(num * 60);
  }
  return 510; // default 8.5 hours
}

/**
 * Converts "HH:MM" (e.g. "08:30") to decimal hours (e.g. 8.5)
 */
export function parseDutyHoursToDecimal(dutyHoursStr: string): number {
  const mins = parseDutyHoursToMinutes(dutyHoursStr);
  return Number((mins / 60).toFixed(2));
}

/**
 * Day name to day-of-week index (0 = Sunday, 1 = Monday, ..., 6 = Saturday)
 */
export function getDayOfWeekIndex(dayName: string): number {
  const map: Record<string, number> = {
    sunday: 0,
    sun: 0,
    monday: 1,
    mon: 1,
    tuesday: 2,
    tue: 2,
    wednesday: 3,
    wed: 3,
    thursday: 4,
    thu: 4,
    friday: 5,
    fri: 5,
    saturday: 6,
    sat: 6,
  };
  const key = dayName.toLowerCase().trim();
  return map[key] !== undefined ? map[key] : 0; // default Sunday (0)
}

/**
 * Counts how many weekly off days exist in the given month and year
 */
export function countWeeklyOffDaysInMonth(
  monthName: string,
  year: number,
  weeklyOffDayName: string = 'Sunday'
): number {
  const totalDays = getDaysInMonth(monthName, year);
  const mIdx = getMonthIndex(monthName);
  const targetDayIdx = getDayOfWeekIndex(weeklyOffDayName);

  let count = 0;
  for (let d = 1; d <= totalDays; d++) {
    const dt = new Date(year, mIdx, d);
    if (dt.getDay() === targetDayIdx) {
      count++;
    }
  }
  return count;
}

/**
 * Calculates complete HR salary breakdown for a given month
 */
export function calculateMonthlySalary(
  monthName: string,
  monthObj: MonthData,
  settings: SalarySettings,
  explicitYear?: number
): MonthSalaryCalculation {
  const year =
    typeof explicitYear === 'number' && !isNaN(explicitYear)
      ? explicitYear
      : getYearFromDate(monthObj.date);
  const totalDays = getDaysInMonth(monthName, year);
  const weeklyOffDay = settings.weeklyOff || 'Sunday';
  const weeklyOffCount = countWeeklyOffDaysInMonth(monthName, year, weeklyOffDay);

  const mIdx = getMonthIndex(monthName);
  const targetDayIdx = getDayOfWeekIndex(weeklyOffDay);

  // Manual Holidays: exclude from working days if not already falling on a weekly off day
  const manualHolidaysList = Array.isArray(monthObj.manualHolidays) ? monthObj.manualHolidays : [];
  const manualHolidaySet = new Set(manualHolidaysList);

  // Manual Unpaid Leaves marked explicitly by user
  const manualLeavesList = Array.isArray(monthObj.manualLeaves) ? monthObj.manualLeaves : [];
  const manualLeaveSet = new Set(manualLeavesList);

  // Manual Half Days marked explicitly by user
  const manualHalfDaysList = Array.isArray(monthObj.manualHalfDays) ? monthObj.manualHalfDays : [];
  const manualHalfDaySet = new Set(manualHalfDaysList);

  let nonOffManualHolidays = 0;
  for (const d of manualHolidaysList) {
    if (d >= 1 && d <= totalDays) {
      const dt = new Date(year, mIdx, d);
      if (dt.getDay() !== targetDayIdx) {
        nonOffManualHolidays++;
      }
    }
  }

  const workingDays = Math.max(1, totalDays - weeklyOffCount - nonOffManualHolidays);

  const basicSalary = typeof settings.basicSalary === 'number' && settings.basicSalary > 0 ? settings.basicSalary : 0;
  const perDaySalary = workingDays > 0 ? Number((basicSalary / workingDays).toFixed(2)) : 0;
  const dutyMins = parseDutyHoursToMinutes(settings.dailyDutyHours || '08:30');
  const dailyDutyHoursDecimal = Number((dutyMins / 60).toFixed(2));
  const autoPerHourRate = dailyDutyHoursDecimal > 0 ? Number((perDaySalary / dailyDutyHoursDecimal).toFixed(2)) : 0;
  const manualOtRate = monthObj.salaryData?.otHourlyRateManual;
  const isOtRateManual = typeof manualOtRate === 'number' && !isNaN(manualOtRate) && manualOtRate >= 0;
  const perHourRate = isOtRateManual ? Number(manualOtRate.toFixed(2)) : autoPerHourRate;

  const dailyEntries = monthObj.dailyEntries || {};
  const curDayNumber = parseInt(monthObj.date?.split('-')[2] || '0', 10);

  // Combine saved daily entries and current active session if active session has any times
  const activeEntriesMap: Record<number, DayRecord> = { ...dailyEntries };
  if (curDayNumber >= 1 && curDayNumber <= totalDays && !activeEntriesMap[curDayNumber] && monthObj.sections) {
    const hasActiveTimes = monthObj.sections.some(s => s.startTime && s.endTime);
    if (hasActiveTimes) {
      const activeCalc = calculateTotalDuration(monthObj.sections);
      activeEntriesMap[curDayNumber] = {
        date: `${monthName} Date ${curDayNumber}`,
        dayNumber: curDayNumber,
        sections: monthObj.sections,
        durations: activeCalc.durations,
        totalDuration: activeCalc.totalFormatted,
        otDuration: activeCalc.otFormatted,
        savedAt: '',
      };
    }
  }

  const entriesList = Object.values(activeEntriesMap) as DayRecord[];
  const loggedDaysCount = entriesList.length;

  let totalWorkedMinutes = 0;
  let totalOtMinutes = 0;
  let totalShortageMinutes = 0;
  let presentDays = 0;
  let holidayWorkedDays = 0;
  let halfDaysCount = 0;
  let autoEarlyIncentive = 0;

  const halfDutyMinsThreshold = Math.floor(dutyMins / 2); // e.g. 255 mins (4h 15m) for 8.5h duty

  for (const entry of entriesList) {
    const totals = calculateTotalDuration(entry.sections);

    // Check if this day is a weekly off day or a manual holiday
    const dt = new Date(year, mIdx, entry.dayNumber);
    const isOffDay = dt.getDay() === targetDayIdx || manualHolidaySet.has(entry.dayNumber);

    // Requirement:
    // "Holiday or Sunday kku 'Early Incentive & OT Incentive' kidaiyathu, Ethavathu any Start & End Time irunthaley 1 day salary (Leave + Holiday Incentive) add aaganum"
    if (isOffDay) {
      const hasAnyTime = entry.sections.some(
        s => typeof s.startTime === 'string' && s.startTime.trim() !== '' && typeof s.endTime === 'string' && s.endTime.trim() !== ''
      );
      if (hasAnyTime || totals.totalMinutes > 0) {
        holidayWorkedDays++;
        // NOTE: Worked hours on Sunday/Holiday are kept as reference and grant 1 day holiday salary, but are NOT added to total worked hours!
      }
    } else {
      totalWorkedMinutes += totals.totalMinutes;

      const isManualHalf = manualHalfDaySet.has(entry.dayNumber) || !!entry.isHalfDay;
      const isHalfDay = isManualHalf || (totals.totalMinutes > 0 && totals.totalMinutes <= halfDutyMinsThreshold);

      // Requirement:
      // "Half kkum 4.15 hr ah half day ah eduthutu 4.15 hr kku mela irukka time ah OT la add pannanum, Yenna Half kku deduction irukku laa"
      // If Half Day: base duty for half day is 4h 15m (255 mins / halfDutyMinsThreshold).
      // Any worked time ABOVE 4h 15m is added to OT!
      // Any worked time BELOW 4h 15m is added to shortage!
      // (And Half Day has its half-day salary deduction).
      // If Regular Day:
      // - If totalMinutes >= dutyMins (8h 30m): OT is (totalMinutes - dutyMins)
      // - If totalMinutes < dutyMins: shortage is (dutyMins - totalMinutes) which offsets OT at month end
      if (isHalfDay) {
        if (totals.totalMinutes > halfDutyMinsThreshold) {
          totalOtMinutes += (totals.totalMinutes - halfDutyMinsThreshold);
        } else if (totals.totalMinutes > 0 && totals.totalMinutes < halfDutyMinsThreshold) {
          totalShortageMinutes += (halfDutyMinsThreshold - totals.totalMinutes);
        }
      } else {
        if (totals.totalMinutes >= dutyMins) {
          totalOtMinutes += (totals.totalMinutes - dutyMins);
        } else if (totals.totalMinutes > 0) {
          totalShortageMinutes += (dutyMins - totals.totalMinutes);
        }
      }

      // Sum automated early arrival / late departure incentive from daily records on regular working days only
      const earlyRules = getEarlyIncentiveOptions(settings);
      if (isHalfDay) {
        autoEarlyIncentive += -earlyRules.latePenaltyAmount;
      } else {
        const computedEarly = calculateEarlyIncentive(entry.sections, dutyMins, earlyRules);
        if (computedEarly.hasEntries) {
          autoEarlyIncentive += computedEarly.amount;
        } else if (entry.earlyIncentive !== undefined) {
          autoEarlyIncentive += entry.earlyIncentive;
        }
      }

      if (totals.totalMinutes > 0 || isManualHalf) {
        if (isHalfDay) {
          presentDays += 0.5;
          halfDaysCount++;
        } else {
          presentDays += 1;
        }
      }
    }
  }

  // Requirement:
  // "TIme ethumey enter pannatha month la 'EARNINGS' & LEAVE + HOLIDAY INCENTIVE, DEDUCTIONS' calculate aaga kudathu, ellamey 0 nnu kattanum"
  // If no time has been entered in this month at all (all days empty / 0 minutes worked):
  const hasAnyTimeInMonth = totalWorkedMinutes > 0 || holidayWorkedDays > 0;
  if (!hasAnyTimeInMonth) {
    return {
      monthName,
      year,
      totalDays,
      weeklyOffCount,
      workingDays,
      presentDays: 0,
      actualWorkingDays: 0,
      leaveDays: 0,
      halfDaysCount: 0,
      holidayWorkedDays: 0,
      holidayWorkedSalary: 0,
      basicSalary: 0,
      perDaySalary,
      dailyDutyHoursDecimal,
      perHourRate,
      autoPerHourRate,
      isOtRateManual,
      loggedDaysCount: 0,
      totalWorkedMinutes: 0,
      totalWorkedFormatted: '00 H 00 M',
      totalOtMinutes: 0,
      totalOtFormatted: '00 H 00 M',
      totalShortageMinutes: 0,
      totalShortageFormatted: '00 H 00 M',
      netPayableOtMinutes: 0,
      netPayableOtFormatted: '00 H 00 M',

      // Earnings
      earnedBasicSalary: 0,
      earlyIncentive: 0,
      autoEarlyIncentive: 0,
      isEarlyIncentiveAuto: true,
      billCount: 0,
      billIncentive: 0,
      autoBillIncentive: 0,
      autoBillCount: 0,
      isBillIncentiveAuto: false,
      leaveIncentive: 0,
      holidayIncentive: 0,
      leaveHolidayIncentive: 0,
      leaveBonusDays: 0,
      deductedLeaveDays: 0,
      totalLeaveHolidayDays: 0,
      isLeaveIncentiveEligible: false,
      otIncentive: 0,
      totalEarnings: 0,

      // Deductions
      pf: 0,
      isPfDefault: true,
      defaultPf: 0,
      esi: 0,
      isEsiDefault: true,
      defaultEsi: 0,
      advance: 0,
      isAdvanceDefault: true,
      defaultAdvance: 0,
      halfDayDeduction: 0,
      otherDeduction: 0,
      isOtherDeductionDefault: true,
      defaultOtherDeduction: 0,
      totalDeductions: 0,
      hasLastDayEndTime: false,
      isMonthCompleted: false,
      appliedDeductions: 0,

      // Final Net & Split
      netSalary: 0,
      bankTransferAmount: 0,
      cashInHandAmount: 0,
    };
  }

  // Check if the month's last date (e.g. 31 for Oct, 30 for Nov) has an End Time entered/logged
  const lastDayNumber = totalDays;
  const lastDayRecord = dailyEntries[lastDayNumber] || dailyEntries[String(lastDayNumber)];
  
  const activeSections = curDayNumber === lastDayNumber ? monthObj.sections : undefined;

  const hasLastDayEndTime = Boolean(
    (lastDayRecord?.sections && lastDayRecord.sections.some(s => typeof s.endTime === 'string' && s.endTime.trim() !== '')) ||
    (activeSections && activeSections.some(s => typeof s.endTime === 'string' && s.endTime.trim() !== ''))
  );

  const now = new Date();
  const currentRealYear = now.getFullYear();
  const currentRealMonthIdx = now.getMonth();
  const currentRealDay = now.getDate();

  const isPastMonth = isMonthEndMidnightPassed(year, mIdx, now);
  const isCurrentMonth = year === currentRealYear && mIdx === currentRealMonthIdx;
  // Full salary completes automatically at 12:00 AM after the month's last day (or earlier if last day end time is logged)
  const isMonthCompleted = isPastMonth || hasLastDayEndTime;

  // Maximum day number among all logged days in this month
  const loggedDayNumbers = Object.keys(activeEntriesMap)
    .map(k => parseInt(k, 10))
    .filter(n => !isNaN(n) && n >= 1 && n <= totalDays);
  const maxLoggedDayNumber = loggedDayNumbers.length > 0 ? Math.max(...loggedDayNumbers) : 0;

  // Evaluation upper bound for counting unentered working days:
  // - If month completed (12:00 AM after last day OR last day has end time): all days 1..totalDays are evaluated!
  // - If current month: evaluate up to today
  let evalUpperDay = 0;
  if (loggedDaysCount > 0 || manualLeavesList.length > 0) {
    if (isMonthCompleted) {
      evalUpperDay = totalDays;
    } else if (isCurrentMonth) {
      evalUpperDay = Math.min(totalDays, currentRealDay);
    } else {
      evalUpperDay = 0;
    }
  }

  // Count unentered regular working days as Leave:
  // Requirement: "time Enter pannama iruntha Leave ah edukko (Ex. September month la 2 24 & 30 days) (1 day na 1 day kanakku eduththukko)"
  let unenteredWorkingDaysCount = 0;
  if (evalUpperDay > 0) {
    for (let d = 1; d <= evalUpperDay; d++) {
      const dt = new Date(year, mIdx, d);
      const isSun = dt.getDay() === targetDayIdx;
      const isHol = manualHolidaySet.has(d);
      // Sundays and Holidays are official off-days (NEVER counted as Leave)
      if (!isSun && !isHol) {
        const entry = activeEntriesMap[d];
        const hasTime = Boolean(
          entry &&
          entry.sections &&
          entry.sections.some(
            s => typeof s.startTime === 'string' && s.startTime.trim() !== '' && typeof s.endTime === 'string' && s.endTime.trim() !== ''
          )
        );
        const totals = entry ? calculateTotalDuration(entry.sections) : { totalMinutes: 0 };
        const isWorked = Boolean(hasTime || totals.totalMinutes > 0);
        if (!isWorked) {
          unenteredWorkingDaysCount++;
        }
      }
    }
  }

  // Count unworked manual unpaid leaves (excluding Sundays and marked Holidays, and excluding future days)
  let manualUnpaidLeavesCount = 0;
  for (const d of manualLeavesList) {
    if (d >= 1 && d <= totalDays) {
      const dt = new Date(year, mIdx, d);
      const isOff = dt.getDay() === targetDayIdx || manualHolidaySet.has(d);
      const isPastOrCurr = isPastOrToday(d, MONTHS[mIdx] || '', year);
      if (!isOff && isPastOrCurr) {
        manualUnpaidLeavesCount++;
      }
    }
  }

  // Business Rule:
  // - Sundays and Marked Holidays are official off-days (NEVER counted as Leave)
  // - Unentered regular working days count as Leave: 1 unentered working day = 1 day leave ("1 day na 1 day kanakku")
  // - Combined with any explicitly marked manual leaves
  const leaveDays = Math.max(manualUnpaidLeavesCount, unenteredWorkingDaysCount);

  // Business Rule: Separate Leave Incentive & Holiday Incentive in EARNINGS
  // Requirement:
  // - Leave Incentive calculates ONLY at the end of the month (isMonthCompleted)
  // - Holiday Incentive (Sunday / Marked Holiday worked) calculates IMMEDIATELY as soon as time is updated
  // - Leave bonus scales down from configurable freeLeaveBonusDays (default 2: 0->2, 1->1, >=2->0)
  const freeBonusDays = getFreeLeaveBonusDays(settings);
  const rawLeaveBonusDays = Math.max(0, freeBonusDays - leaveDays);
  const leaveBonusDays = isMonthCompleted ? rawLeaveBonusDays : 0;
  const leaveIncentive = isMonthCompleted
    ? Number((leaveBonusDays * perDaySalary).toFixed(2))
    : 0;

  // Holiday Incentive: Immediate calculation (+1 day salary per worked Sunday or Marked Holiday)
  const holidayWorkedSalary = Number((holidayWorkedDays * perDaySalary).toFixed(2));
  const holidayIncentive = holidayWorkedSalary;

  const totalLeaveHolidayDays = leaveBonusDays + holidayWorkedDays;
  const leaveHolidayIncentive = Number((leaveIncentive + holidayWorkedSalary).toFixed(2));
  const isLeaveIncentiveEligible = isMonthCompleted && rawLeaveBonusDays > 0;

  // Early Incentive
  const isEarlyIncentiveManual = monthObj.salaryData?.earlyIncentiveManual !== undefined;
  const earlyIncentive = isEarlyIncentiveManual
    ? monthObj.salaryData!.earlyIncentiveManual!
    : autoEarlyIncentive;

  // Requirement: Bill Incentive: NUMBER x configured billRate (default 30) = TOTAL
  const billRate = getBillRate(settings);
  const billCount =
    typeof monthObj.salaryData?.billCount === 'number'
      ? monthObj.salaryData.billCount
      : typeof monthObj.billCount === 'number'
      ? monthObj.billCount
      : typeof monthObj.salaryData?.billIncentiveManual === 'number' && billRate > 0
      ? Math.round(monthObj.salaryData.billIncentiveManual / billRate)
      : 0;

  const billIncentive = billCount * billRate;
  const autoBillCount = billCount;
  const autoBillIncentive = billIncentive;

  const multiplier = settings.overtimeMultiplier && settings.overtimeMultiplier > 0 ? settings.overtimeMultiplier : 1;
  
  // Requirement:
  // "8.30 hr kku work panrathukku 1hr 5m balance kammiya irukkum laa, antha naalukkaana balance time ah monthoda lost la ot la erunthu eduthutu full time ah salary mattum calculation aagum, time ethum change aaga kudathu"
  // Offset any shortage of standard duty time against total OT minutes for payable OT incentive:
  const netPayableOtMinutes = Math.max(0, totalOtMinutes - totalShortageMinutes);
  const otHoursDecimal = netPayableOtMinutes / 60;
  const otIncentive = isOtRateManual
    ? Number((otHoursDecimal * perHourRate).toFixed(2))
    : Number((otHoursDecimal * perHourRate * multiplier).toFixed(2));

  // Earned Basic Salary (Fixed Monthly Basic Salary)
  // Requirement:
  // "EARNINGS" Basic salary "daily Complete" aana Earnings kattanum, Full month leave, sunday, HOliday Poga Complete aana 2 days Leave naalum, Basic Salary la "Settings La Basic salary" thaa kattanum
  const progressiveEarned = Number((presentDays * perDaySalary).toFixed(2));
  const earnedRegularSalary = isMonthCompleted
    ? basicSalary
    : Math.min(basicSalary, progressiveEarned);
  const earnedBasicSalary = Number(earnedRegularSalary.toFixed(2));

  // Total Earnings
  const totalEarnings = Number(
    (earnedBasicSalary + earlyIncentive + billIncentive + leaveIncentive + holidayWorkedSalary + otIncentive).toFixed(2)
  );

  // Requirement: "DEDUCTIONS" la PF, ESI settings la mattum thaa edit panra mari venum
  // PF & ESI are configured strictly in Settings!
  const defaultPf = settings.defaultPf ?? 0;
  const defaultEsi = settings.defaultEsi ?? 0;
  const pf = defaultPf;
  const esi = defaultEsi;
  const isPfDefault = true;
  const isEsiDefault = true;

  const activeLoans = loadAdvanceLoans();
  let trackerSuggestedAdvance = 0;
  for (const item of activeLoans) {
    if (item.type === 'advance') {
      const remaining = getAdvanceLoanRemaining(item);
      if (remaining > 0) {
        const planned = item.monthlyEmi && item.monthlyEmi > 0 ? Math.min(item.monthlyEmi, remaining) : remaining;
        trackerSuggestedAdvance += planned;
      }
    }
  }

  const defaultAdvance = trackerSuggestedAdvance > 0 ? trackerSuggestedAdvance : (settings.defaultAdvance ?? 0);

  // Requirement:
  // "Day Selector la 'unpaid Leave' Add pannirunthalum 'DEDUCTIONS' la irukka 'Leave Incentive' la 3 days & Etc.... athukku mela 'Leave' nna (2 days Bonus) kalichi thaa 'DEDUCTIONS' la 'Leave Incentive' 1 day, Etc Salary - aaganum"
  // 2 days free bonus leave allowance subtracted from total leave days:
  // Leave 0 => 0 deducted (2 days bonus in EARNINGS)
  // Leave 1 => 0 deducted (1 day bonus in EARNINGS)
  // Leave 2 => 0 deducted (0 bonus in EARNINGS)
  // Leave 3 => (3 - 2) = 1 day salary deducted
  // Leave 4 => (4 - 2) = 2 days salary deducted
  const deductedLeaveDays = Math.max(0, leaveDays - 2);
  const autoLeaveDeduction = Number((deductedLeaveDays * perDaySalary).toFixed(2));
  const defaultOtherDeduction = autoLeaveDeduction;

  const isAdvanceDefault = monthObj.salaryData?.advance === undefined;
  const advance = !isAdvanceDefault ? monthObj.salaryData!.advance! : defaultAdvance;

  const isOtherDeductionDefault = monthObj.salaryData?.otherDeduction === undefined;
  const otherDeduction = !isOtherDeductionDefault ? monthObj.salaryData!.otherDeduction! : defaultOtherDeduction;

  const halfDayDeduction = Number((halfDaysCount * (perDaySalary / 2)).toFixed(2));

  const totalDeductions = Number(
    (pf + esi + advance + halfDayDeduction + otherDeduction).toFixed(2)
  );

  // Requirement:
  // Deductions are applied when the month is completed or in past months!
  const appliedDeductions = isMonthCompleted ? totalDeductions : 0;

  // Net Salary
  const netSalary = Number(Math.max(0, totalEarnings - appliedDeductions).toFixed(2));

  // Bank Transfer & Cash in Hand Split:
  // Requirement:
  // "Earning la Kammiya Irunthalum, Bank Transfer la Setting la enna irukko athu apdi ye varanum, Yenna Earning ah vida Salary athikamanal, Cash in Hand la (-) la amound varanum"
  let bankTransfer = 0;
  let cashInHand = 0;

  if (isMonthCompleted) {
    // Priority: Whatever user configured in Settings for Bank Transfer comes directly
    if (typeof settings.bankTransferAmount === 'number' && settings.bankTransferAmount > 0) {
      bankTransfer = settings.bankTransferAmount;
    } else if (typeof settings.basicSalary === 'number' && settings.basicSalary > 0) {
      bankTransfer = settings.basicSalary;
    } else if (monthObj.salaryData?.bankTransferAmount !== undefined) {
      bankTransfer = monthObj.salaryData.bankTransferAmount;
    } else {
      bankTransfer = basicSalary;
    }

    // Cash in Hand: Net Salary (Total Earnings minus Deductions) minus Bank Transfer.
    // If Net Salary after deductions is less than Bank Transfer, it displays as negative (-) amount!
    cashInHand = netSalary - bankTransfer;
  } else {
    // Before month's last date end time, both Bank Transfer and Cash in Hand remain 0 / Pending
    bankTransfer = 0;
    cashInHand = 0;
  }

  const bankTransferAmount = Number(bankTransfer.toFixed(2));
  const cashInHandAmount = Number(cashInHand.toFixed(2));

  return {
    monthName,
    year,
    totalDays,
    weeklyOffCount,
    workingDays,
    presentDays,
    actualWorkingDays: presentDays,
    leaveDays,
    halfDaysCount,
    holidayWorkedDays,
    holidayWorkedSalary,
    basicSalary,
    perDaySalary,
    dailyDutyHoursDecimal,
    perHourRate,
    autoPerHourRate,
    isOtRateManual,
    loggedDaysCount,
    totalWorkedMinutes,
    totalWorkedFormatted: formatTotalMinutes(totalWorkedMinutes),
    totalOtMinutes,
    totalOtFormatted: formatTotalMinutes(totalOtMinutes),
    totalShortageMinutes,
    totalShortageFormatted: formatTotalMinutes(totalShortageMinutes),
    netPayableOtMinutes,
    netPayableOtFormatted: formatTotalMinutes(netPayableOtMinutes),

    // Earnings
    earnedBasicSalary,
    earlyIncentive,
    autoEarlyIncentive,
    isEarlyIncentiveAuto: !isEarlyIncentiveManual,
    billCount,
    billIncentive,
    autoBillIncentive,
    autoBillCount,
    isBillIncentiveAuto: false,
    leaveIncentive,
    holidayIncentive,
    leaveHolidayIncentive,
    leaveBonusDays,
    deductedLeaveDays,
    totalLeaveHolidayDays,
    isLeaveIncentiveEligible,
    otIncentive,
    totalEarnings,

    // Deductions
    pf,
    isPfDefault,
    defaultPf,
    esi,
    isEsiDefault,
    defaultEsi,
    advance,
    isAdvanceDefault,
    defaultAdvance,
    halfDayDeduction,
    otherDeduction,
    isOtherDeductionDefault,
    defaultOtherDeduction,
    totalDeductions,
    hasLastDayEndTime,
    isMonthCompleted,
    appliedDeductions,

    // Final Net & Split
    netSalary,
    bankTransferAmount,
    cashInHandAmount,
  };
}

/**
 * Calculates weekly working hours breakdown (Sun–Sat calendar weeks) for a given month.
 * Mirrors calculateMonthlySalary rules: excludes Sunday & manual Holiday worked hours from
 * regular totals (tracking them separately as reference) so weekly sums reconcile exactly
 * with the monthly Total Working Time.
 */
export function calculateWeeklyWorkingHours(
  monthName: string,
  monthObj: MonthData,
  settings: SalarySettings
): WeeklyHoursSummary[] {
  const year = getYearFromDate(monthObj.date);
  const totalDays = getDaysInMonth(monthName, year);
  const mIdx = getMonthIndex(monthName);
  const weeklyOffDay = settings.weeklyOff || 'Sunday';
  const targetDayIdx = getDayOfWeekIndex(weeklyOffDay);

  const manualHolidaySet = new Set(Array.isArray(monthObj.manualHolidays) ? monthObj.manualHolidays : []);
  const manualHalfDaySet = new Set(Array.isArray(monthObj.manualHalfDays) ? monthObj.manualHalfDays : []);

  const dutyMins = parseDutyHoursToMinutes(settings.dailyDutyHours || '08:30');
  const halfDutyMinsThreshold = Math.floor(dutyMins / 2);

  // Build active entries map matching calculateMonthlySalary
  const dailyEntries = monthObj.dailyEntries || {};
  const activeEntriesMap: Record<number, DayRecord> = {};
  Object.entries(dailyEntries).forEach(([k, val]) => {
    const dayNum = parseInt(k, 10);
    if (!isNaN(dayNum) && val) {
      activeEntriesMap[dayNum] = val;
    }
  });

  const curDayNumber = parseInt(monthObj.date?.split('-')[2] || '0', 10);
  if (curDayNumber >= 1 && curDayNumber <= totalDays && !activeEntriesMap[curDayNumber] && monthObj.sections) {
    const hasActiveTimes = monthObj.sections.some(s => s.startTime && s.endTime);
    if (hasActiveTimes) {
      const activeCalc = calculateTotalDuration(monthObj.sections);
      activeEntriesMap[curDayNumber] = {
        date: `${monthName} Date ${curDayNumber}`,
        dayNumber: curDayNumber,
        sections: monthObj.sections,
        durations: activeCalc.durations,
        totalDuration: activeCalc.totalFormatted,
        otDuration: activeCalc.otFormatted,
        savedAt: '',
      };
    }
  }

  const now = new Date();
  const isCurrentRealMonth = year === now.getFullYear() && mIdx === now.getMonth();
  const currentRealDay = now.getDate();

  const shortMonth = monthName.charAt(0).toUpperCase() + monthName.slice(1, 3).toLowerCase();

  // Partition 1..totalDays into Sun–Sat calendar weeks
  const weekRanges: Array<{ startDay: number; endDay: number }> = [];
  let currentStart = 1;
  for (let d = 1; d <= totalDays; d++) {
    const dayOfWeek = new Date(year, mIdx, d).getDay();
    if (dayOfWeek === 6 || d === totalDays) {
      weekRanges.push({ startDay: currentStart, endDay: d });
      currentStart = d + 1;
    }
  }

  return weekRanges.map((range, idx) => {
    let scheduledWorkingDays = 0;
    let scheduledMinutes = 0;
    let workedDays = 0;
    let halfDaysCount = 0;
    let workedMinutes = 0;
    let otMinutes = 0;
    let shortageMinutes = 0;
    let offDayWorkedMinutes = 0;
    let offDayWorkedCount = 0;

    for (let d = range.startDay; d <= range.endDay; d++) {
      const dt = new Date(year, mIdx, d);
      const isOffDay = dt.getDay() === targetDayIdx || manualHolidaySet.has(d);

      if (!isOffDay) {
        scheduledWorkingDays++;
        scheduledMinutes += dutyMins;
      }

      const entry = activeEntriesMap[d];
      if (!entry) continue;

      const totals = calculateTotalDuration(entry.sections);

      if (isOffDay) {
        const hasAnyTime = entry.sections.some(
          s => typeof s.startTime === 'string' && s.startTime.trim() !== '' && typeof s.endTime === 'string' && s.endTime.trim() !== ''
        );
        if (hasAnyTime || totals.totalMinutes > 0) {
          offDayWorkedCount++;
          offDayWorkedMinutes += totals.totalMinutes;
        }
      } else {
        workedMinutes += totals.totalMinutes;

        const isManualHalf = manualHalfDaySet.has(d) || !!entry.isHalfDay;
        const isHalfDay = isManualHalf || (totals.totalMinutes > 0 && totals.totalMinutes <= halfDutyMinsThreshold);

        if (isHalfDay) {
          if (totals.totalMinutes > halfDutyMinsThreshold) {
            otMinutes += (totals.totalMinutes - halfDutyMinsThreshold);
          } else if (totals.totalMinutes > 0 && totals.totalMinutes < halfDutyMinsThreshold) {
            shortageMinutes += (halfDutyMinsThreshold - totals.totalMinutes);
          }
        } else {
          if (totals.totalMinutes >= dutyMins) {
            otMinutes += (totals.totalMinutes - dutyMins);
          } else if (totals.totalMinutes > 0) {
            shortageMinutes += (dutyMins - totals.totalMinutes);
          }
        }

        if (totals.totalMinutes > 0 || isManualHalf) {
          if (isHalfDay) {
            workedDays += 0.5;
            halfDaysCount++;
          } else {
            workedDays += 1;
          }
        }
      }
    }

    const netOtMinutes = otMinutes - shortageMinutes;

    return {
      weekNumber: idx + 1,
      startDay: range.startDay,
      endDay: range.endDay,
      dateRangeLabel:
        range.startDay === range.endDay
          ? `${shortMonth} ${range.startDay}`
          : `${shortMonth} ${range.startDay}–${range.endDay}`,
      scheduledWorkingDays,
      scheduledMinutes,
      workedDays,
      halfDaysCount,
      workedMinutes,
      workedFormatted: formatTotalMinutes(workedMinutes),
      otMinutes,
      shortageMinutes,
      netOtMinutes,
      netOtFormatted: formatSignedOtMinutes(netOtMinutes),
      offDayWorkedMinutes,
      offDayWorkedFormatted: formatTotalMinutes(offDayWorkedMinutes),
      offDayWorkedCount,
      isCurrentWeek:
        isCurrentRealMonth && currentRealDay >= range.startDay && currentRealDay <= range.endDay,
    };
  });
}
