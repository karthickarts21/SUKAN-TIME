import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  CalendarCheck2,
  CalendarDays,
  Clock,
  Edit3,
  Fuel,
  HandCoins,
  LogIn,
  LogOut,
  Palmtree,
  Sparkles,
  Sun,
  Target,
  TrendingDown,
  TrendingUp,
  UserX,
  Wallet,
} from 'lucide-react';
import { AdvanceLoanItem, AllMonthsData, ExpenseClaimItem, MonthData, SalarySettings } from '../types';
import {
  calculateMonthlySalary,
  calculateWeeklyWorkingHours,
  parseDutyHoursToMinutes,
} from '../utils/salaryCalculator';
import {
  calculateEarlyIncentive,
  calculateElapsedMinutesSince,
  calculateTotalDuration,
  findActiveOpenSessionIndex,
  findNextEmptySessionIndex,
  formatSignedOtMinutes,
  formatTotalMinutes,
  getCurrent12HourTime,
} from '../utils/timeCalculator';
import { getYearFromDate, isSunday } from '../utils/dateUtils';
import {
  createDefaultMonthData,
  getAdvanceLoanRemaining,
  getCurrentMonthName,
  getLocalTodayDateString,
  MONTHS,
} from '../utils/storage';

interface HomeDashboardProps {
  selectedMonth: string;
  monthData: MonthData;
  todayMonthData?: MonthData;
  allMonths: AllMonthsData;
  advanceLoans: AdvanceLoanItem[];
  expenses: ExpenseClaimItem[];
  settings: SalarySettings;
  onPunchInOut: () => void;
  onGoToTodayAttendance: () => void;
  onGoToSalary: () => void;
  onGoToMonthLog: () => void;
  onGoToLoans: () => void;
  onGoToYearly: () => void;
  onGoToPlanner: () => void;
  onGoToExpenses: () => void;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  selectedMonth,
  monthData,
  todayMonthData,
  allMonths,
  advanceLoans,
  expenses,
  settings,
  onPunchInOut,
  onGoToTodayAttendance,
  onGoToSalary,
  onGoToMonthLog,
  onGoToLoans,
  onGoToYearly,
  onGoToPlanner,
  onGoToExpenses,
}) => {
  // Live clock tick every 15s for accurate Punch In / Punch Out time & elapsed duration
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  const salaryCalc = calculateMonthlySalary(selectedMonth, monthData, settings);
  const weeklySummaries = calculateWeeklyWorkingHours(selectedMonth, monthData, settings);

  // Real Today data (used for Punch In / Punch Out so it always tracks today accurately)
  const actualCurrentMonth = getCurrentMonthName();
  const todayDateStr = getLocalTodayDateString();
  const todayDayNum = now.getDate();
  const effectiveTodayMonthData = todayMonthData || (selectedMonth === actualCurrentMonth ? monthData : undefined);
  const todaySections = useMemo(() => {
    if (!effectiveTodayMonthData) return undefined;
    if (effectiveTodayMonthData.date === todayDateStr && Array.isArray(effectiveTodayMonthData.sections)) {
      return effectiveTodayMonthData.sections;
    }
    const todayRec =
      effectiveTodayMonthData.dailyEntries?.[todayDayNum] ||
      effectiveTodayMonthData.dailyEntries?.[String(todayDayNum) as unknown as number];
    return todayRec?.sections;
  }, [effectiveTodayMonthData, todayDateStr, todayDayNum]);

  const openSessionIdx = findActiveOpenSessionIndex(todaySections);
  const nextEmptyIdx = findNextEmptySessionIndex(todaySections);
  const isPunchedIn = openSessionIdx !== -1;
  const openSession = isPunchedIn && todaySections ? todaySections[openSessionIdx] : null;
  const elapsedMinutes = openSession
    ? calculateElapsedMinutesSince(openSession.startTime, openSession.startPeriod, now)
    : 0;
  const now12 = getCurrent12HourTime(now);

  // Determine Today's record if viewing current calendar month, else currently selected day
  const isViewingActualCurrentMonth = selectedMonth === actualCurrentMonth;
  const activeDayNum = isViewingActualCurrentMonth
    ? todayDayNum
    : parseInt(monthData.date?.split('-')[2] || '1', 10) || 1;

  const year = getYearFromDate(monthData.date);
  const monthShort =
    MONTHS.find((m) => m === selectedMonth)?.slice(0, 3) || selectedMonth.slice(0, 3);
  const focusDateLabel = `${String(activeDayNum).padStart(2, '0')} ${monthShort} ${year}`;

  const focusRecord =
    monthData.dailyEntries?.[activeDayNum] || monthData.dailyEntries?.[String(activeDayNum) as any];
  const isFocusSunday = isSunday(activeDayNum, selectedMonth, year);
  const isFocusHoliday = (monthData.manualHolidays || []).includes(activeDayNum);
  const isFocusLeave =
    !isFocusSunday && !isFocusHoliday && (monthData.manualLeaves || []).includes(activeDayNum);

  const dutyMins = parseDutyHoursToMinutes(settings.dailyDutyHours || '08:30');
  const halfDutyMins = Math.floor(dutyMins / 2);

  const focusSections = isViewingActualCurrentMonth && todaySections ? todaySections : focusRecord?.sections;
  const focusTotals = focusSections ? calculateTotalDuration(focusSections) : null;
  const focusWorkedMins = focusTotals?.totalMinutes || 0;
  const focusWorkedFormatted =
    focusWorkedMins > 0
      ? isFocusSunday || isFocusHoliday
        ? `${focusTotals!.totalFormatted} (Ref)`
        : focusTotals!.totalFormatted
      : '00 H 00 M';

  const hasFocusTimes = !!(
    focusSections &&
    focusSections.some(
      (s) =>
        (typeof s.startTime === 'string' && s.startTime.trim() !== '') ||
        (typeof s.endTime === 'string' && s.endTime.trim() !== '')
    )
  );

  const isFocusManualHalf =
    !isFocusSunday &&
    !isFocusHoliday &&
    !isFocusLeave &&
    ((monthData.manualHalfDays || []).includes(activeDayNum) || !!focusRecord?.isHalfDay);

  const isFocusHalf =
    !isFocusSunday &&
    !isFocusHoliday &&
    !isFocusLeave &&
    (isFocusManualHalf || (focusWorkedMins > 0 && focusWorkedMins <= halfDutyMins));

  let focusOtFormatted = '00 H 00 M';
  let focusOtMins = 0;
  if (focusWorkedMins > 0 && !isFocusSunday && !isFocusHoliday && !isFocusLeave) {
    focusOtMins = isFocusHalf ? focusWorkedMins - halfDutyMins : focusWorkedMins - dutyMins;
    focusOtFormatted = formatSignedOtMinutes(focusOtMins);
  }

  const focusEarlyInc =
    focusSections && !isFocusSunday && !isFocusHoliday && !isFocusLeave
      ? isFocusHalf
        ? -150
        : calculateEarlyIncentive(focusSections, dutyMins).amount
      : 0;

  const focusStatusBadge = isPunchedIn
    ? { label: 'Present · Punched In', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
    : isFocusSunday
    ? focusWorkedMins > 0 || hasFocusTimes
      ? { label: 'Sunday · Present', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
      : { label: 'Sunday Off', tone: 'bg-sky-50 text-sky-700 border-sky-200' }
    : isFocusHoliday
    ? focusWorkedMins > 0 || hasFocusTimes
      ? { label: 'Holiday · Present', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
      : { label: 'Holiday', tone: 'bg-amber-50 text-amber-800 border-amber-200' }
    : isFocusHalf
    ? { label: 'Half Day', tone: 'bg-orange-50 text-orange-700 border-orange-200' }
    : isFocusLeave
    ? { label: 'Leave', tone: 'bg-rose-50 text-rose-700 border-rose-200' }
    : focusWorkedMins > 0 || hasFocusTimes
    ? { label: 'Present', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
    : { label: 'Leave', tone: 'bg-rose-50 text-rose-700 border-rose-200' };

  // Quick summaries for Advance & Loan Tracker + Yearly Summary cards
  const loanSummary = useMemo(() => {
    let pending = 0;
    let activeCount = 0;
    for (const item of advanceLoans) {
      const rem = getAdvanceLoanRemaining(item);
      if (rem > 0) {
        pending += rem;
        activeCount++;
      }
    }
    return { pending: Number(pending.toFixed(2)), activeCount };
  }, [advanceLoans]);

  const yearlyPreview = useMemo(() => {
    let ytdNet = 0;
    let activeMonths = 0;
    for (const m of MONTHS) {
      const calc = calculateMonthlySalary(m, allMonths[m] || createDefaultMonthData(), settings);
      if (calc.loggedDaysCount > 0 || calc.totalWorkedMinutes > 0) {
        activeMonths++;
        ytdNet += calc.netSalary;
      }
    }
    return { ytdNet: Number(ytdNet.toFixed(2)), activeMonths };
  }, [allMonths, settings]);

  const expensePreview = useMemo(() => {
    let pending = 0;
    let monthTotal = 0;
    for (const exp of expenses) {
      if (exp.monthName === selectedMonth) {
        monthTotal += exp.amount;
        if (!exp.isClaimed) pending += exp.amount;
      }
    }
    return {
      pending: Number(pending.toFixed(2)),
      monthTotal: Number(monthTotal.toFixed(2)),
    };
  }, [expenses, selectedMonth]);

  const targetSalaryGoal = monthData.salaryData?.targetSalary || 0;
  const targetGoalPct =
    targetSalaryGoal > 0
      ? Math.min(100, Math.round((salaryCalc.netSalary / targetSalaryGoal) * 100))
      : 0;

  // Determine current active week or latest worked week for "This Week Progress"
  const focusWeek =
    weeklySummaries.find((w) => w.isCurrentWeek) ||
    [...weeklySummaries].reverse().find((w) => w.workedMinutes > 0) ||
    weeklySummaries[0];

  const weekProgressPct =
    focusWeek && focusWeek.scheduledMinutes > 0
      ? Math.min(100, Math.round((focusWeek.workedMinutes / focusWeek.scheduledMinutes) * 100))
      : 0;

  const attendanceKpis = [
    {
      label: 'Working Days',
      value: `${salaryCalc.workingDays}`,
      sub: `${selectedMonth.slice(0, 3)} target`,
      tone: 'text-slate-900',
      iconTone: 'bg-slate-100 text-slate-600',
      icon: CalendarDays,
    },
    {
      label: 'Present',
      value: `${salaryCalc.presentDays}`,
      sub: `of ${salaryCalc.workingDays} days`,
      tone: 'text-emerald-700',
      iconTone: 'bg-emerald-50 text-emerald-600',
      icon: CalendarCheck2,
    },
    {
      label: 'Leave',
      value: `${salaryCalc.leaveDays}`,
      sub: salaryCalc.leaveDays <= 2 ? 'Within 2d bonus' : `${salaryCalc.deductedLeaveDays || 0}d deducted`,
      tone: salaryCalc.leaveDays > 0 ? 'text-rose-700' : 'text-slate-800',
      iconTone: salaryCalc.leaveDays > 0 ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-500',
      icon: UserX,
    },
    {
      label: 'Half Days',
      value: `${salaryCalc.halfDaysCount}`,
      sub: salaryCalc.halfDaysCount > 0 ? `₹${salaryCalc.halfDayDeduction} ded.` : 'None this month',
      tone: salaryCalc.halfDaysCount > 0 ? 'text-orange-700' : 'text-slate-800',
      iconTone: salaryCalc.halfDaysCount > 0 ? 'bg-orange-50 text-orange-600' : 'bg-slate-100 text-slate-500',
      icon: Palmtree,
    },
    {
      label: 'Sun / Holiday',
      value: `${salaryCalc.holidayWorkedDays || 0}`,
      sub: 'Worked bonus days',
      tone: (salaryCalc.holidayWorkedDays || 0) > 0 ? 'text-emerald-700' : 'text-sky-700',
      iconTone: (salaryCalc.holidayWorkedDays || 0) > 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-sky-50 text-sky-600',
      icon: Sun,
    },
    {
      label: 'Total OT',
      value: salaryCalc.totalOtFormatted,
      sub: `₹${salaryCalc.otIncentive.toLocaleString()} pay`,
      tone: 'text-indigo-700',
      iconTone: 'bg-indigo-50 text-indigo-600',
      icon: Clock,
    },
  ];

  return (
    <div className="w-full flex flex-col gap-3">
      {/* ROW 1: TODAY'S STATUS (WITH 1-TAP PUNCH IN/OUT) + NET SALARY SNAPSHOT (EQUAL HEIGHT) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-stretch">
        {/* 1. TODAY'S STATUS CARD */}
        <section className="bg-white border border-slate-200/85 rounded-2xl p-3.5 shadow-2xs flex flex-col justify-between gap-3 h-full">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200/70 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  {isViewingActualCurrentMonth ? "Today's Status" : 'Selected Day Status'}
                </span>
                <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 leading-tight break-words">
                  {focusDateLabel}
                </h2>
              </div>
            </div>

            <span
              className={`px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider border shrink-0 whitespace-nowrap ${focusStatusBadge.tone}`}
            >
              {focusStatusBadge.label}
            </span>
          </div>

          {/* LIVE PUNCHED-IN STRIP (ONLY WHEN AN OPEN SESSION IS ACTIVE) */}
          {isPunchedIn && openSession && (
            <div className="px-3 py-2 rounded-xl bg-emerald-50/90 border border-emerald-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-emerald-800 break-words">
                Session {openSessionIdx + 1} · In {openSession.startTime} {openSession.startPeriod}
              </span>
              <span className="font-mono font-extrabold text-emerald-700 tabular-nums whitespace-nowrap shrink-0">
                Live {formatTotalMinutes(elapsedMinutes)}
              </span>
            </div>
          )}

          {/* 3 EQUAL METRIC BOXES */}
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-slate-50/90 border border-slate-200/75 rounded-xl p-2.5 flex flex-col justify-between">
              <span className="text-[10px] font-semibold text-slate-500">Worked</span>
              <span className="font-mono font-extrabold text-[11px] sm:text-sm text-slate-900 tabular-nums mt-1 break-words leading-snug">
                {focusWorkedFormatted}
              </span>
            </div>

            <div className="bg-slate-50/90 border border-slate-200/75 rounded-xl p-2.5 flex flex-col justify-between">
              <span className="text-[10px] font-semibold text-slate-500">Overtime</span>
              <span
                className={`font-mono font-extrabold text-[11px] sm:text-sm tabular-nums mt-1 break-words leading-snug ${
                  focusOtMins > 0
                    ? 'text-emerald-700'
                    : focusOtMins < 0
                    ? 'text-rose-600'
                    : 'text-slate-600'
                }`}
              >
                {focusOtFormatted}
              </span>
            </div>

            <div className="bg-slate-50/90 border border-slate-200/75 rounded-xl p-2.5 flex flex-col justify-between">
              <span className="text-[10px] font-semibold text-slate-500">Early Inc</span>
              <span
                className={`font-mono font-extrabold text-xs sm:text-sm tabular-nums mt-1 inline-flex items-center gap-1 ${
                  focusEarlyInc > 0
                    ? 'text-emerald-700'
                    : focusEarlyInc < 0
                    ? 'text-rose-600'
                    : 'text-slate-400'
                }`}
              >
                {focusEarlyInc > 0 && <TrendingUp className="w-3 h-3 shrink-0" />}
                {focusEarlyInc < 0 && <TrendingDown className="w-3 h-3 shrink-0" />}
                <span>
                  {focusEarlyInc > 0
                    ? `+₹${focusEarlyInc}`
                    : focusEarlyInc < 0
                    ? `-₹${Math.abs(focusEarlyInc)}`
                    : '₹0'}
                </span>
              </span>
            </div>
          </div>

          {/* 1-TAP PUNCH IN / PUNCH OUT + EDIT BUTTON */}
          {isPunchedIn ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onPunchInOut}
                className="flex-1 py-2.5 px-4 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white rounded-xl text-xs font-bold tracking-wide transition-all shadow-sm shadow-rose-600/20 flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span className="font-mono tabular-nums">
                  Punch Out · {now12.time} {now12.period}
                </span>
              </button>
              <button
                type="button"
                onClick={onGoToTodayAttendance}
                className="py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                title="Edit today's sessions manually"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            </div>
          ) : nextEmptyIdx !== -1 ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onPunchInOut}
                className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-xl text-xs font-bold tracking-wide transition-all shadow-sm shadow-emerald-600/20 flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span className="font-mono tabular-nums">
                  Punch In · {now12.time} {now12.period}
                </span>
              </button>
              <button
                type="button"
                onClick={onGoToTodayAttendance}
                className="py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                title="Edit today's sessions manually"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onGoToTodayAttendance}
              className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-xl text-xs font-bold tracking-wide transition-all shadow-sm shadow-indigo-600/20 flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <span>All 4 Sessions Logged · Edit Today</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </section>

        {/* 2. NET SALARY SNAPSHOT CARD */}
        <section className="bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 border border-slate-800 rounded-2xl p-3.5 shadow-md shadow-slate-900/10 text-white flex flex-col justify-between gap-3 h-full">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                <span>{selectedMonth} Net Salary</span>
              </span>
              <div className="font-mono font-black text-2xl sm:text-3xl text-emerald-400 tabular-nums tracking-tight leading-none mt-1.5">
                ₹{salaryCalc.netSalary.toLocaleString()}
              </div>
            </div>

            <span className="text-[9px] font-mono uppercase bg-emerald-500/15 text-emerald-300 px-2 py-0.5 rounded-lg font-bold border border-emerald-400/25 shrink-0">
              {salaryCalc.hasLastDayEndTime ? 'FINAL NET' : 'PAYABLE'}
            </span>
          </div>

          {/* 2 EQUAL PAYOUT SPLIT TILES */}
          <div className="grid grid-cols-2 gap-2 font-mono">
            <div className="bg-white/5 px-3 py-2 rounded-xl border border-white/10">
              <span className="text-sky-300/90 block text-[9px] font-bold uppercase tracking-wider">
                🏦 Bank Transfer
              </span>
              <span className="text-sky-300 font-extrabold text-sm tabular-nums mt-0.5 block">
                ₹{salaryCalc.bankTransferAmount.toLocaleString()}
              </span>
            </div>
            <div className="bg-white/5 px-3 py-2 rounded-xl border border-white/10">
              <span className="text-emerald-300/90 block text-[9px] font-bold uppercase tracking-wider">
                💵 Cash in Hand
              </span>
              <span
                className={`font-extrabold text-sm tabular-nums mt-0.5 block ${
                  salaryCalc.cashInHandAmount < 0 ? 'text-rose-400' : 'text-emerald-300'
                }`}
              >
                {salaryCalc.cashInHandAmount < 0
                  ? `-₹${Math.abs(salaryCalc.cashInHandAmount).toLocaleString()}`
                  : `₹${salaryCalc.cashInHandAmount.toLocaleString()}`}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onGoToSalary}
            className="w-full py-2.5 px-4 bg-white/10 hover:bg-white/15 active:bg-white/20 text-white border border-white/15 rounded-xl text-xs font-bold tracking-wide transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Wallet className="w-3.5 h-3.5 text-emerald-400" />
            <span>View Full Salary</span>
          </button>
        </section>
      </div>

      {/* ROW 2: MONTHLY ATTENDANCE OVERVIEW (6 STRICTLY EQUAL KPI CARDS) */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 items-stretch">
        {attendanceKpis.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="bg-white border border-slate-200/85 rounded-2xl p-3.5 shadow-2xs flex flex-col justify-between gap-2 h-full"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 leading-snug break-words">
                  {item.label}
                </span>
                <div
                  className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${item.iconTone}`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </div>
              </div>
              <div>
                <div
                  className={`font-mono font-extrabold text-base sm:text-xl tabular-nums leading-snug tracking-tight break-words ${item.tone}`}
                >
                  {item.value}
                </div>
                <span className="block text-[10px] text-slate-400 font-medium mt-1 leading-snug break-words">
                  {item.sub}
                </span>
              </div>
            </div>
          );
        })}
      </section>

      {/* ROW 3: THIS WEEK PROGRESS (FULL WIDTH, ZERO DUPLICATES) */}
      <section className="bg-white border border-slate-200/85 rounded-2xl p-3.5 shadow-2xs flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200/70 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                This Week Progress
              </h3>
              <span className="text-[11px] text-slate-500 block mt-0.5 leading-snug break-words">
                {focusWeek
                  ? `Week ${focusWeek.weekNumber} · ${focusWeek.dateRangeLabel}`
                  : `${selectedMonth} Weekly Summary`}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onGoToMonthLog}
            className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>All Weeks</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        {focusWeek && (
          <div className="bg-slate-50/90 border border-slate-200/75 rounded-xl p-3 space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <span className="font-mono font-extrabold text-xl text-slate-900 tabular-nums">
                  {focusWeek.workedFormatted}
                </span>
                <span className="text-[11px] font-mono text-slate-500 ml-1.5">
                  / {formatTotalMinutes(focusWeek.scheduledMinutes)}
                </span>
              </div>
              <span className="text-xs font-mono font-bold text-indigo-700 tabular-nums">
                {weekProgressPct}%
              </span>
            </div>

            <div className="w-full h-2 rounded-full overflow-hidden bg-slate-200/90">
              <svg
                viewBox="0 0 100 4"
                preserveAspectRatio="none"
                className="w-full h-full block"
                aria-hidden="true"
              >
                <rect
                  x="0"
                  y="0"
                  width={weekProgressPct}
                  height="4"
                  rx="2"
                  className={`transition-all ${
                    weekProgressPct >= 100 ? 'fill-emerald-500' : 'fill-indigo-600'
                  }`}
                />
              </svg>
            </div>

            <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 pt-0.5">
              <span>
                Days:{' '}
                <strong className="text-slate-800">
                  {focusWeek.workedDays}/{focusWeek.scheduledWorkingDays}d
                </strong>
              </span>
              <span>
                Weekly OT:{' '}
                <strong
                  className={
                    focusWeek.netOtMinutes > 0
                      ? 'text-emerald-700'
                      : focusWeek.netOtMinutes < 0
                      ? 'text-rose-600'
                      : 'text-slate-600'
                  }
                >
                  {focusWeek.netOtMinutes === 0 ? '00:00' : focusWeek.netOtFormatted}
                </strong>
              </span>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
          <span className="text-slate-500 font-medium">Monthly Worked</span>
          <strong className="font-mono text-slate-900 tabular-nums">
            {salaryCalc.totalWorkedFormatted}
          </strong>
        </div>
      </section>

      {/* ROW 4: QUICK FINANCIAL & WORK TOOLS (4 STRICTLY EQUAL CARDS, FULL VISIBLE TEXT) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-stretch">
        <button
          type="button"
          onClick={onGoToPlanner}
          className="h-full bg-white hover:bg-slate-50/90 border border-slate-200/85 hover:border-indigo-200 rounded-2xl p-3.5 shadow-2xs transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/70 flex items-center justify-center shrink-0">
              <Target className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="block font-display text-xs sm:text-sm font-bold text-slate-900 leading-snug break-words">
                Target &amp; OT Planner
              </span>
              <span className="block text-[11px] text-slate-500 leading-snug break-words mt-0.5">
                {targetSalaryGoal > 0
                  ? `Goal ₹${targetSalaryGoal.toLocaleString()} · ${targetGoalPct}% reached`
                  : 'Set monthly target & OT needed'}
              </span>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 shrink-0 transition-colors" />
        </button>

        <button
          type="button"
          onClick={onGoToExpenses}
          className="h-full bg-white hover:bg-slate-50/90 border border-slate-200/85 hover:border-indigo-200 rounded-2xl p-3.5 shadow-2xs transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 border border-sky-200/70 flex items-center justify-center shrink-0">
              <Fuel className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="block font-display text-xs sm:text-sm font-bold text-slate-900 leading-snug break-words">
                Notes &amp; Expense Claim
              </span>
              <span className="block text-[11px] text-slate-500 leading-snug break-words mt-0.5">
                {expensePreview.pending > 0
                  ? `₹${expensePreview.pending.toLocaleString()} pending claim`
                  : expensePreview.monthTotal > 0
                  ? `₹${expensePreview.monthTotal.toLocaleString()} logged this month`
                  : 'Log petrol, travel & daily notes'}
              </span>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 shrink-0 transition-colors" />
        </button>

        <button
          type="button"
          onClick={onGoToLoans}
          className="h-full bg-white hover:bg-slate-50/90 border border-slate-200/85 hover:border-indigo-200 rounded-2xl p-3.5 shadow-2xs transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 border border-amber-200/70 flex items-center justify-center shrink-0">
              <HandCoins className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="block font-display text-xs sm:text-sm font-bold text-slate-900 leading-snug break-words">
                Advance &amp; Loan Tracker
              </span>
              <span className="block text-[11px] text-slate-500 leading-snug break-words mt-0.5">
                {loanSummary.activeCount > 0
                  ? `${loanSummary.activeCount} active · ₹${loanSummary.pending.toLocaleString()} due`
                  : 'Track advances, EMIs & repayments'}
              </span>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 shrink-0 transition-colors" />
        </button>

        <button
          type="button"
          onClick={onGoToYearly}
          className="h-full bg-white hover:bg-slate-50/90 border border-slate-200/85 hover:border-indigo-200 rounded-2xl p-3.5 shadow-2xs transition-all flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200/70 flex items-center justify-center shrink-0">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="block font-display text-xs sm:text-sm font-bold text-slate-900 leading-snug break-words">
                Yearly Summary &amp; Comparison
              </span>
              <span className="block text-[11px] text-slate-500 leading-snug break-words mt-0.5">
                {yearlyPreview.activeMonths > 0
                  ? `${year} YTD ₹${yearlyPreview.ytdNet.toLocaleString()} · ${yearlyPreview.activeMonths} mo`
                  : `Compare months & ${year} annual totals`}
              </span>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 shrink-0 transition-colors" />
        </button>
      </section>
    </div>
  );
};
