import React from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import {
  BarChart3,
  ChevronRight,
  Cloud,
  CloudOff,
  FileSpreadsheet,
  FileText,
  Fuel,
  HandCoins,
  LogIn,
  Receipt,
  RefreshCw,
  RotateCcw,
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
  syncStatus: 'connected' | 'syncing' | 'offline' | 'error' | 'disconnected';
  isSyncing: boolean;
  onOpenAuth: () => void;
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
  onClearCurrentMonth: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  selectedMonth,
  monthData,
  settings,
  advanceLoans,
  expenses,
  currentUser,
  syncStatus,
  isSyncing,
  onOpenAuth,
  onSyncNow,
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
}) => {
  const { isInstallable, isInstalled, promptInstall } = usePWAInstall();
  const salaryCalc = calculateMonthlySalary(selectedMonth, monthData, settings);
  const loggedDaysCount = Object.keys(monthData.dailyEntries || {}).length;
  const totalLoanPending = advanceLoans.reduce((sum, item) => sum + getAdvanceLoanRemaining(item), 0);
  const activeLoansCount = advanceLoans.filter((item) => getAdvanceLoanRemaining(item) > 0).length;
  const pendingExpenseClaim = expenses
    .filter((e) => e.monthName === selectedMonth && !e.isClaimed)
    .reduce((sum, e) => sum + e.amount, 0);
  const targetSalaryGoal = monthData.salaryData?.targetSalary || 0;

  const now = new Date();
  const monthIdx = getMonthIndex(selectedMonth);
  const isPastMonth =
    salaryCalc.year < now.getFullYear() ||
    (salaryCalc.year === now.getFullYear() && monthIdx < now.getMonth());
  const isSlipReady = (Boolean(salaryCalc.hasLastDayEndTime) || isPastMonth) && salaryCalc.loggedDaysCount > 0;

  const displayName =
    currentUser?.displayName ||
    (currentUser?.email ? currentUser.email.split('@')[0] : 'Guest User');
  const displayEmail = currentUser?.email || 'Local device storage only';
  const avatarInitial = (displayName[0] || 'S').toUpperCase();

  const syncMeta = (() => {
    if (!currentUser) {
      return {
        label: 'Local Mode',
        tone: 'bg-white/10 text-slate-300 border-white/15',
        icon: CloudOff,
      };
    }
    if (syncStatus === 'syncing' || isSyncing) {
      return {
        label: 'Syncing',
        tone: 'bg-amber-500/20 text-amber-300 border-amber-400/30',
        icon: RefreshCw,
      };
    }
    if (syncStatus === 'offline') {
      return {
        label: 'Offline',
        tone: 'bg-slate-500/20 text-slate-300 border-slate-400/30',
        icon: CloudOff,
      };
    }
    if (syncStatus === 'error') {
      return {
        label: 'Sync Issue',
        tone: 'bg-rose-500/20 text-rose-300 border-rose-400/30',
        icon: CloudOff,
      };
    }
    return {
      label: 'Cloud Synced',
      tone: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30',
      icon: Cloud,
    };
  })();

  const SyncIcon = syncMeta.icon;

  return (
    <div className="w-full max-w-3xl mx-auto flex flex-col gap-3">
      {/* 1. ACCOUNT & CLOUD SYNC CARD */}
      <section className="bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 border border-slate-800 rounded-2xl p-3.5 text-white shadow-md shadow-slate-900/10">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-indigo-500/25 border border-indigo-400/35 flex items-center justify-center shrink-0 text-base font-display font-extrabold text-indigo-200">
              {currentUser ? avatarInitial : <User className="w-5 h-5 text-indigo-300" />}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-base font-bold tracking-tight text-white break-words">
                  {displayName}
                </h2>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold border ${syncMeta.tone}`}
                >
                  <SyncIcon className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>{syncMeta.label}</span>
                </span>
              </div>
              <p className="text-xs text-slate-300 break-all mt-0.5">{displayEmail}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {currentUser ? (
              <>
                <button
                  type="button"
                  onClick={onSyncNow}
                  disabled={isSyncing}
                  className="flex-1 sm:flex-none px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-60 text-white border border-white/15 text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>{isSyncing ? 'Syncing' : 'Sync'}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Account</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="w-full sm:w-auto px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In for Cloud Sync</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 2. PAY & SHIFT RULES SUMMARY */}
      <section className="bg-white border border-slate-200/85 rounded-2xl p-3.5 shadow-2xs">
        <div className="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-slate-100">
          <h3 className="font-display text-xs sm:text-sm font-bold text-slate-900 leading-none">
            Pay &amp; Shift Rules
          </h3>
          <button
            type="button"
            onClick={onOpenSettings}
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-indigo-600 text-slate-700 hover:text-white text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Edit Settings</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 items-stretch">
          <div className="h-full rounded-xl border border-slate-200/80 bg-slate-50/75 p-2.5 flex flex-col justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Basic Pay
            </span>
            <span className="font-mono font-extrabold text-sm text-slate-900 tabular-nums mt-1">
              ₹{(settings.basicSalary || 0).toLocaleString()}
            </span>
          </div>

          <div className="h-full rounded-xl border border-slate-200/80 bg-slate-50/75 p-2.5 flex flex-col justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Daily Duty
            </span>
            <span className="font-mono font-extrabold text-sm text-slate-900 tabular-nums mt-1">
              {settings.dailyDutyHours || '08:30'} hrs
            </span>
          </div>

          <div className="h-full rounded-xl border border-slate-200/80 bg-slate-50/75 p-2.5 flex flex-col justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Weekly Off
            </span>
            <span className="font-mono font-extrabold text-sm text-slate-900 mt-1 break-words">
              {settings.weeklyOff || 'Sunday'}
            </span>
          </div>

          <div className="h-full rounded-xl border border-slate-200/80 bg-slate-50/75 p-2.5 flex flex-col justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              PF / ESI
            </span>
            <span className="font-mono font-extrabold text-xs sm:text-sm text-slate-900 tabular-nums mt-1 break-words">
              ₹{(settings.defaultPf || 0).toLocaleString()} / ₹{(settings.defaultEsi || 0).toLocaleString()}
            </span>
          </div>
        </div>
      </section>

      {/* 3. NEAT GROUPED MENU LIST (ZERO DUPLICATE ITEMS, FULL VISIBLE TEXT) */}
      <section className="bg-white border border-slate-200/85 rounded-2xl p-2 shadow-2xs divide-y divide-slate-100">
        {/* Monthly Salary Breakdown */}
        <button
          type="button"
          onClick={onGoToSalary}
          className="w-full px-2.5 py-3 hover:bg-slate-50 rounded-xl transition-colors flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200/70 flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                Monthly Salary Breakdown
              </span>
              <span className="block text-[11px] text-slate-500 leading-snug break-words">
                {selectedMonth} earnings, incentives &amp; deductions
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="font-mono text-xs font-bold text-emerald-700 tabular-nums">
              ₹{salaryCalc.netSalary.toLocaleString()}
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 transition-colors" />
          </div>
        </button>

        {/* Monthly Target & OT Planner */}
        <button
          type="button"
          onClick={onGoToPlanner}
          className="w-full px-2.5 py-3 hover:bg-slate-50 rounded-xl transition-colors flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/70 flex items-center justify-center shrink-0">
              <Target className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                Target &amp; OT Planner
              </span>
              <span className="block text-[11px] text-slate-500 leading-snug break-words">
                Plan OT hours &amp; bills needed to hit salary goal
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="font-mono text-xs font-bold text-emerald-700 tabular-nums">
              {targetSalaryGoal > 0 ? `₹${targetSalaryGoal.toLocaleString()}` : 'Set Goal'}
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 transition-colors" />
          </div>
        </button>

        {/* Notes & Expense Claim */}
        <button
          type="button"
          onClick={onGoToExpenses}
          className="w-full px-2.5 py-3 hover:bg-slate-50 rounded-xl transition-colors flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 border border-sky-200/70 flex items-center justify-center shrink-0">
              <Fuel className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                Notes &amp; Expense Claim
              </span>
              <span className="block text-[11px] text-slate-500 leading-snug break-words">
                Petrol, travel, food claims &amp; daily shift notes
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`font-mono text-xs font-bold tabular-nums ${
                pendingExpenseClaim > 0 ? 'text-amber-700' : 'text-slate-500'
              }`}
            >
              {pendingExpenseClaim > 0 ? `₹${pendingExpenseClaim.toLocaleString()}` : '₹0'}
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 transition-colors" />
          </div>
        </button>

        {/* Advance & Loan Tracker */}
        <button
          type="button"
          onClick={onGoToLoans}
          className="w-full px-2.5 py-3 hover:bg-slate-50 rounded-xl transition-colors flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 border border-amber-200/70 flex items-center justify-center shrink-0">
              <HandCoins className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs sm:text-sm font-bold text-slate-900 leading-snug">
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
              className={`font-mono text-xs font-bold tabular-nums ${
                totalLoanPending > 0 ? 'text-rose-700' : 'text-slate-500'
              }`}
            >
              {totalLoanPending > 0 ? `₹${totalLoanPending.toLocaleString()} due` : '₹0 due'}
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 transition-colors" />
          </div>
        </button>

        {/* Yearly Summary & Month Comparison */}
        <button
          type="button"
          onClick={onGoToYearly}
          className="w-full px-2.5 py-3 hover:bg-slate-50 rounded-xl transition-colors flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200/70 flex items-center justify-center shrink-0">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                Yearly Summary &amp; Comparison
              </span>
              <span className="block text-[11px] text-slate-500 leading-snug break-words">
                12-month earnings chart &amp; month-to-month compare
              </span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 transition-colors shrink-0" />
        </button>

        {/* Salary Slip */}
        <button
          type="button"
          onClick={onOpenSalarySlip}
          className="w-full px-2.5 py-3 hover:bg-slate-50 rounded-xl transition-colors flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 border border-slate-200/80 flex items-center justify-center shrink-0">
              <Receipt className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs sm:text-sm font-bold text-slate-900 leading-snug">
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
              className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-lg border ${
                isSlipReady
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                  : 'bg-amber-50 text-amber-700 border-amber-200/80'
              }`}
            >
              {isSlipReady ? 'Ready' : `Day ${salaryCalc.totalDays}`}
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 transition-colors" />
          </div>
        </button>

        {/* Export PDF */}
        <button
          type="button"
          onClick={onExportPdf}
          className="w-full px-2.5 py-3 hover:bg-slate-50 rounded-xl transition-colors flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 border border-rose-200/70 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                Export PDF Report
              </span>
              <span className="block text-[11px] text-slate-500 leading-snug break-words">
                Printable {selectedMonth} attendance log (.pdf)
              </span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-rose-600 transition-colors shrink-0" />
        </button>

        {/* Export Excel */}
        <button
          type="button"
          onClick={onExportExcel}
          className="w-full px-2.5 py-3 hover:bg-slate-50 rounded-xl transition-colors flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200/70 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                Export Excel Sheet
              </span>
              <span className="block text-[11px] text-slate-500 leading-snug break-words">
                {selectedMonth} spreadsheet with formulas (.xlsx)
              </span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 transition-colors shrink-0" />
        </button>

        {/* Install PWA App (shown only when installable) */}
        {isInstallable && !isInstalled && (
          <button
            type="button"
            onClick={promptInstall}
            className="w-full px-2.5 py-3 hover:bg-amber-50/70 rounded-xl transition-colors flex items-center justify-between gap-3 text-left cursor-pointer group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 border border-amber-200/70 flex items-center justify-center shrink-0">
                <Smartphone className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="block text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                  Install SalaryBro App
                </span>
                <span className="block text-[11px] text-slate-500 leading-snug break-words">
                  Add to Home Screen for faster access
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-amber-500 group-hover:text-amber-700 transition-colors shrink-0" />
          </button>
        )}

        {/* Clear Month Data */}
        <button
          type="button"
          onClick={onClearCurrentMonth}
          className="w-full px-2.5 py-3 hover:bg-rose-50/60 rounded-xl transition-colors flex items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 border border-rose-200/70 flex items-center justify-center shrink-0">
              <RotateCcw className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="block text-xs sm:text-sm font-bold text-rose-700 leading-snug">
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
  );
};
