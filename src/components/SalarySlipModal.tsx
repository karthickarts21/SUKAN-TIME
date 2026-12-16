import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  Banknote,
  Calendar,
  CalendarClock,
  CheckCircle,
  Download,
  FileSpreadsheet,
  FileText,
  IndianRupee,
  MinusCircle,
  PlusCircle,
  Printer,
  Receipt,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { MonthData, SalarySettings } from '../types';
import { calculateMonthlySalary } from '../utils/salaryCalculator';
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
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-sm animate-in fade-in duration-200">
        <div
          className="bg-white border border-slate-200/90 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="salary-slip-warning-title"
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
                    <CalendarClock className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Month Last Date</span>
                  </span>
                  <span className="font-mono font-bold text-slate-900">
                    {salaryCalc.totalDays} {selectedMonth} {salaryCalc.year}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 font-medium">Current Status</span>
                  <span className="font-mono font-bold text-amber-700">
                    Pending Day {salaryCalc.totalDays} End Time
                  </span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-indigo-600 text-white text-xs font-bold tracking-wide transition-colors cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      </div>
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/55 backdrop-blur-sm animate-in fade-in duration-200 print:p-0 print:m-0 print:static print:bg-white print:z-auto print:block">
      <div
        className="bg-white border border-slate-200/90 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200 print:border-none print:shadow-none print:rounded-none print:max-h-none print:max-w-none print:overflow-visible print:w-full print:m-0 print:p-0"
        role="dialog"
        aria-modal="true"
      >
        {/* MODAL ACTION BAR (NOT VISIBLE WHEN PRINTED) */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-800 flex items-center justify-between bg-gradient-to-r from-slate-900 via-slate-900 to-indigo-950 text-white shrink-0 print:hidden">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center">
              <Receipt className="w-4 h-4 text-emerald-400" />
            </div>
            <h2 className="font-display text-sm sm:text-base font-bold text-white tracking-tight">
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
          <div className="text-center pb-4 border-b-2 border-slate-900">
            <div className="flex items-center justify-center gap-2 mb-1">
              <span className="w-6 h-6 rounded-lg bg-indigo-600 text-white font-bold text-xs flex items-center justify-center">
                ⏱
              </span>
              <h1 className="font-display text-xl sm:text-2xl font-black tracking-tight text-slate-900 uppercase">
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
                <span className="font-bold text-sm text-indigo-700 tabular-nums">{salaryCalc.totalOtFormatted}</span>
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
                    Bill Incentive{salaryCalc.billCount > 0 ? ` (${salaryCalc.billCount} bills × ₹30)` : ''}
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
                    <span className="text-slate-700 block">OT Incentive</span>
                    {(salaryCalc.totalShortageMinutes || 0) > 0 && (
                      <span className="text-[10px] text-slate-400 block">
                        Net: {salaryCalc.netPayableOtFormatted} (Gross: {salaryCalc.totalOtFormatted} - Shortage: {salaryCalc.totalShortageFormatted})
                      </span>
                    )}
                  </div>
                  <span className="font-mono font-bold text-indigo-700 tabular-nums">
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

          {/* 3. NET SALARY BOX & PAYOUT BREAKDOWN (MOBILE CONSISTENT 16px ALIGNMENT, DESKTOP UNCHANGED) */}
          <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 text-white rounded-2xl overflow-hidden shadow-md shadow-slate-900/10 print:bg-slate-100 print:text-black print:border print:border-slate-900">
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
                    <span className="shrink-0 text-sm">🏦</span>
                    <span className="break-words leading-snug">Bank Transfer</span>
                  </span>
                  <span className="block text-[10px] text-sky-300/80 leading-tight mt-0.5">
                    Direct Account
                    <span className="block text-[10px] text-sky-300/80">Transfer (Basic Salary)</span>
                  </span>
                </div>
                <div className="text-right shrink-0 pt-0.5">
                  <span className="font-mono font-bold text-sm text-sky-300 tabular-nums">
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
                    <span className="shrink-0 text-sm">💵</span>
                    <span className="break-words leading-snug">Cash in Hand</span>
                  </span>
                  <span className={`block text-[10px] leading-tight mt-0.5 ${
                    salaryCalc.cashInHandAmount < 0 ? 'text-rose-300/80' : 'text-emerald-300/80'
                  }`}>
                    Balance Paid in Cash (Net Salary – Bank Transfer)
                  </span>
                </div>
                <div className="text-right shrink-0 pt-0.5">
                  <span className={`font-mono font-bold text-sm tabular-nums ${
                    salaryCalc.cashInHandAmount < 0 ? 'text-rose-400 font-black' : 'text-emerald-300'
                  }`}>
                    {salaryCalc.cashInHandAmount < 0
                      ? `-₹${Math.abs(salaryCalc.cashInHandAmount).toLocaleString()}`
                      : `₹${salaryCalc.cashInHandAmount.toLocaleString()}`}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* DESKTOP ONLY & PRINT: ORIGINAL 2-COLUMN PAYOUT BREAKDOWN (UNCHANGED ON DESKTOP) */}
          <div className="hidden sm:grid grid-cols-2 gap-3 text-xs print:grid">
            <div className="bg-sky-50/70 border border-sky-200/80 rounded-2xl p-3.5 flex items-center justify-between print:border-slate-400">
              <div>
                <span className="block text-[10px] uppercase font-bold text-sky-900 tracking-wider">
                  🏦 Bank Transfer
                </span>
                <span className="text-[10px] text-sky-700">
                  {salaryCalc.hasLastDayEndTime ? 'Direct Account Payout' : `Pending Day ${salaryCalc.totalDays} End Time`}
                </span>
              </div>
              <span className="font-mono font-bold text-sm sm:text-base text-sky-950 tabular-nums">
                ₹{salaryCalc.bankTransferAmount.toLocaleString()}
              </span>
            </div>

            <div className={`border rounded-2xl p-3.5 flex items-center justify-between print:border-slate-400 ${
              salaryCalc.cashInHandAmount < 0 ? 'bg-rose-50/70 border-rose-200/80' : 'bg-emerald-50/70 border-emerald-200/80'
            }`}>
              <div>
                <span className={`block text-[10px] uppercase font-bold tracking-wider ${
                  salaryCalc.cashInHandAmount < 0 ? 'text-rose-900' : 'text-emerald-900'
                }`}>
                  💵 Cash in Hand
                </span>
                <span className={`text-[10px] ${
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
        <div className="px-4 sm:px-6 py-3.5 border-t border-slate-200/80 bg-slate-50/90 flex items-center justify-end sm:justify-between shrink-0 print:hidden">
          <span className="hidden sm:inline text-xs text-slate-500 font-medium">
            Monthly Payslip
          </span>
          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-none px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold uppercase tracking-wider rounded-xl transition-colors cursor-pointer border border-slate-200 text-center"
            >
              CLOSE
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
              className="flex-1 sm:flex-none px-4 sm:px-5 py-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 disabled:opacity-60 text-white text-xs font-bold uppercase tracking-wider rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-sm shadow-indigo-600/20 text-center"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isDownloading ? 'DOWNLOADING...' : 'DOWNLOAD PDF'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
