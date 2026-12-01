import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Home,
  Menu,
  User,
  Wallet,
} from 'lucide-react';
import { getCurrentMonthName, MONTHS } from '../utils/storage';
import { MobileTab } from './MobileBottomNav';

interface HeaderProps {
  selectedMonth: string;
  selectedYear: number;
  onSelectMonth: (month: string, year?: number) => void;
  hasSavedData: boolean;
  activeTab?: MobileTab;
  subViewOrigin?: 'home' | 'profile';
  onChangeTab?: (tab: MobileTab) => void;
  onOpenMenu?: () => void;
}

const FULL_MONTH_LABELS: Record<string, string> = {
  JANUARY: 'January',
  FEBRUARY: 'February',
  MARCH: 'March',
  APRIL: 'April',
  MAY: 'May',
  JUNE: 'June',
  JULY: 'July',
  AUGUST: 'August',
  SEPTEMBER: 'September',
  OCTOBER: 'October',
  NOVEMBER: 'November',
  DECEMBER: 'December',
};

const YEAR_OPTIONS = Array.from({ length: 16 }, (_, i) => 2020 + i);

export const Header: React.FC<HeaderProps> = ({
  selectedMonth,
  selectedYear,
  onSelectMonth,
  hasSavedData,
  activeTab = 'home',
  subViewOrigin = 'home',
  onChangeTab,
  onOpenMenu,
}) => {
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState<number>(selectedYear);

  // Sync picker year whenever selectedYear changes externally
  useEffect(() => {
    setPickerYear(selectedYear);
  }, [selectedYear]);

  // Close picker on outside click or Escape key
  useEffect(() => {
    if (!isPickerOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('[data-month-year-picker]')) {
        setIsPickerOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsPickerOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isPickerOpen]);

  const showMonthSwitcher = activeTab === 'attendance';
  const monthShortTitle =
    selectedMonth.charAt(0).toUpperCase() + selectedMonth.slice(1, 3).toLowerCase();
  const yearTwoDigit = String(selectedYear).slice(-2);
  const currentMonthIdx = MONTHS.indexOf(selectedMonth as (typeof MONTHS)[number]);

  const handlePrevMonth = () => {
    if (currentMonthIdx > 0) {
      onSelectMonth(MONTHS[currentMonthIdx - 1], selectedYear);
    } else {
      onSelectMonth(MONTHS[MONTHS.length - 1], selectedYear - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonthIdx >= 0 && currentMonthIdx < MONTHS.length - 1) {
      onSelectMonth(MONTHS[currentMonthIdx + 1], selectedYear);
    } else {
      onSelectMonth(MONTHS[0], selectedYear + 1);
    }
  };

  const handlePickMonth = (monthUpper: string) => {
    onSelectMonth(monthUpper, pickerYear);
    setIsPickerOpen(false);
  };

  const handleJumpToCurrentMonth = () => {
    const realMonth = getCurrentMonthName();
    const realYear = new Date().getFullYear();
    setPickerYear(realYear);
    onSelectMonth(realMonth, realYear);
    setIsPickerOpen(false);
  };

  return (
    <header className="w-full pb-3 border-b border-slate-200/80">
      <div className="flex items-center justify-between gap-2.5 w-full">
        {/* LEFT: SalaryBro BRANDING */}
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/logo.png"
            alt="SalaryBro Logo"
            className="w-8 h-8 object-contain shrink-0 bg-transparent border-0 shadow-none outline-none"
          />
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 leading-none whitespace-nowrap">
              SalaryBro
            </h1>
            {hasSavedData && showMonthSwitcher && (
              <>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span className="text-xs font-semibold text-emerald-700 whitespace-nowrap">
                  Saved
                </span>
              </>
            )}
          </div>
        </div>

        {/* CENTER (DESKTOP xl+): PRIMARY NAVIGATION */}
        {onChangeTab && (
          <nav
            className="hidden xl:flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80 gap-1"
            aria-label="Primary Navigation"
          >
            {(() => {
              const isProfileSubView =
                subViewOrigin === 'profile' &&
                (activeTab === 'salary' ||
                  activeTab === 'loans' ||
                  activeTab === 'yearly' ||
                  activeTab === 'planner' ||
                  activeTab === 'expenses');
              return [
                { id: 'home' as MobileTab, label: 'Home', icon: Home, isActive: activeTab === 'home' },
                {
                  id: 'attendance' as MobileTab,
                  label: 'Attendance',
                  icon: Clock,
                  isActive: activeTab === 'attendance' || activeTab === 'monthLog',
                },
                {
                  id: 'salary' as MobileTab,
                  label: 'Salary',
                  icon: Wallet,
                  isActive:
                    !isProfileSubView &&
                    (activeTab === 'salary' ||
                      activeTab === 'loans' ||
                      activeTab === 'planner' ||
                      activeTab === 'expenses'),
                },
                {
                  id: 'yearly' as MobileTab,
                  label: 'Yearly',
                  icon: BarChart3,
                  isActive: !isProfileSubView && activeTab === 'yearly',
                },
                {
                  id: 'profile' as MobileTab,
                  label: 'Profile',
                  icon: User,
                  isActive: activeTab === 'profile' || isProfileSubView,
                },
              ];
            })().map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeTab(item.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    item.isActive
                      ? 'bg-white text-indigo-700 shadow-2xs ring-1 ring-slate-200/70'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        )}

        {/* RIGHT ZONE: Attendance Month Switcher + Menu Bar Icon */}
        <div className="flex items-center gap-1.5 shrink-0">
          {showMonthSwitcher && (
            <div className="relative flex items-center gap-1 shrink-0" data-month-year-picker="true">
              {/* LEFT PREV MONTH BUTTON */}
              <button
                type="button"
                onClick={handlePrevMonth}
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-slate-50 hover:bg-indigo-50 active:bg-indigo-100 border border-slate-200/90 hover:border-indigo-300 text-slate-700 hover:text-indigo-700 flex items-center justify-center transition-all cursor-pointer shadow-2xs"
                title="Previous Month"
                aria-label="Previous Month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {/* CENTER CLICKABLE MONTH + 2-DIGIT YEAR BUTTON (e.g. Nov 26) */}
              <button
                type="button"
                onClick={() => {
                  setPickerYear(selectedYear);
                  setIsPickerOpen((prev) => !prev);
                }}
                className={`h-7 sm:h-8 px-2 sm:px-2.5 rounded-xl border font-mono text-[11px] sm:text-xs font-extrabold tracking-tight flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap shadow-2xs ${
                  isPickerOpen
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-slate-50 hover:bg-indigo-50 text-slate-900 hover:text-indigo-700 border-slate-200/90 hover:border-indigo-300'
                }`}
                title="Select Full Month & Year"
                aria-expanded={isPickerOpen}
                aria-haspopup="dialog"
              >
              <span>
                {monthShortTitle} {yearTwoDigit}
              </span>
              <ChevronDown
                className={`w-3 h-3 transition-transform duration-150 ${
                  isPickerOpen ? 'rotate-180 text-indigo-100' : 'text-slate-400'
                }`}
              />
            </button>

              {/* RIGHT NEXT MONTH BUTTON */}
              <button
                type="button"
                onClick={handleNextMonth}
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-slate-50 hover:bg-indigo-50 active:bg-indigo-100 border border-slate-200/90 hover:border-indigo-300 text-slate-700 hover:text-indigo-700 flex items-center justify-center transition-all cursor-pointer shadow-2xs"
                title="Next Month"
                aria-label="Next Month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

            {/* FULL MONTH & FULL YEAR PICKER POPOVER */}
            {isPickerOpen && (
              <div
                className="absolute right-0 top-full mt-2 w-72 sm:w-80 bg-white border border-slate-200/90 rounded-2xl shadow-[0_14px_38px_-10px_rgba(15,23,42,0.22)] p-3.5 z-50 space-y-3"
                role="dialog"
                aria-label="Select Month and Year"
              >
                {/* FULL YEAR SELECTOR ROW */}
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                  <button
                    type="button"
                    onClick={() => setPickerYear((y) => Math.max(2020, y - 1))}
                    className="w-8 h-8 rounded-xl bg-slate-50 hover:bg-indigo-50 border border-slate-200/85 text-slate-600 hover:text-indigo-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    aria-label="Previous Year"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <div className="relative flex-1 flex items-center bg-slate-50 hover:bg-white border border-slate-200/90 focus-within:border-indigo-500 rounded-xl px-3 h-8">
                    <Calendar className="w-3.5 h-3.5 text-indigo-600 mr-2 shrink-0" />
                    <select
                      value={pickerYear}
                      onChange={(e) => setPickerYear(parseInt(e.target.value, 10))}
                      className="appearance-none bg-transparent w-full text-center pr-4 font-mono text-xs font-extrabold text-slate-900 focus:outline-none cursor-pointer"
                      aria-label="Select Full Year"
                    >
                      {YEAR_OPTIONS.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 pointer-events-none" />
                  </div>

                  <button
                    type="button"
                    onClick={() => setPickerYear((y) => Math.min(2035, y + 1))}
                    className="w-8 h-8 rounded-xl bg-slate-50 hover:bg-indigo-50 border border-slate-200/85 text-slate-600 hover:text-indigo-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    aria-label="Next Year"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* FULL MONTH GRID (12 FULL MONTH NAMES) */}
                <div className="grid grid-cols-3 gap-1.5">
                  {MONTHS.map((m) => {
                    const isSelected = m === selectedMonth && pickerYear === selectedYear;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => handlePickMonth(m)}
                        className={`py-2 px-1.5 rounded-xl text-[11px] font-semibold transition-all cursor-pointer break-words leading-snug ${
                          isSelected
                            ? 'bg-indigo-600 text-white font-bold shadow-xs'
                            : 'bg-slate-50/90 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 border border-slate-200/75 hover:border-indigo-200'
                        }`}
                      >
                        {FULL_MONTH_LABELS[m] || m}
                      </button>
                    );
                  })}
                </div>

                {/* FOOTER QUICK ACTIONS */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleJumpToCurrentMonth}
                    className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                  >
                    Current Month
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPickerOpen(false)}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold transition-colors cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
          )}

          {/* RIGHT-SIDE MENU BAR ICON */}
          {onOpenMenu && (
            <button
              type="button"
              onClick={onOpenMenu}
              className="w-9 h-9 rounded-xl bg-slate-50 hover:bg-indigo-50 active:bg-indigo-100 border border-slate-200/90 hover:border-indigo-300 text-slate-700 hover:text-indigo-700 flex items-center justify-center transition-all cursor-pointer shadow-2xs shrink-0"
              title="Open Menu & Daily Reminder"
              aria-label="Open Menu"
            >
              <Menu className="w-4.5 h-4.5" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
