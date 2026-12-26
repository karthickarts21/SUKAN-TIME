import React from 'react';
import { MobileTab } from './MobileBottomNav';

interface HeaderProps {
  selectedMonth: string;
  selectedYear: number;
  onSelectMonth: (month: string, year?: number) => void;
  hasSavedData: boolean;
  activeTab?: MobileTab;
  subViewOrigin?: 'home' | 'profile';
  onChangeTab?: (tab: MobileTab) => void;
  isAdmin?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  selectedMonth,
  selectedYear,
  activeTab = 'home',
  subViewOrigin = 'home',
  onChangeTab,
  isAdmin = false,
}) => {
  const formattedMonth =
    selectedMonth.charAt(0).toUpperCase() + selectedMonth.slice(1).toLowerCase();

  const isProfileSubView =
    subViewOrigin === 'profile' &&
    (activeTab === 'salary' ||
      activeTab === 'loans' ||
      activeTab === 'yearly' ||
      activeTab === 'planner' ||
      activeTab === 'expenses');

  const navItems: { id: MobileTab; label: string; isActive: boolean }[] = [
    { id: 'home', label: 'Home', isActive: activeTab === 'home' },
    {
      id: 'attendance',
      label: 'Attendance',
      isActive: activeTab === 'attendance' || activeTab === 'monthLog',
    },
    {
      id: 'salary',
      label: 'Salary',
      isActive:
        !isProfileSubView &&
        (activeTab === 'salary' ||
          activeTab === 'loans' ||
          activeTab === 'planner' ||
          activeTab === 'expenses'),
    },
    {
      id: 'yearly',
      label: 'Yearly',
      isActive: !isProfileSubView && activeTab === 'yearly',
    },
    {
      id: 'profile',
      label: 'Profile',
      isActive: activeTab === 'profile' || isProfileSubView,
    },
    ...(isAdmin
      ? [
          {
            id: 'admin' as MobileTab,
            label: 'Admin',
            isActive: activeTab === 'admin',
          },
        ]
      : []),
  ];

  return (
    <header className="w-full pb-3.5 border-b border-slate-200/80">
      <div className="flex items-center justify-between gap-6 w-full">
        {/* Zone 1: Crisp single-line brand */}
        <div className="flex items-center gap-2.5 shrink-0">
          <img
            src="/logo.png"
            alt="SalaryBro"
            className="w-7 h-7 object-contain shrink-0"
          />
          <span className="text-[18px] font-extrabold tracking-tight text-[#090D16] leading-none whitespace-nowrap">
            SalaryBro
          </span>
        </div>

        {/* Zone 2: Clean typographic desktop navigation */}
        {onChangeTab && (
          <nav
            className="hidden xl:flex items-center gap-6"
            aria-label="Primary Navigation"
          >
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                className={`relative py-1.5 text-[13px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  item.isActive
                    ? 'font-bold text-[#090D16]'
                    : 'font-medium text-slate-500 hover:text-[#090D16]'
                }`}
              >
                {item.label}
                {item.isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[15px] h-[2px] rounded-full bg-emerald-600"
                  />
                )}
              </button>
            ))}
          </nav>
        )}

        {/* Zone 3: Period label with live green blinking indicator */}
        <div className="ml-auto inline-flex items-center gap-2 text-[13px] font-semibold text-slate-600 tabular-nums whitespace-nowrap shrink-0">
          <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
          <span>
            {formattedMonth} {selectedYear}
          </span>
        </div>
      </div>
    </header>
  );
};
