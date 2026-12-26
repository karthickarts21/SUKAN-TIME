import React, { useState } from 'react';
import { ModalPortal } from './ModalPortal';
import {
  AlertTriangle,
  Award,
  Banknote,
  Calendar,
  CalendarClock,
  CheckCircle,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  IndianRupee,
  Landmark,
  MinusCircle,
  PlusCircle,
  Printer,
  Receipt,
  Share2,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { MonthData, SalarySettings } from '../types';
import { calculateMonthlySalary, getBillRate } from '../utils/salaryCalculator';
import { getMonthIndex } from '../utils/dateUtils';

interface SalarySlipModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedMonth: string;
  monthData: MonthData;
  settings: SalarySettings;
}

export const SalarySlipModal: React.FC<SalarySlipModalProps> = ({
  isOpen,
  onClose,
  selectedMonth,
  monthData,
  settings,
}) => {
  const [isDownloading, setIsDownloading] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<{
    message: string;
    whatsappUrl?: string;
  } | null>(null);

  if (!isOpen) return null;

  const salaryCalc = calculateMonthlySalary(selectedMonth, monthData, settings);

  // Check if the month's last date is completed (past month OR last day's end time logged)
  const now = new Date();
  const monthIdx = getMonthIndex(selectedMonth);
  const isPastMonth =
    salaryCalc.year < now.getFullYear() ||
    (salaryCalc.year === now.getFullYear() && monthIdx < now.getMonth());
  const isLastDayCompleted = Boolean(salaryCalc.hasLastDayEndTime) || isPastMonth;
  const canGenerateSlip = isLastDayCompleted && salaryCalc.loggedDaysCount > 0;

  if (!canGenerateSlip) {
    const isNotFinished = !isLastDayCompleted;
    return (
      <ModalPortal onClose={onClose}>
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm sb-backdrop-fade"
          onClick={onClose}
        >
          <div
            className="bg-white border border-slate-200/90 rounded-3xl shadow-2xl w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden sb-pop-in"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="salary-slip-warning-title"
            onClick={(e) => e.stopPropagation()}
          >
          {/* WARNING HEADER */}
          <div className="px-4 py-3.5 border-b border-amber-200/80 bg-amber-50/90 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-100 border border-amber-300/80 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <h2
                id="salary-slip-warning-title"
                className="font-display text-sm sm:text-base font-bold text-amber-950 tracking-tight"
              >
                {isNotFinished ? 'Salary Slip Not Ready Yet' : 'No Attendance Logged'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-amber-700/70 hover:text-amber-950 hover:bg-amber-200/60 rounded-xl transition-colors cursor-pointer"
              aria-label="Close warning"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* WARNING BODY */}
          <div className="p-4 space-y-3.5">
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              {isNotFinished ? (
                <>
                  Salary slip for{' '}
                  <strong className="font-bold text-slate-900">
                    {selectedMonth} {salaryCalc.year}
                  </strong>{' '}
                  will be generated only after the month&apos;s last date (
                  <strong className="font-mono text-slate-900">
                    {salaryCalc.totalDays} {selectedMonth} {salaryCalc.year}
                  </strong>
                  ) is completed.
                </>
              ) : (
                <>
                  No attendance entries were found for{' '}
                  <strong className="font-bold text-slate-900">
                    {selectedMonth} {salaryCalc.year}
                  </strong>
                  . Please log your attendance before generating a salary slip.
                </>
              )}
            </p>

            {isNotFinished && (
              <div className="rounded-xl bg-slate-50 border border-slate-200/85 p-3 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 font-medium flex items-center gap-1.5">
                    <CalendarClock className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Month Last Date</span>
                  </span>
                  <span className="font-bold text-[#090D16] tabular-nums">
                    {salaryCalc.totalDays} {selectedMonth} {salaryCalc.year}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 font-medium">Current Status</span>
                  <span className="font-bold text-amber-700 tabular-nums">
                    Pending Day {salaryCalc.totalDays} End Time
                  </span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 px-4 rounded-xl sb-btn-primary text-xs font-bold tracking-wide cursor-pointer"
            >
              Got It
            </button>
          </div>
          </div>
        </div>
      </ModalPortal>
    );
  }

  const handlePrint = async () => {
    try {
      setIsPrinting(true);
      const { printSalarySlipPdf } = await import('../utils/pdfExporter');
      await printSalarySlipPdf(selectedMonth, monthData, settings);
    } catch (err) {
      console.error('Failed to print salary slip PDF, falling back to window.print():', err);
      window.print();
    } finally {
      setIsPrinting(false);
    }
  };

  const handleDownloadPdf = async () => {
    try {
      setIsDownloading(true);
      const { exportSalarySlipPdf } = await import('../utils/pdfExporter');
      await exportSalarySlipPdf(selectedMonth, monthData, settings);
    } catch (err) {
      console.error('Failed to download salary slip PDF:', err);
    } finally {
      setIsDownloading(false);
    }
  };

  const handleShare = async () => {
    try {
      setIsSharing(true);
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
      setIsSharing(false);
    }
  };

  return (
    <ModalPortal onClose={onClose}>
      <div
        data-sb-print-modal="true"
        className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-sm sb-backdrop-fade print:p-0 print:m-0 print:static print:bg-white print:z-auto print:block"
        onClick={onClose}
      >
        <div
          className="bg-white border border-slate-200/90 rounded-3xl shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden sb-pop-in print:border-none print:shadow-none print:rounded-none print:max-h-none print:max-w-none print:overflow-visible print:w-full print:m-0 print:p-0"
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.stopPropagation()}
        >
        {/* MODAL ACTION BAR (NOT VISIBLE WHEN PRINTED) */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-white/10 flex items-center justify-between sb-hero-obsidian text-white shrink-0 print:hidden">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center">
              <Receipt className="w-4 h-4 text-emerald-400" />
            </div>
            <h2 className="text-sm sm:text-base font-bold text-white tracking-[-0.01em]">
              Salary Payslip — {selectedMonth} {salaryCalc.year}
            </h2>
          </div>
          {/* HEADER BUTTONS: ONLY CLOSE BUTTON (DOWNLOAD PDF & PRINT REMOVED ON PC & MOBILE) */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
              title="Close"
              aria-label="Close Salary Slip"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* PRINTABLE SALARY SLIP CONTENT */}
        <div className="p-5 sm:p-8 overflow-y-auto space-y-5 text-slate-900 flex-1 print:p-0 print:overflow-visible print:text-black">
          {/* SLIP HEADER */}
          <div className="text-center pb-4 border-b-2 border-[#090D16]">
            <div className="flex items-center justify-center gap-2 mb-1">
              <img src="/logo.png" alt="SalaryBro" className="w-7 h-7 object-contain" />
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-[-0.03em] text-[#090D16] uppercase">
                SalaryBro Salary Slip
              </h1>
            </div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Pay Period: {selectedMonth} {salaryCalc.year}
            </p>
          </div>

          {/* 1. ATTENDANCE SUMMARY */}
          <div className="bg-slate-50/90 p-3.5 rounded-2xl border border-slate-200/85 print:bg-transparent print:border-slate-400">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-700 mb-2.5 pb-1.5 border-b border-slate-200/80">
              ATTENDANCE SUMMARY
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs font-mono text-center">
              <div className="p-2 bg-white rounded-xl border border-slate-200/80">
                <span className="block text-[10px] text-slate-500 font-bold uppercase">Working Days</span>
                <span className="font-bold text-sm text-slate-900 tabular-nums">{salaryCalc.workingDays}</span>
              </div>
              <div className="p-2 bg-white rounded-xl border border-slate-200/80">
                <span className="block text-[10px] text-slate-500 font-bold uppercase">Present</span>
                <span className="font-bold text-sm text-emerald-700 tabular-nums">{salaryCalc.presentDays}</span>
              </div>
              <div className="p-2 bg-white rounded-xl border border-slate-200/80">
                <span className="block text-[10px] text-slate-500 font-bold uppercase">Leave</span>
                <span className="font-bold text-sm text-rose-700 tabular-nums">{salaryCalc.leaveDays}</span>
              </div>
              <div className="p-2 bg-white rounded-xl border border-slate-200/80">
                <span className="block text-[10px] text-slate-500 font-bold uppercase">Half Days</span>
                <span className="font-bold text-sm text-slate-800 tabular-nums">{salaryCalc.halfDaysCount}</span>
              </div>
              <div className="p-2 bg-white rounded-xl border border-slate-200/80 col-span-2 sm:col-span-1">
                <span className="block text-[10px] text-slate-500 font-bold uppercase">OT Hours</span>
                <span className="font-bold text-sm text-[#090D16] tabular-nums">{salaryCalc.totalOtFormatted}</span>
              </div>
            </div>
          </div>

          {/* 2. EARNINGS & DEDUCTIONS DUAL COLUMNS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* EARNINGS */}
            <div className="border border-slate-200/90 rounded-2xl overflow-hidden print:border-slate-400">
              <div className="bg-emerald-50/80 text-emerald-900 px-3.5 py-2 border-b border-emerald-200/80 font-bold text-xs uppercase tracking-wider flex items-center justify-between">
                <span>EARNINGS</span>
                <span>AMOUNT</span>
              </div>
              <div className="p-3.5 space-y-2 text-xs divide-y divide-slate-100">
                <div className="flex items-center justify-between pt-1">
                  <span className="text-slate-700">Basic Salary</span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                    ₹{salaryCalc.earnedBasicSalary.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1.5">
                  <span className="text-slate-700">Early Incentive</span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                    ₹{salaryCalc.earlyIncentive.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1.5">
                  <span className="text-slate-700">
                    Bill Incentive{salaryCalc.billCount > 0 ? ` (${salaryCalc.billCount} bills × ₹${getBillRate(settings)})` : ''}
                  </span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                    ₹{salaryCalc.billIncentive.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1.5">
                  <span className="text-slate-700">
                    Leave Incentive{salaryCalc.leaveBonusDays ? ` (${salaryCalc.leaveBonusDays}d × ₹${salaryCalc.perDaySalary})` : ''}
                  </span>
                  <span className="font-mono font-bold text-emerald-700 tabular-nums">
                    ₹{salaryCalc.leaveIncentive.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1.5">
                  <span className="text-slate-700">
                    Holiday Incentive{salaryCalc.holidayWorkedDays ? ` (${salaryCalc.holidayWorkedDays}d × ₹${salaryCalc.perDaySalary})` : ''}
                  </span>
                  <span className="font-mono font-bold text-emerald-700 tabular-nums">
                    ₹{(salaryCalc.holidayWorkedSalary || 0).toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1.5">
                  <div>
                    <span className="text-slate-700 block">
                      OT Incentive (@ ₹{salaryCalc.perHourRate}/hr)
                    </span>
                    {(salaryCalc.totalShortageMinutes || 0) > 0 && (
                      <span className="text-[10px] text-slate-400 block">
                        Net: {salaryCalc.netPayableOtFormatted} (Gross: {salaryCalc.totalOtFormatted} - Shortage: {salaryCalc.totalShortageFormatted})
                      </span>
                    )}
                  </div>
                  <span className="font-bold text-[#090D16] tabular-nums">
                    ₹{salaryCalc.otIncentive.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2.5 border-t-2 border-slate-200 font-bold text-slate-900">
                  <span className="uppercase text-[11px]">TOTAL EARNINGS</span>
                  <span className="font-mono font-extrabold text-sm text-emerald-700 tabular-nums">
                    ₹{salaryCalc.totalEarnings.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            {/* DEDUCTIONS */}
            <div className="border border-slate-200/90 rounded-2xl overflow-hidden print:border-slate-400">
              <div className="bg-rose-50/80 text-rose-900 px-3.5 py-2 border-b border-rose-200/80 font-bold text-xs uppercase tracking-wider flex items-center justify-between">
                <span>DEDUCTIONS</span>
                <span>AMOUNT</span>
              </div>
              <div className="p-3.5 space-y-2 text-xs divide-y divide-slate-100">
                <div className="flex items-center justify-between pt-1">
                  <span className="text-slate-700">PF</span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                    ₹{salaryCalc.pf.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1.5">
                  <span className="text-slate-700">ESI</span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                    ₹{salaryCalc.esi.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1.5">
                  <span className="text-slate-700">Advance</span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                    ₹{salaryCalc.advance.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1.5">
                  <span className="text-slate-700">Half Day Deduction</span>
                  <span className="font-mono font-bold text-rose-700 tabular-nums">
                    ₹{salaryCalc.halfDayDeduction.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1.5">
                  <span className="text-slate-700">
                    Leave Incentive{(salaryCalc.deductedLeaveDays || 0) > 0 ? ` (${salaryCalc.deductedLeaveDays}d × ₹${salaryCalc.perDaySalary})` : salaryCalc.leaveDays > 0 ? ' (2d Bonus Free)' : ''}
                  </span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                    ₹{salaryCalc.otherDeduction.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2.5 border-t-2 border-slate-200 font-bold text-slate-900">
                  <span className="uppercase text-[11px]">TOTAL DEDUCTIONS</span>
                  <span className="font-mono font-extrabold text-sm text-rose-700 tabular-nums">
                    ₹{salaryCalc.totalDeductions.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 3. NET SALARY BOX & PAYOUT BREAKDOWN */}
          <div className="sb-hero-obsidian text-white rounded-2xl overflow-hidden print:bg-slate-100 print:text-black print:border print:border-slate-900 print:shadow-none">
            {/* NET SALARY HEADER ROW */}
            <div className="p-4 sm:p-5 flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <span className="block text-xs uppercase tracking-widest text-slate-400 font-bold print:text-slate-700">
                  NET PAYABLE SALARY
                </span>
                <span className="block text-[10px] text-slate-400 font-mono print:text-slate-600 mt-0.5">
                  {salaryCalc.hasLastDayEndTime ? (
                    <>
                      <span>Total Earnings</span>
                      <span className="block sm:inline"> – Total Deductions</span>
                    </>
                  ) : (
                    <span>Total Earnings — Deductions apply on Day {salaryCalc.totalDays} End Time</span>
                  )}
                </span>
              </div>
              <div className="text-right shrink-0">
                <span className="font-mono font-black text-2xl sm:text-3xl text-emerald-400 tabular-nums print:text-slate-950">
                  ₹{salaryCalc.netSalary.toLocaleString()}
                </span>
              </div>
            </div>

            {/* 3B. PAYOUT BREAKDOWN INSIDE THE SAME CARD CONTAINER ON MOBILE FOR CONSISTENT 16px ALIGNMENT */}
            <div className="sm:hidden border-t border-white/10 bg-slate-950/50 p-4 space-y-3 text-xs">
              {/* Bank Transfer */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-sky-400 tracking-wide">
                    <Landmark className="w-3.5 h-3.5 shrink-0" />
                    <span className="break-words leading-snug">Bank Transfer</span>
                  </span>
                  <span className="block text-[10px] text-sky-300/80 leading-tight mt-0.5">
                    Direct Account
                    <span className="block text-[10px] text-sky-300/80">Transfer (Basic Salary)</span>
                  </span>
                </div>
                <div className="text-right shrink-0 pt-0.5">
                  <span className="font-bold text-sm text-sky-300 tabular-nums">
                    ₹{salaryCalc.bankTransferAmount.toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Cash in Hand */}
              <div className="flex items-start justify-between gap-3 pt-2.5 border-t border-white/10">
                <div className="min-w-0 flex-1">
                  <span className={`flex items-center gap-1.5 text-xs font-bold tracking-wide ${
                    salaryCalc.cashInHandAmount < 0 ? 'text-rose-400' : 'text-emerald-400'
                  }`}>
                    <Banknote className="w-3.5 h-3.5 shrink-0" />
                    <span className="break-words leading-snug">Cash in Hand</span>
                  </span>
                  <span className={`block text-[10px] leading-tight mt-0.5 ${
                    salaryCalc.cashInHandAmount < 0 ? 'text-rose-300/80' : 'text-emerald-300/80'
                  }`}>
                    Balance Paid in Cash (Net Salary – Bank Transfer)
                  </span>
                </div>
                <div className="text-right shrink-0 pt-0.5">
                  <span className={`font-bold text-sm tabular-nums ${
                    salaryCalc.cashInHandAmount < 0 ? 'text-rose-400 font-extrabold' : 'text-emerald-300'
                  }`}>
                    {salaryCalc.cashInHandAmount < 0
                      ? `-₹${Math.abs(salaryCalc.cashInHandAmount).toLocaleString()}`
                      : `₹${salaryCalc.cashInHandAmount.toLocaleString()}`}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* DESKTOP ONLY & PRINT: 2-COLUMN PAYOUT BREAKDOWN */}
          <div className="hidden sm:grid grid-cols-2 gap-3 text-xs print:grid">
            <div className="bg-sky-50/70 border border-sky-200/80 rounded-2xl p-3.5 flex items-center justify-between print:border-slate-400">
              <div>
                <span className="flex items-center gap-1.5 text-[10px] uppercase font-bold text-sky-900 tracking-wider">
                  <Landmark className="w-3.5 h-3.5 text-sky-700" />
                  <span>Bank Transfer</span>
                </span>
                <span className="text-[10px] text-sky-700 block mt-0.5">
                  {salaryCalc.hasLastDayEndTime ? 'Direct Account Payout' : `Pending Day ${salaryCalc.totalDays} End Time`}
                </span>
              </div>
              <span className="font-bold text-sm sm:text-base text-sky-950 tabular-nums">
                ₹{salaryCalc.bankTransferAmount.toLocaleString()}
              </span>
            </div>

            <div className={`border rounded-2xl p-3.5 flex items-center justify-between print:border-slate-400 ${
              salaryCalc.cashInHandAmount < 0 ? 'bg-rose-50/70 border-rose-200/80' : 'bg-emerald-50/70 border-emerald-200/80'
            }`}>
              <div>
                <span className={`flex items-center gap-1.5 text-[10px] uppercase font-bold tracking-wider ${
                  salaryCalc.cashInHandAmount < 0 ? 'text-rose-900' : 'text-emerald-900'
                }`}>
                  <Banknote className={`w-3.5 h-3.5 ${salaryCalc.cashInHandAmount < 0 ? 'text-rose-700' : 'text-emerald-700'}`} />
                  <span>Cash in Hand</span>
                </span>
                <span className={`text-[10px] block mt-0.5 ${
                  salaryCalc.cashInHandAmount < 0 ? 'text-rose-700 font-semibold' : 'text-emerald-700'
                }`}>
                  {salaryCalc.cashInHandAmount < 0
                    ? 'Excess Bank Transfer (-)'
                    : salaryCalc.hasLastDayEndTime
                    ? 'Balance Cash Payout'
                    : `Pending Day ${salaryCalc.totalDays} End Time`}
                </span>
              </div>
              <span className={`font-mono font-bold text-sm sm:text-base tabular-nums ${
                salaryCalc.cashInHandAmount < 0 ? 'text-rose-700 font-black' : 'text-emerald-950'
              }`}>
                {salaryCalc.cashInHandAmount < 0
                  ? `-₹${Math.abs(salaryCalc.cashInHandAmount).toLocaleString()}`
                  : `₹${salaryCalc.cashInHandAmount.toLocaleString()}`}
              </span>
            </div>
          </div>

          {/* FOOTER SIGNATURES */}
          <div className="pt-6 grid grid-cols-2 gap-8 text-center text-xs text-slate-500">
            <div className="border-t border-slate-300 pt-2">
              <span className="font-semibold text-slate-700">Employee Signature</span>
            </div>
            <div className="border-t border-slate-300 pt-2">
              <span className="font-semibold text-slate-700">HR / Employer Authorized Signature</span>
            </div>
          </div>
        </div>

        {/* MODAL FOOTER BUTTONS (HIDDEN ON PRINT) */}
        <div className="px-4 sm:px-6 py-3 border-t border-slate-200/80 bg-slate-50/90 flex flex-col gap-2 shrink-0 print:hidden">
          {shareFeedback && (
            <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200/80 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-emerald-900 font-medium leading-snug">{shareFeedback.message}</span>
              {shareFeedback.whatsappUrl && (
                <a
                  href={shareFeedback.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 shrink-0 transition-colors"
                >
                  <span>Open WhatsApp</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}
          <div className="flex items-center justify-end sm:justify-between gap-2">
            <span className="hidden sm:inline text-xs text-slate-500 font-medium">
              Monthly Payslip
            </span>
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end flex-wrap">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 sm:flex-none px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold uppercase tracking-wider rounded-xl transition-colors cursor-pointer border border-slate-200 text-center"
              >
                CLOSE
              </button>
              <button
                type="button"
                onClick={handleShare}
                disabled={isSharing || isDownloading}
                className="flex-1 sm:flex-none px-3.5 py-2 sb-btn-emerald disabled:opacity-60 text-xs font-bold uppercase tracking-wider rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{isSharing ? 'SHARING...' : 'SHARE'}</span>
              </button>
              <button
                type="button"
                onClick={handlePrint}
                disabled={isPrinting || isDownloading}
                className="hidden sm:flex px-3.5 py-2 bg-white hover:bg-slate-100 disabled:opacity-60 text-slate-700 border border-slate-200 text-xs font-bold uppercase tracking-wider rounded-xl transition-colors items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{isPrinting ? 'PREPARING...' : 'PRINT'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={isDownloading}
                className="flex-1 sm:flex-none px-4 sm:px-5 py-2 sb-btn-primary disabled:opacity-60 text-xs font-bold uppercase tracking-wider rounded-xl flex items-center justify-center gap-1.5 cursor-pointer text-center"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isDownloading ? 'DOWNLOADING...' : 'PDF'}</span>
              </button>
            </div>
          </div>
        </div>
        </div>
      </div>
    </ModalPortal>
  );
};
