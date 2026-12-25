import React, { useMemo } from 'react';
import {
  ArrowRight,
  BarChart3,
  ChevronRight,
  Fuel,
  HandCoins,
  Target,
  Wallet,
} from 'lucide-react';
import { AdvanceLoanItem, AllMonthsData, ExpenseClaimItem, MonthData, SalarySettings } from '../types';
import {
  calculateMonthlySalary,
  calculateWeeklyWorkingHours,
  getEarlyIncentiveOptions,
  getFreeLeaveBonusDays,
  parseDutyHoursToMinutes,
} from '../utils/salaryCalculator';
import {
  calculateEarlyIncentive,
  calculateTotalDuration,
  formatSignedOtMinutes,
  formatTotalMinutes,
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
  onPunchInOut?: () => void;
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
  onGoToTodayAttendance,
  onGoToSalary,
  onGoToMonthLog,
  onGoToLoans,
  onGoToYearly,
  onGoToPlanner,
  onGoToExpenses,
}) => {
  const now = new Date();
  const salaryCalc = calculateMonthlySalary(selectedMonth, monthData, settings);
  const weeklySummaries = calculateWeeklyWorkingHours(selectedMonth, monthData, settings);

  const actualCurrentMonth = getCurrentMonthName();
  const todayDateStr = getLocalTodayDateString();
  const todayDayNum = now.getDate();
  const effectiveTodayMonthData =
    todayMonthData || (selectedMonth === actualCurrentMonth ? monthData : undefined);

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

  const isViewingActualCurrentMonth = selectedMonth === actualCurrentMonth;
  const activeDayNum = isViewingActualCurrentMonth
    ? todayDayNum
    : parseInt(monthData.date?.split('-')[2] || '1', 10) || 1;

  const year = getYearFromDate(monthData.date);
  const monthShort =
    MONTHS.find((m) => m === selectedMonth)?.slice(0, 3) || selectedMonth.slice(0, 3);
  const formattedMonthTitle =
    selectedMonth.charAt(0).toUpperCase() + selectedMonth.slice(1).toLowerCase();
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

  const earlyRules = getEarlyIncentiveOptions(settings);
  const freeLeaveDays = getFreeLeaveBonusDays(settings);

  const focusEarlyInc =
    focusSections && !isFocusSunday && !isFocusHoliday && !isFocusLeave
      ? isFocusHalf
        ? -earlyRules.latePenaltyAmount
        : calculateEarlyIncentive(focusSections, dutyMins, earlyRules).amount
      : 0;

  const focusStatusMeta = isFocusSunday
    ? focusWorkedMins > 0 || hasFocusTimes
      ? { label: 'Sunday Worked', text: 'text-sky-700' }
      : { label: 'Sunday Off', text: 'text-sky-700' }
    : isFocusHoliday
    ? focusWorkedMins > 0 || hasFocusTimes
      ? { label: 'Holiday Worked', text: 'text-emerald-700' }
      : { label: 'Holiday', text: 'text-amber-700' }
    : isFocusHalf
    ? { label: 'Half Day', text: 'text-orange-700' }
    : isFocusLeave
    ? { label: 'Leave', text: 'text-rose-700' }
    : focusWorkedMins > 0 || hasFocusTimes
    ? { label: 'Present', text: 'text-emerald-700' }
    : { label: 'Leave', text: 'text-rose-700' };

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
      sub: `${monthShort} total`,
      tone: 'text-[#090D16]',
    },
    {
      label: 'Present',
      value: `${salaryCalc.presentDays}`,
      sub: `of ${salaryCalc.workingDays} days`,
      tone: 'text-emerald-700',
    },
    {
      label: 'Leave',
      value: `${salaryCalc.leaveDays}`,
      sub:
        salaryCalc.leaveDays < freeLeaveDays
          ? `${Math.max(0, freeLeaveDays - salaryCalc.leaveDays)}d bonus left`
          : `${salaryCalc.deductedLeaveDays || 0}d deducted`,
      tone: salaryCalc.leaveDays > 0 ? 'text-rose-600' : 'text-[#090D16]',
    },
    {
      label: 'Half Days',
      value: `${salaryCalc.halfDaysCount}`,
      sub: salaryCalc.halfDaysCount > 0 ? `₹${salaryCalc.halfDayDeduction} ded.` : 'None',
      tone: salaryCalc.halfDaysCount > 0 ? 'text-orange-600' : 'text-[#090D16]',
    },
    {
      label: 'Sun / Holiday',
      value: `${salaryCalc.holidayWorkedDays || 0}`,
      sub:
        (salaryCalc.holidayWorkedSalary || 0) > 0
          ? `+₹${(salaryCalc.holidayWorkedSalary || 0).toLocaleString()}`
          : 'Bonus days',
      tone: 'text-sky-700',
    },
    {
      label: 'Total OT',
      value: salaryCalc.totalOtFormatted,
      sub: `₹${salaryCalc.otIncentive.toLocaleString()} pay`,
      tone: 'text-[#090D16]',
    },
  ];

  const toolItems = [
    {
      key: 'planner',
      title: 'Target & OT Planner',
      desc:
        targetSalaryGoal > 0
          ? `Goal ₹${targetSalaryGoal.toLocaleString()} · ${targetGoalPct}%`
          : 'Plan OT hours & monthly goal',
      icon: Target,
      onClick: onGoToPlanner,
    },
    {
      key: 'expenses',
      title: 'Expense Claims',
      desc:
        expensePreview.pending > 0
          ? `₹${expensePreview.pending.toLocaleString()} pending`
          : expensePreview.monthTotal > 0
          ? `₹${expensePreview.monthTotal.toLocaleString()} this month`
          : 'Petrol, travel & shift notes',
      icon: Fuel,
      onClick: onGoToExpenses,
    },
    {
      key: 'loans',
      title: 'Advance & Loans',
      desc:
        loanSummary.activeCount > 0
          ? `${loanSummary.activeCount} active · ₹${loanSummary.pending.toLocaleString()} due`
          : 'Track advances & EMIs',
      icon: HandCoins,
      onClick: onGoToLoans,
    },
    {
      key: 'yearly',
      title: 'Yearly Summary',
      desc:
        yearlyPreview.activeMonths > 0
          ? `${year} YTD ₹${yearlyPreview.ytdNet.toLocaleString()}`
          : `Compare ${year} months`,
      icon: BarChart3,
      onClick: onGoToYearly,
    },
  ];

  return (
    <div className="w-full flex flex-col gap-4 sb-fade-up">
      {/* ROW 1: OBSIDIAN NET SALARY HERO + TODAY ACTION CARD */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <section className="lg:col-span-7 sb-hero-obsidian rounded-2xl p-6 sm:p-7 text-white flex flex-col justify-between gap-6 h-full">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
                <span>{formattedMonthTitle} Net Salary</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-emerald-400 font-semibold">
                  {salaryCalc.hasLastDayEndTime ? 'Final' : 'Estimated'}
                </span>
              </div>

              <div className="text-4xl sm:text-[46px] font-extrabold tracking-tight text-white tabular-nums leading-[1.06] mt-2.5">
                ₹{salaryCalc.netSalary.toLocaleString()}
              </div>

              <p className="text-xs text-slate-400 mt-2 tabular-nums">
                Earnings ₹{salaryCalc.totalEarnings.toLocaleString()} · Deductions ₹{salaryCalc.totalDeductions.toLocaleString()}
              </p>
            </div>

            <button
              type="button"
              onClick={onGoToSalary}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/18 text-white border border-white/15 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Wallet className="w-3.5 h-3.5 text-emerald-400" />
              <span>Breakdown</span>
            </button>
          </div>

          <div className="pt-5 border-t border-white/12 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="grid grid-cols-2 divide-x divide-white/12 flex-1 max-w-md">
              <div className="pr-5">
                <span className="text-[11px] font-medium text-slate-400 block">
                  Bank Transfer
                </span>
                <span className="text-lg sm:text-xl font-bold text-white tabular-nums mt-1 block">
                  ₹{salaryCalc.bankTransferAmount.toLocaleString()}
                </span>
              </div>
              <div className="pl-5">
                <span className="text-[11px] font-medium text-slate-400 block">
                  Cash in Hand
                </span>
                <span
                  className={`text-lg sm:text-xl font-bold tabular-nums mt-1 block ${
                    salaryCalc.cashInHandAmount < 0 ? 'text-rose-400' : 'text-emerald-400'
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
              className="sm:hidden w-full py-2.5 px-4 bg-white/12 hover:bg-white/20 text-white border border-white/15 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Wallet className="w-3.5 h-3.5 text-emerald-400" />
              <span>View Breakdown</span>
            </button>
          </div>
        </section>

        {/* TODAY CARD */}
        <section className="lg:col-span-5 sb-card rounded-2xl p-6 flex flex-col justify-between gap-5 h-full">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xs font-medium text-slate-500 block">
                {isViewingActualCurrentMonth ? 'Today' : 'Selected Day'}
              </span>
              <h2 className="text-2xl font-extrabold text-[#090D16] tracking-tight leading-tight mt-1">
                {focusDateLabel}
              </h2>
            </div>

            <span className={`text-xs font-bold pt-1 shrink-0 ${focusStatusMeta.text}`}>
              {focusStatusMeta.label}
            </span>
          </div>

          <div className="grid grid-cols-[1.2fr_1.35fr_0.75fr] divide-x divide-slate-200/80 py-3 border-y border-slate-100">
            <div className="pr-2.5 min-w-0">
              <span className="text-[11px] font-medium text-slate-500 block whitespace-nowrap">Worked</span>
              <span className="text-[12px] sm:text-[13px] lg:text-sm font-bold text-[#090D16] tabular-nums mt-1 block whitespace-nowrap tracking-tight">
                {focusWorkedFormatted}
              </span>
            </div>

            <div className="px-2.5 min-w-0">
              <span className="text-[11px] font-medium text-slate-500 block whitespace-nowrap">Overtime</span>
              <span
                className={`text-[12px] sm:text-[13px] lg:text-sm font-bold tabular-nums mt-1 block whitespace-nowrap tracking-tight ${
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

            <div className="pl-2.5 min-w-0">
              <span className="text-[11px] font-medium text-slate-500 block whitespace-nowrap">Early Inc</span>
              <span
                className={`text-[12px] sm:text-[13px] lg:text-sm font-bold tabular-nums mt-1 block whitespace-nowrap tracking-tight ${
                  focusEarlyInc > 0
                    ? 'text-emerald-700'
                    : focusEarlyInc < 0
                    ? 'text-rose-600'
                    : 'text-slate-400'
                }`}
              >
                {focusEarlyInc > 0
                  ? `+₹${focusEarlyInc}`
                  : focusEarlyInc < 0
                  ? `-₹${Math.abs(focusEarlyInc)}`
                  : '₹0'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onGoToTodayAttendance}
            className="w-full py-3 px-4 sb-btn-primary rounded-xl text-xs font-bold tracking-wide flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <span>{isViewingActualCurrentMonth ? 'Log Today Attendance' : 'Open Attendance'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </section>
      </div>

      {/* ROW 2: CLEAN 6-METRIC ATTENDANCE STRIP */}
      <section className="sb-card rounded-2xl overflow-hidden">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
          {attendanceKpis.map((item, idx) => (
            <div
              key={item.label}
              className={`p-4 sm:p-5 flex flex-col justify-between gap-1.5 ${
                idx % 2 === 1 ? 'border-l border-slate-100 sm:border-l-0' : ''
              }`}
            >
              <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap">{item.label}</span>
              <div className={`text-base sm:text-lg xl:text-xl font-extrabold tabular-nums tracking-tight leading-tight whitespace-nowrap ${item.tone}`}>
                {item.value}
              </div>
              <span className="text-[11px] text-slate-400 tabular-nums whitespace-nowrap">{item.sub}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ROW 3: THIS WEEK + QUICK TOOLS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <section className="lg:col-span-5 sb-card rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-[#090D16]">This Week</h3>
              <span className="text-xs text-slate-500 block mt-0.5 tabular-nums">
                {focusWeek
                  ? `Week ${focusWeek.weekNumber} · ${focusWeek.dateRangeLabel}`
                  : formattedMonthTitle}
              </span>
            </div>

            <button
              type="button"
              onClick={onGoToMonthLog}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>All Weeks</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {focusWeek && (
            <div className="space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <span className="text-2xl font-extrabold text-[#090D16] tabular-nums">
                    {focusWeek.workedFormatted}
                  </span>
                  <span className="text-xs text-slate-400 ml-1.5 tabular-nums">
                    / {formatTotalMinutes(focusWeek.scheduledMinutes)}
                  </span>
                </div>
                <span className="text-xs font-bold text-[#090D16] tabular-nums">
                  {weekProgressPct}%
                </span>
              </div>

              <div className="w-full h-2 rounded-full overflow-hidden bg-slate-100">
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
                    className={`transition-all duration-300 ${
                      weekProgressPct >= 100 ? 'fill-emerald-500' : 'fill-[#090D16]'
                    }`}
                  />
                </svg>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
                <span>
                  Days{' '}
                  <strong className="text-[#090D16]">
                    {focusWeek.workedDays}/{focusWeek.scheduledWorkingDays}
                  </strong>
                </span>
                <span>
                  OT{' '}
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

          <div className="flex items-center justify-between pt-3.5 border-t border-slate-100 text-xs">
            <span className="text-slate-500">Monthly Worked</span>
            <strong className="font-bold text-[#090D16] tabular-nums">
              {salaryCalc.totalWorkedFormatted}
            </strong>
          </div>
        </section>

        <section className="lg:col-span-7 sb-card rounded-2xl overflow-hidden grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 divide-slate-100">
          {toolItems.map((tool, index) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.key}
                type="button"
                onClick={tool.onClick}
                className={`p-5 hover:bg-[#F7F9FC] transition-colors flex items-center justify-between gap-3 text-left cursor-pointer group ${
                  index === 1 || index === 3 ? 'sm:border-l sm:border-slate-100' : ''
                } ${index >= 2 ? 'sm:border-t sm:border-slate-100' : ''}`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-slate-100 text-[#090D16] flex items-center justify-center shrink-0 group-hover:bg-[#090D16] group-hover:text-white transition-colors">
                    <Icon className="w-[18px] h-[18px]" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-sm font-bold text-[#090D16] leading-snug">
                      {tool.title}
                    </span>
                    <span className="block text-xs text-slate-500 leading-snug mt-0.5 truncate tabular-nums">
                      {tool.desc}
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-[#090D16] group-hover:translate-x-0.5 transition-all shrink-0" />
              </button>
            );
          })}
        </section>
      </div>
    </div>
  );
};
