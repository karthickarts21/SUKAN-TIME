import React, { useEffect, useState } from 'react';
import { DayRecord, TimeEntry } from '../types';
import { getDayOfWeekName, getDaysInMonth, getMonthIndex, getYearFromDate, isPastOrToday, isSunday } from '../utils/dateUtils';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, ClockAlert, Palmtree, UserX } from 'lucide-react';
import { calculateTotalDuration, isLateArrivalAfter940 } from '../utils/timeCalculator';
import { parseDutyHoursToMinutes } from '../utils/salaryCalculator';
import { getCurrentMonthName, MONTHS } from '../utils/storage';

const FULL_MONTH_LABELS: Record<string, string> = {
  JANUARY: 'January',
  FEBRUARY: 'February',
  MARCH: 'March',
  APRIL: 'April',
  MAY: 'May',
  JUNE: 'June',
  JULY: 'July',
  AUGUST: 'August',
  SEPTEMBER: 'September',
  OCTOBER: 'October',
  NOVEMBER: 'November',
  DECEMBER: 'December',
};

const YEAR_OPTIONS = Array.from({ length: 16 }, (_, i) => 2020 + i);

interface DateSelectorProps {
  currentDate: string;
  selectedMonth: string;
  dailyEntries: Record<number, DayRecord>;
  manualHolidays?: number[];
  manualLeaves?: number[];
  manualHalfDays?: number[];
  dailyDutyHours?: string;
  activeSections?: TimeEntry[];
  onSelectDayNumber: (dayNumber: number) => void;
  onSelectMonth?: (month: string, year?: number) => void;
  onToggleHoliday?: (dayNumber: number) => void;
  onToggleLeave?: (dayNumber: number) => void;
  onToggleHalfDay?: (dayNumber: number) => void;
}

export const DateSelector: React.FC<DateSelectorProps> = ({
  currentDate,
  selectedMonth,
  dailyEntries,
  manualHolidays = [],
  manualLeaves = [],
  manualHalfDays = [],
  dailyDutyHours = '08:30',
  activeSections,
  onSelectDayNumber,
  onSelectMonth,
  onToggleHoliday,
  onToggleLeave,
  onToggleHalfDay,
}) => {
  const currentYear = getYearFromDate(currentDate);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState<number>(currentYear);

  useEffect(() => {
    setPickerYear(currentYear);
  }, [currentYear]);

  useEffect(() => {
    if (!isPickerOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('[data-month-year-picker]')) {
        setIsPickerOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsPickerOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isPickerOpen]);

  const monthShortTitle =
    selectedMonth.charAt(0).toUpperCase() + selectedMonth.slice(1, 3).toLowerCase();
  const yearTwoDigit = String(currentYear).slice(-2);
  const currentMonthIdx = MONTHS.indexOf(selectedMonth as (typeof MONTHS)[number]);

  const handlePrevMonth = () => {
    if (!onSelectMonth) return;
    if (currentMonthIdx > 0) {
      onSelectMonth(MONTHS[currentMonthIdx - 1], currentYear);
    } else {
      onSelectMonth(MONTHS[MONTHS.length - 1], currentYear - 1);
    }
  };

  const handleNextMonth = () => {
    if (!onSelectMonth) return;
    if (currentMonthIdx >= 0 && currentMonthIdx < MONTHS.length - 1) {
      onSelectMonth(MONTHS[currentMonthIdx + 1], currentYear);
    } else {
      onSelectMonth(MONTHS[0], currentYear + 1);
    }
  };

  const handlePickMonth = (monthUpper: string) => {
    if (!onSelectMonth) return;
    onSelectMonth(monthUpper, pickerYear);
    setIsPickerOpen(false);
  };

  const handleJumpToCurrentMonth = () => {
    if (!onSelectMonth) return;
    const realMonth = getCurrentMonthName();
    const realYear = new Date().getFullYear();
    setPickerYear(realYear);
    onSelectMonth(realMonth, realYear);
    setIsPickerOpen(false);
  };

  const totalDaysInMonth = getDaysInMonth(selectedMonth, currentYear);
  const monthIdx = getMonthIndex(selectedMonth);
  const firstDayOfWeekIndex = new Date(currentYear, monthIdx, 1).getDay(); // 0 = Sunday, 1 = Monday...
  const dutyMins = parseDutyHoursToMinutes(dailyDutyHours);
  const halfDutyMinsThreshold = Math.floor(dutyMins / 2); // 255 mins = 4h 15m for 8.5h duty

  // Determine current active day number (clamped to month's total days)
  const currentDayNum = (() => {
    if (currentDate) {
      const parts = currentDate.split('-');
      if (parts.length === 3) {
        const d = parseInt(parts[2], 10);
        if (d >= 1 && d <= totalDaysInMonth) return d;
        if (d > totalDaysInMonth) return totalDaysInMonth;
      }
    }
    return 1;
  })();

  const isCurrentSunday = isSunday(currentDayNum, selectedMonth, currentYear);
  const isCurrentManualHoliday = manualHolidays.includes(currentDayNum);
  const isCurrentManualLeave = manualLeaves.includes(currentDayNum);
  const isCurrentManualHalf = manualHalfDays.includes(currentDayNum);

  const currentDayRecord = dailyEntries[currentDayNum];
  const currentSectionsToUse = currentDayRecord?.sections || activeSections;

  const isCurrentHalfDay = !isCurrentSunday && !isCurrentManualHoliday && !isCurrentManualLeave && (
    isCurrentManualHalf || (!!currentSectionsToUse && (() => {
      const totals = calculateTotalDuration(currentSectionsToUse);
      return totals.totalMinutes > 0 && totals.totalMinutes <= halfDutyMinsThreshold;
    })())
  );

  const isCurrentLate = !isCurrentSunday && !isCurrentManualHoliday && !isCurrentManualLeave && (
    !!currentSectionsToUse && isLateArrivalAfter940(currentSectionsToUse)
  );

  const isCurrentSundayWorked = isCurrentSunday && (
    !!currentDayRecord || (!!currentSectionsToUse && currentSectionsToUse.some(
      (s) => (typeof s.startTime === 'string' && s.startTime.trim() !== '') || (typeof s.endTime === 'string' && s.endTime.trim() !== '')
    ))
  );

  const savedCount = Object.keys(dailyEntries).length;

  return (
    <div className="w-full p-3.5 bg-white border border-slate-200/80 rounded-2xl shadow-2xs">
      <div className="flex items-center justify-between mb-2.5 px-0.5 flex-wrap gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold tracking-wide text-slate-700">
            Day Selector
          </span>
          {isCurrentSunday && (
            <span
              className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold border ${
                isCurrentSundayWorked
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-sky-50 text-sky-800 border-sky-200'
              }`}
            >
              Sunday (Holiday){isCurrentSundayWorked ? ' · Worked' : ''}
            </span>
          )}
          {isCurrentManualHoliday && !isCurrentSunday && (
            <span className="px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 flex items-center gap-1">
              <Palmtree className="w-3 h-3 text-amber-600" />
              <span>Manual Holiday</span>
            </span>
          )}
          {isCurrentManualLeave && !isCurrentSunday && !isCurrentManualHoliday && (
            <span className="px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-rose-50 text-rose-800 border border-rose-200 flex items-center gap-1">
              <UserX className="w-3 h-3 text-rose-600" />
              <span>Unpaid Leave</span>
            </span>
          )}
          {isCurrentHalfDay && (
            <span className="px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-orange-50 text-orange-900 border border-orange-200 flex items-center gap-1">
              <span>½ Half Day</span>
            </span>
          )}
          {isCurrentLate && (
            <span className="px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-violet-50 text-violet-800 border border-violet-200 flex items-center gap-1">
              <ClockAlert className="w-3 h-3 text-violet-600" />
              <span>Late (&gt;9:40 AM)</span>
            </span>
          )}
        </div>

        {/* RIGHT SIDE: Holiday Icon + < Dec 26 > Month/Year Switcher */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Mark Holiday (Keep Holiday icon; Manual Leave add icon removed) */}
          {!isCurrentSunday && onToggleHoliday && (
            <button
              type="button"
              onClick={() => onToggleHoliday(currentDayNum)}
              className={`w-8 h-8 rounded-xl transition-all flex items-center justify-center cursor-pointer shrink-0 ${
                isCurrentManualHoliday
                  ? 'bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300'
                  : 'bg-slate-50 hover:bg-amber-50 text-slate-600 hover:text-amber-800 border border-slate-200 hover:border-amber-200'
              }`}
              title={
                isCurrentManualHoliday
                  ? `Day ${currentDayNum}: Holiday Marked (Click to Remove)`
                  : `Day ${currentDayNum}: Mark as Holiday`
              }
              aria-label={
                isCurrentManualHoliday
                  ? `Remove Day ${currentDayNum} from holidays`
                  : `Mark Day ${currentDayNum} as a Holiday`
              }
            >
              <Palmtree
                className={`w-4 h-4 ${
                  isCurrentManualHoliday ? 'text-amber-700' : 'text-slate-500'
                }`}
              />
            </button>
          )}

          {/* < [Dec 26] > MONTH & FULL YEAR SWITCHER */}
          {onSelectMonth && (
            <div className="relative flex items-center gap-1 shrink-0" data-month-year-picker="true">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="w-8 h-8 rounded-xl bg-slate-50 hover:bg-indigo-50 active:bg-indigo-100 border border-slate-200/90 hover:border-indigo-300 text-slate-700 hover:text-indigo-700 flex items-center justify-center transition-all cursor-pointer shadow-2xs"
                title="Previous Month"
                aria-label="Previous Month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setPickerYear(currentYear);
                  setIsPickerOpen((prev) => !prev);
                }}
                className={`h-8 px-2.5 rounded-xl border font-mono text-xs font-extrabold tracking-tight flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap shadow-2xs ${
                  isPickerOpen
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-slate-50 hover:bg-indigo-50 text-slate-900 hover:text-indigo-700 border-slate-200/90 hover:border-indigo-300'
                }`}
                title="Select Full Month & Year"
                aria-expanded={isPickerOpen}
                aria-haspopup="dialog"
              >
                <span>
                  {monthShortTitle} {yearTwoDigit}
                </span>
                <ChevronDown
                  className={`w-3 h-3 transition-transform duration-150 ${
                    isPickerOpen ? 'rotate-180 text-indigo-100' : 'text-slate-400'
                  }`}
                />
              </button>

              <button
                type="button"
                onClick={handleNextMonth}
                className="w-8 h-8 rounded-xl bg-slate-50 hover:bg-indigo-50 active:bg-indigo-100 border border-slate-200/90 hover:border-indigo-300 text-slate-700 hover:text-indigo-700 flex items-center justify-center transition-all cursor-pointer shadow-2xs"
                title="Next Month"
                aria-label="Next Month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              {isPickerOpen && (
                <div
                  className="absolute right-0 top-full mt-2 w-72 sm:w-80 bg-white border border-slate-200/90 rounded-2xl shadow-[0_14px_38px_-10px_rgba(15,23,42,0.22)] p-3.5 z-50 space-y-3"
                  role="dialog"
                  aria-label="Select Month and Year"
                >
                  {/* FULL YEAR SELECTOR ROW */}
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                    <button
                      type="button"
                      onClick={() => setPickerYear((y) => Math.max(2020, y - 1))}
                      className="w-8 h-8 rounded-xl bg-slate-50 hover:bg-indigo-50 border border-slate-200/85 text-slate-600 hover:text-indigo-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      aria-label="Previous Year"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    <div className="relative flex-1 flex items-center bg-slate-50 hover:bg-white border border-slate-200/90 focus-within:border-indigo-500 rounded-xl px-3 h-8">
                      <Calendar className="w-3.5 h-3.5 text-indigo-600 mr-2 shrink-0" />
                      <select
                        value={pickerYear}
                        onChange={(e) => setPickerYear(parseInt(e.target.value, 10))}
                        className="appearance-none bg-transparent w-full text-center pr-4 font-mono text-xs font-extrabold text-slate-900 focus:outline-none cursor-pointer"
                        aria-label="Select Full Year"
                      >
                        {YEAR_OPTIONS.map((yr) => (
                          <option key={yr} value={yr}>
                            {yr}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 pointer-events-none" />
                    </div>

                    <button
                      type="button"
                      onClick={() => setPickerYear((y) => Math.min(2035, y + 1))}
                      className="w-8 h-8 rounded-xl bg-slate-50 hover:bg-indigo-50 border border-slate-200/85 text-slate-600 hover:text-indigo-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      aria-label="Next Year"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  {/* FULL MONTH GRID (12 FULL MONTH NAMES) */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {MONTHS.map((m) => {
                      const isSelected = m === selectedMonth && pickerYear === currentYear;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => handlePickMonth(m)}
                          className={`py-2 px-1.5 rounded-xl text-[11px] font-semibold transition-all cursor-pointer break-words leading-snug ${
                            isSelected
                              ? 'bg-indigo-600 text-white font-bold shadow-xs'
                              : 'bg-slate-50/90 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 border border-slate-200/75 hover:border-indigo-200'
                          }`}
                        >
                          {FULL_MONTH_LABELS[m] || m}
                        </button>
                      );
                    })}
                  </div>

                  {/* FOOTER QUICK ACTIONS */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleJumpToCurrentMonth}
                      className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                    >
                      Current Month
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsPickerOpen(false)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold transition-colors cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <span className="text-[11px] font-mono text-slate-400 font-semibold ml-0.5 hidden sm:inline tabular-nums">
            {savedCount}/{totalDaysInMonth}
          </span>
        </div>
      </div>

      {/* Mobile View Top Header Box for Weekdays (Starting from SUN) */}
      <div className="grid grid-cols-7 gap-1 mb-1.5 sm:hidden text-center">
        {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map((dayName, idx) => (
          <div
            key={dayName}
            className={`py-1.5 text-[10px] font-bold tracking-wider rounded-lg border ${
              idx === 0
                ? 'bg-sky-50 text-sky-700 border-sky-200/80'
                : 'bg-slate-50 text-slate-500 border-slate-200/70'
            }`}
          >
            {dayName}
          </div>
        ))}
      </div>

      {/* Grid of Day buttons: 1 to 31 */}
      <div className="grid grid-cols-7 sm:grid-cols-11 md:grid-cols-16 lg:grid-cols-31 gap-1">
        {/* Empty offset slots on mobile view so Day 1 aligns under its actual weekday column */}
        {Array.from({ length: firstDayOfWeekIndex }).map((_, idx) => (
          <div
            key={`empty-offset-${idx}`}
            className="sm:hidden min-h-[44px] rounded-xl border border-slate-100/80 bg-slate-50/40"
          />
        ))}

        {Array.from({ length: totalDaysInMonth }, (_, i) => i + 1).map((day) => {
          const isSelected = day === currentDayNum;
          const entry = dailyEntries[day];
          const hasSavedData = !!entry;
          const isSun = isSunday(day, selectedMonth, currentYear);
          const isManualHol = manualHolidays.includes(day);
          const sectionsToUse = entry ? entry.sections : (isSelected && activeSections ? activeSections : undefined);
          const hasTime = !!sectionsToUse && sectionsToUse.some(
            (s) => (typeof s.startTime === 'string' && s.startTime.trim() !== '') || (typeof s.endTime === 'string' && s.endTime.trim() !== '')
          );

          const isPastOrCurr = isPastOrToday(day, selectedMonth, currentYear);
          const isManualLev = !isSun && !isManualHol && isPastOrCurr && (manualLeaves.includes(day) || !hasTime);
          const isManualHalf = manualHalfDays.includes(day) || !!entry?.isHalfDay;

          // Check if Sunday has time entered or saved
          const isSundayWorked = isSun && (hasTime || hasSavedData);

          // Calculate if this day is Half Day or Late
          let isHalfDay = false;
          let isLate = false;
          if (!isSun && !isManualHol && !isManualLev) {
            if (sectionsToUse) {
              const totals = calculateTotalDuration(sectionsToUse);
              isHalfDay = isManualHalf || (totals.totalMinutes > 0 && totals.totalMinutes <= halfDutyMinsThreshold);
              isLate = isLateArrivalAfter940(sectionsToUse);
            } else if (isManualHalf) {
              isHalfDay = true;
            }
          }

          // Distinct color logic for Day Selector:
          // Sunday with time entered -> distinct Emerald Green
          // Sunday without time entered -> distinct Blue theme
          // Half Day has a distinct rich orange color
          // Late (>9:40 AM) has purple background with "Late" badge
          // Selected days keep distinct color styling with ring highlight
          const colorClasses = (() => {
            if (isSelected) {
              if (isSun) {
                if (isSundayWorked) {
                  return 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-500 ring-offset-1';
                }
                return 'bg-sky-600 text-white shadow-sm ring-2 ring-sky-500 ring-offset-1';
              }
              if (isManualHol) return 'bg-amber-600 text-white shadow-sm ring-2 ring-amber-500 ring-offset-1';
              if (isManualLev) return 'bg-rose-600 text-white shadow-sm ring-2 ring-rose-500 ring-offset-1';
              if (isHalfDay) return 'bg-orange-500 text-white shadow-sm ring-2 ring-orange-500 ring-offset-1';
              if (isLate) return 'bg-violet-600 text-white shadow-sm ring-2 ring-violet-500 ring-offset-1';
              if (hasSavedData) return 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-500 ring-offset-1';
              return 'bg-indigo-600 text-white shadow-sm ring-2 ring-indigo-500 ring-offset-1';
            }

            if (isSun) {
              if (isSundayWorked) {
                return 'bg-emerald-50 text-emerald-950 border-2 border-emerald-500 hover:bg-emerald-100 shadow-2xs font-bold';
              }
              return 'bg-sky-50/80 text-sky-800 border border-sky-200 hover:bg-sky-100 hover:text-sky-950';
            }
            if (isManualHol) {
              return hasSavedData
                ? 'bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100'
                : 'bg-amber-50/60 text-amber-800 border border-amber-200/90 hover:bg-amber-100 hover:text-amber-950';
            }
            if (isManualLev) {
              return hasSavedData
                ? 'bg-rose-100/90 text-rose-950 border border-rose-300 hover:bg-rose-200'
                : 'bg-rose-50/75 text-rose-800 border border-rose-200/90 hover:bg-rose-100 hover:text-rose-950';
            }
            if (isHalfDay) {
              return 'bg-orange-50 text-orange-950 border-2 border-orange-400 hover:bg-orange-100 shadow-2xs';
            }
            if (isLate) {
              return 'bg-violet-50 text-violet-950 border-2 border-violet-400 hover:bg-violet-100 shadow-2xs';
            }
            if (hasSavedData) {
              return 'bg-emerald-50/85 text-emerald-900 border border-emerald-300/90 hover:bg-emerald-100';
            }
            return 'bg-slate-50/70 text-slate-600 border border-slate-200/75 hover:bg-white hover:border-indigo-300 hover:text-slate-900';
          })();

          return (
            <button
              key={day}
              type="button"
              onClick={() => onSelectDayNumber(day)}
              onContextMenu={(e) => {
                e.preventDefault();
                if (!isSun && onToggleHoliday) {
                  onToggleHoliday(day);
                }
              }}
              className={`relative py-1 px-0.5 min-h-[46px] text-xs font-mono font-semibold rounded-xl transition-all duration-150 flex flex-col items-center justify-center cursor-pointer ${colorClasses}`}
              title={
                isSun
                  ? `Day ${day}: Sunday (Holiday)${isSundayWorked ? ` - Worked${hasSavedData ? ` (${entry.totalDuration})` : ''}` : ''}`
                  : isManualHol
                  ? `Day ${day}: Manual Holiday${hasSavedData ? ` - Logged (${entry.totalDuration})` : ''}`
                  : isManualLev
                  ? `Day ${day}: Unpaid Leave Marked${hasSavedData ? ` - Logged (${entry.totalDuration})` : ''}`
                  : isHalfDay
                  ? `Day ${day}: Half Day Shift${hasSavedData ? ` (${entry.totalDuration})` : ''}${isLate ? ' - Late Arrival' : ''}`
                  : isLate
                  ? `Day ${day}: Late Arrival (Started after 9:40 AM)${hasSavedData ? ` - Logged (${entry.totalDuration})` : ''}`
                  : hasSavedData
                  ? `Day ${day}: Logged (${entry.totalDuration})`
                  : `Day ${day}: No record`
              }
            >
              <span className="font-bold text-xs leading-none">{day}</span>
              <span
                className={`hidden sm:inline text-[9px] leading-none font-sans font-semibold uppercase tracking-tighter mt-0.5 ${
                  isSelected
                    ? 'text-white/90'
                    : isSun
                    ? isSundayWorked
                      ? 'text-emerald-800 font-bold'
                      : 'text-sky-700 font-bold'
                    : 'text-slate-500'
                }`}
              >
                {getDayOfWeekName(day, selectedMonth, currentYear)}
              </span>

              {/* Sunday tag on mobile */}
              {isSun && (
                <span
                  className={`sm:hidden text-[8px] leading-tight font-sans font-bold uppercase tracking-tighter ${
                    isSelected
                      ? 'text-white/90'
                      : isSundayWorked
                      ? 'text-emerald-800 font-bold'
                      : 'text-sky-700'
                  }`}
                >
                  Sun
                </span>
              )}

              {/* Manual Holiday tag */}
              {!isSun && isManualHol && (
                <span
                  className={`text-[8px] leading-tight font-sans font-bold uppercase tracking-tighter ${
                    isSelected ? 'text-amber-100' : 'text-amber-800'
                  }`}
                >
                  Hol
                </span>
              )}

              {/* Manual Leave tag */}
              {!isSun && !isManualHol && isManualLev && (
                <span
                  className={`text-[8px] leading-tight font-sans font-bold uppercase tracking-tighter ${
                    isSelected ? 'text-rose-100' : 'text-rose-700'
                  }`}
                >
                  Leave
                </span>
              )}

              {/* Half Day tag - distinct badge */}
              {!isSun && !isManualHol && !isManualLev && isHalfDay && !isLate && (
                <span
                  className={`text-[8px] leading-tight font-sans font-bold uppercase tracking-tighter ${
                    isSelected ? 'text-orange-100' : 'text-orange-900 font-extrabold'
                  }`}
                >
                  Half
                </span>
              )}

              {/* Late arrival tag (> 9:40 AM) */}
              {!isSun && !isManualHol && !isManualLev && !isHalfDay && isLate && (
                <span
                  className={`text-[8px] leading-tight font-sans font-bold uppercase tracking-tighter ${
                    isSelected ? 'text-violet-100' : 'text-violet-800 font-extrabold'
                  }`}
                >
                  Late
                </span>
              )}

              {/* Both Half Day and Late */}
              {!isSun && !isManualHol && !isManualLev && isHalfDay && isLate && (
                <span
                  className={`text-[7px] leading-tight font-sans font-bold uppercase tracking-tighter ${
                    isSelected ? 'text-orange-100' : 'text-orange-950 font-extrabold'
                  }`}
                >
                  ½ Late
                </span>
              )}

              {/* Saved indicator dot for normal saved days and worked Sundays */}
              {hasSavedData && (!isSun || isSundayWorked) && !isManualHol && !isManualLev && !isHalfDay && !isLate && (
                <span
                  className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                    isSelected ? 'bg-emerald-300' : 'bg-emerald-600'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Manual Holidays, Leaves & Half Days Quick Chips if any are marked */}
      {(manualHolidays.length > 0 || manualLeaves.length > 0 || manualHalfDays.length > 0) && (
        <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center gap-3 flex-wrap">
          {manualHolidays.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900 flex items-center gap-1">
                <Palmtree className="w-3 h-3 text-amber-600" />
                <span>Holidays:</span>
              </span>
              {manualHolidays.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onToggleHoliday && onToggleHoliday(d)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-mono font-semibold bg-amber-50 hover:bg-rose-50 text-amber-900 hover:text-rose-700 border border-amber-200 hover:border-rose-300 transition-colors cursor-pointer"
                  title={`Click to unmark Day ${d} as Holiday`}
                >
                  <span>Day {d}</span>
                  <span className="text-[9px] text-slate-400">×</span>
                </button>
              ))}
            </div>
          )}

          {manualLeaves.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-900 flex items-center gap-1">
                <UserX className="w-3 h-3 text-rose-600" />
                <span>Unpaid Leaves:</span>
              </span>
              {manualLeaves.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onToggleLeave && onToggleLeave(d)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-mono font-semibold bg-rose-50 hover:bg-slate-100 text-rose-900 hover:text-slate-700 border border-rose-200 hover:border-slate-300 transition-colors cursor-pointer"
                  title={`Click to unmark Day ${d} as Leave`}
                >
                  <span>Day {d}</span>
                  <span className="text-[9px] text-slate-400">×</span>
                </button>
              ))}
            </div>
          )}

          {manualHalfDays.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-bold uppercase tracking-wider text-orange-950 flex items-center gap-1">
                <span className="font-mono text-orange-600">½</span>
                <span>Half Days:</span>
              </span>
              {manualHalfDays.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onToggleHalfDay && onToggleHalfDay(d)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-mono font-semibold bg-orange-50 hover:bg-slate-100 text-orange-950 hover:text-slate-700 border border-orange-200 hover:border-slate-300 transition-colors cursor-pointer"
                  title={`Click to unmark Day ${d} as Half Day`}
                >
                  <span>Day {d}</span>
                  <span className="text-[9px] text-slate-400">×</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
