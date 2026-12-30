import React from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import {
  BarChart3,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Fuel,
  HandCoins,
  Loader2,
  LogIn,
  LogOut,
  MailCheck,
  Receipt,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sliders,
  Smartphone,
  Target,
  User,
  Wallet,
} from 'lucide-react';
import { AdvanceLoanItem, ExpenseClaimItem, MonthData, SalarySettings } from '../types';
import { calculateMonthlySalary } from '../utils/salaryCalculator';
import { getMonthIndex } from '../utils/dateUtils';
import { getAdvanceLoanRemaining } from '../utils/storage';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface ProfileViewProps {
  selectedMonth: string;
  monthData: MonthData;
  settings: SalarySettings;
  advanceLoans: AdvanceLoanItem[];
  expenses: ExpenseClaimItem[];
  currentUser: FirebaseUser | null;
  emailVerifiedOverride?: boolean;
  syncStatus: 'connected' | 'syncing' | 'offline' | 'error' | 'disconnected';
  isSyncing: boolean;
  onOpenAuth: () => void;
  onSignOut?: () => void;
  onSyncNow: () => void;
  onOpenSettings: () => void;
  onOpenSalarySlip: () => void;
  onGoToSalary: () => void;
  onGoToLoans: () => void;
  onGoToYearly: () => void;
  onGoToPlanner: () => void;
  onGoToExpenses: () => void;
  onExportPdf: () => void;
  onExportExcel: () => void;
  onExportBackup?: () => void;
  onImportBackup?: (file: File) => void;
  onClearCurrentMonth: () => void;
  isAdmin?: boolean;
  onGoToAdmin?: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  selectedMonth,
  monthData,
  settings,
  advanceLoans,
  expenses,
  currentUser,
  emailVerifiedOverride,
  onOpenAuth,
  onSignOut,
  onOpenSettings,
  onOpenSalarySlip,
  onGoToSalary,
  onGoToLoans,
  onGoToYearly,
  onGoToPlanner,
  onGoToExpenses,
  onExportPdf,
  onExportExcel,
  onClearCurrentMonth,
  isAdmin = false,
  onGoToAdmin,
}) => {
  const { isInstallable, isInstalled, promptInstall } = usePWAInstall();
  const [isSharingReport, setIsSharingReport] = React.useState(false);
  const [shareFeedback, setShareFeedback] = React.useState<{
    message: string;
    whatsappUrl?: string;
  } | null>(null);

  const handleShareReport = async () => {
    try {
      setIsSharingReport(true);
      setShareFeedback(null);
      const { shareMonthlyReport } = await import('../utils/pdfExporter');
      const result = await shareMonthlyReport(selectedMonth, monthData, settings);
      if (result.method === 'native') {
        setShareFeedback({ message: 'Report shared successfully.' });
      } else if (result.method === 'whatsapp') {
        setShareFeedback({
          message: `PDF saved (${result.fileName}) and summary copied. Send it on WhatsApp below.`,
          whatsappUrl: result.whatsappUrl,
        });
      }
    } catch (err) {
      console.error('Failed to share monthly report:', err);
      setShareFeedback({ message: 'Could not prepare the report. Please try again.' });
    } finally {
      setIsSharingReport(false);
    }
  };

  const salaryCalc = calculateMonthlySalary(selectedMonth, monthData, settings);
  const loggedDaysCount = Object.keys(monthData.dailyEntries || {}).length;
  const totalLoanPending = advanceLoans.reduce((sum, item) => sum + getAdvanceLoanRemaining(item), 0);
  const activeLoansCount = advanceLoans.filter((item) => getAdvanceLoanRemaining(item) > 0).length;
  const pendingExpenseClaim = expenses
    .filter((e) => e.monthName === selectedMonth && !e.isClaimed)
    .reduce((sum, e) => sum + e.amount, 0);
  const targetSalaryGoal = monthData.salaryData?.targetSalary || 0;

  const isSlipReady = Boolean(salaryCalc.isMonthCompleted) && salaryCalc.loggedDaysCount > 0;

  const displayName =
    currentUser?.displayName ||
    (currentUser?.email ? currentUser.email.split('@')[0] : 'Guest User');
  const displayEmail = currentUser?.email || 'Personal account';
  const avatarInitial = (displayName[0] || 'S').toUpperCase();

  return (
    <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-4 items-start sb-fade-up">
      <div className="lg:col-span-5 flex flex-col gap-4 min-w-0">
      {/* 1. ACCOUNT CARD */}
      <section className="sb-hero-obsidian rounded-2xl p-5 text-white overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-emerald-400/25 via-white/10 to-white/5 border border-white/15 flex items-center justify-center shrink-0 text-xl font-extrabold text-white shadow-inner">
              {currentUser ? avatarInitial : <User className="w-5.5 h-5.5 text-emerald-300" />}
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-extrabold tracking-[-0.02em] text-white break-words leading-tight">
                {displayName}
              </h2>
              <p className="text-xs text-slate-300/85 break-all mt-1">{displayEmail}</p>
              {currentUser && (() => {
                const isVerified = emailVerifiedOverride ?? Boolean(currentUser.emailVerified);
                return (
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className={`mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold cursor-pointer ${
                      isVerified
                        ? 'text-emerald-300 hover:text-emerald-200'
                        : 'text-amber-300 hover:text-amber-200 underline underline-offset-2'
                    }`}
                  >
                    {isVerified ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Email Verified</span>
                      </>
                    ) : (
                      <>
                        <MailCheck className="w-3.5 h-3.5" />
                        <span>Verify Email</span>
                      </>
                    )}
                  </button>
                );
              })()}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {currentUser ? (
              <button
                type="button"
                onClick={() => (onSignOut ? onSignOut() : onOpenAuth())}
                className="w-full sm:w-auto px-4 py-2 rounded-xl bg-white hover:bg-rose-50 text-rose-700 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap active:scale-[0.97]"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="w-full sm:w-auto px-4 py-2 rounded-xl bg-white hover:bg-emerald-50 text-[#090D16] text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap active:scale-[0.97]"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>

        {/* Clean inline account overview metrics */}
        <div className="mt-4 pt-3.5 border-t border-white/10 grid grid-cols-3 gap-2 sm:gap-4">
          <div className="min-w-0">
            <span className="text-[10.5px] font-medium text-slate-400 block whitespace-nowrap">
              Logged
            </span>
            <span className="text-sm sm:text-base font-extrabold text-white tabular-nums mt-0.5 block whitespace-nowrap">
              {loggedDaysCount}/{salaryCalc.totalDays}d
            </span>
          </div>
          <div className="min-w-0 border-l border-white/10 pl-3">
            <span className="text-[10.5px] font-medium text-slate-400 block whitespace-nowrap">
              Net Pay
            </span>
            <span className="text-sm sm:text-base font-extrabold text-emerald-300 tabular-nums mt-0.5 block whitespace-nowrap">
              ₹{salaryCalc.netSalary.toLocaleString()}
            </span>
          </div>
          <div className="min-w-0 border-l border-white/10 pl-3">
            <span className="text-[10.5px] font-medium text-slate-400 block whitespace-nowrap">
              Total OT
            </span>
            <span className="text-[12px] sm:text-sm font-extrabold text-white tabular-nums mt-1 block whitespace-nowrap">
              {salaryCalc.totalOtFormatted}
            </span>
          </div>
        </div>
      </section>

      {/* 2. PAY & SHIFT RULES SUMMARY */}
      <section className="sb-card rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-100">
          <h3 className="text-[13px] font-bold text-[#090D16] tracking-[-0.01em] leading-none">
            Pay &amp; Shift Rules
          </h3>
          <button
            type="button"
            onClick={onOpenSettings}
            className="px-3.5 py-1.5 rounded-xl sb-btn-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Settings</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
          <div className="p-3.5 flex flex-col justify-between">
            <span className="text-[11px] font-semibold text-slate-500">
              Basic Pay
            </span>
            <span className="font-extrabold text-sm text-[#090D16] tabular-nums mt-1">
              ₹{(settings.basicSalary || 0).toLocaleString()}
            </span>
          </div>

          <div className="p-3.5 border-l border-slate-100 sm:border-l-0 flex flex-col justify-between">
            <span className="text-[11px] font-semibold text-slate-500">
              Daily Duty
            </span>
            <span className="font-extrabold text-sm text-[#090D16] tabular-nums mt-1">
              {settings.dailyDutyHours || '08:30'} hrs
            </span>
          </div>

          <div className="p-3.5 flex flex-col justify-between">
            <span className="text-[11px] font-semibold text-slate-500">
              Weekly Off
            </span>
            <span className="font-extrabold text-sm text-[#090D16] mt-1 break-words">
              {settings.weeklyOff || 'Sunday'}
            </span>
          </div>

          <div className="p-3.5 border-l border-slate-100 sm:border-l-0 flex flex-col justify-between">
            <span className="text-[11px] font-semibold text-slate-500">
              PF / ESI
            </span>
            <span className="font-extrabold text-xs sm:text-sm text-[#090D16] tabular-nums mt-1 break-words">
              ₹{(settings.defaultPf || 0).toLocaleString()} / ₹{(settings.defaultEsi || 0).toLocaleString()}
            </span>
          </div>
        </div>
      </section>
      </div>

      <div className="lg:col-span-7 flex flex-col gap-4 min-w-0">
      {/* ADMIN DASHBOARD (Visible only to Admin) */}
      {isAdmin && onGoToAdmin && (
        <button
          type="button"
          onClick={onGoToAdmin}
          className="w-full sb-hero-obsidian rounded-2xl p-4 text-white flex items-center justify-between gap-3 text-left cursor-pointer group transition-transform active:scale-[0.99]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="block text-[13.5px] font-extrabold text-white leading-snug">
                Admin Dashboard
              </span>
              <span className="block text-[11px] text-slate-300/85 leading-snug mt-0.5 break-words">
                View all staff attendance, OT, salaries &amp; payroll exports
              </span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-emerald-300 group-hover:translate-x-0.5 transition-transform shrink-0" />
        </button>
      )}

      {/* 3. PAYROLL & TOOLS */}
      <section className="sb-card rounded-2xl p-2 divide-y divide-slate-100">
        {/* Monthly Salary Breakdown */}
        <button
          type="button"
          onClick={onGoToSalary}
          className="w-full px-2.5 sm:px-3 py-3 hover:bg-slate-50 rounded-xl transition-colors flex items-center justify-between gap-2 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-[#090D16] group-hover:bg-[#090D16] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
              <Wallet className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <span className="block text-[12px] sm:text-[13px] font-bold text-[#090D16] leading-snug whitespace-nowrap">
                Monthly Salary Breakdown
              </span>
              <span className="block text-[11px] text-slate-500 leading-snug break-words mt-0.5">
                {selectedMonth} earnings &amp; deductions
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <span className="text-xs font-extrabold text-emerald-700 tabular-nums whitespace-nowrap">
              ₹{salaryCalc.netSalary.toLocaleString()}
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#090D16] transition-colors" />
          </div>
        </button>

        {/* Monthly Target & OT Planner */}
        <button
          type="button"
          onClick={onGoToPlanner}
          className="w-full px-3 py-3 hover:bg-slate-50 rounded-xl transition-colors flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-[#090D16] group-hover:bg-[#090D16] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
              <Target className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs sm:text-[13px] font-bold text-[#090D16] leading-snug">
                Target &amp; OT Planner
              </span>
              <span className="block text-[11px] text-slate-500 leading-snug break-words">
                Plan OT hours &amp; bills needed to hit salary goal
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-bold text-slate-700 tabular-nums">
              {targetSalaryGoal > 0 ? `₹${targetSalaryGoal.toLocaleString()}` : 'Set Goal'}
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#090D16] transition-colors" />
          </div>
        </button>

        {/* Notes & Expense Claim */}
        <button
          type="button"
          onClick={onGoToExpenses}
          className="w-full px-3 py-3 hover:bg-slate-50 rounded-xl transition-colors flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-[#090D16] group-hover:bg-[#090D16] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
              <Fuel className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs sm:text-[13px] font-bold text-[#090D16] leading-snug">
                Notes &amp; Expense Claim
              </span>
              <span className="block text-[11px] text-slate-500 leading-snug break-words">
                Petrol, travel, food claims &amp; daily shift notes
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`text-xs font-bold tabular-nums ${
                pendingExpenseClaim > 0 ? 'text-amber-700' : 'text-slate-500'
              }`}
            >
              {pendingExpenseClaim > 0 ? `₹${pendingExpenseClaim.toLocaleString()}` : '₹0'}
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#090D16] transition-colors" />
          </div>
        </button>

        {/* Advance & Loan Tracker */}
        <button
          type="button"
          onClick={onGoToLoans}
          className="w-full px-3 py-3 hover:bg-slate-50 rounded-xl transition-colors flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-[#090D16] group-hover:bg-[#090D16] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
              <HandCoins className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs sm:text-[13px] font-bold text-[#090D16] leading-snug">
                Advance &amp; Loan Tracker
              </span>
              <span className="block text-[11px] text-slate-500 leading-snug break-words">
                {activeLoansCount > 0
                  ? `${activeLoansCount} active · track EMIs & repayments`
                  : 'Log salary advances, EMIs & balances'}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`text-xs font-bold tabular-nums ${
                totalLoanPending > 0 ? 'text-rose-700' : 'text-slate-500'
              }`}
            >
              {totalLoanPending > 0 ? `₹${totalLoanPending.toLocaleString()} due` : '₹0 due'}
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#090D16] transition-colors" />
          </div>
        </button>

        {/* Yearly Summary & Month Comparison */}
        <button
          type="button"
          onClick={onGoToYearly}
          className="w-full px-3 py-3 hover:bg-slate-50 rounded-xl transition-colors flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-[#090D16] group-hover:bg-[#090D16] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs sm:text-[13px] font-bold text-[#090D16] leading-snug">
                Yearly Summary &amp; Comparison
              </span>
              <span className="block text-[11px] text-slate-500 leading-snug break-words">
                12-month earnings chart &amp; month-to-month compare
              </span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#090D16] transition-colors shrink-0" />
        </button>

        {/* Salary Slip */}
        <button
          type="button"
          onClick={onOpenSalarySlip}
          className="w-full px-3 py-3 hover:bg-slate-50 rounded-xl transition-colors flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-[#090D16] group-hover:bg-[#090D16] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
              <Receipt className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs sm:text-[13px] font-bold text-[#090D16] leading-snug">
                Salary Slip
              </span>
              <span className="block text-[11px] text-slate-500 leading-snug break-words">
                {isSlipReady
                  ? `${selectedMonth} payslip ready to view & download`
                  : `Generates after ${selectedMonth} ${salaryCalc.totalDays} completes`}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`text-[11px] font-bold tabular-nums ${
                isSlipReady ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {isSlipReady ? 'Ready' : `Day ${salaryCalc.totalDays}`}
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#090D16] transition-colors" />
          </div>
        </button>
      </section>

      {/* 4. REPORTS, EXPORT & DATA SAFETY */}
      <section className="sb-card rounded-2xl p-2 divide-y divide-slate-100">
        {/* Share Monthly Report (WhatsApp / PDF) */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={handleShareReport}
            disabled={isSharingReport}
            className="w-full px-3 py-3 hover:bg-slate-50 disabled:opacity-60 rounded-xl transition-colors flex items-center justify-between gap-3 text-left cursor-pointer group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                {isSharingReport ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Share2 className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <span className="block text-xs sm:text-[13px] font-bold text-[#090D16] leading-snug">
                  {isSharingReport ? 'Preparing Report...' : 'Share Monthly Report'}
                </span>
                <span className="block text-[11px] text-slate-500 leading-snug break-words">
                  1-tap WhatsApp summary &amp; PDF for {selectedMonth}
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all shrink-0" />
          </button>

          {shareFeedback && (
            <div className="mx-3 mb-2 p-2.5 rounded-xl bg-emerald-50/80 border border-emerald-200/80 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-emerald-900 font-medium leading-snug flex-1 min-w-0">
                {shareFeedback.message}
              </span>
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
        </div>

        {/* Export PDF */}
        <button
          type="button"
          onClick={onExportPdf}
          className="w-full px-3 py-3 hover:bg-slate-50 rounded-xl transition-colors flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-[#090D16] group-hover:bg-[#090D16] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs sm:text-[13px] font-bold text-[#090D16] leading-snug">
                Export PDF Report
              </span>
              <span className="block text-[11px] text-slate-500 leading-snug break-words">
                Printable {selectedMonth} attendance log (.pdf)
              </span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#090D16] transition-colors shrink-0" />
        </button>

        {/* Export Excel */}
        <button
          type="button"
          onClick={onExportExcel}
          className="w-full px-3 py-3 hover:bg-slate-50 rounded-xl transition-colors flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-[#090D16] group-hover:bg-[#090D16] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs sm:text-[13px] font-bold text-[#090D16] leading-snug">
                Export Excel Sheet
              </span>
              <span className="block text-[11px] text-slate-500 leading-snug break-words">
                {selectedMonth} spreadsheet with formulas (.xlsx)
              </span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#090D16] transition-colors shrink-0" />
        </button>

        {/* Install PWA App (shown only when installable) */}
        {isInstallable && !isInstalled && (
          <button
            type="button"
            onClick={promptInstall}
            className="w-full px-3 py-3 hover:bg-slate-50 rounded-xl transition-colors flex items-center justify-between gap-3 text-left cursor-pointer group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-slate-100 text-[#090D16] group-hover:bg-[#090D16] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                <Smartphone className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="block text-xs sm:text-[13px] font-bold text-[#090D16] leading-snug">
                  Install SalaryBro App
                </span>
                <span className="block text-[11px] text-slate-500 leading-snug break-words">
                  Add to Home Screen for faster access
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#090D16] transition-colors shrink-0" />
          </button>
        )}

        {/* Clear Month Data */}
        <button
          type="button"
          onClick={onClearCurrentMonth}
          className="w-full px-3 py-3 hover:bg-rose-50/70 rounded-xl transition-colors flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 group-hover:bg-rose-600 group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
              <RotateCcw className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs sm:text-[13px] font-bold text-rose-700 leading-snug">
                Clear {selectedMonth} Data
              </span>
              <span className="block text-[11px] text-slate-500 leading-snug break-words">
                {loggedDaysCount} day(s) currently logged
              </span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-rose-300 group-hover:text-rose-600 transition-colors shrink-0" />
        </button>
      </section>
      </div>
    </div>
  );
};
