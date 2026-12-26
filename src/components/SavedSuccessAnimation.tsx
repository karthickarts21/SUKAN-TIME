import React, { useEffect } from 'react';
import { Check } from 'lucide-react';
import { ModalPortal } from './ModalPortal';

interface SavedSuccessAnimationProps {
  show: boolean;
  onDismiss: () => void;
  dayNumber?: number;
  totalFormatted?: string;
  otFormatted?: string;
  earlyIncentive?: number;
}

export const SavedSuccessAnimation: React.FC<SavedSuccessAnimationProps> = ({
  show,
  onDismiss,
  dayNumber,
  totalFormatted,
  otFormatted,
  earlyIncentive,
}) => {
  useEffect(() => {
    if (!show) return;
    const timer = setTimeout(() => {
      onDismiss();
    }, 1000);
    return () => clearTimeout(timer);
  }, [show, onDismiss]);

  if (!show) return null;

  return (
    <ModalPortal onClose={onDismiss} lockScroll={false}>
      <div
        className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/35 backdrop-blur-sm sb-backdrop-fade"
        onClick={onDismiss}
      >
        <div
          className="bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-slate-200/80 flex flex-col items-center text-center max-w-xs w-full sb-pop-in"
          onClick={(e) => e.stopPropagation()}
        >
        {/* ANIMATED LOGO WITH SUCCESS BADGE */}
        <div className="relative mb-3.5 flex items-center justify-center">
          <div className="w-16 h-16 rounded-2xl bg-slate-50 border border-emerald-200/80 shadow-sm p-2 flex items-center justify-center relative">
            <img
              src="/logo.png"
              alt="SalaryBro Logo"
              className="w-full h-full object-contain"
            />
            <div className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-md border-2 border-white">
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            </div>
          </div>
        </div>

        {/* SAVED TEXT */}
        <h3 className="font-display text-xl font-extrabold text-slate-900 tracking-tight">
          Saved!
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          {dayNumber ? `Day ${dayNumber} entries saved successfully` : 'Daily record saved'}
        </p>

        {/* METRICS PREVIEW */}
        {(totalFormatted || otFormatted || (earlyIncentive !== undefined && earlyIncentive !== 0)) && (
          <div className="mt-4 w-full bg-slate-50 border border-slate-200/80 rounded-2xl p-3 flex items-center justify-around">
            {totalFormatted && (
              <div>
                <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-400">
                  Total
                </span>
                <span className="font-mono font-bold text-xs text-slate-900 tabular-nums">
                  {totalFormatted}
                </span>
              </div>
            )}
            {totalFormatted && otFormatted && (
              <span className="text-slate-200 text-xs">|</span>
            )}
            {otFormatted && (
              <div>
                <span className="block text-[9px] font-bold uppercase tracking-wider text-emerald-700">
                  OT
                </span>
                <span className="font-mono font-bold text-xs text-emerald-700 tabular-nums">
                  {otFormatted}
                </span>
              </div>
            )}
            {earlyIncentive !== undefined && earlyIncentive !== 0 && (
              <>
                <span className="text-slate-200 text-xs">|</span>
                <div>
                  <span
                    className={`block text-[9px] font-bold uppercase tracking-wider ${
                      earlyIncentive > 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    Early Inc
                  </span>
                  <span
                    className={`font-mono font-bold text-xs tabular-nums ${
                      earlyIncentive > 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {earlyIncentive > 0 ? `+${earlyIncentive}` : `${earlyIncentive}`}
                  </span>
                </div>
              </>
            )}
          </div>
        )}
        </div>
      </div>
    </ModalPortal>
  );
};
