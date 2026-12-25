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
    <div className="w-full sb-card rounded-2xl overflow-hidden">
      <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        {/* METRICS ROW */}
        <div className="grid grid-cols-2 divide-x divide-slate-200/80 sm:flex sm:items-center sm:gap-10 flex-1">
          <div className="pr-4 sm:pr-10 space-y-1">
            <span className="text-[11px] font-semibold text-slate-500 block">
              Total Working Time
            </span>
            <div className="font-extrabold text-xl sm:text-2xl lg:text-[28px] tracking-tight text-[#090D16] tabular-nums leading-none">
              {totalFormatted}
            </div>
          </div>

          <div className="pl-4 sm:pl-10 space-y-1">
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
              className={`font-extrabold text-xl sm:text-2xl lg:text-[28px] tracking-tight tabular-nums leading-none ${
                otFormatted.startsWith('-')
                  ? 'text-rose-600'
                  : otFormatted.startsWith('+')
                  ? 'text-emerald-600'
                  : 'text-slate-500'
              }`}
            >
              {otFormatted}
            </div>
          </div>
        </div>

        {/* SAVE DAY PRIMARY CTA */}
        <button
          type="button"
          onClick={onSave}
          className="w-full sm:w-auto px-6 py-3 sb-btn-primary rounded-xl text-xs font-bold tracking-wide flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Save className="w-4 h-4" />
          <span>Save Day</span>
        </button>
      </div>

      {/* EARLY INCENTIVE HAIRLINE FOOTER STRIP */}
      <div className="px-4 sm:px-5 py-3 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {earlyIncentive && earlyIncentive.hasEntries && earlyIncentive.amount > 0 ? (
            <TrendingUp className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : earlyIncentive && earlyIncentive.hasEntries && earlyIncentive.amount < 0 ? (
            <TrendingDown className="w-4 h-4 text-rose-600 shrink-0" />
          ) : (
            <Award className="w-4 h-4 text-slate-400 shrink-0" />
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-bold text-[#090D16]">
                Early Incentive
              </span>
              {earlyIncentive && earlyIncentive.hasEntries && earlyIncentive.amount !== 0 && (
                <>
                  <span className="text-slate-300 text-xs" aria-hidden="true">·</span>
                  <span
                    className={`text-[11px] font-semibold ${
                      earlyIncentive.amount > 0 ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {earlyIncentive.amount > 0 ? 'Bonus applied' : 'Deduction applied'}
                  </span>
                </>
              )}
            </div>
            <p className="text-[11px] text-slate-500 leading-snug break-words">
              {earlyIncentive ? earlyIncentive.reason : 'Enter shift start & end times'}
            </p>
          </div>
        </div>

        <span
          className={`font-extrabold text-lg sm:text-xl tabular-nums shrink-0 pl-2 ${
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
  );
};
