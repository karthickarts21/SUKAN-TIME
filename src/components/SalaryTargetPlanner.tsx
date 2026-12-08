import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calculator,
  CheckCircle2,
  Clock,
  Receipt,
  Sliders,
  Target,
  TrendingUp,
} from 'lucide-react';
import { MonthData, MonthSalaryData, SalarySettings } from '../types';
import { calculateMonthlySalary, getDayOfWeekIndex } from '../utils/salaryCalculator';
import { formatTotalMinutes } from '../utils/timeCalculator';
import { getDaysInMonth, getMonthIndex, getYearFromDate } from '../utils/dateUtils';

interface SalaryTargetPlannerProps {
  selectedMonth: string;
  monthData: MonthData;
  settings: SalarySettings;
  onUpdateSalaryData: (updatedSalaryData: MonthSalaryData) => void;
  onOpenSettings: () => void;
  onBack: () => void;
}

function formatMonthTitle(monthUpper: string): string {
  return monthUpper.charAt(0).toUpperCase() + monthUpper.slice(1).toLowerCase();
}

export const SalaryTargetPlanner: React.FC<SalaryTargetPlannerProps> = ({
  selectedMonth,
  monthData,
  settings,
  onUpdateSalaryData,
  onOpenSettings,
  onBack,
}) => {
  const salaryCalc = useMemo(
    () => calculateMonthlySalary(selectedMonth, monthData, settings),
    [selectedMonth, monthData, settings]
  );

  const savedTarget = monthData.salaryData?.targetSalary;
  const suggestedDefaultTarget =
    settings.basicSalary > 0
      ? Math.round((settings.basicSalary * 1.25) / 500) * 500
      : 30000;

  const [targetInput, setTargetInput] = useState<string>(
    savedTarget && savedTarget > 0 ? String(savedTarget) : String(suggestedDefaultTarget)
  );
  const [plannedOtHours, setPlannedOtHours] = useState<string>('0');
  const [plannedBills, setPlannedBills] = useState<string>('0');
  const [includeRemainingBasic, setIncludeRemainingBasic] = useState<boolean>(true);
  const [saveNotice, setSaveNotice] = useState<string>('');

  useEffect(() => {
    if (savedTarget && savedTarget > 0) {
      setTargetInput(String(savedTarget));
    }
  }, [savedTarget, selectedMonth]);

  const targetAmount = Math.max(0, parseFloat(targetInput) || 0);
  const otMultiplier =
    settings.overtimeMultiplier && settings.overtimeMultiplier > 0
      ? settings.overtimeMultiplier
      : 1;
  const effectiveOtHourlyRate = Number((salaryCalc.perHourRate * otMultiplier).toFixed(2));

  // Compute remaining regular working days in this month (after today, or unlogged working days)
  const remainingWorkingDays = useMemo(() => {
    const year = getYearFromDate(monthData.date);
    const totalDays = getDaysInMonth(selectedMonth, year);
    const mIdx = getMonthIndex(selectedMonth);
    const weeklyOffIdx = getDayOfWeekIndex(settings.weeklyOff || 'Sunday');
    const holidaySet = new Set(monthData.manualHolidays || []);

    const now = new Date();
    const isCurrentRealMonth = year === now.getFullYear() && mIdx === now.getMonth();
    const isPastMonth =
      year < now.getFullYear() || (year === now.getFullYear() && mIdx < now.getMonth());
    if (isPastMonth || salaryCalc.hasLastDayEndTime) return 0;

    const startDay = isCurrentRealMonth ? now.getDate() + 1 : 1;
    let count = 0;
    for (let d = startDay; d <= totalDays; d++) {
      const dt = new Date(year, mIdx, d);
      if (dt.getDay() !== weeklyOffIdx && !holidaySet.has(d)) {
        count++;
      }
    }
    return count;
  }, [monthData.date, monthData.manualHolidays, selectedMonth, settings.weeklyOff, salaryCalc.hasLastDayEndTime]);

  // Projected end-of-month baseline if user completes remaining regular working days
  const remainingBasicPotential = useMemo(() => {
    if (!includeRemainingBasic || salaryCalc.hasLastDayEndTime) return 0;
    const basicTarget = settings.basicSalary || 0;
    if (basicTarget <= 0) return 0;
    const projectedAdditional = remainingWorkingDays * salaryCalc.perDaySalary;
    return Number(
      Math.max(0, Math.min(basicTarget - salaryCalc.earnedBasicSalary, projectedAdditional)).toFixed(2)
    );
  }, [
    includeRemainingBasic,
    salaryCalc.hasLastDayEndTime,
    salaryCalc.earnedBasicSalary,
    salaryCalc.perDaySalary,
    settings.basicSalary,
    remainingWorkingDays,
  ]);

  const projectedBaseNet = Number(
    Math.max(
      0,
      salaryCalc.netSalary +
        remainingBasicPotential -
        (includeRemainingBasic && !salaryCalc.hasLastDayEndTime
          ? salaryCalc.totalDeductions - (salaryCalc.appliedDeductions || 0)
          : 0)
    ).toFixed(2)
  );

  const baselineForGoal = includeRemainingBasic ? projectedBaseNet : salaryCalc.netSalary;
  const gapAmount = Math.max(0, Number((targetAmount - baselineForGoal).toFixed(2)));
  const surplusAmount = Math.max(0, Number((baselineForGoal - targetAmount).toFixed(2)));
  const progressPct =
    targetAmount > 0 ? Math.min(100, Math.round((baselineForGoal / targetAmount) * 100)) : 0;

  // Pure OT path
  const otHoursNeeded =
    gapAmount > 0 && effectiveOtHourlyRate > 0 ? gapAmount / effectiveOtHourlyRate : 0;
  const otMinutesNeeded = Math.ceil(otHoursNeeded * 60);
  const dailyOtMinutesAvg =
    remainingWorkingDays > 0 && otMinutesNeeded > 0
      ? Math.ceil(otMinutesNeeded / remainingWorkingDays)
      : 0;

  // Pure Bills path (₹30 per bill)
  const billsNeeded = gapAmount > 0 ? Math.ceil(gapAmount / 30) : 0;
  const dailyBillsAvg =
    remainingWorkingDays > 0 && billsNeeded > 0
      ? Number((billsNeeded / remainingWorkingDays).toFixed(1))
      : 0;

  // Interactive simulator mix
  const simOtHoursNum = Math.max(0, parseFloat(plannedOtHours) || 0);
  const simBillsNum = Math.max(0, parseInt(plannedBills, 10) || 0);
  const simExtraOtPay = Number((simOtHoursNum * effectiveOtHourlyRate).toFixed(2));
  const simExtraBillsPay = simBillsNum * 30;
  const simProjectedNet = Number((baselineForGoal + simExtraOtPay + simExtraBillsPay).toFixed(2));
  const simRemainingAfterPlan = Math.max(0, Number((targetAmount - simProjectedNet).toFixed(2)));

  const handleSaveTarget = () => {
    const val = Math.max(0, Math.round(parseFloat(targetInput) || 0));
    const copy: MonthSalaryData = { ...(monthData.salaryData || {}) };
    if (val > 0) {
      copy.targetSalary = val;
    } else {
      delete copy.targetSalary;
    }
    onUpdateSalaryData(copy);
    setSaveNotice(
      val > 0
        ? `Saved ₹${val.toLocaleString()} target for ${formatMonthTitle(selectedMonth)}`
        : 'Cleared monthly target'
    );
    setTimeout(() => setSaveNotice(''), 3000);
  };

  const quickPresets = useMemo(() => {
    const base = settings.basicSalary > 0 ? settings.basicSalary : 25000;
    return [
      Math.round((base + 3000) / 500) * 500,
      Math.round((base + 6000) / 500) * 500,
      Math.round((base + 10000) / 500) * 500,
      Math.round((base + 15000) / 500) * 500,
    ];
  }, [settings.basicSalary]);

  return (
    <div className="w-full flex flex-col gap-3">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-white border border-slate-200/85 rounded-2xl p-3.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Back to Home"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 leading-snug break-words">
              Monthly Target &amp; OT Planner
            </h2>
            <p className="text-xs text-slate-500 leading-snug break-words mt-0.5">
              Plan {formatMonthTitle(selectedMonth)} OT hours &amp; bills to hit your net salary goal
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Pay Rules</span>
        </button>
      </div>

      {/* BASIC SALARY WARNING IF NOT CONFIGURED */}
      {settings.basicSalary <= 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <p className="text-xs font-medium text-amber-900 leading-snug">
            Set your monthly Basic Salary in Settings first so OT hourly rate (₹/hr) calculates accurately.
          </p>
          <button
            type="button"
            onClick={onOpenSettings}
            className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors cursor-pointer self-start sm:self-auto shrink-0"
          >
            Set Basic Salary
          </button>
        </div>
      )}

      {/* SAVE FEEDBACK */}
      {saveNotice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="break-words">{saveNotice}</span>
        </div>
      )}

      {/* ROW 1: TARGET INPUT CARD + GOAL PROGRESS SNAPSHOT */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-stretch">
        {/* TARGET SETTER */}
        <section className="bg-white border border-slate-200/85 rounded-2xl p-3.5 flex flex-col justify-between gap-3 h-full">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200/70 flex items-center justify-center shrink-0">
                <Target className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900 leading-snug">
                  Set {formatMonthTitle(selectedMonth)} Target Salary
                </h3>
                <span className="text-xs text-slate-500 block">
                  OT Rate: ₹{effectiveOtHourlyRate}/hr · Bill Rate: ₹30/bill
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono font-bold text-slate-400 text-sm">
                  ₹
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="500"
                  value={targetInput}
                  onChange={(e) => setTargetInput(e.target.value)}
                  placeholder="35000"
                  className="w-full pl-7 pr-3 py-2.5 bg-slate-50 focus:bg-white border border-slate-200 focus:border-indigo-500 rounded-xl font-mono font-extrabold text-base text-slate-900 tabular-nums outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleSaveTarget}
                className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
              >
                Save Goal
              </button>
            </div>

            {/* QUICK PRESET BUTTONS */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs text-slate-500 font-medium mr-1">Quick set:</span>
              {quickPresets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setTargetInput(String(preset))}
                  className={`px-2.5 py-1 rounded-lg font-mono text-xs font-semibold border transition-colors cursor-pointer ${
                    Number(targetInput) === preset
                      ? 'bg-indigo-50 text-indigo-700 border-indigo-300'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  ₹{preset.toLocaleString()}
                </button>
              ))}
            </div>
          </div>

          <label className="pt-2.5 border-t border-slate-100 flex items-start gap-2 text-xs text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeRemainingBasic}
              onChange={(e) => setIncludeRemainingBasic(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 shrink-0"
            />
            <span className="leading-snug">
              Include projected Basic Salary for remaining {remainingWorkingDays} working day
              {remainingWorkingDays === 1 ? '' : 's'} (minus full month deductions)
            </span>
          </label>
        </section>

        {/* GOAL PROGRESS CARD */}
        <section className="bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 border border-slate-800 rounded-2xl p-3.5 text-white flex flex-col justify-between gap-3 h-full">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xs font-semibold text-emerald-400 block">
                {includeRemainingBasic ? 'Projected Month-End Net' : 'Current Earned Net'}
              </span>
              <div className="font-mono font-black text-2xl sm:text-3xl text-white tabular-nums leading-tight mt-1">
                ₹{baselineForGoal.toLocaleString()}
              </div>
              <span className="text-xs text-slate-300 block mt-0.5">
                Target: ₹{targetAmount.toLocaleString()}
              </span>
            </div>

            <div className="text-right shrink-0">
              <span className="font-mono font-extrabold text-xl text-emerald-400 tabular-nums">
                {progressPct}%
              </span>
              <span className="block text-[11px] text-slate-300">
                {gapAmount > 0 ? 'In Progress' : 'Goal Reached'}
              </span>
            </div>
          </div>

          {/* PROGRESS BAR */}
          <div className="w-full h-2.5 rounded-full overflow-hidden bg-white/10">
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
                className={gapAmount <= 0 ? 'fill-emerald-400' : 'fill-indigo-400'}
              />
            </svg>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs">
            <div className="bg-white/5 border border-white/10 rounded-xl p-2.5">
              <span className="text-slate-300 block">
                {gapAmount > 0 ? 'Remaining Needed' : 'Above Target'}
              </span>
              <span
                className={`font-mono font-extrabold text-sm sm:text-base tabular-nums mt-0.5 block ${
                  gapAmount > 0 ? 'text-amber-300' : 'text-emerald-400'
                }`}
              >
                {gapAmount > 0
                  ? `₹${gapAmount.toLocaleString()}`
                  : `+₹${surplusAmount.toLocaleString()}`}
              </span>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-xl p-2.5">
              <span className="text-slate-300 block">Working Days Left</span>
              <span className="font-mono font-extrabold text-sm sm:text-base text-sky-300 tabular-nums mt-0.5 block">
                {remainingWorkingDays} day{remainingWorkingDays === 1 ? '' : 's'}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* ROW 2: HOW TO REACH TARGET (2 EQUAL PATH CARDS) */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-3 items-stretch">
        {/* PATH 1: BY OVERTIME */}
        <div className="bg-white border border-slate-200/85 rounded-2xl p-3.5 flex flex-col justify-between gap-2.5 h-full">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200/70 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                Option 1: Overtime Hours Needed
              </h3>
              <span className="text-xs text-slate-500">
                At ₹{effectiveOtHourlyRate}/hr ({otMultiplier}x rate)
              </span>
            </div>
          </div>

          {gapAmount <= 0 ? (
            <p className="text-xs font-semibold text-emerald-700 py-2">
              Target already reached! No additional OT required.
            </p>
          ) : effectiveOtHourlyRate <= 0 ? (
            <p className="text-xs text-slate-500 py-2">
              Configure Basic Salary in Settings to calculate exact OT hours.
            </p>
          ) : (
            <div className="space-y-1.5">
              <div className="font-mono font-extrabold text-2xl text-indigo-700 tabular-nums">
                {formatTotalMinutes(otMinutesNeeded)}
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {remainingWorkingDays > 0
                  ? `Average ${formatTotalMinutes(dailyOtMinutesAvg)} OT per day across the remaining ${remainingWorkingDays} working day${remainingWorkingDays === 1 ? '' : 's'}.`
                  : `Total extra OT needed to earn ₹${gapAmount.toLocaleString()}.`}
              </p>
            </div>
          )}
        </div>

        {/* PATH 2: BY BILL INCENTIVE */}
        <div className="bg-white border border-slate-200/85 rounded-2xl p-3.5 flex flex-col justify-between gap-2.5 h-full">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200/70 flex items-center justify-center shrink-0">
              <Receipt className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                Option 2: Bills Needed
              </h3>
              <span className="text-xs text-slate-500">
                At ₹30 per bill incentive
              </span>
            </div>
          </div>

          {gapAmount <= 0 ? (
            <p className="text-xs font-semibold text-emerald-700 py-2">
              Target already reached! No extra bills needed.
            </p>
          ) : (
            <div className="space-y-1.5">
              <div className="font-mono font-extrabold text-2xl text-emerald-700 tabular-nums">
                {billsNeeded.toLocaleString()} Bills
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {remainingWorkingDays > 0
                  ? `About ${dailyBillsAvg} bills per working day across ${remainingWorkingDays} remaining day${remainingWorkingDays === 1 ? '' : 's'} (currently ${salaryCalc.billCount} logged).`
                  : `Total extra bills needed to add ₹${(billsNeeded * 30).toLocaleString()}.`}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* ROW 3: INTERACTIVE MIX SIMULATOR (OT + BILLS COMBINED) */}
      <section className="bg-white border border-slate-200/85 rounded-2xl p-3.5 flex flex-col gap-3">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
          <Calculator className="w-4 h-4 text-indigo-600 shrink-0" />
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 leading-snug">
              Combined OT + Bills Simulator
            </h3>
            <p className="text-xs text-slate-500">
              Try any mix of extra OT hours and bills to preview your month-end net pay
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-slate-700">
              Extra OT Hours Planned
            </label>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.5"
              value={plannedOtHours}
              onChange={(e) => setPlannedOtHours(e.target.value)}
              className="px-3 py-2 bg-slate-50 focus:bg-white border border-slate-200 focus:border-indigo-500 rounded-xl font-mono text-sm font-bold text-slate-900 tabular-nums outline-none"
            />
            <span className="text-[11px] font-mono text-indigo-700 tabular-nums">
              +₹{simExtraOtPay.toLocaleString()} OT pay
            </span>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-slate-700">
              Extra Bills Planned
            </label>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              value={plannedBills}
              onChange={(e) => setPlannedBills(e.target.value)}
              className="px-3 py-2 bg-slate-50 focus:bg-white border border-slate-200 focus:border-indigo-500 rounded-xl font-mono text-sm font-bold text-slate-900 tabular-nums outline-none"
            />
            <span className="text-[11px] font-mono text-emerald-700 tabular-nums">
              +₹{simExtraBillsPay.toLocaleString()} bill pay
            </span>
          </div>

          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 flex flex-col justify-between">
            <span className="text-xs font-semibold text-slate-600 inline-flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span>Simulated Net Pay</span>
            </span>
            <span className="font-mono font-extrabold text-lg text-slate-900 tabular-nums mt-0.5">
              ₹{simProjectedNet.toLocaleString()}
            </span>
            <span
              className={`text-[11px] font-semibold mt-0.5 ${
                simRemainingAfterPlan <= 0 ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {simRemainingAfterPlan <= 0
                ? 'Meets your target goal'
                : `₹${simRemainingAfterPlan.toLocaleString()} still short`}
            </span>
          </div>
        </div>
      </section>
    </div>
  );
};
