import React, { useEffect, useRef, useState } from 'react';
import { DayRecord, MonthData, SalarySettings, TimeEntry } from '../types';
import { calculateEarlyIncentive, calculateTotalDuration, formatSignedOtMinutes, formatTotalMinutes, isLateArrivalAfter940 } from '../utils/timeCalculator';
import { getDaysInMonth, getYearFromDate, isPastOrToday, isSunday } from '../utils/dateUtils';
import { createEmptyTimeEntry, MONTHS } from '../utils/storage';
import { calculateMonthlySalary, calculateWeeklyWorkingHours, getEarlyIncentiveOptions, parseDutyHoursToMinutes } from '../utils/salaryCalculator';
import {
  Clock,
  FileSpreadsheet,
  FileText,
  IndianRupee,
  List,
  Trash2,
  X,
} from 'lucide-react';
import { ModalPortal } from './ModalPortal';

interface DayRecordsTableProps {
  selectedMonth: string;
  monthData: MonthData;
  settings: SalarySettings;
  dailyEntries: Record<number, DayRecord>;
  currentSections: [TimeEntry, TimeEntry, TimeEntry, TimeEntry];
  currentDate: string;
  manualHolidays?: number[];
  holidayNames?: Record<number, string>;
  manualLeaves?: number[];
  manualHalfDays?: number[];
  dailyDutyHours?: string;
  onToggleLeave?: (dayNumber: number) => void;
  onSaveDayRecord?: (dayNumber: number, record: DayRecord) => void;
  onDeleteDayRecord: (dayNumber: number) => void;
  onLoadDayRecordToSheet: (record: DayRecord) => void;
}

export const DayRecordsTable: React.FC<DayRecordsTableProps> = ({
  selectedMonth,
  monthData,
  settings,
  dailyEntries,
  currentDate,
  manualHolidays = [],
  holidayNames = {},
  manualLeaves = [],
  manualHalfDays = [],
  dailyDutyHours = '08:30',
  onDeleteDayRecord,
}) => {
  const weeklySummaries = calculateWeeklyWorkingHours(selectedMonth, monthData, settings);
  const activeWeeks = weeklySummaries.filter((w) => w.workedMinutes > 0);
  const totalWeeklyMinutes = weeklySummaries.reduce((acc, w) => acc + w.workedMinutes, 0);
  const avgWeeklyMinutes =
    activeWeeks.length > 0 ? Math.round(totalWeeklyMinutes / activeWeeks.length) : 0;
  const currentYear = getYearFromDate(currentDate);
  const daysInMonth = getDaysInMonth(selectedMonth, currentYear);
  const mIdx = MONTHS.indexOf(selectedMonth as any);
  const mStr = (mIdx >= 0 ? mIdx + 1 : 1).toString().padStart(2, '0');

  // Duty threshold for Half Day (e.g. 255 mins for 8.5h duty)
  const dutyMins = parseDutyHoursToMinutes(dailyDutyHours);
  const halfDutyMinsThreshold = Math.floor(dutyMins / 2);

  // Default to Table view on PC (>= 1024px) and Cards view on mobile/tablet
  const hasUserToggledViewRef = useRef(false);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches) {
      return 'table';
    }
    return 'cards';
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const handleChange = (e: MediaQueryListEvent) => {
      if (!hasUserToggledViewRef.current) {
        setViewMode(e.matches ? 'table' : 'cards');
      }
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  const handleSelectViewMode = (mode: 'cards' | 'table') => {
    hasUserToggledViewRef.current = true;
    setViewMode(mode);
  };
  type LogFilter = 'all' | 'worked' | 'leave' | 'holiday' | 'half';
  const [statusFilter, setStatusFilter] = useState<LogFilter>('all');
  const [earningsModalData, setEarningsModalData] = useState<{
    dayNumber: number;
    dateStr: string;
    baseAmt: number;
    otPay: number;
    earlyInc: number;
    totalEarnings: number;
    isHalfDay?: boolean;
    isOffDay?: boolean;
  } | null>(null);

  const formatRupee = (val: number): string => {
    const rounded = Number((val || 0).toFixed(2));
    return rounded.toLocaleString('en-IN', {
      minimumFractionDigits: rounded % 1 !== 0 ? 2 : 0,
      maximumFractionDigits: 2,
    });
  };

  const renderStackedDuration = (formatted: string, suffix?: string) => {
    const match = formatted.trim().match(/^([+-]?\d+\s*H)\s+(\d+\s*M)$/i);
    if (!match) return <span>{formatted}</span>;
    return (
      <span className="inline-flex flex-col items-center leading-[1.15]">
        <span>{match[1]}</span>
        <span>{match[2]}</span>
        {suffix && (
          <span className="text-[8px] font-sans font-semibold text-slate-400 mt-0.5">
            {suffix}
          </span>
        )}
      </span>
    );
  };

  // Build the list of records: Worked/logged entries + ALL Sundays & manual holidays for the selected month
  const allRecordsMap: Record<number, DayRecord> = {};

  // 1. Copy user-saved dailyEntries, guaranteeing dayNumber is a valid numeric key
  Object.entries(dailyEntries || {}).forEach(([key, rec]: [string, DayRecord]) => {
    const dNum = Number(rec?.dayNumber || key);
    if (!isNaN(dNum)) {
      allRecordsMap[dNum] = {
        ...rec,
        dayNumber: dNum,
      };
    }
  });

  // 2. Add ALL Sundays and manual holidays in the month even if not logged!
  for (let d = 1; d <= daysInMonth; d++) {
    const isSun = isSunday(d, selectedMonth, currentYear);
    const isManHol = manualHolidays.includes(d);

    if ((isSun || isManHol) && !allRecordsMap[d]) {
      const dStr = d.toString().padStart(2, '0');
      allRecordsMap[d] = {
        dayNumber: d,
        date: `${currentYear}-${mStr}-${dStr}`,
        sections: [
          createEmptyTimeEntry(0),
          createEmptyTimeEntry(1),
          createEmptyTimeEntry(2),
          createEmptyTimeEntry(3),
        ],
        durations: ['-', '-', '-', '-'],
        totalDuration: '-',
        otDuration: '00 H 00 M',
        savedAt: '',
        isHoliday: true,
      };
    }
  }

  const displayedDaysList: DayRecord[] = (Object.values(allRecordsMap) as DayRecord[]).sort(
    (a, b) => a.dayNumber - b.dayNumber
  );

  const classifyEntryStatus = (entry: DayRecord) => {
    const isSun = isSunday(entry.dayNumber, selectedMonth, currentYear);
    const isManualHol = manualHolidays.includes(entry.dayNumber);
    const hasTime =
      Boolean(entry.sections) &&
      entry.sections.some(
        (s) =>
          (typeof s.startTime === 'string' && s.startTime.trim() !== '') ||
          (typeof s.endTime === 'string' && s.endTime.trim() !== '')
      );
    const isPastOrCurr = isPastOrToday(entry.dayNumber, selectedMonth, currentYear);
    const isManualLev =
      !isSun &&
      !isManualHol &&
      isPastOrCurr &&
      (manualLeaves.includes(entry.dayNumber) || !!entry.isLeave || !hasTime);
    const isManualHalf = manualHalfDays.includes(entry.dayNumber) || !!entry.isHalfDay;
    const isSaved = !!(dailyEntries[entry.dayNumber] || dailyEntries[String(entry.dayNumber)]);
    const entryCalc = isSaved ? calculateTotalDuration(entry.sections) : null;
    const totalMins = entryCalc ? entryCalc.totalMinutes : 0;
    const isHalfDay =
      !isSun &&
      !isManualHol &&
      !isManualLev &&
      (isManualHalf || (isSaved && totalMins > 0 && totalMins <= halfDutyMinsThreshold));
    const isWorked = isSaved && !isManualLev && (hasTime || totalMins > 0);
    const isHoliday = isSun || isManualHol;
    return { isWorked, isLeave: isManualLev, isHoliday, isHalfDay };
  };

  const filterCounts: Record<LogFilter, number> = displayedDaysList.reduce(
    (acc, entry) => {
      const status = classifyEntryStatus(entry);
      acc.all += 1;
      if (status.isWorked) acc.worked += 1;
      if (status.isLeave) acc.leave += 1;
      if (status.isHoliday) acc.holiday += 1;
      if (status.isHalfDay) acc.half += 1;
      return acc;
    },
    { all: 0, worked: 0, leave: 0, holiday: 0, half: 0 }
  );

  const filteredDaysList = displayedDaysList.filter((entry) => {
    if (statusFilter === 'all') return true;
    const status = classifyEntryStatus(entry);
    if (statusFilter === 'worked') return status.isWorked;
    if (statusFilter === 'leave') return status.isLeave;
    if (statusFilter === 'holiday') return status.isHoliday;
    if (statusFilter === 'half') return status.isHalfDay;
    return true;
  });

  const filterOptions: Array<{
    key: LogFilter;
    label: string;
    activeClass: string;
  }> = [
    { key: 'all', label: 'All', activeClass: 'bg-[#090D16] text-white border-[#090D16]' },
    { key: 'worked', label: 'Worked', activeClass: 'bg-emerald-600 text-white border-emerald-600' },
    { key: 'leave', label: 'Leave', activeClass: 'bg-rose-600 text-white border-rose-600' },
    { key: 'holiday', label: 'Holiday', activeClass: 'bg-amber-600 text-white border-amber-600' },
    { key: 'half', label: 'Half Day', activeClass: 'bg-orange-500 text-white border-orange-500' },
  ];

  const loggedCount = Object.keys(dailyEntries).length;

  // Requirement: Sunday & Holiday worked time MUST NOT be added to total hr!
  const grandTotalMinutes = (Object.values(dailyEntries) as DayRecord[]).reduce(
    (acc: number, entry: DayRecord) => {
      const isSun = isSunday(entry.dayNumber, selectedMonth, currentYear);
      const isManualHol = manualHolidays.includes(entry.dayNumber);
      if (isSun || isManualHol) return acc; // Exclude Sunday & Holiday worked hours from total hr
      const totals = calculateTotalDuration(entry.sections);
      return acc + totals.totalMinutes;
    },
    0
  );

  const grandTotalOtMinutes = (Object.values(dailyEntries) as DayRecord[]).reduce(
    (acc: number, entry: DayRecord) => {
      const isSun = isSunday(entry.dayNumber, selectedMonth, currentYear);
      const isManualHol = manualHolidays.includes(entry.dayNumber);
      if (isSun || isManualHol) return acc; // Exclude Sunday & Holiday OT
      const totals = calculateTotalDuration(entry.sections);
      return acc + totals.otMinutes;
    },
    0
  );

  const getEffectiveEarlyInc = (entry: DayRecord, isHalf: boolean): number => {
    const isSun = isSunday(entry.dayNumber, selectedMonth, currentYear);
    const isManualHol = manualHolidays.includes(entry.dayNumber);
    if (isSun || isManualHol) return 0;
    const earlyRules = getEarlyIncentiveOptions(settings);
    if (isHalf) return -earlyRules.latePenaltyAmount;
    const computed = calculateEarlyIncentive(entry.sections, dutyMins, earlyRules);
    return computed.hasEntries ? computed.amount : (entry.earlyIncentive || 0);
  };

  const salaryCalc = calculateMonthlySalary(selectedMonth, monthData, settings);
  const workingDays = salaryCalc.workingDays;
  const perDaySalary = salaryCalc.perDaySalary;
  const multiplier = settings.overtimeMultiplier && settings.overtimeMultiplier > 0 ? settings.overtimeMultiplier : 1;
  const perMinuteRate = salaryCalc.perHourRate > 0 ? (salaryCalc.perHourRate / 60) * multiplier : 0;

  const getDayEarningsBreakdown = (
    entry: DayRecord,
    isSaved: boolean,
    isHalf: boolean,
    isSun: boolean,
    isManualHol: boolean,
    isManualLev: boolean
  ) => {
    const isOffDay = isSun || isManualHol;
    const totals = isSaved && entry.sections ? calculateTotalDuration(entry.sections) : { totalMinutes: 0 };
    const hasAnyTime =
      isSaved &&
      entry.sections &&
      entry.sections.some(
        (s) =>
          typeof s.startTime === 'string' &&
          s.startTime.trim() !== '' &&
          typeof s.endTime === 'string' &&
          s.endTime.trim() !== ''
      );

    if (isOffDay) {
      const baseAmt = isSaved && (hasAnyTime || totals.totalMinutes > 0) ? perDaySalary : 0;
      return { baseAmt, otPay: 0, earlyInc: 0, totalEarnings: baseAmt };
    }
    if (isManualLev || !isSaved) {
      return { baseAmt: 0, otPay: 0, earlyInc: 0, totalEarnings: 0 };
    }

    const earlyInc = getEffectiveEarlyInc(entry, isHalf);
    if (isHalf) {
      const baseAmt = Number((perDaySalary / 2).toFixed(2));
      const otMins = totals.totalMinutes > halfDutyMinsThreshold ? totals.totalMinutes - halfDutyMinsThreshold : 0;
      const otPay = Number((otMins * perMinuteRate).toFixed(2));
      const totalEarnings = Number(Math.max(0, baseAmt + otPay + earlyInc).toFixed(2));
      return { baseAmt, otPay, earlyInc, totalEarnings };
    }

    if (totals.totalMinutes > 0) {
      const baseAmt = perDaySalary;
      const otMins = totals.totalMinutes >= dutyMins ? totals.totalMinutes - dutyMins : 0;
      const otPay = Number((otMins * perMinuteRate).toFixed(2));
      const totalEarnings = Number(Math.max(0, baseAmt + otPay + earlyInc).toFixed(2));
      return { baseAmt, otPay, earlyInc, totalEarnings };
    }

    return { baseAmt: 0, otPay: 0, earlyInc: 0, totalEarnings: 0 };
  };

  const grandTotalEarlyIncentive = (Object.values(dailyEntries) as DayRecord[]).reduce(
    (acc: number, entry: DayRecord) => {
      const isSun = isSunday(entry.dayNumber, selectedMonth, currentYear);
      const isManualHol = manualHolidays.includes(entry.dayNumber);
      if (isSun || isManualHol) return acc;
      const totals = calculateTotalDuration(entry.sections);
      const isHalf = totals.totalMinutes > 0 && totals.totalMinutes <= halfDutyMinsThreshold;
      const inc = getEffectiveEarlyInc(entry, isHalf);
      return acc + inc;
    },
    0
  );

  const actualWorkedDays = (Object.values(dailyEntries) as DayRecord[]).reduce(
    (acc: number, entry: DayRecord) => {
      const isSun = isSunday(entry.dayNumber, selectedMonth, currentYear);
      const isManualHol = manualHolidays.includes(entry.dayNumber);
      if (isSun || isManualHol) return acc;
      const totals = calculateTotalDuration(entry.sections);
      const isHalf = manualHalfDays.includes(entry.dayNumber) || !!entry.isHalfDay || (totals.totalMinutes > 0 && totals.totalMinutes <= halfDutyMinsThreshold);
      if (totals.totalMinutes > 0 || isHalf) {
        return acc + (isHalf ? 0.5 : 1);
      }
      return acc;
    },
    0
  );

  return (
    <aside className="w-full bg-transparent sm:bg-white border-0 sm:border sm:border-slate-200/80 rounded-none sm:rounded-2xl p-0 sm:p-4 shadow-none sm:shadow-[0_1px_2px_rgba(15,23,42,0.03),0_4px_16px_-6px_rgba(15,23,42,0.05)] flex flex-col h-full min-h-0 overflow-hidden sb-fade-up">
      {/* HEADER */}
      <div className="pb-3 border-b border-slate-100 flex flex-col gap-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-slate-50 text-slate-700 border border-slate-200/80 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-[15px] font-bold text-[#090D16] leading-none tracking-[-0.01em]">
                Monthly Log
              </h2>
              <span className="text-[11px] text-slate-500 font-medium block mt-1 break-words leading-snug">
                {selectedMonth} · {actualWorkedDays}d worked ({loggedCount}/{daysInMonth})
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200/75">
              <button
                type="button"
                onClick={() => handleSelectViewMode('table')}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  viewMode === 'table'
                    ? 'bg-white text-[#090D16] shadow-2xs ring-1 ring-slate-200/70'
                    : 'text-slate-500 hover:text-[#090D16]'
                }`}
                title="Spreadsheet Table View"
              >
                <FileSpreadsheet className="w-3 h-3" />
                <span className="hidden sm:inline">Table</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectViewMode('cards')}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  viewMode === 'cards'
                    ? 'bg-white text-[#090D16] shadow-2xs ring-1 ring-slate-200/70'
                    : 'text-slate-500 hover:text-[#090D16]'
                }`}
                title="Compact Cards View"
              >
                <List className="w-3 h-3" />
                <span className="hidden sm:inline">Cards</span>
              </button>
            </div>
          </div>
        </div>

        {/* CLEAN ATTENDANCE PROGRESS BAR (UNBOXED) */}
        <div className="pt-0.5 space-y-1.5 shrink-0">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-500">Attendance Progress</span>
            <span className="font-bold text-[#090D16] tabular-nums">
              {actualWorkedDays}/{daysInMonth}d · {Math.round((actualWorkedDays / Math.max(1, daysInMonth)) * 100)}%
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full overflow-hidden bg-slate-100 flex">
            <div
              style={{ width: `${Math.min(100, (actualWorkedDays / daysInMonth) * 100)}%` }}
              className="bg-emerald-600 h-full transition-all duration-300"
              title={`Worked: ${actualWorkedDays} days`}
            />
          </div>
        </div>

        {/* STATUS FILTER BAR (WRAPS CLEANLY, NO HORIZONTAL SCROLL) */}
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {filterOptions.map((opt) => {
            const isActive = statusFilter === opt.key;
            const count = filterCounts[opt.key];
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setStatusFilter(opt.key)}
                className={`px-2 py-1 rounded-lg border text-[10px] font-bold transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  isActive
                    ? opt.activeClass
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900'
                }`}
                aria-pressed={isActive}
              >
                <span>{opt.label}</span>
                <span
                  className={`font-mono text-[9px] tabular-nums ${
                    isActive ? 'opacity-90' : 'text-slate-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* CONTENT SCROLL AREA */}
      <div className="flex-1 overflow-y-auto min-h-0 my-2 pr-0.5 space-y-2">
        {displayedDaysList.length === 0 ? (
          <div className="text-center py-8 bg-slate-50/80 border border-dashed border-slate-200 rounded-2xl my-2">
            <p className="text-xs font-semibold text-slate-600">No records saved yet for {selectedMonth}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Select a day and click "Save Day" to build monthly logs.
            </p>
          </div>
        ) : filteredDaysList.length === 0 ? (
          <div className="text-center py-7 bg-slate-50/80 border border-dashed border-slate-200 rounded-2xl my-2 space-y-2">
            <p className="text-xs font-semibold text-slate-600">
              No {filterOptions.find((f) => f.key === statusFilter)?.label} records in {selectedMonth}
            </p>
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className="px-3.5 py-1.5 rounded-xl sb-btn-primary text-[11px] font-bold cursor-pointer"
            >
              Show All
            </button>
          </div>
        ) : viewMode === 'cards' ? (
          /* MODERN EXECUTIVE CARDS VIEW */
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3 items-stretch">
            {filteredDaysList.map((entry) => {
              const isSun = isSunday(entry.dayNumber, selectedMonth, currentYear);
              const isManualHol = manualHolidays.includes(entry.dayNumber);
              const hasTime =
                entry.sections &&
                entry.sections.some(
                  (s) =>
                    (typeof s.startTime === 'string' && s.startTime.trim() !== '') ||
                    (typeof s.endTime === 'string' && s.endTime.trim() !== '')
                );
              const isPastOrCurr = isPastOrToday(entry.dayNumber, selectedMonth, currentYear);
              const isManualLev =
                !isSun &&
                !isManualHol &&
                isPastOrCurr &&
                (manualLeaves.includes(entry.dayNumber) || !!entry.isLeave || !hasTime);
              const isManualHalf = manualHalfDays.includes(entry.dayNumber) || !!entry.isHalfDay;
              const isSaved = !!(dailyEntries[entry.dayNumber] || dailyEntries[String(entry.dayNumber)]);
              const entryCalc = isSaved ? calculateTotalDuration(entry.sections) : null;
              const totalMins = entryCalc ? entryCalc.totalMinutes : 0;

              const isHalfDay =
                !isSun &&
                !isManualHol &&
                !isManualLev &&
                (isManualHalf || (isSaved && totalMins > 0 && totalMins <= halfDutyMinsThreshold));
              const isLate =
                isSaved && !isSun && !isManualHol && !isManualLev && isLateArrivalAfter940(entry.sections);
              const fullMonth =
                selectedMonth.charAt(0).toUpperCase() + selectedMonth.slice(1).toLowerCase();
              const dateDisplay = `${fullMonth} ${entry.dayNumber}`;
              const dayOfWeek = new Date(currentYear, mIdx >= 0 ? mIdx : 0, entry.dayNumber).toLocaleDateString(
                'en-US',
                { weekday: 'short' }
              );

              let otMins = 0;
              let otFormatted = '00 H 00 M';
              if (isSaved && !isSun && !isManualHol && !isManualLev && totalMins > 0) {
                otMins = isHalfDay ? totalMins - halfDutyMinsThreshold : totalMins - dutyMins;
                otFormatted = formatSignedOtMinutes(otMins);
              }

              const effectiveEarlyInc = isSaved ? getEffectiveEarlyInc(entry, isHalfDay) : 0;
              const breakdown = isSaved
                ? getDayEarningsBreakdown(entry, isSaved, isHalfDay, isSun, isManualHol, isManualLev)
                : null;

              const statusText = isSun
                ? isSaved && hasTime
                  ? 'Sunday · Worked'
                  : 'Sunday'
                : isManualHol
                ? holidayNames[entry.dayNumber]
                  ? `Holiday · ${holidayNames[entry.dayNumber]}`
                  : 'Holiday'
                : isManualLev
                ? 'Leave'
                : isHalfDay
                ? isLate
                  ? 'Half Day · Late'
                  : 'Half Day'
                : isLate
                ? 'Late Arrival'
                : isSaved
                ? 'Worked'
                : 'No Entry';

              const dateTileClass = isSun
                ? 'bg-sky-50 text-sky-700 border-sky-200/80'
                : isManualHol
                ? 'bg-amber-50 text-amber-800 border-amber-200/80'
                : isManualLev
                ? 'bg-rose-50 text-rose-700 border-rose-200/80'
                : isHalfDay
                ? 'bg-orange-50 text-orange-800 border-orange-200/80'
                : isLate
                ? 'bg-violet-50 text-violet-800 border-violet-200/80'
                : 'bg-[#090D16] text-white border-[#090D16]';

              const statusColorClass = isSun
                ? 'text-sky-700'
                : isManualHol
                ? 'text-amber-700'
                : isManualLev
                ? 'text-rose-700'
                : isHalfDay
                ? 'text-orange-700'
                : isLate
                ? 'text-violet-700'
                : 'text-emerald-700';

              const filledSessions = isSaved
                ? entry.sections
                    .map((s, idx) => ({ s, idx }))
                    .filter(({ s }) => s.startTime || s.endTime)
                : [];

              return (
                <div
                  key={entry.dayNumber}
                  className="bg-white border border-slate-200/80 hover:border-slate-300 rounded-2xl p-3 transition-all duration-150 shadow-[0_1px_2px_rgba(9,13,22,0.03)] sb-fade-up"
                >
                  {/* Top row: Date square + Status + Earnings CTA + Delete */}
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-xl border flex flex-col items-center justify-center shrink-0 leading-none ${dateTileClass}`}
                      >
                        <span className="text-[15px] font-extrabold tabular-nums">
                          {entry.dayNumber}
                        </span>
                        <span className="text-[9px] font-semibold uppercase tracking-wide opacity-80 mt-0.5">
                          {dayOfWeek}
                        </span>
                      </div>

                      <div className="min-w-0">
                        <span className="block text-[13px] font-extrabold text-[#090D16] leading-tight">
                          {dateDisplay}
                        </span>
                        <span className={`block text-[11px] font-semibold mt-0.5 ${statusColorClass}`}>
                          {statusText}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {breakdown && breakdown.totalEarnings > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setEarningsModalData({
                              dayNumber: entry.dayNumber,
                              dateStr: dateDisplay,
                              baseAmt: breakdown.baseAmt,
                              otPay: breakdown.otPay,
                              earlyInc: breakdown.earlyInc,
                              totalEarnings: breakdown.totalEarnings,
                              isHalfDay,
                              isOffDay: isSun || isManualHol,
                            })
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-slate-50 hover:bg-emerald-50 border border-slate-200/80 hover:border-emerald-200 text-[#090D16] hover:text-emerald-800 text-xs font-extrabold tabular-nums transition-colors cursor-pointer"
                          title="Tap for earnings breakdown"
                        >
                          ₹{formatRupee(breakdown.totalEarnings)}
                        </button>
                      )}

                      {isSaved && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteDayRecord(Number(entry.dayNumber));
                          }}
                          className="w-8 h-8 text-slate-400 hover:text-rose-600 hover:bg-rose-50 active:bg-rose-100 rounded-xl transition-colors cursor-pointer flex items-center justify-center"
                          title="Delete day record"
                          aria-label={`Delete record for day ${entry.dayNumber}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Middle row: Clean 3-column metrics strip */}
                  <div className="mt-2.5 pt-2.5 border-t border-slate-100 grid grid-cols-3 divide-x divide-slate-100 text-center">
                    <div className="pr-2 min-w-0">
                      <span className="text-[10px] font-medium text-slate-400 block">Worked</span>
                      <span
                        className={`text-[11px] sm:text-xs font-bold tabular-nums mt-0.5 block whitespace-nowrap ${
                          isHalfDay ? 'text-orange-700' : 'text-[#090D16]'
                        }`}
                      >
                        {isSaved
                          ? isSun || isManualHol
                            ? `${entry.totalDuration} (Ref)`
                            : entry.totalDuration
                          : '-'}
                      </span>
                    </div>

                    <div className="px-2 min-w-0">
                      <span className="text-[10px] font-medium text-slate-400 block">Overtime</span>
                      {isSaved && !isSun && !isManualHol && !isManualLev ? (
                        <span
                          className={`text-[11px] sm:text-xs font-bold tabular-nums mt-0.5 block whitespace-nowrap ${
                            otMins < 0
                              ? 'text-rose-600'
                              : otMins > 0
                              ? 'text-emerald-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {otFormatted}
                        </span>
                      ) : (
                        <span className="text-[11px] font-bold text-slate-300 mt-0.5 block">-</span>
                      )}
                    </div>

                    <div className="pl-2 min-w-0">
                      <span className="text-[10px] font-medium text-slate-400 block">Early Inc</span>
                      <span
                        className={`text-[11px] sm:text-xs font-bold tabular-nums mt-0.5 block whitespace-nowrap ${
                          effectiveEarlyInc > 0
                            ? 'text-emerald-700'
                            : effectiveEarlyInc < 0
                            ? 'text-rose-600'
                            : 'text-slate-400'
                        }`}
                      >
                        {effectiveEarlyInc > 0
                          ? `+₹${effectiveEarlyInc}`
                          : effectiveEarlyInc < 0
                          ? `-₹${Math.abs(effectiveEarlyInc)}`
                          : '₹0'}
                      </span>
                    </div>
                  </div>

                  {/* Bottom row: Clean session timeline strip */}
                  {filledSessions.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-slate-100/80 flex flex-wrap gap-1.5 text-[10px] text-slate-500 tabular-nums">
                      {filledSessions.map(({ s, idx }) => (
                        <span key={idx} className="inline-flex items-center gap-1 whitespace-nowrap">
                          <span className="font-bold text-slate-700">S{idx + 1}</span>
                          <span>
                            {s.startTime}
                            {s.startPeriod}–{s.endTime}
                            {s.endPeriod}
                          </span>
                          <span className="text-slate-400">({entry.durations[idx]})</span>
                          {idx < filledSessions[filledSessions.length - 1].idx && (
                            <span className="text-slate-300 ml-0.5" aria-hidden="true">·</span>
                          )}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          /* SPREADSHEET TABLE VIEW */
          <div className="overflow-hidden rounded-2xl border border-slate-200/75 bg-white">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 text-slate-500 font-semibold border-b border-slate-200/75 uppercase tracking-wider text-[9px] sm:text-[10px]">
                  <th className="px-1.5 sm:px-2.5 py-2.5 font-semibold text-slate-600">Date</th>
                  <th className="px-1 sm:px-2 py-2.5 text-center font-semibold text-slate-700">Total</th>
                  <th className="px-1 sm:px-2 py-2.5 text-center font-semibold text-emerald-700">OT</th>
                  <th className="px-1 sm:px-1.5 py-2.5 text-center font-semibold text-slate-600">Inc</th>
                  <th className="px-1 sm:px-2 py-2.5 text-center font-semibold text-slate-700">Pay</th>
                  <th className="px-1 sm:px-2 py-2.5 text-center text-slate-500">Del</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDaysList.map((entry) => {
                  const isSun = isSunday(entry.dayNumber, selectedMonth, currentYear);
                  const isManualHol = manualHolidays.includes(entry.dayNumber);
                  const hasTime = entry.sections && entry.sections.some(
                    (s) => (typeof s.startTime === 'string' && s.startTime.trim() !== '') || (typeof s.endTime === 'string' && s.endTime.trim() !== '')
                  );
                  const isPastOrCurr = isPastOrToday(entry.dayNumber, selectedMonth, currentYear);
                  const isManualLev = !isSun && !isManualHol && isPastOrCurr && (manualLeaves.includes(entry.dayNumber) || !!entry.isLeave || !hasTime);
                  const isManualHalf = manualHalfDays.includes(entry.dayNumber) || !!entry.isHalfDay;
                  const isSaved = !!(dailyEntries[entry.dayNumber] || dailyEntries[String(entry.dayNumber)]);
                  const isSundayWorked = isSun && isSaved && hasTime;
                  const entryCalc = isSaved ? calculateTotalDuration(entry.sections) : null;
                  const totalMins = entryCalc ? entryCalc.totalMinutes : 0;

                  const isHalfDay = !isSun && !isManualHol && !isManualLev && (isManualHalf || (isSaved && totalMins > 0 && totalMins <= halfDutyMinsThreshold));
                  const isLate = isSaved && !isSun && !isManualHol && !isManualLev && isLateArrivalAfter940(entry.sections);
                  const shortMonth = selectedMonth.charAt(0).toUpperCase() + selectedMonth.slice(1, 3).toLowerCase();
                  const dateDisplay = `${shortMonth} ${entry.dayNumber}`;

                  // Daily OT calculation for table:
                  let otMins = 0;
                  let otFormatted = '00 H 00 M';
                  if (isSaved && !isSun && !isManualHol && !isManualLev && totalMins > 0) {
                    if (isHalfDay) {
                      otMins = totalMins - halfDutyMinsThreshold;
                    } else {
                      otMins = totalMins - dutyMins;
                    }
                    otFormatted = formatSignedOtMinutes(otMins);
                  }

                  return (
                    <tr
                      key={entry.dayNumber}
                      className={`transition-colors ${
                        isSun
                          ? 'bg-sky-50/45 hover:bg-sky-50/75'
                          : isManualHol
                          ? 'bg-amber-50/35 hover:bg-amber-50/65'
                          : isManualLev
                          ? 'bg-rose-50/40 hover:bg-rose-50/65'
                          : isHalfDay
                          ? 'bg-orange-50/65 hover:bg-orange-100/60'
                          : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="px-1.5 sm:px-2.5 py-2 whitespace-nowrap text-[10px] sm:text-[11px]">
                        <div className="flex flex-col items-start leading-tight">
                          <span
                            className={`font-mono text-[10px] sm:text-[11px] font-bold ${
                              isSun
                                ? 'text-sky-700'
                                : isManualHol
                                ? 'text-amber-700'
                                : isManualLev
                                ? 'text-rose-700'
                                : isHalfDay
                                ? 'text-orange-900 font-extrabold'
                                : 'text-slate-900'
                            }`}
                          >
                            {dateDisplay}
                          </span>
                          {(isManualLev || isManualHol || isHalfDay || isLate) && !isSun && (
                            <div className="flex flex-wrap items-center gap-0.5 sm:gap-1 mt-0.5">
                              {isManualLev && (
                                <span className="px-1 py-0.2 rounded text-[7px] font-bold bg-rose-100 text-rose-800 border border-rose-200 uppercase">
                                  Leave
                                </span>
                              )}
                              {isManualHol && (
                                <span
                                  className="px-1 py-0.2 rounded text-[7px] font-bold bg-amber-100 text-amber-800 border border-amber-200 uppercase"
                                  title={holidayNames[entry.dayNumber] || 'Holiday'}
                                >
                                  {holidayNames[entry.dayNumber]
                                    ? holidayNames[entry.dayNumber].slice(0, 14)
                                    : 'Holiday'}
                                </span>
                              )}
                              {isHalfDay && (
                                <span className="px-1 py-0.2 rounded text-[7px] font-bold bg-orange-100 text-orange-900 border border-orange-200 uppercase">
                                  ½ Half
                                </span>
                              )}
                              {isLate && (
                                <span className="px-1 py-0.2 rounded text-[7px] font-bold bg-violet-100 text-violet-900 border border-violet-200 uppercase">
                                  Late
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className={`px-1 sm:px-2 py-2 text-center font-mono font-bold tabular-nums text-[10px] sm:text-[11px] whitespace-nowrap ${
                        isHalfDay ? 'text-orange-900 font-extrabold' : 'text-slate-900'
                      }`}>
                        {isSaved
                          ? renderStackedDuration(
                              entry.totalDuration,
                              isSun || isManualHol ? '(Ref)' : undefined
                            )
                          : '-'}
                      </td>
                      <td className="px-1 sm:px-2 py-2 text-center font-mono font-bold tabular-nums text-[10px] sm:text-[11px] whitespace-nowrap">
                        {isSaved && !isSun && !isManualHol && !isManualLev ? (
                          <span
                            className={`font-bold ${
                              otMins < 0
                                ? 'text-rose-700'
                                : otMins > 0
                                ? 'text-emerald-700'
                                : 'text-slate-500'
                            }`}
                          >
                            {renderStackedDuration(otFormatted)}
                          </span>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>
                      <td className="px-1 sm:px-1.5 py-2 text-center font-mono font-bold tabular-nums text-[10px] whitespace-nowrap">
                        {isSaved && (() => {
                          const effectiveEarlyInc = getEffectiveEarlyInc(entry, isHalfDay);
                          if (effectiveEarlyInc !== 0) {
                            return (
                              <span
                                className={`px-1 py-0.2 rounded-md font-bold text-[9px] ${
                                  effectiveEarlyInc > 0
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                                    : 'bg-rose-50 text-rose-700 border border-rose-200/80'
                                }`}
                                title={`Early Incentive: ${effectiveEarlyInc}`}
                              >
                                {effectiveEarlyInc > 0 ? `+${effectiveEarlyInc}` : effectiveEarlyInc}
                              </span>
                            );
                          }
                          return <span className="text-slate-300">-</span>;
                        })()}
                      </td>
                      <td className="px-1 sm:px-2 py-2 text-center font-mono font-bold tabular-nums text-[10px] whitespace-nowrap">
                        {isSaved ? (() => {
                          const breakdown = getDayEarningsBreakdown(entry, isSaved, isHalfDay, isSun, isManualHol, isManualLev);
                          return (
                            <button
                              type="button"
                              onClick={() => {
                                setEarningsModalData({
                                  dayNumber: entry.dayNumber,
                                  dateStr: dateDisplay,
                                  baseAmt: breakdown.baseAmt,
                                  otPay: breakdown.otPay,
                                  earlyInc: breakdown.earlyInc,
                                  totalEarnings: breakdown.totalEarnings,
                                  isHalfDay,
                                  isOffDay: isSun || isManualHol,
                                });
                              }}
                              className="px-1.5 sm:px-2 py-0.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-800 border border-slate-200/80 transition-colors cursor-pointer font-semibold"
                              title="Click for earnings breakdown"
                            >
                              ₹{formatRupee(breakdown.totalEarnings)}
                            </button>
                          );
                        })() : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>
                      <td className="px-1 sm:px-2 py-2 text-center whitespace-nowrap">
                        {isSaved ? (
                          <div className="inline-flex items-center gap-0.5 sm:gap-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteDayRecord(Number(entry.dayNumber));
                              }}
                              className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 active:bg-rose-100 rounded-lg cursor-pointer transition-colors"
                              title="Delete record"
                              aria-label={`Delete record for day ${entry.dayNumber}`}
                            >
                              <Trash2 className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* WEEKLY WORKING HOURS SUMMARY (INSIDE MONTHLY LOG) */}
        <div className="mt-3 pt-3 border-t border-slate-200/75 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <div className="min-w-0">
                <h3 className="font-display text-xs font-bold text-slate-900 leading-none">
                  Weekly Hours
                </h3>
                <span className="text-[10px] text-slate-500 block mt-0.5 leading-snug">
                  Sun–Sat · {activeWeeks.length}/{weeklySummaries.length} active
                </span>
              </div>
            </div>

            <span className="text-[10px] font-mono font-bold text-slate-700 tabular-nums shrink-0">
              Avg {formatTotalMinutes(avgWeeklyMinutes)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 items-stretch">
            {weeklySummaries.map((week) => {
              const progressPct =
                week.scheduledMinutes > 0
                  ? Math.min(100, Math.round((week.workedMinutes / week.scheduledMinutes) * 100))
                  : 0;
              const hasWorked = week.workedMinutes > 0;

              return (
                <div
                  key={week.weekNumber}
                  className={`h-full rounded-xl border p-2.5 flex flex-col justify-between transition-all ${
                    week.isCurrentWeek
                      ? 'bg-emerald-50/50 border-emerald-300/90'
                      : hasWorked
                      ? 'bg-white sm:bg-slate-50/80 border-slate-200/85'
                      : 'bg-slate-50/45 border-slate-200/60'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#090D16]">
                          Wk {week.weekNumber}
                        </span>
                        {week.isCurrentWeek && (
                          <span className="text-[9px] font-bold text-emerald-700">
                            · Now
                          </span>
                        )}
                      </div>
                      <span className="text-[9px] text-slate-500 shrink-0 tabular-nums">
                        {week.dateRangeLabel}
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-baseline justify-between gap-1">
                      <span
                        className={`font-extrabold text-xs sm:text-sm tabular-nums tracking-tight ${
                          hasWorked ? 'text-[#090D16]' : 'text-slate-400'
                        }`}
                      >
                        {week.workedFormatted}
                      </span>
                      <span className="text-[9px] font-semibold text-slate-500 tabular-nums">
                        {week.workedDays}/{week.scheduledWorkingDays}d
                      </span>
                    </div>

                    <div className="mt-1.5 w-full h-1.5 rounded-full overflow-hidden bg-slate-200/80">
                      <svg
                        viewBox="0 0 100 4"
                        preserveAspectRatio="none"
                        className="w-full h-full block"
                        aria-hidden="true"
                      >
                        <rect
                          x="0"
                          y="0"
                          width={progressPct}
                          height="4"
                          rx="2"
                          className={`transition-all ${
                            progressPct >= 100 ? 'fill-emerald-500' : 'fill-[#090D16]'
                          }`}
                        />
                      </svg>
                    </div>
                  </div>

                  <div className="mt-2 pt-1.5 border-t border-slate-200/70 space-y-0.5 text-[9px] font-mono">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-slate-500 break-words leading-snug">
                        Tgt: {formatTotalMinutes(week.scheduledMinutes)}
                      </span>
                      <span
                        className={`font-bold tabular-nums shrink-0 ${
                          week.netOtMinutes > 0
                            ? 'text-emerald-700'
                            : week.netOtMinutes < 0
                            ? 'text-rose-700'
                            : 'text-slate-400'
                        }`}
                      >
                        {week.netOtMinutes === 0 ? '00 H 00 M' : week.netOtFormatted}
                      </span>
                    </div>

                    {week.offDayWorkedCount > 0 && (
                      <div className="flex items-center justify-between text-[9px] text-amber-800">
                        <span>Sun/Hol</span>
                        <span className="font-bold tabular-nums">
                          {week.offDayWorkedFormatted}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* FOOTER ACCUMULATION */}
      <div className="mt-2 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs shrink-0 flex-wrap gap-2">
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
            {selectedMonth} Full Time:
          </span>
          <span className="font-mono font-extrabold text-xs sm:text-sm text-slate-900 tabular-nums">
            {formatTotalMinutes(grandTotalMinutes)}
          </span>
          <span className="text-[10px] text-slate-500 font-mono ml-0.5 font-semibold">
            ({actualWorkedDays} Days)
          </span>
        </div>

        <div className="flex items-center gap-2.5 font-mono text-[11px] font-bold">
          <div className="flex items-center gap-1">
            <span className="text-slate-400 text-[9px] uppercase">OT:</span>
            <span className="text-emerald-700 font-bold tabular-nums">
              {formatTotalMinutes(grandTotalOtMinutes)}
            </span>
          </div>

          {grandTotalEarlyIncentive !== 0 && (
            <div className="flex items-center gap-1">
              <span className="text-slate-400 text-[9px] uppercase">Inc:</span>
              <span className={grandTotalEarlyIncentive > 0 ? "text-emerald-700 font-bold tabular-nums" : "text-rose-700 font-bold tabular-nums"}>
                {grandTotalEarlyIncentive > 0 ? `+₹${grandTotalEarlyIncentive}` : `-₹${Math.abs(grandTotalEarlyIncentive)}`}
              </span>
            </div>
          )}
        </div>
      </div>

      {earningsModalData && (
        <ModalPortal onClose={() => setEarningsModalData(null)}>
          <div
            className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm sb-backdrop-fade"
            onClick={() => setEarningsModalData(null)}
          >
            <div
              className="bg-white border border-slate-200/90 rounded-3xl shadow-2xl w-full max-w-sm max-h-[90vh] flex flex-col overflow-hidden sb-pop-in"
              role="dialog"
              aria-modal="true"
              aria-labelledby="earnings-breakdown-title"
              onClick={(e) => e.stopPropagation()}
            >
              {/* HEADER */}
              <div className="px-5 py-4 sb-hero-obsidian text-white flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
                    <IndianRupee className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div className="min-w-0">
                    <h3
                      id="earnings-breakdown-title"
                      className="text-sm sm:text-[15px] font-bold text-white leading-tight truncate"
                    >
                      Earnings Breakdown
                    </h3>
                    <p className="text-[11px] text-slate-300 mt-0.5 leading-none">
                      {earningsModalData.dateStr}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEarningsModalData(null)}
                  className="w-8 h-8 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  aria-label="Close earnings breakdown"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* BODY */}
              <div className="p-5 overflow-y-auto space-y-3 text-xs">
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="min-w-0">
                    <span className="text-slate-700 font-semibold block">
                      Basic Salary Earnings
                    </span>
                    <span className="text-[11px] text-slate-400 block mt-0.5 leading-snug">
                      {earningsModalData.isHalfDay
                        ? `Half Day (₹${formatRupee(perDaySalary)} ÷ 2)`
                        : `₹${salaryCalc.basicSalary.toLocaleString('en-IN')} ÷ ${workingDays} working days`}
                    </span>
                  </div>
                  <span className="font-bold text-sm text-[#090D16] tabular-nums shrink-0">
                    ₹{formatRupee(earningsModalData.baseAmt)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <span className="text-slate-700 font-semibold">
                    Overtime (OT) Earnings
                  </span>
                  <span className="font-bold text-sm text-emerald-700 tabular-nums shrink-0">
                    +₹{formatRupee(earningsModalData.otPay)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <span className="text-slate-700 font-semibold">
                    Early / Late Incentive
                  </span>
                  <span
                    className={`font-bold text-sm tabular-nums shrink-0 ${
                      earningsModalData.earlyInc >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {earningsModalData.earlyInc >= 0
                      ? `+₹${formatRupee(earningsModalData.earlyInc)}`
                      : `-₹${formatRupee(Math.abs(earningsModalData.earlyInc))}`}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-sm font-extrabold text-[#090D16]">
                    Total Day Earnings
                  </span>
                  <span className="text-base font-extrabold text-emerald-700 tabular-nums shrink-0">
                    ₹{formatRupee(earningsModalData.totalEarnings)}
                  </span>
                </div>
              </div>

              {/* FOOTER */}
              <div className="px-5 pb-5 pt-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setEarningsModalData(null)}
                  className="w-full py-2.5 sb-btn-primary rounded-xl text-xs font-bold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </aside>
  );
};
