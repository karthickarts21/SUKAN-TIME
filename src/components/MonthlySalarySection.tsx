import React from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Loader2,
  MinusCircle,
  PlusCircle,
  RotateCcw,
  Share2,
  Sliders,
  Zap,
} from 'lucide-react';
import { MonthData, MonthSalaryData, SalarySettings } from '../types';
import { calculateMonthlySalary, getBillRate } from '../utils/salaryCalculator';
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
  const billRate = getBillRate(settings);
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
  const [isEditingOtRate, setIsEditingOtRate] = React.useState<boolean>(
    salaryData.otHourlyRateManual !== undefined
  );
  const [isSharingSlip, setIsSharingSlip] = React.useState<boolean>(false);
  const [copiedSlip, setCopiedSlip] = React.useState<boolean>(false);
  const [shareFeedback, setShareFeedback] = React.useState<{
    message: string;
    whatsappUrl?: string;
  } | null>(null);

  const handleShareSalarySlip = async () => {
    try {
      setIsSharingSlip(true);
      setShareFeedback(null);
      const { shareSalarySlip } = await import('../utils/pdfExporter');
      const result = await shareSalarySlip(selectedMonth, monthData, settings);
      if (result.method === 'native') {
        setShareFeedback({ message: 'Salary slip shared successfully.' });
      } else if (result.method === 'whatsapp') {
        setShareFeedback({
          message: `Salary Slip PDF saved (${result.fileName}) and summary copied.`,
          whatsappUrl: result.whatsappUrl,
        });
      }
    } catch (err) {
      console.error('Failed to share salary slip:', err);
      setShareFeedback({ message: 'Could not prepare the salary slip. Please try again.' });
    } finally {
      setIsSharingSlip(false);
    }
  };

  const handleCopySlipSummary = async () => {
    try {
      const { buildSalarySlipShareText } = await import('../utils/pdfExporter');
      const text = buildSalarySlipShareText(selectedMonth, monthData, settings);
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        setCopiedSlip(true);
        setTimeout(() => setCopiedSlip(false), 2000);
      }
    } catch (err) {
      console.error('Failed to copy slip summary:', err);
    }
  };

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

  const handleResetOtRateToAuto = () => {
    const copy = { ...salaryData };
    delete copy.otHourlyRateManual;
    onUpdateSalaryData(copy);
    setIsEditingOtRate(false);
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
    <div className="w-full flex flex-col gap-3 sb-fade-up">
      {/* BACK HEADER BAR */}
      {onBack && (() => {
        const formattedMonthLabel = selectedMonth
          ? selectedMonth.charAt(0).toUpperCase() + selectedMonth.slice(1).toLowerCase()
          : '';
        return (
          <div className="sb-card rounded-2xl px-3.5 py-3 sm:px-4 sm:py-3.5">
            {/* Row 1: Back + Heading (+ Desktop Actions) */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={onBack}
                  className="w-9 h-9 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/90 text-slate-700 hover:text-[#090D16] flex items-center justify-center transition-colors cursor-pointer shrink-0 active:scale-95"
                  aria-label="Go back"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <h2 className="text-[16px] sm:text-lg font-extrabold text-[#090D16] tracking-[-0.02em] leading-snug whitespace-nowrap">
                    Monthly Salary Breakdown
                  </h2>
                  <p className="hidden sm:flex items-center gap-1.5 mt-1.5 text-[12px] text-slate-500 font-semibold leading-none whitespace-nowrap tabular-nums">
                    <span>{formattedMonthLabel}</span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="text-emerald-700 font-bold">
                      Net ₹{salaryCalc.netSalary.toLocaleString()}
                    </span>
                  </p>
                </div>
              </div>

              {/* Desktop Icon Actions */}
              <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleCopySlipSummary}
                  className="w-9 h-9 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/90 text-slate-600 hover:text-[#090D16] flex items-center justify-center transition-colors cursor-pointer shrink-0 active:scale-95"
                  title="Copy Salary Slip Summary"
                  aria-label="Copy Salary Slip Summary"
                >
                  {copiedSlip ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleShareSalarySlip}
                  disabled={isSharingSlip}
                  className="w-9 h-9 rounded-xl sb-btn-emerald disabled:opacity-60 flex items-center justify-center cursor-pointer shrink-0 active:scale-95"
                  title="Share Salary Slip PDF via WhatsApp"
                  aria-label="Share Salary Slip PDF via WhatsApp"
                >
                  {isSharingSlip ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Share2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Mobile Row 2: Clearly separated Month + Net Pay & Icon Actions */}
            <div className="sm:hidden mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-3">
              <p className="text-[12px] text-slate-500 font-semibold leading-none whitespace-nowrap tabular-nums flex items-center gap-1.5 min-w-0">
                <span>{formattedMonthLabel}</span>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span className="text-emerald-700 font-bold">
                  Net ₹{salaryCalc.netSalary.toLocaleString()}
                </span>
              </p>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleCopySlipSummary}
                  className="w-8 h-8 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/90 text-slate-600 hover:text-[#090D16] flex items-center justify-center transition-colors cursor-pointer shrink-0 active:scale-95"
                  title="Copy Salary Slip Summary"
                  aria-label="Copy Salary Slip Summary"
                >
                  {copiedSlip ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleShareSalarySlip}
                  disabled={isSharingSlip}
                  className="w-8 h-8 rounded-xl sb-btn-emerald disabled:opacity-60 flex items-center justify-center cursor-pointer shrink-0 active:scale-95"
                  title="Share Salary Slip PDF via WhatsApp"
                  aria-label="Share Salary Slip PDF via WhatsApp"
                >
                  {isSharingSlip ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Share2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {!onBack && (
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={handleCopySlipSummary}
            className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200/90 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            title="Copy Salary Slip Summary"
          >
            {copiedSlip ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copiedSlip ? 'Copied' : 'Copy'}</span>
          </button>
          <button
            type="button"
            onClick={handleShareSalarySlip}
            disabled={isSharingSlip}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl sb-btn-emerald disabled:opacity-60 flex items-center justify-center cursor-pointer shrink-0 active:scale-95"
            title="Share Salary Slip PDF via WhatsApp"
            aria-label="Share Salary Slip PDF via WhatsApp"
          >
            {isSharingSlip ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Share2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      )}

      {shareFeedback && (
        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-emerald-900 font-medium leading-snug">{shareFeedback.message}</span>
          {shareFeedback.whatsappUrl && (
            <a
              href={shareFeedback.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0 transition-colors"
            >
              <span>Open WhatsApp</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      )}

      {/* LAYOUT: EARNINGS + DEDUCTIONS STACKED (Deductions directly below Earnings) | LEAVE & HOLIDAY */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
        <div className="lg:col-span-7 flex flex-col gap-3.5">
        {/* ==================================================== */}
        {/* CARD 1: EARNINGS */}
        {/* ==================================================== */}
        <div className="h-full sb-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
              <div className="flex items-center gap-1.5">
                <PlusCircle className="w-4 h-4 text-emerald-600" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#090D16]">
                  Earnings
                </h3>
              </div>
              <span className="text-[11px] font-semibold text-emerald-700">
                Additions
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
                    <span className="font-semibold text-[#090D16]">Early Incentive</span>
                    {salaryCalc.isEarlyIncentiveAuto ? (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700">
                        <Zap className="w-2.5 h-2.5" />
                        <span>Auto</span>
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold text-amber-700">
                        · Manual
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
                      className="p-1 text-slate-400 hover:text-[#090D16] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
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
                        className="w-full pl-5 pr-1.5 py-1 bg-white border border-amber-300 focus:border-[#090D16] focus:ring-2 focus:ring-[#090D16]/10 rounded-lg font-bold text-xs text-right outline-none tabular-nums"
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

              {/* 3. Bill Incentive: Clean bill count number input (no outer wrapper box) */}
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100 gap-2">
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-[#090D16]">Bill Incentive</span>
                    <span className="text-[10px] font-semibold text-slate-500">
                      · ₹{billRate}/bill
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 block break-words leading-snug">
                    Enter bill count (₹{salaryCalc.billIncentive.toLocaleString()})
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={4}
                    placeholder="0"
                    value={
                      salaryData.billCount !== undefined && salaryData.billCount > 0
                        ? String(salaryData.billCount)
                        : salaryCalc.billCount > 0
                        ? String(salaryCalc.billCount)
                        : ''
                    }
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '');
                      const copy = { ...salaryData };
                      if (!digits) {
                        delete copy.billCount;
                        delete copy.billIncentiveManual;
                      } else {
                        const num = Math.min(9999, Math.max(0, parseInt(digits, 10) || 0));
                        if (num === 0) {
                          delete copy.billCount;
                          delete copy.billIncentiveManual;
                        } else {
                          copy.billCount = num;
                          copy.billIncentiveManual = num * billRate;
                        }
                      }
                      onUpdateSalaryData(copy);
                    }}
                    className="w-16 px-2 py-1 bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-[#090D16] focus:ring-2 focus:ring-[#090D16]/10 rounded-lg font-bold text-xs text-center outline-none tabular-nums transition-all placeholder:text-slate-300"
                    aria-label="Number of bills"
                  />
                  <span className="font-extrabold text-xs text-[#090D16] tabular-nums min-w-[52px] text-right">
                    ₹{salaryCalc.billIncentive.toLocaleString()}
                  </span>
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

              {/* 6. OT Incentive (with pencil icon for manual ₹/hr rate override) */}
              <div className="flex flex-col gap-1.5 py-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 pr-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-semibold text-slate-800">OT Incentive</span>
                      {salaryCalc.isOtRateManual ? (
                        <span className="text-[10px] font-semibold text-amber-700">
                          · Manual ₹{salaryCalc.perHourRate}/hr
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold text-emerald-700">
                          · ₹{salaryCalc.perHourRate}/hr
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-400 block break-words leading-snug">
                      {(salaryCalc.totalShortageMinutes || 0) > 0 ? (
                        <span>
                          Net: {salaryCalc.netPayableOtFormatted} (Gross: {salaryCalc.totalOtFormatted} - Shortage: {salaryCalc.totalShortageFormatted})
                        </span>
                      ) : (
                        <span>{salaryCalc.totalOtFormatted}</span>
                      )}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-extrabold text-[#090D16] tabular-nums">
                      ₹{salaryCalc.otIncentive.toLocaleString()}
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsEditingOtRate((prev) => !prev)}
                      className={`p-1 rounded-lg transition-colors cursor-pointer ${
                        isEditingOtRate || salaryCalc.isOtRateManual
                          ? 'text-amber-700 bg-amber-50 hover:bg-amber-100'
                          : 'text-slate-400 hover:text-[#090D16] hover:bg-slate-100'
                      }`}
                      title="Set manual OT rate per hour (₹/hr)"
                      aria-label="Edit OT hourly rate"
                    >
                      <Edit3 className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {(isEditingOtRate || salaryCalc.isOtRateManual) && (
                  <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200/80 rounded-xl px-2.5 py-1.5 sb-pop-in">
                    <label className="text-[10px] font-semibold text-slate-600 whitespace-nowrap">
                      Rate per hour:
                    </label>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="relative w-22">
                        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-[11px]">
                          ₹
                        </span>
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          placeholder={String(salaryCalc.autoPerHourRate ?? salaryCalc.perHourRate)}
                          value={salaryData.otHourlyRateManual ?? ''}
                          onChange={(e) => handleFieldChange('otHourlyRateManual', e.target.value)}
                          className="w-full pl-5 pr-1.5 py-1 bg-white border border-amber-300 focus:border-[#090D16] focus:ring-2 focus:ring-[#090D16]/10 rounded-lg font-bold text-xs text-right outline-none tabular-nums"
                          aria-label="Manual OT rate per hour"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleResetOtRateToAuto}
                        className="px-1.5 py-1 text-[10px] font-bold bg-white hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 rounded-lg border border-slate-200 transition-colors flex items-center gap-0.5 cursor-pointer"
                        title={`Reset to automatic rate (₹${salaryCalc.autoPerHourRate ?? 0}/hr)`}
                      >
                        <RotateCcw className="w-2.5 h-2.5" />
                        <span>Auto</span>
                      </button>
                    </div>
                  </div>
                )}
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
        {/* CARD 2: DEDUCTIONS (Directly below Earnings) */}
        {/* ==================================================== */}
        <div className="sb-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
              <div className="flex items-center gap-1.5">
                <MinusCircle className="w-4 h-4 text-rose-600" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#090D16]">
                  Deductions
                </h3>
              </div>
              <button
                type="button"
                onClick={onOpenSettings}
                className="text-[11px] font-semibold text-slate-500 hover:text-[#090D16] transition-colors flex items-center gap-1 cursor-pointer"
                title="Configure Default Deductions in Settings"
              >
                <Sliders className="w-3 h-3" />
                <span>Defaults</span>
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              {/* 1. PF */}
              <div className="flex items-center justify-between py-1 border-b border-slate-100">
                <div className="min-w-0 pr-2">
                  <span className="font-semibold text-[#090D16] block">PF</span>
                  <span className="text-[10px] text-slate-400 block">Provident Fund · Edit in Settings</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-bold text-xs text-[#090D16] tabular-nums">
                    ₹{salaryCalc.pf.toLocaleString()}
                  </span>
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="p-1.5 bg-slate-50 hover:bg-slate-100 text-slate-600 hover:text-[#090D16] rounded-lg border border-slate-200 transition-colors flex items-center justify-center cursor-pointer"
                    title="Edit PF in Salary Settings"
                    aria-label="Edit PF in Salary Settings"
                  >
                    <Sliders className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* 2. ESI */}
              <div className="flex items-center justify-between py-1 border-b border-slate-100">
                <div className="min-w-0 pr-2">
                  <span className="font-semibold text-[#090D16] block">ESI</span>
                  <span className="text-[10px] text-slate-400 block">Employee State Ins. · Edit in Settings</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-bold text-xs text-[#090D16] tabular-nums">
                    ₹{salaryCalc.esi.toLocaleString()}
                  </span>
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="p-1.5 bg-slate-50 hover:bg-slate-100 text-slate-600 hover:text-[#090D16] rounded-lg border border-slate-200 transition-colors flex items-center justify-center cursor-pointer"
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
                    <span className="font-semibold text-[#090D16]">Advance</span>
                    {!salaryCalc.isAdvanceDefault && (
                      <span className="text-[10px] font-semibold text-amber-700">· Custom</span>
                    )}
                    {onOpenLoans && (
                      <button
                        type="button"
                        onClick={onOpenLoans}
                        className="text-[10px] font-bold text-emerald-700 hover:text-emerald-800 underline underline-offset-2 cursor-pointer whitespace-nowrap"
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
                      className={`w-full pl-5 pr-1.5 py-1 bg-slate-50 hover:bg-white focus:bg-white border rounded-lg font-bold text-xs text-right outline-none tabular-nums transition-all ${
                        !salaryCalc.isAdvanceDefault
                          ? 'border-amber-400 bg-amber-50/30 focus:border-[#090D16] focus:ring-2 focus:ring-[#090D16]/10'
                          : 'border-slate-200 focus:border-[#090D16] focus:ring-2 focus:ring-[#090D16]/10'
                      }`}
                    />
                  </div>
                  {!salaryCalc.isAdvanceDefault && (
                    <button
                      type="button"
                      onClick={() => handleResetDeductionToDefault('advance')}
                      className="p-1 text-slate-400 hover:text-[#090D16] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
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
                  <span className="font-semibold text-[#090D16] block">Half Day Deduction</span>
                  <span className="text-[10px] text-slate-400">
                    {salaryCalc.halfDaysCount} half day(s) × (Per Day ÷ 2)
                  </span>
                </div>
                <span className="font-bold text-rose-700 tabular-nums">
                  ₹{salaryCalc.halfDayDeduction.toLocaleString()}
                </span>
              </div>

              {/* 5. Leave Incentive Deduction */}
              <div className="flex items-center justify-between py-0.5">
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-[#090D16]">Leave Deduction</span>
                    {!salaryCalc.isOtherDeductionDefault && (
                      <span className="text-[10px] font-semibold text-amber-700">· Custom</span>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400 block">
                    {salaryCalc.leaveDays > 2
                      ? `${salaryCalc.leaveDays} leaves (2 bonus subtracted) = ${salaryCalc.deductedLeaveDays || 0}d × ₹${salaryCalc.perDaySalary}/day`
                      : salaryCalc.leaveDays > 0
                      ? `${salaryCalc.leaveDays} leave(s) (Covered under free bonus leaves — ₹0)`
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
                      className={`w-full pl-5 pr-1.5 py-1 bg-slate-50 hover:bg-white focus:bg-white border rounded-lg font-bold text-xs text-right outline-none tabular-nums transition-all ${
                        !salaryCalc.isOtherDeductionDefault
                          ? 'border-amber-400 bg-amber-50/30 focus:border-[#090D16] focus:ring-2 focus:ring-[#090D16]/10'
                          : 'border-slate-200 focus:border-[#090D16] focus:ring-2 focus:ring-[#090D16]/10'
                      }`}
                    />
                  </div>
                  {!salaryCalc.isOtherDeductionDefault && (
                    <button
                      type="button"
                      onClick={() => handleResetDeductionToDefault('otherDeduction')}
                      className="p-1 text-slate-400 hover:text-[#090D16] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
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

        {/* ==================================================== */}
        {/* CARD 3: LEAVE + HOLIDAY INCENTIVE */}
        {/* ==================================================== */}
        <div className="lg:col-span-5 sb-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
              <div className="flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[#090D16]" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#090D16]">
                  Leave &amp; Holiday
                </h3>
              </div>
              <span
                className={`text-[11px] font-bold shrink-0 ${
                  !isMonthCompleted
                    ? 'text-amber-700'
                    : salaryCalc.isLeaveIncentiveEligible
                    ? 'text-emerald-700'
                    : 'text-slate-400'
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
                <span className="font-bold text-[#090D16] tabular-nums">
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
      </div>
    </div>
  );
};
