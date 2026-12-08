import React, { useEffect, useRef, useState } from 'react';
import { Clock, RotateCcw } from 'lucide-react';
import { Period, TimeEntry } from '../types';
import { calculateDuration, convert12To24, convert24To12 } from '../utils/timeCalculator';

interface TimeSectionProps {
  sectionIndex: number;
  entry: TimeEntry;
  onChange: (updated: TimeEntry) => void;
  onClearSection: () => void;
  title?: string;
  subtitle?: string;
  timeFormat?: '12h' | '24h';
}

const DEFAULT_METADATA = [
  { title: 'Morning', subtitle: 'Session 1' },
  { title: 'Afternoon', subtitle: 'Session 2' },
  { title: 'Evening', subtitle: 'Session 3' },
  { title: 'Overtime', subtitle: 'Night' },
];

export const TimeSection: React.FC<TimeSectionProps> = ({
  sectionIndex,
  entry,
  onChange,
  onClearSection,
  title,
  subtitle,
}) => {
  const startTimeInputRef = useRef<HTMLInputElement>(null);
  const startPeriodBtnRef = useRef<HTMLButtonElement>(null);
  const endTimeInputRef = useRef<HTMLInputElement>(null);
  const endPeriodBtnRef = useRef<HTMLButtonElement>(null);

  const duration = calculateDuration(entry);
  const meta = DEFAULT_METADATA[sectionIndex] || {
    title: `Session 0${sectionIndex + 1}`,
    subtitle: `Session ${sectionIndex + 1}`,
  };

  const displayTitle = title || meta.title;
  const displaySubtitle = subtitle || meta.subtitle;

  const [startInput, setStartInput] = useState(() => entry.startTime || '');
  const [endInput, setEndInput] = useState(() => entry.endTime || '');
  const isStartFocusedRef = useRef<boolean>(false);
  const isEndFocusedRef = useRef<boolean>(false);

  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(max-width: 767px), (pointer: coarse)').matches
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 767px), (pointer: coarse)');
    const handleMediaChange = () => setIsMobile(mq.matches);
    handleMediaChange();
    mq.addEventListener('change', handleMediaChange);
    return () => mq.removeEventListener('change', handleMediaChange);
  }, []);

  // Keep local inputs in sync when entry changes externally (not while actively typing)
  useEffect(() => {
    if (!isStartFocusedRef.current) {
      setStartInput(entry.startTime || '');
    }
  }, [entry.startTime]);

  useEffect(() => {
    if (!isEndFocusedRef.current) {
      setEndInput(entry.endTime || '');
    }
  }, [entry.endTime]);

  // Mobile-only live auto-formatter: typing "812" -> "8:12", "1030" -> "10:30", "0812" -> "08:12"
  const formatMobileTimeInput = (val: string, prev: string): string => {
    const normalized = val.replace(/\./g, ':');
    const isDeleting = val.length < prev.length;

    if (isDeleting && normalized.endsWith(':')) {
      return normalized.slice(0, -1).replace(/\D/g, '');
    }

    if (!isDeleting && /^\d{1,2}:$/.test(normalized)) {
      return normalized;
    }

    let digits = normalized.replace(/\D/g, '');
    if (!digits) return '';

    if (digits[0] === '0') {
      digits = digits.slice(0, 4);
    } else if (digits[0] === '1') {
      if (digits.length >= 2) {
        const twoDigitHour = parseInt(digits.slice(0, 2), 10);
        digits = twoDigitHour <= 12 ? digits.slice(0, 4) : digits.slice(0, 3);
      }
    } else {
      digits = digits.slice(0, 3);
    }

    if (digits.length === 1) {
      return digits;
    }

    if (digits.length === 2) {
      if (/^\d:\d$/.test(normalized)) {
        return `${digits[0]}:${digits[1]}`;
      }
      const num = parseInt(digits, 10);
      if (digits[0] === '0' || (num >= 10 && num <= 12)) {
        return digits;
      }
      return `${digits[0]}:${digits[1]}`;
    }

    if (digits.length === 3) {
      if (digits[0] === '0') {
        return `${digits.slice(0, 2)}:${digits[2]}`;
      }
      return `${digits[0]}:${digits.slice(1)}`;
    }

    return `${digits.slice(0, 2)}:${digits.slice(2, 4)}`;
  };

  // Clean and auto format time string on blur
  const cleanAndFormatTime = (raw: string) => {
    let clean = raw.replace(/\./g, ':').replace(/[^\d:]/g, '').trim();
    if (!clean) return '';
    const maxH = 12;
    const minH = 1;

    if (!clean.includes(':')) {
      if (clean.length === 1 || clean.length === 2) {
        let h = parseInt(clean, 10);
        if (h > maxH) h = maxH;
        if (h < minH) h = minH;
        clean = `${h.toString().padStart(2, '0')}:00`;
      } else if (clean.length === 3) {
        let h = parseInt(clean.substring(0, 1), 10);
        let m = parseInt(clean.substring(1), 10);
        if (h > maxH) h = maxH;
        if (h < minH) h = minH;
        if (m > 59) m = 59;
        clean = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
      } else if (clean.length >= 4) {
        let h = parseInt(clean.substring(0, 2), 10);
        let m = parseInt(clean.substring(2, 4), 10);
        if (h > maxH) h = maxH;
        if (h < minH) h = minH;
        if (m > 59) m = 59;
        clean = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
      }
    } else {
      const parts = clean.split(':');
      let h = parseInt(parts[0] || '0', 10);
      let m = parseInt(parts[1] || '0', 10);
      if (isNaN(h)) h = minH;
      if (isNaN(m)) m = 0;
      if (h > maxH) h = maxH;
      if (h < minH) h = minH;
      if (m > 59) m = 59;
      clean = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
    }

    return clean;
  };

  const commitIfCompleteTime = (formattedVal: string, field: 'startTime' | 'endTime') => {
    const trimmed = formattedVal.trim();
    if (!trimmed) {
      onChange({ ...entry, [field]: '' });
      return;
    }
    const match = trimmed.match(/^(\d{1,2}):(\d{2})$/);
    if (match) {
      const h = parseInt(match[1], 10);
      const m = parseInt(match[2], 10);
      if (h >= 1 && h <= 12 && m >= 0 && m <= 59) {
        const padded = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
        onChange({ ...entry, [field]: padded });
      }
    }
  };

  const handleStartTimeChange = (val: string) => {
    const nextVal = isMobile ? formatMobileTimeInput(val, startInput) : val;
    setStartInput(nextVal);
    commitIfCompleteTime(nextVal, 'startTime');
  };

  const handleStartBlur = () => {
    isStartFocusedRef.current = false;
    const formatted = cleanAndFormatTime(startInput);
    setStartInput(formatted);
    if (!formatted) {
      onChange({ ...entry, startTime: '' });
      return;
    }
    onChange({ ...entry, startTime: formatted });
  };

  const handleEndTimeChange = (val: string) => {
    const nextVal = isMobile ? formatMobileTimeInput(val, endInput) : val;
    setEndInput(nextVal);
    commitIfCompleteTime(nextVal, 'endTime');
  };

  const handleEndBlur = () => {
    isEndFocusedRef.current = false;
    const formatted = cleanAndFormatTime(endInput);
    setEndInput(formatted);
    if (!formatted) {
      onChange({ ...entry, endTime: '' });
      return;
    }
    onChange({ ...entry, endTime: formatted });
  };

  const handleStartPeriodToggle = () => {
    const nextPeriod: Period = entry.startPeriod === 'AM' ? 'PM' : 'AM';
    onChange({ ...entry, startPeriod: nextPeriod });
  };

  const handleEndPeriodToggle = () => {
    const nextPeriod: Period = entry.endPeriod === 'AM' ? 'PM' : 'AM';
    onChange({ ...entry, endPeriod: nextPeriod });
  };

  const handleClear = () => {
    setStartInput('');
    setEndInput('');
    onClearSection();
  };

  const hasData = !!(entry.startTime || entry.endTime || startInput || endInput);

  const badgeTones = [
    'bg-amber-50 text-amber-700 border-amber-200/80',
    'bg-sky-50 text-sky-700 border-sky-200/80',
    'bg-indigo-50 text-indigo-700 border-indigo-200/80',
    'bg-violet-50 text-violet-700 border-violet-200/80',
  ];
  const badgeTone = badgeTones[sectionIndex] || 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <div className="h-full bg-white border border-slate-200/85 rounded-2xl p-3.5 shadow-2xs flex flex-col justify-between transition-all duration-150 hover:border-indigo-200/90 hover:shadow-xs">
      <div>
        {/* COMPACT CARD HEADER */}
        <div className="flex items-center justify-between gap-1 pb-2.5 mb-2.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className={`w-6 h-6 rounded-lg border font-mono text-[10px] font-bold flex items-center justify-center ${badgeTone}`}>
              0{sectionIndex + 1}
            </span>
            <div>
              <h2 className="text-xs sm:text-sm font-bold text-slate-900 leading-none">
                {displayTitle}
              </h2>
              <span className="text-[10px] text-slate-400 font-medium">{displaySubtitle}</span>
            </div>
          </div>

          {hasData && (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold text-slate-500 hover:text-rose-700 bg-slate-100 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
              title="Clear this session"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              <span>Clear</span>
            </button>
          )}
        </div>

        {/* INPUTS CONTAINER - SINGLE LINE FOR START & END TIME */}
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
            {/* START TIME */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[10px] font-semibold text-slate-500 break-words leading-snug">
                  Start Time
                </label>
              </div>
              <div className="flex items-center gap-1">
                <div className="relative flex-1 min-w-0 flex items-center">
                  <div
                    className="absolute left-2 w-3.5 h-3.5 flex items-center justify-center text-slate-400 pointer-events-none z-10"
                    aria-hidden="true"
                  >
                    <Clock className="w-3 h-3" />
                  </div>
                  <input
                    ref={startTimeInputRef}
                    type="text"
                    inputMode={isMobile ? 'numeric' : undefined}
                    autoComplete="off"
                    placeholder="09:00"
                    value={startInput}
                    onFocus={() => {
                      isStartFocusedRef.current = true;
                    }}
                    onChange={(e) => handleStartTimeChange(e.target.value)}
                    onBlur={handleStartBlur}
                    onKeyDown={(e) => {
                      if (e.key === 'Tab' && !e.shiftKey) {
                        e.preventDefault();
                        startPeriodBtnRef.current?.focus();
                      }
                    }}
                    className="h-9 w-full bg-slate-50/90 border border-slate-200/90 hover:border-slate-300 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none rounded-xl pl-6 pr-1 text-center font-mono text-xs sm:text-sm font-semibold text-slate-900 placeholder:text-slate-400 tabular-nums transition-all"
                    aria-label={`${displayTitle} Start Time`}
                  />
                </div>

                <button
                  ref={startPeriodBtnRef}
                  type="button"
                  tabIndex={0}
                  onClick={handleStartPeriodToggle}
                  onKeyDown={(e) => {
                    if (e.key === 'Tab' && !e.shiftKey) {
                      e.preventDefault();
                      endTimeInputRef.current?.focus();
                    } else if (e.key === 'Tab' && e.shiftKey) {
                      e.preventDefault();
                      startTimeInputRef.current?.focus();
                    } else if (e.key === ' ' || e.key === 'Enter' || e.key === 'a' || e.key === 'A' || e.key === 'p' || e.key === 'P') {
                      e.preventDefault();
                      handleStartPeriodToggle();
                    }
                  }}
                  className="h-9 w-10 sm:w-11 rounded-xl font-mono font-bold text-xs tracking-wider uppercase transition-all bg-slate-900 hover:bg-indigo-600 text-white shadow-2xs cursor-pointer flex items-center justify-center shrink-0 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1"
                  title="Click or press Space / Enter / A / P to toggle AM / PM"
                  aria-label={`${displayTitle} Start Period: ${entry.startPeriod}`}
                >
                  {entry.startPeriod}
                </button>
              </div>
            </div>

            {/* END TIME */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[10px] font-semibold text-slate-500 break-words leading-snug">
                  End Time
                </label>
              </div>
              <div className="flex items-center gap-1">
                <div className="relative flex-1 min-w-0 flex items-center">
                  <div
                    className="absolute left-2 w-3.5 h-3.5 flex items-center justify-center text-slate-400 pointer-events-none z-10"
                    aria-hidden="true"
                  >
                    <Clock className="w-3 h-3" />
                  </div>
                  <input
                    ref={endTimeInputRef}
                    type="text"
                    inputMode={isMobile ? 'numeric' : undefined}
                    autoComplete="off"
                    placeholder="01:00"
                    value={endInput}
                    onFocus={() => {
                      isEndFocusedRef.current = true;
                    }}
                    onChange={(e) => handleEndTimeChange(e.target.value)}
                    onBlur={handleEndBlur}
                    onKeyDown={(e) => {
                      if (e.key === 'Tab' && !e.shiftKey) {
                        e.preventDefault();
                        endPeriodBtnRef.current?.focus();
                      } else if (e.key === 'Tab' && e.shiftKey) {
                        e.preventDefault();
                        startPeriodBtnRef.current?.focus();
                      }
                    }}
                    className="h-9 w-full bg-slate-50/90 border border-slate-200/90 hover:border-slate-300 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 focus:outline-none rounded-xl pl-6 pr-1 text-center font-mono text-xs sm:text-sm font-semibold text-slate-900 placeholder:text-slate-400 tabular-nums transition-all"
                    aria-label={`${displayTitle} End Time`}
                  />
                </div>

                <button
                  ref={endPeriodBtnRef}
                  type="button"
                  tabIndex={0}
                  onClick={handleEndPeriodToggle}
                  onKeyDown={(e) => {
                    if (e.key === 'Tab' && e.shiftKey) {
                      e.preventDefault();
                      endTimeInputRef.current?.focus();
                    } else if (e.key === ' ' || e.key === 'Enter' || e.key === 'a' || e.key === 'A' || e.key === 'p' || e.key === 'P') {
                      e.preventDefault();
                      handleEndPeriodToggle();
                    }
                  }}
                  className="h-9 w-10 sm:w-11 rounded-xl font-mono font-bold text-xs tracking-wider uppercase transition-all bg-slate-900 hover:bg-indigo-600 text-white shadow-2xs cursor-pointer flex items-center justify-center shrink-0 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1"
                  title="Click or press Space / Enter / A / P to toggle AM / PM"
                  aria-label={`${displayTitle} End Period: ${entry.endPeriod}`}
                >
                  {entry.endPeriod}
                </button>
              </div>
            </div>
          </div>

          {/* WORKED TIME - CLEAN HAIRLINE STRIP */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">
              Worked Duration
            </span>
            <span
              className={`font-mono font-bold text-sm sm:text-base tabular-nums tracking-tight ${
                duration.minutes > 0 ? 'text-slate-900' : 'text-slate-400'
              }`}
            >
              {duration.formatted}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
