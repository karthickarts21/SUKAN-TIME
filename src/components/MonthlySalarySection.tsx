import React from 'react';
import {
  ArrowLeft,
  Award,
  Edit3,
  MinusCircle,
  PlusCircle,
  RotateCcw,
  Sliders,
  Zap,
} from 'lucide-react';
import { MonthData, MonthSalaryData, SalarySettings } from '../types';
import { calculateMonthlySalary } from '../utils/salaryCalculator';
import { getMonthIndex } from '../utils/dateUtils';

interface MonthlySalarySectionProps {
  selectedMonth: string;
  monthData: MonthData;
  settings: SalarySettings;
  onUpdateSalaryData: (updatedSalaryData: MonthSalaryData) => void;
  onOpenSettings: () => void;
  onOpenLoans?: () => void;
  onBack?: () => void;
}

export const MonthlySalarySection: React.FC<MonthlySalarySectionProps> = ({
  selectedMonth,
  monthData,
  settings,
  onUpdateSalaryData,
  onOpenSettings,
  onOpenLoans,
  onBack,
}) => {
  const salaryCalc = calculateMonthlySalary(selectedMonth, monthData, settings);
  const salaryData = monthData.salaryData || {};
  const now = new Date();
  const monthIdx = getMonthIndex(selectedMonth);
  const isPastMonth =
    salaryCalc.year < now.getFullYear() ||
    (salaryCalc.year === now.getFullYear() && monthIdx < now.getMonth());
  const isMonthCompleted = Boolean(salaryCalc.hasLastDayEndTime) || isPastMonth;

  const [isEditingEarlyInc, setIsEditingEarlyInc] = React.useState<boolean>(
    salaryData.earlyIncentiveManual !== undefined
  );

  const handleFieldChange = (field: keyof MonthSalaryData, val: string) => {
    if (val === '') {
      const copy = { ...salaryData };
      delete copy[field];
      onUpdateSalaryData(copy);
    } else {
      const num = Math.max(0, parseFloat(val) || 0);
      onUpdateSalaryData({
        ...salaryData,
        [field]: num,
      });
    }
  };

  const handleResetEarlyIncToAuto = () => {
    const copy = { ...salaryData };
    delete copy.earlyIncentiveManual;
    onUpdateSalaryData(copy);
    setIsEditingEarlyInc(false);
  };

  const handleResetDeductionToDefault = (field: keyof MonthSalaryData) => {
    const copy = { ...salaryData };
    delete copy[field];
    onUpdateSalaryData(copy);
  };

  const handleResetAllDeductionsToDefault = () => {
    const copy = { ...salaryData };
    delete copy.pf;
    delete copy.esi;
    delete copy.advance;
    delete copy.otherDeduction;
    onUpdateSalaryData(copy);
  };

  return (
    <div className="w-full flex flex-col gap-3">
      {/* BACK HEADER BAR */}
      {onBack && (
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="w-9 h-9 rounded-xl bg-white hover:bg-slate-50 border border-slate-200/90 text-slate-700 hover:text-indigo-700 flex items-center justify-center transition-colors cursor-pointer shrink-0 shadow-2xs"
              aria-label="Go back"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 leading-snug break-words">
                Monthly Salary Breakdown
              </h2>
              <p className="text-[11px] text-slate-500 leading-snug break-words">
                {selectedMonth} · Net Payable ₹{salaryCalc.netSalary.toLocaleString()}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 3 DETAILED CARDS ONLY: 1. EARNINGS | 2. LEAVE + HOLIDAY INCENTIVE | 3. DEDUCTIONS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-stretch">
        {/* ==================================================== */}
        {/* CARD 1: EARNINGS */}
        {/* ==================================================== */}
        <div className="h-full bg-white border border-slate-200/85 rounded-2xl p-3.5 flex flex-col justify-between shadow-2xs">
          <div>
            <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-100">
              <div className="flex items-center gap-1.5">
                <PlusCircle className="w-4 h-4 text-emerald-600" />
                <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-900">
                  EARNINGS
                </h3>
              </div>
              <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-md font-bold">
                + Additions
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              {/* 1. Basic Salary */}
              <div className="flex items-center justify-between py-0.5">
                <div>
                  <span className="font-semibold text-slate-800 block">Basic Salary</span>
                  <span className="text-[10px] text-slate-400">
                    {salaryCalc.hasLastDayEndTime
                      ? `Full Month (Settings: ₹${salaryCalc.basicSalary.toLocaleString()})`
                      : `${salaryCalc.presentDays} of ${salaryCalc.workingDays} days worked`}
                  </span>
                </div>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  ₹{salaryCalc.earnedBasicSalary.toLocaleString()}
                </span>
              </div>

              {/* 2. Early Incentive */}
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-slate-800">Early Incentive</span>
                    {salaryCalc.isEarlyIncentiveAuto ? (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-md text-[9px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                        <Zap className="w-2.5 h-2.5 text-emerald-600" />
                        <span>Auto (Daily Logs)</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-md text-[9px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                        <span>Manual Override</span>
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400 block break-words leading-snug">
                    {salaryCalc.isEarlyIncentiveAuto
                      ? 'Calculated from daily arrival & departure times'
                      : 'Manually entered for this month'}
                  </span>
                </div>

                {salaryCalc.isEarlyIncentiveAuto && !isEditingEarlyInc ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`font-mono font-bold text-xs tabular-nums ${
                        salaryCalc.earlyIncentive > 0
                          ? 'text-emerald-700'
                          : salaryCalc.earlyIncentive < 0
                          ? 'text-rose-700'
                          : 'text-slate-500'
                      }`}
                    >
                      {salaryCalc.earlyIncentive > 0
                        ? `+ ₹${salaryCalc.earlyIncentive.toLocaleString()}`
                        : salaryCalc.earlyIncentive < 0
                        ? `- ₹${Math.abs(salaryCalc.earlyIncentive).toLocaleString()}`
                        : '₹0'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsEditingEarlyInc(true)}
                      className="p-1 text-slate-400 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                      title="Override Early Incentive manually"
                    >
                      <Edit3 className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1 shrink-0">
                    <div className="relative w-22">
                      <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">
                        ₹
                      </span>
                      <input
                        type="number"
                        inputMode="decimal"
                        placeholder={salaryCalc.autoEarlyIncentive.toString()}
                        value={salaryData.earlyIncentiveManual ?? ''}
                        onChange={(e) => handleFieldChange('earlyIncentiveManual', e.target.value)}
                        autoFocus
                        className="w-full pl-5 pr-1.5 py-1 bg-white border border-amber-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 rounded-lg font-mono font-bold text-xs text-right outline-none tabular-nums"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleResetEarlyIncToAuto}
                      className="px-1.5 py-1 text-[10px] font-bold bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 rounded-lg border border-slate-200 transition-colors flex items-center gap-0.5 cursor-pointer"
                      title="Reset to automatic calculation from Monthly Daily Logs"
                    >
                      <RotateCcw className="w-2.5 h-2.5" />
                      <span>Auto</span>
                    </button>
                  </div>
                )}
              </div>

              {/* 3. Bill Incentive: Number of bills x 30 = Total */}
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-slate-800">Bill Incentive</span>
                    <span className="inline-flex items-center px-1.5 py-0.2 rounded-md text-[9px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200/80">
                      ₹30 / bill
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 block break-words leading-snug">
                    Type bills count: bills × ₹30
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="flex items-center gap-1 bg-slate-50 px-2 py-1 rounded-xl border border-slate-200/90">
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      max="9999"
                      placeholder="0"
                      value={
                        salaryData.billCount !== undefined
                          ? salaryData.billCount
                          : salaryCalc.billCount > 0
                          ? salaryCalc.billCount
                          : ''
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        const num = val === '' ? undefined : Math.max(0, parseInt(val, 10) || 0);
                        const copy = { ...salaryData };
                        if (num === undefined) {
                          delete copy.billCount;
                          delete copy.billIncentiveManual;
                        } else {
                          copy.billCount = num;
                          copy.billIncentiveManual = num * 30;
                        }
                        onUpdateSalaryData(copy);
                      }}
                      className="w-14 sm:w-16 px-1.5 py-0.5 bg-white border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 rounded-lg font-mono font-bold text-xs text-center outline-none"
                      aria-label="Number of bills"
                    />
                    <span className="text-[11px] font-mono font-bold text-slate-500">
                      × 30 =
                    </span>
                    <span className="font-mono font-bold text-xs text-indigo-800 tabular-nums min-w-[55px] text-right">
                      ₹{salaryCalc.billIncentive.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              {/* 4. Leave Incentive (Month End Only) */}
              <div className="flex items-center justify-between py-0.5 gap-2">
                <div className="min-w-0">
                  <span className="font-semibold text-slate-800 block">Leave Incentive</span>
                  <span className="text-[10px] text-slate-400 block break-words leading-snug">
                    {isMonthCompleted
                      ? `${salaryCalc.leaveBonusDays || 0}d Bonus (${salaryCalc.leaveDays} leave${salaryCalc.leaveDays === 1 ? '' : 's'})`
                      : `Calculates at month end (Day ${salaryCalc.totalDays})`}
                  </span>
                </div>
                <span
                  className={`font-mono font-bold tabular-nums shrink-0 ${
                    salaryCalc.leaveIncentive > 0 ? 'text-emerald-700' : 'text-slate-400'
                  }`}
                >
                  ₹{salaryCalc.leaveIncentive.toLocaleString()}
                </span>
              </div>

              {/* 5. Holiday Incentive (Immediate on Time Update) */}
              <div className="flex items-center justify-between py-0.5 gap-2">
                <div className="min-w-0">
                  <span className="font-semibold text-slate-800 block">Holiday Incentive</span>
                  <span className="text-[10px] text-slate-400 block break-words leading-snug">
                    {(salaryCalc.holidayWorkedDays || 0) > 0
                      ? `${salaryCalc.holidayWorkedDays} Sun/Holiday worked × ₹${salaryCalc.perDaySalary}`
                      : 'Sunday / Holiday worked (+1d/day)'}
                  </span>
                </div>
                <span
                  className={`font-mono font-bold tabular-nums shrink-0 ${
                    (salaryCalc.holidayWorkedSalary || 0) > 0 ? 'text-emerald-700' : 'text-slate-400'
                  }`}
                >
                  ₹{(salaryCalc.holidayWorkedSalary || 0).toLocaleString()}
                </span>
              </div>

              {/* 5. OT Incentive */}
              <div className="flex items-center justify-between py-0.5">
                <div>
                  <span className="font-semibold text-slate-800 block">OT Incentive</span>
                  <span className="text-[10px] text-slate-400">
                    {(salaryCalc.totalShortageMinutes || 0) > 0 ? (
                      <span>
                        Net: {salaryCalc.netPayableOtFormatted} (Gross: {salaryCalc.totalOtFormatted} - Shortage: {salaryCalc.totalShortageFormatted}) @ ₹{salaryCalc.perHourRate}/hr
                      </span>
                    ) : (
                      <span>
                        {salaryCalc.totalOtFormatted} @ ₹{salaryCalc.perHourRate}/hr
                      </span>
                    )}
                  </span>
                </div>
                <span className="font-mono font-bold text-indigo-700 tabular-nums">
                  ₹{salaryCalc.otIncentive.toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          {/* TOTAL EARNINGS FOOTER */}
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
              TOTAL EARNINGS
            </span>
            <span className="font-mono font-extrabold text-sm sm:text-base text-emerald-700 tabular-nums">
              ₹{salaryCalc.totalEarnings.toLocaleString()}
            </span>
          </div>
        </div>

        {/* ==================================================== */}
        {/* CARD 2: LEAVE + HOLIDAY INCENTIVE */}
        {/* ==================================================== */}
        <div className="h-full bg-white border border-slate-200/85 rounded-2xl p-3.5 flex flex-col justify-between shadow-2xs">
          <div>
            <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-100">
              <div className="flex items-center gap-1.5">
                <Award className="w-4 h-4 text-indigo-600" />
                <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-900">
                  LEAVE + HOLIDAY INCENTIVE
                </h3>
              </div>
              <span
                className={`text-[10px] font-mono px-2 py-0.5 rounded-md font-bold border shrink-0 ${
                  !isMonthCompleted
                    ? 'bg-amber-50 text-amber-800 border-amber-200/80'
                    : salaryCalc.isLeaveIncentiveEligible
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                    : 'bg-slate-100 text-slate-500 border-slate-200'
                }`}
              >
                {!isMonthCompleted
                  ? 'Month-End'
                  : salaryCalc.isLeaveIncentiveEligible
                  ? 'Eligible'
                  : 'Not Eligible'}
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between py-0.5">
                <span className="text-slate-600">Working Days</span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">{salaryCalc.workingDays}</span>
              </div>

              <div className="flex items-center justify-between py-0.5">
                <span className="text-slate-600">Present</span>
                <span className="font-mono font-bold text-emerald-700 tabular-nums">{salaryCalc.presentDays}</span>
              </div>

              {(monthData.manualHolidays?.length || 0) > 0 && (
                <div className="flex items-center justify-between py-0.5">
                  <span className="text-slate-600">Marked Holidays</span>
                  <span className="font-mono font-bold text-amber-700">
                    {monthData.manualHolidays?.length || 0} Day(s) (Off Day — Not Leave)
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between py-0.5">
                <span className="text-slate-600">Leave</span>
                <span
                  className={`font-mono font-bold tabular-nums ${
                    salaryCalc.leaveDays > 0 ? 'text-rose-700' : 'text-slate-900'
                  }`}
                >
                  {salaryCalc.leaveDays}
                </span>
              </div>

              <div className="flex items-center justify-between py-0.5">
                <span className="text-slate-600">Half Day</span>
                <span
                  className={`font-mono font-bold tabular-nums ${
                    salaryCalc.halfDaysCount > 0 ? 'text-orange-700' : 'text-slate-900'
                  }`}
                >
                  {salaryCalc.halfDaysCount}
                </span>
              </div>

              <div className="flex items-center justify-between py-0.5">
                <span className="text-slate-600">Sunday / Holiday Worked</span>
                <span className="font-mono font-bold text-indigo-700 tabular-nums">
                  +{salaryCalc.holidayWorkedDays || 0} Day(s)
                </span>
              </div>

              <div className="flex items-center justify-between py-0.5 gap-2">
                <span className="text-slate-600 shrink-0">Leave Incentive</span>
                <span
                  className={`font-mono font-bold text-[11px] tabular-nums text-right break-words leading-snug ${
                    isMonthCompleted ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {isMonthCompleted
                    ? `${salaryCalc.leaveBonusDays || 0}d × ₹${salaryCalc.perDaySalary} = ₹${salaryCalc.leaveIncentive.toLocaleString()}`
                    : `Month end (Day ${salaryCalc.totalDays})`}
                </span>
              </div>

              <div className="flex items-center justify-between py-0.5 gap-2">
                <span className="text-slate-600 shrink-0">Holiday Incentive</span>
                <span
                  className={`font-mono font-bold text-[11px] tabular-nums text-right break-words leading-snug ${
                    (salaryCalc.holidayWorkedSalary || 0) > 0 ? 'text-emerald-700' : 'text-slate-400'
                  }`}
                >
                  {(salaryCalc.holidayWorkedDays || 0) > 0
                    ? `${salaryCalc.holidayWorkedDays}d × ₹${salaryCalc.perDaySalary} = ₹${(salaryCalc.holidayWorkedSalary || 0).toLocaleString()}`
                    : '₹0'}
                </span>
              </div>
            </div>
          </div>

          {/* LEAVE & HOLIDAY INCENTIVE AMOUNT FOOTER */}
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Total Incentive
            </span>
            <span
              className={`font-mono font-extrabold text-sm sm:text-base tabular-nums ${
                (salaryCalc.leaveIncentive + (salaryCalc.holidayWorkedSalary || 0)) > 0 ? 'text-emerald-700' : 'text-slate-400'
              }`}
            >
              ₹{(salaryCalc.leaveIncentive + (salaryCalc.holidayWorkedSalary || 0)).toLocaleString()}
            </span>
          </div>
        </div>

        {/* ==================================================== */}
        {/* CARD 3: DEDUCTIONS */}
        {/* ==================================================== */}
        <div className="h-full bg-white border border-slate-200/85 rounded-2xl p-3.5 flex flex-col justify-between shadow-2xs">
          <div>
            <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-100">
              <div className="flex items-center gap-1.5">
                <MinusCircle className="w-4 h-4 text-rose-600" />
                <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-900">
                  DEDUCTIONS
                </h3>
              </div>
              <button
                type="button"
                onClick={onOpenSettings}
                className="text-[10px] font-mono text-slate-600 hover:text-indigo-700 bg-slate-50 hover:bg-indigo-50 px-2 py-0.5 rounded-md border border-slate-200 hover:border-indigo-200 transition-colors flex items-center gap-1 cursor-pointer"
                title="Configure Default Deductions in Settings"
              >
                <Sliders className="w-2.5 h-2.5" />
                <span>Defaults</span>
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              {/* 1. PF (Settings Only) */}
              <div className="flex items-center justify-between py-1 border-b border-slate-100">
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-slate-800">PF</span>
                    <span className="text-[9px] font-mono font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded-md border border-slate-200/80">
                      Settings Only
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 block">Provident Fund (Editable in Settings only)</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono font-bold text-xs text-slate-900 tabular-nums">
                    ₹{salaryCalc.pf.toLocaleString()}
                  </span>
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="p-1.5 bg-slate-50 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 rounded-lg border border-slate-200 hover:border-indigo-200 transition-colors flex items-center justify-center cursor-pointer"
                    title="Edit PF in Salary Settings"
                    aria-label="Edit PF in Salary Settings"
                  >
                    <Sliders className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* 2. ESI (Settings Only) */}
              <div className="flex items-center justify-between py-1 border-b border-slate-100">
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-slate-800">ESI</span>
                    <span className="text-[9px] font-mono font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded-md border border-slate-200/80">
                      Settings Only
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 block">Employee State Ins. (Editable in Settings only)</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono font-bold text-xs text-slate-900 tabular-nums">
                    ₹{salaryCalc.esi.toLocaleString()}
                  </span>
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="p-1.5 bg-slate-50 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 rounded-lg border border-slate-200 hover:border-indigo-200 transition-colors flex items-center justify-center cursor-pointer"
                    title="Edit ESI in Salary Settings"
                    aria-label="Edit ESI in Salary Settings"
                  >
                    <Sliders className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* 3. Advance */}
              <div className="flex items-center justify-between py-0.5">
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-slate-800">Advance</span>
                    {salaryCalc.isAdvanceDefault ? (
                      <span className="text-[9px] font-mono font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded-md border border-slate-200/80">
                        Default: ₹{salaryCalc.defaultAdvance.toLocaleString()}
                      </span>
                    ) : (
                      <span className="text-[9px] font-mono font-bold text-amber-800 bg-amber-50 px-1.5 py-0.2 rounded-md border border-amber-200">
                        Custom
                      </span>
                    )}
                    {onOpenLoans && (
                      <button
                        type="button"
                        onClick={onOpenLoans}
                        className="text-[10px] font-semibold text-indigo-600 hover:text-indigo-800 underline underline-offset-2 cursor-pointer whitespace-nowrap"
                      >
                        Tracker
                      </button>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400 block">Salary Advance &amp; Loan EMI</span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <div className="relative w-22">
                    <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">
                      ₹
                    </span>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      placeholder={salaryCalc.defaultAdvance.toString()}
                      value={salaryData.advance ?? ''}
                      onChange={(e) => handleFieldChange('advance', e.target.value)}
                      className={`w-full pl-5 pr-1.5 py-1 bg-slate-50 hover:bg-white focus:bg-white border rounded-lg font-mono font-bold text-xs text-right outline-none tabular-nums transition-all ${
                        !salaryCalc.isAdvanceDefault
                          ? 'border-amber-400 bg-amber-50/30 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20'
                          : 'border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20'
                      }`}
                    />
                  </div>
                  {!salaryCalc.isAdvanceDefault && (
                    <button
                      type="button"
                      onClick={() => handleResetDeductionToDefault('advance')}
                      className="p-1 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                      title={`Reset Advance to Settings default (₹${salaryCalc.defaultAdvance})`}
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {/* 4. Half Day Deduction */}
              <div className="flex items-center justify-between py-0.5">
                <div>
                  <span className="font-semibold text-slate-800 block">Half Day Deduction</span>
                  <span className="text-[10px] text-slate-400">
                    {salaryCalc.halfDaysCount} half day(s) × (Per Day ÷ 2)
                  </span>
                </div>
                <span className="font-mono font-bold text-rose-700 tabular-nums">
                  ₹{salaryCalc.halfDayDeduction.toLocaleString()}
                </span>
              </div>

              {/* 5. Leave Incentive Deduction */}
              <div className="flex items-center justify-between py-0.5">
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-slate-800">Leave Incentive</span>
                    {salaryCalc.isOtherDeductionDefault ? (
                      <span className="text-[9px] font-mono font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded-md border border-slate-200/80">
                        Auto: ₹{salaryCalc.defaultOtherDeduction.toLocaleString()} ({salaryCalc.deductedLeaveDays || 0}d deducted)
                      </span>
                    ) : (
                      <span className="text-[9px] font-mono font-bold text-amber-800 bg-amber-50 px-1.5 py-0.2 rounded-md border border-amber-200">
                        Custom
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400 block">
                    {salaryCalc.leaveDays > 2
                      ? `${salaryCalc.leaveDays} leaves (2 bonus subtracted) = ${salaryCalc.deductedLeaveDays || 0}d × ₹${salaryCalc.perDaySalary}/day`
                      : salaryCalc.leaveDays > 0
                      ? `${salaryCalc.leaveDays} leave(s) (Covered under 2 days free bonus leaves — ₹0 deducted)`
                      : '0 Leave Days (No deduction)'}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <div className="relative w-22">
                    <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">
                      ₹
                    </span>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      placeholder={salaryCalc.defaultOtherDeduction.toString()}
                      value={salaryData.otherDeduction ?? ''}
                      onChange={(e) => handleFieldChange('otherDeduction', e.target.value)}
                      className={`w-full pl-5 pr-1.5 py-1 bg-slate-50 hover:bg-white focus:bg-white border rounded-lg font-mono font-bold text-xs text-right outline-none tabular-nums transition-all ${
                        !salaryCalc.isOtherDeductionDefault
                          ? 'border-amber-400 bg-amber-50/30 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20'
                          : 'border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20'
                      }`}
                    />
                  </div>
                  {!salaryCalc.isOtherDeductionDefault && (
                    <button
                      type="button"
                      onClick={() => handleResetDeductionToDefault('otherDeduction')}
                      className="p-1 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                      title={`Reset Leave Incentive deduction to automatic (₹${salaryCalc.defaultOtherDeduction})`}
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* RESET ALL DEDUCTIONS TO DEFAULT BUTTON */}
            {(!salaryCalc.isPfDefault ||
              !salaryCalc.isEsiDefault ||
              !salaryCalc.isAdvanceDefault ||
              !salaryCalc.isOtherDeductionDefault) && (
              <div className="mt-2.5 pt-2 border-t border-dashed border-slate-200 flex justify-end">
                <button
                  type="button"
                  onClick={handleResetAllDeductionsToDefault}
                  className="text-[10px] font-bold text-rose-700 hover:text-rose-900 hover:bg-rose-50 px-2 py-0.5 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                  title="Reset all deductions for this month to Settings defaults"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                  <span>Reset All to Settings Default</span>
                </button>
              </div>
            )}
          </div>

          {/* TOTAL DEDUCTIONS FOOTER */}
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
              TOTAL DEDUCTIONS
            </span>
            <span className="font-mono font-extrabold text-sm sm:text-base text-rose-700 tabular-nums">
              ₹{salaryCalc.totalDeductions.toLocaleString()}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
