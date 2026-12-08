import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  HandCoins,
  Plus,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  AdvanceLoanItem,
  AdvanceLoanType,
  LoanRepayment,
  MonthData,
  MonthSalaryData,
  SalarySettings,
} from '../types';
import { calculateMonthlySalary } from '../utils/salaryCalculator';
import {
  getAdvanceLoanPaid,
  getAdvanceLoanRemaining,
  getLocalTodayDateString,
  MONTHS,
} from '../utils/storage';

interface AdvanceLoanTrackerProps {
  selectedMonth: string;
  monthData: MonthData;
  settings: SalarySettings;
  items: AdvanceLoanItem[];
  onSaveItems: (updated: AdvanceLoanItem[]) => void;
  onUpdateSalaryData: (updatedSalaryData: MonthSalaryData) => void;
  onBack: () => void;
  onGoToSalary: () => void;
}

type FilterTab = 'all' | 'active' | 'advance' | 'loan' | 'settled';

function formatMonthTitle(monthUpper: string): string {
  if (!monthUpper) return '';
  return monthUpper.charAt(0).toUpperCase() + monthUpper.slice(1).toLowerCase();
}

function formatDateShort(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const mIdx = Math.max(0, Math.min(11, parseInt(parts[1], 10) - 1));
  const mShort = MONTHS[mIdx]?.slice(0, 3) || '';
  const mTitle = mShort.charAt(0).toUpperCase() + mShort.slice(1).toLowerCase();
  return `${parts[2]} ${mTitle} ${parts[0]}`;
}

export const AdvanceLoanTracker: React.FC<AdvanceLoanTrackerProps> = ({
  selectedMonth,
  monthData,
  settings,
  items,
  onSaveItems,
  onUpdateSalaryData,
  onBack,
  onGoToSalary,
}) => {
  const [filter, setFilter] = useState<FilterTab>('all');
  const [isAdding, setIsAdding] = useState<boolean>(false);

  // Add form state
  const [formType, setFormType] = useState<AdvanceLoanType>('advance');
  const [formTitle, setFormTitle] = useState<string>('');
  const [formAmount, setFormAmount] = useState<string>('');
  const [formEmi, setFormEmi] = useState<string>('');
  const [formDate, setFormDate] = useState<string>(() => getLocalTodayDateString());
  const [formNote, setFormNote] = useState<string>('');
  const [formError, setFormError] = useState<string>('');

  // Inline repayment panel state
  const [payingItemId, setPayingItemId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState<string>('');
  const [payDate, setPayDate] = useState<string>(() => getLocalTodayDateString());
  const [payNote, setPayNote] = useState<string>('');
  const [payDeductFromSalary, setPayDeductFromSalary] = useState<boolean>(true);
  const [payError, setPayError] = useState<string>('');

  // Expanded history state & delete confirmation
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string>('');

  const salaryCalc = useMemo(
    () => calculateMonthlySalary(selectedMonth, monthData, settings),
    [selectedMonth, monthData, settings]
  );

  // Aggregate summary metrics
  const summary = useMemo(() => {
    let totalPrincipal = 0;
    let totalPaid = 0;
    let totalPending = 0;
    let activeCount = 0;
    let settledCount = 0;
    let monthlySuggestedDeduction = 0;

    for (const item of items) {
      const paid = getAdvanceLoanPaid(item);
      const remaining = getAdvanceLoanRemaining(item);
      totalPrincipal += item.principalAmount;
      totalPaid += Math.min(item.principalAmount, paid);
      totalPending += remaining;
      if (remaining > 0) {
        activeCount++;
        const planned =
          item.monthlyEmi && item.monthlyEmi > 0
            ? Math.min(item.monthlyEmi, remaining)
            : remaining;
        monthlySuggestedDeduction += planned;
      } else {
        settledCount++;
      }
    }

    return {
      totalPrincipal: Number(totalPrincipal.toFixed(2)),
      totalPaid: Number(totalPaid.toFixed(2)),
      totalPending: Number(totalPending.toFixed(2)),
      activeCount,
      settledCount,
      monthlySuggestedDeduction: Number(monthlySuggestedDeduction.toFixed(2)),
    };
  }, [items]);

  // Filtered list (active first, newest first)
  const filteredItems = useMemo(() => {
    const sorted = [...items].sort((a, b) => {
      const aRem = getAdvanceLoanRemaining(a);
      const bRem = getAdvanceLoanRemaining(b);
      if (aRem > 0 && bRem <= 0) return -1;
      if (aRem <= 0 && bRem > 0) return 1;
      return (b.takenDate || '').localeCompare(a.takenDate || '');
    });

    return sorted.filter((item) => {
      const rem = getAdvanceLoanRemaining(item);
      if (filter === 'active') return rem > 0;
      if (filter === 'settled') return rem <= 0;
      if (filter === 'advance') return item.type === 'advance';
      if (filter === 'loan') return item.type === 'loan';
      return true;
    });
  }, [items, filter]);

  const showNotice = (msg: string) => {
    setSyncNotice(msg);
    setTimeout(() => setSyncNotice(''), 3500);
  };

  const resetAddForm = () => {
    setFormType('advance');
    setFormTitle('');
    setFormAmount('');
    setFormEmi('');
    setFormDate(getLocalTodayDateString());
    setFormNote('');
    setFormError('');
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const principal = parseFloat(formAmount);
    if (isNaN(principal) || principal <= 0) {
      setFormError('Enter a valid amount greater than ₹0.');
      return;
    }

    const parsedEmi = formEmi.trim() ? parseFloat(formEmi) : undefined;
    if (parsedEmi !== undefined && (isNaN(parsedEmi) || parsedEmi <= 0)) {
      setFormError('Monthly EMI must be greater than ₹0.');
      return;
    }

    const dateStr = formDate || getLocalTodayDateString();
    const monthIdx = Math.max(0, Math.min(11, parseInt(dateStr.split('-')[1] || '1', 10) - 1));
    const derivedMonth = MONTHS[monthIdx] || selectedMonth;

    const newItem: AdvanceLoanItem = {
      id: `al_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type: formType,
      title:
        formTitle.trim() ||
        (formType === 'advance'
          ? `${formatMonthTitle(derivedMonth)} Salary Advance`
          : 'Personal / Company Loan'),
      principalAmount: Number(principal.toFixed(2)),
      monthlyEmi: parsedEmi ? Number(Math.min(parsedEmi, principal).toFixed(2)) : undefined,
      takenDate: dateStr,
      monthName: derivedMonth,
      note: formNote.trim() || undefined,
      repayments: [],
      createdAt: new Date().toISOString(),
    };

    onSaveItems([newItem, ...items]);
    resetAddForm();
    setIsAdding(false);
    showNotice(`Added ${newItem.title} (₹${newItem.principalAmount.toLocaleString()})`);
  };

  const openRepaymentForm = (item: AdvanceLoanItem) => {
    const remaining = getAdvanceLoanRemaining(item);
    const defaultPay =
      item.monthlyEmi && item.monthlyEmi > 0
        ? Math.min(item.monthlyEmi, remaining)
        : remaining;
    setPayingItemId(item.id);
    setPayAmount(defaultPay > 0 ? String(defaultPay) : '');
    setPayDate(getLocalTodayDateString());
    setPayNote('');
    setPayDeductFromSalary(true);
    setPayError('');
  };

  const handleRecordRepayment = (item: AdvanceLoanItem, overrideAmount?: number) => {
    const remaining = getAdvanceLoanRemaining(item);
    const amt = overrideAmount !== undefined ? overrideAmount : parseFloat(payAmount);
    if (isNaN(amt) || amt <= 0) {
      setPayError('Enter a valid repayment amount.');
      return;
    }

    const appliedAmt = Number(Math.min(amt, remaining).toFixed(2));
    if (appliedAmt <= 0) return;

    const dateStr = payDate || getLocalTodayDateString();
    const repayment: LoanRepayment = {
      id: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      amount: appliedAmt,
      date: dateStr,
      monthName: selectedMonth,
      note:
        overrideAmount !== undefined
          ? 'Settled in full'
          : payNote.trim() || (payDeductFromSalary ? `${formatMonthTitle(selectedMonth)} salary deduction` : 'Cash / Direct repayment'),
      deductedFromSalary: overrideAmount !== undefined ? false : payDeductFromSalary,
    };

    const updatedItems = items.map((it) =>
      it.id === item.id ? { ...it, repayments: [repayment, ...it.repayments] } : it
    );
    onSaveItems(updatedItems);

    // If checked, also add this repayment amount into current month's Salary Advance deduction
    if (overrideAmount === undefined && payDeductFromSalary) {
      const currentSalaryAdvance =
        monthData.salaryData?.advance !== undefined
          ? monthData.salaryData.advance
          : settings.defaultAdvance || 0;
      onUpdateSalaryData({
        ...(monthData.salaryData || {}),
        advance: Number((currentSalaryAdvance + appliedAmt).toFixed(2)),
      });
      showNotice(
        `Recorded ₹${appliedAmt.toLocaleString()} & added to ${formatMonthTitle(selectedMonth)} salary deduction`
      );
    } else {
      showNotice(`Recorded repayment of ₹${appliedAmt.toLocaleString()} for ${item.title}`);
    }

    setPayingItemId(null);
    setPayError('');
  };

  const handleDeleteRepayment = (itemId: string, repaymentId: string) => {
    const updatedItems = items.map((it) =>
      it.id === itemId
        ? { ...it, repayments: it.repayments.filter((r) => r.id !== repaymentId) }
        : it
    );
    onSaveItems(updatedItems);
    showNotice('Repayment entry removed');
  };

  const handleDeleteItem = (itemId: string) => {
    const updatedItems = items.filter((it) => it.id !== itemId);
    onSaveItems(updatedItems);
    setConfirmDeleteId(null);
    showNotice('Entry deleted');
  };

  const handleSyncPendingToMonthSalary = () => {
    if (summary.monthlySuggestedDeduction <= 0) return;
    onUpdateSalaryData({
      ...(monthData.salaryData || {}),
      advance: summary.monthlySuggestedDeduction,
    });
    showNotice(
      `Applied ₹${summary.monthlySuggestedDeduction.toLocaleString()} to ${formatMonthTitle(selectedMonth)} Advance deduction`
    );
  };

  const filterTabs: Array<{ id: FilterTab; label: string; count: number }> = [
    { id: 'all', label: 'All', count: items.length },
    { id: 'active', label: 'Active', count: summary.activeCount },
    { id: 'advance', label: 'Advances', count: items.filter((i) => i.type === 'advance').length },
    { id: 'loan', label: 'Loans', count: items.filter((i) => i.type === 'loan').length },
    { id: 'settled', label: 'Settled', count: summary.settledCount },
  ];

  return (
    <div className="w-full flex flex-col gap-3">
      {/* TOP BAR: BACK + TITLE + ADD BUTTON */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-white border border-slate-200/85 rounded-2xl p-3.5">
        <div className="flex items-center gap-2.5 min-w-0">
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
              Advance &amp; Loan Tracker
            </h2>
            <p className="text-xs text-slate-500 leading-snug break-words">
              Track salary advances, EMIs &amp; repayments · Syncs with {formatMonthTitle(selectedMonth)} salary
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setIsAdding((prev) => !prev);
            setFormError('');
          }}
          className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          {isAdding ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          <span>{isAdding ? 'Close Form' : 'Add Advance / Loan'}</span>
        </button>
      </div>

      {/* FEEDBACK NOTICE */}
      {syncNotice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl px-3.5 py-2.5 text-xs font-semibold flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{syncNotice}</span>
          </span>
          <button
            type="button"
            onClick={() => setSyncNotice('')}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer p-0.5"
            aria-label="Dismiss notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 4 EQUAL SUMMARY KPI CARDS */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 items-stretch">
        <div className="bg-white border border-slate-200/85 rounded-2xl p-3.5 flex flex-col justify-between gap-1.5 h-full">
          <span className="text-xs font-semibold text-slate-500">Total Taken</span>
          <div>
            <div className="font-mono font-extrabold text-lg sm:text-xl text-slate-900 tabular-nums leading-tight">
              ₹{summary.totalPrincipal.toLocaleString()}
            </div>
            <span className="text-[11px] text-slate-400">
              {items.length} total record{items.length === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200/85 rounded-2xl p-3.5 flex flex-col justify-between gap-1.5 h-full">
          <span className="text-xs font-semibold text-slate-500">Total Repaid</span>
          <div>
            <div className="font-mono font-extrabold text-lg sm:text-xl text-emerald-700 tabular-nums leading-tight">
              ₹{summary.totalPaid.toLocaleString()}
            </div>
            <span className="text-[11px] text-slate-400">
              {summary.settledCount} settled
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200/85 rounded-2xl p-3.5 flex flex-col justify-between gap-1.5 h-full">
          <span className="text-xs font-semibold text-slate-500">Pending Balance</span>
          <div>
            <div
              className={`font-mono font-extrabold text-lg sm:text-xl tabular-nums leading-tight ${
                summary.totalPending > 0 ? 'text-rose-700' : 'text-emerald-700'
              }`}
            >
              ₹{summary.totalPending.toLocaleString()}
            </div>
            <span className="text-[11px] text-slate-400">
              {summary.activeCount} active balance{summary.activeCount === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200/85 rounded-2xl p-3.5 flex flex-col justify-between gap-1.5 h-full">
          <span className="text-xs font-semibold text-slate-500">
            {formatMonthTitle(selectedMonth)} Salary Ded.
          </span>
          <div>
            <div className="font-mono font-extrabold text-lg sm:text-xl text-indigo-700 tabular-nums leading-tight">
              ₹{salaryCalc.advance.toLocaleString()}
            </div>
            <span className="text-[11px] text-slate-400">
              Planned due: ₹{summary.monthlySuggestedDeduction.toLocaleString()}
            </span>
          </div>
        </div>
      </section>

      {/* SYNC BAR: APPLY PLANNED MONTHLY ADVANCE/EMI DIRECTLY TO SALARY */}
      {summary.monthlySuggestedDeduction > 0 && (
        <section className="bg-slate-900 text-white border border-slate-800 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-bold text-emerald-400">
              Sync with {formatMonthTitle(selectedMonth)} Salary Deductions
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              Planned deduction from active advances &amp; EMIs is{' '}
              <span className="font-mono font-bold text-white tabular-nums">
                ₹{summary.monthlySuggestedDeduction.toLocaleString()}
              </span>
              . Currently in {formatMonthTitle(selectedMonth)} salary:{' '}
              <span className="font-mono font-bold text-white tabular-nums">
                ₹{salaryCalc.advance.toLocaleString()}
              </span>
              .
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSyncPendingToMonthSalary}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              Apply ₹{summary.monthlySuggestedDeduction.toLocaleString()} to {selectedMonth.slice(0, 3)}
            </button>
            <button
              type="button"
              onClick={onGoToSalary}
              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white border border-white/15 text-xs font-semibold transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>Salary</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      )}

      {/* ADD NEW ADVANCE / LOAN FORM */}
      {isAdding && (
        <form
          onSubmit={handleAddSubmit}
          className="bg-white border border-indigo-200 rounded-2xl p-3.5 flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <h3 className="font-display text-sm font-bold text-slate-900">
              New Advance or Loan Entry
            </h3>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setFormType('advance')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  formType === 'advance'
                    ? 'bg-white text-indigo-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Salary Advance
              </button>
              <button
                type="button"
                onClick={() => setFormType('loan')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  formType === 'loan'
                    ? 'bg-white text-indigo-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Loan (EMI)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-slate-700">Title / Reason</label>
              <input
                type="text"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder={formType === 'advance' ? 'e.g. Festival Advance' : 'e.g. Emergency Loan'}
                className="px-3 py-2 bg-slate-50 focus:bg-white border border-slate-200 focus:border-indigo-500 rounded-xl text-xs font-medium text-slate-900 outline-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-slate-700">Total Amount (₹)</label>
              <input
                type="number"
                inputMode="decimal"
                min="1"
                step="any"
                required
                value={formAmount}
                onChange={(e) => setFormAmount(e.target.value)}
                placeholder="e.g. 5000"
                className="px-3 py-2 bg-slate-50 focus:bg-white border border-slate-200 focus:border-indigo-500 rounded-xl font-mono text-xs font-bold text-slate-900 tabular-nums outline-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-slate-700">
                {formType === 'loan' ? 'Monthly EMI (₹)' : 'Monthly Deduction (Optional)'}
              </label>
              <input
                type="number"
                inputMode="decimal"
                min="1"
                step="any"
                value={formEmi}
                onChange={(e) => setFormEmi(e.target.value)}
                placeholder={formType === 'loan' ? 'e.g. 2000 / month' : 'Full amount by default'}
                className="px-3 py-2 bg-slate-50 focus:bg-white border border-slate-200 focus:border-indigo-500 rounded-xl font-mono text-xs font-bold text-slate-900 tabular-nums outline-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-slate-700">Date Taken</label>
              <input
                type="date"
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className="px-3 py-2 bg-slate-50 focus:bg-white border border-slate-200 focus:border-indigo-500 rounded-xl font-mono text-xs font-semibold text-slate-900 outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="flex-1 flex flex-col gap-1">
              <label className="text-xs font-semibold text-slate-700">Note (Optional)</label>
              <input
                type="text"
                value={formNote}
                onChange={(e) => setFormNote(e.target.value)}
                placeholder="Given by office / cash / bank transfer reference"
                className="px-3 py-2 bg-slate-50 focus:bg-white border border-slate-200 focus:border-indigo-500 rounded-xl text-xs text-slate-900 outline-none"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  resetAddForm();
                  setIsAdding(false);
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                Save Entry
              </button>
            </div>
          </div>

          {formError && <p className="text-xs font-semibold text-rose-600">{formError}</p>}
        </form>
      )}

      {/* FILTER TABS */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/80 overflow-x-auto max-w-full">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label} ({tab.count})
            </button>
          ))}
        </div>

        <span className="text-xs text-slate-500 font-medium">
          Showing {filteredItems.length} of {items.length}
        </span>
      </div>

      {/* LIST OF ADVANCES & LOANS */}
      {filteredItems.length === 0 ? (
        <section className="bg-white border border-slate-200/85 rounded-2xl p-8 text-center flex flex-col items-center justify-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center">
            <HandCoins className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900">
              {items.length === 0 ? 'No Advances or Loans Tracked Yet' : 'No Matching Records'}
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              {items.length === 0
                ? 'Log any salary advance or company loan here to track monthly EMI deductions and remaining balance automatically.'
                : 'Switch filter tabs above to view other records.'}
            </p>
          </div>
          {items.length === 0 && (
            <button
              type="button"
              onClick={() => setIsAdding(true)}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add First Advance or Loan</span>
            </button>
          )}
        </section>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredItems.map((item) => {
            const paid = getAdvanceLoanPaid(item);
            const remaining = getAdvanceLoanRemaining(item);
            const isSettled = remaining <= 0;
            const progressPct =
              item.principalAmount > 0
                ? Math.min(100, Math.round((paid / item.principalAmount) * 100))
                : 100;
            const isPaying = payingItemId === item.id;
            const isExpanded = expandedId === item.id;
            const isConfirmingDelete = confirmDeleteId === item.id;

            return (
              <article
                key={item.id}
                className="bg-white border border-slate-200/85 rounded-2xl p-3.5 flex flex-col gap-3"
              >
                {/* HEADER ROW */}
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                        item.type === 'loan'
                          ? 'bg-indigo-50 text-indigo-600 border-indigo-200/70'
                          : 'bg-amber-50 text-amber-700 border-amber-200/70'
                      }`}
                    >
                      {item.type === 'loan' ? (
                        <CreditCard className="w-4 h-4" />
                      ) : (
                        <Wallet className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-sm font-bold text-slate-900 leading-snug break-words">
                        {item.title}
                      </h3>
                      <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-0.5">
                        <span className="font-medium text-slate-700">
                          {item.type === 'loan' ? 'Loan' : 'Salary Advance'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Taken {formatDateShort(item.takenDate)}</span>
                        {item.monthlyEmi && item.monthlyEmi > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              EMI ₹{item.monthlyEmi.toLocaleString()}/mo
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-semibold ${
                            isSettled ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {isSettled ? 'Settled' : 'Active'}
                        </span>
                      </div>
                      {item.note && (
                        <p className="text-xs text-slate-500 mt-1">{item.note}</p>
                      )}
                    </div>
                  </div>

                  {/* AMOUNTS RIGHT */}
                  <div className="flex items-center sm:flex-col sm:items-end justify-between gap-1 shrink-0">
                    <div className="font-mono font-extrabold text-base sm:text-lg text-slate-900 tabular-nums leading-none">
                      ₹{remaining.toLocaleString()}
                      <span className="text-[11px] font-sans font-medium text-slate-400 ml-1">
                        left
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                      Paid ₹{paid.toLocaleString()} / ₹{item.principalAmount.toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* PROGRESS BAR (SVG - NO INLINE STYLES) */}
                <div className="flex items-center gap-2.5">
                  <div className="flex-1 h-2 rounded-full overflow-hidden bg-slate-100">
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
                        className={isSettled ? 'fill-emerald-500' : 'fill-indigo-600'}
                      />
                    </svg>
                  </div>
                  <span className="font-mono text-[11px] font-bold text-slate-600 tabular-nums shrink-0">
                    {progressPct}%
                  </span>
                </div>

                {/* ACTION BAR */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-2 flex-wrap">
                    {!isSettled && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            isPaying ? setPayingItemId(null) : openRepaymentForm(item)
                          }
                          className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {isPaying ? 'Cancel Payment' : 'Record Payment'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRecordRepayment(item, remaining)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/80 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Mark Settled
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : item.id)}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200/80 text-xs font-semibold transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <span>History ({item.repayments.length})</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  {isConfirmingDelete ? (
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-rose-700">Delete?</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(item.id)}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                      >
                        Yes
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.id)}
                      className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      title="Delete entry"
                      aria-label={`Delete ${item.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* INLINE REPAYMENT PANEL */}
                {isPaying && !isSettled && (
                  <div className="pt-3 border-t border-slate-100 flex flex-col gap-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="flex flex-col gap-1">
                        <label className="text-[11px] font-semibold text-slate-600">
                          Repayment Amount (₹)
                        </label>
                        <input
                          type="number"
                          inputMode="decimal"
                          min="1"
                          max={remaining}
                          step="any"
                          value={payAmount}
                          onChange={(e) => setPayAmount(e.target.value)}
                          className="px-3 py-1.5 bg-slate-50 focus:bg-white border border-slate-200 focus:border-indigo-500 rounded-xl font-mono text-xs font-bold text-slate-900 tabular-nums outline-none"
                        />
                      </div>

                      <div className="flex flex-col gap-1">
                        <label className="text-[11px] font-semibold text-slate-600">Date</label>
                        <input
                          type="date"
                          value={payDate}
                          onChange={(e) => setPayDate(e.target.value)}
                          className="px-3 py-1.5 bg-slate-50 focus:bg-white border border-slate-200 focus:border-indigo-500 rounded-xl font-mono text-xs font-semibold text-slate-900 outline-none"
                        />
                      </div>

                      <div className="flex flex-col gap-1">
                        <label className="text-[11px] font-semibold text-slate-600">
                          Note (Optional)
                        </label>
                        <input
                          type="text"
                          value={payNote}
                          onChange={(e) => setPayNote(e.target.value)}
                          placeholder="e.g. Nov EMI"
                          className="px-3 py-1.5 bg-slate-50 focus:bg-white border border-slate-200 focus:border-indigo-500 rounded-xl text-xs text-slate-900 outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={payDeductFromSalary}
                          onChange={(e) => setPayDeductFromSalary(e.target.checked)}
                          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span>
                          Also add to {formatMonthTitle(selectedMonth)} Salary Advance deduction
                        </span>
                      </label>

                      <button
                        type="button"
                        onClick={() => handleRecordRepayment(item)}
                        className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap self-end sm:self-auto"
                      >
                        Confirm Payment
                      </button>
                    </div>

                    {payError && <p className="text-xs font-semibold text-rose-600">{payError}</p>}
                  </div>
                )}

                {/* REPAYMENT HISTORY LEDGER */}
                {isExpanded && (
                  <div className="pt-2.5 border-t border-slate-100">
                    {item.repayments.length === 0 ? (
                      <p className="text-xs text-slate-400">No repayments recorded yet.</p>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {item.repayments.map((rep) => (
                          <div
                            key={rep.id}
                            className="py-2 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0 flex items-center gap-2 flex-wrap">
                              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="font-mono text-slate-700 tabular-nums">
                                {formatDateShort(rep.date)}
                              </span>
                              <span className="text-slate-300" aria-hidden="true">·</span>
                              <span className="text-slate-600 break-words">
                                {rep.note || formatMonthTitle(rep.monthName)}
                              </span>
                              {rep.deductedFromSalary && (
                                <>
                                  <span className="text-slate-300" aria-hidden="true">·</span>
                                  <span className="text-indigo-600 font-medium">Salary Deducted</span>
                                </>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-mono font-bold text-emerald-700 tabular-nums">
                                -₹{rep.amount.toLocaleString()}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleDeleteRepayment(item.id, rep.id)}
                                className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                                title="Remove repayment"
                                aria-label="Remove repayment"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
