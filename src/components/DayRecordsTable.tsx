import React, { useState } from 'react';
import { DayRecord, MonthData, SalarySettings, TimeEntry } from '../types';
import { calculateEarlyIncentive, calculateTotalDuration, formatSignedOtMinutes, formatTotalMinutes, isLateArrivalAfter940 } from '../utils/timeCalculator';
import { getDaysInMonth, getYearFromDate, isPastOrToday, isSunday } from '../utils/dateUtils';
import { createEmptyTimeEntry, MONTHS } from '../utils/storage';
import { calculateWeeklyWorkingHours, parseDutyHoursToMinutes } from '../utils/salaryCalculator';
import {
  Clock,
  FileSpreadsheet,
  FileText,
  List,
  Trash2,
  Upload,
} from 'lucide-react';

interface DayRecordsTableProps {
  selectedMonth: string;
  monthData: MonthData;
  settings: SalarySettings;
  dailyEntries: Record<number, DayRecord>;
  currentSections: [TimeEntry, TimeEntry, TimeEntry, TimeEntry];
  currentDate: string;
  manualHolidays?: number[];
  manualLeaves?: number[];
  manualHalfDays?: number[];
  dailyDutyHours?: string;
  onToggleHoliday?: (dayNumber: number) => void;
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
  manualLeaves = [],
  manualHalfDays = [],
  dailyDutyHours = '08:30',
  onDeleteDayRecord,
  onLoadDayRecordToSheet,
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

  // Default to spreadsheet table view as requested
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('table');
  const [earningsModalData, setEarningsModalData] = useState<{
    dayNumber: number;
    dateStr: string;
    baseAmt: number;
    otPay: number;
    earlyInc: number;
    totalEarnings: number;
  } | null>(null);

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
    if (isHalf) return -150;
    const computed = calculateEarlyIncentive(entry.sections, dutyMins);
    return computed.hasEntries ? computed.amount : (entry.earlyIncentive || 0);
  };

  const totalDaysInMonth = getDaysInMonth(selectedMonth, currentYear);
  const perDaySalary = settings.basicSalary > 0 && totalDaysInMonth > 0 ? settings.basicSalary / totalDaysInMonth : 0;
  const perMinuteRate = dutyMins > 0 ? (perDaySalary / dutyMins) * (settings.overtimeMultiplier || 1) : 0;

  const getDayEarnings = (entry: DayRecord, isSaved: boolean, isHalf: boolean, isSun: boolean, isManualHol: boolean, isManualLev: boolean): number => {
    const isOffDay = isSun || isManualHol;
    const totals = isSaved && entry.sections ? calculateTotalDuration(entry.sections) : { totalMinutes: 0 };
    if (isOffDay) {
      return (isSun && isSaved && totals.totalMinutes > 0) ? perDaySalary : 0;
    }
    if (isManualLev) return 0;
    const earlyInc = getEffectiveEarlyInc(entry, isHalf);
    if (isHalf) {
      const otMins = totals.totalMinutes > halfDutyMinsThreshold ? totals.totalMinutes - halfDutyMinsThreshold : 0;
      const otPay = otMins * perMinuteRate;
      return Math.max(0, (perDaySalary / 2) + otPay + earlyInc);
    }
    if (isSaved && totals.totalMinutes > 0) {
      const otMins = totals.totalMinutes >= dutyMins ? totals.totalMinutes - dutyMins : 0;
      const otPay = otMins * perMinuteRate;
      return Math.max(0, perDaySalary + otPay + earlyInc);
    }
    return 0;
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
    <aside className="w-full bg-transparent sm:bg-white border-0 sm:border sm:border-slate-200/80 rounded-none sm:rounded-2xl p-0 sm:p-3.5 shadow-none sm:shadow-2xs flex flex-col h-full min-h-0 overflow-hidden">
      {/* HEADER */}
      <div className="pb-2.5 border-b border-slate-100 flex flex-col gap-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200/70 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 leading-none tracking-tight">
                Monthly Daily Logs
              </h2>
              <span className="text-[11px] text-slate-500 font-medium block mt-1 break-words leading-snug">
                {selectedMonth} · {actualWorkedDays} days worked ({loggedCount}/{daysInMonth} logged)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200/80">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  viewMode === 'table'
                    ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200/70'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
                title="Spreadsheet Table View"
              >
                <FileSpreadsheet className="w-3 h-3" />
                <span className="hidden sm:inline">Table</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  viewMode === 'cards'
                    ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200/70'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
                title="Compact Cards View"
              >
                <List className="w-3 h-3" />
                <span className="hidden sm:inline">Cards</span>
              </button>
            </div>
          </div>
        </div>

        {/* MONTHLY ATTENDANCE VISUAL PROGRESS BAR WIDGET */}
        <div className="mt-2 p-2.5 bg-slate-50/90 border border-slate-200/80 rounded-2xl flex flex-col gap-1.5 shrink-0">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-700">Month Attendance Progress</span>
            <span className="font-mono font-semibold text-indigo-700">
              {actualWorkedDays} / {daysInMonth} Days ({Math.round((actualWorkedDays / Math.max(1, daysInMonth)) * 100)}%)
            </span>
          </div>
          <div className="w-full h-2 rounded-full overflow-hidden bg-slate-200/80 flex">
            <div
              style={{ width: `${Math.min(100, (actualWorkedDays / daysInMonth) * 100)}%` }}
              className="bg-indigo-600 h-full transition-all"
              title={`Worked: ${actualWorkedDays} days`}
            />
          </div>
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
        ) : viewMode === 'cards' ? (
          /* COMPACT LIST VIEW */
          <div className="space-y-2">
            {displayedDaysList.map((entry) => {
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

              // Daily OT calculation:
              // For Half Day: base duty is 4h 15m (255 mins) -> excess over 255 mins is OT (+), shortage is (-)
              // For Regular Day: base duty is 8h 30m (510 mins) -> excess over 510 mins is OT (+), shortage is (-)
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
                <div
                  key={entry.dayNumber}
                  className={`p-3 border rounded-2xl transition-all ${
                    isSundayWorked
                      ? 'bg-emerald-50/50 hover:bg-emerald-50/80 border-emerald-200/80'
                      : isSun
                      ? 'bg-sky-50/50 hover:bg-sky-50/80 border-sky-200/80'
                      : isManualHol
                      ? 'bg-amber-50/40 hover:bg-amber-50/70 border-amber-200/80'
                      : isManualLev
                      ? 'bg-rose-50/45 hover:bg-rose-50/70 border-rose-200/90'
                      : isHalfDay
                      ? 'bg-orange-50/55 hover:bg-orange-50/85 border-orange-200/90'
                      : 'bg-slate-50/70 hover:bg-white border-slate-200/80 hover:border-indigo-200/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                      <span
                        className={`font-mono text-xs font-bold ${
                          isSundayWorked
                            ? 'text-emerald-700'
                            : isSun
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
                      {isSun && (
                        <span
                          className={`px-1.5 py-0.2 rounded-md text-[8px] font-bold border uppercase ${
                            isSundayWorked
                              ? 'bg-emerald-100/80 text-emerald-800 border-emerald-200'
                              : 'bg-sky-100/80 text-sky-800 border-sky-200'
                          }`}
                        >
                          Sun
                        </span>
                      )}
                      {isManualLev && !isSun && (
                        <span className="px-1.5 py-0.2 rounded-md text-[8px] font-bold bg-rose-100 text-rose-800 border border-rose-200 uppercase">
                          Leave
                        </span>
                      )}
                      {isManualHol && !isSun && (
                        <span className="px-1.5 py-0.2 rounded-md text-[8px] font-bold bg-amber-100 text-amber-800 border border-amber-200 uppercase">
                          Holiday
                        </span>
                      )}
                      {isHalfDay && !isSun && (
                        <span className="px-1.5 py-0.2 rounded-md text-[8px] font-bold bg-orange-100 text-orange-900 border border-orange-200 uppercase">
                          ½ Half
                        </span>
                      )}
                      {isLate && !isSun && !isHalfDay && (
                        <span className="px-1.5 py-0.2 rounded-md text-[8px] font-bold bg-violet-100 text-violet-900 border border-violet-200 uppercase">
                          Late
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onLoadDayRecordToSheet(entry)}
                        className="px-2 py-0.5 bg-white hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 rounded-lg text-[10px] font-semibold transition-colors border border-slate-200 hover:border-indigo-200 flex items-center gap-1 cursor-pointer shadow-2xs whitespace-nowrap"
                        title="Load record into salary calculator"
                      >
                        <Upload className="w-2.5 h-2.5" />
                        <span>Load</span>
                      </button>
                      {isSaved && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteDayRecord(Number(entry.dayNumber));
                          }}
                          className="p-1.5 sm:p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 active:bg-rose-100 rounded-lg transition-colors cursor-pointer"
                          title="Delete day record"
                          aria-label={`Delete record for day ${entry.dayNumber}`}
                        >
                          <Trash2 className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* DURATIONS SUMMARY */}
                  <div className="flex items-center justify-between text-xs pt-1.5 border-t border-slate-200/60">
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] font-medium text-slate-500">Total:</span>
                      <span
                        className={`font-mono font-bold tabular-nums text-[11px] ${
                          isHalfDay ? 'text-orange-900 font-extrabold' : 'text-slate-900'
                        }`}
                      >
                        {isSaved ? (isSun || isManualHol ? `${entry.totalDuration} (Ref)` : entry.totalDuration) : '-'}
                      </span>
                    </div>

                    {/* OT COLUMN DISPLAY WITH CLEAR SIGNED SHORTAGE OR OVERTIME */}
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] font-medium text-slate-500">OT:</span>
                      {isSaved ? (
                        <span
                          className={`font-mono font-bold tabular-nums text-[11px] px-1.5 py-0.2 rounded-md ${
                            otMins < 0
                              ? 'text-rose-700 bg-rose-50 border border-rose-200'
                              : otMins > 0
                              ? 'text-emerald-700 bg-emerald-50 border border-emerald-200'
                              : 'text-slate-600'
                          }`}
                        >
                          {otFormatted}
                        </span>
                      ) : (
                        <span className="text-slate-400 font-mono text-[11px]">-</span>
                      )}
                    </div>

                    {isSaved && (() => {
                      const effectiveEarlyInc = getEffectiveEarlyInc(entry, isHalfDay);
                      if (effectiveEarlyInc === 0) return null;
                      return (
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] font-medium text-slate-500">Inc:</span>
                          <span
                            className={`font-mono font-bold tabular-nums text-[11px] ${
                              effectiveEarlyInc > 0 ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {effectiveEarlyInc > 0 ? `+${effectiveEarlyInc}` : `${effectiveEarlyInc}`}
                          </span>
                        </div>
                      );
                    })()}

                    {isSaved && (() => {
                      const earnings = getDayEarnings(entry, isSaved, isHalfDay, isSun, isManualHol, isManualLev);
                      if (earnings <= 0) return null;
                      const isOffDay = isSun || isManualHol;
                      const totals = calculateTotalDuration(entry.sections);
                      const baseAmt = isOffDay ? (isSun && totals.totalMinutes > 0 ? perDaySalary : 0) : (isHalfDay ? perDaySalary / 2 : perDaySalary);
                      const otMins = isOffDay ? 0 : (isHalfDay ? (totals.totalMinutes > halfDutyMinsThreshold ? totals.totalMinutes - halfDutyMinsThreshold : 0) : (totals.totalMinutes >= dutyMins ? totals.totalMinutes - dutyMins : 0));
                      const otPay = otMins * perMinuteRate;
                      const earlyInc = getEffectiveEarlyInc(entry, isHalfDay);

                      return (
                        <button
                          type="button"
                          onClick={() => setEarningsModalData({
                            dayNumber: entry.dayNumber,
                            dateStr: dateDisplay,
                            baseAmt,
                            otPay,
                            earlyInc,
                            totalEarnings: earnings,
                          })}
                          className="flex items-center gap-1 bg-indigo-50/80 hover:bg-indigo-100 px-2 py-0.5 rounded-lg border border-indigo-200/85 transition-colors cursor-pointer"
                          title="Click for earnings breakdown"
                        >
                          <span className="text-[10px] font-medium text-indigo-700">Earn:</span>
                          <span className="font-mono font-bold tabular-nums text-[11px] text-indigo-900">
                            ₹{Math.round(earnings).toLocaleString()}
                          </span>
                        </button>
                      );
                    })()}
                  </div>

                  {/* SESSIONS BREAKDOWN PILLS */}
                  {isSaved && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {entry.sections.map((s, idx) => {
                        if (!s.startTime && !s.endTime) return null;
                        const sStart = `${s.startTime}${s.startPeriod}`;
                        const sEnd = `${s.endTime}${s.endPeriod}`;
                        return (
                          <span
                            key={idx}
                            className="px-1.5 py-0.5 bg-white border border-slate-200/80 rounded-md text-[9px] font-mono text-slate-600"
                          >
                            S{idx + 1}: {sStart}-{sEnd} ({entry.durations[idx]})
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          /* SPREADSHEET TABLE VIEW */
          <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/90 text-slate-500 font-semibold border-b border-slate-200/80 uppercase tracking-wider text-[9px] sm:text-[10px]">
                  <th className="px-2.5 py-2 font-bold text-slate-700">Date</th>
                  <th className="px-1.5 sm:px-2 py-2 text-center font-bold text-slate-800">Total</th>
                  <th className="px-1.5 sm:px-2 py-2 text-center font-bold text-emerald-700">OT</th>
                  <th className="px-1 sm:px-1.5 py-2 text-center font-bold text-slate-600">Inc</th>
                  <th className="px-1.5 sm:px-2 py-2 text-center font-bold text-indigo-700">Earnings</th>
                  <th className="px-1.5 sm:px-2 py-2 text-center text-slate-500">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayedDaysList.map((entry) => {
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
                        isSundayWorked
                          ? 'bg-emerald-50/45 hover:bg-emerald-50/75'
                          : isSun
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
                      <td className="px-2.5 py-2 whitespace-nowrap text-[11px]">
                        <div className="flex flex-col items-start leading-tight">
                          <span
                            className={`font-mono text-[11px] font-bold ${
                              isSundayWorked
                                ? 'text-emerald-700'
                                : isSun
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
                            <div className="flex flex-wrap items-center gap-1 mt-0.5">
                              {isManualLev && (
                                <span className="px-1 py-0.2 rounded text-[7px] font-bold bg-rose-100 text-rose-800 border border-rose-200 uppercase">
                                  Leave
                                </span>
                              )}
                              {isManualHol && (
                                <span className="px-1 py-0.2 rounded text-[7px] font-bold bg-amber-100 text-amber-800 border border-amber-200 uppercase">
                                  Holiday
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
                      <td className={`px-1.5 sm:px-2 py-2 text-center font-mono font-bold tabular-nums text-[11px] ${
                        isHalfDay ? 'text-orange-900 font-extrabold' : 'text-slate-900'
                      }`}>
                        {isSaved ? (isSun || isManualHol ? `${entry.totalDuration} (Ref)` : entry.totalDuration) : '-'}
                      </td>
                      <td className="px-1.5 sm:px-2 py-2 text-center font-mono font-bold tabular-nums text-[11px]">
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
                            {otFormatted}
                          </span>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>
                      <td className="px-1 sm:px-1.5 py-2 text-center font-mono font-bold tabular-nums text-[10px]">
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
                      <td className="px-1.5 sm:px-2 py-2 text-center font-mono font-bold tabular-nums text-[10px]">
                        {isSaved ? (
                          <button
                            type="button"
                            onClick={() => {
                              const isOffDay = isSun || isManualHol;
                              const totals = calculateTotalDuration(entry.sections);
                              const baseAmt = isOffDay ? (isSun && totals.totalMinutes > 0 ? perDaySalary : 0) : (isHalfDay ? perDaySalary / 2 : perDaySalary);
                              const otMins = isOffDay ? 0 : (isHalfDay ? (totals.totalMinutes > halfDutyMinsThreshold ? totals.totalMinutes - halfDutyMinsThreshold : 0) : (totals.totalMinutes >= dutyMins ? totals.totalMinutes - dutyMins : 0));
                              const otPay = otMins * perMinuteRate;
                              const earlyInc = getEffectiveEarlyInc(entry, isHalfDay);
                              const earnings = getDayEarnings(entry, isSaved, isHalfDay, isSun, isManualHol, isManualLev);
                              setEarningsModalData({
                                dayNumber: entry.dayNumber,
                                dateStr: dateDisplay,
                                baseAmt,
                                otPay,
                                earlyInc,
                                totalEarnings: earnings,
                              });
                            }}
                            className="px-2 py-0.5 rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition-colors cursor-pointer"
                            title="Click for earnings breakdown"
                          >
                            ₹{Math.round(getDayEarnings(entry, isSaved, isHalfDay, isSun, isManualHol, isManualLev)).toLocaleString()}
                          </button>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>
                      <td className="px-1.5 sm:px-2 py-2 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-0.5 sm:gap-1">
                          <button
                            type="button"
                            onClick={() => onLoadDayRecordToSheet(entry)}
                            className="p-1 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                            title="Load record into editor"
                          >
                            <Upload className="w-3 h-3" />
                          </button>
                          {isSaved && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteDayRecord(Number(entry.dayNumber));
                              }}
                              className="p-1.5 sm:p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 active:bg-rose-100 rounded-lg cursor-pointer transition-colors"
                              title="Delete record"
                              aria-label={`Delete record for day ${entry.dayNumber}`}
                            >
                              <Trash2 className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* WEEKLY WORKING HOURS SUMMARY (INSIDE MONTHLY LOG) */}
        <div className="mt-3 pt-3 border-t border-slate-200/80 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-indigo-50 border border-indigo-200/70 text-indigo-600 flex items-center justify-center shrink-0">
                <Clock className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-900 leading-none">
                  Weekly Working Hours
                </h3>
                <span className="text-[10px] text-slate-500 block mt-0.5 break-words leading-snug">
                  Sun–Sat · {activeWeeks.length}/{weeklySummaries.length} active wks
                </span>
              </div>
            </div>

            <span className="text-[10px] font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-200/70 px-2 py-0.5 rounded-lg tabular-nums shrink-0">
              Avg: {formatTotalMinutes(avgWeeklyMinutes)}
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
                      ? 'bg-indigo-50/45 border-indigo-300/90 ring-1 ring-indigo-500/15'
                      : hasWorked
                      ? 'bg-white sm:bg-slate-50/80 border-slate-200/85'
                      : 'bg-slate-50/45 border-slate-200/60'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-700">
                          Wk {week.weekNumber}
                        </span>
                        {week.isCurrentWeek && (
                          <span className="text-[8px] font-mono font-bold uppercase px-1 py-0.2 rounded bg-indigo-600 text-white">
                            Now
                          </span>
                        )}
                      </div>
                      <span className="text-[9px] font-mono text-slate-500 shrink-0">
                        {week.dateRangeLabel}
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-baseline justify-between gap-1">
                      <span
                        className={`font-mono font-extrabold text-xs sm:text-sm tabular-nums tracking-tight ${
                          hasWorked ? 'text-slate-900' : 'text-slate-400'
                        }`}
                      >
                        {week.workedFormatted}
                      </span>
                      <span className="text-[9px] font-mono font-semibold text-slate-500 tabular-nums">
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
                            progressPct >= 100 ? 'fill-emerald-500' : 'fill-indigo-600'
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
                        {week.netOtMinutes === 0 ? '00:00' : week.netOtFormatted}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200 p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-display text-base font-bold text-slate-900">
                Earnings Breakdown — {earningsModalData.dateStr}
              </h3>
              <button
                type="button"
                onClick={() => setEarningsModalData(null)}
                className="p-1 text-slate-400 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="space-y-2.5 font-mono text-xs">
              <div className="flex items-center justify-between py-1 border-b border-slate-100">
                <span className="text-slate-600 font-sans">Basic Salary Earnings:</span>
                <span className="font-bold text-slate-900">₹{Math.round(earningsModalData.baseAmt).toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-slate-100">
                <span className="text-slate-600 font-sans">Overtime (OT) Earnings:</span>
                <span className="font-bold text-emerald-700">+₹{Math.round(earningsModalData.otPay).toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-slate-100">
                <span className="text-slate-600 font-sans">Early / Late Incentive:</span>
                <span className={`font-bold ${earningsModalData.earlyInc >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {earningsModalData.earlyInc >= 0 ? `+₹${earningsModalData.earlyInc}` : `-₹${Math.abs(earningsModalData.earlyInc)}`}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t-2 border-slate-200 text-sm font-bold">
                <span className="text-slate-900 font-sans">Total Day Earnings:</span>
                <span className="text-indigo-700">₹{Math.round(earningsModalData.totalEarnings).toLocaleString()}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEarningsModalData(null)}
              className="w-full py-2 bg-slate-900 hover:bg-indigo-600 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </aside>
  );
};
