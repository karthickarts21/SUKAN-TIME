import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Loader2,
  Palmtree,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { CompanyHoliday } from '../types';
import { ModalPortal } from './ModalPortal';
import {
  deleteCompanyHoliday,
  saveCompanyHoliday,
  syncAllCompanyHolidaysToAllStaff,
  syncCompanyHolidayToAllStaff,
} from '../services/firebase';
import { formatHolidayDateKey } from '../utils/holidays';

interface AdminHolidayManagerProps {
  isOpen: boolean;
  onClose: () => void;
  holidays: CompanyHoliday[];
  initialMonthIndex: number; // 0-11
  initialYear: number;
  onToast?: (message: string) => void;
  onHolidaysChanged?: () => void;
}

const MONTH_LABELS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const QUICK_HOLIDAY_PRESETS = [
  'New Year',
  'Pongal',
  'Republic Day',
  'May Day',
  'Independence Day',
  'Gandhi Jayanti',
  'Ayudha Pooja',
  'Deepavali',
  'Christmas',
];

function formatReadableDate(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10) - 1;
  const d = parseInt(parts[2], 10);
  const dt = new Date(y, m, d);
  const dayName = dt.toLocaleDateString('en-IN', { weekday: 'short' });
  const monthShort = MONTH_LABELS[m]?.slice(0, 3) || '';
  return `${d} ${monthShort} ${y} (${dayName})`;
}

export const AdminHolidayManager: React.FC<AdminHolidayManagerProps> = ({
  isOpen,
  onClose,
  holidays,
  initialMonthIndex,
  initialYear,
  onToast,
  onHolidaysChanged,
}) => {
  const [viewMonth, setViewMonth] = useState<number>(initialMonthIndex);
  const [viewYear, setViewYear] = useState<number>(initialYear);
  const [selectedDateKey, setSelectedDateKey] = useState<string>('');
  const [holidayName, setHolidayName] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isSyncingAll, setIsSyncingAll] = useState<boolean>(false);
  const [deletingKey, setDeletingKey] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [listScope, setListScope] = useState<'month' | 'year' | 'all'>('month');

  useEffect(() => {
    if (!isOpen) return;
    setViewMonth(initialMonthIndex);
    setViewYear(initialYear);
    setErrorMsg('');
    const today = new Date();
    const defaultDay =
      today.getFullYear() === initialYear && today.getMonth() === initialMonthIndex
        ? today.getDate()
        : 1;
    const defaultKey = formatHolidayDateKey(initialYear, initialMonthIndex, defaultDay);
    setSelectedDateKey(defaultKey);
    const existing = holidays.find((h) => h.date === defaultKey);
    setHolidayName(existing?.name || '');
  }, [isOpen, initialMonthIndex, initialYear]);

  const holidayByDate = useMemo(() => {
    const map = new Map<string, CompanyHoliday>();
    for (const h of holidays) {
      map.set(h.date, h);
    }
    return map;
  }, [holidays]);

  if (!isOpen) return null;

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOffset = new Date(viewYear, viewMonth, 1).getDay();

  const handleSelectDate = (day: number) => {
    const key = formatHolidayDateKey(viewYear, viewMonth, day);
    setSelectedDateKey(key);
    const existing = holidayByDate.get(key);
    setHolidayName(existing?.name || '');
    setErrorMsg('');
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanName = holidayName.trim();
    if (!selectedDateKey) {
      setErrorMsg('Please select a date on the calendar.');
      return;
    }
    if (!cleanName) {
      setErrorMsg('Please enter the holiday name.');
      return;
    }
    setIsSaving(true);
    try {
      const existed = holidayByDate.has(selectedDateKey);
      await saveCompanyHoliday({ date: selectedDateKey, name: cleanName });
      const syncRes = await syncCompanyHolidayToAllStaff(selectedDateKey, true);
      onHolidaysChanged?.();
      const warnText = syncRes.failed > 0 ? ` (${syncRes.failed} failed)` : '';
      onToast?.(
        existed
          ? `Holiday updated in DB: ${cleanName} (synced to ${syncRes.updated} staff${warnText})`
          : `Holiday saved in DB: ${cleanName} (synced to ${syncRes.updated} staff${warnText})`
      );
    } catch (err: any) {
      const msg = String(err?.message || '').toLowerCase();
      if (msg.includes('permission') || msg.includes('insufficient')) {
        setErrorMsg('Only verified Admin accounts can manage official holidays.');
      } else {
        setErrorMsg(err?.message || 'Could not save holiday. Please retry.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (dateKey: string) => {
    const target = holidayByDate.get(dateKey);
    setDeletingKey(dateKey);
    setErrorMsg('');
    try {
      await deleteCompanyHoliday(dateKey);
      const syncRes = await syncCompanyHolidayToAllStaff(dateKey, false);
      if (selectedDateKey === dateKey) {
        setHolidayName('');
      }
      onHolidaysChanged?.();
      const warnText = syncRes.failed > 0 ? ` (${syncRes.failed} failed)` : '';
      onToast?.(
        `Holiday removed from DB${target?.name ? `: ${target.name}` : ''} (updated ${syncRes.updated} staff${warnText}).`
      );
    } catch (err: any) {
      const msg = String(err?.message || '').toLowerCase();
      if (msg.includes('permission') || msg.includes('insufficient')) {
        setErrorMsg('Only verified Admin accounts can remove official holidays.');
      } else {
        setErrorMsg('Could not remove holiday right now.');
      }
    } finally {
      setDeletingKey('');
    }
  };

  const handleSyncAllToStaff = async () => {
    setIsSyncingAll(true);
    setErrorMsg('');
    try {
      const res = await syncAllCompanyHolidaysToAllStaff(holidays, viewYear);
      onHolidaysChanged?.();
      const warnText = res.failed > 0 ? ` (${res.failed} staff failed)` : '';
      onToast?.(
        res.monthsUpdated > 0
          ? `Synced ${viewYear} holidays to ${res.staffUpdated} staff (${res.monthsUpdated} month(s) updated${warnText}).`
          : `All staff accounts are already synced for ${viewYear}${warnText}.`
      );
    } catch (err: any) {
      const msg = String(err?.message || '').toLowerCase();
      if (msg.includes('permission') || msg.includes('insufficient')) {
        setErrorMsg('Only verified Admin accounts can sync holidays to staff.');
      } else {
        setErrorMsg('Could not sync holidays right now. Please try again.');
      }
    } finally {
      setIsSyncingAll(false);
    }
  };

  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
  const yearPrefix = `${viewYear}-`;
  const filteredList = holidays.filter((h) =>
    listScope === 'all'
      ? true
      : listScope === 'month'
      ? h.date.startsWith(monthPrefix)
      : h.date.startsWith(yearPrefix)
  );
  const selectedExisting = selectedDateKey ? holidayByDate.get(selectedDateKey) : undefined;

  return (
    <ModalPortal onClose={onClose}>
      <div
        className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-sm sb-backdrop-fade"
        onClick={onClose}
      >
        <div
          className="bg-white border border-slate-200/90 rounded-3xl shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden sb-pop-in"
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.stopPropagation()}
        >
          {/* HEADER */}
          <div className="px-5 py-4 flex items-center justify-between sb-hero-obsidian text-white shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/30 flex items-center justify-center shrink-0">
                <Palmtree className="w-5 h-5 text-amber-300" />
              </div>
              <div className="min-w-0">
                <h2 className="text-[15px] font-extrabold tracking-[-0.02em] leading-tight">
                  Holiday Calendar Settings
                </h2>
                <span className="text-[11px] text-slate-300/85 block mt-0.5">
                  Admin only · Applies automatically to all staff accounts
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer transition-colors shrink-0"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* BODY */}
          <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs">
            {/* CALENDAR + FORM GRID */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
              {/* LEFT: INTERACTIVE CALENDAR */}
              <div className="md:col-span-7 p-3.5 rounded-2xl bg-slate-50/90 border border-slate-200/90 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handlePrevMonth}
                    className="w-8 h-8 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
                    aria-label="Previous Month"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <div className="flex items-center gap-1.5 font-extrabold text-[13px] text-[#090D16] tabular-nums">
                    <Calendar className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>{MONTH_LABELS[viewMonth]}</span>
                    <select
                      value={viewYear}
                      onChange={(e) => setViewYear(parseInt(e.target.value, 10))}
                      className="bg-white border border-slate-200 rounded-lg px-1.5 py-0.5 text-xs font-extrabold text-[#090D16] outline-none cursor-pointer"
                      aria-label="Select holiday calendar year"
                    >
                      {Array.from({ length: 11 }, (_, i) => 2022 + i).map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={handleNextMonth}
                    className="w-8 h-8 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
                    aria-label="Next Month"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Weekday Header */}
                <div className="grid grid-cols-7 gap-1 text-center">
                  {WEEKDAYS.map((wd, idx) => (
                    <span
                      key={wd}
                      className={`text-[10px] font-bold uppercase tracking-wider py-1 ${
                        idx === 0 ? 'text-sky-600' : 'text-slate-400'
                      }`}
                    >
                      {wd}
                    </span>
                  ))}
                </div>

                {/* Day Grid */}
                <div className="grid grid-cols-7 gap-1">
                  {Array.from({ length: firstDayOffset }).map((_, i) => (
                    <div key={`empty-${i}`} className="h-10" />
                  ))}
                  {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
                    const key = formatHolidayDateKey(viewYear, viewMonth, day);
                    const isSelected = key === selectedDateKey;
                    const hol = holidayByDate.get(key);
                    const isSun = new Date(viewYear, viewMonth, day).getDay() === 0;

                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handleSelectDate(day)}
                        title={hol ? `${day} ${MONTH_LABELS[viewMonth]}: ${hol.name}` : `${day} ${MONTH_LABELS[viewMonth]}`}
                        className={`h-10 rounded-xl flex flex-col items-center justify-center leading-none transition-all cursor-pointer tabular-nums border ${
                          isSelected
                            ? hol
                              ? 'bg-amber-600 text-white border-amber-700 shadow-sm'
                              : 'bg-[#090D16] text-white border-[#090D16] shadow-sm'
                            : hol
                            ? 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200 font-bold'
                            : isSun
                            ? 'bg-sky-50 text-sky-700 border-sky-200/70 hover:bg-sky-100'
                            : 'bg-white text-slate-700 border-slate-200/80 hover:bg-slate-100'
                        }`}
                      >
                        <span className="text-[11.5px] font-bold">{day}</span>
                        {hol && (
                          <span
                            className={`text-[7.5px] font-extrabold uppercase tracking-tighter mt-0.5 truncate max-w-[90%] ${
                              isSelected ? 'text-amber-100' : 'text-amber-800'
                            }`}
                          >
                            {hol.name.slice(0, 6)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* RIGHT: SELECTED DATE FORM */}
              <form
                onSubmit={handleSave}
                className="md:col-span-5 p-3.5 rounded-2xl bg-white border border-slate-200/90 space-y-3"
              >
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                    Selected Date
                  </span>
                  <div className="mt-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 font-extrabold text-[#090D16] text-xs tabular-nums">
                    {selectedDateKey ? formatReadableDate(selectedDateKey) : 'Pick a date'}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="admin-holiday-name-input"
                    className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block"
                  >
                    Holiday Name
                  </label>
                  <input
                    id="admin-holiday-name-input"
                    type="text"
                    maxLength={80}
                    value={holidayName}
                    onChange={(e) => setHolidayName(e.target.value)}
                    placeholder="e.g. Pongal, Deepavali, Republic Day"
                    className="mt-1 w-full px-3 py-2.5 rounded-xl bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/15 text-xs font-semibold text-[#090D16] outline-none transition-all"
                  />
                </div>

                {/* Quick presets */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Quick Names
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_HOLIDAY_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setHolidayName(preset)}
                        className="px-2 py-1 rounded-lg bg-slate-50 hover:bg-amber-50 border border-slate-200 hover:border-amber-300 text-[10.5px] font-semibold text-slate-700 hover:text-amber-900 cursor-pointer transition-colors"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                {errorMsg && (
                  <p className="text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-2.5 py-2">
                    {errorMsg}
                  </p>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={isSaving || !selectedDateKey}
                    className="flex-1 py-2.5 px-3 rounded-xl sb-btn-primary text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {isSaving ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : selectedExisting ? (
                      <Edit3 className="w-3.5 h-3.5" />
                    ) : (
                      <Plus className="w-3.5 h-3.5" />
                    )}
                    <span>{selectedExisting ? 'Update Holiday' : 'Mark Holiday'}</span>
                  </button>

                  {selectedExisting && (
                    <button
                      type="button"
                      disabled={deletingKey === selectedDateKey}
                      onClick={() => handleDelete(selectedDateKey)}
                      className="p-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 cursor-pointer disabled:opacity-60"
                      title="Remove this holiday"
                      aria-label="Remove this holiday"
                    >
                      {deletingKey === selectedDateKey ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  )}
                </div>
              </form>
            </div>

            {/* SAVED HOLIDAYS LIST */}
            <div className="rounded-2xl border border-slate-200/90 overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200/80 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                    Declared Holidays ({filteredList.length})
                  </span>
                  <button
                    type="button"
                    onClick={handleSyncAllToStaff}
                    disabled={isSyncingAll}
                    className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                    title="Apply all declared holidays directly to every staff account"
                  >
                    <RefreshCw className={`w-3 h-3 ${isSyncingAll ? 'animate-spin' : ''}`} />
                    <span>{isSyncingAll ? 'Syncing...' : 'Sync to All Staff'}</span>
                  </button>
                </div>
                <div className="flex items-center p-0.5 rounded-lg bg-slate-200/70">
                  <button
                    type="button"
                    onClick={() => setListScope('month')}
                    className={`px-2.5 py-1 rounded-md text-[10.5px] font-bold cursor-pointer transition-colors ${
                      listScope === 'month'
                        ? 'bg-white text-[#090D16] shadow-2xs'
                        : 'text-slate-600 hover:text-[#090D16]'
                    }`}
                  >
                    {MONTH_LABELS[viewMonth].slice(0, 3)} {viewYear}
                  </button>
                  <button
                    type="button"
                    onClick={() => setListScope('year')}
                    className={`px-2.5 py-1 rounded-md text-[10.5px] font-bold cursor-pointer transition-colors ${
                      listScope === 'year'
                        ? 'bg-white text-[#090D16] shadow-2xs'
                        : 'text-slate-600 hover:text-[#090D16]'
                    }`}
                  >
                    {viewYear}
                  </button>
                  <button
                    type="button"
                    onClick={() => setListScope('all')}
                    className={`px-2.5 py-1 rounded-md text-[10.5px] font-bold cursor-pointer transition-colors ${
                      listScope === 'all'
                        ? 'bg-white text-[#090D16] shadow-2xs'
                        : 'text-slate-600 hover:text-[#090D16]'
                    }`}
                  >
                    All ({holidays.length})
                  </button>
                </div>
              </div>

              {filteredList.length === 0 ? (
                <div className="py-6 px-4 text-center text-xs text-slate-500 font-medium space-y-2">
                  <p>
                    No holidays saved in database for{' '}
                    {listScope === 'all'
                      ? 'any year'
                      : listScope === 'month'
                      ? `${MONTH_LABELS[viewMonth]} ${viewYear}`
                      : viewYear}{' '}
                    yet.
                  </p>
                  {listScope !== 'all' && holidays.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setListScope('all')}
                      className="px-3 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-[11px] cursor-pointer"
                    >
                      View {holidays.length} saved holiday(s) in other dates
                    </button>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto bg-white">
                  {filteredList.map((h) => (
                    <div
                      key={h.date}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-amber-50/40 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-7 h-7 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                          <Palmtree className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0">
                          <span className="block text-xs font-extrabold text-[#090D16] truncate">
                            {h.name}
                          </span>
                          <span className="block text-[10.5px] font-semibold text-slate-500 tabular-nums">
                            {formatReadableDate(h.date)}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const [yStr, mStr] = h.date.split('-');
                            setViewYear(parseInt(yStr, 10));
                            setViewMonth(parseInt(mStr, 10) - 1);
                            setSelectedDateKey(h.date);
                            setHolidayName(h.name);
                          }}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                          title="Edit holiday"
                          aria-label={`Edit ${h.name}`}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={deletingKey === h.date}
                          onClick={() => handleDelete(h.date)}
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer disabled:opacity-50"
                          title="Delete holiday"
                          aria-label={`Delete ${h.name}`}
                        >
                          {deletingKey === h.date ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
};
