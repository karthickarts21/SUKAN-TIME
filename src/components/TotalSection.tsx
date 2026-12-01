import React from 'react';
import { Award, Save, TrendingDown, TrendingUp } from 'lucide-react';
import { EarlyIncentiveResult } from '../utils/timeCalculator';

interface TotalSectionProps {
  totalFormatted: string;
  otFormatted: string;
  earlyIncentive?: EarlyIncentiveResult;
  onSave: () => void;
}

export const TotalSection: React.FC<TotalSectionProps> = ({
  totalFormatted,
  otFormatted,
  earlyIncentive,
  onSave,
}) => {

  return (
    <div className="w-full bg-white border border-slate-200/85 rounded-2xl p-3.5 shadow-2xs">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        {/* METRICS ROW: TOTAL WORKING TIME (LEFT) & OVERTIME (RIGHT) */}
        <div className="grid grid-cols-2 gap-4 sm:flex sm:items-center sm:gap-10 flex-1">
          {/* LEFT: TOTAL WORKING TIME */}
          <div className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-500 block">
              Total Working Time
            </span>
            <div className="font-mono font-extrabold text-xl sm:text-2xl lg:text-[28px] tracking-tight text-slate-900 tabular-nums leading-none">
              {totalFormatted}
            </div>
          </div>

          {/* RIGHT: OVERTIME (OT) - EXACT SAME FORMAT */}
          <div className="space-y-1 text-right sm:text-left">
            <span
              className={`text-[11px] font-semibold block ${
                otFormatted.startsWith('-')
                  ? 'text-rose-600'
                  : otFormatted.startsWith('+')
                  ? 'text-emerald-700'
                  : 'text-slate-500'
              }`}
            >
              Overtime (OT)
            </span>
            <div
              className={`font-mono font-extrabold text-xl sm:text-2xl lg:text-[28px] tracking-tight tabular-nums leading-none ${
                otFormatted.startsWith('-')
                  ? 'text-rose-600'
                  : otFormatted.startsWith('+')
                  ? 'text-emerald-600'
                  : 'text-slate-600'
              }`}
            >
              {otFormatted}
            </div>
          </div>
        </div>

        {/* SAVE DAY PRIMARY CTA */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onSave}
            className="w-full sm:w-auto px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-semibold rounded-xl text-xs tracking-wide transition-all shadow-sm shadow-indigo-600/20 flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-1"
          >
            <Save className="w-4 h-4" />
            <span>Save Day</span>
          </button>
        </div>
      </div>

      {/* EARLY INCENTIVE STRIP - DIRECTLY BELOW TOTAL WORKING TIME */}
      <div
        className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-3 transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
              earlyIncentive && earlyIncentive.hasEntries && earlyIncentive.amount > 0
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                : earlyIncentive && earlyIncentive.hasEntries && earlyIncentive.amount < 0
                ? 'bg-rose-50 text-rose-700 border border-rose-200/80'
                : 'bg-slate-100 text-slate-500 border border-slate-200/70'
            }`}
          >
            {earlyIncentive && earlyIncentive.hasEntries && earlyIncentive.amount > 0 ? (
              <TrendingUp className="w-4 h-4" />
            ) : earlyIncentive && earlyIncentive.hasEntries && earlyIncentive.amount < 0 ? (
              <TrendingDown className="w-4 h-4" />
            ) : (
              <Award className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs sm:text-sm font-bold text-slate-800">
                Early Incentive
              </span>
              {earlyIncentive && earlyIncentive.hasEntries && earlyIncentive.amount > 0 && (
                <>
                  <span className="text-slate-300 text-xs" aria-hidden="true">·</span>
                  <span className="text-[11px] font-semibold text-emerald-700">
                    +150 Added
                  </span>
                </>
              )}
              {earlyIncentive && earlyIncentive.hasEntries && earlyIncentive.amount < 0 && (
                <>
                  <span className="text-slate-300 text-xs" aria-hidden="true">·</span>
                  <span className="text-[11px] font-semibold text-rose-600">
                    {earlyIncentive.amount === -300 ? '-300 Deducted' : '-150 Deducted'}
                  </span>
                </>
              )}
            </div>
            <p className="text-[11px] text-slate-500 break-words leading-snug">
              {earlyIncentive ? earlyIncentive.reason : 'Enter shift start & end times'}
            </p>
          </div>
        </div>

        <div className="text-right shrink-0 pl-3">
          <span
            className={`font-mono font-extrabold text-xl sm:text-2xl tabular-nums ${
              earlyIncentive && earlyIncentive.hasEntries && earlyIncentive.amount > 0
                ? 'text-emerald-600'
                : earlyIncentive && earlyIncentive.hasEntries && earlyIncentive.amount < 0
                ? 'text-rose-600'
                : 'text-slate-400'
            }`}
          >
            {earlyIncentive && earlyIncentive.hasEntries
              ? earlyIncentive.formatted
              : '0'}
          </span>
        </div>
      </div>
    </div>
  );
};
