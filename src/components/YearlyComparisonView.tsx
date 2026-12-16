import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  BarChart3,
  CalendarDays,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { AllMonthsData, MonthSalaryCalculation, SalarySettings } from '../types';
import { calculateMonthlySalary } from '../utils/salaryCalculator';
import { formatTotalMinutes } from '../utils/timeCalculator';
import { createDefaultMonthData, MONTHS } from '../utils/storage';

interface YearlyComparisonViewProps {
  selectedMonth: string;
  selectedYear: number;
  allMonths: AllMonthsData;
  settings: SalarySettings;
  onSelectMonthAndOpen: (monthName: string, targetTab: 'attendance' | 'salary') => void;
  onBack: () => void;
}

type AnalyticsTab = 'yearly' | 'compare';

function formatMonthTitle(monthUpper: string): string {
  return monthUpper.charAt(0).toUpperCase() + monthUpper.slice(1).toLowerCase();
}

function formatMonthShort(monthUpper: string): string {
  return monthUpper.charAt(0).toUpperCase() + monthUpper.slice(1, 3).toLowerCase();
}

function formatCurrencyCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 100000) return `${(value / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `${(value / 1000).toFixed(1)}k`;
  return String(Math.round(value));
}

export const YearlyComparisonView: React.FC<YearlyComparisonViewProps> = ({
  selectedMonth,
  selectedYear,
  allMonths,
  settings,
  onSelectMonthAndOpen,
  onBack,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<AnalyticsTab>('yearly');
  const [focusedBarMonth, setFocusedBarMonth] = useState<string>(selectedMonth);

  // Compute full 12-month salary breakdown from real stored data
  const monthlyCalcs: MonthSalaryCalculation[] = useMemo(() => {
    return MONTHS.map((m) => {
      const mData = allMonths[m] || createDefaultMonthData();
      return calculateMonthlySalary(m, mData, settings);
    });
  }, [allMonths, settings]);

  // Default Month A / Month B for Comparison: pick previous month vs selectedMonth (or last 2 logged months)
  const defaultComparePair = useMemo(() => {
    const loggedMonths = monthlyCalcs.filter((c) => c.loggedDaysCount > 0);
    if (loggedMonths.length >= 2) {
      const lastTwo = loggedMonths.slice(-2);
      return { a: lastTwo[0].monthName, b: lastTwo[1].monthName };
    }
    const selIdx = Math.max(0, MONTHS.indexOf(selectedMonth as (typeof MONTHS)[number]));
    const prevIdx = selIdx > 0 ? selIdx - 1 : 11;
    return { a: MONTHS[prevIdx], b: MONTHS[selIdx] };
  }, [monthlyCalcs, selectedMonth]);

  const [monthA, setMonthA] = useState<string>(defaultComparePair.a);
  const [monthB, setMonthB] = useState<string>(defaultComparePair.b);

  // Annual aggregates
  const annual = useMemo(() => {
    let totalNetSalary = 0;
    let totalEarnings = 0;
    let totalDeductions = 0;
    let totalOtIncentive = 0;
    let totalEarlyIncentive = 0;
    let totalBillIncentive = 0;
    let totalLeaveIncentive = 0;
    let totalPresentDays = 0;
    let totalLeaveDays = 0;
    let totalHalfDays = 0;
    let totalWorkedMinutes = 0;
    let totalOtMinutes = 0;
    let totalBankTransfer = 0;
    let totalCashInHand = 0;
    let activeMonthsCount = 0;

    let bestNetMonth: MonthSalaryCalculation | null = null;
    let highestOtMonth: MonthSalaryCalculation | null = null;

    for (const c of monthlyCalcs) {
      totalNetSalary += c.netSalary;
      totalEarnings += c.totalEarnings;
      totalDeductions += c.totalDeductions;
      totalOtIncentive += c.otIncentive;
      totalEarlyIncentive += c.earlyIncentive;
      totalBillIncentive += c.billIncentive;
      totalLeaveIncentive += c.leaveIncentive + (c.holidayWorkedSalary || 0);
      totalPresentDays += c.presentDays;
      totalLeaveDays += c.leaveDays;
      totalHalfDays += c.halfDaysCount;
      totalWorkedMinutes += c.totalWorkedMinutes;
      totalOtMinutes += c.totalOtMinutes;
      totalBankTransfer += c.bankTransferAmount;
      totalCashInHand += c.cashInHandAmount;

      if (c.loggedDaysCount > 0 || c.totalWorkedMinutes > 0) {
        activeMonthsCount++;
        if (!bestNetMonth || c.netSalary > bestNetMonth.netSalary) {
          bestNetMonth = c;
        }
        if (!highestOtMonth || c.totalOtMinutes > highestOtMonth.totalOtMinutes) {
          highestOtMonth = c;
        }
      }
    }

    const avgMonthlyNet =
      activeMonthsCount > 0 ? Number((totalNetSalary / activeMonthsCount).toFixed(0)) : 0;
    const totalIncentives = Number(
      (totalOtIncentive + totalEarlyIncentive + totalBillIncentive + totalLeaveIncentive).toFixed(2)
    );
    const maxNetVal = Math.max(
      1,
      ...monthlyCalcs.map((c) => Math.max(c.netSalary, c.totalEarnings))
    );

    return {
      totalNetSalary: Number(totalNetSalary.toFixed(2)),
      totalEarnings: Number(totalEarnings.toFixed(2)),
      totalDeductions: Number(totalDeductions.toFixed(2)),
      totalIncentives,
      totalOtIncentive: Number(totalOtIncentive.toFixed(2)),
      totalPresentDays,
      totalLeaveDays,
      totalHalfDays,
      totalWorkedMinutes,
      totalOtMinutes,
      totalBankTransfer: Number(totalBankTransfer.toFixed(2)),
      totalCashInHand: Number(totalCashInHand.toFixed(2)),
      activeMonthsCount,
      avgMonthlyNet,
      bestNetMonth,
      highestOtMonth,
      maxNetVal,
    };
  }, [monthlyCalcs]);

  const focusedMonthCalc =
    monthlyCalcs.find((c) => c.monthName === focusedBarMonth) || monthlyCalcs[0];

  const calcA = monthlyCalcs.find((c) => c.monthName === monthA) || monthlyCalcs[0];
  const calcB = monthlyCalcs.find((c) => c.monthName === monthB) || monthlyCalcs[1];

  const netDiff = Number((calcB.netSalary - calcA.netSalary).toFixed(2));
  const netDiffPct =
    calcA.netSalary > 0 ? Number(((netDiff / calcA.netSalary) * 100).toFixed(1)) : null;

  const comparisonRows = useMemo(
    () => [
      {
        label: 'Net Salary',
        valA: `₹${calcA.netSalary.toLocaleString()}`,
        valB: `₹${calcB.netSalary.toLocaleString()}`,
        diff: calcB.netSalary - calcA.netSalary,
        format: 'currency' as const,
        higherIsBetter: true,
        highlight: true,
      },
      {
        label: 'Total Earnings',
        valA: `₹${calcA.totalEarnings.toLocaleString()}`,
        valB: `₹${calcB.totalEarnings.toLocaleString()}`,
        diff: calcB.totalEarnings - calcA.totalEarnings,
        format: 'currency' as const,
        higherIsBetter: true,
      },
      {
        label: 'Earned Basic Salary',
        valA: `₹${calcA.earnedBasicSalary.toLocaleString()}`,
        valB: `₹${calcB.earnedBasicSalary.toLocaleString()}`,
        diff: calcB.earnedBasicSalary - calcA.earnedBasicSalary,
        format: 'currency' as const,
        higherIsBetter: true,
      },
      {
        label: 'OT Incentive',
        valA: `₹${calcA.otIncentive.toLocaleString()}`,
        valB: `₹${calcB.otIncentive.toLocaleString()}`,
        diff: calcB.otIncentive - calcA.otIncentive,
        format: 'currency' as const,
        higherIsBetter: true,
      },
      {
        label: 'Early Incentive',
        valA: `₹${calcA.earlyIncentive.toLocaleString()}`,
        valB: `₹${calcB.earlyIncentive.toLocaleString()}`,
        diff: calcB.earlyIncentive - calcA.earlyIncentive,
        format: 'currency' as const,
        higherIsBetter: true,
      },
      {
        label: 'Bill Incentive',
        valA: `₹${calcA.billIncentive.toLocaleString()}`,
        valB: `₹${calcB.billIncentive.toLocaleString()}`,
        diff: calcB.billIncentive - calcA.billIncentive,
        format: 'currency' as const,
        higherIsBetter: true,
      },
      {
        label: 'Leave Incentive',
        valA: `₹${calcA.leaveIncentive.toLocaleString()}`,
        valB: `₹${calcB.leaveIncentive.toLocaleString()}`,
        diff: calcB.leaveIncentive - calcA.leaveIncentive,
        format: 'currency' as const,
        higherIsBetter: true,
      },
      {
        label: 'Holiday Incentive',
        valA: `₹${(calcA.holidayWorkedSalary || 0).toLocaleString()}`,
        valB: `₹${(calcB.holidayWorkedSalary || 0).toLocaleString()}`,
        diff: (calcB.holidayWorkedSalary || 0) - (calcA.holidayWorkedSalary || 0),
        format: 'currency' as const,
        higherIsBetter: true,
      },
      {
        label: 'Total Deductions',
        valA: `₹${calcA.totalDeductions.toLocaleString()}`,
        valB: `₹${calcB.totalDeductions.toLocaleString()}`,
        diff: calcB.totalDeductions - calcA.totalDeductions,
        format: 'currency' as const,
        higherIsBetter: false,
      },
      {
        label: 'Present Days',
        valA: `${calcA.presentDays} d`,
        valB: `${calcB.presentDays} d`,
        diff: calcB.presentDays - calcA.presentDays,
        format: 'days' as const,
        higherIsBetter: true,
      },
      {
        label: 'Leave Days',
        valA: `${calcA.leaveDays} d`,
        valB: `${calcB.leaveDays} d`,
        diff: calcB.leaveDays - calcA.leaveDays,
        format: 'days' as const,
        higherIsBetter: false,
      },
      {
        label: 'Half Days',
        valA: `${calcA.halfDaysCount} d`,
        valB: `${calcB.halfDaysCount} d`,
        diff: calcB.halfDaysCount - calcA.halfDaysCount,
        format: 'days' as const,
        higherIsBetter: false,
      },
      {
        label: 'Total Worked Hours',
        valA: calcA.totalWorkedFormatted,
        valB: calcB.totalWorkedFormatted,
        diff: calcB.totalWorkedMinutes - calcA.totalWorkedMinutes,
        format: 'minutes' as const,
        higherIsBetter: true,
      },
      {
        label: 'Total OT Hours',
        valA: calcA.totalOtFormatted,
        valB: calcB.totalOtFormatted,
        diff: calcB.totalOtMinutes - calcA.totalOtMinutes,
        format: 'minutes' as const,
        higherIsBetter: true,
      },
      {
        label: 'Bank Transfer',
        valA: `₹${calcA.bankTransferAmount.toLocaleString()}`,
        valB: `₹${calcB.bankTransferAmount.toLocaleString()}`,
        diff: calcB.bankTransferAmount - calcA.bankTransferAmount,
        format: 'currency' as const,
        higherIsBetter: true,
      },
      {
        label: 'Cash in Hand',
        valA: `₹${calcA.cashInHandAmount.toLocaleString()}`,
        valB: `₹${calcB.cashInHandAmount.toLocaleString()}`,
        diff: calcB.cashInHandAmount - calcA.cashInHandAmount,
        format: 'currency' as const,
        higherIsBetter: true,
      },
    ],
    [calcA, calcB]
  );

  const formatDiffCell = (
    diff: number,
    format: 'currency' | 'days' | 'minutes'
  ): string => {
    const rounded = Number(diff.toFixed(2));
    if (rounded === 0) return '—';
    const sign = rounded > 0 ? '+' : '-';
    const abs = Math.abs(rounded);
    if (format === 'currency') return `${sign}₹${abs.toLocaleString()}`;
    if (format === 'days') return `${sign}${abs} d`;
    return `${sign}${formatTotalMinutes(abs)}`;
  };

  return (
    <div className="w-full flex flex-col gap-3">
      {/* HEADER BAR WITH SEGMENTED MODE SWITCHER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white border border-slate-200/85 rounded-2xl p-3.5">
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
              Yearly Summary &amp; Comparison
            </h2>
            <p className="text-xs text-slate-500 leading-snug break-words">
              {selectedYear} annual totals · {annual.activeMonthsCount} active month
              {annual.activeMonthsCount === 1 ? '' : 's'} logged
            </p>
          </div>
        </div>

        {/* INTERACTIVE SEGMENTED CONTROL */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/80 self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setActiveSubTab('yearly')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeSubTab === 'yearly'
                ? 'bg-white text-indigo-700 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Yearly Summary</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('compare')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeSubTab === 'compare'
                ? 'bg-white text-indigo-700 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>Month Comparison</span>
          </button>
        </div>
      </div>

      {/* ============================================================ */}
      {/* TAB 1: YEARLY SUMMARY                                        */}
      {/* ============================================================ */}
      {activeSubTab === 'yearly' && (
        <>
          {/* 4 EQUAL ANNUAL KPI CARDS */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 items-stretch">
            <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 border border-slate-800 text-white rounded-2xl p-3.5 flex flex-col justify-between gap-1.5 h-full">
              <span className="text-xs font-semibold text-emerald-400">
                {selectedYear} Net Salary
              </span>
              <div>
                <div className="font-mono font-black text-xl sm:text-2xl text-emerald-400 tabular-nums leading-tight">
                  ₹{annual.totalNetSalary.toLocaleString()}
                </div>
                <span className="text-[11px] text-slate-300">
                  Avg ₹{annual.avgMonthlyNet.toLocaleString()} / active mo
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200/85 rounded-2xl p-3.5 flex flex-col justify-between gap-1.5 h-full">
              <span className="text-xs font-semibold text-slate-500">Gross Earnings</span>
              <div>
                <div className="font-mono font-extrabold text-xl sm:text-2xl text-slate-900 tabular-nums leading-tight">
                  ₹{annual.totalEarnings.toLocaleString()}
                </div>
                <span className="text-[11px] text-slate-400">
                  Bank ₹{annual.totalBankTransfer.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200/85 rounded-2xl p-3.5 flex flex-col justify-between gap-1.5 h-full">
              <span className="text-xs font-semibold text-slate-500">OT &amp; Incentives</span>
              <div>
                <div className="font-mono font-extrabold text-xl sm:text-2xl text-indigo-700 tabular-nums leading-tight">
                  ₹{annual.totalIncentives.toLocaleString()}
                </div>
                <span className="text-[11px] text-slate-400">
                  OT pay ₹{annual.totalOtIncentive.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200/85 rounded-2xl p-3.5 flex flex-col justify-between gap-1.5 h-full">
              <span className="text-xs font-semibold text-slate-500">Total Deductions</span>
              <div>
                <div className="font-mono font-extrabold text-xl sm:text-2xl text-rose-700 tabular-nums leading-tight">
                  ₹{annual.totalDeductions.toLocaleString()}
                </div>
                <span className="text-[11px] text-slate-400">
                  PF, ESI, Advance &amp; Leaves
                </span>
              </div>
            </div>
          </section>

          {/* ANNUAL ATTENDANCE SUMMARY STRIP */}
          <section className="bg-white border border-slate-200/85 rounded-2xl p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
            <div className="pt-1 sm:pt-0 sm:px-2 first:pt-0 first:sm:pl-0">
              <span className="text-xs text-slate-500 block">Total Present Days</span>
              <span className="font-mono font-extrabold text-base sm:text-lg text-emerald-700 tabular-nums">
                {annual.totalPresentDays} d
              </span>
            </div>
            <div className="pt-2 sm:pt-0 sm:px-3">
              <span className="text-xs text-slate-500 block">Total Worked Hours</span>
              <span className="font-mono font-extrabold text-base sm:text-lg text-slate-900 tabular-nums">
                {formatTotalMinutes(annual.totalWorkedMinutes)}
              </span>
            </div>
            <div className="pt-2 sm:pt-0 sm:px-3">
              <span className="text-xs text-slate-500 block">Total OT Hours</span>
              <span className="font-mono font-extrabold text-base sm:text-lg text-indigo-700 tabular-nums">
                {formatTotalMinutes(annual.totalOtMinutes)}
              </span>
            </div>
            <div className="pt-2 sm:pt-0 sm:px-3">
              <span className="text-xs text-slate-500 block">Leaves / Half Days</span>
              <span className="font-mono font-extrabold text-base sm:text-lg text-rose-700 tabular-nums">
                {annual.totalLeaveDays} L / {annual.totalHalfDays} H
              </span>
            </div>
          </section>

          {/* 12-MONTH BAR CHART (PURE SVG, ZERO INLINE STYLES) */}
          <section className="bg-white border border-slate-200/85 rounded-2xl p-3.5 flex flex-col gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900">
                  12-Month Net Salary Trend
                </h3>
                <p className="text-xs text-slate-500">
                  Click any month bar to inspect its earnings &amp; attendance
                </p>
              </div>
              {focusedMonthCalc && (
                <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-700">
                  <span className="font-sans font-bold text-indigo-700">
                    {formatMonthTitle(focusedMonthCalc.monthName)}
                  </span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span>Net ₹{focusedMonthCalc.netSalary.toLocaleString()}</span>
                  <span className="text-slate-300" aria-hidden="true">·</span>
                  <span>{focusedMonthCalc.presentDays}d</span>
                </div>
              )}
            </div>

            {annual.activeMonthsCount === 0 ? (
              <div className="py-8 text-center">
                <p className="text-xs text-slate-500">
                  No attendance logged yet for {selectedYear}. Log your daily work sessions to see monthly salary trends.
                </p>
                <button
                  type="button"
                  onClick={() => onSelectMonthAndOpen(selectedMonth, 'attendance')}
                  className="mt-3 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  Log Attendance Now
                </button>
              </div>
            ) : (
              <div className="w-full overflow-x-auto">
                <svg
                  viewBox="0 0 720 200"
                  className="w-full min-w-[520px] h-48 block"
                  role="img"
                  aria-label="12-month net salary bar chart"
                >
                  {/* Horizontal baseline & guide lines */}
                  <line x1="16" y1="30" x2="704" y2="30" className="stroke-slate-100" strokeWidth="1" />
                  <line x1="16" y1="90" x2="704" y2="90" className="stroke-slate-100" strokeWidth="1" />
                  <line x1="16" y1="150" x2="704" y2="150" className="stroke-slate-200" strokeWidth="1" />

                  {monthlyCalcs.map((c, idx) => {
                    const colW = 56;
                    const xCenter = 44 + idx * colW;
                    const barW = 28;
                    const barX = xCenter - barW / 2;
                    const maxBarH = 112;
                    const ratio = c.netSalary > 0 ? Math.max(0.06, c.netSalary / annual.maxNetVal) : 0;
                    const barH = Math.round(ratio * maxBarH);
                    const barY = 150 - barH;
                    const isFocused = c.monthName === focusedBarMonth;
                    const hasData = c.netSalary > 0 || c.loggedDaysCount > 0;

                    return (
                      <g
                        key={c.monthName}
                        onClick={() => setFocusedBarMonth(c.monthName)}
                        className="cursor-pointer"
                      >
                        {/* Invisible larger click target */}
                        <rect x={xCenter - 26} y="16" width="52" height="176" fill="transparent" />

                        {/* Bar */}
                        {barH > 0 ? (
                          <rect
                            x={barX}
                            y={barY}
                            width={barW}
                            height={barH}
                            rx="6"
                            className={
                              isFocused
                                ? 'fill-indigo-600'
                                : 'fill-indigo-300 hover:fill-indigo-500 transition-colors'
                            }
                          />
                        ) : (
                          <rect
                            x={barX}
                            y="146"
                            width={barW}
                            height="4"
                            rx="2"
                            className="fill-slate-200"
                          />
                        )}

                        {/* Compact value above bar */}
                        {c.netSalary > 0 && (
                          <text
                            x={xCenter}
                            y={Math.max(18, barY - 6)}
                            textAnchor="middle"
                            className={`text-[10px] font-mono ${
                              isFocused ? 'fill-indigo-700 font-bold' : 'fill-slate-500'
                            }`}
                          >
                            {formatCurrencyCompact(c.netSalary)}
                          </text>
                        )}

                        {/* Month label */}
                        <text
                          x={xCenter}
                          y="172"
                          textAnchor="middle"
                          className={`text-[11px] font-sans ${
                            isFocused
                              ? 'fill-indigo-700 font-bold'
                              : hasData
                              ? 'fill-slate-700 font-semibold'
                              : 'fill-slate-400'
                          }`}
                        >
                          {formatMonthShort(c.monthName)}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}

            {/* QUIET HIGHLIGHTS FOOTER */}
            {annual.bestNetMonth && (
              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <div className="flex items-center flex-wrap gap-x-2 gap-y-1">
                  <span>
                    Highest Net:{' '}
                    <strong className="text-slate-900">
                      {formatMonthTitle(annual.bestNetMonth.monthName)} (₹
                      {annual.bestNetMonth.netSalary.toLocaleString()})
                    </strong>
                  </span>
                  {annual.highestOtMonth && annual.highestOtMonth.totalOtMinutes > 0 && (
                    <>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span>
                        Top OT:{' '}
                        <strong className="text-indigo-700">
                          {formatMonthTitle(annual.highestOtMonth.monthName)} (
                          {annual.highestOtMonth.totalOtFormatted})
                        </strong>
                      </span>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onSelectMonthAndOpen(focusedBarMonth, 'salary')}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer whitespace-nowrap"
                >
                  Open {formatMonthShort(focusedBarMonth)} Salary →
                </button>
              </div>
            )}
          </section>

          {/* 12-MONTH BREAKDOWN TABLE */}
          <section className="bg-white border border-slate-200/85 rounded-2xl overflow-hidden">
            <div className="px-3.5 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-indigo-600" />
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Month-by-Month Ledger
                </h3>
              </div>
              <span className="text-xs text-slate-400">Tap any row to open</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold text-slate-500">
                    <th className="py-2.5 px-3.5">Month</th>
                    <th className="py-2.5 px-2.5 text-right">Present</th>
                    <th className="py-2.5 px-2.5 text-right">Leave</th>
                    <th className="py-2.5 px-2.5 text-right">Worked</th>
                    <th className="py-2.5 px-2.5 text-right">OT</th>
                    <th className="py-2.5 px-2.5 text-right">Earnings</th>
                    <th className="py-2.5 px-2.5 text-right">Deductions</th>
                    <th className="py-2.5 px-3.5 text-right">Net Pay</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {monthlyCalcs.map((c) => {
                    const isActiveRow = c.loggedDaysCount > 0 || c.totalWorkedMinutes > 0;
                    const isSelected = c.monthName === selectedMonth;
                    return (
                      <tr
                        key={c.monthName}
                        onClick={() => onSelectMonthAndOpen(c.monthName, 'salary')}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-indigo-50/50 hover:bg-indigo-50'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-2.5 px-3.5 font-semibold text-slate-900 whitespace-nowrap">
                          {formatMonthTitle(c.monthName)}
                          {isSelected && (
                            <span className="ml-1.5 text-[10px] font-normal text-indigo-600">
                              (Current)
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {isActiveRow ? `${c.presentDays}d` : '—'}
                        </td>
                        <td
                          className={`py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap ${
                            c.leaveDays > 0 ? 'text-rose-700 font-semibold' : 'text-slate-500'
                          }`}
                        >
                          {isActiveRow ? `${c.leaveDays}d` : '—'}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {c.totalWorkedMinutes > 0 ? c.totalWorkedFormatted : '—'}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-indigo-700 whitespace-nowrap">
                          {c.totalOtMinutes > 0 ? c.totalOtFormatted : '—'}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                          {c.totalEarnings > 0 ? `₹${c.totalEarnings.toLocaleString()}` : '—'}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-rose-700 whitespace-nowrap">
                          {c.totalDeductions > 0 ? `₹${c.totalDeductions.toLocaleString()}` : '—'}
                        </td>
                        <td
                          className={`py-2.5 px-3.5 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                            c.netSalary > 0 ? 'text-emerald-700' : 'text-slate-400'
                          }`}
                        >
                          {c.netSalary > 0 ? `₹${c.netSalary.toLocaleString()}` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-xs">
                    <td className="py-2.5 px-3.5 text-slate-900">Annual Total</td>
                    <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                      {annual.totalPresentDays}d
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-rose-700 whitespace-nowrap">
                      {annual.totalLeaveDays}d
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                      {formatTotalMinutes(annual.totalWorkedMinutes)}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-indigo-700 whitespace-nowrap">
                      {formatTotalMinutes(annual.totalOtMinutes)}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                      ₹{annual.totalEarnings.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-rose-700 whitespace-nowrap">
                      ₹{annual.totalDeductions.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3.5 text-right font-mono font-extrabold tabular-nums text-emerald-700 whitespace-nowrap">
                      ₹{annual.totalNetSalary.toLocaleString()}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        </>
      )}

      {/* ============================================================ */}
      {/* TAB 2: MONTH-TO-MONTH COMPARISON                             */}
      {/* ============================================================ */}
      {activeSubTab === 'compare' && (
        <>
          {/* MONTH A VS MONTH B PICKER BAR */}
          <section className="bg-white border border-slate-200/85 rounded-2xl p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="flex-1 flex flex-col gap-1">
              <label
                htmlFor="compare-month-a"
                className="text-[11px] font-semibold text-slate-500"
              >
                Base Month (Month A)
              </label>
              <select
                id="compare-month-a"
                value={monthA}
                onChange={(e) => setMonthA(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 hover:bg-white border border-slate-200 focus:border-indigo-500 rounded-xl text-xs font-bold text-slate-900 outline-none cursor-pointer"
              >
                {MONTHS.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthTitle(m)} {selectedYear}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                setMonthA(monthB);
                setMonthB(monthA);
              }}
              className="self-center sm:mt-5 w-9 h-9 rounded-xl bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 border border-slate-200 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              title="Swap months"
              aria-label="Swap Month A and Month B"
            >
              <ArrowLeftRight className="w-4 h-4" />
            </button>

            <div className="flex-1 flex flex-col gap-1">
              <label
                htmlFor="compare-month-b"
                className="text-[11px] font-semibold text-slate-500"
              >
                Compare With (Month B)
              </label>
              <select
                id="compare-month-b"
                value={monthB}
                onChange={(e) => setMonthB(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 hover:bg-white border border-slate-200 focus:border-indigo-500 rounded-xl text-xs font-bold text-slate-900 outline-none cursor-pointer"
              >
                {MONTHS.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthTitle(m)} {selectedYear}
                  </option>
                ))}
              </select>
            </div>
          </section>

          {/* HERO DELTA BANNER */}
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-stretch">
            <div className="bg-white border border-slate-200/85 rounded-2xl p-3.5 flex flex-col justify-between gap-1.5 h-full">
              <span className="text-xs font-semibold text-slate-500">
                {formatMonthTitle(monthA)} Net Pay
              </span>
              <div className="font-mono font-extrabold text-xl sm:text-2xl text-slate-900 tabular-nums">
                ₹{calcA.netSalary.toLocaleString()}
              </div>
              <span className="text-[11px] text-slate-400">
                {calcA.presentDays}d present · {calcA.totalOtFormatted} OT
              </span>
            </div>

            <div className="bg-white border border-slate-200/85 rounded-2xl p-3.5 flex flex-col justify-between gap-1.5 h-full">
              <span className="text-xs font-semibold text-slate-500">
                {formatMonthTitle(monthB)} Net Pay
              </span>
              <div className="font-mono font-extrabold text-xl sm:text-2xl text-indigo-700 tabular-nums">
                ₹{calcB.netSalary.toLocaleString()}
              </div>
              <span className="text-[11px] text-slate-400">
                {calcB.presentDays}d present · {calcB.totalOtFormatted} OT
              </span>
            </div>

            <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 border border-slate-800 text-white rounded-2xl p-3.5 flex flex-col justify-between gap-1.5 h-full">
              <span className="text-xs font-semibold text-slate-300">
                Net Change ({formatMonthShort(monthB)} vs {formatMonthShort(monthA)})
              </span>
              <div
                className={`font-mono font-black text-xl sm:text-2xl tabular-nums inline-flex items-center gap-1.5 ${
                  netDiff > 0
                    ? 'text-emerald-400'
                    : netDiff < 0
                    ? 'text-rose-400'
                    : 'text-slate-300'
                }`}
              >
                {netDiff > 0 && <TrendingUp className="w-5 h-5 shrink-0" />}
                {netDiff < 0 && <TrendingDown className="w-5 h-5 shrink-0" />}
                <span>
                  {netDiff > 0
                    ? `+₹${netDiff.toLocaleString()}`
                    : netDiff < 0
                    ? `-₹${Math.abs(netDiff).toLocaleString()}`
                    : '₹0'}
                </span>
              </div>
              <span className="text-[11px] text-slate-300">
                {netDiffPct !== null
                  ? `${netDiff > 0 ? '+' : ''}${netDiffPct}% change from ${formatMonthShort(monthA)}`
                  : netDiff === 0
                  ? 'Same net pay in both months'
                  : `${formatMonthShort(monthA)} has no logged salary yet`}
              </span>
            </div>
          </section>

          {/* SIDE-BY-SIDE METRICS TABLE */}
          <section className="bg-white border border-slate-200/85 rounded-2xl overflow-hidden">
            <div className="px-3.5 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Detailed Comparison: {formatMonthTitle(monthA)} vs {formatMonthTitle(monthB)}
              </h3>
              <span className="text-xs text-slate-400">
                Difference = {formatMonthShort(monthB)} − {formatMonthShort(monthA)}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold text-slate-500">
                    <th className="py-2.5 px-3.5">Metric</th>
                    <th className="py-2.5 px-3 text-right">{formatMonthShort(monthA)}</th>
                    <th className="py-2.5 px-3 text-right">{formatMonthShort(monthB)}</th>
                    <th className="py-2.5 px-3.5 text-right">Difference</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {comparisonRows.map((row) => {
                    const isPositive = row.diff > 0;
                    const isNegative = row.diff < 0;
                    const isGood = row.higherIsBetter ? isPositive : isNegative;
                    const isBad = row.higherIsBetter ? isNegative : isPositive;

                    return (
                      <tr
                        key={row.label}
                        className={row.highlight ? 'bg-indigo-50/40 font-bold' : 'hover:bg-slate-50/80'}
                      >
                        <td className="py-2.5 px-3.5 font-semibold text-slate-800 whitespace-nowrap">
                          {row.label}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {row.valA}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 font-semibold whitespace-nowrap">
                          {row.valB}
                        </td>
                        <td
                          className={`py-2.5 px-3.5 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                            isGood
                              ? 'text-emerald-700'
                              : isBad
                              ? 'text-rose-700'
                              : 'text-slate-400'
                          }`}
                        >
                          {formatDiffCell(row.diff, row.format)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
