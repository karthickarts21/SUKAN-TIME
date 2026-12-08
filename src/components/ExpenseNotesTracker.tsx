import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Car,
  CheckCircle2,
  Fuel,
  Plus,
  Receipt,
  StickyNote,
  Trash2,
  Utensils,
  Wrench,
  X,
} from 'lucide-react';
import { DayRecord, ExpenseCategory, ExpenseClaimItem, MonthData } from '../types';
import { getDaysInMonth, getYearFromDate } from '../utils/dateUtils';
import { getLocalTodayDateString, MONTHS } from '../utils/storage';

interface ExpenseNotesTrackerProps {
  selectedMonth: string;
  monthData: MonthData;
  expenses: ExpenseClaimItem[];
  onSaveExpenses: (updated: ExpenseClaimItem[]) => void;
  onSaveDayNote: (dayNumber: number, noteText: string) => void;
  onOpenDayInAttendance: (dayNumber: number) => void;
  onBack: () => void;
}

type TrackerSubTab = 'expenses' | 'notes';
type StatusFilter = 'all' | 'pending' | 'claimed';

const CATEGORY_META: Record<
  ExpenseCategory,
  { label: string; icon: React.ComponentType<{ className?: string }>; tone: string }
> = {
  petrol: {
    label: 'Petrol / Fuel',
    icon: Fuel,
    tone: 'bg-amber-50 text-amber-700 border-amber-200/70',
  },
  travel: {
    label: 'Travel / Auto',
    icon: Car,
    tone: 'bg-sky-50 text-sky-700 border-sky-200/70',
  },
  food: {
    label: 'Food / Tea',
    icon: Utensils,
    tone: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
  },
  site: {
    label: 'Site / Material',
    icon: Wrench,
    tone: 'bg-indigo-50 text-indigo-700 border-indigo-200/70',
  },
  other: {
    label: 'Other Claim',
    icon: Receipt,
    tone: 'bg-slate-100 text-slate-700 border-slate-200/80',
  },
};

function formatMonthTitle(monthUpper: string): string {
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

export const ExpenseNotesTracker: React.FC<ExpenseNotesTrackerProps> = ({
  selectedMonth,
  monthData,
  expenses,
  onSaveExpenses,
  onSaveDayNote,
  onOpenDayInAttendance,
  onBack,
}) => {
  const [subTab, setSubTab] = useState<TrackerSubTab>('expenses');
  const [scope, setScope] = useState<'month' | 'all'>('month');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [isAdding, setIsAdding] = useState<boolean>(false);

  // Add Expense Form state
  const [category, setCategory] = useState<ExpenseCategory>('petrol');
  const [amount, setAmount] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [date, setDate] = useState<string>(() => getLocalTodayDateString());
  const [note, setNote] = useState<string>('');
  const [formError, setFormError] = useState<string>('');

  // Quick Add / Edit Note state
  const year = getYearFromDate(monthData.date);
  const totalDaysInMonth = getDaysInMonth(selectedMonth, year);
  const activeDayDefault = parseInt(monthData.date?.split('-')[2] || '1', 10) || 1;
  const [noteDay, setNoteDay] = useState<number>(Math.min(activeDayDefault, totalDaysInMonth));
  const [noteDraft, setNoteDraft] = useState<string>(
    () => monthData.dailyNotes?.[activeDayDefault] || monthData.dailyEntries?.[activeDayDefault]?.note || ''
  );

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string>('');

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3000);
  };

  // Expenses scoped to selected month or all months
  const scopedExpenses = useMemo(() => {
    const base =
      scope === 'month'
        ? expenses.filter((e) => e.monthName === selectedMonth)
        : expenses;
    return [...base].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [expenses, scope, selectedMonth]);

  const filteredExpenses = useMemo(() => {
    return scopedExpenses.filter((e) => {
      if (statusFilter === 'pending') return !e.isClaimed;
      if (statusFilter === 'claimed') return e.isClaimed;
      return true;
    });
  }, [scopedExpenses, statusFilter]);

  const summary = useMemo(() => {
    let total = 0;
    let pending = 0;
    let claimed = 0;
    let petrolTravel = 0;
    let pendingCount = 0;

    for (const item of scopedExpenses) {
      total += item.amount;
      if (item.isClaimed) {
        claimed += item.amount;
      } else {
        pending += item.amount;
        pendingCount++;
      }
      if (item.category === 'petrol' || item.category === 'travel') {
        petrolTravel += item.amount;
      }
    }

    return {
      total: Number(total.toFixed(2)),
      pending: Number(pending.toFixed(2)),
      claimed: Number(claimed.toFixed(2)),
      petrolTravel: Number(petrolTravel.toFixed(2)),
      pendingCount,
    };
  }, [scopedExpenses]);

  // Collect all shift notes for the selected month
  const monthNotesList = useMemo(() => {
    const map = new Map<number, string>();
    if (monthData.dailyEntries) {
      (Object.entries(monthData.dailyEntries) as [string, DayRecord][]).forEach(([k, rec]) => {
        const d = parseInt(k, 10);
        if (!isNaN(d) && rec?.note && rec.note.trim()) {
          map.set(d, rec.note.trim());
        }
      });
    }
    if (monthData.dailyNotes) {
      Object.entries(monthData.dailyNotes).forEach(([k, txt]) => {
        const d = parseInt(k, 10);
        if (!isNaN(d) && typeof txt === 'string' && txt.trim()) {
          map.set(d, txt.trim());
        }
      });
    }
    return Array.from(map.entries())
      .sort((a, b) => b[0] - a[0])
      .map(([dayNum, text]) => ({ dayNum, text }));
  }, [monthData.dailyEntries, monthData.dailyNotes]);

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(amount);
    if (isNaN(num) || num <= 0) {
      setFormError('Enter an amount greater than ₹0.');
      return;
    }

    const dateStr = date || getLocalTodayDateString();
    const mIdx = Math.max(0, Math.min(11, parseInt(dateStr.split('-')[1] || '1', 10) - 1));
    const derivedMonth = MONTHS[mIdx] || selectedMonth;

    const newItem: ExpenseClaimItem = {
      id: `exp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      date: dateStr,
      monthName: derivedMonth,
      category,
      amount: Number(num.toFixed(2)),
      title: title.trim() || CATEGORY_META[category].label,
      note: note.trim() || undefined,
      isClaimed: false,
      createdAt: new Date().toISOString(),
    };

    onSaveExpenses([newItem, ...expenses]);
    setAmount('');
    setTitle('');
    setNote('');
    setFormError('');
    setIsAdding(false);
    showNotice(`Added ${newItem.title} (₹${newItem.amount.toLocaleString()})`);
  };

  const handleToggleClaimed = (id: string) => {
    const updated = expenses.map((item) =>
      item.id === id
        ? {
            ...item,
            isClaimed: !item.isClaimed,
            claimedAt: !item.isClaimed ? getLocalTodayDateString() : undefined,
          }
        : item
    );
    onSaveExpenses(updated);
  };

  const handleMarkAllMonthClaimed = () => {
    const updated = expenses.map((item) => {
      const inScope = scope === 'all' || item.monthName === selectedMonth;
      if (inScope && !item.isClaimed) {
        return { ...item, isClaimed: true, claimedAt: getLocalTodayDateString() };
      }
      return item;
    });
    onSaveExpenses(updated);
    showNotice(`Marked all pending ${scope === 'month' ? formatMonthTitle(selectedMonth) : ''} claims as settled`);
  };

  const handleDeleteExpense = (id: string) => {
    onSaveExpenses(expenses.filter((item) => item.id !== id));
    setConfirmDeleteId(null);
    showNotice('Expense deleted');
  };

  const handleNoteDayChange = (dayNum: number) => {
    setNoteDay(dayNum);
    const existing =
      monthData.dailyNotes?.[dayNum] || monthData.dailyEntries?.[dayNum]?.note || '';
    setNoteDraft(existing);
  };

  const handleSaveNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveDayNote(noteDay, noteDraft.trim());
    showNotice(
      noteDraft.trim()
        ? `Saved note for ${formatMonthTitle(selectedMonth)} Day ${noteDay}`
        : `Cleared note for Day ${noteDay}`
    );
  };

  return (
    <div className="w-full flex flex-col gap-3">
      {/* HEADER BAR */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white border border-slate-200/85 rounded-2xl p-3.5">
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
              Notes &amp; Expense Claim
            </h2>
            <p className="text-xs text-slate-500 leading-snug break-words mt-0.5">
              Log daily petrol, travel, food claims &amp; work shift notes for {formatMonthTitle(selectedMonth)}
            </p>
          </div>
        </div>

        {/* SEGMENTED SWITCH */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/80 self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setSubTab('expenses')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              subTab === 'expenses'
                ? 'bg-white text-indigo-700 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Fuel className="w-3.5 h-3.5" />
            <span>Expenses ({scopedExpenses.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('notes')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              subTab === 'notes'
                ? 'bg-white text-indigo-700 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <StickyNote className="w-3.5 h-3.5" />
            <span>Shift Notes ({monthNotesList.length})</span>
          </button>
        </div>
      </div>

      {/* NOTICE */}
      {notice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl px-3.5 py-2.5 text-xs font-semibold flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="break-words">{notice}</span>
          </span>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer shrink-0"
            aria-label="Dismiss"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 1: EXPENSE & PETROL CLAIMS                               */}
      {/* ============================================================ */}
      {subTab === 'expenses' && (
        <>
          {/* 4 EQUAL KPI CARDS */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 items-stretch">
            <div className="bg-white border border-slate-200/85 rounded-2xl p-3.5 flex flex-col justify-between gap-1.5 h-full">
              <span className="text-xs font-semibold text-slate-500">
                {scope === 'month' ? `${formatMonthTitle(selectedMonth)} Total` : 'All Months Total'}
              </span>
              <div>
                <div className="font-mono font-extrabold text-lg sm:text-xl text-slate-900 tabular-nums">
                  ₹{summary.total.toLocaleString()}
                </div>
                <span className="text-[11px] text-slate-400">
                  {scopedExpenses.length} expense{scopedExpenses.length === 1 ? '' : 's'}
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200/85 rounded-2xl p-3.5 flex flex-col justify-between gap-1.5 h-full">
              <span className="text-xs font-semibold text-slate-500">Pending Claim</span>
              <div>
                <div
                  className={`font-mono font-extrabold text-lg sm:text-xl tabular-nums ${
                    summary.pending > 0 ? 'text-amber-700' : 'text-emerald-700'
                  }`}
                >
                  ₹{summary.pending.toLocaleString()}
                </div>
                <span className="text-[11px] text-slate-400">
                  {summary.pendingCount} waiting reimbursement
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200/85 rounded-2xl p-3.5 flex flex-col justify-between gap-1.5 h-full">
              <span className="text-xs font-semibold text-slate-500">Claimed</span>
              <div>
                <div className="font-mono font-extrabold text-lg sm:text-xl text-emerald-700 tabular-nums">
                  ₹{summary.claimed.toLocaleString()}
                </div>
                <span className="text-[11px] text-slate-400">Reimbursed amount</span>
              </div>
            </div>

            <div className="bg-white border border-slate-200/85 rounded-2xl p-3.5 flex flex-col justify-between gap-1.5 h-full">
              <span className="text-xs font-semibold text-slate-500">Petrol &amp; Travel</span>
              <div>
                <div className="font-mono font-extrabold text-lg sm:text-xl text-indigo-700 tabular-nums">
                  ₹{summary.petrolTravel.toLocaleString()}
                </div>
                <span className="text-[11px] text-slate-400">Fuel + conveyance</span>
              </div>
            </div>
          </section>

          {/* ACTION + FILTER BAR */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => setScope('month')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    scope === 'month'
                      ? 'bg-white text-indigo-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {formatMonthTitle(selectedMonth)}
                </button>
                <button
                  type="button"
                  onClick={() => setScope('all')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    scope === 'all'
                      ? 'bg-white text-indigo-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All Months
                </button>
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/80">
                {(['all', 'pending', 'claimed'] as StatusFilter[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer whitespace-nowrap ${
                      statusFilter === st
                        ? 'bg-white text-indigo-700 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {summary.pendingCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllMonthClaimed}
                  className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/80 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Mark All Claimed
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setIsAdding((prev) => !prev);
                  setFormError('');
                }}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {isAdding ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{isAdding ? 'Close' : 'Add Expense'}</span>
              </button>
            </div>
          </div>

          {/* ADD EXPENSE FORM */}
          {isAdding && (
            <form
              onSubmit={handleAddExpense}
              className="bg-white border border-indigo-200 rounded-2xl p-3.5 flex flex-col gap-3"
            >
              <h3 className="font-display text-sm font-bold text-slate-900 pb-2 border-b border-slate-100">
                Log New Petrol / Work Expense
              </h3>

              {/* CATEGORY SELECTOR */}
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(CATEGORY_META) as ExpenseCategory[]).map((catKey) => {
                  const meta = CATEGORY_META[catKey];
                  const Icon = meta.icon;
                  const isSelected = category === catKey;
                  return (
                    <button
                      key={catKey}
                      type="button"
                      onClick={() => setCategory(catKey)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{meta.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-slate-700">Amount (₹)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="1"
                    step="any"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="e.g. 250"
                    className="px-3 py-2 bg-slate-50 focus:bg-white border border-slate-200 focus:border-indigo-500 rounded-xl font-mono text-xs font-bold text-slate-900 tabular-nums outline-none"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-slate-700">Title / Route</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Client Site Petrol"
                    className="px-3 py-2 bg-slate-50 focus:bg-white border border-slate-200 focus:border-indigo-500 rounded-xl text-xs text-slate-900 outline-none"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-slate-700">Date</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="px-3 py-2 bg-slate-50 focus:bg-white border border-slate-200 focus:border-indigo-500 rounded-xl font-mono text-xs font-semibold text-slate-900 outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="flex-1 flex flex-col gap-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Details / Bill No. (Optional)
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="e.g. 42 km round trip, cash paid"
                    className="px-3 py-2 bg-slate-50 focus:bg-white border border-slate-200 focus:border-indigo-500 rounded-xl text-xs text-slate-900 outline-none"
                  />
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsAdding(false)}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Save Expense
                  </button>
                </div>
              </div>

              {formError && <p className="text-xs font-semibold text-rose-600">{formError}</p>}
            </form>
          )}

          {/* EXPENSE LIST */}
          {filteredExpenses.length === 0 ? (
            <section className="bg-white border border-slate-200/85 rounded-2xl p-8 text-center flex flex-col items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center">
                <Fuel className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900">
                  No Expenses Logged Yet
                </h3>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto leading-relaxed">
                  Record petrol, auto/bus travel, food, or site expenses to track pending monthly reimbursement claims.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAdding(true)}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Log First Expense</span>
              </button>
            </section>
          ) : (
            <section className="bg-white border border-slate-200/85 rounded-2xl divide-y divide-slate-100">
              {filteredExpenses.map((item) => {
                const meta = CATEGORY_META[item.category] || CATEGORY_META.other;
                const Icon = meta.icon;
                const isConfirming = confirmDeleteId === item.id;

                return (
                  <div
                    key={item.id}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${meta.tone}`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-slate-900 leading-snug break-words">
                          {item.title}
                        </h4>
                        <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-0.5">
                          <span>{meta.label}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{formatDateShort(item.date)}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                              item.isClaimed ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {item.isClaimed ? 'Claimed' : 'Pending Claim'}
                          </span>
                        </div>
                        {item.note && (
                          <p className="text-xs text-slate-600 mt-1 leading-snug break-words">
                            {item.note}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pl-11 sm:pl-0">
                      <span className="font-mono font-extrabold text-sm sm:text-base text-slate-900 tabular-nums">
                        ₹{item.amount.toLocaleString()}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleToggleClaimed(item.id)}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                          item.isClaimed
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-indigo-50 hover:text-indigo-700'
                        }`}
                      >
                        {item.isClaimed ? 'Claimed' : 'Mark Claimed'}
                      </button>

                      {isConfirming ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteExpense(item.id)}
                            className="px-2 py-1 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
                          >
                            Yes
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          aria-label={`Delete ${item.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </section>
          )}
        </>
      )}

      {/* ============================================================ */}
      {/* TAB 2: DAILY SHIFT NOTES                                     */}
      {/* ============================================================ */}
      {subTab === 'notes' && (
        <>
          {/* ADD / EDIT DAY NOTE FORM */}
          <form
            onSubmit={handleSaveNoteSubmit}
            className="bg-white border border-slate-200/85 rounded-2xl p-3.5 flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <StickyNote className="w-4 h-4 text-indigo-600 shrink-0" />
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Add or Edit Shift Note ({formatMonthTitle(selectedMonth)})
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="note-day-select" className="text-xs font-semibold text-slate-600">
                  Day:
                </label>
                <select
                  id="note-day-select"
                  value={noteDay}
                  onChange={(e) => handleNoteDayChange(parseInt(e.target.value, 10))}
                  className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs font-bold text-slate-900 outline-none cursor-pointer"
                >
                  {Array.from({ length: totalDaysInMonth }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>
                      {formatMonthTitle(selectedMonth).slice(0, 3)} {String(d).padStart(2, '0')}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="e.g. Site visit at Anna Nagar, delivered 12 bills, extra OT approved"
                className="flex-1 px-3 py-2 bg-slate-50 focus:bg-white border border-slate-200 focus:border-indigo-500 rounded-xl text-xs text-slate-900 outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
              >
                Save Note
              </button>
            </div>
          </form>

          {/* SAVED SHIFT NOTES LIST */}
          {monthNotesList.length === 0 ? (
            <section className="bg-white border border-slate-200/85 rounded-2xl p-8 text-center flex flex-col items-center gap-2">
              <StickyNote className="w-8 h-8 text-slate-300" />
              <h3 className="font-display text-sm font-bold text-slate-900">
                No Shift Notes in {formatMonthTitle(selectedMonth)}
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                Write a short note above or directly inside the Attendance page to remember site visits, overtime reasons, or client bills.
              </p>
            </section>
          ) : (
            <section className="bg-white border border-slate-200/85 rounded-2xl divide-y divide-slate-100">
              {monthNotesList.map((entry) => (
                <div
                  key={entry.dayNum}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-700">
                      <Calendar className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {formatMonthTitle(selectedMonth)} {String(entry.dayNum).padStart(2, '0')}, {year}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-800 mt-1 leading-relaxed break-words">
                      {entry.text}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleNoteDayChange(entry.dayNum)}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenDayInAttendance(entry.dayNum)}
                      className="px-2.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-semibold cursor-pointer"
                    >
                      Open Day
                    </button>
                  </div>
                </div>
              ))}
            </section>
          )}
        </>
      )}
    </div>
  );
};
