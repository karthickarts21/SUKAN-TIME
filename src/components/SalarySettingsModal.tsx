import React, { useState, useEffect } from 'react';
import { ModalPortal } from './ModalPortal';
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  Building2,
  Calendar,
  Clock,
  MinusCircle,
  Moon,
  Receipt,
  Save,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import { MonthData, SalarySettings } from '../types';
import { calculateMonthlySalary, parseDutyHoursToDecimal } from '../utils/salaryCalculator';

interface SalarySettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedMonth: string;
  monthData: MonthData;
  settings: SalarySettings;
  onSaveSettings: (newSettings: SalarySettings) => void;
}

type SettingsTab = 'pay' | 'deductions' | 'incentives' | 'appearance' | 'payslip';

const WEEKLY_OFF_OPTIONS = [
  { value: 'Sunday', label: 'Sunday' },
  { value: 'Saturday', label: 'Saturday' },
  { value: 'Monday', label: 'Monday' },
  { value: 'Friday', label: 'Friday' },
];

const PRESET_SALARIES = [20000, 25000, 30000, 35000, 40000, 50000];
const PRESET_DUTY_HOURS = ['08:00', '08:30', '09:00', '09:30'];

const NAV_ITEMS: {
  id: SettingsTab;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'pay', label: 'Pay & Shift', desc: 'Salary, hours & payout', icon: Banknote },
  { id: 'deductions', label: 'Deductions', desc: 'Default PF, ESI & advance', icon: MinusCircle },
  { id: 'incentives', label: 'Incentive Rules', desc: 'Bills, bonus & cutoffs', icon: SlidersHorizontal },
  { id: 'appearance', label: 'Appearance', desc: 'Light or night mode', icon: Moon },
  { id: 'payslip', label: 'Payslip Preview', desc: 'Live monthly breakdown', icon: Receipt },
];

export const SalarySettingsModal: React.FC<SalarySettingsModalProps> = ({
  isOpen,
  onClose,
  selectedMonth,
  monthData,
  settings,
  onSaveSettings,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('pay');

  const [basicSalaryInput, setBasicSalaryInput] = useState<string>(
    settings.basicSalary ? settings.basicSalary.toString() : ''
  );
  const [dutyHoursInput, setDutyHoursInput] = useState<string>(
    settings.dailyDutyHours || '08:30'
  );
  const [weeklyOffInput, setWeeklyOffInput] = useState<string>(
    settings.weeklyOff || 'Sunday'
  );
  const [defaultPfInput, setDefaultPfInput] = useState<string>(
    (settings.defaultPf ?? 0).toString()
  );
  const [defaultEsiInput, setDefaultEsiInput] = useState<string>(
    (settings.defaultEsi ?? 0).toString()
  );
  const [defaultAdvanceInput, setDefaultAdvanceInput] = useState<string>(
    (settings.defaultAdvance ?? 0).toString()
  );
  const [defaultOtherDeductionInput, setDefaultOtherDeductionInput] = useState<string>(
    (settings.defaultOtherDeduction ?? 0).toString()
  );
  const [bankTransferInput, setBankTransferInput] = useState<string>(
    settings.bankTransferAmount !== undefined && settings.bankTransferAmount > 0
      ? settings.bankTransferAmount.toString()
      : settings.basicSalary
      ? settings.basicSalary.toString()
      : ''
  );
  const [isDarkModeInput, setIsDarkModeInput] = useState<boolean>(
    Boolean(settings.isDarkMode)
  );
  const [billRateInput, setBillRateInput] = useState<string>(
    String(settings.billRate ?? 30)
  );
  const [earlyStartCutoffInput, setEarlyStartCutoffInput] = useState<string>(
    settings.earlyStartCutoff || '09:30'
  );
  const [earlyEndCutoffInput, setEarlyEndCutoffInput] = useState<string>(
    settings.earlyEndCutoff || '18:30'
  );
  const [earlyBonusInput, setEarlyBonusInput] = useState<string>(
    String(settings.earlyBonusAmount ?? 150)
  );
  const [latePenaltyInput, setLatePenaltyInput] = useState<string>(
    String(settings.latePenaltyAmount ?? 150)
  );
  const [freeLeaveBonusDaysInput, setFreeLeaveBonusDaysInput] = useState<string>(
    String(settings.freeLeaveBonusDays ?? 2)
  );

  const [showDiscardConfirm, setShowDiscardConfirm] = useState<boolean>(false);
  const [initialSnapshot, setInitialSnapshot] = useState({
    basicSalary: '',
    dutyHours: '08:30',
    weeklyOff: 'Sunday',
    defaultPf: '0',
    defaultEsi: '0',
    defaultAdvance: '0',
    defaultOtherDeduction: '0',
    bankTransfer: '',
    isDarkMode: false,
    billRate: '30',
    earlyStartCutoff: '09:30',
    earlyEndCutoff: '18:30',
    earlyBonus: '150',
    latePenalty: '150',
    freeLeaveBonusDays: '2',
  });

  useEffect(() => {
    if (isOpen) {
      const basicVal = settings.basicSalary ? settings.basicSalary.toString() : '';
      const dutyVal = settings.dailyDutyHours || '08:30';
      const offVal = settings.weeklyOff || 'Sunday';
      const pfVal = (settings.defaultPf ?? 0).toString();
      const esiVal = (settings.defaultEsi ?? 0).toString();
      const advVal = (settings.defaultAdvance ?? 0).toString();
      const otherVal = (settings.defaultOtherDeduction ?? 0).toString();
      const bankVal =
        settings.bankTransferAmount !== undefined && settings.bankTransferAmount > 0
          ? settings.bankTransferAmount.toString()
          : settings.basicSalary
          ? settings.basicSalary.toString()
          : '';
      const darkVal = Boolean(settings.isDarkMode);
      const billRateVal = String(settings.billRate ?? 30);
      const earlyStartVal = settings.earlyStartCutoff || '09:30';
      const earlyEndVal = settings.earlyEndCutoff || '18:30';
      const earlyBonusVal = String(settings.earlyBonusAmount ?? 150);
      const latePenaltyVal = String(settings.latePenaltyAmount ?? 150);
      const freeLeaveVal = String(settings.freeLeaveBonusDays ?? 2);

      setBasicSalaryInput(basicVal);
      setDutyHoursInput(dutyVal);
      setWeeklyOffInput(offVal);
      setDefaultPfInput(pfVal);
      setDefaultEsiInput(esiVal);
      setDefaultAdvanceInput(advVal);
      setDefaultOtherDeductionInput(otherVal);
      setBankTransferInput(bankVal);
      setIsDarkModeInput(darkVal);
      setBillRateInput(billRateVal);
      setEarlyStartCutoffInput(earlyStartVal);
      setEarlyEndCutoffInput(earlyEndVal);
      setEarlyBonusInput(earlyBonusVal);
      setLatePenaltyInput(latePenaltyVal);
      setFreeLeaveBonusDaysInput(freeLeaveVal);

      setInitialSnapshot({
        basicSalary: basicVal,
        dutyHours: dutyVal,
        weeklyOff: offVal,
        defaultPf: pfVal,
        defaultEsi: esiVal,
        defaultAdvance: advVal,
        defaultOtherDeduction: otherVal,
        bankTransfer: bankVal,
        isDarkMode: darkVal,
        billRate: billRateVal,
        earlyStartCutoff: earlyStartVal,
        earlyEndCutoff: earlyEndVal,
        earlyBonus: earlyBonusVal,
        latePenalty: latePenaltyVal,
        freeLeaveBonusDays: freeLeaveVal,
      });

      setActiveTab('pay');
      setShowDiscardConfirm(false);
    }
  }, [isOpen, settings]);

  useEffect(() => {
    if (!isOpen) return;
    document.documentElement.classList.toggle('dark', Boolean(isDarkModeInput));
    return () => {
      document.documentElement.classList.toggle('dark', Boolean(settings.isDarkMode));
    };
  }, [isOpen, isDarkModeInput, settings.isDarkMode]);

  useEffect(() => {
    if (!isOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showDiscardConfirm) {
          setShowDiscardConfirm(false);
        } else {
          handleRequestClose();
        }
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  });

  if (!isOpen) return null;

  const isDirty =
    basicSalaryInput !== initialSnapshot.basicSalary ||
    dutyHoursInput !== initialSnapshot.dutyHours ||
    weeklyOffInput !== initialSnapshot.weeklyOff ||
    defaultPfInput !== initialSnapshot.defaultPf ||
    defaultEsiInput !== initialSnapshot.defaultEsi ||
    defaultAdvanceInput !== initialSnapshot.defaultAdvance ||
    defaultOtherDeductionInput !== initialSnapshot.defaultOtherDeduction ||
    bankTransferInput !== initialSnapshot.bankTransfer ||
    isDarkModeInput !== initialSnapshot.isDarkMode ||
    billRateInput !== initialSnapshot.billRate ||
    earlyStartCutoffInput !== initialSnapshot.earlyStartCutoff ||
    earlyEndCutoffInput !== initialSnapshot.earlyEndCutoff ||
    earlyBonusInput !== initialSnapshot.earlyBonus ||
    latePenaltyInput !== initialSnapshot.latePenalty ||
    freeLeaveBonusDaysInput !== initialSnapshot.freeLeaveBonusDays;

  const handleRequestClose = () => {
    if (isDirty) {
      setShowDiscardConfirm(true);
    } else {
      onClose();
    }
  };

  const currentNumericSalary = Math.max(0, parseInt(basicSalaryInput, 10) || 0);
  const parsedBillRate = Math.max(0, parseFloat(billRateInput) || 0);
  const parsedEarlyBonus = Math.max(0, parseInt(earlyBonusInput, 10) || 0);
  const parsedLatePenalty = Math.max(0, parseInt(latePenaltyInput, 10) || 0);
  const parsedFreeLeaveDays = Math.max(0, parseInt(freeLeaveBonusDaysInput, 10) || 0);

  const previewSettings: SalarySettings = {
    basicSalary: currentNumericSalary,
    dailyDutyHours: dutyHoursInput.trim() || '08:30',
    weeklyOff: weeklyOffInput || 'Sunday',
    overtimeMultiplier: 1,
    defaultPf: Math.max(0, parseInt(defaultPfInput, 10) || 0),
    defaultEsi: Math.max(0, parseInt(defaultEsiInput, 10) || 0),
    defaultAdvance: Math.max(0, parseInt(defaultAdvanceInput, 10) || 0),
    defaultOtherDeduction: Math.max(0, parseInt(defaultOtherDeductionInput, 10) || 0),
    bankTransferAmount: Math.max(0, parseInt(bankTransferInput, 10) || 0),
    bankTransferMode: settings.bankTransferMode || 'basic',
    timeFormat: settings.timeFormat || '12h',
    isDarkMode: isDarkModeInput,
    billRate: parsedBillRate,
    earlyStartCutoff: earlyStartCutoffInput || '09:30',
    earlyEndCutoff: earlyEndCutoffInput || '18:30',
    earlyBonusAmount: parsedEarlyBonus,
    latePenaltyAmount: parsedLatePenalty,
    freeLeaveBonusDays: parsedFreeLeaveDays,
  };

  const salaryCalc = calculateMonthlySalary(selectedMonth, monthData, previewSettings);
  const formattedMonthTitle =
    selectedMonth.charAt(0).toUpperCase() + selectedMonth.slice(1).toLowerCase();

  const handleSave = () => {
    onSaveSettings(previewSettings);
    setInitialSnapshot({
      basicSalary: basicSalaryInput,
      dutyHours: dutyHoursInput,
      weeklyOff: weeklyOffInput,
      defaultPf: defaultPfInput,
      defaultEsi: defaultEsiInput,
      defaultAdvance: defaultAdvanceInput,
      defaultOtherDeduction: defaultOtherDeductionInput,
      bankTransfer: bankTransferInput,
      isDarkMode: isDarkModeInput,
      billRate: billRateInput,
      earlyStartCutoff: earlyStartCutoffInput,
      earlyEndCutoff: earlyEndCutoffInput,
      earlyBonus: earlyBonusInput,
      latePenalty: latePenaltyInput,
      freeLeaveBonusDays: freeLeaveBonusDaysInput,
    });
    onClose();
  };

  const handleDutyHoursChange = (rawVal: string) => {
    const val = rawVal.replace(/\./g, ':');
    const isMobileScreen =
      typeof window !== 'undefined' &&
      window.matchMedia('(max-width: 767px), (pointer: coarse)').matches;
    if (isMobileScreen) {
      const isDeleting = val.length < dutyHoursInput.length;
      if (isDeleting && val.endsWith(':')) {
        setDutyHoursInput(val.slice(0, -1).replace(/\D/g, ''));
        return;
      }
      const digits = val.replace(/\D/g, '').slice(0, 4);
      if (digits.length === 3 && digits[0] !== '0') {
        setDutyHoursInput(`0${digits[0]}:${digits.slice(1)}`);
        return;
      }
      if (digits.length === 4) {
        setDutyHoursInput(`${digits.slice(0, 2)}:${digits.slice(2, 4)}`);
        return;
      }
    }
    setDutyHoursInput(val);
  };

  const totalDefaultDeductions =
    previewSettings.defaultPf +
    previewSettings.defaultEsi +
    previewSettings.defaultAdvance +
    previewSettings.defaultOtherDeduction;

  const inputBaseClass =
    'w-full h-10 px-3.5 bg-[#F7F9FC] hover:bg-white focus:bg-white border border-slate-200 focus:border-[#090D16] focus:ring-2 focus:ring-slate-900/10 rounded-xl text-sm font-semibold text-[#090D16] tabular-nums outline-none transition-all';

  return (
    <ModalPortal onClose={showDiscardConfirm ? undefined : handleRequestClose}>
      <div
        className="fixed inset-0 z-[90] bg-[#F1F4F8] sm:bg-slate-950/60 sm:backdrop-blur-sm flex sm:items-center sm:justify-center overflow-hidden sm:p-5 sb-backdrop-fade"
        onClick={handleRequestClose}
      >
        <div
          className="w-full h-full sm:h-[82vh] sm:max-h-[720px] sm:max-w-[920px] bg-white sm:border sm:border-slate-200/90 sm:rounded-3xl sm:shadow-2xl flex flex-col overflow-hidden sb-pop-in"
          role="dialog"
          aria-modal="true"
          aria-label="Settings"
          onClick={(e) => e.stopPropagation()}
        >
        {/* TOP HEADER */}
        <header className="px-4 sm:px-6 py-4 border-b border-slate-200/80 flex items-center justify-between gap-3 shrink-0 bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handleRequestClose}
              className="sm:hidden w-9 h-9 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center cursor-pointer shrink-0"
              aria-label="Back"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-[#090D16] tracking-tight leading-none">
                Settings
              </h1>
              <p className="text-xs text-slate-500 mt-1 leading-none">
                Payroll configuration · {formattedMonthTitle} {salaryCalc.year}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRequestClose}
            className="w-9 h-9 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-slate-500 hover:text-[#090D16] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Close Settings"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* MOBILE SEGMENTED TABS */}
        <nav
          className="sm:hidden px-4 py-2.5 border-b border-slate-200/80 bg-[#F7F9FC] flex items-center gap-1.5 overflow-x-auto shrink-0"
          aria-label="Settings sections"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#090D16] text-white'
                    : 'text-slate-600 hover:text-[#090D16] bg-white border border-slate-200/80'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* MAIN SPLIT LAYOUT: SIDEBAR RAIL (DESKTOP) + CONTENT PANEL */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* DESKTOP SIDEBAR RAIL */}
          <aside className="hidden sm:flex flex-col w-60 border-r border-slate-200/80 bg-[#F7F9FC] p-3 gap-1 shrink-0 overflow-y-auto">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full px-3 py-2.5 rounded-xl flex items-start gap-2.5 text-left transition-all cursor-pointer ${
                    isActive
                      ? 'bg-white text-[#090D16] shadow-2xs border border-slate-200/90'
                      : 'text-slate-600 hover:text-[#090D16] hover:bg-white/60 border border-transparent'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      isActive ? 'text-emerald-600' : 'text-slate-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <span className="block text-[13px] font-bold leading-snug">
                      {item.label}
                    </span>
                    <span className="block text-[11px] text-slate-500 leading-snug mt-0.5">
                      {item.desc}
                    </span>
                  </div>
                </button>
              );
            })}

            {/* Sidebar live summary */}
            <div className="mt-auto pt-3 border-t border-slate-200/80 px-2 pb-1 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Per Day</span>
                <span className="font-bold text-[#090D16] tabular-nums">
                  ₹{salaryCalc.perDaySalary.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Per Hour</span>
                <span className="font-bold text-[#090D16] tabular-nums">
                  ₹{salaryCalc.perHourRate.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Working Days</span>
                <span className="font-bold text-[#090D16] tabular-nums">
                  {salaryCalc.workingDays}d
                </span>
              </div>
            </div>
          </aside>

          {/* ACTIVE TAB CONTENT */}
          <main className="flex-1 overflow-y-auto p-5 sm:p-7 bg-white">
            {/* TAB 1: PAY & SHIFT */}
            {activeTab === 'pay' && (
              <div className="max-w-xl space-y-6">
                <div>
                  <h2 className="text-base font-extrabold text-[#090D16] tracking-tight">
                    Pay &amp; Shift
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Core monthly salary, standard shift duration, and payout split.
                  </p>
                </div>

                <div className="divide-y divide-slate-100 border-y border-slate-100">
                  {/* Basic Salary */}
                  <div className="py-4 space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div>
                        <label
                          htmlFor="set-basic-salary"
                          className="text-[13px] font-bold text-[#090D16] block"
                        >
                          Monthly Basic Salary
                        </label>
                        <span className="text-[11px] text-slate-500">
                          Base amount before overtime and incentives
                        </span>
                      </div>
                      <div className="relative sm:w-48 shrink-0">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-semibold text-sm">
                          ₹
                        </span>
                        <input
                          id="set-basic-salary"
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="500"
                          value={basicSalaryInput}
                          onChange={(e) => setBasicSalaryInput(e.target.value)}
                          placeholder="25000"
                          className={`${inputBaseClass} pl-8 text-right`}
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {PRESET_SALARIES.map((amt) => {
                        const selected = currentNumericSalary === amt;
                        return (
                          <button
                            key={amt}
                            type="button"
                            onClick={() => setBasicSalaryInput(amt.toString())}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold tabular-nums transition-colors cursor-pointer ${
                              selected
                                ? 'bg-[#090D16] text-white'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                            }`}
                          >
                            ₹{(amt / 1000).toFixed(0)}k
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Daily Duty Hours */}
                  <div className="py-4 space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div>
                        <label
                          htmlFor="set-duty-hours"
                          className="text-[13px] font-bold text-[#090D16] block"
                        >
                          Daily Duty Hours
                        </label>
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          {parseDutyHoursToDecimal(dutyHoursInput)} hours per shift
                        </span>
                      </div>
                      <div className="relative sm:w-48 shrink-0">
                        <Clock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="set-duty-hours"
                          type="text"
                          inputMode="numeric"
                          value={dutyHoursInput}
                          onChange={(e) => handleDutyHoursChange(e.target.value)}
                          placeholder="08:30"
                          className={`${inputBaseClass} pl-9 text-right`}
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {PRESET_DUTY_HOURS.map((dh) => {
                        const selected = dutyHoursInput === dh;
                        return (
                          <button
                            key={dh}
                            type="button"
                            onClick={() => setDutyHoursInput(dh)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold tabular-nums transition-colors cursor-pointer ${
                              selected
                                ? 'bg-[#090D16] text-white'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                            }`}
                          >
                            {dh}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Weekly Off Day */}
                  <div className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                      <label
                        htmlFor="set-weekly-off"
                        className="text-[13px] font-bold text-[#090D16] block"
                      >
                        Weekly Off Day
                      </label>
                      <span className="text-[11px] text-slate-500">
                        Excluded from monthly working days
                      </span>
                    </div>
                    <div className="relative sm:w-48 shrink-0">
                      <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        id="set-weekly-off"
                        value={weeklyOffInput}
                        onChange={(e) => setWeeklyOffInput(e.target.value)}
                        className={`${inputBaseClass} pl-9 cursor-pointer`}
                      >
                        {WEEKLY_OFF_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Bank Transfer Split */}
                  <div className="py-4 space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div>
                        <label
                          htmlFor="set-bank-transfer"
                          className="text-[13px] font-bold text-[#090D16] block"
                        >
                          Bank Transfer Amount
                        </label>
                        <span className="text-[11px] text-slate-500">
                          Remaining net pay is counted as Cash in Hand
                        </span>
                      </div>
                      <div className="relative sm:w-48 shrink-0">
                        <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="set-bank-transfer"
                          type="number"
                          inputMode="decimal"
                          min="0"
                          value={bankTransferInput}
                          onChange={(e) => setBankTransferInput(e.target.value)}
                          placeholder="25000"
                          className={`${inputBaseClass} pl-9 text-right`}
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setBankTransferInput(basicSalaryInput)}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/80 tabular-nums transition-colors cursor-pointer"
                      >
                        Match Basic (₹{currentNumericSalary.toLocaleString()})
                      </button>
                      {[20000, 25000, 30000].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setBankTransferInput(amt.toString())}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 tabular-nums transition-colors cursor-pointer"
                        >
                          ₹{amt.toLocaleString()}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: DEDUCTIONS */}
            {activeTab === 'deductions' && (
              <div className="max-w-xl space-y-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-extrabold text-[#090D16] tracking-tight">
                      Default Deductions
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      Applied automatically every month unless overridden manually.
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="block text-[11px] text-slate-500">Monthly Total</span>
                    <span className="text-sm font-extrabold text-rose-600 tabular-nums">
                      ₹{totalDefaultDeductions.toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="divide-y divide-slate-100 border-y border-slate-100">
                  {[
                    {
                      id: 'set-pf',
                      label: 'Provident Fund (PF)',
                      desc: 'Standard monthly PF deduction',
                      val: defaultPfInput,
                      setter: setDefaultPfInput,
                      presets: [0, 1800, 2000],
                    },
                    {
                      id: 'set-esi',
                      label: 'Employee State Insurance (ESI)',
                      desc: 'Standard monthly ESI deduction',
                      val: defaultEsiInput,
                      setter: setDefaultEsiInput,
                      presets: [0, 500, 750],
                    },
                    {
                      id: 'set-adv',
                      label: 'Default Advance',
                      desc: 'Recurring monthly advance deduction',
                      val: defaultAdvanceInput,
                      setter: setDefaultAdvanceInput,
                      presets: [0, 1000, 2000],
                    },
                    {
                      id: 'set-other-ded',
                      label: 'Other Deduction',
                      desc: 'Any additional fixed monthly deduction',
                      val: defaultOtherDeductionInput,
                      setter: setDefaultOtherDeductionInput,
                      presets: [0, 500, 1000],
                    },
                  ].map((field) => (
                    <div key={field.id} className="py-4 space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <div>
                          <label
                            htmlFor={field.id}
                            className="text-[13px] font-bold text-[#090D16] block"
                          >
                            {field.label}
                          </label>
                          <span className="text-[11px] text-slate-500">{field.desc}</span>
                        </div>
                        <div className="relative sm:w-44 shrink-0">
                          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-semibold text-sm">
                            ₹
                          </span>
                          <input
                            id={field.id}
                            type="number"
                            inputMode="decimal"
                            min="0"
                            value={field.val}
                            onChange={(e) => field.setter(e.target.value)}
                            placeholder="0"
                            className={`${inputBaseClass} pl-8 text-right`}
                          />
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {field.presets.map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            onClick={() => field.setter(amt.toString())}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold tabular-nums transition-colors cursor-pointer ${
                              (parseInt(field.val, 10) || 0) === amt
                                ? 'bg-[#090D16] text-white'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                            }`}
                          >
                            ₹{amt.toLocaleString()}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 3: INCENTIVE RULES */}
            {activeTab === 'incentives' && (
              <div className="max-w-xl space-y-6">
                <div>
                  <h2 className="text-base font-extrabold text-[#090D16] tracking-tight">
                    Incentive Rules
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Configure bill rate, free leave bonus days, and early/late shift thresholds.
                  </p>
                </div>

                <div className="divide-y divide-slate-100 border-y border-slate-100">
                  <div className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                      <label htmlFor="set-bill-rate" className="text-[13px] font-bold text-[#090D16] block">
                        Bill Incentive Rate
                      </label>
                      <span className="text-[11px] text-slate-500">Amount earned per completed bill</span>
                    </div>
                    <div className="relative sm:w-44 shrink-0">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-semibold text-sm">₹</span>
                      <input
                        id="set-bill-rate"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        value={billRateInput}
                        onChange={(e) => setBillRateInput(e.target.value)}
                        className={`${inputBaseClass} pl-8 text-right`}
                      />
                    </div>
                  </div>

                  <div className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                      <label htmlFor="set-leave-bonus" className="text-[13px] font-bold text-[#090D16] block">
                        Free Leave Bonus Days
                      </label>
                      <span className="text-[11px] text-slate-500">Paid bonus leave days at month end</span>
                    </div>
                    <div className="sm:w-44 shrink-0">
                      <input
                        id="set-leave-bonus"
                        type="number"
                        inputMode="numeric"
                        min="0"
                        max="10"
                        value={freeLeaveBonusDaysInput}
                        onChange={(e) => setFreeLeaveBonusDaysInput(e.target.value)}
                        className={`${inputBaseClass} text-right`}
                      />
                    </div>
                  </div>

                  <div className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                      <label htmlFor="set-early-bonus" className="text-[13px] font-bold text-[#090D16] block">
                        Early Bonus
                      </label>
                      <span className="text-[11px] text-slate-500">Added when meeting early &amp; exit cutoffs</span>
                    </div>
                    <div className="relative sm:w-44 shrink-0">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-emerald-600 font-semibold text-sm">+₹</span>
                      <input
                        id="set-early-bonus"
                        type="number"
                        inputMode="numeric"
                        min="0"
                        value={earlyBonusInput}
                        onChange={(e) => setEarlyBonusInput(e.target.value)}
                        className={`${inputBaseClass} pl-10 text-right text-emerald-700`}
                      />
                    </div>
                  </div>

                  <div className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                      <label htmlFor="set-late-penalty" className="text-[13px] font-bold text-[#090D16] block">
                        Late Penalty
                      </label>
                      <span className="text-[11px] text-slate-500">Deducted for late arrival or half day</span>
                    </div>
                    <div className="relative sm:w-44 shrink-0">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-rose-600 font-semibold text-sm">-₹</span>
                      <input
                        id="set-late-penalty"
                        type="number"
                        inputMode="numeric"
                        min="0"
                        value={latePenaltyInput}
                        onChange={(e) => setLatePenaltyInput(e.target.value)}
                        className={`${inputBaseClass} pl-10 text-right text-rose-700`}
                      />
                    </div>
                  </div>

                  <div className="py-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="set-start-cutoff" className="text-[13px] font-bold text-[#090D16] block">
                        Start Cutoff (AM)
                      </label>
                      <input
                        id="set-start-cutoff"
                        type="time"
                        value={earlyStartCutoffInput}
                        onChange={(e) => setEarlyStartCutoffInput(e.target.value)}
                        className={inputBaseClass}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="set-end-cutoff" className="text-[13px] font-bold text-[#090D16] block">
                        End Cutoff (PM)
                      </label>
                      <input
                        id="set-end-cutoff"
                        type="time"
                        value={earlyEndCutoffInput}
                        onChange={(e) => setEarlyEndCutoffInput(e.target.value)}
                        className={inputBaseClass}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: APPEARANCE (DARK / LIGHT MODE) */}
            {activeTab === 'appearance' && (
              <div className="max-w-xl space-y-6">
                <div>
                  <h2 className="text-base font-extrabold text-[#090D16] tracking-tight">
                    Appearance
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Choose your preferred display theme across all pages and modals.
                  </p>
                </div>

                {/* Visual theme cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <button
                    type="button"
                    onClick={() => setIsDarkModeInput(false)}
                    className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                      !isDarkModeInput
                        ? 'border-emerald-600 bg-slate-50'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="w-full h-16 rounded-xl bg-[#F1F4F8] border border-slate-200/90 p-2.5 flex flex-col justify-between mb-3">
                      <div className="w-12 h-2 rounded bg-[#090D16]" />
                      <div className="flex gap-1.5">
                        <div className="flex-1 h-4 rounded bg-white border border-slate-200" />
                        <div className="w-8 h-4 rounded bg-emerald-500" />
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Sun className="w-4 h-4 text-[#090D16]" />
                        <span className="text-sm font-bold text-[#090D16]">Light</span>
                      </div>
                      {!isDarkModeInput && (
                        <span className="text-[11px] font-bold text-emerald-600">Active</span>
                      )}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsDarkModeInput(true)}
                    className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                      isDarkModeInput
                        ? 'border-emerald-500 bg-slate-50'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="w-full h-16 rounded-xl bg-[#06090F] border border-white/10 p-2.5 flex flex-col justify-between mb-3">
                      <div className="w-12 h-2 rounded bg-white/85" />
                      <div className="flex gap-1.5">
                        <div className="flex-1 h-4 rounded bg-[#111929] border border-white/10" />
                        <div className="w-8 h-4 rounded bg-emerald-500" />
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Moon className="w-4 h-4 text-[#090D16]" />
                        <span className="text-sm font-bold text-[#090D16]">Dark Mode</span>
                      </div>
                      {isDarkModeInput && (
                        <span className="text-[11px] font-bold text-emerald-600">Active</span>
                      )}
                    </div>
                  </button>
                </div>

                {/* Accessible Dark Mode switch row */}
                <div className="py-4 border-y border-slate-100 flex items-center justify-between gap-4">
                  <div>
                    <span className="text-[13px] font-bold text-[#090D16] block">
                      Dark / Night Mode
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Applies instantly across the whole app. Printed PDFs remain white.
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isDarkModeInput}
                    aria-label="Toggle Dark Mode"
                    onClick={() => setIsDarkModeInput((prev) => !prev)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ${
                      isDarkModeInput ? 'bg-emerald-600' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 mt-0.5 transform rounded-full bg-white shadow transition-transform duration-200 ${
                        isDarkModeInput ? 'translate-x-5.5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>
              </div>
            )}

            {/* TAB 5: LIVE PAYSLIP PREVIEW */}
            {activeTab === 'payslip' && (
              <div className="max-w-2xl space-y-5">
                <div>
                  <h2 className="text-base font-extrabold text-[#090D16] tracking-tight">
                    {formattedMonthTitle} {salaryCalc.year} Preview
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Updates immediately as you adjust salary, shift, or rules.
                  </p>
                </div>

                {/* 4 clean hairline KPIs */}
                <div className="grid grid-cols-2 sm:grid-cols-4 border border-slate-200/80 rounded-2xl overflow-hidden divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
                  <div className="p-3.5 bg-[#F7F9FC]">
                    <span className="block text-[11px] text-slate-500">Month Days</span>
                    <span className="text-base font-extrabold text-[#090D16] tabular-nums mt-0.5 block">
                      {salaryCalc.totalDays}
                    </span>
                  </div>
                  <div className="p-3.5 bg-[#F7F9FC] border-l border-slate-100 sm:border-l-0">
                    <span className="block text-[11px] text-slate-500">Working Days</span>
                    <span className="text-base font-extrabold text-[#090D16] tabular-nums mt-0.5 block">
                      {salaryCalc.workingDays}
                    </span>
                  </div>
                  <div className="p-3.5 bg-[#F7F9FC]">
                    <span className="block text-[11px] text-slate-500">Per Day</span>
                    <span className="text-base font-extrabold text-emerald-700 tabular-nums mt-0.5 block">
                      ₹{salaryCalc.perDaySalary.toLocaleString()}
                    </span>
                  </div>
                  <div className="p-3.5 bg-[#F7F9FC] border-l border-slate-100 sm:border-l-0">
                    <span className="block text-[11px] text-slate-500">Per Hour</span>
                    <span className="text-base font-extrabold text-[#090D16] tabular-nums mt-0.5 block">
                      ₹{salaryCalc.perHourRate.toLocaleString()}
                    </span>
                  </div>
                </div>

                {/* Clean itemized table */}
                <div className="border border-slate-200/80 rounded-2xl overflow-hidden divide-y divide-slate-100 text-xs">
                  <div className="px-4 py-3 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-[#090D16] block">Basic Salary (Earned)</span>
                      <span className="text-[11px] text-slate-500">
                        {salaryCalc.loggedDaysCount}d @ ₹{salaryCalc.perDaySalary}/day
                      </span>
                    </div>
                    <span className="font-bold text-[#090D16] tabular-nums">
                      ₹{salaryCalc.earnedBasicSalary.toLocaleString()}
                    </span>
                  </div>

                  <div className="px-4 py-3 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-[#090D16] block">Overtime (OT) Pay</span>
                      <span className="text-[11px] text-slate-500">
                        {salaryCalc.totalOtFormatted} @ ₹{salaryCalc.perHourRate}/hr
                      </span>
                    </div>
                    <span className="font-bold text-emerald-700 tabular-nums">
                      +₹{salaryCalc.otIncentive.toLocaleString()}
                    </span>
                  </div>

                  {salaryCalc.earlyIncentive !== 0 && (
                    <div className="px-4 py-3 flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#090D16]">Early Incentive</span>
                      <span
                        className={`font-bold tabular-nums ${
                          salaryCalc.earlyIncentive > 0 ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {salaryCalc.earlyIncentive > 0
                          ? `+₹${salaryCalc.earlyIncentive.toLocaleString()}`
                          : `-₹${Math.abs(salaryCalc.earlyIncentive).toLocaleString()}`}
                      </span>
                    </div>
                  )}

                  {salaryCalc.billIncentive > 0 && (
                    <div className="px-4 py-3 flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#090D16]">
                        Bill Incentive ({salaryCalc.billCount} × ₹{parsedBillRate})
                      </span>
                      <span className="font-bold text-emerald-700 tabular-nums">
                        +₹{salaryCalc.billIncentive.toLocaleString()}
                      </span>
                    </div>
                  )}

                  {salaryCalc.leaveIncentive > 0 && (
                    <div className="px-4 py-3 flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#090D16]">
                        Leave Incentive ({salaryCalc.leaveBonusDays || 0}d)
                      </span>
                      <span className="font-bold text-emerald-700 tabular-nums">
                        +₹{salaryCalc.leaveIncentive.toLocaleString()}
                      </span>
                    </div>
                  )}

                  {(salaryCalc.holidayWorkedSalary || 0) > 0 && (
                    <div className="px-4 py-3 flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#090D16]">
                        Holiday Incentive ({salaryCalc.holidayWorkedDays || 0}d)
                      </span>
                      <span className="font-bold text-sky-700 tabular-nums">
                        +₹{(salaryCalc.holidayWorkedSalary || 0).toLocaleString()}
                      </span>
                    </div>
                  )}

                  {salaryCalc.totalDeductions > 0 && (
                    <div className="px-4 py-3 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-[#090D16] block">Total Deductions</span>
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          PF ₹{salaryCalc.pf} · ESI ₹{salaryCalc.esi} · Adv ₹{salaryCalc.advance} · Leave ₹{salaryCalc.otherDeduction}
                        </span>
                      </div>
                      <span className="font-bold text-rose-600 tabular-nums">
                        -₹{salaryCalc.totalDeductions.toLocaleString()}
                      </span>
                    </div>
                  )}

                  {/* Net Payable Hero Strip */}
                  <div className="px-4 py-4 sb-hero-obsidian text-white flex items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-semibold text-slate-300 block">Net Payable</span>
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        Bank ₹{salaryCalc.bankTransferAmount.toLocaleString()} · Cash ₹{salaryCalc.cashInHandAmount.toLocaleString()}
                      </span>
                    </div>
                    <span className="text-xl font-extrabold text-emerald-400 tabular-nums">
                      ₹{salaryCalc.netSalary.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </main>
        </div>

        {/* STICKY FOOTER */}
        <footer className="px-4 sm:px-6 py-3.5 border-t border-slate-200/80 bg-[#F7F9FC] flex items-center justify-between gap-3 shrink-0">
          <div className="hidden sm:flex items-center gap-2 text-xs">
            <span className="text-slate-500">Live Net Pay:</span>
            <span className="font-extrabold text-[#090D16] tabular-nums">
              ₹{salaryCalc.netSalary.toLocaleString()}
            </span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={handleRequestClose}
              className="flex-1 sm:flex-none px-4 py-2.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="flex-1 sm:flex-none px-5 py-2.5 sb-btn-primary rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Changes</span>
            </button>
          </div>
        </footer>
      </div>

      {/* UNSAVED CHANGES CONFIRMATION */}
      {showDiscardConfirm && (
        <ModalPortal onClose={() => setShowDiscardConfirm(false)}>
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm sb-backdrop-fade"
            onClick={(e) => {
              e.stopPropagation();
              setShowDiscardConfirm(false);
            }}
          >
            <div
              className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border border-slate-200/90 space-y-4 sb-pop-in"
              onClick={(e) => e.stopPropagation()}
              role="alertdialog"
              aria-modal="true"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 border border-amber-200/80 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#090D16]">Discard Changes?</h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    You have unsaved changes in Settings. Discard them?
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowDiscardConfirm(false)}
                  className="flex-1 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-xl border border-slate-200 transition-colors cursor-pointer"
                >
                  Keep Editing
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowDiscardConfirm(false);
                    onClose();
                  }}
                  className="flex-1 py-2.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors cursor-pointer"
                >
                  Discard
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
      </div>
    </ModalPortal>
  );
};
